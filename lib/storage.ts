import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { del, put } from '@vercel/blob';

/* Photo files. On Vercel they go to Vercel Blob (BLOB_READ_WRITE_TOKEN is set
   when a Blob store is connected to the project). Without a token, in local
   development, they are written under public/uploads and served by Next. */

const useBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

export async function savePhoto(folder: string, file: File): Promise<string> {
  const safe = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-+|-+$/g, '') || 'photo.jpg';
  const name = `${Date.now().toString(36)}-${safe}`;
  if (useBlob()) {
    const blob = await put(`photos/${folder}/${name}`, file, { access: 'public', contentType: file.type || 'image/jpeg' });
    return blob.url;
  }
  const dir = path.join(process.cwd(), 'public', 'uploads', folder);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return `/uploads/${folder}/${name}`;
}

export async function removePhoto(url: string): Promise<void> {
  try {
    if (url.startsWith('https://')) {
      if (useBlob()) await del(url);
    } else if (url.startsWith('/uploads/')) {
      await unlink(path.join(process.cwd(), 'public', ...url.split('/').filter(Boolean)));
    }
  } catch {
    // A file that is already gone is not worth failing the delete for.
  }
}
