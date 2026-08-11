/* Mirrors the DRF serialisers in `api/serializers.py`. When a field changes
   there, change it here -- these are the contract, not a convenience. */

import type { Feature, Geometry } from './geojson';

export type LangCode = 'en' | 'om' | 'am' | 'fr' | 'es' | 'ar' | 'zh-CN' | 'ru' | 'sw';

export interface Language {
  code: LangCode;
  native: string;
  dir: 'ltr' | 'rtl';
}

export interface Category {
  slug: string;
  name: string;
  icon: string;
  color: string;
  order: number;
  site_count: number;
}

export interface FacilityType {
  slug: string;
  name: string;
  group: string;
  icon: string;
  color: string;
}

export interface Woreda {
  pcode: string;
  name: string;
  name_en: string;
  area_km2: number | null;
  population: number | null;
}

export interface Taxonomy {
  categories: Category[];
  facility_types: FacilityType[];
  woredas: Woreda[];
  languages: Language[];
}

/** The shared shape behind every compact rendering of a site. */
export interface SiteCard {
  slug: string;
  name: string;
  alt_name: string | null;
  category: string | null;
  category_slug: string | null;
  woreda: string | null;
  thumbnail: string | null;
  photo_count: number;
  verified: boolean;
  /** `[lat, lon]`, or null for a register entry nobody has pinned yet. */
  geom: [number, number] | null;
  has_location: boolean;
}

export interface SiteFeature {
  type: 'Feature';
  id: string;
  geometry: { type: 'Point'; coordinates: [number, number] };
  properties: Omit<SiteCard, 'geom' | 'has_location'>;
}

export interface FeatureCollection<T> {
  type: 'FeatureCollection';
  features: T[];
}

export interface SiteImage {
  id: number;
  url: string;
  caption: string | null;
  credit: string;
  taken_on: string | null;
  /** The admin chose to display this one. Any number may be shown. */
  is_shown: boolean;
  order: number;
  source: 'official' | 'visitor';
  contributor: string | null;
}

export interface Fact {
  key: string;
  value: string;
  icon: string | null;
}

export interface NearbyFacility {
  slug: string;
  name: string;
  type: string;
  type_slug: string;
  icon: string;
  phone: string;
  distance_km: number | null;
}

export interface SiteDetail {
  slug: string;
  name: string;
  names: Partial<Record<'om' | 'am' | 'en', string>>;
  alt_names: string[];
  description: string | null;
  history: string;
  category: Category | null;
  woreda: Woreda | null;
  geom: [number, number] | null;
  elevation_m: number | null;
  kebele_ganda: string;
  nearest_town: string;
  dist_addis_km: number | null;
  dist_adama_km: number | null;
  dist_woreda_town_km: number | null;
  best_season: string;
  entrance_fee: string;
  opening_hours: string;
  contact_name: string;
  contact_phone: string;
  managing_office: string;
  verification_status: string;
  coordinate_confidence: string;
  images: SiteImage[];
  /** What the admin chose to display, in their order — no fixed count.
   *  Falls back to every approved photo when nobody has curated yet. */
  shown: SiteImage[];
  facts: Fact[];
  completeness: number;
  stats: { photos: number; comments: number };
  nearby_facilities: NearbyFacility[];
  nearby_sites: SiteCard[];
  editable_fields: { field: string; label: string }[];
}

export interface Comment {
  id: number;
  author: { name: string; initials: string; home_town: string } | null;
  body: string;
  created_at: string;
  images: string[];
  like_count: number;
  liked_by_me: boolean;
  removed: boolean;
  removed_reason: string;
}

export interface Session {
  authenticated: boolean;
  username?: string;
  email?: string;
  name?: string;
  initials?: string;
  home_town?: string;
  is_staff?: boolean;
  email_verified?: boolean;
  avatar?: string | null;
  counts?: { photos: number; comments: number; suggestions: number };
}

/* -- /me/contributions/ --------------------------------------------------
   The contributor's own view of what they submitted and where it got to. */
export interface MyPhoto {
  id: number;
  site: string;
  site_slug: string;
  url: string;
  status: 'pending' | 'approved' | 'rejected';
  review_note: string;
  created_at: string;
}

export interface MySuggestion {
  id: number;
  kind: 'new_place' | 'new_facility' | 'field_edit';
  kind_label: string;
  status: 'pending' | 'approved' | 'rejected';
  status_label: string;
  field: string;
  field_label: string;
  before_value: string;
  after_value: string;
  payload: Record<string, unknown>;
  note: string;
  review_note: string;
  created_at: string;
  reviewed_at: string | null;
  target_name: string | null;
  target_slug: string | null;
}

export interface MyComment {
  id: number;
  site: string;
  site_slug: string;
  body: string;
  removed: boolean;
  removed_reason: string;
  created_at: string;
}

export interface MyContributions {
  photos: MyPhoto[];
  suggestions: MySuggestion[];
  comments: MyComment[];
}

/* -- basemap ------------------------------------------------------------ */
export interface BasemapLayer {
  name: string;
  geom_type: string;
  style: Record<string, unknown>;
  features: Feature[];
}

export interface Basemap {
  bounds: { minLat: number; maxLat: number; minLon: number; maxLon: number };
  zone: Geometry | null;
  woredas: { pcode: string; name: string; geometry: Geometry }[];
  layers: Record<string, BasemapLayer>;
}

/** `satellite` is kept as a value the API/type layer can still express, but
 *  no ground control offers it -- see the note in ExploreClient.tsx. */
export type Ground = 'plan' | 'terrain' | 'night' | 'satellite';
