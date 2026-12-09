/* The admin sign-in: the only lock on the data. Run with `npm test`. */
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { createSessionValue, isAdminPassword, isValidSession } from '../lib/session.ts';

beforeEach(() => {
  process.env.SESSION_SECRET = 'test-secret-that-is-at-least-32-characters-long';
  process.env.ADMIN_PASSWORD = 'correct horse battery';
});

test('a fresh session is valid', async () => {
  assert.equal(await isValidSession(await createSessionValue()), true);
});

test('a tampered, expired or missing session is refused', async () => {
  const value = await createSessionValue();
  const [expires, signature] = value.split('.');
  assert.equal(await isValidSession(`${Number(expires) + 1}.${signature}`), false);
  assert.equal(await isValidSession(`${expires}.${signature.slice(0, -2)}xx`), false);
  assert.equal(await isValidSession(`${Date.now() - 1000}.${signature}`), false);
  assert.equal(await isValidSession(undefined), false);
  assert.equal(await isValidSession('garbage'), false);
});

test('a session signed with another secret is refused', async () => {
  const value = await createSessionValue();
  process.env.SESSION_SECRET = 'a-different-secret-that-is-also-32-characters';
  assert.equal(await isValidSession(value), false);
});

test('only the admin password signs in', async () => {
  assert.equal(await isAdminPassword('correct horse battery'), true);
  assert.equal(await isAdminPassword('correct horse batter'), false);
  assert.equal(await isAdminPassword(''), false);
});

test('a short or missing ADMIN_PASSWORD never signs anyone in', async () => {
  process.env.ADMIN_PASSWORD = 'short';
  assert.equal(await isAdminPassword('short'), false);
  delete process.env.ADMIN_PASSWORD;
  assert.equal(await isAdminPassword(''), false);
});
