import { unstable_cache } from 'next/cache';

import { sql } from './db';
import { CONDITION, ROAD_CLASS, SURFACE, WET_SEASON, pick } from './labels';
import { stringsFor } from './strings';
import type { Basemap, Fact, FacilityPin, FacilityType, SearchCard, SiteCard, SiteDetail, Taxonomy } from './types';

/* Everything the public pages read. Only published rows leave this file.

   Each read is cached under the `places` tag: the public site is served from
   the cache, and an admin save calls revalidateTag('places') to refresh it. */

export const PLACES_TAG = 'places';
const cached = <A extends unknown[], R>(fn: (...args: A) => Promise<R>, key: string) =>
  unstable_cache(fn, [key], { tags: [PLACES_TAG], revalidate: 3600 });

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/* -- the map frame: Oromia, its zones, and the road layer ------------------- */
export const getBasemap = cached(async (lang: string): Promise<Basemap> => {
  const [frame] = await sql`
    select ST_AsGeoJSON(ST_SimplifyPreserveTopology(ST_Union(geom), 0.01), 4)::json as region,
           ST_XMin(ST_Extent(geom)) as min_lon, ST_XMax(ST_Extent(geom)) as max_lon,
           ST_YMin(ST_Extent(geom)) as min_lat, ST_YMax(ST_Extent(geom)) as max_lat
    from zone`;
  const zones = await sql`
    select z.pcode, z.name_om, z.name_en, z.name_am,
           ST_AsGeoJSON(ST_SimplifyPreserveTopology(z.geom, 0.004), 4)::json as geometry,
           ST_XMin(z.geom) as min_lon, ST_XMax(z.geom) as max_lon, ST_YMin(z.geom) as min_lat, ST_YMax(z.geom) as max_lat,
           ST_Y(ST_PointOnSurface(z.geom)) as label_lat, ST_X(ST_PointOnSurface(z.geom)) as label_lon,
           (select count(*)::int from site s join woreda w on w.code = s.woreda
             where w.zone = z.pcode and s.status = 'published' and s.geom is not null) as site_count,
           (select count(*)::int from facility f join woreda w on w.code = f.woreda
             where w.zone = z.pcode and f.status = 'published') as facility_count
    from zone z order by z.name_en`;
  const roads = await sql`
    select code, coalesce(nullif(name_en, ''), nullif(name_om, ''), name_am) as name,
           road_class, surface, condition, wet_season, length_km,
           ST_AsGeoJSON(ST_Simplify(geom, 0.0001), 5)::json as geometry
    from road where status = 'published' and geom is not null`;
  return {
    bounds: {
      minLat: frame.min_lat ?? 3.4, maxLat: frame.max_lat ?? 10.4,
      minLon: frame.min_lon ?? 34.1, maxLon: frame.max_lon ?? 43.1,
    },
    region: frame.region,
    zones: zones.map((z) => ({
      pcode: z.pcode,
      name: pick(z, 'name', lang),
      bounds: { minLat: z.min_lat, maxLat: z.max_lat, minLon: z.min_lon, maxLon: z.max_lon },
      label_at: [z.label_lat, z.label_lon] as [number, number],
      geometry: z.geometry,
      site_count: z.site_count,
      facility_count: z.facility_count,
    })),
    roads: roads.map((r) => ({
      type: 'Feature' as const,
      geometry: r.geometry,
      properties: {
        code: r.code ?? '',
        name: r.name ?? '',
        class: r.road_class,
        class_label: ROAD_CLASS[r.road_class] ?? '',
        surface: SURFACE[r.surface] ?? '',
        condition: CONDITION[r.condition] ?? '',
        wet_season: WET_SEASON[r.wet_season] ?? '',
        length_km: r.length_km,
      },
    })),
  };
}, 'basemap');

/* -- woreda outlines of one zone (fetched when the zone is chosen) ---------- */
export const getZoneWoredas = cached(async (pcode: string, lang: string) => {
  const rows = await sql`
    select code, name_om, name_en, name_am,
           ST_AsGeoJSON(ST_SimplifyPreserveTopology(geom, 0.001), 5)::json as geometry
    from woreda where zone = ${pcode} order by name_en`;
  return {
    type: 'FeatureCollection' as const,
    features: rows.map((r) => ({
      type: 'Feature' as const,
      geometry: r.geometry,
      properties: { code: r.code, name: pick(r, 'name', lang) },
    })),
  };
}, 'zone-woredas');

