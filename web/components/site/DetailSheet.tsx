'use client';

/* The floating card the map opens.

   Two layouts, one component: on a phone it is a bottom sheet dragged
   between three snap heights; on a desktop it is a left sidebar that
   slides in on `translateX` and closes on a button, no drag. Which one is
   live is decided once, in JS (`useIsDesktop`) -- a media query alone
   can't also turn off the pointer-drag handlers, and running both at once
   would mean a mouse drag on desktop fighting a transform meant for
   fingers on glass.

   The section this file exists to get right is the empty one: a site that
   is nothing but a name must still render as something a visitor would
   want to read. Every absent field becomes an invitation, never a blank
   row or a dash. */

import { useCallback, useEffect, useRef, useState } from 'react';

import { Blueprint, Glyph } from '@/components/ui/Blueprint';
import { glyphFor, toneFor, UI_GLYPHS } from '@/lib/icons';
import { useIsDesktop } from '@/lib/useIsDesktop';
import type { SiteDetail } from '@/lib/types';

const SNAP_POINTS = [128, 430, 742] as const;
const DISMISS_BELOW = 96;

interface Props {
  site: SiteDetail | null;
  loading: boolean;
  lang: string;
  strings: Record<string, string>;
  onClose: () => void;
  onContribute: (kind: 'photo' | 'edit' | 'pin') => void;
}

