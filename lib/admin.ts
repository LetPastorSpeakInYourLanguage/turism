import { CONDITION, DIRECTION, LOCATION_QUALITY, ROAD_CLASS, STATUS, SURFACE, VERIFICATION, WET_SEASON } from './labels';
import { sql } from './db';

/* What the admin edits. One field list per kind drives both the form and
   the save, so adding a column means: add it to db/schema.sql, add it here. */

export const KINDS = ['sites', 'facilities', 'roads'] as const;
export type Kind = (typeof KINDS)[number];
export const TABLE: Record<Kind, 'site' | 'facility' | 'road'> = { sites: 'site', facilities: 'facility', roads: 'road' };
export const KIND_LABEL: Record<Kind, string> = { sites: 'Sites', facilities: 'Services', roads: 'Roads' };
export const ONE: Record<Kind, string> = { sites: 'site', facilities: 'service', roads: 'road' };

export function isKind(value: string): value is Kind {
  return (KINDS as readonly string[]).includes(value);
}

export type FieldType = 'text' | 'textarea' | 'number' | 'select' | 'date';
export interface Field {
  name: string;
  label: string;
  type: FieldType;
  options?: Record<string, string>; // value -> label; `lookup` fills these from a table
  lookup?: 'category' | 'facility_type' | 'woreda';
  wide?: boolean;
  required?: boolean;
  help?: string;
}
export interface Section {
  title: string;
  help?: string;
  fields: Field[];
}

const names: Section = {
  title: 'Name',
  fields: [
    { name: 'name_om', label: 'Afaan Oromoo', type: 'text' },
    { name: 'name_en', label: 'English', type: 'text' },
    { name: 'name_am', label: 'Amharic', type: 'text' },
  ],
};
const record: Section = {
  title: 'Publishing and checks',
  help: 'Only published records appear on the public map.',
  fields: [
    { name: 'status', label: 'Status', type: 'select', options: STATUS },
    { name: 'verification', label: 'Checked', type: 'select', options: VERIFICATION },
    { name: 'source', label: 'Source', type: 'text' },
    { name: 'issues', label: 'Known problem', type: 'textarea', wide: true, help: 'Leave empty when nothing is wrong.' },
  ],
};

