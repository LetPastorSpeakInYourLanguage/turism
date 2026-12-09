import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pick } from '../lib/labels.ts';

test('pick prefers the reader’s language and falls back through en, om, am', () => {
  const row = { name_om: 'Hara Kiilolee', name_en: 'Lake Kilole', name_am: '' };
  assert.equal(pick(row, 'name', 'om'), 'Hara Kiilolee');
  assert.equal(pick(row, 'name', 'am'), 'Lake Kilole');
  assert.equal(pick({ name_om: 'Only Oromo', name_en: ' ' }, 'name', 'en'), 'Only Oromo');
  assert.equal(pick({}, 'name', 'en'), '');
});
