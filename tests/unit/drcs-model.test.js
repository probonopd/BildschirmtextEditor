/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// Custom character editing: lookup table edits through the encoder, flood fill, and the
// format conversion with its code budget.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDocument } from '../../core/document.js';
import { encode } from '../../core/encoder.js';
import { decode } from '../../core/decode.js';
import { firstDifference } from '../../core/screen.js';
import { applyOp, History } from '../../core/edit.js';
import { blankDrcsGlyph, floodFill, resampleGlyph, convertDepth, planConversion } from '../../ui/editor/drcsmodel.js';

/**
 * @param {number} width
 * @param {number} height
 * @param {number} bits
 * @param {(x: number, y: number) => number} f
 */
function glyph(width, height, bits, f) {
  const g = blankDrcsGlyph(width, height, bits);
  g.pixels = g.pixels.map((row, y) => row.map((_, x) => f(x, y)));
  return g;
}

/** @param {number} bits */
function docWith(bits) {
  const doc = createDocument();
  doc.drcs['1/40'] = { width: 12, height: 10, bits, glyphs: {} };
  return doc;
}

for (const [table, bits, size] of /** @type {const} */ ([['dclut4', 2, [12, 10]], ['dclut16', 4, [6, 5]]])) {
  test(`an edited ${table} is written and decoded back identically`, () => {
    const doc = docWith(bits);
    doc.drcs['1/40'] = { width: size[0], height: size[1], bits, glyphs: {} };
    doc.drcs['1/40'].glyphs[0x21] = glyph(size[0], size[1], bits, (x, y) => (x + y) % (1 << bits));
    applyOp(doc, { type: 'cells', changes: [{ row: 0, col: 0, glyph: { set: 'drcs', code: 0x21, drcs: '1/40' } }] });
    const entries = [...doc[table]];
    entries[1] = 29;
    entries[2] = 20;
    applyOp(doc, { type: 'dclut', table, entries });
    const back = decode(encode(doc).bytes).state;
    assert.equal(firstDifference(doc, back), null);
    assert.deepEqual(back[table], entries);
    assert.deepEqual(table === 'dclut4' ? back.dclut16 : back.dclut4, table === 'dclut4' ? doc.dclut16 : doc.dclut4);
  });
}

test('a lookup table edit is one undo step', () => {
  const doc = docWith(2);
  const h = new History(doc);
  h.apply({ type: 'dclut', table: 'dclut4', entries: [0, 1, 2, 30] });
  assert.deepEqual(doc.dclut4, [0, 1, 2, 30]);
  h.undo();
  assert.deepEqual(doc.dclut4, [0, 1, 2, 3]);
});

test('flood fill replaces the connected area only', () => {
  const g = glyph(4, 3, 2, (x) => (x === 2 ? 3 : 0));
  const filled = floodFill(g, 0, 0, 1);
  assert.deepEqual(filled.pixels, [[1, 1, 3, 0], [1, 1, 3, 0], [1, 1, 3, 0]]);
  assert.deepEqual(floodFill(g, 3, 2, 2).pixels[0], [0, 0, 3, 2]);
  assert.deepEqual(floodFill(g, 2, 1, 3).pixels, g.pixels);
  assert.deepEqual(g.pixels[0], [0, 0, 3, 0], 'the original is untouched');
});

test('resampling is nearest neighbor', () => {
  const g = glyph(12, 10, 2, (x) => (x < 6 ? 1 : 2));
  const half = resampleGlyph(g, 6, 10);
  assert.equal(half.width, 6);
  assert.deepEqual(half.pixels[0], [1, 1, 1, 2, 2, 2]);
  const big = resampleGlyph(half, 12, 12);
  assert.equal(big.pixels.length, 12);
  assert.deepEqual(big.pixels[11], [1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2]);
});

