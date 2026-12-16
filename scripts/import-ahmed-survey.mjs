/* Imports Ahmed's field sheet
   (data/reference/TOURISM_DESTINATIONS_AND_SUPPORT_FACILITIES_Data_collectedAhmed.xlsx):
   10 tourist sites and 36 support facilities around Bishoftu, Gelan and Aba Samuel.

     node scripts/import-ahmed-survey.mjs           shows what would change
     node scripts/import-ahmed-survey.mjs --apply   changes it

   The coordinates were checked against the woreda boundaries and the records
   already in the database (16 Dec 2026):
   - A row that matches an existing record (same place, under 200 m away) moves
     that record to Ahmed's GPS point (lakes: within 1 km, as the
     existing pin is mid-lake and Ahmed's is on the shore) and marks it field-verified. Its name,
     phone and notes are filled from the sheet. It keeps its status.
   - Every other row becomes a new published record (the user asked for all
     of them on the map, not drafts; open questions are in its Known problem).
   - Rows 19 and 28 of the facility sheet are the same bank, 9 m apart; it is
     imported once.
   Like a save in /manage, each touched record gets its woreda from its pin
   and a register code if it has none. Safe to re-run: a record already
   carrying this source is left alone.

   The public pages cache places for up to an hour. To see the import at once,
   save any record in /manage (that clears the cache) or, in development,
   delete .next/cache/fetch-cache and restart `npm run dev`. */

import { existsSync } from 'node:fs';

import postgres from 'postgres';

if (!process.env.DATABASE_URL && existsSync('.env.local')) process.loadEnvFile('.env.local');
const apply = process.argv.includes('--apply');
const sql = postgres(process.env.DATABASE_URL, { prepare: false, max: 1 });

const SOURCE = 'ASTU field survey by Ahmed (Tourism destinations and support facilities sheet, 2026)';
const COLLECTED_BY = 'Ahmed';
const CATEGORY_NOTE = 'Category set on import; the sheet gave none. Check it.';

/* Sites. `match` is the name of the record already in the database. */
const SITES = [
  { no: 1, name: 'Lake Bishoftu', lat: 8.74611073, lng: 38.98381072, match: 'Lake Bishoftu' },
  { no: 2, name: 'Lake Kuriftu', lat: 8.77930136, lng: 39.00239502, match: 'Lake Kuriftu' },
  { no: 3, name: 'Lake Babogaya', lat: 8.79161167, lng: 38.99153007, match: 'Lake Babogaya' },
  { no: 4, name: 'Lake Hora (Hora Arsadi)', lat: 8.76589449, lng: 38.99561938, match: 'Lake Hora (Hora Arsadi)' },
  { no: 5, name: 'Lake Aranguadi (Green Lake)', lat: 8.69388944, lng: 38.98012749, match: 'Lake Aranguadi (Green Lake)' },
  { no: 6, name: 'Aba Samuel Dam', alt: 'Abasamuel Dam', category: 'lake', lat: 8.75596071, lng: 38.71788246, issues: CATEGORY_NOTE },
  { no: 7, name: 'Aba Samuel Power Station and Waterfall', alt: 'Abasamuel', category: 'waterfall', lat: 8.75081315, lng: 38.71610959, issues: CATEGORY_NOTE },
  { no: 8, name: 'Aba Samuel Cave and Waterfall', alt: 'Holqa', category: 'cave', lat: 8.75483745, lng: 38.71489789 },
  { no: 9, name: 'Aba Samuel Gravity Dam', alt: 'Hidha Guddicha', category: 'lake', lat: 8.78752962, lng: 38.70592669, issues: CATEGORY_NOTE },
  { no: 10, name: 'Akaki River Waterfall', category: 'waterfall', lat: 8.7733697, lng: 38.70818661, issues: CATEGORY_NOTE },
];

/* Two service types the sheet uses and the app lacked. Their codes stay in
   the GIS team's OTH series, which their geodatabase already knows. */
const NEW_TYPES = [
  { slug: 'recreation', name_en: 'Recreation', name_om: 'Bashannana', name_am: 'መዝናኛ',
    code_prefix: 'OTH', icon: 'umbrella', color: '#0d9488' },
  { slug: 'utilities', name_en: 'Utilities (power, water)', name_om: "Tajaajila Bu'uuraa (ibsaa, bishaan)", name_am: 'የመሠረተ ልማት አገልግሎት (መብራት፣ ውሃ)',
    code_prefix: 'OTH', icon: 'bolt', color: '#475569' },
];

