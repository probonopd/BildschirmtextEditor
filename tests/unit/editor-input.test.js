/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// Pure helpers of the editor UI: Unicode to glyph mapping, mosaic pixel drawing, cell
// operation builders, custom character model and lint. Every typed character must also
// survive the encoder (encode verifies its own output).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { glyphForChar, charForGlyph } from '../../ui/editor/charmap.js';
import { linePixels, pixelChanges, cellSextants } from '../../ui/editor/sextant-grid.js';
import { rectOf, fillChanges, clearChanges, brushChanges, copyRegion, pasteChanges, attributesFrom, advanceFor } from '../../ui/editor/ops.js';
import { drcsStep, blankDrcsGlyph, codeBudget, nextFreeCode, transformGlyph } from '../../ui/editor/drcsmodel.js';
import { lint } from '../../ui/editor/lint.js';
import { createDocument } from '../../core/document.js';
import { applyOp, History } from '../../core/edit.js';
import { encode } from '../../core/encoder.js';
import { decode } from '../../core/decode.js';
import { firstDifference } from '../../core/screen.js';

test('ASCII maps to the primary set, with the national exceptions', () => {
  assert.deepEqual(glyphForChar('A'), { set: 'primary', code: 0x41 });
  assert.deepEqual(glyphForChar(' '), { set: 'primary', code: 0x20 });
  assert.deepEqual(glyphForChar('$'), { set: 'supplementary', code: 0x24 });
  assert.deepEqual(glyphForChar('¤'), { set: 'primary', code: 0x24 });
  assert.deepEqual(glyphForChar('~'), { set: 'primary', code: 0x20, diacritic: 0x44 });
});

test('umlauts are letter plus diaeresis, sharp s has its own G2 code', () => {
  assert.deepEqual(glyphForChar('ä'), { set: 'primary', code: 0x61, diacritic: 0x48 });
  assert.deepEqual(glyphForChar('Ö'), { set: 'primary', code: 0x4f, diacritic: 0x48 });
  assert.deepEqual(glyphForChar('ü'), { set: 'primary', code: 0x75, diacritic: 0x48 });
  assert.deepEqual(glyphForChar('ß'), { set: 'supplementary', code: 0x7b });
});

test('other accents use the matching G2 diacritic', () => {
  assert.deepEqual(glyphForChar('é'), { set: 'primary', code: 0x65, diacritic: 0x42 });
  assert.deepEqual(glyphForChar('à'), { set: 'primary', code: 0x61, diacritic: 0x41 });
  assert.deepEqual(glyphForChar('î'), { set: 'primary', code: 0x69, diacritic: 0x43 });
  assert.deepEqual(glyphForChar('ñ'), { set: 'primary', code: 0x6e, diacritic: 0x44 });
  assert.deepEqual(glyphForChar('ç'), { set: 'primary', code: 0x63, diacritic: 0x4b });
  assert.deepEqual(glyphForChar('é'), { set: 'primary', code: 0x65, diacritic: 0x42 });
});

test('characters without a Btx form are refused', () => {
  for (const ch of ['€', '中', '\u{1f600}', '\u0000', '']) {
    assert.equal(glyphForChar(ch), null, JSON.stringify(ch));
  }
});

test('glyph to text is the inverse for everything that can be typed', () => {
  for (const ch of ['A', 'z', '9', '#', 'ä', 'Ü', 'ß', 'é', 'ñ', '§', '½', 'æ', '$', '¤']) {
    const g = glyphForChar(ch);
    assert.ok(g, ch);
    assert.equal(charForGlyph(g), ch);
  }
  assert.equal(charForGlyph({ set: 'mosaic2', code: 0x21 }), ' ');
});

test('every typable character survives the encoder', () => {
  const doc = createDocument();
  const text = 'Hallöchen ÄÖÜ äöü ß $ ~ éèêñç § ½ æ ¤ #';
  [...text].forEach((ch, i) => {
    const glyph = glyphForChar(ch);
    assert.ok(glyph, ch);
    doc.cells[3][i].glyph = glyph;
  });
  const { bytes } = encode(doc);
  assert.equal(firstDifference(doc, decode(bytes).state), null);
});

test('a line between two pixels has no gaps', () => {
  const pts = linePixels(0, 0, 9, 3);
  assert.deepEqual(pts[0], [0, 0]);
  assert.deepEqual(pts[pts.length - 1], [9, 3]);
  for (let i = 1; i < pts.length; i++) {
    assert.ok(Math.abs(pts[i][0] - pts[i - 1][0]) <= 1 && Math.abs(pts[i][1] - pts[i - 1][1]) <= 1);
  }
  assert.deepEqual(linePixels(2, 2, 2, 2), [[2, 2]]);
  assert.equal(linePixels(5, 1, 0, 1).length, 6);
});

test('setting mosaic pixels builds the G1 code and keeps the background', () => {
  const doc = createDocument();
  doc.cells[0][0].attr.bg = 4;
  const changes = pixelChanges(doc, [[0, 0], [1, 0]], true, 2);
  assert.equal(changes.length, 1);
  assert.deepEqual(changes[0].glyph, { set: 'mosaic2', code: 0x23 });
  assert.deepEqual(changes[0].attr, { fg: 2 });
  applyOp(doc, { type: 'cells', changes });
  assert.equal(doc.cells[0][0].attr.bg, 4);
  assert.deepEqual(cellSextants(doc.cells[0][0]), [true, true, false, false, false, false]);
});

