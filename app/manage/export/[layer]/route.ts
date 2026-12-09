import { sql } from '@/lib/db';
import { DIRECTION, LOCATION_QUALITY, STATUS, VERIFICATION, WET_SEASON } from '@/lib/labels';

/* GeoJSON for the GIS team, in their geodatabase's field names and coded
   domains. WGS 84 longitude/latitude (RFC 7946), plus UTM 37N metres.

   Sites and services: the register, meaning everything except archived records
   and OpenStreetMap drafts nobody has saved yet (those have no code). Roads:
   every road that is not archived, as in the packages sent so far. Guarded by
   the middleware. */

// Their coded value domains (from the 3 December geodatabase).
const TOURISM_TYPE: Record<string, string> = { natural: '1', cultural: '2', historical: '3', religious: '4', archaeological: '5', recreational: '6', others: '7' };
const ATTRACTION_TYPE: Record<string, string> = {
  Lake: '1', Mountain: '2', Volcano: '3', 'Hot Spring': '4', Forest: '5', Wildlife: '6', Waterfall: '7', Landscape: '8', Cave: '9',
  'Recreational Park': '27', Resort: '24', Island: '30',
};
const CATEGORY_MAP: Record<string, [string, string | null]> = {
  lake: ['natural', 'Lake'], 'crater-lake': ['natural', 'Lake'], island: ['natural', 'Island'], mountain: ['natural', 'Mountain'],
  cave: ['natural', 'Cave'], forest: ['natural', 'Forest'], 'hot-spring': ['natural', 'Hot Spring'], waterfall: ['natural', 'Waterfall'],
  park: ['recreational', 'Recreational Park'], 'lodge-resort': ['recreational', 'Resort'], 'cultural-heritage-site': ['cultural', null],
};
const DESCRIPTION_MAX = 600; // their Description field is String(600)

const fit = (text: string) => {
  const t = (text ?? '').trim();
  if (!t) return null;
  return t.length <= DESCRIPTION_MAX ? t : `${t.slice(0, DESCRIPTION_MAX - 1).replace(/\s+\S*$/, '')}…`;
};
const orNull = (v: unknown) => (v === '' || v === undefined ? null : v);
const nameOf = (r: Record<string, string>) => r.name_en || r.name_om || r.name_am || null;

const REGISTER = sql`t.status <> 'archived' and not (t.status = 'draft' and t.osm_id <> '' and t.code is null)`;

// The woreda the geometry lies in, else the one the record is filed under.
const WOREDA = sql`
  left join lateral (
    select w.code, w.name_en from woreda w
    where (t.geom is not null and ST_Contains(w.geom, ST_PointOnSurface(t.geom))) or (t.geom is null and w.code = t.woreda)
    order by (w.code = t.woreda) desc limit 1
  ) w on true`;

async function sites() {
  const rows = await sql`
    select t.*, w.code as w_code, w.name_en as w_name,
           round(ST_X(t.geom)::numeric, 7)::float as lon, round(ST_Y(t.geom)::numeric, 7)::float as lat,
           round(ST_X(ST_Transform(t.geom, 32637))::numeric, 2)::float as east,
           round(ST_Y(ST_Transform(t.geom, 32637))::numeric, 2)::float as north
    from site t ${WOREDA} where ${REGISTER} order by t.code nulls last, t.id`;
  return rows.map((s) => {
    const [tourism, attraction] = CATEGORY_MAP[s.category ?? ''] ?? [null, null];
    return {
      type: 'Feature',
      geometry: s.lon == null ? null : { type: 'Point', coordinates: [s.lon, s.lat] },
      properties: {
        Site_ID: s.code, Name: nameOf(s), Tourist_Name: orNull(s.name_en), Name_OM: orNull(s.name_om), Name_AM: orNull(s.name_am),
        Tourism_Type: tourism ? TOURISM_TYPE[tourism] : null, Attraction_Type: attraction ? ATTRACTION_TYPE[attraction] ?? null : null,
        Description: fit(s.description_en || s.description_om), Woreda: s.w_name ?? null, Woreda_Code: s.w_code ?? null,
        Kebele: orNull(s.kebele), Nearest_Town: orNull(s.nearest_town), Entry_Fee_Text: orNull(s.entrance_fee),
        Opening_Hours: orNull(s.opening_hours), Contact_Phone: orNull(s.contact_phone),
        Longitude: s.lon, Latitude: s.lat, Easting_UTM37N: s.east, Northing_UTM37N: s.north, Elevation_Altitude_m: s.elevation_m,
        Coordinate_Source: s.lon == null ? null : LOCATION_QUALITY[s.location_quality], Register_Status: STATUS[s.status],
        Checked: VERIFICATION[s.verification], Data_Issues: orNull(s.issues),
      },
    };
  });
}

