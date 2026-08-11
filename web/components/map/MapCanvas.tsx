'use client';

/* The plate.

   No map library. Pan and zoom are a CSS transform on a fixed-size virtual
   plate (see `lib/projection.ts`); markers are plain React elements
   positioned in that plate's coordinate space and scaled by `1/zoom` so
   they hold a constant screen size while their container scales under
   them. Clustering is a screen-space distance sweep recomputed on render.

   Everything here is a pure function of props and local pan/zoom state --
   there is no async style to load, no library lifecycle to wait on, and
   nothing to resynchronise by hand. That is deliberate: a previous version
   of this file wrapped MapLibre GL, and every one of its rough edges
   (a canvas that needed an explicit pixel height instead of `inset: 0`,
   a style rebuild racing React's strict-mode double-invoke, a black frame
   while the WebGL context waited for its first paint) came from fighting
   a renderer with its own idea of when and how to draw. This one just
   draws when React tells it to. */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { glyphFor, toneFor } from '@/lib/icons';
import {
  clampZoom,
  clusterPoints,
  makeProjection,
  PHOTO_MARKER_ABOVE_ZOOM,
  WORLD,
} from '@/lib/projection';
import { useIsDesktop } from '@/lib/useIsDesktop';
import type { Basemap, Ground, SiteFeature } from '@/lib/types';

import BasemapLayer from './BasemapLayer';
import { Glyph } from '@/components/ui/Blueprint';

const HOVER_DELAY_MS = 150;
const DRAG_THRESHOLD_PX = 5;

export interface MapCanvasProps {
  basemap: Basemap;
  features: SiteFeature[];
  ground: Ground;
  selectedSlug: string | null;
  previewSlug: string | null;
  onPreview: (slug: string | null) => void;
  onSelect: (slug: string) => void;
  categoryIcons: Record<string, string>;
}

