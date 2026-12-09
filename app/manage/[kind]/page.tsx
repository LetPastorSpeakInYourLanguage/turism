import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import ConfirmSubmit from '@/components/admin/ConfirmSubmit';
import PhotoUpload from '@/components/admin/PhotoUpload';
import PlaceMap from '@/components/admin/PlaceMap';
import {
  getPhotos, getRecord, isKind, KIND_LABEL, kindCounts, KINDS, listRows, lookups, NEEDS, needCounts, ONE,
  roadContext, SECTIONS, type Field, type Kind,
} from '@/lib/admin';
import { STATUS, VERIFICATION } from '@/lib/labels';

import { saveRecord, signOut, updatePhoto } from '../actions';

/* Places: the whole admin. A list of sites, services or roads on the left,
   filtered by what needs work; the open record on the right. */

type Search = { id?: string; q?: string; need?: string; saved?: string };

export async function generateMetadata({ params }: { params: Promise<{ kind: string }> }): Promise<Metadata> {
  const { kind } = await params;
  return { title: isKind(kind) ? KIND_LABEL[kind] : 'Places' };
}

function href(kind: Kind, params: Record<string, string | number | undefined>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') qs.set(k, String(v));
  const s = qs.toString();
  return `/manage/${kind}${s ? `?${s}` : ''}`;
}

