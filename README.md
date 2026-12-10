# Oromia Tourism Geoportal

An interactive map of the tourist sites of Oromia, Ethiopia, zone by zone (surveyed so far: East
Shewa, the Central Zone Adama cluster), built by Adama Science and Technology University for the Oromia Tourism Commission.

- **Visitors** browse a satellite map in Afaan Oromoo, English or Amharic: pick one of the 22
  zones, search by name or category, open a site for its photos, description and key facts, see
  the services near it, and route there (OSRM) or hand off to Google Maps. Services (hotels,
  banks, fuel…) stay hidden until a site is opened or a service group is switched on.
- **One admin** keeps sites, services and roads up to date at `/manage`, on the same map: click a
  pin to read it, Edit to change it, drag the pin or redraw the road, attach photos with credits,
  publish or remove it from the map (with Undo). Register codes (TS, RD, ACC, HLT, FUE,
  EVS, COM…) are issued on first save.
- **The GIS team** downloads the register as GeoJSON in their geodatabase's field names from the
  admin's start page.

One Next.js app. Postgres with PostGIS holds the data; photos go to Vercel Blob.

## Run it locally

Needs Node 22+ and PostgreSQL with PostGIS.

```
npm install
cp .env.example .env.local          # then fill in the three values
psql "$DATABASE_URL" -f db/schema.sql
node scripts/load-oromia.mjs        # 22 zones, 349 woredas (from data/reference/boundaries)
node scripts/fix-names.mjs --apply  # tidy imported names (run without --apply to preview)
npm run dev                         # http://localhost:3000, admin at /manage
```

The local database is `otc_web`. Its data came from the earlier Django system on 9 December 2026
(backup: `backups/`). Photos uploaded locally are written to `public/uploads/` (not in git).

## Tests

```
npm test                                     # sign-in and language unit tests
BASE_URL=http://localhost:3000 npm test      # plus functional checks against a running app
```

## Deploy to Vercel

1. Import the GitHub repository in Vercel (framework: Next.js, no settings to change).
2. Storage → add **Neon** (Postgres). Use its pooled connection string as `DATABASE_URL`. In the
   Neon SQL editor run `db/schema.sql` (it enables PostGIS).
3. Storage → add **Blob**. This sets `BLOB_READ_WRITE_TOKEN`.
4. Settings → Environment Variables: `ADMIN_PASSWORD` (12+ characters) and `SESSION_SECRET`
   (32+ random characters).
5. Copy the data: `pg_dump --data-only -d otc_web | psql "<Neon URL>"`, then
   `DATABASE_URL=<Neon URL> BLOB_READ_WRITE_TOKEN=<token> node scripts/photos-to-blob.mjs`.
   If the Neon copy predates the Oromia layer, run `db/schema.sql` again, then
   `DATABASE_URL=<Neon URL> node scripts/load-oromia.mjs` and `node scripts/fix-names.mjs --apply`.
6. Redeploy.

Vercel's Hobby plan is for personal, non-commercial use: fine for a demo. The Commission's live
site belongs on a Pro plan or on the Commission's own account.

## Where things are

| Path | What it is |
|---|---|
| `db/schema.sql` | The whole database: category, facility_type, zone, woreda, site, facility, road, photo |
| `scripts/load-oromia.mjs` | Zone and woreda boundaries (OCHA COD-AB Ethiopia, HDX) |
| `lib/data.ts` | Everything the public pages read (published records only, cached) |
| `lib/fields.ts`, `lib/admin.ts` | The admin's field lists and queries |
| `components/admin/MapEditor.tsx` | The admin's map editor |
| `app/manage/actions.ts` | Every write: save, codes, photos, sign-in |
| `app/manage/export/` | GeoJSON for the GIS team |
| `lib/session.ts` | The admin session (signed cookie, no user table) |
| `styles/` | The Industry design system |
| `data/reference/` | The project proposal and field data (private files are git-ignored) |

## Data notes

- Only **published** records reach the public site; a save refreshes it within seconds.
- Codes are issued once and never reused: records are archived, not deleted.
- Zone and woreda boundaries: OCHA COD-AB Ethiopia v04 from HDX; credit OCHA wherever they are shown.
- The 615 services, 115 roads and 11 new sites imported from **OpenStreetMap** are drafts
  awaiting review. OSM data is © OpenStreetMap contributors, ODbL: credit it wherever it is shown.
- Nine cover photos are **placeholders** from Wikimedia Commons; each carries its author and
  licence in the credit, which the public site shows. Replace them with our own photos.
- Several "distance from Addis Ababa / Adama" values from the survey forms are wrong (Lake Dambal
  is listed as 1 km from Adama) and need a field check.
