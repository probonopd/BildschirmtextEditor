/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// Which stored page a page id stands for, and what the keys of a click mean on a page.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { indexFromTree, resolvePageId, pageIdOfPath, rootOfPath, interpretKeys } from '../../ui/corpus-nav.js';
import { decodeWithSnapshots } from '../../core/decode.js';
import { documentFromState } from '../../core/document.js';
import { findHotspots, hotspotAt } from '../../ui/page-links.js';
import { assembleServerPage } from '../../core/io/serverpage.js';

/** A fake listing in the shape of the GitHub tree API. */
const index = indexFromTree([
  { path: 'README.md', type: 'blob' },
  { path: 'data', type: 'tree' },
  { path: 'data/1049', type: 'tree' },
  { path: 'data/1049/a.meta', type: 'blob' },
  { path: 'data/1049/0531a.meta', type: 'blob' },
  { path: 'data/104', type: 'tree' },
  { path: 'data/104/b.meta', type: 'blob' },
  { path: 'data/hist', type: 'tree' },
  { path: 'data/hist/10', type: 'tree' },
  { path: 'data/hist/10/57575', type: 'tree' },
  { path: 'data/hist/10/57575/a.meta', type: 'blob' },
  { path: 'data/hist/12/25800', type: 'tree' },
  { path: 'data/hist/12/25800/a.meta', type: 'blob' },
  { path: 'data/hist/12/25800/b.meta', type: 'blob' },
]);

test('the longest directory prefix wins and the rest is the file name', () => {
  assert.equal(resolvePageId(index, '10490531a'), '1049/0531a');
  assert.equal(resolvePageId(index, '1049a'), '1049/a');
  assert.equal(resolvePageId(index, '104b'), '104/b');
});

test('an id without a sub-page letter means page a', () => {
  assert.equal(resolvePageId(index, '1049'), '1049/a');
  assert.equal(resolvePageId(index, '10490531'), '1049/0531a');
});

test('pages of the historic roots are found after the main root', () => {
  assert.equal(resolvePageId(index, '57575a'), 'hist/10/57575/a');
});

test('a page that does not exist is null: no directory, no .meta, or not an id', () => {
  assert.equal(resolvePageId(index, '99999a'), null);
  assert.equal(resolvePageId(index, '1049zzz'), null, 'directory but no such file');
  assert.equal(resolvePageId(index, '1049/0531a'), null);
  assert.equal(resolvePageId(index, ''), null);
});

test('hist/12 is not a server root, but "#" works on its pages through the context root', () => {
  assert.equal(resolvePageId(index, '25800b'), null);
  assert.equal(resolvePageId(index, '25800b', 'hist/12/'), 'hist/12/25800/b');
  assert.equal(rootOfPath('hist/12/25800/a'), 'hist/12/');
  assert.equal(rootOfPath('1049/a'), '');
});

test('the page id of a path is what a user types', () => {
  assert.equal(pageIdOfPath('1049/0531a'), '10490531a');
  assert.equal(pageIdOfPath('hist/12/25800/a'), '25800a');
});

test('keys of a click: page numbers, back, menu entries, next page', () => {
  const links = { 1: '104905', 12: '1049a', '#': '10490531' };
  assert.deepEqual(interpretKeys([...'*1977003#'], links, '1049a'), { type: 'goto', target: '1977003a' });
  assert.deepEqual(interpretKeys([...'*1977003b#'], links, '1049a'), { type: 'goto', target: '1977003b' });
  assert.deepEqual(interpretKeys(['*', '#'], links, '1049a'), { type: 'back' });
  assert.deepEqual(interpretKeys(['1'], links, '1049a'), { type: 'goto', target: '104905a' });
  assert.deepEqual(interpretKeys(['1', '2', '#'], links, '1049a'), { type: 'goto', target: '1049a' });
  assert.deepEqual(interpretKeys(['#'], links, '1049a'), { type: 'goto', target: '10490531a' });
  assert.deepEqual(interpretKeys(['#'], {}, '1049a'), { type: 'goto', target: '1049b' }, 'no # link: next sub-page');
  assert.deepEqual(interpretKeys(['#'], {}, '1049z'), { type: 'none', reason: 'noNext' });
  assert.deepEqual(interpretKeys(['7'], links, '1049a'), { type: 'none', reason: 'unknownKey' });
});

test('page numbers and "weiter mit #" are clickable on a decoded page without any links', () => {
  // "Siehe *123# ... weiter mit #" as the decoder draws it, from a real stream
  const cept = Uint8Array.from([0x0c, ...Buffer.from('Siehe *123#\r\nweiter mit #')]);
  const stream = assembleServerPage({ meta: {}, cept });
  const doc = documentFromState(decodeWithSnapshots(stream).state);
  const spots = findHotspots(doc, {});
  const star = spots.find((s) => s.keys.join('') === '*123#');
  assert.ok(star, 'the page number is a hotspot');
  assert.deepEqual(hotspotAt(spots, star.row, star.from)?.keys, [...'*123#']);
  assert.ok(spots.some((s) => s.keys.join('') === '#'), 'weiter mit # is a hotspot');
});

test('menu entries become clickable when the page links are known', () => {
  const cept = Uint8Array.from([0x0c, ...Buffer.from('Nachrichten ..... 1\r\nWetter ......... 2')]);
  const doc = documentFromState(decodeWithSnapshots(assembleServerPage({ meta: {}, cept })).state);
  assert.equal(findHotspots(doc, {}).length, 0);
  const spots = findHotspots(doc, { 1: '1049', 2: '1050' });
  assert.deepEqual(spots.map((s) => s.keys.join('')).sort(), ['1', '2']);
});
