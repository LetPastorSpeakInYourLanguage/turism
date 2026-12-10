'use client';

/* A site's photos: the hero grid and the full set, each opening a full-screen
   viewer. Photos are shown as taken, with no colour wash over them. The viewer
   sits on a near-black backdrop so the photo is the brightest thing on screen;
   arrows and the keyboard move through the set, Escape or a click outside the
   photo closes it. */

import { useCallback, useEffect, useState } from 'react';

import { Glyph } from '@/components/ui/Blueprint';
import { UI_GLYPHS } from '@/lib/icons';
import type { Photo } from '@/lib/types';

export default function Gallery({ photos, name, label }: { photos: Photo[]; name: string; label: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const count = photos.length;
  const step = useCallback((by: number) => setOpen((i) => (i == null ? i : (i + by + count) % count)), [count]);

  useEffect(() => {
    if (open == null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(null);
      else if (event.key === 'ArrowRight') step(1);
      else if (event.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, step]);

  if (!count) return null;
  const shot = open == null ? null : photos[open];

  return (
    <>
      <div className={`hero-grid${count === 1 ? ' is-single' : ''}`}>
        {photos.slice(0, 3).map((image, index) => (
          <button
            key={image.id}
            type="button"
            className="hero-plate"
            style={{ backgroundImage: `url("${image.url}")` }}
            aria-label={`${image.caption ?? name}: open photo ${index + 1} of ${count}`}
            onClick={() => setOpen(index)}
          />
        ))}
      </div>

      {count > 3 && (
        <section style={{ marginTop: 'var(--space-6)' }} id="photos">
          <div className="section-label">{label}, {count}</div>
          <div className="photo-grid">
            {photos.map((image, index) => (
              <figure key={image.id}>
                <button
                  type="button"
                  className="hero-plate"
                  style={{ backgroundImage: `url("${image.url}")`, height: 140 }}
                  aria-label={`${image.caption ?? name}: open photo ${index + 1} of ${count}`}
                  onClick={() => setOpen(index)}
                />
                {(image.caption || image.credit) && (
                  <figcaption>
                    {image.caption}
                    {image.caption && image.credit ? '. ' : ''}
                    {image.credit && <span className="text-muted">{image.credit}</span>}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        </section>
      )}

      {shot && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={shot.caption ?? name} onClick={() => setOpen(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={shot.url} alt={shot.caption ?? name} onClick={(event) => event.stopPropagation()} />
          <div className="lightbox-bar" onClick={(event) => event.stopPropagation()}>
            <span>
              {shot.caption ?? name}
              {shot.credit && <span className="lightbox-credit">{shot.credit}</span>}
            </span>
            {count > 1 && <span className="lightbox-count">{open! + 1} / {count}</span>}
          </div>
          <button type="button" className="lightbox-btn lightbox-close" aria-label="Close" onClick={() => setOpen(null)}>
            <Glyph d={UI_GLYPHS.close} size={20} />
          </button>
          {count > 1 && (
            <>
              <button type="button" className="lightbox-btn lightbox-prev" aria-label="Previous photo"
                onClick={(event) => { event.stopPropagation(); step(-1); }}>
                <Glyph d={UI_GLYPHS.chevronLeft} size={22} />
              </button>
              <button type="button" className="lightbox-btn lightbox-next" aria-label="Next photo"
                onClick={(event) => { event.stopPropagation(); step(1); }}>
                <Glyph d={UI_GLYPHS.chevronRight} size={22} />
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
