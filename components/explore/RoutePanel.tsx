'use client';

/* The route bar: where the trip starts, where it ends, how far and how long
   by road, and a hand-off to Google Maps for turn-by-turn driving.

   The road route comes from the public OSRM server (OpenStreetMap roads),
   asked from the browser: only the two end points are sent. */

import { Glyph } from '@/components/ui/Blueprint';
import { UI_GLYPHS } from '@/lib/icons';
import { googleDirections, ROUTE_ORIGINS } from '@/lib/services';

export type Origin = { kind: 'me' } | { kind: 'town'; key: string } | { kind: 'point'; at: [number, number] };

export interface RouteState {
  dest: { name: string; at: [number, number] };
  origin: Origin;
  status: 'locating' | 'loading' | 'ready' | 'error' | 'picking';
  from: [number, number] | null;
  coords: [number, number][] | null;
  km: number | null;
  minutes: number | null;
  error: string | null;
}

export function originValue(origin: Origin): string {
  return origin.kind === 'me' ? 'me' : origin.kind === 'town' ? `town:${origin.key}` : 'point';
}

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))} min`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes - h * 60);
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Ask OSRM for the driving route between two `[lat, lon]` points. */
export async function fetchRoute(from: [number, number], to: [number, number]) {
  const url =
    `https://router.project-osrm.org/route/v1/driving/${from[1]},${from[0]};${to[1]},${to[0]}` +
    `?overview=full&geometries=geojson`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`OSRM ${res.status}`);
  const data = await res.json();
  const route = data.routes?.[0];
  if (data.code !== 'Ok' || !route) throw new Error(data.code ?? 'NoRoute');
  return {
    coords: (route.geometry.coordinates as [number, number][]).map(([lon, lat]) => [lat, lon] as [number, number]),
    km: route.distance / 1000,
    minutes: route.duration / 60,
  };
}

interface Props {
  route: RouteState;
  onOrigin: (origin: Origin | 'pick') => void;
  onClose: () => void;
  t: (key: string, fallback: string) => string;
}

export default function RoutePanel({ route, onOrigin, onClose, t }: Props) {
  const value = route.status === 'picking' ? 'pick' : originValue(route.origin);
  return (
    <section className="route-panel float-panel" aria-label={t('route.here', 'Route')} aria-live="polite">
      <div className="route-ends">
        <label className="route-row">
          <span className="route-key">{t('route.from', 'From')}</span>
          <select
            className="route-select"
            value={value}
            onChange={(event) => {
              const v = event.target.value;
              if (v === 'me') onOrigin({ kind: 'me' });
              else if (v === 'pick') onOrigin('pick');
              else if (v.startsWith('town:')) onOrigin({ kind: 'town', key: v.slice(5) });
            }}
          >
            <option value="me">{t('route.my_location', 'My location')}</option>
            {ROUTE_ORIGINS.map((o) => (
              <option key={o.key} value={`town:${o.key}`}>{o.label}</option>
            ))}
            {route.origin.kind === 'point' && <option value="point">Point on the map</option>}
            <option value="pick">{t('route.pick', 'Pick a point on the map')}</option>
          </select>
        </label>
        <div className="route-row">
          <span className="route-key">{t('route.to', 'To')}</span>
          <span className="route-dest">{route.dest.name}</span>
        </div>
      </div>

      <div className="route-result">
        {route.status === 'ready' && route.km != null && route.minutes != null ? (
          <p className="route-summary">
            <strong>{route.km < 10 ? route.km.toFixed(1) : Math.round(route.km)} km</strong>
            <span>{formatDuration(route.minutes)} {t('route.by_road', 'by road')}</span>
          </p>
        ) : (
          <p className={`route-status${route.status === 'error' ? ' is-error' : ''}`}>
            {route.status === 'locating' && t('route.locating', 'Finding your location…')}
            {route.status === 'loading' && t('route.loading', 'Finding the road route…')}
            {route.status === 'picking' && t('route.picking', 'Click the map where the trip starts')}
            {route.status === 'error' && route.error}
          </p>
        )}
        <div className="route-actions">
          <a
            className="btn btn-secondary"
            href={googleDirections(route.dest.at, route.origin.kind === 'me' ? null : route.from)}
            target="_blank"
            rel="noreferrer"
          >
            <Glyph d={UI_GLYPHS.navigate} size={15} />
            {t('route.google', 'Google Maps')}
          </a>
          <button type="button" className="btn btn-ghost" onClick={onClose} aria-label={t('route.close', 'Close route')}>
            <Glyph d={UI_GLYPHS.close} size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}
