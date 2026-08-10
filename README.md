# East Shewa Tourism Geoportal

An interactive web-based geospatial database for tourist attraction sites in East Shewa Zone,
Oromia Region, Ethiopia — built for the Oromia Tourism Commission (OTC) by Adama Science and
Technology University (ASTU), per the community service proposal
[`data/reference/Endris Revised final OTC project proposal.docx.md`](data/reference/Endris%20Revised%20final%20OTC%20project%20proposal.docx.md).

**Live capabilities right now:**
- Public map explorer with search, category/woreda filters, and clustered markers
- Server-rendered, SEO-indexable site detail pages with photo galleries, nearby facilities, and
  GeoJSON/GPX export
- A staff data-entry pipeline that accepts zipped Shapefile, GeoJSON, KML, GPX, CSV, and XLSX —
  with CRS detection/confirmation, field mapping, duplicate detection, and a preview map before
  anything is committed
- A click-to-place / drag-to-relocate Leaflet map editor for manual entry, independent of the
  bulk pipeline
- A QA queue surfacing exactly what needs attention (missing coordinates, flagged records,
  likely duplicates, unverified sites, sites with no photos)
- Facility-coverage-gap and proximity/buffer spatial analysis
- Content in 9 languages: Afaan Oromoo, Amharic, and English as first-class survey-collected
  fields; French, Spanish, Arabic, Chinese, Russian, and Swahili via machine translation

## Why the stack deviates from the proposal in a few places

The proposal's system-architecture table says "React.js/Vue.js + Leaflet" for the frontend and
GeoServer for the map server. This build uses **Django server-rendered templates + Leaflet**
instead of a JS-framework SPA, and serves GeoJSON straight from PostGIS through Django views
instead of GeoServer. Reasoning:

- **SEO.** The proposal's own problem statement is "limited online visibility" of tourist sites.
  A React SPA is invisible to search engines without server-side rendering; Django templates are
  indexable by default, and site detail pages carry `TouristAttraction` JSON-LD structured data.
- **GeoServer** is built for serving large, complex raster/vector layer stacks to GIS clients.
  This dataset is tens to low-hundreds of features. Querying PostGIS directly through Django and
  returning GeoJSON is simpler to build, simpler to run, and has one fewer moving part to deploy
  and secure.

Everything else (PostgreSQL + PostGIS, Leaflet, open-source throughout) matches the proposal.

## Quickstart (local development, Windows)

Prerequisites: Python 3.13+, PostgreSQL 18 with the PostGIS, pgRouting, pg_trgm, and unaccent
extensions available (all four ship with a standard PostGIS-enabled PostgreSQL install).

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

Copy `.env.example` to `.env` and fill in your local database credentials. On Windows,
`GEODJANGO_WIN_LIB_DIR` must point at the directory containing `libgdal-*.dll` and
`libgeos_c*.dll` — this repo was developed against a local PostgreSQL 18 install, whose `bin/`
directory already has everything GeoDjango needs, so **no separate OSGeo4W/GDAL install is
required**.

```bash
# create the database and role (adjust names/password to match your .env)
psql -U postgres -c "CREATE ROLE otc_app LOGIN PASSWORD 'otc_app_dev_pw';"
psql -U postgres -c "CREATE DATABASE otc_geoportal OWNER otc_app;"
psql -U postgres -d otc_geoportal -c "CREATE EXTENSION postgis; CREATE EXTENSION postgis_topology; CREATE EXTENSION pgrouting;"

python manage.py migrate          # also enables pg_trgm/unaccent and seeds taxonomy + UI strings
python manage.py load_admin_boundaries
python manage.py seed_table2_sites
python manage.py seed_field_survey_data
python manage.py backfill_woreda
python manage.py createsuperuser
python manage.py runserver
```

Visit `http://127.0.0.1:8000/` for the public portal, `/manage/` for the staff data tools,
`/admin/` for the Django admin.

### Running with Docker instead

```bash
cp .env.example .env   # set DJANGO_SECRET_KEY and DB_PASSWORD
docker compose up --build
docker compose exec web python manage.py load_admin_boundaries
docker compose exec web python manage.py seed_table2_sites
docker compose exec web python manage.py seed_field_survey_data
docker compose exec web python manage.py backfill_woreda
docker compose exec web python manage.py createsuperuser
```

