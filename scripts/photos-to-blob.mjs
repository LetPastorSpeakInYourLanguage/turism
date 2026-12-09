/* One-off, for the first deploy: upload the photos that live under
   public/uploads (local development) to Vercel Blob, and point the database at
   the new URLs. Safe to re-run: only rows whose url still starts with /uploads/
   are touched.

   DATABASE_URL=<Neon URL> BLOB_READ_WRITE_TOKEN=<token> node scripts/photos-to-blob.mjs */

import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { put } from '@vercel/blob';
import postgres from 'postgres';

if (!process.env.DATABASE_URL || !process.env.BLOB_READ_WRITE_TOKEN) {
  console.error('Set DATABASE_URL and BLOB_READ_WRITE_TOKEN first.');
  process.exit(1);
}

const sql = postgres(process.env.DATABASE_URL, { prepare: false, max: 1 });
const rows = await sql`select id, url from photo where url like '/uploads/%' order by id`;
for (const row of rows) {
  const file = path.join('public', ...row.url.split('/').filter(Boolean));
  const body = await readFile(file);
  const blob = await put(`photos/${row.url.replace(/^\/uploads\//, '')}`, body, { access: 'public', contentType: 'image/jpeg' });
  await sql`update photo set url = ${blob.url} where id = ${row.id}`;
  console.log(`${row.id}  ${row.url}  ->  ${blob.url}`);
}
console.log(`${rows.length} photo(s) moved.`);
await sql.end();