/* -- services: every published facility, small enough to send whole ---------- */
export const getFacilities = cached(async (lang: string): Promise<{ pins: FacilityPin[]; types: FacilityType[] }> => {
  const [rows, types] = await Promise.all([
    sql`
      select f.id, f.code, f.name_om, f.name_en, f.name_am, f.type, f.phone, f.town, f.osm_id,
             t.name_om as t_name_om, t.name_en as t_name_en, t.name_am as t_name_am,
             w.name_om as w_name_om, w.name_en as w_name_en, w.name_am as w_name_am, w.zone,
             ST_Y(f.geom) as lat, ST_X(f.geom) as lon
      from facility f join facility_type t on t.slug = f.type left join woreda w on w.code = f.woreda
      where f.status = 'published'`,
    sql`select slug, name_om, name_en, name_am, icon from facility_type order by name_en`,
  ]);
  return {
    pins: rows.map((r) => {
      const name = pick(r, 'name', lang);
      const alt = ['om', 'en', 'am'].map((c) => r[`name_${c}`]).find((v) => v && v !== name) ?? null;
      return {
        id: r.id, code: r.code, name, alt_name: alt, type: r.type, type_name: pick(r, 't_name', lang),
        lat: +Number(r.lat).toFixed(6), lon: +Number(r.lon).toFixed(6),
        phone: r.phone, town: r.town, woreda: pick(r, 'w_name', lang) || null, zone: r.zone ?? null,
        from_osm: Boolean(r.osm_id),
      };
    }),
    types: types.map((t) => ({ slug: t.slug, name: pick(t, 'name', lang), icon: t.icon })),
  };
}, 'facilities');

/* -- categories with their counts ----------------------------------------- */
export const getTaxonomy = cached(async (lang: string): Promise<Taxonomy> => {
  const rows = await sql`
    select c.*, count(s.id)::int as site_count
    from category c left join site s on s.category = c.slug and s.status = 'published'
    group by c.slug order by c.sort, c.name_en`;
  return {
    categories: rows
      .filter((c) => c.site_count > 0)
      .map((c) => ({ slug: c.slug, name: pick(c, 'name', lang), icon: c.icon, color: c.color, site_count: c.site_count })),
  };
}, 'taxonomy');

/* -- site cards: map pins, search rows, the nearby strip ------------------ */
const cardColumns = sql`
  s.slug, s.name_om, s.name_en, s.name_am, s.alt_names, s.category, s.verification,
  c.name_om as c_name_om, c.name_en as c_name_en, c.name_am as c_name_am,
  w.name_om as w_name_om, w.name_en as w_name_en, w.name_am as w_name_am, w.zone,
  ST_Y(s.geom) as lat, ST_X(s.geom) as lon,
  (select url from photo p where p.site_id = s.id and p.shown order by p.sort, p.id limit 1) as thumbnail,
  (select count(*)::int from photo p where p.site_id = s.id and p.shown) as photo_count`;

function toCard(r: Row, lang: string): SearchCard {
  const name = pick(r, 'name', lang);
  const alt = ['om', 'en', 'am'].map((c) => r[`name_${c}`]).find((v) => v && v !== name) ?? null;
  return {
    slug: r.slug,
    name,
    alt_name: alt,
    category: r.category ? pick(r, 'c_name', lang) || null : null,
    category_slug: r.category,
    woreda: pick(r, 'w_name', lang) || null,
    thumbnail: r.thumbnail,
    photo_count: r.photo_count,
    verified: r.verification === 'field_verified',
    zone: r.zone ?? null,
    geom: r.lat == null ? null : [r.lat, r.lon],
    search: [r.name_om, r.name_en, r.name_am, r.alt_names].join(' ').toLowerCase(),
  };
}

export const getSiteCards = cached(async (lang: string): Promise<SearchCard[]> => {
  const rows = await sql`
    select ${cardColumns}
    from site s left join category c on c.slug = s.category left join woreda w on w.code = s.woreda
    where s.status = 'published'
    order by coalesce(nullif(s.name_en, ''), s.name_om)`;
  return rows.map((r) => toCard(r, lang));
}, 'site-cards');

