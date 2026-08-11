'use client';

/* Drag-and-drop or file-picker upload, up to 8 photos, one caption each.
   Lands as `pending` on the server (api/views.py SitePhotoUpload) -- the
   contributor sees their own pending photo nowhere but /me/contributions
   until a moderator approves it, so the success state says that plainly. */

import { useState } from 'react';

import { Glyph } from '@/components/ui/Blueprint';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { UI_GLYPHS } from '@/lib/icons';

interface PickedPhoto {
  file: File;
  preview: string;
  caption: string;
}

const MAX_PHOTOS = 8;

export default function PhotoUploadForm({
  lang,
  site,
}: {
  lang: string;
  site: { slug: string; name: string };
}) {
  const { requireAuth } = useAuth();
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function addFiles(files: FileList | null) {
    if (!files) return;
    const room = MAX_PHOTOS - photos.length;
    const next = Array.from(files)
      .slice(0, room)
      .map((file) => ({ file, preview: URL.createObjectURL(file), caption: '' }));
    setPhotos((current) => [...current, ...next]);
  }

  function removeAt(index: number) {
    setPhotos((current) => current.filter((_, i) => i !== index));
  }

  function setCaption(index: number, caption: string) {
    setPhotos((current) => current.map((p, i) => (i === index ? { ...p, caption } : p)));
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!photos.length || busy) return;
    requireAuth(async () => {
      setBusy(true);
      setError(null);
      try {
        const result = await api.uploadPhotos(
          site.slug,
          photos.map((p) => p.file),
          photos.map((p) => p.caption),
        );
        setDone(result.detail);
        setPhotos([]);
      } catch (err) {
        setError(
          err instanceof ApiError && err.status === 400
            ? 'No photos were attached.'
            : 'That did not go through. Try again in a moment.',
        );
      } finally {
        setBusy(false);
      }
    });
  }

  if (done) {
    return (
      <div className="invite">
        {done}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <a className="btn btn-primary" href={`/${lang}/sites/${site.slug}`}>
            Back to {site.name}
          </a>
          <a className="btn btn-secondary" href={`/${lang}/me/contributions`}>
            See status
          </a>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit}>
      <label
        className="blueprint"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          padding: 'var(--space-6)',
          cursor: photos.length >= MAX_PHOTOS ? 'default' : 'pointer',
          textAlign: 'center',
          opacity: photos.length >= MAX_PHOTOS ? 0.5 : 1,
        }}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          addFiles(event.dataTransfer.files);
        }}
      >
        <i className="corner tl" />
        <i className="corner tr" />
        <i className="corner bl" />
        <i className="corner br" />
        <Glyph d={UI_GLYPHS.upload} size={22} />
        <span>Drag photos here, or click to choose</span>
        <span className="text-muted" style={{ fontSize: 12 }}>
          Up to {MAX_PHOTOS} at a time. They&apos;ll appear once a moderator approves them.
        </span>
        <input
          type="file"
          accept="image/*"
          multiple
          hidden
          disabled={photos.length >= MAX_PHOTOS}
          onChange={(event) => {
            addFiles(event.target.files);
            event.target.value = '';
          }}
        />
      </label>

      {photos.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
            gap: 'var(--space-3)',
            marginTop: 'var(--space-4)',
          }}
        >
          {photos.map((photo, index) => (
            <div key={photo.preview}>
              <div style={{ position: 'relative' }}>
                <img
                  src={photo.preview}
                  alt=""
                  style={{ width: '100%', height: 110, objectFit: 'cover', border: '1px solid var(--color-divider)' }}
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  style={{ position: 'absolute', top: 4, right: 4, background: 'var(--color-bg)' }}
                  onClick={() => removeAt(index)}
                  aria-label="Remove"
                >
                  <Glyph d={UI_GLYPHS.close} size={14} />
                </button>
              </div>
              <input
                className="input"
                style={{ marginTop: 6, fontSize: 12 }}
                placeholder="Caption (optional)"
                value={photo.caption}
                onChange={(event) => setCaption(index, event.target.value)}
              />
            </div>
          ))}
        </div>
      )}

      {error && (
        <p className="text-muted" role="alert">
          {error}
        </p>
      )}

      <button
        type="submit"
        className="btn btn-primary"
        style={{ marginTop: 'var(--space-4)' }}
        disabled={!photos.length || busy}
      >
        {busy ? 'Uploading…' : `Submit ${photos.length || ''} photo${photos.length === 1 ? '' : 's'}`.trim()}
      </button>
    </form>
  );
}
