'use client';

/* Explore — the screen the product lives or dies on.

   Everything floats over a full-bleed satellite map: nothing is a fixed opaque
   panel carving up the viewport. State here is deliberately flat, because
   four things interact and any indirection makes them harder to reason
   about: the query, the category filter, what is being previewed, and what
   is open. */

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import DetailSheet, { PreviewCard } from '@/components/site/DetailSheet';
import { Blueprint, Glyph } from '@/components/ui/Blueprint';
import { glyphFor, toneFor, UI_GLYPHS } from '@/lib/icons';
import type { Basemap, SearchCard, SiteDetail, SiteFeature, Taxonomy } from '@/lib/types';

// Leaflet needs `window` and the DOM; server-rendering the map
// would just re-render immediately on hydration, so skip straight to the
// client. The shell, the chips and the crawlable list still server-render.
const MapCanvas = dynamic(() => import('@/components/map/MapCanvas'), {
  ssr: false,
  loading: () => <div className="sat-wrap" />,
});

interface Props {
  lang: string;
  basemap: Basemap;
  taxonomy: Taxonomy;
  strings: Record<string, string>;
  cards: SearchCard[];
}

export default function ExploreClient({
  lang,
  basemap,
  taxonomy,
  strings,
  cards,
}: Props) {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [category, setCategory] = useState<string | null>(null);
  const [previewSlug, setPreviewSlug] = useState<string | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [detail, setDetail] = useState<SiteDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const t = useCallback(
    (key: string, fallback: string) => strings[key] ?? fallback,
    [strings],
  );

  const categoryIcons = useMemo(
    () => Object.fromEntries(taxonomy.categories.map((c) => [c.slug, c.icon])),
    [taxonomy.categories],
  );
  const cardBySlug = useMemo(() => new Map(cards.map((r) => [r.slug, r])), [cards]);

  /* -- query / filter -> what is shown ---------------------------------
     A few dozen published sites: filtering in the browser is instant and
     needs no round trip. */
  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return cards.filter(
      (c) => (!category || c.category_slug === category) && (!needle || c.search.includes(needle)),
    );
  }, [cards, query, category]);

  const features = useMemo<SiteFeature[]>(
    () =>
      results
        .filter((c) => c.geom)
        .map(({ geom, search: _search, ...props }) => ({ // eslint-disable-line @typescript-eslint/no-unused-vars
          type: 'Feature',
          id: props.slug,
          geometry: { type: 'Point', coordinates: [geom![1], geom![0]] },
          properties: props,
        })),
    [results],
  );

  /* -- selection -> detail ----------------------------------------------
     Details are fetched as soon as a site is previewed (hover, or the
     first tap), and kept, so opening it is usually instant. */
  const detailCache = useRef(new Map<string, Promise<SiteDetail>>());
  const loadDetail = useCallback(
    (slug: string) => {
      const key = `${lang}:${slug}`;
      let pending = detailCache.current.get(key);
      if (!pending) {
        pending = fetch(`/api/sites/${encodeURIComponent(slug)}?lang=${lang}`).then((r) => {
          if (!r.ok) throw new Error(`Site ${slug}: ${r.status}`);
          return r.json() as Promise<SiteDetail>;
        });
        pending.catch(() => detailCache.current.delete(key));
        detailCache.current.set(key, pending);
      }
      return pending;
    },
    [lang],
  );

  useEffect(() => {
    if (previewSlug) loadDetail(previewSlug).catch(() => undefined);
  }, [previewSlug, loadDetail]);

  useEffect(() => {
    if (!selectedSlug) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    let settled = false;
    loadDetail(selectedSlug)
      .then((data) => {
        settled = true;
        if (!cancelled) setDetail(data);
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    // Only show "loading" if the cache didn't answer within a frame.
    const timer = setTimeout(() => {
      if (!settled && !cancelled) setDetailLoading(true);
    }, 16);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [selectedSlug, loadDetail]);

  const open = useCallback((slug: string) => {
    setSelectedSlug(slug);
    setPreviewSlug(null);
    setSearching(false);
  }, []);

  /* A click on the map itself (not a marker) closes whatever is open. */
  const dismiss = useCallback(() => {
    setSelectedSlug(null);
    setPreviewSlug(null);
    setSearching(false);
  }, []);

  const preview = previewSlug ? cardBySlug.get(previewSlug) : null;

  /* -- escape closes whatever is topmost -------------------------------- */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (selectedSlug) setSelectedSlug(null);
      else if (searching) setSearching(false);
      else setPreviewSlug(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedSlug, searching]);

  return (
    <div className="explore">
      <MapCanvas
        basemap={basemap}
        features={features}
        selectedSlug={selectedSlug}
        previewSlug={previewSlug}
        onPreview={setPreviewSlug}
        onSelect={open}
        onDismiss={dismiss}
        categoryIcons={categoryIcons}
      />

      {/* ── search + filters ─────────────────────────────────────────── */}
      <div className="explore-top">
        <Blueprint className="search-pill float-panel">
          <Glyph d={UI_GLYPHS.search} size={17} />
          <input
            type="search"
            value={query}
            placeholder={t('home.search_placeholder', 'Search places, caves, lakes…')}
            onChange={(event) => {
              setQuery(event.target.value);
              setSearching(true);
            }}
            onFocus={() => setSearching(true)}
            aria-label={t('home.search_placeholder', 'Search places')}
          />
          <a className="lang-key" href={`/${lang === 'en' ? 'om' : lang === 'om' ? 'am' : 'en'}`}>
            {lang.toUpperCase()}
          </a>
        </Blueprint>

        <div className="chip-row" role="group" aria-label={t('home.filter_category', 'Category')}>
          <button
            type="button"
            className="chip"
            aria-pressed={category === null}
            onClick={() => setCategory(null)}
          >
            <Glyph d="M4 6h16M4 12h16M4 18h16" size={14} />
            <span>{t('home.all_categories', 'All')}</span>
            <span className="count">{taxonomy.categories.reduce((n, c) => n + c.site_count, 0)}</span>
          </button>

          {taxonomy.categories
            .filter((c) => c.site_count > 0)
            .map((c) => (
              <button
                key={c.slug}
                type="button"
                className="chip"
                aria-pressed={category === c.slug}
                style={{ ['--tone' as string]: toneFor(c.slug) }}
                onClick={() => setCategory(category === c.slug ? null : c.slug)}
              >
                <Glyph d={glyphFor(c.icon)} size={14} />
                <span>{c.name}</span>
                <span className="count">{c.site_count}</span>
              </button>
            ))}
        </div>
      </div>

      {/* ── results ──────────────────────────────────────────────────── */}
      {searching && !selectedSlug && (
        <Blueprint className="results-panel float-panel">
          <div className="results-head">
            <span>
              {results.length} {t('home.results', 'results')}
            </span>
            <button type="button" className="btn btn-ghost" onClick={() => setSearching(false)}>
              {t('home.close', 'Close')}
            </button>
          </div>

          {results.length === 0 ? (
            <div style={{ padding: 'var(--space-8) var(--space-4)', textAlign: 'center' }}>
              <h3>{t('home.no_results', 'Nothing matched')}</h3>
              <p className="text-muted">{t('home.try_these', 'Try one of these')}</p>
              <div style={{ display: 'flex', gap: 7, justifyContent: 'center', flexWrap: 'wrap' }}>
                {taxonomy.categories.slice(0, 4).map((c) => (
                  <button
                    key={c.slug}
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setQuery('');
                      setCategory(c.slug);
                    }}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            results.map((site) => (
              <button
                key={site.slug}
                type="button"
                className="result-row"
                onPointerEnter={() => loadDetail(site.slug).catch(() => undefined)}
                onClick={() => open(site.slug)}
              >
                <span
                  className={`result-thumb${site.thumbnail ? '' : ' is-empty'}`}
                  style={site.thumbnail ? { backgroundImage: `url("${site.thumbnail}")` } : undefined}
                />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="result-name">{site.name}</span>
                  {site.alt_name && <span className="result-alt">{site.alt_name}</span>}
                  <span className="result-meta">
                    <span className="tone-dot" style={{ ['--tone' as string]: toneFor(site.category_slug) }} />
                    {[site.category, site.woreda].filter(Boolean).join(' · ')}
                  </span>
                </span>
                {!site.geom && (
                  <span className="tag tag-outline" style={{ flex: 'none' }}>
                    {t('home.not_on_map', 'Not on the map yet')}
                  </span>
                )}
              </button>
            ))
          )}
        </Blueprint>
      )}

      {/* ── the hover moment ─────────────────────────────────────────── */}
      {preview && !selectedSlug && (
        <PreviewCard
          name={preview.name}
          altName={preview.alt_name}
          meta={[preview.category, preview.woreda].filter(Boolean).join(' · ')}
          hook={preview.photo_count ? `${preview.photo_count} ${t('site.photos', 'photos')}` : ''}
          thumbnail={preview.thumbnail}
          categorySlug={preview.category_slug}
          onOpen={() => open(preview.slug)}
        />
      )}

      {/* ── the card ─────────────────────────────────────────────────────
          Always mounted, not `{selectedSlug && <DetailSheet/>}`. On desktop
          it's a sidebar that slides in from off-screen, and it can only
          slide from somewhere it already is -- an element that only enters
          the DOM once it's open has no "off-screen" position to transition
          from. DetailSheet itself decides when to actually render on
          mobile, where popping in at the bottom sheet's snap position
          doesn't need the same treatment. */}
      <DetailSheet
        site={detail}
        loading={detailLoading}
        lang={lang}
        strings={strings}
        onClose={() => setSelectedSlug(null)}
      />

      {/* Crawlable, and the reason Explore isn't invisible to search
          engines despite the map being client-only. */}
      <noscript>
        <ul>
          {results.map((site) => (
            <li key={site.slug}>
              <a href={`/${lang}/sites/${site.slug}`}>{site.name}</a>
            </li>
          ))}
        </ul>
      </noscript>
    </div>
  );
}