const ACC = 'hotel-lodge-resort-guest-house';
const FUEL = 'fuel-station';
/* Facilities. Phones lost their leading 0 in Excel; it is put back. */
const FACILITIES = [
  { no: 1, name: 'Babogaya Resort', type: ACC, lat: 8.79306283, lng: 38.99055559, town: 'Bishoftu', match: 'Babogaya Resort' },
  { no: 2, name: 'Babogaya Restaurant', type: 'restaurant', lat: 8.79177022, lng: 38.99137646, town: 'Bishoftu' },
  { no: 3, name: 'Adulala Beach', type: 'recreation', lat: 8.79137649, lng: 38.99533113, town: 'Bishoftu',
    notes: 'Lakeside beach and waterfront recreation.' },
  { no: 4, name: 'Adulala Resort and Spa', type: ACC, lat: 8.79367394, lng: 38.996357896, town: 'Bishoftu', phone: '0911491050',
    notes: 'Email: event@adulalaresort.com', match: 'Adulala Resort' },
  { no: 5, name: 'Babo Gaya Youth Resort', type: ACC, lat: 8.78454779, lng: 38.99752705, town: 'Bishoftu',
    notes: 'Recreation and hiking resort.' },
  { no: 6, name: 'EV Charging Station (Kuriftu)', type: 'ev-charging-station', lat: 8.78092669, lng: 39.00302822, town: 'Bishoftu',
    notes: 'AC charger.' },
  { no: 7, name: 'ATM and POS (Kuriftu)', type: 'bank', lat: 8.78069898, lng: 39.00320982, town: 'Bishoftu', match: 'DB ATM &POS (Kuriftu)' },
  { no: 8, name: 'Kuriftu Resort & Spa', type: ACC, lat: 8.78146942, lng: 39.00286957, town: 'Bishoftu', phone: '0924949494 / 0911091185',
    notes: 'Website: www.kurifturesort.com', match: 'Kiruftu resort' },
  { no: 9, name: 'Commercial Bank of Ethiopia (Kuriftu Branch)', type: 'bank', lat: 8.76109186, lng: 38.99945802, town: 'Bishoftu' },
  { no: 10, name: 'Kuriftu Security Post', type: 'police-station', lat: 8.78081658, lng: 39.00306363, town: 'Bishoftu', phone: '0920046355',
    notes: 'Security for resort visitors. Contact: Abebe Lema.' },
  { no: 11, name: 'TotalEnergies Bishoftu', type: FUEL, lat: 8.74768119, lng: 38.98026374, town: 'Bishoftu', phone: '0911456278',
    notes: 'Contact: Alemayehu. Website: https://totalenergies.et' },
  { no: 12, name: 'Commercial Bank of Ethiopia (Bishoftu Branch)', type: 'bank', lat: 8.74900519, lng: 38.98361036, town: 'Bishoftu',
    match: 'Commercial Bank of Ethiopia (Bishoftu Branch)' },
  { no: 13, name: 'Bishoftu Post Office', type: 'communications', lat: 8.74991598, lng: 38.98332786, town: 'Bishoftu', phone: '011 433 8435' },
  { no: 14, name: 'Bishoftu Comprehensive Specialized Hospital', type: 'hospital-clinic', lat: 8.75030682, lng: 38.982266868, town: 'Bishoftu', phone: '8514' },
  { no: 15, name: 'Bishoftu Bus Station', type: 'bus-station', lat: 8.74960416, lng: 38.9696307503, town: 'Bishoftu', match: 'Bishoftu Bus Station' },
  { no: 16, name: 'OiLibya Bishoftu', type: FUEL, lat: 8.74761071965, lng: 38.983318634, town: 'Bishoftu', phone: '0995882729', match: 'Oilibya' },
  { no: 17, name: 'Atlas Resort', type: ACC, lat: 8.83118005, lng: 38.84141964, town: 'Gelan', phone: '0911234933',
    issues: 'The sheet gives the town as Bishoftu, but the GPS point is in Gelan, about 15 km away. Check which is right.' },
  { no: 18, name: 'Commercial Bank of Ethiopia (Gelan Branch)', type: 'bank', lat: 8.83095926, lng: 38.84362824, town: 'Gelan' },
  { no: 19, name: 'Cooperative Bank of Oromia (Gelan Branch)', type: 'bank', lat: 8.83016743, lng: 38.84375432, town: 'Gelan',
    notes: 'Listed twice in the sheet (rows 19 and 28, 9 m apart).' },
  { no: 20, name: 'Gelan Bus Station', type: 'bus-station', lat: 8.83492906, lng: 38.83503838, town: 'Gelan' },
  { no: 21, name: 'Gelan Health Center', type: 'hospital-clinic', lat: 8.83282713, lng: 38.81888408, town: 'Gelan' },
  { no: 22, name: 'Aba Samuel Health Center', type: 'hospital-clinic', lat: 8.77250235, lng: 38.74402817, town: 'Aba Samuel', phone: '0915528794',
    notes: 'Contact: Monenus Ashabir.' },
  { no: 23, name: 'Aba Samuel Police Station', type: 'police-station', lat: 8.77238215, lng: 38.74369219, town: 'Aba Samuel' },
  { no: 24, name: 'Akaki Substation (end of asphalt)', type: 'utilities', lat: 8.82339596, lng: 38.80153688, town: 'Akaki',
    notes: 'Electricity substation.' },
  { no: 25, name: 'JFM Fuel Station (Gelan)', type: FUEL, lat: 8.84266504, lng: 38.82125347, town: 'Gelan', phone: '0940409120',
    issues: 'The point lies about 240 m outside the Galan woreda boundary, so no woreda is set. Check the point.' },
  { no: 26, name: 'NOC Gelan', type: FUEL, lat: 8.84084404, lng: 38.8247705, town: 'Gelan' },
  { no: 27, name: 'Golden Petroleum (Gelan)', type: FUEL, lat: 8.83048688, lng: 38.84206828, town: 'Gelan' },
  // no: 28 is row 19 again.
  { no: 29, name: 'TAF Energies Fuel Depot No. 1 (Gelan)', type: FUEL, lat: 8.82485299, lng: 38.86217977, town: 'Gelan',
    notes: 'Fuel storage and distribution depot.' },
  { no: 30, name: 'Gold Mark International Hotel', type: ACC, lat: 8.75161793, lng: 38.96082567, town: 'Bishoftu', phone: '0114300707',
    notes: 'Website: https://goldmarkinternationalhotel.com', match: 'Gold Mark Hotel' },
  { no: 31, name: 'Babugaya Hotel', type: ACC, lat: 8.75129682, lng: 38.96084849, town: 'Bishoftu', phone: '0114300338' },
  { no: 32, name: 'Pyramid Hotels and Resorts', type: ACC, lat: 8.74683081, lng: 38.98378436, town: 'Bishoftu', phone: '0970296688',
    notes: 'Website: https://pyramidresortet.com', match: 'Pyramid resorts and spa' },
  { no: 33, name: 'EV Charging Station (Pyramid)', type: 'ev-charging-station', lat: 8.74687828, lng: 38.9840903, town: 'Bishoftu' },
  { no: 34, name: 'Noora Resort', type: ACC, lat: 8.73994865, lng: 38.97567596, town: 'Bishoftu', phone: '0979484848',
    notes: 'Website: http://nooraresort.com' },
  { no: 35, name: 'NOC (Lake Cheleleka)', type: FUEL, lat: 8.75137557, lng: 38.96640014, town: 'Bishoftu', phone: '0910270126', match: 'NOC' },
  { no: 36, name: 'Bishoftu Police Station', type: 'police-station', lat: 8.74976147, lng: 38.98269007, town: 'Bishoftu', phone: '0114300130 / 31' },
];

