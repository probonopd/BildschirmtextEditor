/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// Browse mode logic, link map layout and page id suggestions of the editor UI.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProject, addPage, linkGraph } from '../../core/project.js';
import { createBrowser, pressKey, browseFrame } from '../../ui/browse-model.js';
import { layoutGraph } from '../../ui/editor/linkmap.js';
import { suggestPageId } from '../../ui/editor/project.js';
import { checkLink } from '../../ui/editor/links.js';
import { glyphsToText } from '../../core/text.js';

function sample() {
  const p = createProject({ name: 'T', base: '7777', publisherName: 'Testbank' });
  addPage(p, '77771a', { title: 'Eins' });
  addPage(p, '77772a', { title: 'Zwei' });
  addPage(p, '77772b', { title: 'Zwei b' });
  p.pages['7777a'].doc.meta.links = { 1: '77771', 2: '77772a', 3: '99999a' };
  return p;
}

/** @param {ReturnType<typeof createBrowser>} b @param {string} keys */
function type(b, keys) {
  for (const k of keys) {
    pressKey(b, k);
  }
  return b;
}

test('a digit that is a link key follows the link at once', () => {
  const b = type(createBrowser(sample()), '1');
  assert.equal(b.id, '77771a');
  assert.equal(b.input, '');
});

test('*# goes back, *number# jumps anywhere, # shows the next sub-page', () => {
  const b = createBrowser(sample());
  type(b, '2');
  assert.equal(b.id, '77772a');
  type(b, '#');
  assert.equal(b.id, '77772b');
  type(b, '*#');
  assert.equal(b.id, '77772a');
  type(b, '*#');
  assert.equal(b.id, '7777a');
  type(b, '*77771#');
  assert.equal(b.id, '77771a');
  type(b, '*00#');
  assert.equal(b.id, '77771a');
});

test('unknown pages and keys leave the page and say so', () => {
  const b = createBrowser(sample());
  type(b, '*12345#');
  assert.equal(b.id, '7777a');
  assert.match(b.message, /nicht vorhanden/);
  type(b, '9');
  assert.match(b.message, /nicht/);
  assert.equal(b.input, '');
  type(b, '3');
  assert.match(b.message, /nicht vorhanden/, 'link to a missing page');
  type(b, '#');
  assert.equal(b.id, '7777a', 'no next sub-page');
});

test('the frame draws publisher and page number in the system rows only', () => {
  const b = createBrowser(sample());
  type(b, '*77');
  const doc = browseFrame(b);
  const row = (/** @type {number} */ r) => glyphsToText(doc.cells[r].map((c) => c.glyph));
  assert.match(row(0), /Testbank/);
  assert.match(row(23), /\*77/);
  assert.match(row(23), /7777a/);
  assert.equal(doc.cells[0][1].attr.fg, 7);
});

test('a page that does not say how to go on gets the way back in the input row', () => {
  const b = createBrowser(sample());
  const row = (/** @type {number} */ r) => glyphsToText(browseFrame(b).cells[r].map((c) => c.glyph));
  assert.match(row(23), /\*# zurück {2}\*0# Übersicht/);
  // Once something is typed, the input row shows the input instead.
  type(b, '*7');
  assert.doesNotMatch(row(23), /zurück/);
});

test('link map puts pages by distance and unreachable pages last', () => {
  const p = sample();
  const g = layoutGraph(linkGraph(p), p.start);
  const depth = Object.fromEntries(g.nodes.map((n) => [n.id, n.depth]));
  assert.equal(depth['7777a'], 0);
  assert.equal(depth['77771a'], 1);
  assert.equal(depth['77772b'], 2, 'reached by the implicit # edge');
  assert.ok(g.width > 0 && g.height > 0);
});

test('page ids are suggested after the current page, then by choice number', () => {
  const p = sample();
  assert.equal(suggestPageId(p, '77771a'), '77771b');
  assert.equal(suggestPageId(p, '77772a'), '77773a');
  assert.equal(suggestPageId(p), '77773a');
});

test('link badges', () => {
  const p = sample();
  assert.equal(checkLink(p, '1', '77771').level, 'ok');
  assert.equal(checkLink(p, '4', '77779a').level, 'error');
  assert.equal(checkLink(p, '4', '12345a').level, 'info');
  assert.equal(checkLink(p, 'x', '77771a').level, 'error');
  assert.equal(checkLink(p, '#', '77771a').level, 'ok');
});
