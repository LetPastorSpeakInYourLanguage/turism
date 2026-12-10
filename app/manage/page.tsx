import type { Metadata } from 'next';

import MapEditor from '@/components/admin/EditorShell';
import { adminPins, isKind, lookups } from '@/lib/admin';
import { getBasemap } from '@/lib/data';

/* Manage: the map, with editing. See components/admin/MapEditor.tsx. */

export const metadata: Metadata = { title: 'Map' };
export const dynamic = 'force-dynamic';

export default async function ManagePage({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const { open } = await searchParams;
  const [basemap, data, options] = await Promise.all([getBasemap('en'), adminPins(), lookups()]);
  const [kind, id] = (open ?? '').split(':');
  const initial = isKind(kind) && Number(id) ? { kind, id: Number(id) } : null;

  return (
    <MapEditor
      bounds={basemap.bounds}
      region={basemap.region}
      zones={basemap.zones}
      pins={data.pins}
      roads={data.roads}
      lookups={options}
      initial={initial}
    />
  );
}
