'use client';

/* The public map: satellite imagery, Oromia's zones, the sites and the
   services on top.

   Zoomed out (below MARKER_MIN_ZOOM) the map shows one label per zone with
   how many places it holds; zoomed in it shows the places themselves.
   Choosing a zone darkens everything outside it and draws its woredas.
   Services (hotels, banks, fuel…) are small square markers: all of them once
   zoomed in to town level, or the groups the visitor switched on at any zoom.

   Leaflet owns the map's DOM; React owns the props. The effects below only
   copy props into Leaflet and never read state back out. */

import 'leaflet/dist/leaflet.css';

import L from 'leaflet';
import { useEffect, useRef } from 'react';

import { glyphFor, serviceGlyph, UI_GLYPHS } from '@/lib/icons';
import { MARKER_MIN_ZOOM } from '@/lib/services';
import { useIsDesktop } from '@/lib/useIsDesktop';
import type { Basemap, Bounds, FacilityPin, RoadProps, SiteFeature, ZoneInfo } from '@/lib/types';

const HOVER_DELAY_MS = 150;

/* Esri World Imagery: free to use with attribution, no key needed. */
const IMAGERY_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const LABELS_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
const ATTRIBUTION = 'Imagery &copy; Esri, Maxar, Earthstar Geographics; boundaries OCHA COD-AB; services &copy; OpenStreetMap';

export interface RouteLine {
  coords: [number, number][];
  from: [number, number];
}

export interface MapCanvasProps {
  lang: string;
  basemap: Basemap;
  features: SiteFeature[];
  facilities: FacilityPin[];
  /** Zoom from which the services passed in are drawn. */
  serviceMinZoom: number;
  zone: string | null;
  onZone: (pcode: string | null) => void;
  selectedSlug: string | null;
  previewSlug: string | null;
  selectedFacility: number | null;
  onPreview: (slug: string | null) => void;
  onSelect: (slug: string) => void;
  onSelectFacility: (id: number) => void;
  /** A click on the map away from any marker: close what is open. */
  onDismiss: () => void;
  categoryIcons: Record<string, string>;
  typeIcons: Record<string, string>;
  route: RouteLine | null;
  picking: boolean;
  onPick: (at: [number, number]) => void;
  onLocated?: (at: [number, number]) => void;
  strings: Record<string, string>;
}

export function glyphSvg(d: string, size: number): string {
  return (
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" ` +
    `stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
    `<path d="${d}"/></svg>`
  );
}

const esc = (t: string) =>
  t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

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
  return `<strong>${esc(p.name || 'Unnamed road')}</strong><br>${esc(facts)}.`;
}

function siteIcon(icon: string | undefined, state: 'idle' | 'preview' | 'selected') {
  const size = state === 'selected' ? 38 : 30;
  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<span class="sat-marker is-${state}">${glyphSvg(glyphFor(icon), state === 'selected' ? 19 : 16)}</span>`,
  });
}

