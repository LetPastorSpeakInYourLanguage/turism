'use client';

import dynamic from 'next/dynamic';

/* Leaflet needs the browser, so the editor loads on the client only. */
const MapEditor = dynamic(() => import('@/components/admin/MapEditor'), {
  ssr: false,
  loading: () => <div className="ed-loading">Loading the map…</div>,
});

export default MapEditor;