export default function MapCanvas({
  basemap,
  features,
  ground,
  selectedSlug,
  previewSlug,
  onPreview,
  onSelect,
  categoryIcons,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isDesktop = useIsDesktop();

  const proj = useMemo(() => makeProjection(basemap.bounds), [basemap.bounds]);

  const [viewport, setViewport] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1.35);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const centered = useRef(false);

  const dragState = useRef<{ x: number; y: number; ox: number; oy: number; moved: boolean } | null>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /* Two fingers down at once means a pinch, not a pan -- tracked separately
     from `dragState` so the second pointer doesn't fight the first. */
  const activePointers = useRef(new Map<number, { x: number; y: number }>());
  const pinchDist = useRef<number | null>(null);

  /* -- measure the container, and centre once we know its size ---------- */
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setViewport({ w: el.clientWidth, h: el.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (centered.current || viewport.w === 0) return;
    centered.current = true;
    const midLat = (basemap.bounds.minLat + basemap.bounds.maxLat) / 2;
    const midLon = (basemap.bounds.minLon + basemap.bounds.maxLon) / 2;
    const p = proj(midLat, midLon);
    setPan({ x: viewport.w / 2 - p.x * zoom, y: viewport.h / 2 - p.y * zoom });
  }, [viewport, basemap.bounds, proj, zoom]);

  /* -- zoom, anchored so the given screen point doesn't jump ------------- */
  const zoomBy = useCallback(
    (factor: number, anchor?: { x: number; y: number }) => {
      setZoom((z) => {
        const next = clampZoom(z * factor);
        const k = next / z;
        const ax = anchor?.x ?? viewport.w / 2;
        const ay = anchor?.y ?? viewport.h / 2;
        setPan((p) => ({ x: ax - (ax - p.x) * k, y: ay - (ay - p.y) * k }));
        return next;
      });
    },
    [viewport],
  );

  /* -- pan and pinch -------------------------------------------------------
     One finger (or the mouse) pans; a second finger down switches to pinch
     -- tracked by how many pointers are currently active, since a pinch and
     a pan are mutually exclusive gestures on the same surface. */
  const onPointerDown = useCallback((event: React.PointerEvent) => {
    event.preventDefault();
    // Record the pointer before attempting capture: some browsers throw
    // NotFoundError ("no active pointer with the given id") for a second
    // finger landing in the same tick as the first, and with capture called
    // first, that exception was silently dropping the whole finger -- the
    // pinch state below never ran and the gesture died on the spot.
    activePointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      // Losing capture only means move events might not redirect back if
      // this finger slides off the element -- not fatal to the gesture.
    }

    if (activePointers.current.size === 2) {
      dragState.current = null;
      const [a, b] = Array.from(activePointers.current.values());
      pinchDist.current = Math.hypot(a.x - b.x, a.y - b.y);
    } else if (activePointers.current.size === 1) {
      dragState.current = { x: event.clientX, y: event.clientY, ox: pan.x, oy: pan.y, moved: false };
    }
  }, [pan]);

  const onPointerMove = useCallback((event: React.PointerEvent) => {
    if (!activePointers.current.has(event.pointerId)) return;
    activePointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (activePointers.current.size >= 2) {
      const [a, b] = Array.from(activePointers.current.values());
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const rect = containerRef.current?.getBoundingClientRect();
      const anchor = rect
        ? { x: (a.x + b.x) / 2 - rect.left, y: (a.y + b.y) / 2 - rect.top }
        : undefined;
      if (pinchDist.current) zoomBy(dist / pinchDist.current, anchor);
      pinchDist.current = dist;
      return;
    }

    const drag = dragState.current;
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > DRAG_THRESHOLD_PX) drag.moved = true;
    setPan({ x: drag.ox + dx, y: drag.oy + dy });
  }, [zoomBy]);

  const onPointerUp = useCallback((event: React.PointerEvent) => {
    activePointers.current.delete(event.pointerId);
    if (activePointers.current.size < 2) pinchDist.current = null;
    if (activePointers.current.size === 1) {
      // One finger remains after a pinch or a second tap lifts -- resume a
      // plain pan from here instead of leaving the gesture dead.
      const [[, p]] = activePointers.current;
      dragState.current = { x: p.x, y: p.y, ox: pan.x, oy: pan.y, moved: false };
    } else {
      dragState.current = null;
    }
  }, [pan]);

  /* React makes onWheel passive at the root listener it delegates to, so
     preventDefault() inside a JSX onWheel handler is silently ignored --
     the exact reason ctrl+wheel / trackpad pinch was zooming the whole
     browser page instead of just the map. A manually attached, explicitly
     non-passive listener is the only way to actually stop that. */
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const handler = (event: WheelEvent) => {
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomBy(event.deltaY < 0 ? 1.12 : 1 / 1.12, { x: event.clientX - rect.left, y: event.clientY - rect.top });
    };
    el.addEventListener('wheel', handler, { passive: false });
    return () => el.removeEventListener('wheel', handler);
  }, [zoomBy]);

  /* -- pan a selected site into view, clear of whichever panel is open --- */
  useEffect(() => {
    if (!selectedSlug) return;
    const target = features.find((f) => f.id === selectedSlug);
    if (!target) return;
    const [lon, lat] = target.geometry.coordinates;
    const p = proj(lat, lon);
    const nextZoom = Math.max(zoom, 1.9);

    // Desktop: the sidebar covers the left third, so favour the marker
    // toward the right. Mobile: the sheet rises from the bottom, so favour
    // the upper portion instead.
    const anchorX = isDesktop ? viewport.w * 0.64 : viewport.w * 0.5;
    const anchorY = isDesktop ? viewport.h * 0.5 : viewport.h * 0.36;

    setZoom(nextZoom);
    setPan({ x: anchorX - p.x * nextZoom, y: anchorY - p.y * nextZoom });
    // Re-centring should react to selection changing, not to every zoom/pan
    // this same effect just caused.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSlug]);

  /* -- clustering ---------------------------------------------------------- */
  const groups = useMemo(() => {
    const withGeom = features
      .map((f) => ({ item: f, p: proj(f.geometry.coordinates[1], f.geometry.coordinates[0]) }));
    return clusterPoints(withGeom, zoom);
  }, [features, proj, zoom]);

  const worldTransform = `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`;
  const inverseScale = 1 / zoom;

  return (
    <div className="plate-wrap" data-ground={ground === 'night' ? 'night' : 'day'}>
      <div
        ref={containerRef}
        className="plate-canvas"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={() => onPreview(null)}
      >
        <div
          className="plate-world"
          style={{ width: WORLD, height: WORLD, transform: worldTransform }}
        >
          <BasemapLayer basemap={basemap} ground={ground} />

          {groups.map((group) => {
            const anchor = group[0];
            const isClusterGroup = group.length > 1;
            const slug = anchor.item.id;
            const props = anchor.item.properties;
            const isSelected = selectedSlug === slug;
            const isPreviewing = previewSlug === slug;
            const asPhoto = !isClusterGroup && zoom >= PHOTO_MARKER_ABOVE_ZOOM && Boolean(props.thumbnail);

            return (
              <button
                key={isClusterGroup ? `c-${slug}` : slug}
                type="button"
                className={
                  'plate-marker' +
                  (isClusterGroup ? ' is-cluster' : '') +
                  (isSelected ? ' is-selected' : '') +
                  (isPreviewing && !isSelected ? ' is-previewing' : '') +
                  (asPhoto ? ' is-photo' : '')
                }
                style={{
                  left: anchor.p.x,
                  top: anchor.p.y,
                  transform: `translate(-50%, -50%) scale(${inverseScale})`,
                  backgroundImage: asPhoto ? `url("${props.thumbnail}")` : undefined,
                  ['--tone' as string]: toneFor(props.category_slug),
                }}
                aria-label={isClusterGroup ? `${group.length} places — zoom in` : props.name}
                onClick={(event) => {
                  event.stopPropagation();
                  if (dragState.current?.moved) return;
                  if (isClusterGroup) {
                    zoomBy(1.8, { x: anchor.p.x * zoom + pan.x, y: anchor.p.y * zoom + pan.y });
                    return;
                  }
                  if (previewSlug === slug || isSelected) onSelect(slug);
                  else onPreview(slug);
                }}
                onPointerEnter={(event) => {
                  if (isClusterGroup || event.pointerType === 'touch') return;
                  if (hoverTimer.current) clearTimeout(hoverTimer.current);
                  hoverTimer.current = setTimeout(() => onPreview(slug), HOVER_DELAY_MS);
                }}
                onPointerLeave={() => {
                  if (hoverTimer.current) clearTimeout(hoverTimer.current);
                }}
              >
                {isClusterGroup ? (
                  <span className="plate-marker-count">{group.length}</span>
                ) : asPhoto ? null : (
                  <Glyph d={glyphFor(categoryIcons[props.category_slug ?? ''])} size={isSelected ? 18 : 15} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="plate-tools">
        <button
          type="button"
          className="plate-tool"
          aria-label="Zoom in"
          onClick={() => zoomBy(1.45)}
        >
          <Glyph d="M12 5v14M5 12h14" size={17} />
        </button>
        <button
          type="button"
          className="plate-tool"
          aria-label="Zoom out"
          onClick={() => zoomBy(1 / 1.45)}
        >
          <Glyph d="M5 12h14" size={17} />
        </button>
        <button
          type="button"
          className="plate-tool"
          aria-label="Show my location"
          onClick={() => {
            navigator.geolocation?.getCurrentPosition((position) => {
              const p = proj(position.coords.latitude, position.coords.longitude);
              const nextZoom = Math.max(zoom, 2.4);
              setZoom(nextZoom);
              setPan({ x: viewport.w / 2 - p.x * nextZoom, y: viewport.h / 2 - p.y * nextZoom });
            });
          }}
        >
          <Glyph d="M12 2v3M12 19v3M2 12h3M19 12h3M12 8a4 4 0 100 8 4 4 0 000-8" size={17} />
        </button>
      </div>
    </div>
  );
}
