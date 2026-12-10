/* Loads Oromia's 22 zones and 349 woredas into the `zone` and `woreda` tables.

   Source: OCHA COD-AB for Ethiopia (HDX "cod-ab-eth", v04, valid from
   2025-01-01, CC BY-IGO), the same dataset the first 16 woredas came from.

   Two ways to run it:

     node scripts/load-oromia.mjs <folder with eth_admin2.geojson and eth_admin3.geojson>
         Reads the HDX download, simplifies it in PostGIS, loads it, and writes
         the simplified result to data/reference/boundaries/oromia_*.geojson.

     node scripts/load-oromia.mjs
         Loads those committed, already simplified files (use this for Neon).

   Safe to re-run. The 16 East Shewa woredas keep their GIS-team codes
   (CZ_W001-016) and their original geometry; every other woreda uses its
   pcode as its code. Names are cleaned on the way in: COD-AB adds "(OR)" or a
   zone name in brackets to tell same-named woredas in other regions apart,
   which an Oromia-only map doesn't need. */

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';

import postgres from 'postgres';

if (!process.env.DATABASE_URL && existsSync('.env.local')) process.loadEnvFile('.env.local');
if (!process.env.DATABASE_URL) {
  console.error('Set DATABASE_URL first (or keep it in .env.local).');
  process.exit(1);
}

const OUT_DIR = path.join('data', 'reference', 'boundaries');
const ZONES_FILE = path.join(OUT_DIR, 'oromia_zones.geojson');
const WOREDAS_FILE = path.join(OUT_DIR, 'oromia_woredas.geojson');

/* Afaan Oromoo and Amharic zone names. COD-AB only carries English. */
const ZONE_NAMES = {
  ET0401: ['Wallagga Lixaa', 'ምዕራብ ወለጋ'],
  ET0402: ['Wallagga Bahaa', 'ምስራቅ ወለጋ'],
  ET0403: ['Iluu Abbaa Booraa', 'ኢሉ አባ ቦራ'],
  ET0404: ['Jimmaa', 'ጅማ'],
  ET0405: ['Shawaa Lixaa', 'ምዕራብ ሸዋ'],
  ET0406: ['Shawaa Kaabaa', 'ሰሜን ሸዋ'],
  ET0407: ['Shawaa Bahaa', 'ምስራቅ ሸዋ'],
  ET0408: ['Arsii', 'አርሲ'],
  ET0409: ['Harargee Lixaa', 'ምዕራብ ሐረርጌ'],
  ET0410: ['Harargee Bahaa', 'ምስራቅ ሐረርጌ'],
  ET0411: ['Baalee', 'ባሌ'],
  ET0412: ['Booranaa', 'ቦረና'],
  ET0413: ['Shawaa Kibba Lixaa', 'ደቡብ ምዕራብ ሸዋ'],
  ET0414: ['Gujii', 'ጉጂ'],
  ET0415: ['Gujii Lixaa', 'ምዕራብ ጉጂ'],
  ET0416: ['Bunnoo Baddallee', 'ቡኖ በደሌ'],
  ET0417: ['Arsii Lixaa', 'ምዕራብ አርሲ'],
  ET0418: ['Qellem Wallaggaa', 'ቄለም ወለጋ'],
  ET0419: ['Horroo Guduruu Wallaggaa', 'ሆሮ ጉድሩ ወለጋ'],
  ET0420: ['Magaalaa Sheger', 'ሸገር ከተማ'],
  ET0421: ['Baalee Bahaa', 'ምስራቅ ባሌ'],
  ET0422: ['Booranaa Bahaa', 'ምስራቅ ቦረና'],
};

/* Afaan Oromoo names for the East Shewa woredas. */
const WOREDA_OM = {
  ET040701: 'Fantaallee', ET040702: 'Boosat', ET040703: 'Adaamaa', ET040704: 'Loomee',
  ET040705: 'Gimbichuu', ET040706: "Adaa'aa", ET040707: 'Dugdaa',
  ET040708: 'Adaamii Tulluu Jiddoo Kombolchaa', ET040709: 'Magaalaa Bishooftuu', ET040710: 'Booraa',
  ET040711: 'Liiban Cuqqaalaa', ET040712: 'Aqaaqii', ET040714: 'Magaalaa Adaamaa',
  ET040797: 'Magaalaa Mojoo', ET040798: 'Magaalaa Baatuu', ET040799: 'Magaalaa Matahaaraa',
};

