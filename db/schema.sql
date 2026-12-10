-- Oromia tourism geoportal: the whole database.
--
-- The tables of the project proposal (sections 3.7.1–3.7.2): tourist sites,
-- categories, roads, districts (zones and woredas) and public facilities, plus
-- facility types and photos. Geometry is PostGIS in WGS 84 (SRID 4326).
--
-- Apply with:  psql "$DATABASE_URL" -f db/schema.sql   (safe to re-run)
-- Then load the boundaries:  node scripts/load-oromia.mjs

create extension if not exists postgis;

create table if not exists category (
  slug      text primary key,
  name_om   text not null default '',
  name_en   text not null default '',
  name_am   text not null default '',
  icon      text not null default '',
  color     text not null default '#2563eb',
  sort      int  not null default 0
);

create table if not exists facility_type (
  slug        text primary key,
  name_om     text not null default '',
  name_en     text not null default '',
  name_am     text not null default '',
  code_prefix text not null default 'OTH',   -- ACC, RES, HLT, SEC, FUE, EVS, FIN, COM, OTH
  icon        text not null default '',
  color       text not null default '#059669'
);

-- Oromia's 22 zones (COD-AB admin 2), e.g. ET0407 East Shewa.
create table if not exists zone (
  pcode    text primary key,
  name_om  text not null default '',
  name_en  text not null default '',
  name_am  text not null default '',
  geom     geometry(MultiPolygon, 4326) not null
);
create index if not exists zone_geom on zone using gist (geom);

create table if not exists woreda (
  code     text primary key,                 -- CZ_W001 … CZ_W016 for East Shewa (the GIS team's codes); the pcode elsewhere
  pcode    text not null unique,             -- HDX COD-AB pcode, e.g. ET040701
  zone     text references zone(pcode),
  name_om  text not null default '',
  name_en  text not null default '',
  name_am  text not null default '',
  geom     geometry(MultiPolygon, 4326) not null
);
create index if not exists woreda_geom on woreda using gist (geom);
alter table woreda add column if not exists zone text references zone(pcode);

-- Shared by site, facility and road:
--   status        draft | published | archived. Only published rows reach the public site.
--   verification  unverified | desk_verified | field_verified
--   issues        free text: a known problem with the record ("Needs field check: …")
--   osm_id/gdb_id where the record came from OpenStreetMap or the GIS team's geodatabase

create table if not exists site (
  id               serial primary key,
  code             text unique,               -- TS###, issued on first save
  slug             text not null unique,
  status           text not null default 'draft' check (status in ('draft','published','archived')),
  name_om          text not null default '',
  name_en          text not null default '',
  name_am          text not null default '',
  alt_names        text not null default '',
  category         text references category(slug) on update cascade,
  geom             geometry(Point, 4326),
  location_quality text not null default 'unknown'
                   check (location_quality in ('unknown','approximate','gps','survey_grade')),
  woreda           text references woreda(code),
  kebele           text not null default '',
  nearest_town     text not null default '',
  elevation_m      real,
  dist_addis_km    real,
  dist_adama_km    real,
  dist_woreda_town_km real,
  description_om   text not null default '',
  description_en   text not null default '',
  description_am   text not null default '',
  history          text not null default '',
  best_season      text not null default '',
  entrance_fee     text not null default '',
  opening_hours    text not null default '',
  contact_name     text not null default '',
  contact_phone    text not null default '',
  managing_office  text not null default '',
  verification     text not null default 'unverified'
                   check (verification in ('unverified','desk_verified','field_verified')),
  issues           text not null default '',
  source           text not null default '',
  collected_by     text not null default '',
  collected_on     date,
  osm_id           text not null default '',
  gdb_id           uuid unique,
  updated_at       timestamptz not null default now()
);
create index if not exists site_geom on site using gist (geom);

create table if not exists facility (
  id               serial primary key,
  code             text unique,               -- ACC### / HLT### / … by type, issued on first save
  status           text not null default 'draft' check (status in ('draft','published','archived')),
  name_om          text not null default '',
  name_en          text not null default '',
  name_am          text not null default '',
  type             text not null references facility_type(slug) on update cascade,
  geom             geometry(Point, 4326) not null,
  location_quality text not null default 'unknown'
                   check (location_quality in ('unknown','approximate','gps','survey_grade')),
  woreda           text references woreda(code),
  town             text not null default '',
  phone            text not null default '',
  notes            text not null default '',
  verification     text not null default 'unverified'
                   check (verification in ('unverified','desk_verified','field_verified')),
  issues           text not null default '',
  source           text not null default '',
  osm_id           text not null default '',
  gdb_id           uuid unique,
  updated_at       timestamptz not null default now()
);
create index if not exists facility_geom on facility using gist (geom);

-- Road attributes use the GIS team's geodatabase domain codes:
--   road_class  1 Primary, 2 Secondary, 3 Tertiary, 4 Residential, 5 Track, 6 Footpath
--   surface     1 Gravel, 2 Earth, 3 Footpath, 4 Asphalt, 5 Cobblestone
--   condition   1 Excellent, 2 Good, 3 Fair, 4 Poor, 5 Very poor, 6 Not assessed
create table if not exists road (
  id            serial primary key,
  code          text unique,                  -- RD###, issued on first save
  status        text not null default 'draft' check (status in ('draft','published','archived')),
  name_om       text not null default '',
  name_en       text not null default '',
  name_am       text not null default '',
  road_class    text not null default '' check (road_class in ('','1','2','3','4','5','6')),
  surface       text not null default '' check (surface in ('','1','2','3','4','5')),
  condition     text not null default '6' check (condition in ('1','2','3','4','5','6')),
  wet_season    text not null default '' check (wet_season in ('','all_year','dry_only','4x4')),
  direction     text not null default 'two_way' check (direction in ('two_way','one_way')),
  carriageways  int  not null default 1 check (carriageways in (1, 2)),
  width_m       real,
  length_km     real,                         -- measured from the line on save (per carriageway)
  speed_kmh     real,
  start_point   text not null default '',
  end_point     text not null default '',
  notes         text not null default '',
  geom          geometry(MultiLineString, 4326),
  woreda        text references woreda(code),
  verification  text not null default 'unverified'
                check (verification in ('unverified','desk_verified','field_verified')),
  issues        text not null default '',
  source        text not null default '',
  osm_id        text not null default '',
  gdb_id        uuid unique,
  updated_at    timestamptz not null default now()
);
create index if not exists road_geom on road using gist (geom);

-- Photos belong to a site. The lowest `sort` among shown photos is the cover.
create table if not exists photo (
  id          serial primary key,
  site_id     int not null references site(id) on delete cascade,
  url         text not null,                  -- Vercel Blob URL in production, /uploads/… in development
  width       int,
  height      int,
  caption     text not null default '',
  credit      text not null default '',
  placeholder boolean not null default false, -- borrowed image to be replaced by our own
  shown       boolean not null default true,
  sort        int not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists photo_site on photo (site_id, sort);