const point = (r) => sql`ST_SetSRID(ST_MakePoint(${r.lng}, ${r.lat}), 4326)`;

function slugify(text) {
  return text.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'site';
}

/* A lake's point sits mid-lake in OpenStreetMap; Ahmed stood on the shore, so sites match within 1 km. */
async function findMatch(tx, table, r) {
  const radius = table === 'site' ? 1000 : 200;
  const rows = await tx`
    select id, code, name_en, source, round(ST_Distance(geom::geography, ${point(r)}::geography)) as d
    from ${tx(table)}
    where lower(name_en) = lower(${r.match}) and ST_DWithin(geom::geography, ${point(r)}::geography, ${radius})
    order by d limit 1`;
  return rows[0];
}

async function nextCode(tx, table, prefix) {
  const [row] = await tx`
    select coalesce(max(substring(code from ${'^' + prefix + '([0-9]+)$'})::int), 0) + 1 as n
    from ${tx(table)} where code ~ ${'^' + prefix + '[0-9]+$'}`;
  return `${prefix}${String(row.n).padStart(3, '0')}`;
}

/* What a save in /manage does after the point changes. */
async function afterSave(tx, table, id, prefix) {
  await tx`update ${tx(table)} t set woreda = w.code from woreda w
           where t.id = ${id} and ST_Contains(w.geom, t.geom)`;
  const [row] = await tx`select code, woreda from ${tx(table)} where id = ${id}`;
  let code = row.code;
  if (!code) {
    code = await nextCode(tx, table, prefix);
    await tx`update ${tx(table)} set code = ${code} where id = ${id}`;
  }
  return `${code} ${row.woreda ?? '(no woreda)'}`;
}

const log = [];

