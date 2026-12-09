'use client';

/* The map: satellite imagery with the sites on top.

   Leaflet with one imagery layer and one thin label layer (town and road
   names). Nothing else: no drawn basemap, no ground modes. Markers are
   Leaflet div-icons so they stay plain HTML and pick up the app's CSS.

   Leaflet owns the map's DOM; React owns the props. The effects below only
   copy props into Leaflet (markers, selection, the zone outline) and never
   read state back out, so there is one direction of flow. */

import 'leaflet/dist/leaflet.css';

import L from 'leaflet';
import { useEffect, useRef } from 'react';

import { glyphFor } from '@/lib/icons';
import { useIsDesktop } from '@/lib/useIsDesktop';
import type { Basemap, RoadProps, SiteFeature } from '@/lib/types';

const HOVER_DELAY_MS = 150;

/* Esri World Imagery: free to use with attribution, no key needed. Swap the
   URL here if the project moves to its own or a paid imagery source. */
const IMAGERY_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const LABELS_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
const ATTRIBUTION = 'Imagery &copy; Esri, Maxar, Earthstar Geographics';

export interface MapCanvasProps {
  basemap: Basemap;
  features: SiteFeature[];
  selectedSlug: string | null;
  previewSlug: string | null;
  onPreview: (slug: string | null) => void;
  onSelect: (slug: string) => void;
  /** A click on the map away from any marker: close what is open. */
  onDismiss: () => void;
  categoryIcons: Record<string, string>;
}