test('clearing the last pixel turns the cell back into a space; all six is the solid block', () => {
  const doc = createDocument();
  const all = /** @type {[number, number][]} */ ([[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]]);
  applyOp(doc, { type: 'cells', changes: pixelChanges(doc, all, true, 7) });
  assert.deepEqual(doc.cells[0][0].glyph, { set: 'mosaic2', code: 0x5f });
  applyOp(doc, { type: 'cells', changes: pixelChanges(doc, all, false, 7) });
  assert.deepEqual(doc.cells[0][0].glyph, { set: 'primary', code: 0x20 });
});

test('clearing pixels leaves text alone, setting them replaces it', () => {
  const doc = createDocument();
  doc.cells[1][1].glyph = { set: 'primary', code: 0x41 };
  assert.equal(pixelChanges(doc, [[2, 3]], false, 7).length, 0);
  assert.equal(pixelChanges(doc, [[2, 3]], true, 7)[0].glyph?.set, 'mosaic2');
});

test('a mosaic stroke is one undo step and the page encodes', () => {
  const doc = createDocument();
  const history = new History(doc);
  const before = JSON.stringify(doc);
  const pts = linePixels(3, 3, 40, 20);
  history.apply({ type: 'cells', changes: pixelChanges(doc, pts, true, 3) });
  assert.notEqual(JSON.stringify(doc), before);
  assert.equal(firstDifference(doc, decode(encode(doc).bytes).state), null);
  history.undo();
  assert.equal(JSON.stringify(doc), before);
});

test('fill, clear, brush, copy and paste build cell changes', () => {
  const doc = createDocument();
  const rect = rectOf([5, 7], [2, 3]);
  assert.deepEqual(rect, { r0: 2, c0: 3, r1: 5, c1: 7 });
  const attr = attributesFrom({ fg: 1, bg: 4, size: 'dh', flash: 'steady', lined: false, invert: false, conceal: false, box: false });
  const fill = fillChanges(doc, rect, null, attr);
  assert.equal(fill.length, 4 * 5);
  assert.equal(fill[0].attr?.bg, 4);
  assert.equal(fill[0].attr?.size, 'normal');
  applyOp(doc, { type: 'cells', changes: fill });
  assert.equal(doc.cells[3][4].attr.bg, 4);
  const brush = brushChanges(doc, [[2, 3], [99, 99]], attr, { fg: true });
  assert.deepEqual(brush, [{ row: 2, col: 3, attr: { fg: 1 } }]);
  const clip = copyRegion(doc, rect);
  clip[0][0].attr.bg = 2;
  assert.equal(doc.cells[2][3].attr.bg, 4, 'copy is deep');
  const pasted = pasteChanges(doc, clip, 22, 38);
  assert.equal(pasted.length, 4, 'clipped at the page border');
  applyOp(doc, { type: 'cells', changes: clearChanges(doc, rect) });
  assert.equal(doc.cells[3][4].attr.bg, 8);
  assert.equal(advanceFor('ds'), 2);
  assert.equal(advanceFor('dh'), 1);
});

test('custom character budget: tall 4-color characters take two codes', () => {
  assert.equal(drcsStep(12, 10, 1), 1);
  assert.equal(drcsStep(12, 10, 2), 2);
  assert.equal(drcsStep(6, 10, 4), 2);
  assert.equal(drcsStep(6, 5, 4), 1);
  const set = { width: 12, height: 10, bits: 2, glyphs: { 0x21: blankDrcsGlyph(12, 10, 2) } };
  assert.deepEqual([...codeBudget(set).used], [0x21, 0x22]);
  assert.equal(nextFreeCode(set, 2), 0x23);
  assert.equal(nextFreeCode(set, 1), 0x23);
  assert.equal(nextFreeCode({ ...set, glyphs: {} }, 1), 0x21);
});

test('custom character transforms', () => {
  const g = blankDrcsGlyph(6, 5, 1);
  g.pixels[0][0] = 1;
  assert.equal(transformGlyph(g, 'mirror-h').pixels[0][5], 1);
  assert.equal(transformGlyph(g, 'mirror-v').pixels[4][0], 1);
  assert.equal(transformGlyph(g, 'right').pixels[0][1], 1);
  assert.equal(transformGlyph(g, 'left').pixels[0][5], 1);
  assert.equal(transformGlyph(g, 'down').pixels[1][0], 1);
  assert.equal(transformGlyph(g, 'invert').pixels[0][0], 0);
  assert.equal(transformGlyph(transformGlyph(g, 'invert'), 'invert').pixels[0][0], 1);
  assert.equal(transformGlyph(g, 'clear').pixels[0][0], 0);
});

test('lint warns about characters hidden under enlarged ones', () => {
  const doc = createDocument();
  doc.cells[2][2].attr.size = 'dh';
  doc.cells[3][2].glyph = { set: 'primary', code: 0x58 };
  const warnings = lint(doc);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].code, 'hidden-under-enlarged');
  assert.equal(warnings[0].row, 3);
  doc.cells[23][0].attr.size = 'dh';
  assert.ok(lint(doc).some((p) => p.code === 'dh-last-row'));
});