export const SECTIONS: Record<Kind, Section[]> = {
  sites: [
    {
      title: 'Where it is',
      fields: [
        { name: 'location_quality', label: 'How the point was taken', type: 'select', options: LOCATION_QUALITY },
        { name: 'woreda', label: 'Woreda', type: 'select', lookup: 'woreda', help: 'Set from the pin when it is inside a woreda.' },
        { name: 'kebele', label: 'Kebele', type: 'text' },
        { name: 'nearest_town', label: 'Nearest town', type: 'text' },
        { name: 'elevation_m', label: 'Elevation (m)', type: 'number' },
      ],
    },
    { ...names, fields: [...names.fields, { name: 'alt_names', label: 'Other names (separate with ;)', type: 'text', wide: true }] },
    {
      title: 'About',
      fields: [
        { name: 'category', label: 'Category', type: 'select', lookup: 'category' },
        { name: 'description_om', label: 'Description (Afaan Oromoo)', type: 'textarea', wide: true },
        { name: 'description_en', label: 'Description (English)', type: 'textarea', wide: true },
        { name: 'description_am', label: 'Description (Amharic)', type: 'textarea', wide: true },
        { name: 'history', label: 'History', type: 'textarea', wide: true },
      ],
    },
    {
      title: 'Visiting',
      fields: [
        { name: 'best_season', label: 'Best season', type: 'text' },
        { name: 'entrance_fee', label: 'Entrance fee', type: 'text' },
        { name: 'opening_hours', label: 'Opening hours', type: 'text' },
        { name: 'contact_name', label: 'Contact person', type: 'text' },
        { name: 'contact_phone', label: 'Contact phone', type: 'text' },
        { name: 'managing_office', label: 'Managing office', type: 'text' },
        { name: 'dist_addis_km', label: 'From Addis Ababa (km)', type: 'number' },
        { name: 'dist_adama_km', label: 'From Adama (km)', type: 'number' },
        { name: 'dist_woreda_town_km', label: 'From woreda town (km)', type: 'number' },
      ],
    },
    {
      ...record,
      fields: [
        ...record.fields,
        { name: 'collected_by', label: 'Collected by', type: 'text' },
        { name: 'collected_on', label: 'Collected on', type: 'date' },
      ],
    },
  ],
  facilities: [
    {
      title: 'Where it is',
      fields: [
        { name: 'location_quality', label: 'How the point was taken', type: 'select', options: LOCATION_QUALITY },
        { name: 'woreda', label: 'Woreda', type: 'select', lookup: 'woreda', help: 'Set from the pin when it is inside a woreda.' },
        { name: 'town', label: 'Town', type: 'text' },
      ],
    },
    names,
    {
      title: 'Details',
      fields: [
        { name: 'type', label: 'Type', type: 'select', lookup: 'facility_type', required: true, help: 'Sets the code prefix (ACC, HLT, FUE…).' },
        { name: 'phone', label: 'Phone', type: 'text' },
        { name: 'notes', label: 'Notes', type: 'textarea', wide: true },
      ],
    },
    record,
  ],
  roads: [
    names,
    {
      title: 'Road attributes',
      help: 'Codes follow the GIS team’s geodatabase.',
      fields: [
        { name: 'road_class', label: 'Class', type: 'select', options: { '': '—', ...ROAD_CLASS } },
        { name: 'surface', label: 'Surface', type: 'select', options: { '': '—', ...SURFACE } },
        { name: 'condition', label: 'Condition', type: 'select', options: CONDITION },
        { name: 'wet_season', label: 'Wet-season access', type: 'select', options: WET_SEASON },
        { name: 'width_m', label: 'Width (m)', type: 'number' },
        { name: 'length_km', label: 'Length (km)', type: 'number', help: 'Measured from the line once it is traced.' },
        { name: 'speed_kmh', label: 'Typical speed (km/h)', type: 'number' },
        { name: 'direction', label: 'Direction', type: 'select', options: DIRECTION },
        { name: 'carriageways', label: 'Carriageways traced', type: 'select', options: { '1': 'One line', '2': 'Two lines (dual carriageway)' } },
        { name: 'start_point', label: 'Starts at', type: 'text' },
        { name: 'end_point', label: 'Ends at', type: 'text' },
        { name: 'woreda', label: 'Woreda', type: 'select', lookup: 'woreda' },
        { name: 'notes', label: 'Notes', type: 'textarea', wide: true },
      ],
    },
    record,
  ],
};

export const FIELDS: Record<Kind, Field[]> = Object.fromEntries(
  KINDS.map((k) => [k, SECTIONS[k].flatMap((s) => s.fields)]),
) as Record<Kind, Field[]>;

/* -- list filters ---------------------------------------------------------- */
export const NEEDS: Record<Kind, Record<string, string>> = {
  sites: { draft: 'Not published', no_location: 'No location', unchecked: 'Not checked', problem: 'Known problem', no_photo: 'No photo', archived: 'Archived' },
  facilities: { draft: 'Not published', unchecked: 'Not checked', problem: 'Known problem', archived: 'Archived' },
  roads: { draft: 'Not published', no_location: 'Not traced', unchecked: 'Not checked', problem: 'Known problem', archived: 'Archived' },
};

function needSql(kind: Kind, need: string) {
  switch (need) {
    case 'draft': return sql`t.status = 'draft'`;
    case 'no_location': return sql`t.geom is null and t.status <> 'archived'`;
    case 'unchecked': return sql`t.verification = 'unverified' and t.status <> 'archived'`;
    case 'problem': return sql`t.issues <> '' and t.status <> 'archived'`;
    case 'no_photo': return kind === 'sites'
      ? sql`not exists (select 1 from photo p where p.site_id = t.id) and t.status <> 'archived'`
      : sql`true`;
    case 'archived': return sql`t.status = 'archived'`;
    default: return sql`t.status <> 'archived'`;
  }
}