function cleanName(name) {
  return String(name ?? '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\btown\b/g, 'Town')
    .replace(/\s+/g, ' ')
    .trim();
}

const sql = postgres(process.env.DATABASE_URL, { prepare: false, max: 1, onnotice: () => {} });

await sql.unsafe(`
  create table if not exists zone (
    pcode    text primary key,
    name_om  text not null default '',
    name_en  text not null default '',
    name_am  text not null default '',
    geom     geometry(MultiPolygon, 4326) not null
  );
  create index if not exists zone_geom on zone using gist (geom);
  alter table woreda add column if not exists zone text references zone(pcode);
`);

const source = process.argv[2];
let zones;
let woredas;
if (source) {
  const read = (file) => JSON.parse(readFileSync(path.join(source, file), 'utf8')).features;
  zones = read('eth_admin2.geojson')
    .filter((f) => f.properties.adm1_srcid === 'ET04')
    .map((f) => ({ pcode: f.properties.adm2_srcid, name_en: cleanName(f.properties.adm2_name), geometry: f.geometry, tol: 0.002 }));
  woredas = read('eth_admin3.geojson')
    .filter((f) => f.properties.adm1_srcid === 'ET04')
    .map((f) => ({
      pcode: f.properties.adm3_srcid, zone: f.properties.adm2_srcid,
      name_en: cleanName(f.properties.adm3_name), geometry: f.geometry, tol: 0.0005,
    }));
} else {
  const read = (file) => JSON.parse(readFileSync(file, 'utf8')).features;
  zones = read(ZONES_FILE).map((f) => ({ ...f.properties, geometry: f.geometry, tol: 0 }));
  woredas = read(WOREDAS_FILE).map((f) => ({ ...f.properties, geometry: f.geometry, tol: 0 }));
}

const geomSql = (g, tol) => sql`
  ST_Multi(ST_CollectionExtract(ST_MakeValid(
    ST_SimplifyPreserveTopology(ST_SetSRID(ST_GeomFromGeoJSON(${JSON.stringify(g)}), 4326), ${tol})
  ), 3))::geometry(MultiPolygon, 4326)`;

for (const z of zones) {
  const [om, am] = ZONE_NAMES[z.pcode] ?? ['', ''];
  await sql`
    insert into zone (pcode, name_en, name_om, name_am, geom)
    values (${z.pcode}, ${z.name_en}, ${z.name_om || om}, ${z.name_am || am}, ${geomSql(z.geometry, z.tol)})
    on conflict (pcode) do update set name_en = excluded.name_en, name_om = excluded.name_om,
      name_am = excluded.name_am, geom = excluded.geom`;
}
console.log(`${zones.length} zones`);

let added = 0;
for (const w of woredas) {
  const om = w.name_om || WOREDA_OM[w.pcode] || '';
  const [existing] = await sql`select code from woreda where pcode = ${w.pcode}`;
  if (existing) {
    // Keep the GIS team's code and the original, unsimplified outline.
    await sql`update woreda set zone = ${w.zone}, name_en = ${w.name_en},
                name_om = coalesce(nullif(${om}, ''), name_om) where pcode = ${w.pcode}`;
  } else {
    await sql`
      insert into woreda (code, pcode, zone, name_en, name_om, name_am, geom)
      values (${w.code || w.pcode}, ${w.pcode}, ${w.zone}, ${w.name_en}, ${om}, ${w.name_am || ''}, ${geomSql(w.geometry, w.tol)})`;
    added++;
  }
}
console.log(`${woredas.length} woredas (${added} new)`);

// Records whose pin lies in a woreda but were never assigned one.
for (const table of ['site', 'facility', 'road']) {
  const r = await sql`
    update ${sql(table)} t set woreda = w.code from woreda w
    where t.woreda is null and t.geom is not null and ST_Contains(w.geom, ST_PointOnSurface(t.geom))`;
  if (r.count) console.log(`${table}: ${r.count} given a woreda`);
}

if (source) {
  const fc = (rows) => JSON.stringify({ type: 'FeatureCollection', features: rows.map(({ geometry, ...properties }) => ({ type: 'Feature', properties, geometry })) });
  const zoneRows = await sql`
    select pcode, name_en, name_om, name_am, ST_AsGeoJSON(geom, 5)::json as geometry from zone order by pcode`;
  const woredaRows = await sql`
    select code, pcode, zone, name_en, name_om, name_am, ST_AsGeoJSON(geom, 5)::json as geometry
    from woreda where zone is not null order by pcode`;
  writeFileSync(ZONES_FILE, fc(zoneRows));
  writeFileSync(WOREDAS_FILE, fc(woredaRows));
  console.log(`wrote ${ZONES_FILE} and ${WOREDAS_FILE}`);
}

await sql.end();