async function facilities() {
  const rows = await sql`
    select t.*, w.code as w_code, w.name_en as w_name, ft.name_en as type_name,
           round(ST_X(t.geom)::numeric, 7)::float as lon, round(ST_Y(t.geom)::numeric, 7)::float as lat,
           round(ST_X(ST_Transform(t.geom, 32637))::numeric, 2)::float as east,
           round(ST_Y(ST_Transform(t.geom, 32637))::numeric, 2)::float as north
    from facility t join facility_type ft on ft.slug = t.type ${WOREDA}
    where ${REGISTER} order by t.code nulls last, t.id`;
  return rows.map((f) => ({
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [f.lon, f.lat] },
    properties: {
      Facility_ID: f.code, Facility_Name: nameOf(f), Description: f.type_name, Woreda: f.w_name ?? null, Admin_Code: f.w_code ?? null,
      Town: orNull(f.town), Contact_Phone: orNull(f.phone), Longitude: f.lon, Latitude: f.lat, Easting_UTM37N: f.east, Northing_UTM37N: f.north,
      Coordinate_Source: LOCATION_QUALITY[f.location_quality], Register_Status: STATUS[f.status], Checked: VERIFICATION[f.verification],
      Data_Issues: orNull(f.issues), Source: orNull(f.source),
    },
  }));
}

async function roads() {
  const rows = await sql`
    select t.*, w.code as w_code, w.name_en as w_name, ST_AsGeoJSON(t.geom, 7)::json as g
    from road t ${WOREDA} where t.status <> 'archived' order by t.code nulls last, t.id`;
  return rows.map((r) => {
    const number = r.code && /^RD\d+$/.test(r.code) ? Number(r.code.slice(2)) : null;
    const travel = r.length_km && r.speed_kmh ? Math.round((r.length_km / r.speed_kmh) * 60) : null;
    return {
      type: 'Feature',
      geometry: r.g,
      properties: {
        Road_ID: number, Register_ID: r.code, Road_Name: nameOf(r), Road_Class: orNull(r.road_class), Road_Surface: orNull(r.surface),
        Road_Condition: orNull(r.condition), Direction: DIRECTION[r.direction] ?? null, Length_km: r.length_km, Travel_Time_min: travel,
        Speed_kmh: r.speed_kmh, Width_m: r.width_m, Wet_Season_Access: r.wet_season ? WET_SEASON[r.wet_season] : null,
        Woreda: r.w_name ?? null, Admin_Code: r.w_code ?? null, Starting_point: orNull(r.start_point), Ending_Point: orNull(r.end_point),
        Status: STATUS[r.status], Checked: r.verification === 'unverified' ? 'Not yet' : VERIFICATION[r.verification], Source: r.source || 'Register',
      },
    };
  });
}

async function woredas() {
  const rows = await sql`select code, pcode, name_en, name_om, name_am, ST_AsGeoJSON(geom, 6)::json as g from woreda order by code`;
  return rows.map((w) => ({
    type: 'Feature',
    geometry: w.g,
    properties: { Admin_Code: w.code, Pcode: w.pcode, Woreda: w.name_en, Name_OM: orNull(w.name_om), Name_AM: orNull(w.name_am) },
  }));
}

const LAYERS: Record<string, [string, () => Promise<unknown[]>]> = {
  sites: ['Tourist_Sites', sites],
  facilities: ['Public_Facilities', facilities],
  roads: ['Road_Networks', roads],
  woredas: ['Woredas', woredas],
};

export async function GET(_request: Request, { params }: { params: Promise<{ layer: string }> }) {
  const { layer } = await params;
  const entry = LAYERS[layer];
  if (!entry) return new Response('Not found', { status: 404 });
  const [name, build] = entry;
  const body = JSON.stringify({ type: 'FeatureCollection', name, features: await build() });
  return new Response(body, {
    headers: {
      'Content-Type': 'application/geo+json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}_${new Date().toISOString().slice(0, 10)}.geojson"`,
      'Cache-Control': 'no-store',
    },
  });
}
