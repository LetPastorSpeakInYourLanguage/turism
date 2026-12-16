'use client';

/* Every filter in one place. The chip row under the search bar only has room
   for the commonest few; this panel lists all of them: one kind of place at a
   time, and any number of service groups shown next to the places.

   Under the search bar on a wide screen, a sheet from the bottom on a phone.
   Choices apply at once; the footer button only closes it. */

import { useEffect, useRef } from 'react';

import { Glyph } from '@/components/ui/Blueprint';
import { glyphFor, serviceGlyph, toneFor, UI_GLYPHS } from '@/lib/icons';
import { SERVICE_GROUPS } from '@/lib/services';
import type { Taxonomy } from '@/lib/types';

interface Props {
  categories: Taxonomy['categories'];
  categoryCounts: Map<string, number>;
  groupCounts: Map<string, number>;
  category: string | null;
  groups: Set<string>;
  totalPlaces: number;
  shownPlaces: number;
  onCategory: (slug: string | null) => void;
  onToggleGroup: (key: string) => void;
  onClear: () => void;
  onClose: () => void;
  t: (key: string, fallback: string) => string;
}

export default function FilterPanel(props: Props) {
  const { categories, categoryCounts, groupCounts, category, groups, t } = props;
  const ref = useRef<HTMLDivElement>(null);
  const active = (category ? 1 : 0) + groups.size;

  // A click outside closes it, except on the button that opened it (it toggles).
  useEffect(() => {
    const onDown = (event: PointerEvent) => {
      const target = event.target as Element;
      if (ref.current?.contains(target) || target.closest?.('[data-filter-toggle]')) return;
      props.onClose();
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [props.onClose]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-pressed="true"], button')?.focus({ preventScroll: true });
  }, []);

  const places = categories.filter((c) => categoryCounts.get(c.slug));
  const services = SERVICE_GROUPS.filter((g) => groupCounts.get(g.key));

  return (
    <>
      <div className="filter-backdrop" aria-hidden="true" />
      <div ref={ref} className="filter-panel float-panel" role="dialog" aria-modal="false" aria-labelledby="filter-title">
        <div className="filter-head">
          <h2 id="filter-title">{t('filters.title', 'Filters')}</h2>
          <button type="button" className="btn btn-ghost" onClick={props.onClose} aria-label={t('home.close', 'Close')}>
            <Glyph d={UI_GLYPHS.close} size={16} />
          </button>
        </div>

        <div className="filter-scroll">
          <section aria-labelledby="filter-places">
            <h3 id="filter-places">{t('filters.places', 'Kind of place')}</h3>
            <div className="filter-grid" role="group" aria-labelledby="filter-places">
              <button type="button" className="filter-option" aria-pressed={category === null} onClick={() => props.onCategory(null)}>
                <span className="filter-name">{t('filters.all_places', 'All places')}</span>
                <span className="count">{props.totalPlaces}</span>
              </button>
              {places.map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  className="filter-option"
                  aria-pressed={category === c.slug}
                  style={{ ['--tone' as string]: toneFor(c.slug) }}
                  onClick={() => props.onCategory(category === c.slug ? null : c.slug)}
                >
                  <Glyph d={glyphFor(c.icon)} size={16} />
                  <span className="filter-name">{c.name}</span>
                  <span className="count">{categoryCounts.get(c.slug)}</span>
                </button>
              ))}
            </div>
          </section>

          {services.length > 0 && (
            <section aria-labelledby="filter-services">
              <h3 id="filter-services">{t('filters.services', 'Services on the map')}</h3>
              <p className="filter-help">{t('filters.services_help', 'Show hotels, fuel, banks and more next to the places. Pick as many as you like.')}</p>
              <div className="filter-grid" role="group" aria-labelledby="filter-services">
                {services.map((g) => (
                  <button
                    key={g.key}
                    type="button"
                    className="filter-option filter-service"
                    aria-pressed={groups.has(g.key)}
                    onClick={() => props.onToggleGroup(g.key)}
                  >
                    <Glyph d={serviceGlyph(g.icon)} size={16} />
                    <span className="filter-name">{t(`service.${g.key}`, g.label)}</span>
                    <span className="count">{groupCounts.get(g.key)}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="filter-foot">
          <button type="button" className="btn btn-secondary" disabled={!active} onClick={props.onClear}>
            {t('filters.clear', 'Clear filters')}
          </button>
          <button type="button" className="btn btn-primary" onClick={props.onClose}>
            {t('filters.show', 'Show {n} places').replace('{n}', String(props.shownPlaces))}
          </button>
        </div>
      </div>
    </>
  );
}
