'use client';

/* Manage: the public map, with editing.

   Every site, service and road is on the map, drafts included. Click one to
   read it in the drawer on the right; Edit turns the drawer into a form and
   makes the pin draggable (or lets the road be drawn again). Add puts a new
   pin where you click, or a new road where you draw. Remove takes a record
   off the map: it is archived, never deleted, so its code is never reused,
   and Restore brings it back.

   A search box and "needs work" filters find what the map can't show, such
   as sites that have no pin yet. Escape always backs out one step. */

import 'leaflet/dist/leaflet.css';

import L from 'leaflet';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';

import { loadRecord, saveRecord, setStatus, signOut } from '@/app/manage/actions';
import RecordDrawer, { type Lookups, type PhotoRow } from '@/components/admin/RecordDrawer';
import { Glyph } from '@/components/ui/Blueprint';
import type { AdminPin, AdminRoad } from '@/lib/admin';
import { KIND_LABEL, ONE, type Kind } from '@/lib/fields';
import { glyphFor, serviceGlyph, UI_GLYPHS } from '@/lib/icons';
import { STATUS } from '@/lib/labels';
import type { Bounds, ZoneInfo } from '@/lib/types';

const IMAGERY_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const LABELS_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
const WORLD: L.LatLngTuple[] = [[-89, -179], [-89, 179], [89, 179], [89, -179]];

const NEEDS: { key: string; label: string }[] = [
  { key: 'all', label: 'Everything' },
  { key: 'draft', label: 'Drafts' },
  { key: 'unchecked', label: 'Not checked' },
  { key: 'problem', label: 'Known problem' },
  { key: 'no_photo', label: 'Sites without a photo' },
  { key: 'no_location', label: 'No pin yet' },
  { key: 'archived', label: 'Removed' },
];

type Item = (AdminPin & { line?: undefined }) | (AdminRoad & { kind: 'roads'; lat?: null; lon?: null; photos?: 0; icon?: ''; woreda?: null; search?: string });
type Selection = { kind: Kind; id: number | 'new' } | null;
type Line = { type: 'LineString' | 'MultiLineString'; coordinates: unknown };

interface Props {
  bounds: Bounds;
  region: unknown;
  zones: ZoneInfo[];
  pins: AdminPin[];
  roads: AdminRoad[];
  lookups: Lookups;
  initial?: { kind: Kind; id: number } | null;
}

function matchesNeed(item: { status: string; verification: string; problem: boolean; photos?: number; lat?: number | null; kind: Kind }, need: string) {
  const live = item.status !== 'archived';
  switch (need) {
    case 'draft': return item.status === 'draft';
    case 'unchecked': return live && item.verification === 'unverified';
    case 'problem': return live && item.problem;
    case 'no_photo': return live && item.kind === 'sites' && item.photos === 0;
    case 'no_location': return live && item.kind !== 'roads' && item.lat == null;
    case 'archived': return !live;
    default: return live;
  }
}

function svg(d: string, size: number) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
}

