/* Visitor-facing groups of facility types. The register keeps 14 types with
   their own code prefixes; a visitor looking for somewhere to sleep or eat
   needs six buttons, not fourteen. Shared by the map and the admin. */

/** Below this zoom the map shows zone labels instead of individual places. */
export const MARKER_MIN_ZOOM = 8;

export interface ServiceGroup {
  key: string;
  label: string;
  icon: string;
  types: string[];
}

export const SERVICE_GROUPS: ServiceGroup[] = [
  { key: 'stay', label: 'Stay', icon: 'bed', types: ['hotel-lodge-resort-guest-house'] },
  { key: 'eat', label: 'Food', icon: 'utensils', types: ['restaurant', 'grocery'] },
  { key: 'fuel', label: 'Fuel', icon: 'fuel', types: ['fuel-station', 'ev-charging-station'] },
  { key: 'money', label: 'Banks', icon: 'bank', types: ['bank'] },
  { key: 'health', label: 'Health', icon: 'cross', types: ['hospital-clinic', 'pharmacy'] },
  { key: 'transport', label: 'Transport', icon: 'bus', types: ['bus-station', 'railway-station', 'parking'] },
  { key: 'other', label: 'Police and more', icon: 'shield', types: ['police-station', 'communications', 'recreation', 'utilities', 'uncategorised'] },
];

const GROUP_OF = new Map(SERVICE_GROUPS.flatMap((g) => g.types.map((t) => [t, g.key] as const)));

export function groupOf(type: string): string {
  return GROUP_OF.get(type) ?? 'other';
}

/** Towns a route can start from when the visitor's own location isn't available. */
export const ROUTE_ORIGINS: { key: string; label: string; at: [number, number] }[] = [
  { key: 'addis', label: 'Addis Ababa (Finfinne)', at: [9.0108, 38.7613] },
  { key: 'adama', label: 'Adama', at: [8.5408, 39.2696] },
  { key: 'bishoftu', label: 'Bishoftu', at: [8.7525, 38.9785] },
  { key: 'jimma', label: 'Jimma', at: [7.6738, 36.8344] },
  { key: 'nekemte', label: 'Nekemte', at: [9.0893, 36.5554] },
  { key: 'shashemene', label: 'Shashemene', at: [7.2004, 38.5935] },
  { key: 'robe', label: 'Robe', at: [7.1166, 40.0000] },
  { key: 'harar', label: 'Harar', at: [9.3126, 42.1227] },
];

/** Straight-line distance in km. */
export function kmBetween(a: [number, number], b: [number, number]): number {
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad;
  const dLon = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** A link that opens turn-by-turn directions in Google Maps (the app on a phone). */
export function googleDirections(to: [number, number], from?: [number, number] | null): string {
  const qs = new URLSearchParams({ api: '1', destination: `${to[0]},${to[1]}`, travelmode: 'driving' });
  if (from) qs.set('origin', `${from[0]},${from[1]}`);
  return `https://www.google.com/maps/dir/?${qs}`;
}