The `postgis/postgis` image used in `docker-compose.yml` creates the PostGIS extension
automatically; `pg_trgm`/`unaccent` are created by the app's own `migrate` (see
`geodata/migrations/0003_enable_postgres_extensions.py` — both are "trusted" extensions in
PostgreSQL 13+, so no superuser step is needed there). **pgRouting is not included** in that base
image; it's only needed if/when road-network routing (see Known limitations) gets built.

## Running tests

```bash
python -m pytest
```

PostGIS's `CREATE EXTENSION` requires database superuser, which the app's own DB role
intentionally doesn't have (least privilege). So rather than letting Django create the test
database from scratch — which would fail on `CREATE EXTENSION postgis` — the test DB is cloned
from a template that already has everything installed. One-time setup:

```bash
psql -U postgres -c "CREATE DATABASE otc_geoportal_test_template OWNER otc_app;"
psql -U postgres -d otc_geoportal_test_template -c "CREATE EXTENSION postgis; CREATE EXTENSION postgis_topology; CREATE EXTENSION pg_trgm; CREATE EXTENSION unaccent; CREATE EXTENSION pgrouting;"
psql -U postgres -c "UPDATE pg_database SET datistemplate = true WHERE datname = 'otc_geoportal_test_template';"
psql -U postgres -c "ALTER ROLE otc_app CREATEDB;"
```

Then set `TEST_DB_TEMPLATE=otc_geoportal_test_template` in `.env` (see the commented-out example
in `.env.example`). 25 tests cover the ingest pipeline against the real sample data files,
the publish-requires-geometry DB constraint, portal search/i18n, and the analysis endpoints.

## Data pipeline: getting information in

This is the part built to not depend on any specific dataset — the app has to keep accepting new
survey rounds, corrections, and entirely new kinds of layers for as long as OTC uses it.

- **`/manage/upload/`** — upload a zipped Shapefile / GeoJSON / KML / GPX / CSV / XLSX. Walks
  through: field mapping (map source columns to model fields; for tabular sources, pick which
  columns are latitude/longitude) → CRS confirmation (auto-detected from `.prj`/layer SRS when
  present, otherwise guessed from coordinate magnitude and shown on a preview map before
  committing — so a wrong CRS choice, e.g. Adindan vs. WGS84, is visible before it does damage) →
  validation (geometry validity with auto-repair for minor topology defects, East Shewa bounding
  box plausibility check, duplicate detection against existing records within 50m) → preview
  (Leaflet map, colour-coded by valid/invalid/duplicate, per-row include/exclude) → commit.
  Targets: attraction sites, facilities, a generic user-named layer (for anything without a fixed
  schema — roads, land use, whatever comes next), or admin boundaries.
- **`/manage/map/`** — click "Add site"/"Add facility", click the map to place it, fine-tune on a
  small placement map with a draggable marker, fill in the form, save. Existing markers on this
  map are themselves draggable — drop one in a new spot and it saves via AJAX immediately. This
  is the path for correcting a single record without going through the whole upload flow.
