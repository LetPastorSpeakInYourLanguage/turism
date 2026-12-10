/* Minimal GeoJSON shapes -- just enough of the spec for the basemap and
   site features this app actually draws. `@types/geojson` used to arrive
   as a transitive dependency of maplibre-gl; now that nothing pulls it in,
   defining the handful of shapes we use directly is simpler than adding a
   dependency back for four interfaces. */

export interface Point {
  type: 'Point';
  coordinates: [number, number];
}

export interface LineString {
  type: 'LineString';
  coordinates: [number, number][];
}

export interface Polygon {
  type: 'Polygon';
  coordinates: [number, number][][];
}

export interface MultiPolygon {
  type: 'MultiPolygon';
  coordinates: [number, number][][][];
}

export interface MultiLineString {
  type: 'MultiLineString';
  coordinates: [number, number][][];
}

export type Geometry = Point | LineString | MultiLineString | Polygon | MultiPolygon;

export interface Feature<G extends Geometry = Geometry> {
  type: 'Feature';
  geometry: G;
  properties: Record<string, unknown> | null;
}
