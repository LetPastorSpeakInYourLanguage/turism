'use client';

/* The zone switch at the start of the search bar. One zone at a time, or all
   of Oromia. Zones with places come first; the rest are listed so a visitor
   can still see what is there (services, roads) and that data is coming. */

import { useEffect, useRef } from 'react';

import { Glyph } from '@/components/ui/Blueprint';
import { UI_GLYPHS } from '@/lib/icons';
import type { ZoneInfo } from '@/lib/types';

interface Props {
  zones: ZoneInfo[];
  zone: string | null;
  open: boolean;
  onOpen: (open: boolean) => void;
  onChoose: (pcode: string | null) => void;
  t: (key: string, fallback: string) => string;
}

export default function ZonePicker({ zones, zone, open, onOpen, onChoose, t }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const current = zones.find((z) => z.pcode === zone);
  const withPlaces = zones.filter((z) => z.site_count > 0);
  const without = zones.filter((z) => z.site_count === 0);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) onOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open, onOpen]);

  const row = (z: ZoneInfo | null) => (
    <button
      key={z?.pcode ?? 'all'}
      type="button"
      role="option"
      aria-selected={(z?.pcode ?? null) === zone}
      className="zone-option"
      onClick={() => {
        onChoose(z?.pcode ?? null);
        onOpen(false);
      }}
    >
      <span className="zone-option-name">{z ? z.name : t('zone.all', 'All Oromia')}</span>
      <span className="zone-option-meta">
        {z
          ? [
              z.site_count ? `${z.site_count} ${t('zone.places', 'places')}` : t('zone.no_places', 'No places yet'),
              z.facility_count ? `${z.facility_count} ${t('zone.services', 'services')}` : '',
            ].filter(Boolean).join(', ')
          : `${zones.length} zones`}
      </span>
    </button>
  );

  return (
    <div className="zone-picker" ref={ref}>
      <button
        type="button"
        className="zone-button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => onOpen(!open)}
      >
        <span>{current ? current.name : t('zone.all', 'All Oromia')}</span>
        <Glyph d={UI_GLYPHS.chevronDown} size={14} />
      </button>
      {open && (
        <div className="zone-menu float-panel" role="listbox" aria-label={t('zone.choose', 'Choose a zone')}>
          {row(null)}
          {withPlaces.map(row)}
          {without.length > 0 && <div className="zone-menu-head">{t('zone.no_places', 'No places yet')}</div>}
          {without.map(row)}
        </div>
      )}
    </div>
  );
}