- **`/manage/qa/`** — the actual worklist: sites with no coordinates yet (currently 37 of the
  proposal's 47 sites — see "Data completeness" below), records with a known data-quality note,
  likely-duplicate pairs (self-join proximity scan), unverified sites, published sites with no
  photos.

## Data completeness

The two field-survey rounds collected precise coordinates and Afaan Oromo descriptions for **18**
of the 47 sites in the proposal's Table 2. The remaining 37 exist in the database as draft
records (name, woreda, kebele, and the three reference distances from Table 2) with no
coordinates — the `seed_table2_sites` management command loads all 47 as that worklist, and
`/manage/qa/` is where staff pick them off as field data comes in. This was a deliberate choice
during development: rather than block the whole build on complete data, the system is built
around the assumption that data arrives incrementally, and the QA queue is exactly the tool for
tracking what's left.

The `GIS_OTC_sample_data_July_2026/` shapefiles delivered alongside the proposal are **not**
usable as-is: none of the 13 files has a `.dbf` (all feature attributes are gone) or a `.prj`
(coordinate system unknown), one point layer's geometry is entirely null, and one file's
coordinates land in the Indian Ocean off Kenya (almost certainly the same "declared the wrong
source CRS" mistake reproduced deliberately in `tests/test_ingest.py::test_shapefile_with_wrong_srid_lands_visibly_outside_ethiopia`).
Only the woreda/zone boundary polygons (geometry only, no names) were recoverable; the zone/
woreda names and boundaries actually used in this build come from HDX's Ethiopia COD-AB dataset
instead (`data/reference/boundaries/`, loaded via `load_admin_boundaries`). If the original field
team can re-export complete shapefiles (with `.dbf`/`.prj`/`.cpg`), they can be re-imported
through `/manage/upload/` without any code changes.

## Multilingual content

Afaan Oromoo, Amharic, and English are first-class database columns (`name_om`/`_am`/`_en`,
`description_om`/`_am`/`_en`) on `Site`/`Facility`, since those are the languages the field
surveys were actually collected in and staff edit them directly. Six more languages (French,
Spanish, Arabic, Chinese, Russian, Swahili) are served through `core.ContentTranslation`, a
generic (content-type + object-id + field + language) table populated by:

```bash
python manage.py translate_content                 # fills in every extra language, skips existing
python manage.py translate_content --languages fr   # just one
python manage.py translate_content --force          # re-translate even where a translation exists
```

This uses `deep-translator`'s free Google Translate backend — no API key, but also not an
officially supported API, and it can occasionally return a garbled result for longer text (one
such case was caught and fixed during development; re-running the command for that specific
row produced a clean translation on retry — see the commit history). For production-grade
reliability, swap the `_translate()` call in `core/management/commands/translate_content.py` for
DeepL or Google Cloud Translation.

**Site/Facility names are deliberately never machine-translated** — an early version did this and
produced "Tulluu Cuqqaalaa" (a mountain's name) turning into "La Colline du Coucou" ("The
Cuckoo's Hill") in French, because the free translator treated a proper noun as ordinary words.
Category/FacilityType labels ("Lake", "Cave", "Fuel station") *are* translated, since those are
common nouns where translation is exactly what's wanted.

UI chrome strings (buttons, labels) use the same `ContentTranslation`-adjacent pattern
(`core.UIString`, a JSON `{lang: text}` map) rather than Django's built-in gettext `.po`/`.mo`
pipeline — `msgfmt`/`xgettext` aren't available on every deployment target (this dev machine
included), and keeping one translation mechanism for both UI and data, both stored in the
database like everything else in this project, was simpler than running two.

## Spatial analysis

- **`/manage/analysis/coverage/`** — per-woreda matrix of published attraction sites vs. facility
  counts by type group (accommodation/health/security/fuel/finance/transport/retail). A woreda
  with sites but zero facilities of some type is flagged — this is the actual decision-support
  output the proposal's spatial-analysis section (S3.10) asks for.
- **`/manage/analysis/proximity/`** — pick a site, an adjustable radius, see the buffer circle and
  matching facilities plotted live (real `ST_DWithin`/`Distance` queries, not a client-side
  approximation).
- **Not built:** pgRouting-based network routing / drive-time isochrones. pgRouting 4.0.1 is
  installed and the schema is ready for it, but none of the sample data includes a road network
  to route against — loading an OSM extract for East Shewa via `osm2pgrouting` is the natural next
  step, not something silently skipped.

## Project layout

```
config/            settings (base/dev/prod/test split), urls, wsgi/asgi
core/               shared mixins (provenance, publish workflow, multilingual fallback),
                    ContentTranslation/UIString i18n infrastructure, translate_content command
geodata/            AdminBoundary (COD-AB boundaries), Layer/Feature (generic uploaded layers)
tourism/            Category, Site, SiteImage, FacilityType, Facility, DataSource
ingest/             the upload -> CRS -> field-map -> validate -> preview -> commit pipeline,
                    plus the manual map editor and photo manager
analysis/           coverage-gap and proximity/buffer views
portal/             the public site
templates/          portal_base.html (public), manage_base.html (staff tools)
data/reference/     the proposal, the two sample-data folders, and the trimmed COD-AB boundary
                    extracts -- seed/test fixtures for the ingest pipeline, not the app's foundation
scripts/            one-off/reproducible scripts (boundary extraction, DOCX photo extraction, backup)
tests/              pytest suite (25 tests)
```

## Admin roles

Django's built-in auth (staff/superuser flags, groups, permissions) is used as-is. A superuser
can do everything; anyone with `is_staff=True` can reach `/manage/*` (upload, map editor, QA
queue, analysis) and `/admin/*`, gated per-model by Django's normal permission system (assign via
Groups in `/admin/auth/group/` — e.g. an "OTC editor" group with add/change on Site/Facility/
SiteImage but not delete, a "reviewer" group with change-only, mirroring the proposal's
OTC-editor/ASTU-reviewer distinction). No custom role model was built on top of this; Django's
own permission system already covers what the proposal describes.