function serviceIcon(icon: string | undefined, selected: boolean) {
  const size = selected ? 26 : 11;
  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<span class="svc-marker${selected ? ' is-selected' : ''}">${glyphSvg(serviceGlyph(icon), selected ? 15 : 0)}</span>`,
  });
}

export function toLatLngBounds(b: Bounds) {
  return L.latLngBounds([b.minLat, b.minLon], [b.maxLat, b.maxLon]);
}

/** Outer rings of a (multi)polygon, as Leaflet lat/lngs: the holes of the mask. */
export function outerRings(geometry: { type: string; coordinates: unknown }): L.LatLngExpression[][] {
  const polys = (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates) as [number, number][][][];
  return polys.map((poly) => poly[0].map(([lon, lat]) => [lat, lon] as L.LatLngTuple));
}

const WORLD: L.LatLngTuple[] = [[-89, -179], [-89, 179], [89, 179], [89, -179]];

export default function MapCanvas(props: MapCanvasProps) {
  const {
    lang, basemap, features, facilities, serviceMinZoom, zone, selectedSlug, previewSlug, selectedFacility,
    categoryIcons, typeIcons, route, picking, strings,
  } = props;
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layers = useRef<{
    sites: L.LayerGroup; services: L.LayerGroup; badges: L.LayerGroup; zones: L.GeoJSON;
    mask: L.LayerGroup; woredas: L.LayerGroup; route: L.LayerGroup; me: L.LayerGroup;
  } | null>(null);
  const siteMarkers = useRef(new Map<string, L.Marker>());
  const siteState = useRef(new Map<string, string>());
  const serviceMarkers = useRef(new Map<number, L.Marker>());
  const isDesktop = useIsDesktop();
  const t = (key: string, fallback: string) => strings[key] ?? fallback;

  // Handlers change identity on every parent render; keep the latest in a ref.
  const latest = useRef(props);
  latest.current = props;

  const zoneByCode = useRef(new Map<string, ZoneInfo>(basemap.zones.map((z) => [z.pcode, z])));

  /* -- show or hide groups by zoom ---------------------------------------- */
  const applyZoom = () => {
    const map = mapRef.current;
    const l = layers.current;
    if (!map || !l) return;
    const zoom = map.getZoom();
    const toggle = (layer: L.Layer, on: boolean) => {
      if (on && !map.hasLayer(layer)) layer.addTo(map);
      if (!on && map.hasLayer(layer)) layer.remove();
    };
    toggle(l.sites, zoom >= MARKER_MIN_ZOOM);
    toggle(l.badges, zoom < MARKER_MIN_ZOOM);
    toggle(l.services, zoom >= latest.current.serviceMinZoom);
  };

  const fitArea = (pcode: string | null, animate = true) => {
    const map = mapRef.current;
    if (!map) return;
    const z = pcode ? zoneByCode.current.get(pcode) : null;
    map.flyToBounds(toLatLngBounds(z ? z.bounds : basemap.bounds), {
      padding: isDesktop ? [70, 70] : [24, 24],
      duration: animate ? 0.7 : 0,
      animate,
    });
  };

  /* -- create the map once ------------------------------------------------ */
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const oromia = toLatLngBounds(basemap.bounds);

    const map = L.map(containerRef.current, {
      zoomControl: false,
      attributionControl: true,
      maxBounds: oromia.pad(0.35),
      minZoom: 5,
      maxZoom: 18,
    });
    map.fitBounds(oromia, { padding: [20, 20] });

    map.createPane('zones').style.zIndex = '350';
    map.createPane('mask').style.zIndex = '360';
    map.createPane('woredas').style.zIndex = '370';
    map.createPane('route').style.zIndex = '450';
    map.getPane('mask')!.style.pointerEvents = 'none';

    L.tileLayer(IMAGERY_URL, { maxZoom: 19, attribution: ATTRIBUTION, keepBuffer: 4 }).addTo(map);
    L.tileLayer(LABELS_URL, { maxZoom: 19, opacity: 0.85, keepBuffer: 4 }).addTo(map);
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    if (basemap.region) {
      L.geoJSON(basemap.region as GeoJSON.Geometry, {
        interactive: false,
        pane: 'woredas',
        style: { color: '#ffffff', weight: 2.5, opacity: 0.85, fill: false },
      }).addTo(map);
    }

    // Zones: hover says what is in them, a click opens one.
    const zones = L.geoJSON(
      {
        type: 'FeatureCollection',
        features: basemap.zones.map((z) => ({ type: 'Feature', geometry: z.geometry, properties: { pcode: z.pcode } })),
      } as GeoJSON.FeatureCollection,
      {
        pane: 'zones',
        style: { color: '#ffffff', weight: 1.2, opacity: 0.75, dashArray: '5 5', fillColor: '#ffffff', fillOpacity: 0.02 },
        onEachFeature: (f, layer) => {
          const z = zoneByCode.current.get(f.properties.pcode)!;
          const s = latest.current.strings;
          const what = z.site_count
            ? `${z.site_count} ${s['zone.places'] ?? 'places'}`
            : (s['zone.no_places'] ?? 'No places yet');
          layer.bindTooltip(`<strong>${esc(z.name)}</strong><br>${esc(what)}`, { sticky: true, className: 'zone-tip' });
          layer.on('mouseover', () => {
            if (latest.current.zone !== z.pcode) (layer as L.Path).setStyle({ fillOpacity: 0.14 });
          });
          layer.on('mouseout', () => (layer as L.Path).setStyle({ fillOpacity: latest.current.zone === z.pcode ? 0 : 0.02 }));
          layer.on('click', (event) => {
            L.DomEvent.stopPropagation(event);
            const h = latest.current;
            if (h.picking) h.onPick([event.latlng.lat, event.latlng.lng]);
            else if (h.zone === z.pcode) h.onDismiss();
            else h.onZone(z.pcode);
          });
        },
      },
    ).addTo(map);

    // One label per zone, for the zoomed-out view.
    const badges = L.layerGroup();
    for (const z of basemap.zones) {
      const empty = z.site_count === 0;
      const marker = L.marker(z.label_at, {
        icon: L.divIcon({
          className: '',
          iconSize: [0, 0],
          html:
            `<button type="button" class="zone-badge${empty ? ' is-empty' : ''}"><b>${esc(z.name)}</b>` +
            (empty ? '' : `<span>${z.site_count} ${esc(latest.current.strings['zone.places'] ?? 'places')}</span>`) +
            `</button>`,
        }),
        keyboard: false,
        zIndexOffset: empty ? 0 : 500,
      });
      marker.on('click', (event) => {
        L.DomEvent.stopPropagation(event);
        latest.current.onZone(z.pcode);
      });
      marker.addTo(badges);
    }

    if (basemap.roads?.length) {
      L.geoJSON({ type: 'FeatureCollection', features: basemap.roads } as GeoJSON.FeatureCollection, {
        style: (f) => roadStyle(String(f?.properties?.class ?? '')),
        onEachFeature: (f, layer) => layer.bindTooltip(roadSummary(f.properties as RoadProps), { sticky: true }),
      }).addTo(map);
    }

    layers.current = {
      sites: L.layerGroup(),
      services: L.layerGroup(),
      badges,
      zones,
      mask: L.layerGroup().addTo(map),
      woredas: L.layerGroup().addTo(map),
      route: L.layerGroup().addTo(map),
      me: L.layerGroup().addTo(map),
    };

    // Leaflet doesn't fire `click` after a drag, so panning keeps things open.
    map.on('click', (event) => {
      const h = latest.current;
      if (h.picking) h.onPick([event.latlng.lat, event.latlng.lng]);
      else h.onDismiss();
    });
    map.on('zoomend', applyZoom);
    mapRef.current = map;
    applyZoom();

    return () => {
      map.remove();
      mapRef.current = null;
      layers.current = null;
      siteMarkers.current.clear();
      siteState.current.clear();
      serviceMarkers.current.clear();
    };
    // The basemap comes from the server once; the map is built once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* -- the chosen zone: outline, mask, woredas, and the view --------------- */
  const firstZone = useRef(true);
  useEffect(() => {
    const map = mapRef.current;
    const l = layers.current;
    if (!map || !l) return;
    l.zones.eachLayer((layer) => {
      const pcode = (layer as L.GeoJSON & { feature: GeoJSON.Feature }).feature.properties?.pcode;
      (layer as L.Path).setStyle(
        pcode === zone
          ? { weight: 3, opacity: 1, dashArray: undefined, fillOpacity: 0 }
          : { weight: 1.2, opacity: zone ? 0.45 : 0.75, dashArray: '5 5', fillOpacity: 0.02 },
      );
    });
    l.mask.clearLayers();
    l.woredas.clearLayers();
    const z = zone ? zoneByCode.current.get(zone) : null;
    let cancelled = false;
    if (z) {
      L.polygon([WORLD, ...outerRings(z.geometry)], {
        pane: 'mask', interactive: false, stroke: false, fillColor: '#06100b', fillOpacity: 0.5,
      }).addTo(l.mask);
      fetch(`/api/zones/${z.pcode}?lang=${lang}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((fc) => {
          if (cancelled || !fc) return;
          L.geoJSON(fc, {
            pane: 'woredas',
            style: { color: '#ffffff', weight: 0.9, opacity: 0.55, dashArray: '2 4', fillOpacity: 0, fill: true },
            onEachFeature: (f, layer) => layer.bindTooltip(esc(String(f.properties?.name ?? '')), { sticky: true, className: 'zone-tip' }),
          }).addTo(l.woredas);
        })
        .catch(() => undefined);
    }
    // On first load only move if the URL named a zone; afterwards follow every change.
    if (!firstZone.current || zone) fitArea(zone, !firstZone.current);
    firstZone.current = false;
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zone]);

  /* -- site markers follow the filtered features --------------------------- */
  useEffect(() => {
    const l = layers.current;
    if (!l) return;
    const markers = siteMarkers.current;
    const wanted = new Set(features.map((f) => f.id));
    for (const [slug, marker] of markers) {
      if (!wanted.has(slug)) {
        l.sites.removeLayer(marker);
        markers.delete(slug);
        siteState.current.delete(slug);
      }
    }
    for (const feature of features) {
      if (markers.has(feature.id)) continue;
      const [lon, lat] = feature.geometry.coordinates;
      const slug = feature.id;
      const marker = L.marker([lat, lon], {
        icon: siteIcon(categoryIcons[feature.properties.category_slug ?? ''], 'idle'),
        title: feature.properties.name,
        keyboard: true,
        riseOnHover: true,
        zIndexOffset: 200,
      });
      let hoverTimer: ReturnType<typeof setTimeout> | null = null;
      marker.on('click', (event) => {
        L.DomEvent.stopPropagation(event);
        const h = latest.current;
        if (h.picking) return h.onPick([lat, lon]);
        if (h.previewSlug === slug || h.selectedSlug === slug) h.onSelect(slug);
        else h.onPreview(slug);
      });
      marker.on('mouseover', () => {
        if (hoverTimer) clearTimeout(hoverTimer);
        hoverTimer = setTimeout(() => latest.current.onPreview(slug), HOVER_DELAY_MS);
      });
      marker.on('mouseout', () => {
        if (hoverTimer) clearTimeout(hoverTimer);
      });
      marker.addTo(l.sites);
      markers.set(slug, marker);
      siteState.current.set(slug, 'idle');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [features, categoryIcons]);

  /* -- site marker state: only markers whose state changed are redrawn ------ */
  useEffect(() => {
    for (const feature of features) {
      const marker = siteMarkers.current.get(feature.id);
      if (!marker) continue;
      const state = feature.id === selectedSlug ? 'selected' : feature.id === previewSlug ? 'preview' : 'idle';
      if (siteState.current.get(feature.id) === state) continue;
      siteState.current.set(feature.id, state);
      marker.setIcon(siteIcon(categoryIcons[feature.properties.category_slug ?? ''], state));
      marker.setZIndexOffset(state === 'idle' ? 200 : 1000);
    }
  }, [features, selectedSlug, previewSlug, categoryIcons]);

  /* -- service markers ----------------------------------------------------- */
  useEffect(() => {
    const l = layers.current;
    if (!l) return;
    const markers = serviceMarkers.current;
    const wanted = new Set(facilities.map((f) => f.id));
    for (const [id, marker] of markers) {
      if (!wanted.has(id)) {
        l.services.removeLayer(marker);
        markers.delete(id);
      }
    }
    for (const f of facilities) {
      if (markers.has(f.id)) continue;
      const marker = L.marker([f.lat, f.lon], {
        icon: serviceIcon(typeIcons[f.type], f.id === latest.current.selectedFacility),
        title: f.name || f.type_name,
        keyboard: true,
        zIndexOffset: -500, // under the site pins, always
      });
      marker.bindTooltip(
        `<strong>${esc(f.name || f.type_name)}</strong>${f.name ? `<br>${esc(f.type_name)}` : ''}`,
        { direction: 'top', offset: [0, -6] },
      );
      marker.on('click', (event) => {
        L.DomEvent.stopPropagation(event);
        const h = latest.current;
        if (h.picking) return h.onPick([f.lat, f.lon]);
        h.onSelectFacility(f.id);
      });
      marker.addTo(l.services);
      markers.set(f.id, marker);
    }
    applyZoom();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facilities, typeIcons, serviceMinZoom]);

  const lastSelectedFacility = useRef<number | null>(null);
  useEffect(() => {
    const prev = lastSelectedFacility.current;
    for (const id of [prev, selectedFacility]) {
      if (id == null) continue;
      const marker = serviceMarkers.current.get(id);
      const f = facilities.find((x) => x.id === id);
      if (!marker || !f) continue;
      marker.setIcon(serviceIcon(typeIcons[f.type], id === selectedFacility));
      marker.setZIndexOffset(id === selectedFacility ? 1200 : -500);
    }
    lastSelectedFacility.current = selectedFacility;
  }, [selectedFacility, facilities, typeIcons]);

  /* -- fly to what was opened, clear of the panel that opens --------------- */
  const flyTo = (lat: number, lon: number, minZoom: number) => {
    const map = mapRef.current;
    if (!map) return;
    const zoom = Math.max(map.getZoom(), minZoom);
    const size = map.getSize();
    const offset = isDesktop ? L.point(-size.x * 0.16, 0) : L.point(0, size.y * 0.16);
    map.flyTo(map.unproject(map.project([lat, lon], zoom).add(offset), zoom), zoom, { duration: 0.6 });
  };
  useEffect(() => {
    if (!selectedSlug) return;
    const target = features.find((f) => f.id === selectedSlug);
    if (target) flyTo(target.geometry.coordinates[1], target.geometry.coordinates[0], 13);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSlug]);
  useEffect(() => {
    if (selectedFacility == null) return;
    const f = facilities.find((x) => x.id === selectedFacility);
    if (f) flyTo(f.lat, f.lon, 15);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFacility]);

  /* -- the route ------------------------------------------------------------ */
  useEffect(() => {
    const map = mapRef.current;
    const l = layers.current;
    if (!map || !l) return;
    l.route.clearLayers();
    if (!route) return;
    const latlngs = route.coords;
    L.polyline(latlngs, { pane: 'route', color: '#ffffff', weight: 9, opacity: 0.9, interactive: false }).addTo(l.route);
    L.polyline(latlngs, { pane: 'route', color: '#1a73e8', weight: 5, opacity: 1, interactive: false }).addTo(l.route);
    L.circleMarker(route.from, {
      pane: 'route', radius: 7, color: '#ffffff', weight: 3, fillColor: '#1a73e8', fillOpacity: 1, interactive: false,
    }).addTo(l.route);
    map.flyToBounds(L.latLngBounds(latlngs), {
      paddingTopLeft: isDesktop ? [60, 150] : [30, 170],
      paddingBottomRight: isDesktop ? [60, 140] : [30, 200],
      duration: 0.7,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route]);

  useEffect(() => {
    containerRef.current?.classList.toggle('is-picking', picking);
  }, [picking]);

  return (
    <div className="sat-wrap">
      <div ref={containerRef} className="sat-map" />
      <div className="map-tools">
        <button
          type="button"
          className="map-tool"
          aria-label={t('map.reset', 'Show the whole area')}
          title={t('map.reset', 'Show the whole area')}
          onClick={() => fitArea(latest.current.zone)}
        >
          <span dangerouslySetInnerHTML={{ __html: glyphSvg(UI_GLYPHS.home, 18) }} />
        </button>
        <button
          type="button"
          className="map-tool"
          aria-label={t('map.locate', 'Show my location')}
          title={t('map.locate', 'Show my location')}
          onClick={() => {
            navigator.geolocation?.getCurrentPosition((position) => {
              const at: [number, number] = [position.coords.latitude, position.coords.longitude];
              const l = layers.current;
              if (l) {
                l.me.clearLayers();
                L.circleMarker(at, { radius: 8, color: '#fff', weight: 3, fillColor: '#1a73e8', fillOpacity: 1 }).addTo(l.me);
              }
              mapRef.current?.flyTo(at, 14);
              latest.current.onLocated?.(at);
            });
          }}
        >
          <span dangerouslySetInnerHTML={{ __html: glyphSvg(UI_GLYPHS.locate, 18) }} />
        </button>
      </div>
    </div>
  );
}
