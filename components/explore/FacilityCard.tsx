'use client';

/* What a tapped service shows: what it is, where, how to call it, how to get
   there, and the places worth visiting close by. */

import { Glyph } from '@/components/ui/Blueprint';
import { glyphFor, serviceGlyph, UI_GLYPHS } from '@/lib/icons';
import { googleDirections, kmBetween } from '@/lib/services';
import type { FacilityPin, SearchCard } from '@/lib/types';

interface Props {
  facility: FacilityPin;
  icon: string | undefined;
  sites: SearchCard[];
  categoryIcons: Record<string, string>;
  onRoute: () => void;
  onOpenSite: (slug: string) => void;
  onClose: () => void;
  t: (key: string, fallback: string) => string;
}

export default function FacilityCard({ facility: f, icon, sites, categoryIcons, onRoute, onOpenSite, onClose, t }: Props) {
  const at: [number, number] = [f.lat, f.lon];
  const nearby = sites
    .filter((s) => s.geom)
    .map((s) => ({ s, km: kmBetween(at, s.geom!) }))
    .filter((x) => x.km <= 25)
    .sort((a, b) => a.km - b.km)
    .slice(0, 4);
  const where = [f.town, f.woreda].filter(Boolean).join(', ');

  return (
    <section className="fac-card float-panel" aria-label={f.name || f.type_name}>
      <div className="fac-head">
        <span className="fac-icon"><Glyph d={serviceGlyph(icon)} size={18} /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="fac-type">{f.type_name}</div>
          <h2 className="fac-name">
            {f.name || <span className="text-muted">{t('service.no_name', 'no name recorded')}</span>}
          </h2>
          {f.alt_name && <div className="result-alt">{f.alt_name}</div>}
          {where && <div className="fac-where">{where}</div>}
        </div>
        <button type="button" className="btn btn-ghost fac-close" onClick={onClose} aria-label={t('home.close', 'Close')}>
          <Glyph d={UI_GLYPHS.close} size={16} />
        </button>
      </div>

      <div className="fac-actions">
        <button type="button" className="btn btn-primary" onClick={onRoute}>
          <Glyph d={UI_GLYPHS.route} size={15} />
          {t('route.here', 'Route here')}
        </button>
        <a className="btn btn-secondary" href={googleDirections(at)} target="_blank" rel="noreferrer">
          <Glyph d={UI_GLYPHS.navigate} size={15} />
          {t('route.google', 'Google Maps')}
        </a>
        {f.phone && (
          <a className="btn btn-secondary" href={`tel:${f.phone.replace(/[^\d+]/g, '')}`}>
            <Glyph d={UI_GLYPHS.phone} size={15} />
            {f.phone}
          </a>
        )}
      </div>

      {nearby.length > 0 && (
        <div className="fac-nearby">
          <div className="section-label">{t('service.nearby_places', 'Places to visit nearby')}</div>
          {nearby.map(({ s, km }) => (
            <button key={s.slug} type="button" className="fac-near-row" onClick={() => onOpenSite(s.slug)}>
              <Glyph d={glyphFor(categoryIcons[s.category_slug ?? ''])} size={15} />
              <span className="fac-near-name">{s.name}</span>
              <span className="fac-near-km">{km < 10 ? km.toFixed(1) : Math.round(km)} km</span>
            </button>
          ))}
        </div>
      )}

      {f.from_osm && <p className="fac-credit">{t('service.osm', 'From OpenStreetMap')} · © OpenStreetMap contributors</p>}
    </section>
  );
}
