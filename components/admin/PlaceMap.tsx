'use client';

/* The editor's map. Two modes:
   - pin:  click the map (or drag the pin) to place a point; writes the lat/lng inputs.
   - line: press Draw, click along the road, Finish; writes GeoJSON to a hidden input.
   Every road is drawn underneath as context, so new pins and lines land on the
   network the GIS team already has. Nothing is saved until the form is saved. */

import 'leaflet/dist/leaflet.css';

import type * as Leaflet from 'leaflet';
import { useEffect, useRef, useState } from 'react';

const IMAGERY_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const LABELS_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
const CENTRE: [number, number] = [8.55, 39.1];

interface Props {
  mode: 'pin' | 'line';
  lat?: number | null;
  lng?: number | null;
  geojson?: string | null;
  roads: { id: number; geometry: GeoJSON.Geometry }[];
  editingRoadId?: number;
  /** A service must have a point; a site may wait for one. */
  required?: boolean;
}

export default function PlaceMap({ mode, lat, lng, geojson, roads, editingRoadId, required }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const [point, setPoint] = useState<{ lat: string; lng: string }>({
    lat: lat != null ? lat.toFixed(7) : '',
    lng: lng != null ? lng.toFixed(7) : '',
  });
  const [line, setLine] = useState<string>(geojson ?? '');
  const [drawing, setDrawing] = useState(false);
  const api = useRef<{
    setPin?: (lat: number, lng: number) => void;
    clearPin?: () => void;
    startDraw?: () => void;
    undo?: () => void;
    finish?: () => boolean;
    cancel?: () => void;
  }>({});

  useEffect(() => {
    let map: Leaflet.Map | undefined;
    let disposed = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (disposed || !el.current) return;
      map = L.map(el.current, { doubleClickZoom: false }).setView(CENTRE, 9);
      L.tileLayer(IMAGERY_URL, { maxZoom: 19, attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics' }).addTo(map);
      L.tileLayer(LABELS_URL, { maxZoom: 19, opacity: 0.85 }).addTo(map);

      L.geoJSON(
        { type: 'FeatureCollection', features: roads.filter((r) => r.id !== editingRoadId).map((r) => ({ type: 'Feature', properties: {}, geometry: r.geometry })) } as GeoJSON.FeatureCollection,
        { style: { color: '#ffffff', weight: 1.5, opacity: 0.55 }, interactive: false },
      ).addTo(map);

      if (mode === 'pin') {
        const icon = L.divIcon({ className: '', html: '<div class="pl-pin"></div>', iconSize: [22, 22], iconAnchor: [11, 11] });
        let marker: Leaflet.Marker | null = null;
        const place = (la: number, ln: number, pan = false) => {
          if (!map) return;
          if (!marker) {
            marker = L.marker([la, ln], { icon, draggable: true }).addTo(map);
            marker.on('dragend', () => {
              const p = marker!.getLatLng();
              setPoint({ lat: p.lat.toFixed(7), lng: p.lng.toFixed(7) });
            });
          } else marker.setLatLng([la, ln]);
          if (pan) map.setView([la, ln], Math.max(map.getZoom(), 14));
        };
        api.current.setPin = (la, ln) => place(la, ln, true);
        api.current.clearPin = () => {
          marker?.remove();
          marker = null;
        };
        if (lat != null && lng != null) place(lat, lng, true);
        map.on('click', (e: Leaflet.LeafletMouseEvent) => {
          place(e.latlng.lat, e.latlng.lng);
          setPoint({ lat: e.latlng.lat.toFixed(7), lng: e.latlng.lng.toFixed(7) });
        });
      } else {
        const traced = L.geoJSON(undefined, { style: { color: '#ffd36b', weight: 4 } }).addTo(map);
        const show = (text: string) => {
          traced.clearLayers();
          if (!text) return;
          traced.addData(JSON.parse(text));
          map!.fitBounds(traced.getBounds(), { padding: [30, 30], maxZoom: 16 });
        };
        show(geojson ?? '');

        let points: Leaflet.LatLng[] = [];
        const draft = L.polyline([], { color: '#ffd36b', weight: 4, dashArray: '6 6' }).addTo(map);
        const vertices = L.layerGroup().addTo(map);
        const vertexIcon = L.divIcon({ className: '', html: '<div class="pl-vertex"></div>', iconSize: [12, 12], iconAnchor: [6, 6] });
        const redraw = () => {
          draft.setLatLngs(points);
          vertices.clearLayers();
          points.forEach((p) => L.marker(p, { icon: vertexIcon, interactive: false }).addTo(vertices));
        };
        let armed = false;
        map.on('click', (e: Leaflet.LeafletMouseEvent) => {
          if (!armed) return;
          points.push(e.latlng);
          redraw();
        });
        api.current.startDraw = () => {
          armed = true;
          points = [];
          redraw();
          el.current?.classList.add('is-armed');
        };
        api.current.undo = () => {
          points.pop();
          redraw();
        };
        const stop = () => {
          armed = false;
          points = [];
          redraw();
          el.current?.classList.remove('is-armed');
        };
        api.current.finish = () => {
          if (points.length < 2) return false;
          const text = JSON.stringify({ type: 'LineString', coordinates: points.map((p) => [+p.lng.toFixed(6), +p.lat.toFixed(6)]) });
          setLine(text);
          traced.clearLayers();
          traced.addData(JSON.parse(text));
          stop();
          return true;
        };
        api.current.cancel = stop;
      }
    })();
    return () => {
      disposed = true;
      map?.remove();
    };
    // The map is built once per record; the inputs below drive it afterwards.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (mode === 'line') {
    return (
      <>
        <div ref={el} className="pl-map" />
        <input type="hidden" name="geom_json" value={line} />
        <p className="pl-linetools">
          {!drawing ? (
            <button type="button" className="btn btn-secondary" onClick={() => { api.current.startDraw?.(); setDrawing(true); }}>
              {line ? 'Redraw' : 'Draw the road'}
            </button>
          ) : (
            <>
              <span className="text-muted">Click along the road.</span>
              <button type="button" className="btn btn-secondary" onClick={() => api.current.undo?.()}>Undo point</button>
              <button type="button" className="btn btn-primary" onClick={() => { if (api.current.finish?.()) setDrawing(false); }}>Finish line</button>
              <button type="button" className="pl-linkbtn" onClick={() => { api.current.cancel?.(); setDrawing(false); }}>Cancel</button>
            </>
          )}
        </p>
      </>
    );
  }

  const onType = (key: 'lat' | 'lng', value: string) => {
    const next = { ...point, [key]: value };
    setPoint(next);
    const la = Number(next.lat);
    const ln = Number(next.lng);
    if (next.lat && next.lng && Number.isFinite(la) && Number.isFinite(ln)) api.current.setPin?.(la, ln);
  };

  return (
    <>
      <div ref={el} className="pl-map" />
      <div className="pl-grid">
        <div className="pl-field">
          <label htmlFor="lat">Latitude</label>
          <input id="lat" className="input" name="lat" inputMode="decimal" required={required} value={point.lat} onChange={(e) => onType('lat', e.target.value)} />
        </div>
        <div className="pl-field">
          <label htmlFor="lng">Longitude</label>
          <input id="lng" className="input" name="lng" inputMode="decimal" required={required} value={point.lng} onChange={(e) => onType('lng', e.target.value)} />
        </div>
        <div className="pl-field" style={{ alignSelf: 'end' }}>
          {point.lat && (
            <button type="button" className="pl-linkbtn" onClick={() => { api.current.clearPin?.(); setPoint({ lat: '', lng: '' }); }}>
              Take it off the map
            </button>
          )}
        </div>
      </div>
    </>
  );
}