export default function DetailSheet({
  site,
  loading,
  lang,
  strings,
  onClose,
  onContribute,
}: Props) {
  const isDesktop = useIsDesktop();
  const [snap, setSnap] = useState(1);
  const [frame, setFrame] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [liveHeight, setLiveHeight] = useState<number | null>(null);
  const drag = useRef<{ y: number; from: number } | null>(null);

  const t = (key: string, fallback: string) => strings[key] ?? fallback;

  useEffect(() => {
    setFrame(0);
    setExpanded(false);
    setSnap(1);
  }, [site?.slug]);

  /* -- sheet drag ------------------------------------------------------- */
  const onPointerDown = useCallback(
    (event: React.PointerEvent) => {
      event.preventDefault();
      drag.current = { y: event.clientY, from: SNAP_POINTS[snap] };
      try {
        event.currentTarget.setPointerCapture?.(event.pointerId);
      } catch {
        // Losing capture only means a move that slides off the handle
        // might not redirect back -- not fatal to the drag.
      }
    },
    [snap],
  );

  const onPointerMove = useCallback((event: React.PointerEvent) => {
    if (!drag.current) return;
    const next = drag.current.from + (drag.current.y - event.clientY);
    setLiveHeight(Math.max(70, Math.min(SNAP_POINTS[2], next)));
  }, []);

  const onPointerUp = useCallback(() => {
    if (!drag.current) return;
    drag.current = null;
    const height = liveHeight;
    setLiveHeight(null);
    if (height == null) return;
    if (height < DISMISS_BELOW) {
      onClose();
      return;
    }
    // Land on whichever snap point the release was nearest.
    const nearest = SNAP_POINTS.reduce(
      (best, value, index) =>
        Math.abs(value - height) < Math.abs(SNAP_POINTS[best] - height) ? index : best,
      0,
    );
    setSnap(nearest);
  }, [liveHeight, onClose]);

  const hasContent = Boolean(site || loading);

  // Mobile mounts only while there's something to show -- a bottom sheet
  // popping into its snap position reads fine, the original design did the
  // same. Desktop needs the opposite: to slide in from off-screen it has to
  // already be in the DOM before it opens, so `ExploreClient` mounts it
  // unconditionally and this component controls visibility with the
  // transform below instead of by existing or not.
  if (!isDesktop && !hasContent) return null;

  const height = liveHeight ?? SNAP_POINTS[snap];
  const translate = SNAP_POINTS[2] - height;

  // Whatever the admin chose to show, however many that is.
  const shots = site ? (site.shown.length ? site.shown : site.images) : [];
  const current = shots[frame % Math.max(shots.length, 1)];

  const style = isDesktop
    ? { transform: `translateX(${hasContent ? '0' : '-100%'})` }
    : {
        transform: `translateY(${translate}px)`,
        transition: drag.current ? undefined : 'transform .26s cubic-bezier(.2,.75,.3,1)',
      };

  return (
    <section
      className={`sheet${isDesktop ? ' sheet-desktop' : ''}`}
      style={style}
      aria-label={site?.name ?? 'Loading place'}
      aria-hidden={isDesktop && !hasContent}
    >
      {isDesktop ? (
        <div className="sheet-desktop-head">
          <button type="button" className="btn btn-ghost" onClick={onClose} aria-label="Close">
            <Glyph d={UI_GLYPHS.close} size={16} />
          </button>
        </div>
      ) : (
        <div
          className="sheet-grab"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          role="separator"
          aria-label="Drag to resize"
        >
          <span />
        </div>
      )}

      {hasContent && (loading || !site ? (
        <div style={{ padding: '0 14px' }}>
          <div className="skeleton" style={{ height: 238 }} />
          <div className="skeleton" style={{ height: 28, marginTop: 14, width: '60%' }} />
          <div className="skeleton" style={{ height: 16, marginTop: 10 }} />
        </div>
      ) : (
        <>
          {/* -- carousel -------------------------------------------------- */}
          <div
            className="carousel"
            {...(!isDesktop
              ? {
                  onPointerDown: (event: React.PointerEvent) => {
                    // The nav arrows/dots sit on top of the photo and need
                    // their own clicks -- only the photo itself drags the
                    // sheet, matching the grab handle below.
                    if ((event.target as HTMLElement).closest('button')) return;
                    onPointerDown(event);
                  },
                  onPointerMove,
                  onPointerUp,
                  onPointerCancel: onPointerUp,
                }
              : {})}
            style={!isDesktop ? { touchAction: 'none', cursor: 'grab' } : undefined}
          >
            <div
              className={`carousel-frame${current ? '' : ' is-empty'}`}
              style={current ? { backgroundImage: `url("${current.url}")` } : undefined}
              role="img"
              aria-label={current?.caption ?? site.name}
            />
            <div className="carousel-scrim" />

            {shots.length > 1 && (
              <>
                <button
                  type="button"
                  className="carousel-nav prev"
                  aria-label="Previous photo"
                  onClick={() => setFrame((f) => (f - 1 + shots.length) % shots.length)}
                >
                  <Glyph d={UI_GLYPHS.chevronLeft} size={16} />
                </button>
                <button
                  type="button"
                  className="carousel-nav next"
                  aria-label="Next photo"
                  onClick={() => setFrame((f) => (f + 1) % shots.length)}
                >
                  <Glyph d={UI_GLYPHS.chevronRight} size={16} />
                </button>
                <div className="carousel-counter">
                  {(frame % shots.length) + 1} / {site.stats.photos}
                </div>
              </>
            )}

            {current?.source === 'visitor' && current.credit && (
              <div className="credit-chip">{current.credit}</div>
            )}

            <div className="carousel-caption">
              {shots.length > 1 && (
                <div className="carousel-dots">
                  {shots.map((shot, index) => (
                    <i key={shot.id} className={index === frame % shots.length ? 'on' : ''} />
                  ))}
                </div>
              )}
              <div className="carousel-title">{site.name}</div>
              {site.names.om && site.names.om !== site.name && (
                <div style={{ fontSize: 13, opacity: 0.85 }}>{site.names.om}</div>
              )}
            </div>
          </div>

          {/* -- body ------------------------------------------------------ */}
          <div className="sheet-scroll">
            <div
              style={{
                display: 'flex',
                gap: 7,
                alignItems: 'center',
                flexWrap: 'wrap',
                padding: 'var(--space-3) 0',
                borderBottom: '1px solid var(--color-divider)',
              }}
            >
              {site.category && (
                <span
                  className="tag"
                  style={{
                    background: toneFor(site.category.slug),
                    color: 'var(--color-bg)',
                  }}
                >
                  {site.category.name}
                </span>
              )}
              {site.woreda && <span className="text-muted" style={{ fontSize: 12 }}>{site.woreda.name}</span>}
              {site.verification_status === 'field_verified' && (
                <span className="tag tag-outline">
                  <Glyph d={UI_GLYPHS.check} size={11} />
                  &nbsp;{t('site.field_verified', 'Field-verified')}
                </span>
              )}
              <span className="completeness" style={{ ['--pct' as string]: site.completeness * 3.6 }}>
                <i />
                {site.completeness}% {t('site.complete', 'complete')}
              </span>
            </div>

            {/* Description, or the invitation that stands in for it. */}
            {site.description ? (
              <div style={{ padding: 'var(--space-3) 0' }}>
                <p
                  style={
                    expanded
                      ? undefined
                      : {
                          display: '-webkit-box',
                          WebkitLineClamp: 3,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }
                  }
                >
                  {site.description}
                </p>
                <button type="button" className="btn btn-ghost" onClick={() => setExpanded((v) => !v)}>
                  {expanded ? t('site.read_less', 'Read less') : t('site.read_more', 'Read more')}
                </button>
              </div>
            ) : (
              <div className="invite">
                {t('site.describe_prompt', "No one has described this place yet. Know it? Tell us.")}
                <div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ marginTop: 10 }}
                    onClick={() => onContribute('edit')}
                  >
                    {t('site.write_first', 'Write the first description')}
                  </button>
                </div>
              </div>
            )}

            {/* No coordinates is a first-class state, not an error. */}
            {!site.geom && (
              <div className="invite">
                {t('site.no_location', 'Nobody has pinned this place yet.')}
                <div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ marginTop: 10 }}
                    onClick={() => onContribute('pin')}
                  >
                    {t('site.drop_pin', 'Help us find it — drop a pin')}
                  </button>
                </div>
              </div>
            )}

            {/* The facts grid renders whatever it is handed: fixed columns
                and open-ended attributes are indistinguishable here, which
                is what makes the field set extensible. */}
            {site.facts.length > 0 && (
              <div style={{ padding: '4px 0 var(--space-4)' }}>
                <div className="section-label">{t('site.key_facts', 'Key facts')}</div>
                <div className="facts">
                  {site.facts.map((fact) => (
                    <div
                      key={`${fact.key}-${fact.value}`}
                      className={`fact${fact.value.length > 30 ? ' is-wide' : ''}`}
                    >
                      <div className="fact-key">
                        <Glyph d={glyphFor(fact.icon)} size={12} />
                        <span>{fact.key}</span>
                      </div>
                      <div className="fact-value">{fact.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {site.nearby_facilities.length > 0 && (
              <div style={{ padding: '2px 0 var(--space-4)' }}>
                <div className="section-label">{t('site.nearby', 'Nearby')}</div>
                <div className="strip">
                  {site.nearby_facilities.map((facility) => (
                    <div key={facility.slug} className="strip-card">
                      <Glyph d={glyphFor(facility.icon)} size={16} />
                      <div style={{ marginTop: 7, fontSize: 12.5, lineHeight: 1.25 }}>
                        {facility.name}
                      </div>
                      <div className="strip-dist">{facility.distance_km} km</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {site.images.length === 0 && (
              <div className="invite">
                {t('site.be_first_photo', 'No photos yet — be the first.')}
                <div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ marginTop: 10 }}
                    onClick={() => onContribute('photo')}
                  >
                    {t('site.add_photo', 'Add a photo')}
                  </button>
                </div>
              </div>
            )}

            <div className="action-grid">
              <a className="btn btn-primary" href={`/${lang}/sites/${site.slug}`}>
                <Glyph d={UI_GLYPHS.external} size={15} />
                {t('site.open_page', 'Open full page')}
              </a>
              {site.geom && (
                <a
                  className="btn btn-secondary"
                  target="_blank"
                  rel="noreferrer"
                  href={`https://www.openstreetmap.org/directions?to=${site.geom[0]},${site.geom[1]}`}
                >
                  <Glyph d={UI_GLYPHS.pin} size={15} />
                  {t('site.directions', 'Directions')}
                </a>
              )}
              <button type="button" className="btn btn-secondary" onClick={() => onContribute('photo')}>
                <Glyph d={UI_GLYPHS.camera} size={15} />
                {t('site.add_photo', 'Add a photo')}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => onContribute('edit')}>
                <Glyph d={UI_GLYPHS.edit} size={15} />
                {t('site.suggest_edit', 'Suggest an edit')}
              </button>
            </div>
          </div>
        </>
      ))}
    </section>
  );
}

/** The hover peek. Small on purpose: it exists to make someone click. */
export function PreviewCard({
  name,
  altName,
  meta,
  hook,
  thumbnail,
  categorySlug,
  onOpen,
}: {
  name: string;
  altName: string | null;
  meta: string;
  hook: string;
  thumbnail: string | null;
  categorySlug: string | null;
  onOpen: () => void;
}) {
  return (
    <Blueprint as="button" className="preview-card float-panel" onClick={onOpen} type="button">
      <span
        className={`preview-img${thumbnail ? '' : ' is-empty'}`}
        style={thumbnail ? { backgroundImage: `url("${thumbnail}")` } : undefined}
      />
      <span className="preview-body">
        <span className="preview-name">{name}</span>
        {altName && (
          <span className="result-alt" style={{ marginTop: 1 }}>
            {altName}
          </span>
        )}
        <span className="result-meta">
          <span className="tone-dot" style={{ ['--tone' as string]: toneFor(categorySlug) }} />
          {meta}
        </span>
        {hook && <span className="preview-hook">{hook}</span>}
      </span>
    </Blueprint>
  );
}