test('fewer colors map each value to the nearest color of the new table', () => {
  const doc = createDocument();
  // 16 values: 0 is black (map 0), 1 is bright red-ish, 2 is near yellow, 3 transparent.
  doc.dclut16 = [0, 1, 3, 8, ...Array.from({ length: 12 }, (_, i) => 16 + i)];
  doc.colorMap[16] = [250, 20, 20];
  const g = glyph(6, 10, 4, (x) => Math.min(x, 4));
  const g4 = convertDepth(g, doc, 2);
  assert.equal(g4.bits, 2);
  // value 0 black -> 0; 1 (red, map 1) -> 1; 2 (yellow, map 3) -> 3; 3 transparent -> no
  // transparent entry in dclut4 so 0; 4 (color map 16) is red-ish -> 1.
  assert.deepEqual(g4.pixels[0].slice(0, 5), [0, 1, 3, 0, 1]);
  assert.equal(convertDepth(g, doc, 1).pixels[0].join(), '0,1,1,0,1,1');
  assert.deepEqual(convertDepth(glyph(2, 2, 1, (x) => x), doc, 4).pixels, [[0, 1], [0, 1]], 'more colors keep the values');
});

test('conversion changes size and depth in one batch', () => {
  const doc = docWith(2);
  doc.drcs['1/40'].glyphs[0x21] = glyph(12, 10, 2, (x) => x % 4);
  const plan = planConversion(doc, '1/40', [0x21], { width: 6, height: 10, bits: 4 }, false);
  assert.ok(plan.ok);
  const h = new History(doc);
  h.apply({ type: 'batch', ops: plan.ok ? plan.ops : [] });
  const g = doc.drcs['1/40'].glyphs[0x21];
  assert.deepEqual([g.width, g.height, g.bits], [6, 10, 4]);
  assert.equal(doc.drcs['1/40'].bits, 2, 'the set format stays unless the whole set is converted');
  h.undo();
  assert.deepEqual([doc.drcs['1/40'].glyphs[0x21].width, doc.drcs['1/40'].glyphs[0x21].bits], [12, 2]);
  const all = planConversion(doc, '1/40', [0x21], { width: 6, height: 10, bits: 4 }, true);
  assert.ok(all.ok);
  h.apply({ type: 'batch', ops: all.ok ? all.ops : [] });
  assert.equal(doc.drcs['1/40'].bits, 4);
  const back = decode(encode(doc).bytes).state;
  assert.equal(firstDifference(doc, back), null);
});

test('conversion refuses when the code budget does not suffice', () => {
  const doc = docWith(2);
  const set = doc.drcs['1/40'];
  set.glyphs[0x21] = glyph(12, 10, 1, () => 1);
  set.glyphs[0x22] = glyph(12, 10, 1, () => 1);
  const to = { width: 12, height: 12, bits: 2 };
  // 12 x 2 bits = 24 bits per row and tall: two code positions, but 22 is taken.
  const refused = planConversion(doc, '1/40', [0x21], to, false);
  assert.deepEqual(refused, { ok: false, reason: 'budget', code: 0x21 });
  assert.equal(planConversion(doc, '1/40', [0x21, 0x22], to, true).ok, false, 'the whole set needs both codes each');
  // Converting the neighbor first leaves room.
  set.glyphs[0x23] = glyph(12, 10, 1, () => 1);
  delete set.glyphs[0x22];
  assert.ok(planConversion(doc, '1/40', [0x21], to, false).ok);
  // Past the last code position.
  set.glyphs[0x7e] = glyph(12, 10, 1, () => 1);
  assert.deepEqual(planConversion(doc, '1/40', [0x7e], to, false), { ok: false, reason: 'budget', code: 0x7e });
  assert.deepEqual(planConversion(doc, '1/40', [0x50], to, false), { ok: false, reason: 'none' });
  // Nothing was changed by the refusals.
  assert.equal(set.glyphs[0x21].bits, 1);
});

test('a lookup table edit changes one entry of the table of that depth, in one undo step', async () => {
  const { dclutOp } = await import('../../ui/editor/drcsmodel.js');
  const doc = createDocument();
  const before = [...doc.dclut16];
  const op = dclutOp(doc, 4, 3, 20);
  assert.equal(op?.type, 'dclut');
  const history = new History(doc);
  history.apply(/** @type {any} */ (op));
  assert.equal(doc.dclut16[3], 20);
  assert.deepEqual(doc.dclut4, createDocument().dclut4);
  history.undo();
  assert.deepEqual(doc.dclut16, before);
  assert.equal(dclutOp(doc, 1, 1, 2), null);
});
