/* Cleans up place names, mostly ones that came in from OpenStreetMap.

     node scripts/fix-names.mjs           shows what would change
     node scripts/fix-names.mjs --apply   changes it

   What it fixes:
   - a service "named" after its type ("Fuel station", "Bank", "Hotel / Lodge / …"):
     the name is cleared, and the map shows "Fuel station (no name)" instead;
   - bank names: CBE spelled out, "( Adama Branch )" spacing, "Beranch",
     "Name Branch" written as "Name (Branch)", "& ATM" dropped;
   - two names joined with ";": the first is kept;
   - Latin-script text in the Amharic field: moved to Afaan Oromoo when that
     is empty, otherwise dropped;
   - a site's "other names" that repeat one of its names;
   - "Adama town" in road names written "Adama Town", like the woredas.
   Safe to re-run: a clean name is left as it is. */

import { existsSync } from 'node:fs';

import postgres from 'postgres';

if (!process.env.DATABASE_URL && existsSync('.env.local')) process.loadEnvFile('.env.local');
const apply = process.argv.includes('--apply');
const sql = postgres(process.env.DATABASE_URL, { prepare: false, max: 1 });

const ETHIOPIC = /[ሀ-፿]/;
// Afaan Oromoo spelling doubles vowels (Hoteela, Siidaa); English names rarely do.
const LOOKS_OROMO = /(aa|ee|ii|uu)/i;
const GENERIC = new Set(['bank', 'bus station', 'fuel station', 'grocery', 'hotel', 'restaurant', 'pharmacy', 'parking', 'clinic', 'hospital']);

function cleanServiceName(name, typeName) {
  let n = String(name ?? '').trim();
  if (!n) return n;
  if (n.toLowerCase() === String(typeName ?? '').toLowerCase() || GENERIC.has(n.toLowerCase())) return '';
  n = n.split(';')[0].trim();
  n = n.replace(/^Seven lakes restaurant very good.*$/i, 'Seven Lakes Restaurant');
  n = n.replace(/\.Magaalaa.*$/i, '').replace(/Pharmarcy/gi, 'Pharmacy');
  n = n.replace(/^CBE\b/, 'Commercial Bank of Ethiopia').replace(/^Dashen$/, 'Dashen Bank');
  n = n.replace(/\s*\(CBE\)/, '').replace(/\s*&\s*ATM\b/i, '');
  n = n.replace(/Bank Of\b/, 'Bank of').replace(/\bbank\b/, 'Bank').replace(/Oromio\b/, 'Oromia').replace(/Abysinnia/, 'Abyssinia');
  n = n.replace(/\bB?eranch\b|\branch\b/gi, 'Branch').replace(/\bbranch\b/, 'Branch');
  // "Bank X - Y Branch" / "Bank X Y Branch" -> "Bank X (Y Branch)"
  n = n.replace(/^(.*?\bBank(?: of [A-Z][a-z]+)?)\s*-\s*(.+ Branch)(.*)$/, '$1 ($2)$3');
  n = n.replace(/^(.*?\bBank(?: of [A-Z][a-z]+)?) ([A-Z][^()]* (?:Sub )?Branch)$/, '$1 ($2)');
  n = n.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/(\S)\(/g, '$1 (').replace(/\s{2,}/g, ' ');
  n = n.replace(/\((modjo)\)/i, '(Mojo Branch)');
  return n.trim();
}

let changes = 0;
const log = (what, before, after) => {
  changes++;
  console.log(`${what}: ${JSON.stringify(before)} -> ${JSON.stringify(after)}`);
};

/* -- services ----------------------------------------------------------- */
const facilities = await sql`
  select f.id, f.name_en, f.name_om, f.name_am, t.name_en as type_name
  from facility f join facility_type t on t.slug = f.type`;
for (const f of facilities) {
  const next = { name_en: cleanServiceName(f.name_en, f.type_name), name_om: f.name_om, name_am: f.name_am };
  if (f.name_om.toLowerCase() === f.type_name.toLowerCase()) next.name_om = '';
  if (next.name_am && !ETHIOPIC.test(next.name_am)) {
    if (!next.name_om && LOOKS_OROMO.test(next.name_am) && next.name_am !== f.name_en) next.name_om = next.name_am;
    next.name_am = '';
  }
  for (const key of ['name_en', 'name_om', 'name_am']) {
    if (next[key] !== f[key]) log(`facility ${f.id} ${key}`, f[key], next[key]);
  }
  if (apply && (next.name_en !== f.name_en || next.name_om !== f.name_om || next.name_am !== f.name_am)) {
    await sql`update facility set ${sql(next)} where id = ${f.id}`;
  }
}

/* -- sites --------------------------------------------------------------- */
const sites = await sql`select id, name_en, name_om, name_am, alt_names from site`;
for (const s of sites) {
  const next = { name_om: s.name_om, name_am: s.name_am, alt_names: s.alt_names };
  if (next.name_am && !ETHIOPIC.test(next.name_am)) {
    if (!next.name_om && LOOKS_OROMO.test(next.name_am)) next.name_om = next.name_am;
    next.name_am = '';
  }
  const names = new Set([s.name_en, next.name_om, next.name_am].filter(Boolean).map((v) => v.toLowerCase()));
  const seen = new Set();
  next.alt_names = s.alt_names.split(';').map((v) => v.trim())
    .filter((v) => v && !names.has(v.toLowerCase()) && !seen.has(v.toLowerCase()) && seen.add(v.toLowerCase()))
    .join('; ');
  for (const key of Object.keys(next)) if (next[key] !== s[key]) log(`site ${s.id} ${key}`, s[key], next[key]);
  if (apply && Object.keys(next).some((k) => next[k] !== s[k])) await sql`update site set ${sql(next)} where id = ${s.id}`;
}

/* -- roads: "Awash Street, Adama town" -> "Awash Street, Adama Town" ------ */
const roadRows = await sql`select id, name_en from road where name_en <> ''`;
for (const r of roadRows) {
  const next = r.name_en.replace(/\btown\b/g, 'Town').replace(/ To /g, ' to ').replace(/\s{2,}/g, ' ').trim();
  if (next !== r.name_en) {
    log(`road ${r.id} name_en`, r.name_en, next);
    if (apply) await sql`update road set name_en = ${next} where id = ${r.id}`;
  }
}

console.log(`${changes} change(s)${apply ? ' applied' : ' (dry run; add --apply to make them)'}.`);
await sql.end();
