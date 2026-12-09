/* Functional checks against a running app (proposal §3.11: map layers load,
   queries return the right records, archived records stay private, the admin is locked).
   Start the app first, then:  BASE_URL=http://localhost:3000 npm test */
import assert from 'node:assert/strict';
import { test } from 'node:test';

const base = process.env.BASE_URL;
const skip = base ? false : 'set BASE_URL to run against a running app';
const get = (path: string) => fetch(`${base}${path}`, { redirect: 'manual' });

test('the map page renders in all three languages', { skip }, async () => {
  for (const lang of ['en', 'om', 'am']) {
    const res = await get(`/${lang}`);
    assert.equal(res.status, 200, lang);
    assert.match(await res.text(), /leaflet|explore/);
  }
});

test('the bare address redirects to a language', { skip }, async () => {
  const res = await get('/');
  assert.equal(res.status, 307);
  assert.match(res.headers.get('location') ?? '', /\/(en|om|am)$/);
});

test('a published site has its detail, with nearby services in km', { skip }, async () => {
  const res = await get('/api/sites/lake-kilole?lang=en');
  assert.equal(res.status, 200);
  const site = await res.json();
  assert.equal(site.slug, 'lake-kilole');
  assert.ok(Array.isArray(site.photos));
  for (const f of site.nearby_facilities) assert.ok(f.distance_km <= 10);
});

test('an archived site is not public', { skip }, async () => {
  assert.equal((await get('/api/sites/hara-qooqaa?lang=en')).status, 404);
});

test('the admin and the GIS export need the admin session', { skip }, async () => {
  for (const path of ['/manage/sites', '/manage/export/sites']) {
    const res = await get(path);
    assert.equal(res.status, 307, path);
    assert.match(res.headers.get('location') ?? '', /\/manage\/login$/);
  }
  const forged = await fetch(`${base}/manage/sites`, { redirect: 'manual', headers: { cookie: 'admin_session=9999999999999.forged' } });
  assert.equal(forged.status, 307);
});
