/* The shapes the public pages work with. Produced by `lib/data.ts`. */

import type { Geometry } from './geojson';

export interface Category {
  slug: string;
  name: string;
  icon: string;
  color: string;
  site_count: number;
}

export interface Taxonomy {
  categories: Category[];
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
  /** Pcode of the zone the site's woreda belongs to (ET0407 = East Shewa). */
  zone: string | null;
  /** `[lat, lon]`, or null for a register entry nobody has pinned yet. */
  geom: [number, number] | null;
}

/** A card plus every name folded into one lowercase string, for client-side search. */
export type SearchCard = SiteCard & { search: string };

export interface SiteFeature {
  type: 'Feature';
  id: string;
  geometry: { type: 'Point'; coordinates: [number, number] };
  properties: Omit<SiteCard, 'geom'>;
}

export interface Photo {
  id: number;
  url: string;
  caption: string | null;
  credit: string;
}

export interface Fact {
  key: string;
  value: string;
  icon: string | null;
}

export interface NearbyFacility {
  id: number;
  code: string;
  name: string;
  type: string;
  icon: string;
  phone: string;
  distance_km: number;
}

export interface SiteDetail {
  slug: string;
  name: string;
  names: Partial<Record<'om' | 'am' | 'en', string>>;
  alt_names: string[];
  description: string | null;
  history: string;
  category: { slug: string; name: string; icon: string } | null;
  woreda: { code: string; name: string } | null;
  geom: [number, number] | null;
  contact_name: string;
  contact_phone: string;
  field_verified: boolean;
  photos: Photo[];
  facts: Fact[];
  nearby_facilities: NearbyFacility[];
  nearby_sites: SiteCard[];
}

export interface RoadProps {
  code: string;
  name: string;
  /** The GIS team's class code: 1 primary, 2 secondary, 3 tertiary, ... */
  class: string;
  class_label: string;
  surface: string;
  condition: string;
  wet_season: string;
  length_km: number | null;
}

export interface Bounds {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
}

/** One of Oromia's administrative zones, with what the map holds in it. */
export interface ZoneInfo {
  pcode: string;
  name: string;
  bounds: Bounds;
  /** `[lat, lon]` of a point inside the zone, where its label goes. */
  label_at: [number, number];
  geometry: Geometry;
  site_count: number;
  facility_count: number;
}

export interface Basemap {
  /** Oromia's extent. */
  bounds: Bounds;
  /** Oromia's outline. */
  region: Geometry | null;
  zones: ZoneInfo[];
  roads: { type: 'Feature'; geometry: Geometry; properties: RoadProps }[];
}

/** A published service (hotel, bank, fuel station…) as the map draws it. */
export interface FacilityPin {
  id: number;
  code: string | null;
  /** Empty when nobody has recorded a name; show the type instead. */
  name: string;
  alt_name: string | null;
  type: string;
  type_name: string;
  lat: number;
  lon: number;
  phone: string;
  town: string;
  woreda: string | null;
  zone: string | null;
  from_osm: boolean;
}

export interface FacilityType {
  slug: string;
  name: string;
  icon: string;
}
