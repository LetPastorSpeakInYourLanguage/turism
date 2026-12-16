'use client';

/* Explore: everything floats over a full-bleed satellite map.

   State is deliberately flat: the zone, the query, the category, which
   service groups are on, what is previewed, what is open (a site or a
   service), and the route. Escape always closes the topmost of these. */

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import FacilityCard from '@/components/explore/FacilityCard';
import FilterPanel from '@/components/explore/FilterPanel';
import RoutePanel, { fetchRoute, type Origin, type RouteState } from '@/components/explore/RoutePanel';
import ZonePicker from '@/components/explore/ZonePicker';
import DetailSheet, { PreviewCard } from '@/components/site/DetailSheet';
import { Blueprint, Glyph } from '@/components/ui/Blueprint';
import { glyphFor, serviceGlyph, toneFor, UI_GLYPHS } from '@/lib/icons';
import { groupOf, MARKER_MIN_ZOOM, ROUTE_ORIGINS, SERVICE_GROUPS } from '@/lib/services';
import type { Basemap, FacilityPin, FacilityType, SearchCard, SiteDetail, SiteFeature, Taxonomy } from '@/lib/types';

// Leaflet needs `window`; the shell, the chips and the crawlable list still server-render.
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
  facilities: FacilityPin[];
  facilityTypes: FacilityType[];
}

const EAST_SHEWA = 'ET0407';

