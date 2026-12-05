/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDocument, documentFromState } from '../../core/document.js';
import { decodeWithSnapshots } from '../../core/decode.js';
import { applyOp } from '../../core/edit.js';
import { textToGlyphs } from '../../core/text.js';
import { findHotspots, hotspotAt, rowText } from '../../ui/page-links.js';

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

/**
 * A page as a decoder shows it after the bytes.
 * @param {number[]} bytes
 */
function decoded(bytes) {
  return documentFromState(decodeWithSnapshots(Uint8Array.from(bytes)).state);
}

const ascii = (/** @type {string} */ t) => [...t].map((ch) => ch.charCodeAt(0));
const PARALLEL = [0x1b, 0x22, 0x41];
const apa = (/** @type {number} */ r, /** @type {number} */ c) => [0x1f, 0x40 + r, 0x40 + c];

test('a page number in double width is found and covers both halves of every character', () => {
  const doc = decoded([...PARALLEL, ...apa(3, 1), 0x8e, ...ascii('*12#')]);
  const spots = findHotspots(doc, {});
  assert.equal(spots.length, 1);
  assert.deepEqual(spots[0].keys, [...'*12#']);
  assert.equal(spots[0].row, 2);
  assert.equal(spots[0].from, 0);
  assert.equal(spots[0].to, 7);
  assert.equal(hotspotAt(spots, 2, 7)?.keys.join(''), '*12#');
});

test('"weiter mit #" in double size is found', () => {
  const doc = decoded([...PARALLEL, ...apa(3, 1), 0x8f, ...ascii('weiter mit #')]);
  const spots = findHotspots(doc, {});
  assert.equal(spots.length, 1);
  assert.deepEqual(spots[0].keys, ['#']);
});

test('what lies hidden under an enlarged character does not show through', () => {
  // "a1b" written small, then a double-width "X" at the 1: the 1 is gone from the screen
  const doc = decoded([...PARALLEL, ...apa(1, 1), ...ascii('a1b'), ...apa(1, 2), 0x8e, ...ascii('X')]);
  assert.equal(rowText(doc, 0).slice(0, 3), 'aX ');
  assert.equal(findHotspots(doc, { 1: 'x' }).length, 0);
});

test('a letter with a diacritic is not its base letter', () => {
  // "*12", an acute on the 3, then "#": not the page number 123
  const doc = decoded([...PARALLEL, ...apa(1, 1), ...ascii('*12'), 0x19, 0x42, 0x33, ...ascii('#')]);
  assert.equal(findHotspots(doc, {}).filter((s) => s.keys.length > 2).length, 0);
  // and a 1 with a mark is no menu key 1
  const menu = decoded([...PARALLEL, ...apa(1, 1), 0x19, 0x42, 0x31, ...ascii(' Wetter')]);
  assert.equal(findHotspots(menu, { 1: 'x' }).length, 0);
});

test('a page number at the end of a contents row types itself with star and hash', () => {
  const doc = page(['', ' Einf\u00fchrung..........198311', ' 1. \u00dcberblick........19831']);
  const spots = findHotspots(doc, {});
  assert.deepEqual(hotspotAt(spots, 1, 3)?.keys, [...'*198311#']);
  assert.deepEqual(hotspotAt(spots, 2, 20)?.keys, [...'*19831#']);
});

test('a lone digit after dot leaders is no page number, prices and decimals are not either', () => {
  const doc = page([' Kapitel ........ 1', ' Preis 3,50', ' Wert 1.50']);
  const spots = findHotspots(doc, {});
  assert.equal(spots.length, 0);
});
