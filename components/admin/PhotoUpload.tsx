'use client';

/* Adds photos to a site. Each photo is shrunk in the browser to at most
   2000 px on its long side before upload: phone photos of 5–10 MB become
   a few hundred KB, which is what visitors on mobile data will download. */

import { useState } from 'react';

import { uploadPhotos } from '@/app/manage/actions';

const MAX_SIDE = 2000;

async function shrink(file: File): Promise<{ file: File; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  if (scale === 1 && file.type === 'image/jpeg' && file.size < 900_000) return { file, width, height };
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, width, height);
  const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.85));
  const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
  return { file: new File([blob], name, { type: 'image/jpeg' }), width, height };
}

export default function PhotoUpload({ siteId }: { siteId: number }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  return (
    <form
      className="pl-inline"
      onSubmit={async (event) => {
        event.preventDefault();
        const input = event.currentTarget.elements.namedItem('photos') as HTMLInputElement;
        const credit = (event.currentTarget.elements.namedItem('credit') as HTMLInputElement).value;
        const files = Array.from(input.files ?? []);
        if (!files.length) return setError('Choose one or more photos first.');
        setBusy(true);
        setError('');
        try {
          const form = new FormData();
          form.set('site_id', String(siteId));
          form.set('credit', credit);
          for (const original of files) {
            const { file, width, height } = await shrink(original);
            form.append('photos', file);
            form.set(`w:${file.name}`, String(width));
            form.set(`h:${file.name}`, String(height));
          }
          await uploadPhotos(form);
        } catch (e) {
          // A redirect from the action surfaces here as a special error; let Next handle it.
          if (e && typeof e === 'object' && 'digest' in e && String((e as { digest: string }).digest).startsWith('NEXT_REDIRECT')) throw e;
          setError('The upload failed. Try fewer photos at once.');
          setBusy(false);
        }
      }}
    >
      <div className="pl-field">
        <label htmlFor="photos">Add photos</label>
        <input id="photos" className="input" name="photos" type="file" accept="image/*" multiple />
      </div>
      <div className="pl-field">
        <label htmlFor="credit">Credit for these photos</label>
        <input id="credit" className="input" name="credit" placeholder="e.g. ASTU field survey" />
      </div>
      <button type="submit" className="btn btn-secondary" disabled={busy}>
        {busy ? 'Uploading…' : 'Upload'}
      </button>
      {error && <p className="pl-error" style={{ width: '100%' }}>{error}</p>}
    </form>
  );
}