export default function ExploreClient({ lang, basemap, taxonomy, strings, cards, facilities, facilityTypes }: Props) {
  const [zone, setZone] = useState<string | null>(null);
  const [zoneMenu, setZoneMenu] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [category, setCategory] = useState<string | null>(null);
  const [groups, setGroups] = useState<Set<string>>(new Set());
  const [previewSlug, setPreviewSlug] = useState<string | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [selectedFacility, setSelectedFacility] = useState<number | null>(null);
  const [detail, setDetail] = useState<SiteDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [route, setRoute] = useState<RouteState | null>(null);
  const t = useCallback((key: string, fallback: string) => strings[key] ?? fallback, [strings]);

  const categoryIcons = useMemo(() => Object.fromEntries(taxonomy.categories.map((c) => [c.slug, c.icon])), [taxonomy.categories]);
  const typeIcons = useMemo(() => Object.fromEntries(facilityTypes.map((ft) => [ft.slug, ft.icon])), [facilityTypes]);
  const cardBySlug = useMemo(() => new Map(cards.map((r) => [r.slug, r])), [cards]);
  const facilityById = useMemo(() => new Map(facilities.map((f) => [f.id, f])), [facilities]);
  const zoneInfo = basemap.zones.find((z) => z.pcode === zone) ?? null;

  /* -- the URL keeps the zone and the open site, so a view can be shared ---- */
  const wantsRoute = useRef(false);
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    const z = qs.get('zone');
    if (z && basemap.zones.some((x) => x.pcode === z)) setZone(z);
    const site = qs.get('site');
    if (site && cardBySlug.has(site)) {
      setSelectedSlug(site);
      wantsRoute.current = qs.get('route') === '1';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const qs = new URLSearchParams();
    if (zone) qs.set('zone', zone);
    if (selectedSlug) qs.set('site', selectedSlug);
    const next = `${window.location.pathname}${qs.size ? `?${qs}` : ''}`;
    if (next !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, '', next);
  }, [zone, selectedSlug]);

  /* -- what is in the chosen zone ------------------------------------------- */
  const inZone = useMemo(() => cards.filter((c) => !zone || c.zone === zone), [cards, zone]);
  const servicesInZone = useMemo(() => facilities.filter((f) => !zone || f.zone === zone), [facilities, zone]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of inZone) if (c.category_slug) counts.set(c.category_slug, (counts.get(c.category_slug) ?? 0) + 1);
    return counts;
  }, [inZone]);
  const groupCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const f of servicesInZone) counts.set(groupOf(f.type), (counts.get(groupOf(f.type)) ?? 0) + 1);
    return counts;
  }, [servicesInZone]);

  // A category with nothing in the new zone would leave an empty map.
  useEffect(() => {
    if (category && !categoryCounts.get(category)) setCategory(null);
  }, [category, categoryCounts]);

  const needle = query.trim().toLowerCase();
  const results = useMemo(
    () => inZone.filter((c) => (!category || c.category_slug === category) && (!needle || c.search.includes(needle))),
    [inZone, query, category], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const serviceResults = useMemo(() => {
    if (needle.length < 2) return [];
    return servicesInZone
      .filter((f) => `${f.name} ${f.alt_name ?? ''} ${f.type_name} ${f.town}`.toLowerCase().includes(needle))
      .slice(0, 30);
  }, [servicesInZone, needle]);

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

  // Services are secondary: none are drawn until a group is switched on, or a
  // site is open (then only the services near it), plus the one that is open.
  const nearbyIds = useMemo(
    () => new Set(selectedSlug && detail ? detail.nearby_facilities.map((f) => f.id) : []),
    [selectedSlug, detail],
  );
  const visibleServices = useMemo(() => {
    const list = groups.size
      ? servicesInZone.filter((f) => groups.has(groupOf(f.type)))
      : facilities.filter((f) => nearbyIds.has(f.id));
    const open = selectedFacility != null ? facilityById.get(selectedFacility) : null;
    if (open && !list.includes(open)) list.push(open);
    return list;
  }, [servicesInZone, facilities, groups, nearbyIds, selectedFacility, facilityById]);
  // Switched-on groups show from the zone view; nearby ones show at any zoom.
  const serviceMinZoom = groups.size ? MARKER_MIN_ZOOM : 0;

  /* -- site detail: fetched on preview, kept, so opening is usually instant -- */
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
    setSelectedFacility(null);
    setPreviewSlug(null);
    setSearching(false);
  }, []);

  const openFacility = useCallback((id: number) => {
    setSelectedFacility(id);
    setSelectedSlug(null);
    setPreviewSlug(null);
    setSearching(false);
  }, []);

  const chooseZone = useCallback((pcode: string | null) => {
    setZone(pcode);
    setSelectedSlug(null);
    setSelectedFacility(null);
    setPreviewSlug(null);
  }, []);

  /* -- the route ---------------------------------------------------------- */
  const routeRequest = useRef(0);
  const solveRoute = useCallback(
    (dest: RouteState['dest'], origin: Origin) => {
      const request = ++routeRequest.current;
      const base: RouteState = { dest, origin, status: 'loading', from: null, coords: null, km: null, minutes: null, error: null };
      const fail = (error: string) => {
        if (request === routeRequest.current) setRoute({ ...base, status: 'error', error });
      };
      const run = async (from: [number, number]) => {
        if (request !== routeRequest.current) return;
        setRoute({ ...base, from, status: 'loading' });
        try {
          const r = await fetchRoute(from, dest.at);
          if (request === routeRequest.current) setRoute({ ...base, from, status: 'ready', coords: r.coords, km: r.km, minutes: r.minutes });
        } catch {
          fail(t('route.failed', 'No road route was found between these points.'));
        }
      };
      if (origin.kind === 'me') {
        setRoute({ ...base, status: 'locating' });
        if (!navigator.geolocation) return fail(t('route.no_location', "Your location isn't available. Choose a town, or pick a point on the map."));
        navigator.geolocation.getCurrentPosition(
          (p) => run([p.coords.latitude, p.coords.longitude]),
          () => fail(t('route.no_location', "Your location isn't available. Choose a town, or pick a point on the map.")),
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
        );
      } else if (origin.kind === 'town') {
        const town = ROUTE_ORIGINS.find((o) => o.key === origin.key);
        if (town) run(town.at);
      } else {
        run(origin.at);
      }
    },
    [t],
  );

  const routeTo = useCallback(
    (name: string, at: [number, number]) => {
      setSelectedSlug(null);
      setSelectedFacility(null);
      setPreviewSlug(null);
      solveRoute({ name, at }, route?.origin ?? { kind: 'me' });
    },
    [solveRoute, route?.origin],
  );

  const closeRoute = useCallback(() => {
    routeRequest.current++;
    setRoute(null);
  }, []);

  // ?site=…&route=1 from a site's full page: route as soon as the site is known.
  useEffect(() => {
    if (!wantsRoute.current || !detail?.geom) return;
    wantsRoute.current = false;
    routeTo(detail.name, detail.geom);
  }, [detail, routeTo]);

  /* A click on the map itself (not a marker) closes whatever is open. */
  const dismiss = useCallback(() => {
    setSelectedSlug(null);
    setSelectedFacility(null);
    setPreviewSlug(null);
    setSearching(false);
    setZoneMenu(false);
    setFiltersOpen(false);
  }, []);

  const preview = previewSlug ? cardBySlug.get(previewSlug) : null;
  const facility = selectedFacility != null ? facilityById.get(selectedFacility) : null;

  /* -- Escape closes whatever is on top ----------------------------------- */
  const topmost = useRef<() => boolean>(() => false);
  topmost.current = () => {
    if (filtersOpen) return setFiltersOpen(false), true;
    if (zoneMenu) return setZoneMenu(false), true;
    if (searching) return setSearching(false), true;
    if (selectedFacility != null) return setSelectedFacility(null), true;
    if (selectedSlug) return setSelectedSlug(null), true;
    if (route?.status === 'picking') return solveRoute(route.dest, route.origin), true;
    if (route) return closeRoute(), true;
    if (previewSlug) return setPreviewSlug(null), true;
    return false;
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (topmost.current()) {
        event.preventDefault();
        (document.activeElement as HTMLElement | null)?.blur?.();
      }
    };
    // Capture phase: Leaflet and the search input see the key after us.
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const totalHere = inZone.length;

  /* -- filters ----------------------------------------------------------------- */
  const toggleGroup = (key: string) =>
    setGroups((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const clearFilters = () => {
    setCategory(null);
    setGroups(new Set());
  };
  const closeFilters = useCallback(() => setFiltersOpen(false), []);
  // The search results open right under the chip row and line up with the
  // search bar, wherever the header has put them (it differs by screen width).
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    const top = root?.querySelector('.explore-top');
    if (!root || !top) return;
    const place = () => {
      const pill = root.querySelector('.search-pill')?.getBoundingClientRect();
      const row = root.querySelector('.chip-row')?.getBoundingClientRect();
      if (!pill || !row) return;
      root.style.setProperty('--results-top', `${Math.round(row.bottom + 6)}px`);
      root.style.setProperty('--results-left', `${Math.round(pill.left)}px`);
      root.style.setProperty('--results-width', `${Math.round(pill.width)}px`);
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(top);
    top.addEventListener('transitionend', place);
    return () => {
      observer.disconnect();
      top.removeEventListener('transitionend', place);
    };
  }, []);

  // One line of whole chips: whatever does not fit before the More button is
  // hidden (and so out of the tab order); More opens all of them.
  const chipRow = useRef<HTMLDivElement>(null);
  const [hiddenActive, setHiddenActive] = useState(0);
  useEffect(() => {
    const row = chipRow.current;
    if (!row) return;
    const fit = () => {
      const items = Array.from(row.querySelectorAll<HTMLElement>('[data-quick]'));
      const more = row.querySelector<HTMLElement>('[data-more]');
      for (const item of items) item.hidden = false;
      const room = row.clientWidth - (more?.offsetWidth ?? 0) - 8;
      let cut = false;
      let active = 0;
      for (const item of items) {
        cut ||= item.offsetLeft + item.offsetWidth > room;
        item.hidden = cut;
        if (cut && item.getAttribute('aria-pressed') === 'true') active++;
      }
      // A divider never ends the line.
      const shown = items.filter((item) => !item.hidden);
      if (shown.at(-1)?.classList.contains('chip-gap')) shown.at(-1)!.hidden = true;
      setHiddenActive(active);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(row);
    return () => observer.disconnect();
  }, [zone, category, groups, lang]);
  const quickCategories = taxonomy.categories.filter((c) => categoryCounts.get(c.slug));
  const quickGroups = SERVICE_GROUPS.filter((g) => groupCounts.get(g.key));
  const groupChip = (g: (typeof SERVICE_GROUPS)[number]) => (
    <button key={g.key} type="button" className="chip chip-service" data-quick="" aria-pressed={groups.has(g.key)} onClick={() => toggleGroup(g.key)}>
      <Glyph d={serviceGlyph(g.icon)} size={14} />
      <span>{t(`service.${g.key}`, g.label)}</span>
      <span className="count">{groupCounts.get(g.key)}</span>
    </button>
  );

  return (
    <div ref={rootRef} className={`explore${selectedSlug ? ' has-sheet' : ''}`}>
      <MapCanvas
        lang={lang}
        basemap={basemap}
        features={features}
        facilities={visibleServices}
        serviceMinZoom={serviceMinZoom}
        zone={zone}
        onZone={chooseZone}
        selectedSlug={selectedSlug}
        previewSlug={previewSlug}
        selectedFacility={selectedFacility}
        onPreview={setPreviewSlug}
        onSelect={open}
        onSelectFacility={openFacility}
        onDismiss={dismiss}
        categoryIcons={categoryIcons}
        typeIcons={typeIcons}
        route={route?.coords && route.from ? { coords: route.coords, from: route.from } : null}
        picking={route?.status === 'picking'}
        onPick={(at) => route && solveRoute(route.dest, { kind: 'point', at })}
        strings={strings}
      />

      {/* ── zone, search and filters ─────────────────────────────────── */}
      <div className="explore-top">
        <div className="explore-head">
        <header className="explore-brand float-panel">
          <span className="explore-brand-title">{t('brand.title', 'Oromia Tourism Geoportal')}</span>
          <span className="explore-brand-org">{t('brand.university', 'Adama Science and Technology University')}</span>
        </header>

        <Blueprint className="search-pill float-panel">
          <ZonePicker zones={basemap.zones} zone={zone} open={zoneMenu} onOpen={setZoneMenu} onChoose={chooseZone} t={t} />
          <Glyph d={UI_GLYPHS.search} size={17} />
          <input
            type="search"
            value={query}
            placeholder={t('home.search_placeholder', 'Search places, lakes, caves…')}
            onChange={(event) => {
              setQuery(event.target.value);
              setSearching(true);
            }}
            onFocus={() => setSearching(true)}
            aria-label={t('home.search_placeholder', 'Search places')}
          />
          <a className="lang-key" href={`/${lang === 'en' ? 'om' : lang === 'om' ? 'am' : 'en'}${zone ? `?zone=${zone}` : ''}`}>
            {lang.toUpperCase()}
          </a>
        </Blueprint>
        </div>

        <div ref={chipRow} className="chip-row" role="group" aria-label={t('home.filter_category', 'Category')}>
          <button type="button" className="chip" data-quick="" aria-pressed={category === null && groups.size === 0} onClick={clearFilters}>
            <span>{t('home.all_categories', 'All')}</span>
            <span className="count">{totalHere}</span>
          </button>
          {quickCategories.map((c) => (
            <button
              key={c.slug}
              type="button"
              className="chip"
              data-quick=""
              aria-pressed={category === c.slug}
              style={{ ['--tone' as string]: toneFor(c.slug) }}
              onClick={() => setCategory(category === c.slug ? null : c.slug)}
            >
              <Glyph d={glyphFor(c.icon)} size={14} />
              <span>{c.name}</span>
              <span className="count">{categoryCounts.get(c.slug)}</span>
            </button>
          ))}
          <span className="chip-gap" data-quick="" aria-hidden="true" />
          {quickGroups.map(groupChip)}
          <button
            type="button"
            className="chip chip-more"
            data-more=""
            data-filter-toggle=""
            aria-expanded={filtersOpen}
            aria-haspopup="dialog"
            aria-label={t('filters.more', 'More filters')}
            title={t('filters.more', 'More filters')}
            onClick={() => {
              setZoneMenu(false);
              setSearching(false);
              setFiltersOpen((v) => !v);
            }}
          >
            <Glyph d={UI_GLYPHS.more} size={16} />
            {hiddenActive > 0 && <span className="chip-badge">{hiddenActive}</span>}
          </button>
        </div>

        {filtersOpen && (
          <FilterPanel
            categories={taxonomy.categories}
            categoryCounts={categoryCounts}
            groupCounts={groupCounts}
            category={category}
            groups={groups}
            totalPlaces={totalHere}
            shownPlaces={results.length}
            onCategory={setCategory}
            onToggleGroup={toggleGroup}
            onClear={clearFilters}
            onClose={closeFilters}
            t={t}
          />
        )}

        {zoneInfo && zoneInfo.site_count === 0 && !searching && (
          <div className="zone-empty float-panel">
            <p>
              <strong>{t('zone.empty_title', 'No places recorded in {zone} yet').replace('{zone}', zoneInfo.name)}</strong>
              <br />
              {t('zone.empty_body', 'Field data so far covers East Shewa. Services from OpenStreetMap are shown where they exist.')}
            </p>
            <button type="button" className="btn btn-secondary" onClick={() => chooseZone(EAST_SHEWA)}>
              {t('zone.go_east_shewa', 'Go to East Shewa')}
            </button>
          </div>
        )}
      </div>

      {/* ── results ──────────────────────────────────────────────────── */}
      {searching && !selectedSlug && (
        <Blueprint className="results-panel float-panel">
          <div className="results-head">
            <span>
              {results.length + serviceResults.length} {t('home.results', 'results')}
              {zoneInfo ? `, ${zoneInfo.name}` : ''}
            </span>
            <button type="button" className="btn btn-ghost" onClick={() => setSearching(false)}>
              {t('home.close', 'Close')}
            </button>
          </div>

          {results.length === 0 && serviceResults.length === 0 ? (
            <div style={{ padding: 'var(--space-8) var(--space-4)', textAlign: 'center' }}>
              <h3>{t('home.no_results', 'Nothing matched')}</h3>
              {zone && (
                <button type="button" className="btn btn-secondary" onClick={() => chooseZone(null)}>
                  {t('zone.all', 'All Oromia')}
                </button>
              )}
            </div>
          ) : (
            <>
              {results.map((site) => (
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
                      {[site.category, site.woreda].filter(Boolean).join(', ')}
                    </span>
                  </span>
                  {!site.geom && (
                    <span className="tag tag-outline" style={{ flex: 'none' }}>
                      {t('home.not_on_map', 'Not on the map yet')}
                    </span>
                  )}
                </button>
              ))}
              {serviceResults.length > 0 && <div className="results-head">{t('zone.services', 'services')}</div>}
              {serviceResults.map((f) => (
                <button key={f.id} type="button" className="result-row" onClick={() => openFacility(f.id)}>
                  <span className="result-thumb result-icon"><Glyph d={serviceGlyph(typeIcons[f.type])} size={20} /></span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span className="result-name">{f.name || f.type_name}</span>
                    <span className="result-meta">{[f.type_name, f.town, f.woreda].filter(Boolean).join(', ')}</span>
                  </span>
                </button>
              ))}
            </>
          )}
        </Blueprint>
      )}

      {/* ── the hover moment ─────────────────────────────────────────── */}
      {preview && !selectedSlug && selectedFacility == null && !route && (
        <PreviewCard
          name={preview.name}
          altName={preview.alt_name}
          meta={[preview.category, preview.woreda].filter(Boolean).join(', ')}
          hook={preview.photo_count ? `${preview.photo_count} ${t('site.photos', 'photos')}` : ''}
          thumbnail={preview.thumbnail}
          categorySlug={preview.category_slug}
          onOpen={() => open(preview.slug)}
        />
      )}

      {facility && (
        <FacilityCard
          facility={facility}
          icon={typeIcons[facility.type]}
          sites={cards}
          categoryIcons={categoryIcons}
          onRoute={() => routeTo(facility.name || facility.type_name, [facility.lat, facility.lon])}
          onOpenSite={open}
          onClose={() => setSelectedFacility(null)}
          t={t}
        />
      )}

      {route && !selectedSlug && selectedFacility == null && (
        <RoutePanel
          route={route}
          onOrigin={(origin) => {
            if (origin === 'pick') {
              routeRequest.current++;
              setRoute({ ...route, status: 'picking' });
            } else solveRoute(route.dest, origin);
          }}
          onClose={closeRoute}
          t={t}
        />
      )}

      {/* Always mounted so the desktop sidebar can slide in from off-screen. */}
      <DetailSheet
        site={detail}
        loading={detailLoading}
        lang={lang}
        strings={strings}
        onClose={() => setSelectedSlug(null)}
        onRoute={(name, at) => routeTo(name, at)}
        onOpenFacility={openFacility}
      />

      {/* Crawlable: the map is client-only. */}
      <noscript>
        <ul>
          {cards.map((site) => (
            <li key={site.slug}>
              <a href={`/${lang}/sites/${site.slug}`}>{site.name}</a>
            </li>
          ))}
        </ul>
      </noscript>
    </div>
  );
}
