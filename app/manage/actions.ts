'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { FIELDS, getPhotos, getRecord, isKind, TABLE, type Kind } from '@/lib/admin';
import { PLACES_TAG } from '@/lib/data';
import { sql } from '@/lib/db';
import { createSessionValue, isAdminPassword, isValidSession, SESSION_COOKIE, SESSION_DAYS } from '@/lib/session';
import { removePhoto, savePhoto } from '@/lib/storage';

/* Every write the admin can make. Each one re-checks the session itself:
   the middleware guards the pages, and this guards the actions. */

async function requireAdmin() {
  const jar = await cookies();
  if (!(await isValidSession(jar.get(SESSION_COOKIE)?.value))) redirect('/manage/login');
}

function refresh() {
  revalidateTag(PLACES_TAG);
  revalidatePath('/manage');
}

export type Result = { ok: true; id: number } | { ok: false; error: string };

/* -- read one record for the drawer ---------------------------------------------- */
export async function loadRecord(kind: string, id: number) {
  await requireAdmin();
  if (!isKind(kind)) throw new Error('Unknown kind');
  const record = await getRecord(kind, id);
  if (!record) return null;
  const photos = kind === 'sites' ? await getPhotos(id) : [];
  const plain = (row: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v instanceof Date ? v.toISOString() : v]));
  return {
    record: plain(record),
    photos: photos.map((p) => plain(p) as { id: number; url: string; caption: string; credit: string; shown: boolean; placeholder: boolean }),
  };
}

/* -- remove from the map (archive) and restore ------------------------------------
   Records are archived, never deleted, so a register code is never reused. */
export async function setStatus(kind: string, id: number, status: string): Promise<Result> {
  await requireAdmin();
  if (!isKind(kind) || !['draft', 'published', 'archived'].includes(status)) return { ok: false, error: 'Unknown change' };
  await sql`update ${sql(TABLE[kind])} set status = ${status}, updated_at = now() where id = ${id}`;
  refresh();
  return { ok: true, id };
}

