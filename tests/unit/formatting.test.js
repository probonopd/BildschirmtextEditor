/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// The pure parts of the formatting bar: the operation that formats a selection and the
// read-out of the cell under the cursor.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatOp, cellFormat, firstGlyphOf } from '../../ui/editor/formatting.js';
import { createDocument } from '../../core/document.js';
import { History } from '../../core/edit.js';

test('formatting a selection is one operation that undoes in one step', () => {
  const doc = createDocument();
  const history = new History(doc);
  history.apply(formatOp(doc, { r0: 1, c0: 2, r1: 2, c1: 4 }, { fg: 3, size: 'dw' }));
  for (const [r, c] of [[1, 2], [2, 4], [1, 4], [2, 2]]) {
    assert.equal(doc.cells[r][c].attr.fg, 3);
    assert.equal(doc.cells[r][c].attr.size, 'dw');
  }
  assert.equal(doc.cells[1][1].attr.fg, 7);
  assert.equal(doc.cells[3][2].attr.size, 'normal');
  assert.equal(history.undoStack.length, 1);
  history.undo();
  assert.equal(doc.cells[1][2].attr.fg, 7);
  assert.equal(doc.cells[2][4].attr.size, 'normal');
});

test('formatting changes only the attributes it names and clips to the page', () => {
  const doc = createDocument();
  doc.cells[0][0].attr.bg = 4;
  const op = formatOp(doc, { r0: -1, c0: -1, r1: 0, c1: 0 }, { lined: true });
  assert.equal(op.type, 'cells');
  assert.equal(op.changes.length, 1);
  new History(doc).apply(op);
  assert.equal(doc.cells[0][0].attr.lined, true);
  assert.equal(doc.cells[0][0].attr.bg, 4);
});

test('the read-out of a cell gives its attributes and glyph, null off the page', () => {
  const doc = createDocument();
  Object.assign(doc.cells[2][3].attr, { fg: 5, flash: 'fast1', conceal: true });
  doc.cells[2][3].glyph = { set: 'mosaic2', code: 0x35 };
  const f = cellFormat(doc, [2, 3]);
  assert.equal(f?.fg, 5);
  assert.equal(f?.flash, 'fast1');
  assert.equal(f?.conceal, true);
  assert.deepEqual(f?.glyph, { set: 'mosaic2', code: 0x35 });
  assert.equal(cellFormat(doc, null), null);
  assert.equal(cellFormat(doc, [doc.rows, 0]), null);
});

test('the character set menu picks the first glyph of a set, and none for an empty custom set', () => {
  const doc = createDocument();
  assert.deepEqual(firstGlyphOf(doc, 'supplementary'), { set: 'supplementary', code: 0x21 });
  assert.deepEqual(firstGlyphOf(doc, 'mosaic2'), { set: 'mosaic2', code: 0x20 });
  assert.equal(firstGlyphOf(doc, 'drcs'), null);
  doc.drcs['1/40'] = { width: 12, height: 10, bits: 1, glyphs: { 0x23: /** @type {any} */ ({}) } };
  assert.deepEqual(firstGlyphOf(doc, 'drcs'), { set: 'drcs', code: 0x23, drcs: '1/40' });
});

test('an isolated accent belongs to the supplementary set, any other glyph to its own', async () => {
  const { charsetOf } = await import('../../ui/editor/formatting.js');
  assert.equal(charsetOf({ set: 'primary', code: 0x20, diacritic: 0x42 }), 'supplementary');
  assert.equal(charsetOf({ set: 'mosaic2', code: 0x35 }), 'mosaic2');
  assert.equal(charsetOf({ set: 'drcs', code: 0x21, drcs: '1/40' }), 'drcs');
});

test('box is formatted like any other text attribute', () => {
  const doc = createDocument();
  new History(doc).apply(formatOp(doc, { r0: 0, c0: 0, r1: 0, c1: 1 }, { box: true }));
  assert.equal(doc.cells[0][1].attr.box, true);
  assert.equal(doc.cells[0][2].attr.box, false);
});