/* -- one site, with photos, facts and what is nearby ---------------------- */
export const getSite = cached(async (slug: string, lang: string): Promise<SiteDetail | null> => {
  const [s] = await sql`
    select s.*, ST_Y(s.geom) as lat, ST_X(s.geom) as lon,
           c.icon as c_icon, c.name_om as c_name_om, c.name_en as c_name_en, c.name_am as c_name_am,
           w.name_om as w_name_om, w.name_en as w_name_en, w.name_am as w_name_am
    from site s left join category c on c.slug = s.category left join woreda w on w.code = s.woreda
    where s.slug = ${slug} and s.status = 'published'`;
  if (!s) return null;

  const t = stringsFor(lang);
  const photos = await sql`
    select id, url, caption, credit from photo where site_id = ${s.id} and shown order by sort, id`;

  const facts: Fact[] = [];
  const add = (key: string, fallback: string, value: unknown, icon: string) => {
    if (value !== null && value !== undefined && value !== '') facts.push({ key: t[key] ?? fallback, value: String(value), icon });
  };
  add('site.elevation', 'Elevation', s.elevation_m ? `${Math.round(s.elevation_m).toLocaleString('en')} m` : null, 'mountain');
  add('site.from_addis', 'From Addis Ababa', s.dist_addis_km ? `${s.dist_addis_km} km` : null, 'map-pin');
  add('site.from_adama', 'From Adama', s.dist_adama_km ? `${s.dist_adama_km} km` : null, 'map-pin');
  add('site.best_season', 'Best season', s.best_season, 'calendar');
  add('site.entrance_fee', 'Entrance fee', s.entrance_fee, 'ticket');
  add('site.opening_hours', 'Opening hours', s.opening_hours, 'clock');
  add('site.nearest_town', 'Nearest town', s.nearest_town, 'building');
  add('site.managing_office', 'Managing office', s.managing_office, 'landmark');

  let nearbyFacilities: SiteDetail['nearby_facilities'] = [];
  let nearbySites: SiteCard[] = [];
  if (s.geom) {
    const here = sql`(select geom::geography from site where id = ${s.id})`;
    // Proximity analysis: published services within 10 km, sites within 20 km.
    const fac = await sql`
      select f.id, f.code, f.name_om, f.name_en, f.name_am, f.phone, t.icon,
             t.name_om as t_name_om, t.name_en as t_name_en, t.name_am as t_name_am,
             round((ST_Distance(f.geom::geography, ${here}) / 1000)::numeric, 1)::float as km
      from facility f join facility_type t on t.slug = f.type
      where f.status = 'published' and ST_DWithin(f.geom::geography, ${here}, 10000)
      order by km limit 12`;
    nearbyFacilities = fac.map((f) => ({
      id: f.id, code: f.code ?? '', name: pick(f, 'name', lang) || pick(f, 't_name', lang), type: pick(f, 't_name', lang),
      icon: f.icon, phone: f.phone, distance_km: f.km,
    }));
    const others = await sql`
      select ${cardColumns}
      from site s left join category c on c.slug = s.category left join woreda w on w.code = s.woreda
      where s.status = 'published' and s.slug <> ${slug}
        and ST_DWithin(s.geom::geography, ${here}, 20000)
      order by ST_Distance(s.geom::geography, ${here}) limit 6`;
    nearbySites = others.map((r) => {
      const { search: _search, ...card } = toCard(r, lang); // eslint-disable-line @typescript-eslint/no-unused-vars
      return card;
    });
  }

  const names: SiteDetail['names'] = {};
  for (const code of ['om', 'am', 'en'] as const) if (s[`name_${code}`]) names[code] = s[`name_${code}`];

  return {
    slug: s.slug,
    name: pick(s, 'name', lang),
    names,
    alt_names: s.alt_names ? String(s.alt_names).split(';').map((v: string) => v.trim()).filter(Boolean) : [],
    description: pick(s, 'description', lang) || null,
    history: s.history,
    category: s.category ? { slug: s.category, name: pick(s, 'c_name', lang), icon: s.c_icon } : null,
    woreda: s.woreda ? { code: s.woreda, name: pick(s, 'w_name', lang) } : null,
    geom: s.lat == null ? null : [s.lat, s.lon],
    contact_name: s.contact_name,
    contact_phone: s.contact_phone,
    field_verified: s.verification === 'field_verified',
    photos: photos.map((p) => ({ id: p.id, url: p.url, caption: p.caption || null, credit: p.credit })),
    facts,
    nearby_facilities: nearbyFacilities,
    nearby_sites: nearbySites,
  };
}, 'site');

export const getPublishedSlugs = cached(async (): Promise<string[]> => {
  const rows = await sql`select slug from site where status = 'published'`;
  return rows.map((r) => r.slug);
}, 'slugs');
