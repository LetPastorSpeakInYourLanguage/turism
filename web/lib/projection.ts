/* The plate's projection and clustering.

   No map library. The prototype this design came from never used one --
   it projected lat/lon into a fixed-size virtual plate and panned/zoomed
   it with a CSS transform, exactly like a physical drawn map on a table.
   That approach has no async style loading, no WebGL context, no library
   lifecycle to fight: it is a pure function of props, so it renders
   correctly the instant React commits it.

   `WORLD` is the side length of that virtual plate in CSS pixels at
   zoom 1. Markers live inside a div transformed by `translate(pan) scale(z)`,
   so panning and zooming are free -- the browser's compositor does it,
   not our JavaScript. */

export const WORLD = 1000;
export const MIN_ZOOM = 0.7;
export const MAX_ZOOM = 3.4;
export const CLUSTER_BELOW_ZOOM = 1.2;
export const PHOTO_MARKER_ABOVE_ZOOM = 2.1;
export const CLUSTER_PIXEL_RADIUS = 46;

export interface Bounds {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
}

export interface Point {
  x: number;
  y: number;
}

export function makeProjection(bounds: Bounds) {
  const latSpan = bounds.maxLat - bounds.minLat;
  const lonSpan = bounds.maxLon - bounds.minLon;
  return (lat: number, lon: number): Point => ({
    x: ((lon - bounds.minLon) / lonSpan) * WORLD,
    y: ((bounds.maxLat - lat) / latSpan) * WORLD,
  });
}

/**
 * Greedy proximity clustering, screen-space. At most a few hundred points
 * at this project's scale, so the O(n²) sweep the prototype used is simply
 * fine -- reaching for a spatial index here would be solving a problem this
 * dataset doesn't have.
 */
export function clusterPoints<T>(
  points: { item: T; p: Point }[],
  zoom: number,
): { item: T; p: Point }[][] {
  if (zoom >= CLUSTER_BELOW_ZOOM) return points.map((pt) => [pt]);

  const used = new Set<number>();
  const groups: { item: T; p: Point }[][] = [];

  points.forEach((a, i) => {
    if (used.has(i)) return;
    const group = [a];
    used.add(i);
    points.forEach((b, j) => {
      if (used.has(j)) return;
      const dist = Math.hypot(a.p.x - b.p.x, a.p.y - b.p.y) * zoom;
      if (dist < CLUSTER_PIXEL_RADIUS) {
        group.push(b);
        used.add(j);
      }
    });
    groups.push(group);
  });
  return groups;
}

export function clampZoom(z: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));
}