function pinIcon(p: AdminPin, selected: boolean) {
  const site = p.kind === 'sites';
  const size = selected ? (site ? 38 : 26) : site ? 28 : 11;
  const cls = [site ? 'sat-marker' : 'svc-marker', selected ? 'is-selected' : '', p.status === 'draft' ? 'is-draft' : '', p.status === 'archived' ? 'is-archived' : ''].join(' ');
  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<span class="${cls}">${svg(site ? glyphFor(p.icon) : serviceGlyph(p.icon), site ? (selected ? 19 : 15) : selected ? 15 : 0)}</span>` +
      (p.problem ? '<i class="ed-flag" title="Known problem"></i>' : ''),
  });
}

const DEFAULTS: Record<string, unknown> = {
  status: 'draft', verification: 'unverified', condition: '6', direction: 'two_way', carriageways: 1, location_quality: 'gps',
};

export default function MapEditor({ bounds, region, zones, pins, roads, lookups, initial }: Props) {
  const router = useRouter();
  const [, startRefresh] = useTransition();
  const [layersOn, setLayersOn] = useState<Record<Kind, boolean>>({ sites: true, facilities: true, roads: true });
  const [zone, setZone] = useState<string | null>(null);
  const [need, setNeed] = useState('all');
  const [query, setQuery] = useState('');
  const [listOpen, setListOpen] = useState(false);
  const [sel, setSel] = useState<Selection>(null);
  const [data, setData] = useState<{ record: Record<string, unknown>; photos: PhotoRow[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [point, setPoint] = useState<[number, number] | null>(null);
  const [line, setLine] = useState<Line | null>(null);
  const [mode, setMode] = useState<'idle' | 'place' | 'draw'>('idle');
  const [addKind, setAddKind] = useState<Kind>('sites');
  const [drawFor, setDrawFor] = useState<'new' | 'edit'>('new');
  const [drawPts, setDrawPts] = useState<[number, number][]>([]);
  const [addMenu, setAddMenu] = useState(false);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const [formVersion, setFormVersion] = useState(0);

  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const groups = useRef<{ pins: L.LayerGroup; roads: L.LayerGroup; edit: L.LayerGroup; draw: L.LayerGroup; mask: L.LayerGroup } | null>(null);
  const zoneBy = useMemo(() => new Map(zones.map((z) => [z.pcode, z])), [zones]);

  /* -- what is shown --------------------------------------------------------- */
  const items: Item[] = useMemo(
    () => [...pins, ...roads.map((r) => ({ ...r, kind: 'roads' as const, search: `${r.code ?? ''} ${r.name} ${r.what}`.toLowerCase() }))],
    [pins, roads],
  );
  const inScope = useCallback(
    (i: Item) => layersOn[i.kind] && (!zone || i.zone === zone),
    [layersOn, zone],
  );
  const needCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const n of NEEDS) counts[n.key] = items.filter((i) => inScope(i) && matchesNeed(i, n.key)).length;
    return counts;
  }, [items, inScope]);
  const shown = useMemo(() => items.filter((i) => inScope(i) && matchesNeed(i, need)), [items, inScope, need]);
  const needle = query.trim().toLowerCase();
  const list = useMemo(
    () => shown.filter((i) => !needle || (i.search ?? '').includes(needle)).slice(0, 300),
    [shown, needle],
  );
  const showList = listOpen || Boolean(needle) || need === 'no_location';

  /* -- latest state for Leaflet's handlers ------------------------------------- */
  const latest = useRef({ mode, editing, sel, addKind, dirty });
  latest.current = { mode, editing, sel, addKind, dirty };

  const flash = useCallback((text: string, undo?: () => void) => setToast({ text, undo }), []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.undo ? 15000 : 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  const refresh = useCallback(() => startRefresh(() => router.refresh()), [router]);

  /* -- open a record ------------------------------------------------------------ */
  const confirmLeave = useCallback(() => !latest.current.dirty || window.confirm('Leave without saving your changes?'), []);

  const flyTo = useCallback((lat: number, lon: number) => {
    const map = mapRef.current;
    if (!map) return;
    const zoom = Math.max(map.getZoom(), 14);
    // Keep the point clear of the drawer on the right.
    const offset = window.innerWidth > 900 ? L.point(230, 0) : L.point(0, 0);
    map.flyTo(map.unproject(map.project([lat, lon], zoom).add(offset), zoom), zoom, { duration: 0.6 });
  }, []);

  const flyRef = useRef(flyTo);
  flyRef.current = flyTo;

  const open = useCallback(
    async (kind: Kind, id: number, fly = true) => {
      if (!confirmLeave()) return;
      setSel({ kind, id });
      setEditing(false);
      setDirty(false);
      setError(null);
      setMode('idle');
      setLoading(true);
      setData(null);
      const result = await loadRecord(kind, id);
      setLoading(false);
      if (!result) return setSel(null);
      setData(result as { record: Record<string, unknown>; photos: PhotoRow[] });
      const r = result.record as Record<string, unknown>;
      const at: [number, number] | null = r.lat != null ? [Number(r.lat), Number(r.lng)] : null;
      setPoint(kind === 'roads' ? null : at);
      setLine(kind === 'roads' && r.geom_json ? JSON.parse(String(r.geom_json)) : null);
      if (fly && at) flyTo(at[0], at[1]);
    },
    [confirmLeave, flyTo],
  );

  const close = useCallback(() => {
    if (!confirmLeave()) return;
    setSel(null);
    setData(null);
    setEditing(false);
    setDirty(false);
    setMode('idle');
  }, [confirmLeave]);

  const startAdd = (kind: Kind) => {
    setAddMenu(false);
    if (!confirmLeave()) return;
    setSel(null);
    setData(null);
    setEditing(false);
    setDirty(false);
    setAddKind(kind);
    setDrawPts([]);
    setDrawFor('new');
    setMode(kind === 'roads' ? 'draw' : 'place');
  };

  const cancelEdit = useCallback(() => {
    if (!confirmLeave()) return;
    setDirty(false);
    setError(null);
    if (latest.current.sel?.id === 'new') {
      setSel(null);
      setData(null);
      setEditing(false);
      return;
    }
    setEditing(false);
    const r = data?.record;
    if (r) {
      setPoint(r.lat != null && sel?.kind !== 'roads' ? [Number(r.lat), Number(r.lng)] : null);
      setLine(sel?.kind === 'roads' && r.geom_json ? JSON.parse(String(r.geom_json)) : null);
    }
  }, [confirmLeave, data, sel]);

  /* -- the map -------------------------------------------------------------------- */
  useEffect(() => {
    if (!el.current || mapRef.current) return;
    const oromia = L.latLngBounds([bounds.minLat, bounds.minLon], [bounds.maxLat, bounds.maxLon]);
    const map = L.map(el.current, { zoomControl: false, minZoom: 5, maxZoom: 19, maxBounds: oromia.pad(0.35), doubleClickZoom: false });
    map.fitBounds(L.latLngBounds([7.6, 38.3], [9.3, 40.1]));
    map.createPane('mask').style.zIndex = '360';
    map.getPane('mask')!.style.pointerEvents = 'none';
    L.tileLayer(IMAGERY_URL, { maxZoom: 19, attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics', keepBuffer: 4 }).addTo(map);
    L.tileLayer(LABELS_URL, { maxZoom: 19, opacity: 0.85, keepBuffer: 4 }).addTo(map);
    L.control.zoom({ position: 'bottomleft' }).addTo(map);
    if (region) L.geoJSON(region as GeoJSON.Geometry, { interactive: false, style: { color: '#fff', weight: 2.5, opacity: 0.85, fill: false } }).addTo(map);
    L.geoJSON(
      { type: 'FeatureCollection', features: zones.map((z) => ({ type: 'Feature', geometry: z.geometry, properties: { name: z.name } })) } as GeoJSON.FeatureCollection,
      { interactive: false, style: { color: '#fff', weight: 1, opacity: 0.6, dashArray: '5 5', fill: false } },
    ).addTo(map);
    groups.current = {
      mask: L.layerGroup().addTo(map),
      roads: L.layerGroup().addTo(map),
      pins: L.layerGroup().addTo(map),
      edit: L.layerGroup().addTo(map),
      draw: L.layerGroup().addTo(map),
    };
    map.on('click', (event) => {
      const s = latest.current;
      const at: [number, number] = [+event.latlng.lat.toFixed(7), +event.latlng.lng.toFixed(7)];
      if (s.mode === 'place') {
        setSel({ kind: s.addKind, id: 'new' });
        setData({ record: { ...DEFAULTS }, photos: [] });
        setPoint(at);
        setLine(null);
        setEditing(true);
        setDirty(false);
        setError(null);
        setMode('idle');
        setFormVersion((v) => v + 1);
        flyRef.current(at[0], at[1]);
      } else if (s.mode === 'draw') {
        setDrawPts((pts) => [...pts, at]);
      } else if (s.editing && s.sel && s.sel.kind !== 'roads') {
        setPoint(at);
        setDirty(true);
      } else if (!s.editing) {
        setSel(null);
        setData(null);
      }
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* zone: mask and fit */
  useEffect(() => {
    const map = mapRef.current;
    const g = groups.current;
    if (!map || !g) return;
    g.mask.clearLayers();
    const z = zone ? zoneBy.get(zone) : null;
    if (!z) return;
    const polys = (z.geometry.type === 'Polygon' ? [z.geometry.coordinates] : z.geometry.coordinates) as [number, number][][][];
    L.polygon([WORLD, ...polys.map((p) => p[0].map(([lon, lat]) => [lat, lon] as L.LatLngTuple))], {
      pane: 'mask', interactive: false, stroke: false, fillColor: '#06100b', fillOpacity: 0.5,
    }).addTo(g.mask);
    map.flyToBounds(L.latLngBounds([z.bounds.minLat, z.bounds.minLon], [z.bounds.maxLat, z.bounds.maxLon]), { padding: [40, 40], duration: 0.6 });
  }, [zone, zoneBy]);

  /* pins */
  const selKey = sel ? `${sel.kind}:${sel.id}` : '';
  useEffect(() => {
    const g = groups.current;
    if (!g) return;
    g.pins.clearLayers();
    for (const item of shown) {
      if (item.kind === 'roads' || item.lat == null || item.lon == null) continue;
      const key = `${item.kind}:${item.id}`;
      if (editing && key === selKey) continue; // drawn as the draggable edit pin instead
      const p = item as AdminPin;
      const marker = L.marker([p.lat!, p.lon!], {
        icon: pinIcon(p, key === selKey),
        title: p.name || p.what,
        riseOnHover: true,
        zIndexOffset: key === selKey ? 1000 : p.kind === 'sites' ? 200 : 0,
      });
      marker.bindTooltip(`<strong>${(p.name || '(no name)').replace(/</g, '&lt;')}</strong><br>${p.what}${p.status !== 'published' ? `, ${STATUS[p.status].toLowerCase()}` : ''}`, { direction: 'top', offset: [0, -12] });
      marker.on('click', (event) => {
        L.DomEvent.stopPropagation(event);
        const s = latest.current;
        if (s.mode !== 'idle') return;
        if (s.editing && s.sel?.kind !== 'roads') {
          setPoint([p.lat!, p.lon!]);
          return;
        }
        open(p.kind, p.id, false);
      });
      marker.addTo(g.pins);
    }
  }, [shown, selKey, editing, open]);

  /* roads */
  useEffect(() => {
    const g = groups.current;
    if (!g) return;
    g.roads.clearLayers();
    for (const item of shown) {
      if (item.kind !== 'roads') continue;
      const key = `roads:${item.id}`;
      if (editing && key === selKey) continue;
      const selected = key === selKey;
      const layer = L.geoJSON(item.geometry as GeoJSON.Geometry, {
        style: {
          color: selected ? '#ffd36b' : item.status === 'archived' ? '#9aa3a8' : '#ffffff',
          weight: selected ? 6 : 3,
          opacity: item.status === 'draft' ? 0.55 : 0.85,
          dashArray: item.status === 'draft' ? '6 6' : undefined,
        },
      });
      layer.bindTooltip(`<strong>${(item.name || 'Unnamed road').replace(/</g, '&lt;')}</strong><br>${item.what}`, { sticky: true });
      layer.on('click', (event) => {
        L.DomEvent.stopPropagation(event);
        if (latest.current.mode !== 'idle' || latest.current.editing) return;
        open('roads', item.id, false);
      });
      layer.addTo(g.roads);
    }
  }, [shown, selKey, editing, open]);

  /* the thing being edited: a draggable pin, or the road's line */
  useEffect(() => {
    const g = groups.current;
    if (!g) return;
    g.edit.clearLayers();
    if (!editing || !sel) return;
    if (sel.kind === 'roads') {
      if (line) L.geoJSON(line as GeoJSON.Geometry, { interactive: false, style: { color: '#ffd36b', weight: 6, opacity: 1 } }).addTo(g.edit);
      return;
    }
    if (!point) return;
    const marker = L.marker(point, {
      draggable: true,
      autoPan: true,
      zIndexOffset: 2000,
      icon: L.divIcon({ className: '', html: '<div class="ed-pin"></div>', iconSize: [26, 26], iconAnchor: [13, 13] }),
    });
    marker.on('dragend', () => {
      const p = marker.getLatLng();
      setPoint([+p.lat.toFixed(7), +p.lng.toFixed(7)]);
      setDirty(true);
    });
    marker.addTo(g.edit);
  }, [editing, sel, point, line]);

  /* drawing a road */
  useEffect(() => {
    const g = groups.current;
    if (!g) return;
    g.draw.clearLayers();
    if (mode !== 'draw') return;
    L.polyline(drawPts, { color: '#ffd36b', weight: 4, dashArray: '6 6', interactive: false }).addTo(g.draw);
    for (const p of drawPts) {
      L.circleMarker(p, { radius: 5, color: '#fff', weight: 2, fillColor: '#ffd36b', fillOpacity: 1, interactive: false }).addTo(g.draw);
    }
  }, [mode, drawPts]);

  useEffect(() => {
    el.current?.classList.toggle('is-armed', mode !== 'idle' || (editing && sel?.kind !== 'roads'));
  }, [mode, editing, sel]);

  /* first open from the URL (/manage?open=sites:12) */
  useEffect(() => {
    if (initial) open(initial.kind, initial.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finishDraw = () => {
    if (drawPts.length < 2) return flash('A road needs at least two points.');
    const drawn: Line = { type: 'LineString', coordinates: drawPts.map(([lat, lon]) => [+lon.toFixed(6), +lat.toFixed(6)]) };
    setLine(drawn);
    setMode('idle');
    setDirty(true);
    if (drawFor === 'new') {
      setSel({ kind: 'roads', id: 'new' });
      setData({ record: { ...DEFAULTS }, photos: [] });
      setEditing(true);
      setError(null);
      setFormVersion((v) => v + 1);
    }
  };

  /* -- saving and status ----------------------------------------------------------- */
  const save = async (form: HTMLFormElement) => {
    if (!sel) return;
    const fd = new FormData(form);
    fd.set('kind', sel.kind);
    fd.set('id', String(sel.id));
    if (sel.kind === 'roads') fd.set('geom_json', line ? JSON.stringify(line) : '');
    else {
      fd.set('lat', point ? String(point[0]) : '');
      fd.set('lng', point ? String(point[1]) : '');
    }
    setSaving(true);
    setError(null);
    const result = await saveRecord(fd);
    setSaving(false);
    if (!result.ok) return setError(result.error);
    setDirty(false);
    flash(sel.id === 'new' ? `New ${ONE[sel.kind]} saved.` : 'Saved.');
    refresh();
    latest.current.dirty = false;
    await open(sel.kind, result.id, false);
  };

  const changeStatus = async (status: 'published' | 'archived' | 'draft') => {
    if (!sel || sel.id === 'new' || !data) return;
    const name = String(data.record.name_en || data.record.name_om || data.record.name_am || `this ${ONE[sel.kind]}`);
    const before = String(data.record.status);
    if (status === 'archived' && !window.confirm(`Remove ${name} from the map?\n\nIt is archived, not deleted: find it under "Removed" to restore it.`)) return;
    const { kind, id } = sel as { kind: Kind; id: number };
    const result = await setStatus(kind, id, status);
    if (!result.ok) return flash(result.error);
    refresh();
    const undo = async () => {
      await setStatus(kind, id, before);
      refresh();
      open(kind, id, false);
      setToast(null);
    };
    flash(status === 'archived' ? `${name} was removed from the map.` : status === 'published' ? `${name} is on the public map.` : `${name} was restored as a draft.`, undo);
    open(kind, id, false);
  };

  /* -- Escape backs out one step ---------------------------------------------------- */
  const back = useRef<() => void>(() => undefined);
  back.current = () => {
    if (addMenu) return setAddMenu(false);
    if (mode === 'draw' || mode === 'place') {
      setMode('idle');
      setDrawPts([]);
      return;
    }
    if (editing) return cancelEdit();
    if (sel) return close();
    if (showList) {
      setListOpen(false);
      setQuery('');
      if (need === 'no_location') setNeed('all');
    }
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      back.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const counts = useMemo(() => {
    const c: Record<Kind, number> = { sites: 0, facilities: 0, roads: 0 };
    for (const i of items) if (i.status !== 'archived' && (!zone || i.zone === zone)) c[i.kind]++;
    return c;
  }, [items, zone]);

  return (
    <div className="ed">
      <header className="ed-top">
        <span className="ed-brand">Oromia Tourism <span>Manage</span></span>
        <select className="ed-zone" value={zone ?? ''} onChange={(e) => setZone(e.target.value || null)} aria-label="Zone">
          <option value="">All Oromia</option>
          {zones.map((z) => (
            <option key={z.pcode} value={z.pcode}>{z.name}</option>
          ))}
        </select>
        <div className="ed-search">
          <Glyph d={UI_GLYPHS.search} size={16} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find by name, code (TS043) or woreda"
            aria-label="Find"
          />
        </div>
        <div className="ed-layers" role="group" aria-label="Show on the map">
          {(['sites', 'facilities', 'roads'] as Kind[]).map((k) => (
            <button key={k} type="button" aria-pressed={layersOn[k]} onClick={() => setLayersOn((l) => ({ ...l, [k]: !l[k] }))}>
              {KIND_LABEL[k]} <span>{counts[k]}</span>
            </button>
          ))}
        </div>
        <div className="ed-add">
          <button type="button" className="btn btn-primary" aria-expanded={addMenu} onClick={() => setAddMenu((v) => !v)}>
            <Glyph d={UI_GLYPHS.plus} size={15} /> Add
          </button>
          {addMenu && (
            <div className="ed-menu">
              <button type="button" onClick={() => startAdd('sites')}>Tourist site<span>Put a pin on the map</span></button>
              <button type="button" onClick={() => startAdd('facilities')}>Service<span>Hotel, bank, fuel, clinic…</span></button>
              <button type="button" onClick={() => startAdd('roads')}>Road<span>Draw it on the map</span></button>
            </div>
          )}
        </div>
        <details className="ed-more">
          <summary>More</summary>
          <div className="ed-menu">
            <a href="/" target="_blank" rel="noreferrer">Open the public site</a>
            <a href="/manage/export/sites" download>Tourist_Sites.geojson</a>
            <a href="/manage/export/facilities" download>Public_Facilities.geojson</a>
            <a href="/manage/export/roads" download>Road_Networks.geojson</a>
            <a href="/manage/export/woredas" download>Woredas.geojson</a>
            <form action={signOut}><button type="submit">Sign out</button></form>
          </div>
        </details>
      </header>

      <div className="ed-body">
        <div ref={el} className="ed-map" />

        <div className="ed-left">
        <div className="ed-needs" role="group" aria-label="Needs work">
          {NEEDS.map((n) => (
            <button key={n.key} type="button" aria-pressed={need === n.key} className={needCounts[n.key] || n.key === 'all' ? undefined : 'is-zero'}
              onClick={() => setNeed(n.key)}>
              {n.label} <span>{needCounts[n.key]}</span>
            </button>
          ))}
          <button type="button" aria-pressed={showList} onClick={() => setListOpen((v) => !v)}>List</button>
        </div>

        {mode !== 'idle' && (
          <div className="ed-banner" role="status">
            {mode === 'place' ? (
              <span>Click the map where the new {ONE[addKind]} is.</span>
            ) : (
              <span>Click along the road. {drawPts.length} point{drawPts.length === 1 ? '' : 's'}.</span>
            )}
            {mode === 'draw' && (
              <>
                <button type="button" className="btn btn-secondary" disabled={!drawPts.length} onClick={() => setDrawPts((p) => p.slice(0, -1))}>Undo point</button>
                <button type="button" className="btn btn-primary" disabled={drawPts.length < 2} onClick={finishDraw}>Finish line</button>
              </>
            )}
            <button type="button" className="btn btn-ghost" onClick={() => back.current()}>Cancel</button>
          </div>
        )}

        {showList && (
          <section className="ed-list" aria-label="Records">
            <div className="ed-list-head">
              {list.length} {list.length === 1 ? 'record' : 'records'}
              {need !== 'all' ? `: ${NEEDS.find((n) => n.key === need)?.label.toLowerCase()}` : ''}
            </div>
            <ul>
              {list.length === 0 && <li className="ed-list-empty">Nothing matches.</li>}
              {list.map((i) => (
                <li key={`${i.kind}:${i.id}`}>
                  <button type="button" aria-current={selKey === `${i.kind}:${i.id}` ? 'true' : undefined} onClick={() => open(i.kind, i.id)}>
                    <span className="n">{i.name || '(no name)'}</span>
                    <span className="c">{i.code ?? ''}</span>
                    <span className="m">
                      {[i.what, 'woreda' in i ? i.woreda : null].filter(Boolean).join(', ')}
                      {i.status !== 'published' && <span className="todo">. {STATUS[i.status]}</span>}
                      {i.kind !== 'roads' && i.lat == null && <span className="todo">. No pin</span>}
                      {i.problem && <span className="todo">. Known problem</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        </div>

        {sel && (
          <RecordDrawer
            kind={sel.kind}
            record={data?.record ?? null}
            isNew={sel.id === 'new'}
            photos={data?.photos ?? []}
            lookups={lookups}
            editing={editing}
            loading={loading}
            saving={saving}
            error={error}
            point={point}
            hasLine={Boolean(line)}
            formKey={`${selKey}:${formVersion}`}
            onEdit={() => {
              setEditing(true);
              setDirty(false);
              setFormVersion((v) => v + 1);
              if (point) flyTo(point[0], point[1]);
              else if (line) mapRef.current?.flyToBounds(L.geoJSON(line as GeoJSON.Geometry).getBounds(), { paddingBottomRight: [480, 40], paddingTopLeft: [40, 80], duration: 0.6 });
            }}
            onCancel={cancelEdit}
            onSave={save}
            onDirty={() => setDirty(true)}
            onClose={close}
            onStatus={changeStatus}
            onPhotosChanged={() => {
              refresh();
              if (sel.id !== 'new') loadRecord(sel.kind, sel.id).then((r) => r && setData(r as typeof data));
            }}
            onClearPoint={() => {
              setPoint(null);
              setDirty(true);
            }}
            onPointTyped={(lat, lon) => {
              setPoint([lat, lon]);
              setDirty(true);
            }}
            onRedraw={() => {
              setDrawFor('edit');
              setDrawPts([]);
              setMode('draw');
            }}
          />
        )}

        {toast && (
          <div className="ed-toast" role="status">
            <span>{toast.text}</span>
            {toast.undo && <button type="button" onClick={toast.undo}>Undo</button>}
            <button type="button" aria-label="Dismiss" onClick={() => setToast(null)}><Glyph d={UI_GLYPHS.close} size={14} /></button>
          </div>
        )}
      </div>
    </div>
  );
}
