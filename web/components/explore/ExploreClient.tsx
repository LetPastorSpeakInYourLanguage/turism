'use client';

/* Explore — the screen the product lives or dies on.

   Everything floats over a full-bleed plate: nothing is a fixed opaque
   panel carving up the viewport. State here is deliberately flat, because
   four things interact and any indirection makes them harder to reason
   about: the query, the category filter, what is being previewed, and what
   is open. */

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import AccountMenu from '@/components/auth/AccountMenu';
import DetailSheet, { PreviewCard } from '@/components/site/DetailSheet';
import { Blueprint, Glyph } from '@/components/ui/Blueprint';
import { api } from '@/lib/api';
import { glyphFor, toneFor, UI_GLYPHS } from '@/lib/icons';
import type {
  Basemap,
  Ground,
  SiteCard,
  SiteDetail,
  SiteFeature,
  Taxonomy,
} from '@/lib/types';

// The plate reads `window` size and pointer events; server-rendering it
// would just re-render immediately on hydration, so skip straight to the
// client. The shell, the chips and the crawlable list still server-render.
const MapCanvas = dynamic(() => import('@/components/map/MapCanvas'), {
  ssr: false,
  loading: () => <div className="plate-wrap plate-paper" />,
});

// No satellite option: it is the one ground that needs an external tile
// host, which is exactly the dependency the rest of this map doesn't have.
const GROUNDS: { key: Ground; label: string }[] = [
  { key: 'plan', label: 'PLAN' },
  { key: 'terrain', label: 'TERRAIN' },
  { key: 'night', label: 'NIGHT' },
];

const GROUND_STORAGE_KEY = 'east-shewa:ground';

interface Props {
  lang: string;
  basemap: Basemap;
  taxonomy: Taxonomy;
  strings: Record<string, string>;
  initialFeatures: SiteFeature[];
  initialResults: SiteCard[];
}

export default function ExploreClient({
  lang,
  basemap,
  taxonomy,
  strings,
  initialFeatures,
  initialResults,
}: Props) {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [category, setCategory] = useState<string | null>(null);
  const [features, setFeatures] = useState(initialFeatures);
  const [results, setResults] = useState(initialResults);
  const [previewSlug, setPreviewSlug] = useState<string | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [detail, setDetail] = useState<SiteDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [ground, setGround] = useState<Ground>('plan');

  // Remembered across visits (a fresh mount of this component -- e.g.
  // navigating to a site's full page and back -- would otherwise always
  // reset to 'plan'). Read after mount, not in the initializer, so the
  // server-rendered and first-client-rendered HTML still match.
  useEffect(() => {
    const saved = window.localStorage.getItem(GROUND_STORAGE_KEY);
    if (saved === 'plan' || saved === 'terrain' || saved === 'night') setGround(saved);
  }, []);
  useEffect(() => {
    window.localStorage.setItem(GROUND_STORAGE_KEY, ground);
  }, [ground]);

  const t = useCallback(
    (key: string, fallback: string) => strings[key] ?? fallback,
    [strings],
  );

  const categoryIcons = useMemo(
    () => Object.fromEntries(taxonomy.categories.map((c) => [c.slug, c.icon])),
    [taxonomy.categories],
  );
  const cardBySlug = useMemo(
    () => new Map(results.map((r) => [r.slug, r])),
    [results],
  );

  /* -- query / filter -> data ------------------------------------------- */
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(async () => {
      const params = { lang, q: query || undefined, category: category ?? undefined };
      const [collection, list] = await Promise.all([
        api.siteFeatures(params),
        api.searchSites(params),
      ]);
      setFeatures(collection.features);
      setResults(list.results);
    }, 280);
    return () => {
      if (debounce.current) clearTimeout(debounce.current);
    };
  }, [query, category, lang]);

  /* -- selection -> detail ---------------------------------------------- */
  useEffect(() => {
    if (!selectedSlug) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    api
      .site(selectedSlug, lang)
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSlug, lang]);

  const open = useCallback((slug: string) => {
    setSelectedSlug(slug);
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
        ground={ground}
        selectedSlug={selectedSlug}
        previewSlug={previewSlug}
        onPreview={setPreviewSlug}
        onSelect={open}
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
          <AccountMenu lang={lang} compact />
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
                {/* A register entry nobody has pinned is not a lesser
                    result — it is an invitation. */}
                {!site.has_location && (
                  <span className="tag tag-accent" style={{ flex: 'none' }}>
                    {t('home.drop_pin', 'Drop a pin')}
                  </span>
                )}
              </button>
            ))
          )}

          <a
            href={`/${lang}/contribute/place`}
            className="btn btn-ghost"
            style={{ display: 'block', textAlign: 'center', margin: 'var(--space-2)' }}
          >
            {t('home.suggest_place', "Don't see it? Suggest a new place")}
          </a>
        </Blueprint>
      )}

      {/* ── the hover moment ─────────────────────────────────────────── */}
      {preview && !selectedSlug && (
        <PreviewCard
          name={preview.name}
          altName={preview.alt_name}
          meta={[preview.category, preview.woreda].filter(Boolean).join(' · ')}
          hook={
            preview.photo_count
              ? `${preview.photo_count} ${t('site.photos', 'photos')}`
              : t('site.be_first_photo', 'No photos yet — be the first.')
          }
          thumbnail={preview.thumbnail}
          categorySlug={preview.category_slug}
          onOpen={() => open(preview.slug)}
        />
      )}

      {/* ── ground switch ────────────────────────────────────────────── */}
      <div className="explore-bottom">
        <div className="ground-switch">
          {GROUNDS.map((g) => (
            <button
              key={g.key}
              type="button"
              aria-pressed={ground === g.key}
              onClick={() => setGround(g.key)}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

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
        onContribute={(kind) => {
          if (selectedSlug) window.location.href = `/${lang}/sites/${selectedSlug}#contribute-${kind}`;
        }}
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