function FieldInput({ field, value, options, readOnly }: { field: Field; value: unknown; options?: Record<string, string>; readOnly?: boolean }) {
  const v = value === null || value === undefined ? '' : value instanceof Date ? value.toISOString().slice(0, 10) : String(value);
  const common = { id: field.name, name: field.name, className: 'input', defaultValue: v, required: field.required, readOnly };
  return (
    <div className={`pl-field${field.wide ? ' is-wide' : ''}`}>
      <label htmlFor={field.name}>{field.label}</label>
      {field.type === 'textarea' ? (
        <textarea {...common} rows={field.name.startsWith('description') ? 5 : 3} />
      ) : field.type === 'select' ? (
        <select {...common}>
          {Object.entries(options ?? field.options ?? {}).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
      ) : (
        <input {...common} type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'} step={field.type === 'number' ? 'any' : undefined} />
      )}
      {field.help && <p className="help">{field.help}</p>}
    </div>
  );
}

export default async function PlacesPage({ params, searchParams }: { params: Promise<{ kind: string }>; searchParams: Promise<Search> }) {
  const { kind } = await params;
  if (!isKind(kind)) notFound();
  const { id, q = '', need = '', saved } = await searchParams;

  const [counts, needs, rows] = await Promise.all([kindCounts(), needCounts(kind), listRows(kind, q, need)]);
  const editing = Boolean(id);
  const record = id && id !== 'new' ? await getRecord(kind, Number(id)) : null;
  if (id && id !== 'new' && !record) notFound();

  return (
    <>
      <header className="topbar">
        <span className="brand">East Shewa admin</span>
        <div className="topbar-end">
          <a href="/" target="_blank" rel="noreferrer">Public site</a>
          <form action={signOut}><button className="link" type="submit">Sign out</button></form>
        </div>
      </header>

      <div className="pl" data-editing={editing ? '1' : '0'}>
        {/* ── the list ─────────────────────────────────────────────── */}
        <section className="pl-list" aria-label={KIND_LABEL[kind]}>
          <div className="pl-kind">
            {KINDS.map((k) => (
              <a key={k} className="tab" href={`/manage/${k}`} aria-current={k === kind ? 'page' : undefined}>
                {KIND_LABEL[k]} <span>{counts[k]}</span>
              </a>
            ))}
            <a className="add" href={href(kind, { id: 'new' })}>Add {ONE[kind]}</a>
          </div>
          <form className="pl-search" action={`/manage/${kind}`}>
            {need && <input type="hidden" name="need" value={need} />}
            <input className="input" type="search" name="q" defaultValue={q} placeholder={kind === 'roads' ? 'Name, code (RD001) or woreda' : kind === 'sites' ? 'Name, code (TS043) or woreda' : 'Name, code (HLT004) or woreda'} aria-label="Search" />
          </form>
          <div className="pl-needs">
            {Object.entries(NEEDS[kind]).map(([key, label]) => (
              <a key={key} href={href(kind, { q, need: need === key ? undefined : key })} aria-current={need === key ? 'true' : undefined}
                 className={needs[key] ? undefined : 'zero'}>
                {label} <span className="n">{needs[key]}</span>
              </a>
            ))}
          </div>
          <ul className="pl-rows">
            {rows.length === 0 && <li className="empty">Nothing matches.</li>}
            {rows.map((r) => (
              <li key={r.id}>
                <a href={href(kind, { id: r.id, q, need })} aria-current={record?.id === r.id ? 'page' : undefined}>
                  <span className="name">{r.name}</span>
                  <span className="code">{r.code ?? ''}</span>
                  <span className="meta">{r.meta}{r.todo && <>. <span className="todo">{r.todo}</span></>}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        {/* ── the open record, or the overview ─────────────────────── */}
        <section className="pl-editor">
          {editing ? <Editor kind={kind} record={record} need={need} saved={saved} /> : <Overview kind={kind} needs={needs} />}
        </section>
      </div>
    </>
  );
}

function Overview({ kind, needs }: { kind: Kind; needs: Record<string, number> }) {
  const tasks = Object.entries(NEEDS[kind]).filter(([key]) => key !== 'archived' && needs[key] > 0);
  return (
    <div className="pl-overview">
      <h1>{KIND_LABEL[kind]}</h1>
      <p className="glance">
        {tasks.length ? 'Pick a record on the left, or start with what needs work:' : 'Nothing needs work. Pick a record on the left to edit it.'}
      </p>
      {tasks.length > 0 && (
        <ul className="pl-tasks">
          {tasks.map(([key, label]) => (
            <li key={key}><a href={href(kind, { need: key })}>{label}: {needs[key]}</a></li>
          ))}
        </ul>
      )}
      <h2 style={{ fontSize: 18 }}>Data for the GIS team</h2>
      <p className="help" style={{ marginBottom: 'var(--space-3)' }}>
        GeoJSON in WGS 84 with the register codes. Includes drafts and leaves out archived records.
        Sites and services also leave out OpenStreetMap records nobody has saved yet (they have no code).
      </p>
      <p className="pl-exports">
        <a href="/manage/export/sites" download>Tourist_Sites.geojson</a>
        <a href="/manage/export/facilities" download>Public_Facilities.geojson</a>
        <a href="/manage/export/roads" download>Road_Networks.geojson</a>
        <a href="/manage/export/woredas" download>Woredas.geojson</a>
      </p>
    </div>
  );
}

async function Editor({ kind, record, need, saved }: { kind: Kind; record: Awaited<ReturnType<typeof getRecord>>; need: string; saved?: string }) {
  const [options, roads, photos] = await Promise.all([
    lookups(),
    roadContext(),
    kind === 'sites' && record ? getPhotos(record.id) : Promise.resolve([]),
  ]);
  const r = (record ?? { status: 'draft', verification: 'unverified', condition: '6', direction: 'two_way', carriageways: 1, location_quality: 'unknown' }) as Record<string, unknown>;
  const title = String(r.name_en || r.name_om || r.name_am || (record ? '(no name)' : `New ${ONE[kind]}`));
  const summary = record
    ? [STATUS[String(r.status)], VERIFICATION[String(r.verification)]?.toLowerCase(),
       kind === 'roads' && r.length_km ? `${r.length_km} km` : '',
       kind === 'sites' ? `${photos.length} photo${photos.length === 1 ? '' : 's'}` : ''].filter(Boolean).join(', ')
    : 'Not saved yet. A code is issued on the first save.';
  const [first, ...rest] = SECTIONS[kind];
  const sectionFields = (fields: Field[]) => fields.map((f) => (
    <FieldInput key={f.name} field={f} value={r[f.name]} options={f.lookup ? options[f.lookup] : undefined}
                readOnly={f.name === 'length_km' && Boolean(r.geom_json)} />
  ));

  return (
    <>
      <div className="pl-head">
        <a className="pl-back" href={href(kind, { need })}>← All {KIND_LABEL[kind].toLowerCase()}</a>
        <div className="title">
          <h1>{title}{record?.code && <span className="code">{record.code}</span>}</h1>
          <p className="summary">{summary}</p>
        </div>
        <div className="actions">
          <button className="btn btn-primary" type="submit" form="record">{record ? 'Save changes' : `Save new ${ONE[kind]}`}</button>
        </div>
      </div>
      {saved && <p className="pl-msg success">{saved === 'photos' ? 'Photos updated.' : 'Saved.'}{saved !== 'photos' && r.status === 'published' ? ' The public site updates within a few seconds.' : ''}</p>}

      <div className="pl-body">
        <form id="record" action={saveRecord}>
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="id" value={record ? record.id : 'new'} />
          {need && <input type="hidden" name="need" value={need} />}

          {kind === 'roads' ? (
            <>
              <div className="pl-sec">
                <h2>Route</h2>
                <p className="help">The traced line is yellow; other roads are white. Press Draw, click along the road, then Finish.</p>
                <PlaceMap key={record?.id ?? 'new'} mode="line" geojson={record?.geom_json} roads={roads} editingRoadId={record?.id} />
              </div>
              <div className="pl-sec"><h2>{first.title}</h2><div className="pl-grid">{sectionFields(first.fields)}</div></div>
            </>
          ) : (
            <div className="pl-sec">
              <h2>{first.title}</h2>
              <p className="help">Click the map to put the pin there, or drag the pin. It is saved with the rest when you press Save.</p>
              <PlaceMap key={record?.id ?? 'new'} mode="pin" lat={record?.lat} lng={record?.lng} roads={roads} required={kind === 'facilities'} />
              <div className="pl-grid">{sectionFields(first.fields)}</div>
            </div>
          )}

          {rest.map((section) => (
            <div key={section.title} className="pl-sec">
              <h2>{section.title}</h2>
              {section.help && <p className="help">{section.help}</p>}
              <div className="pl-grid">{sectionFields(section.fields)}</div>
            </div>
          ))}
          {record && Boolean(r.osm_id) && <p className="help">From OpenStreetMap ({String(r.osm_id)}), © OpenStreetMap contributors, ODbL.</p>}
        </form>

        {kind === 'sites' && record && (
          <div className="pl-sec" id="photos">
            <h2>Photos</h2>
            <p className="help">The first shown photo is the cover. Photos from other people need a credit; mark borrowed ones as placeholders so they get replaced.</p>
            {photos.length > 0 && (
              <div className="pl-photos">
                {photos.map((p, index) => (
                  <figure key={p.id} className={p.shown ? undefined : 'is-hidden'}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.url} alt={p.caption || title} loading="lazy" />
                    <form action={updatePhoto}>
                      <input type="hidden" name="photo_id" value={p.id} />
                      <input className="input" name="caption" defaultValue={p.caption} placeholder="Caption" aria-label="Caption" />
                      <input className="input" name="credit" defaultValue={p.credit} placeholder="Credit" aria-label="Credit" style={{ marginTop: 4 }} />
                      <label className="pl-check"><input type="checkbox" name="shown" defaultChecked={p.shown} /> Shown</label>
                      <label className="pl-check"><input type="checkbox" name="placeholder" defaultChecked={p.placeholder} /> Placeholder</label>
                      <div className="pl-photo-actions">
                        <button className="pl-linkbtn" name="intent" value="save" type="submit">Save</button>
                        {index > 0 && <button className="pl-linkbtn" name="intent" value="cover" type="submit">Make cover</button>}
                        {index === 0 && p.shown && <span className="help" style={{ margin: 0 }}>Cover</span>}
                        <ConfirmSubmit className="pl-linkbtn" name="intent" value="delete" style={{ color: '#8c3b3b' }} message="Delete this photo? This cannot be undone.">Delete</ConfirmSubmit>
                      </div>
                    </form>
                  </figure>
                ))}
              </div>
            )}
            <PhotoUpload siteId={record.id} />
          </div>
        )}
      </div>
    </>
  );
}
