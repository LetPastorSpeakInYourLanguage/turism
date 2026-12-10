import { sql } from './db';
import { TABLE, type Kind } from './fields';
import { ROAD_CLASS, SURFACE } from './labels';

/* The admin's reads. The field definitions live in ./fields (no database
   access there, so the browser can use them too). */

export * from './fields';

/* -- everything the map editor draws ----------------------------------------- */
export interface AdminPin {
  kind: 'sites' | 'facilities';
  id: number;
  code: string | null;
  name: string;
  /** Category or service type. */
  what: string;
  icon: string;
  status: string;
  verification: string;
  problem: boolean;
  photos: number;
  lat: number | null;
  lon: number | null;
  zone: string | null;
  woreda: string | null;
  search: string;
}

export interface AdminRoad {
  id: number;
  code: string | null;
  name: string;
  what: string;
  status: string;
  verification: string;
  problem: boolean;
  zone: string | null;
  geometry: unknown;
}

export async function adminPins(): Promise<{ pins: AdminPin[]; roads: AdminRoad[] }> {
  const label = sql`coalesce(nullif(t.name_en, ''), nullif(t.name_om, ''), nullif(t.name_am, ''), '')`;
  const [sites, facilities, roads] = await Promise.all([
    sql`
      select t.id, t.code, ${label} as name, t.status, t.verification, t.issues <> '' as problem,
             c.name_en as what, c.icon, w.zone, w.name_en as woreda,
             ST_Y(t.geom) as lat, ST_X(t.geom) as lon,
             (select count(*)::int from photo p where p.site_id = t.id) as photos,
             lower(concat_ws(' ', t.code, t.name_om, t.name_en, t.name_am, t.alt_names, w.name_en)) as search
      from site t left join category c on c.slug = t.category left join woreda w on w.code = t.woreda`,
    sql`
      select t.id, t.code, ${label} as name, t.status, t.verification, t.issues <> '' as problem,
             ft.name_en as what, ft.icon, w.zone, w.name_en as woreda,
             ST_Y(t.geom) as lat, ST_X(t.geom) as lon, 0 as photos,
             lower(concat_ws(' ', t.code, t.name_om, t.name_en, t.name_am, ft.name_en, t.town, w.name_en)) as search
      from facility t join facility_type ft on ft.slug = t.type left join woreda w on w.code = t.woreda`,
    sql`
      select t.id, t.code, ${label} as name, t.status, t.verification, t.issues <> '' as problem,
             t.road_class, t.surface, w.zone,
             ST_AsGeoJSON(ST_Simplify(t.geom, 0.0001), 5)::json as geometry
      from road t left join woreda w on w.code = t.woreda where t.geom is not null`,
  ]);
  const pin = (kind: AdminPin['kind']) => (r: Record<string, any>): AdminPin => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
    kind, id: r.id, code: r.code, name: r.name, what: r.what ?? '', icon: r.icon ?? '',
    status: r.status, verification: r.verification, problem: r.problem, photos: r.photos,
    lat: r.lat, lon: r.lon, zone: r.zone ?? null, woreda: r.woreda ?? null, search: r.search,
  });
  return {
    pins: [...sites.map(pin('sites')), ...facilities.map(pin('facilities'))],
    roads: roads.map((r) => ({
      id: r.id, code: r.code, name: r.name, status: r.status, verification: r.verification, problem: r.problem,
      zone: r.zone ?? null, geometry: r.geometry,
      what: [ROAD_CLASS[r.road_class], SURFACE[r.surface]?.toLowerCase()].filter(Boolean).join(', ') || 'Road',
    })),
  };
}

/* -- one record -------------------------------------------------------------- */
export async function getRecord(kind: Kind, id: number) {
  const table = sql(TABLE[kind]);
  const [row] = await sql`
    select t.*, ST_Y(ST_PointOnSurface(t.geom)) as lat, ST_X(ST_PointOnSurface(t.geom)) as lng,
           ${kind === 'roads' ? sql`ST_AsGeoJSON(t.geom, 6)` : sql`null`} as geom_json
    from ${table} t where t.id = ${id}`;
  if (!row) return null;
  delete row.geom;
  return row as Record<string, unknown> & { id: number; code: string | null; status: string; lat: number | null; lng: number | null; geom_json: string | null };
}

export async function getPhotos(siteId: number) {
  return sql`select * from photo where site_id = ${siteId} order by sort, id`;
}

export async function lookups() {
  const [categories, types, woredas] = await Promise.all([
    sql`select slug, name_en from category order by sort, name_en`,
    sql`select slug, name_en, code_prefix from facility_type order by name_en`,
    sql`select w.code, w.name_en, z.name_en as zone_name from woreda w left join zone z on z.pcode = w.zone
        order by z.name_en nulls last, w.name_en`,
  ]);
  return {
    category: Object.fromEntries([['', '—'], ...categories.map((c) => [c.slug, c.name_en])]),
    facility_type: Object.fromEntries(types.map((t) => [t.slug, `${t.name_en} (${t.code_prefix})`])),
    woreda: Object.fromEntries([['', '—'], ...woredas.map((w) => [w.code, `${w.name_en}, ${w.zone_name ?? 'no zone'}`])]),
  } as Record<'category' | 'facility_type' | 'woreda', Record<string, string>>;
}
