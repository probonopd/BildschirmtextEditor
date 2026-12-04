/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import enRaw from '../../ui/i18n/en/viewer.js';
import deRaw from '../../ui/i18n/de/viewer.js';
import { NOTE_CODES, SIZE_IDS, FLASH_IDS, CHARSET_IDS, CATEGORY_IDS } from '../../ui/format.js';
import { INTENT_CODES } from '../../ui/intent.js';
import { ATTRIBUTE_IDS } from '../../ui/inspector.js';

const en = /** @type {Record<string, string>} */ (enRaw);
const de = /** @type {Record<string, string>} */ (deRaw);
const holders = (/** @type {string} */ s) => (s.match(/\{\w+\}/g) ?? []).sort().join();

test('viewer dictionaries have the same keys and placeholders, no dashes', () => {
  assert.deepEqual(Object.keys(de).sort(), Object.keys(en).sort());
  for (const [key, text] of Object.entries(en)) {
    assert.ok(text.length > 0 && de[key].length > 0, key);
    assert.equal(holders(de[key]), holders(text), key);
    assert.ok(!/[\u2013\u2014]/.test(text + de[key]), key);
  }
});

test('every code the core can emit has a text', () => {
  const keys = [
    ...NOTE_CODES.map((c) => `viewer.note.${c}`),
    ...INTENT_CODES.map((c) => `viewer.intent.${c}`),
    ...SIZE_IDS.map((c) => `viewer.size.${c}`),
    ...FLASH_IDS.map((c) => `viewer.flash.${c}`),
    ...CHARSET_IDS.map((c) => `viewer.charset.${c}`),
    ...CATEGORY_IDS.map((c) => `viewer.category.${c === 'other' ? 'rest' : c}`),
    ...ATTRIBUTE_IDS.map((c) => `viewer.attr.${c}`),
  ];
  for (const key of keys) {
    assert.ok(key in en && key in de, key);
  }
});

test('the code lists match the core sources', () => {
  const terminal = readFileSync(new URL('../../core/terminal.js', import.meta.url), 'utf8');
  const notes = new Set([...terminal.matchAll(/notes\.push\('([\w-]+)'\)/g)].map((m) => m[1]));
  assert.deepEqual([...notes].sort(), [...NOTE_CODES].sort());
  const encoder = readFileSync(new URL('../../core/encoder.js', import.meta.url), 'utf8');
  const why = new Set([...encoder.matchAll(/(?:why: |intent\(|setColor\([^)]*, )'([\w-]+)'/g)].map((m) => m[1]));
  assert.deepEqual([...why].sort(), [...INTENT_CODES].sort());
});
