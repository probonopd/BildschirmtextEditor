/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDocument } from '../../core/document.js';
import { applyOp } from '../../core/edit.js';
import { textToGlyphs } from '../../core/text.js';
import { findHotspots, hotspotAt } from '../../ui/page-links.js';

/**
 * @param {string[]} lines text of rows 1..n (0-based rows)
 */
function page(lines) {
  const doc = createDocument();
  lines.forEach((line, row) => {
    applyOp(doc, { type: 'cells', changes: textToGlyphs(line).map((glyph, col) => ({ row, col, glyph })) });
  });
  return doc;
}

test('a page number with star and hash types itself', () => {
  const doc = page(['', 'Siehe *1977003# und *#']);
  const spots = findHotspots(doc, {});
  assert.deepEqual(hotspotAt(spots, 1, 8)?.keys, [...'*1977003#']);
  assert.deepEqual(hotspotAt(spots, 1, 20)?.keys, ['*', '#']);
  assert.equal(hotspotAt(spots, 1, 1), null);
});

test('menu entries are clickable when their number is a link', () => {
  const doc = page(['', ' Nachrichten .......... 1', ' 12 Wetter', ' Impressum ........... 9']);
  const spots = findHotspots(doc, { 1: '7777a', 12: '7777b' });
  assert.deepEqual(hotspotAt(spots, 1, 3)?.keys, ['1'], 'anywhere on the entry');
  assert.deepEqual(hotspotAt(spots, 2, 5)?.keys, ['1', '2', '#'], 'two-digit keys end with #');
  assert.equal(hotspotAt(spots, 3, 3), null, '9 has no link');
});

test('digits inside page numbers are not menu keys', () => {
  const doc = page(['', ' Leitseite *1983#']);
  const spots = findHotspots(doc, { 1: 'x' });
  assert.equal(spots.length, 1);
  assert.deepEqual(spots[0].keys, [...'*1983#']);
});

test('"weiter mit #" leads to the follow-up page', () => {
  const doc = page(['', '', ' weiter mit #']);
  assert.deepEqual(hotspotAt(findHotspots(doc, {}), 2, 4)?.keys, ['#']);
});

test('prices are not menu keys', () => {
  const doc = page([' Btx-Geschichte              0,00 DM', ' Inhalt ........ 0']);
  const spots = findHotspots(doc, { 0: 'index' });
  assert.equal(hotspotAt(spots, 0, 30), null);
  assert.deepEqual(hotspotAt(spots, 1, 3)?.keys, ['0']);
});

test('numbers after dot leaders are menu keys, decimals are not', () => {
  const doc = page([' Die Kapitel.............1', ' Preis 1.50 und 2,5']);
  const spots = findHotspots(doc, { 1: 'a', 2: 'b', 5: 'c' });
  assert.deepEqual(hotspotAt(spots, 0, 3)?.keys, ['1']);
  assert.equal(hotspotAt(spots, 1, 3), null);
});

test('"Continue with #" leads to the follow-up page like its German form', () => {
  const doc = page(['', '', ' Continue with #']);
  const spot = hotspotAt(findHotspots(doc, {}), 2, 5);
  assert.deepEqual(spot?.keys, ['#']);
});