await sql.begin(async (tx) => {
  for (const t of NEW_TYPES) {
    const [row] = await tx`insert into facility_type ${tx(t)} on conflict (slug) do nothing returning slug`;
    if (row) log.push(`facility type ${t.slug}: added`);
  }
  const prefixes = Object.fromEntries((await tx`select slug, code_prefix from facility_type`).map((t) => [t.slug, t.code_prefix]));

  for (const r of SITES) {
    const fields = { location_quality: 'gps', verification: 'field_verified', collected_by: COLLECTED_BY };
    const [done] = await tx`select id, status from site where name_en = ${r.name} and source like ${'%' + SOURCE}`;
    if (done?.status === 'draft') {
      await tx`update site set status = 'published', updated_at = now() where id = ${done.id}`;
      log.push(`site ${r.no} ${r.name}: published`);
      continue;
    }
    if (done) { log.push(`site ${r.no} ${r.name}: already imported`); continue; }
    if (r.match) {
      const m = await findMatch(tx, 'site', r);
      if (!m) { log.push(`site ${r.no} ${r.name}: NO MATCH for "${r.match}", skipped`); continue; }
      await tx`update site set geom = ${point(r)}, ${tx(fields)},
                 source = ${m.source ? m.source + '; GPS point: ' + SOURCE : SOURCE},
                 issues = case when issues like 'Needs field check: %'
                   then upper(substr(issues, 20, 1)) || substr(issues, 21) else issues end,
                 updated_at = now()
               where id = ${m.id}`;
      log.push(`site ${r.no} ${r.name}: moved #${m.id} by ${m.d} m -> ${await afterSave(tx, 'site', m.id, 'TS')}`);
    } else {
      const base = slugify(r.name);
      const [taken] = await tx`select count(*)::int as n from site where slug = ${base} or slug like ${base + '-%'}`;
      const [row] = await tx`insert into site ${tx({
        ...fields, source: SOURCE, status: 'published', name_en: r.name, alt_names: r.alt ?? '', category: r.category,
        slug: taken.n ? `${base}-${taken.n + 1}` : base, issues: r.issues ?? '',
      })} returning id`;
      await tx`update site set geom = ${point(r)} where id = ${row.id}`;
      log.push(`site ${r.no} ${r.name}: new #${row.id} -> ${await afterSave(tx, 'site', row.id, 'TS')}`);
    }
  }

  for (const r of FACILITIES) {
    const fields = {
      name_en: r.name, type: r.type, town: r.town ?? '', location_quality: 'gps', verification: 'field_verified',
    };
    if (r.phone) fields.phone = r.phone;
    const [done] = await tx`select id, type, status from facility where name_en = ${r.name} and source like ${'%' + SOURCE}`;
    if (done && (done.type !== r.type || done.status === 'draft')) {
      // Imported as a draft, or before its type existed (then the note saying so goes).
      await tx`update facility set type = ${r.type}, status = 'published',
                 issues = ${done.type !== r.type ? r.issues ?? '' : tx`issues`}, updated_at = now()
               where id = ${done.id}`;
      log.push(`facility ${r.no} ${r.name}: ${done.type !== r.type ? `type ${done.type} -> ${r.type}, ` : ''}published`);
      continue;
    }
    if (done) { log.push(`facility ${r.no} ${r.name}: already imported`); continue; }
    if (r.match) {
      const m = await findMatch(tx, 'facility', r);
      if (!m) { log.push(`facility ${r.no} ${r.name}: NO MATCH for "${r.match}", skipped`); continue; }
      await tx`update facility set geom = ${point(r)}, ${tx(fields)},
                 notes = case when notes = '' then ${r.notes ?? ''} else notes end,
                 source = ${m.source ? m.source + '; GPS point: ' + SOURCE : SOURCE}, updated_at = now()
               where id = ${m.id}`;
      log.push(`facility ${r.no} ${r.name}: moved #${m.id} "${m.name_en}" by ${m.d} m -> ${await afterSave(tx, 'facility', m.id, prefixes[r.type])}`);
    } else {
      const [row] = await tx`insert into facility ${tx({
        ...fields, status: 'published', notes: r.notes ?? '', issues: r.issues ?? '', source: SOURCE,
        geom: (await tx`select ST_AsEWKT(${point(r)}) as g`)[0].g,
      })} returning id`;
      log.push(`facility ${r.no} ${r.name}: new #${row.id} -> ${await afterSave(tx, 'facility', row.id, prefixes[r.type])}`);
    }
  }

  if (!apply) throw Object.assign(new Error('dry run'), { dryRun: true });
}).catch((error) => {
  if (!error.dryRun) throw error;
});

console.log(log.join('\n'));
console.log(apply ? '\nApplied.' : '\nDry run: nothing changed. Re-run with --apply.');
await sql.end();