/* -- sign in / out ------------------------------------------------------------ */
export async function signIn(_prev: string | null, form: FormData): Promise<string | null> {
  if (!(await isAdminPassword(String(form.get('password') ?? '')))) {
    await new Promise((r) => setTimeout(r, 1000)); // slows down guessing
    return 'That password is not right.';
  }
  (await cookies()).set(SESSION_COOKIE, await createSessionValue(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  redirect('/manage');
}

export async function signOut() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect('/manage/login');
}

/* -- codes ---------------------------------------------------------------------
   Register codes are issued once, on first save, and never reused: records
   are archived, never deleted, so max + 1 never hands out an old number. */
async function prefixFor(tx: typeof sql, kind: Kind, values: Record<string, unknown>): Promise<string> {
  if (kind === 'sites') return 'TS';
  if (kind === 'roads') return 'RD';
  const [type] = await tx`select code_prefix from facility_type where slug = ${String(values.type)}`;
  return type?.code_prefix ?? 'OTH';
}

async function nextCode(tx: typeof sql, kind: Kind, prefix: string): Promise<string> {
  await tx`select pg_advisory_xact_lock(hashtext(${'code:' + prefix}))`;
  const table = tx(TABLE[kind]);
  const [row] = await tx`
    select coalesce(max(substring(code from ${'^' + prefix + '([0-9]+)$'})::int), 0) + 1 as n
    from ${table} where code ~ ${'^' + prefix + '[0-9]+$'}`;
  return `${prefix}${String(row.n).padStart(3, '0')}`;
}

function slugify(text: string): string {
  return text.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'site';
}

/* -- save a site, service or road ------------------------------------------------ */
export async function saveRecord(form: FormData): Promise<Result> {
  await requireAdmin();
  try {
    return { ok: true, id: await persist(form) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'The save failed.' };
  }
}

async function persist(form: FormData): Promise<number> {
  const kind = String(form.get('kind'));
  if (!isKind(kind)) throw new Error('Unknown kind');
  const idRaw = String(form.get('id'));
  const isNew = idRaw === 'new';

  const values: Record<string, unknown> = {};
  for (const field of FIELDS[kind]) {
    const raw = String(form.get(field.name) ?? '').trim();
    if (field.type === 'number') values[field.name] = raw === '' ? null : Number(raw);
    else if (field.type === 'date') values[field.name] = raw || null;
    else if (field.lookup === 'woreda' || field.lookup === 'category') values[field.name] = raw || null;
    else if (field.name === 'carriageways') values[field.name] = raw === '2' ? 2 : 1;
    else values[field.name] = raw;
  }

  // Geometry: a point from lat/lng, or a traced line as GeoJSON.
  let geom: ReturnType<typeof sql> | null = null;
  if (kind === 'roads') {
    const text = String(form.get('geom_json') ?? '').trim();
    if (text) {
      const parsed = JSON.parse(text);
      if (parsed.type !== 'LineString' && parsed.type !== 'MultiLineString') throw new Error('A road must be a line.');
      const lines = parsed.type === 'LineString' ? [parsed.coordinates] : parsed.coordinates;
      if (!Array.isArray(lines) || lines.some((l: unknown[]) => l.length < 2)) throw new Error('A road needs at least two points.');
      geom = sql`ST_SetSRID(ST_GeomFromGeoJSON(${JSON.stringify({ type: 'MultiLineString', coordinates: lines })}), 4326)`;
    }
  } else {
    const lat = Number(form.get('lat'));
    const lng = Number(form.get('lng'));
    if (String(form.get('lat') ?? '') !== '' && Number.isFinite(lat) && Number.isFinite(lng)) {
      geom = sql`ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)`;
    } else if (kind === 'facilities') {
      throw new Error('A service needs a point on the map.');
    }
  }

  // As EWKT text, so it travels in the same insert/update as the other columns.
  values.geom = geom ? (await sql`select ST_AsEWKT(${geom}) as g`)[0].g : null;

  const id: number = await sql.begin(async (tx) => {
    const table = tx(TABLE[kind]);
    let recordId: number;
    if (isNew) {
      const extra: Record<string, unknown> = {};
      if (kind === 'sites') {
        const base = slugify(String(values.name_en || values.name_om || values.name_am || 'site'));
        const [taken] = await tx`select count(*)::int as n from site where slug = ${base} or slug like ${base + '-%'}`;
        extra.slug = taken.n ? `${base}-${taken.n + 1}` : base;
      }
      const [row] = await tx`insert into ${table} ${tx({ ...values, ...extra })} returning id`;
      recordId = row.id;
    } else {
      recordId = Number(idRaw);
      await tx`update ${table} set ${tx(values)}, updated_at = now() where id = ${recordId}`;
    }

    // What follows from the geometry.
    if (geom) {
      // Woreda: the one the point (or the middle of the road) lies in.
      await tx`
        update ${table} t set woreda = w.code from woreda w
        where t.id = ${recordId} and ST_Contains(w.geom, ST_PointOnSurface(t.geom))`;
      if (kind === 'roads') {
        await tx`
          update road set length_km = round((ST_Length(geom::geography) / 1000 / carriageways)::numeric, 2)
          where id = ${recordId}`;
      }
    }

    // A code on first save.
    const [current] = await tx`select code from ${table} where id = ${recordId}`;
    if (!current.code) {
      const code = await nextCode(tx as unknown as typeof sql, kind, await prefixFor(tx as unknown as typeof sql, kind, values));
      await tx`update ${table} set code = ${code} where id = ${recordId}`;
    }
    return recordId;
  });

  refresh();
  return id;
}

/* -- photos ------------------------------------------------------------------------ */
async function photoSite(photoId: number) {
  const [row] = await sql`select p.*, s.slug from photo p join site s on s.id = p.site_id where p.id = ${photoId}`;
  return row;
}

export async function uploadPhotos(form: FormData): Promise<Result> {
  await requireAdmin();
  const siteId = Number(form.get('site_id'));
  const [site] = await sql`select slug from site where id = ${siteId}`;
  if (!site) throw new Error('No such site');
  const credit = String(form.get('credit') ?? '').trim();
  const files = form.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0);
  const [{ next }] = await sql`select coalesce(max(sort), -1) + 1 as next from photo where site_id = ${siteId}`;
  let sort = Number(next);
  for (const file of files) {
    if (!file.type.startsWith('image/')) continue;
    const url = await savePhoto(site.slug, file);
    const width = Number(form.get(`w:${file.name}`)) || null;
    const height = Number(form.get(`h:${file.name}`)) || null;
    await sql`insert into photo (site_id, url, width, height, credit, sort)
              values (${siteId}, ${url}, ${width}, ${height}, ${credit}, ${sort++})`;
  }
  refresh();
  return { ok: true, id: siteId };
}

export async function updatePhoto(form: FormData): Promise<Result> {
  await requireAdmin();
  const photo = await photoSite(Number(form.get('photo_id')));
  if (!photo) throw new Error('No such photo');
  const intent = String(form.get('intent'));
  if (intent === 'delete') {
    await sql`delete from photo where id = ${photo.id}`;
    await removePhoto(photo.url);
  } else if (intent === 'cover') {
    await sql`update photo set sort = (select min(sort) - 1 from photo where site_id = ${photo.site_id}), shown = true
              where id = ${photo.id}`;
  } else {
    await sql`update photo set caption = ${String(form.get('caption') ?? '').trim()},
                               credit = ${String(form.get('credit') ?? '').trim()},
                               shown = ${form.get('shown') === 'on'},
                               placeholder = ${form.get('placeholder') === 'on'}
              where id = ${photo.id}`;
  }
  refresh();
  return { ok: true, id: photo.site_id };
}