export async function needCounts(kind: Kind): Promise<Record<string, number>> {
  const table = sql(TABLE[kind]);
  const counts: Record<string, number> = {};
  for (const need of Object.keys(NEEDS[kind])) {
    const [row] = await sql`select count(*)::int as n from ${table} t where ${needSql(kind, need)}`;
    counts[need] = row.n;
  }
  return counts;
}

export async function kindCounts(): Promise<Record<Kind, number>> {
  const [row] = await sql`
    select (select count(*) from site where status <> 'archived')::int as sites,
           (select count(*) from facility where status <> 'archived')::int as facilities,
           (select count(*) from road where status <> 'archived')::int as roads`;
  return row as unknown as Record<Kind, number>;
}

export interface ListRow { id: number; code: string | null; name: string; meta: string; todo: string }

export async function listRows(kind: Kind, q: string, need: string): Promise<ListRow[]> {
  const table = sql(TABLE[kind]);
  const like = `%${q.trim().toLowerCase()}%`;
  const search = q.trim()
    ? sql`and lower(concat_ws(' ', t.code, t.name_om, t.name_en, t.name_am, w.name_en, w.name_om)) like ${like}`
    : sql``;
  const extra =
    kind === 'sites' ? sql`c.name_en as kind_label` :
    kind === 'facilities' ? sql`ft.name_en as kind_label` :
    sql`t.road_class, t.surface, t.length_km`;
  const joins =
    kind === 'sites' ? sql`left join category c on c.slug = t.category` :
    kind === 'facilities' ? sql`left join facility_type ft on ft.slug = t.type` : sql``;
  const rows = await sql`
    select t.id, t.code, t.status, t.geom is null as no_geom, t.issues <> '' as has_issue,
           coalesce(nullif(t.name_en, ''), nullif(t.name_om, ''), nullif(t.name_am, ''), '(no name)') as name,
           w.name_en as woreda, ${extra}
    from ${table} t left join woreda w on w.code = t.woreda ${joins}
    where ${needSql(kind, need)} ${search}
    order by lower(coalesce(nullif(t.name_en, ''), nullif(t.name_om, ''), t.name_am)), t.id
    limit 500`;
  return rows.map((r) => {
    const what = kind === 'roads'
      ? [ROAD_CLASS[r.road_class], SURFACE[r.surface]?.toLowerCase()].filter(Boolean).join(', ')
      : r.kind_label ?? 'No category';
    const todo = [
      r.status !== 'published' ? STATUS[r.status] : '',
      r.no_geom ? (kind === 'roads' ? 'Not traced' : 'No location') : '',
      r.has_issue ? 'Known problem' : '',
    ].filter(Boolean).join('. ');
    return { id: r.id, code: r.code, name: r.name, meta: [what, r.woreda].filter(Boolean).join(', '), todo };
  });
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
    sql`select code, name_en from woreda order by name_en`,
  ]);
  return {
    category: Object.fromEntries([['', '—'], ...categories.map((c) => [c.slug, c.name_en])]),
    facility_type: Object.fromEntries(types.map((t) => [t.slug, `${t.name_en} (${t.code_prefix})`])),
    woreda: Object.fromEntries([['', '—'], ...woredas.map((w) => [w.code, `${w.name_en} (${w.code})`])]),
  } as Record<'category' | 'facility_type' | 'woreda', Record<string, string>>;
}

/** The map's context layer in the editor: every road, simplified. */
export async function roadContext() {
  const rows = await sql`
    select id, ST_AsGeoJSON(ST_Simplify(geom, 0.0002), 5)::json as g
    from road where geom is not null and status <> 'archived'`;
  return rows.map((r) => ({ id: r.id as number, geometry: r.g }));
}
