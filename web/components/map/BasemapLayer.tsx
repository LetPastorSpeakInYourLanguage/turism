/* The survey plate's ground: zone outline, woreda boundaries, lakes,
   rivers, roads, and their labels. Plain SVG built from the real GeoJSON
   `/api/v1/basemap/` returns -- no tiles, no style-loading lifecycle. It
   repaints the instant `ground` or the data changes, because it is nothing
   but a function of its props. */

import { Fragment, useMemo } from 'react';

import type { Geometry } from '@/lib/geojson';
import { CONTOUR_PEAKS, paletteFor } from '@/lib/mapPalette';
import { makeProjection, WORLD, type Point } from '@/lib/projection';
import type { Basemap, Ground } from '@/lib/types';

function ringToPoints(ring: [number, number][], proj: (lat: number, lon: number) => Point): string {
  return ring.map(([lon, lat]) => {
    const p = proj(lat, lon);
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  }).join(' ');
}

function lineToPoints(line: [number, number][], proj: (lat: number, lon: number) => Point): string {
  return ringToPoints(line, proj);
}

function polygonRing(geometry: Geometry): [number, number][] | null {
  if (geometry.type === 'Polygon') return geometry.coordinates[0] as [number, number][];
  if (geometry.type === 'MultiPolygon') return geometry.coordinates[0]?.[0] as [number, number][];
  return null;
}

export default function BasemapLayer({ basemap, ground }: { basemap: Basemap; ground: Ground }) {
  const c = paletteFor(ground);
  const proj = useMemo(() => makeProjection(basemap.bounds), [basemap.bounds]);

  const zoneRing = basemap.zone ? polygonRing(basemap.zone) : null;
  const lakes = basemap.layers.lakes?.features ?? [];
  const rivers = basemap.layers.rivers?.features ?? [];
  const roads = basemap.layers.roads?.features ?? [];
  const towns = basemap.layers.towns?.features ?? [];

  // A faint lat/lon graticule, drawn as real geometry so it pans and zooms
  // with the land -- the difference between "a plate" and "a grid behind a
  // map". A quarter-degree step reads as a fine mesh at this zone's scale.
  const graticule = useMemo(() => {
    const step = 0.25;
    const lines: { key: string; points: string }[] = [];
    for (let lon = Math.ceil(basemap.bounds.minLon / step) * step; lon <= basemap.bounds.maxLon; lon += step) {
      lines.push({
        key: `v${lon}`,
        points: lineToPoints([[lon, basemap.bounds.minLat], [lon, basemap.bounds.maxLat]], proj),
      });
    }
    for (let lat = Math.ceil(basemap.bounds.minLat / step) * step; lat <= basemap.bounds.maxLat; lat += step) {
      lines.push({
        key: `h${lat}`,
        points: lineToPoints([[basemap.bounds.minLon, lat], [basemap.bounds.maxLon, lat]], proj),
      });
    }
    return lines;
  }, [basemap.bounds, proj]);

  return (
    <svg
      width={WORLD}
      height={WORLD}
      viewBox={`0 0 ${WORLD} ${WORLD}`}
      style={{ position: 'absolute', inset: 0, overflow: 'visible' }}
    >
      <rect x={-WORLD} y={-WORLD} width={WORLD * 3} height={WORLD * 3} fill={c.ground} />

      <g stroke={c.grid} strokeWidth={1}>
        {graticule.map((line) => (
          <polyline key={line.key} points={line.points} fill="none" />
        ))}
      </g>

      {ground === 'terrain' &&
        CONTOUR_PEAKS.map((peak, i) => {
          const centre = proj(peak.lat, peak.lon);
          return (
            <g key={i} stroke={c.contour} fill="none" strokeWidth={1}>
              {Array.from({ length: peak.rings }, (_, r) => (
                <circle key={r} cx={centre.x} cy={centre.y} r={16 + r * 13} />
              ))}
            </g>
          );
        })}

      {zoneRing && (
        <polygon
          points={ringToPoints(zoneRing, proj)}
          fill="none"
          stroke={c.boundary}
          strokeWidth={1.4}
          strokeDasharray="7 5"
        />
      )}

      {basemap.woredas.map((w) => {
        const ring = polygonRing(w.geometry);
        if (!ring) return null;
        return (
          <polygon
            key={w.pcode}
            points={ringToPoints(ring, proj)}
            fill="none"
            stroke={c.boundary}
            strokeOpacity={0.45}
            strokeWidth={0.8}
            strokeDasharray="3 3"
          />
        );
      })}

      <g fill={c.water} stroke={c.waterLine} strokeWidth={1.2}>
        {lakes.map((lake, i) => {
          const ring = polygonRing(lake.geometry);
          if (!ring) return null;
          return <polygon key={i} points={ringToPoints(ring, proj)} />;
        })}
      </g>

      {rivers.map((river, i) =>
        river.geometry.type === 'LineString' ? (
          <polyline
            key={i}
            points={lineToPoints(river.geometry.coordinates as [number, number][], proj)}
            fill="none"
            stroke={c.river}
            strokeWidth={1.6}
          />
        ) : null,
      )}

      {roads.map((road, i) => {
        if (road.geometry.type !== 'LineString') return null;
        const isTrunk = road.properties?.ref === 'A1' || road.properties?.ref === 'A7';
        return (
          <polyline
            key={i}
            points={lineToPoints(road.geometry.coordinates as [number, number][], proj)}
            fill="none"
            stroke={isTrunk ? c.roadTrunk : c.roadMinor}
            strokeWidth={isTrunk ? 2.2 : 1.2}
            strokeDasharray={isTrunk ? undefined : '5 4'}
          />
        );
      })}

      {lakes.map((lake, i) => {
        const ring = polygonRing(lake.geometry);
        if (!ring) return null;
        const centre = ring.reduce<[number, number]>(
          (acc, [lon, lat]) => [acc[0] + lon / ring.length, acc[1] + lat / ring.length],
          [0, 0],
        );
        const p = proj(centre[1], centre[0]);
        const name = String(lake.properties?.name_en ?? lake.properties?.name ?? '').toUpperCase();
        return (
          <text
            key={i}
            x={p.x}
            y={p.y}
            fill={c.labelWater}
            fontFamily="var(--font-heading)"
            fontSize={13}
            letterSpacing={1.6}
            textAnchor="middle"
          >
            {name}
          </text>
        );
      })}

      {towns.map((town, i) => {
        if (town.geometry.type !== 'Point') return null;
        const [lon, lat] = town.geometry.coordinates;
        const p = proj(lat, lon);
        const rank = (town.properties?.rank as number) ?? 3;
        return (
          <Fragment key={i}>
            <rect x={p.x - 2} y={p.y - 2} width={4} height={4} fill={c.label} />
            {rank <= 2 && (
              <text x={p.x + 7} y={p.y + 4} fill={c.label} fontFamily="var(--font-body)" fontSize={10.5}>
                {String(town.properties?.name ?? '')}
              </text>
            )}
          </Fragment>
        );
      })}
    </svg>
  );
}