function glyphSvg(d: string, size: number): string {
  return (
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" ` +
    `stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
    `<path d="${d}"/></svg>`
  );
}

function roadStyle(roadClass: string): L.PathOptions {
  if (roadClass === '1') return { color: '#ffd36b', weight: 3.5, opacity: 0.9 };
  if (roadClass === '2') return { color: '#ffffff', weight: 2.5, opacity: 0.85 };
  return { color: '#ffffff', weight: 1.75, opacity: 0.6 };
}

function roadSummary(p: RoadProps): string {
  const kind = [p.class_label ? `${p.class_label} road` : 'Road', p.surface.toLowerCase()].filter(Boolean).join(', ');
  const facts = [kind, p.length_km ? `${p.length_km} km` : '', p.condition ? `${p.condition} condition` : '', p.wet_season]
    .filter(Boolean)
    .join('. ');
  const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
  return `<strong>${esc(p.name)}</strong><br>${esc(facts)}.`;
}

function markerIcon(feature: SiteFeature, icon: string | undefined, state: 'idle' | 'preview' | 'selected') {
  const size = state === 'selected' ? 38 : 30;
  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html:
      `<span class="sat-marker is-${state}">` +
      glyphSvg(glyphFor(icon), state === 'selected' ? 19 : 16) +
      `</span>`,
  });
}

export default function MapCanvas({
  basemap,
  features,
  selectedSlug,
  previewSlug,
  onPreview,
  onSelect,
  onDismiss,
  categoryIcons,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef(new Map<string, L.Marker>());
  const isDesktop = useIsDesktop();

  // Handlers change identity on every parent render; keep the latest in a
  // ref so markers don't need rebuilding when they do.
  const handlers = useRef({ onPreview, onSelect, onDismiss, previewSlug, selectedSlug });
  handlers.current = { onPreview, onSelect, onDismiss, previewSlug, selectedSlug };
  const markerState = useRef(new Map<string, string>());

  /* -- create the map once ------------------------------------------------ */
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const { minLat, maxLat, minLon, maxLon } = basemap.bounds;
    const bounds = L.latLngBounds([minLat, minLon], [maxLat, maxLon]);

    const map = L.map(containerRef.current, {
      zoomControl: false,
      attributionControl: true,
      maxBounds: bounds.pad(0.6),
      minZoom: 8,
      maxZoom: 18,
    });
    map.fitBounds(bounds, { padding: [20, 20] });

    // keepBuffer: hold more tiles around the view, so short pans don't show
    // grey edges while new tiles arrive.
    L.tileLayer(IMAGERY_URL, { maxZoom: 19, attribution: ATTRIBUTION, keepBuffer: 4 }).addTo(map);
    L.tileLayer(LABELS_URL, { maxZoom: 19, opacity: 0.85, keepBuffer: 4 }).addTo(map);
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    // The cluster's outline, so people see where the sites are confined to.
    if (basemap.zone) {
      L.geoJSON(basemap.zone as GeoJSON.Geometry, {
        interactive: false,
        style: { color: '#ffffff', weight: 1.5, opacity: 0.7, dashArray: '6 6', fill: false },
      }).addTo(map);
    }

    // Published roads under the markers. Hover says what a visitor needs to
    // know before driving it.
    if (basemap.roads?.length) {
      L.geoJSON({ type: 'FeatureCollection', features: basemap.roads } as GeoJSON.FeatureCollection, {
        style: (f) => roadStyle(String(f?.properties?.class ?? '')),
        onEachFeature: (f, layer) => layer.bindTooltip(roadSummary(f.properties as RoadProps), { sticky: true }),
      }).addTo(map);
    }

    // Leaflet doesn't fire `click` after a drag, so panning keeps things open.
    map.on('click', () => handlers.current.onDismiss());
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
    };
    // The bounds and zone come from the server once; the map is built once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* -- markers follow the filtered features ------------------------------ */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const markers = markersRef.current;
    const wanted = new Set(features.map((f) => f.id));

    for (const [slug, marker] of markers) {
      if (!wanted.has(slug)) {
        marker.remove();
        markers.delete(slug);
      }
    }

    for (const feature of features) {
      if (markers.has(feature.id)) continue;
      const [lon, lat] = feature.geometry.coordinates;
      const slug = feature.id;
      const icon = categoryIcons[feature.properties.category_slug ?? ''];
      const marker = L.marker([lat, lon], {
        icon: markerIcon(feature, icon, 'idle'),
        title: feature.properties.name,
        keyboard: true,
        riseOnHover: true,
      });
      let hoverTimer: ReturnType<typeof setTimeout> | null = null;
      marker.on('click', (event) => {
        L.DomEvent.stopPropagation(event);
        const h = handlers.current;
        if (h.previewSlug === slug || h.selectedSlug === slug) h.onSelect(slug);
        else h.onPreview(slug);
      });
      marker.on('mouseover', () => {
        if (hoverTimer) clearTimeout(hoverTimer);
        hoverTimer = setTimeout(() => handlers.current.onPreview(slug), HOVER_DELAY_MS);
      });
      marker.on('mouseout', () => {
        if (hoverTimer) clearTimeout(hoverTimer);
      });
      marker.addTo(map);
      markers.set(slug, marker);
      markerState.current.set(slug, 'idle');
    }
    for (const slug of markerState.current.keys()) {
      if (!markers.has(slug)) markerState.current.delete(slug);
    }
  }, [features, categoryIcons]);

  /* -- marker state: idle, previewed, selected ---------------------------
     Only markers whose state changed are redrawn (usually two). */
  useEffect(() => {
    for (const feature of features) {
      const marker = markersRef.current.get(feature.id);
      if (!marker) continue;
      const state =
        feature.id === selectedSlug ? 'selected' : feature.id === previewSlug ? 'preview' : 'idle';
      if (markerState.current.get(feature.id) === state) continue;
      markerState.current.set(feature.id, state);
      marker.setIcon(markerIcon(feature, categoryIcons[feature.properties.category_slug ?? ''], state));
      marker.setZIndexOffset(state === 'idle' ? 0 : 1000);
    }
  }, [features, selectedSlug, previewSlug, categoryIcons]);

  /* -- fly to a selected site, clear of the panel that opens ------------- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedSlug) return;
    const target = features.find((f) => f.id === selectedSlug);
    if (!target) return;
    const [lon, lat] = target.geometry.coordinates;
    const zoom = Math.max(map.getZoom(), 14);
    // Desktop: the sidebar covers the left; push the point right.
    // Phone: the sheet rises from the bottom; push the point up.
    const size = map.getSize();
    const offset = isDesktop ? L.point(-size.x * 0.16, 0) : L.point(0, size.y * 0.16);
    const centre = map.unproject(map.project([lat, lon], zoom).add(offset), zoom);
    map.flyTo(centre, zoom, { duration: 0.6 });
    // Only a change of selection should move the map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSlug]);

  return (
    <div className="sat-wrap">
      <div ref={containerRef} className="sat-map" />
      <button
        type="button"
        className="sat-locate"
        aria-label="Show my location"
        onClick={() => {
          navigator.geolocation?.getCurrentPosition((position) => {
            mapRef.current?.flyTo([position.coords.latitude, position.coords.longitude], 14);
          });
        }}
      >
        {/* eslint-disable-next-line react/no-danger */}
        <span dangerouslySetInnerHTML={{ __html: glyphSvg('M12 2v3M12 19v3M2 12h3M19 12h3M12 8a4 4 0 100 8 4 4 0 000-8', 18) }} />
      </button>
    </div>
  );
}
