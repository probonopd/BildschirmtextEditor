/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// The importer's contract: whatever it makes can be encoded, and what a decoder shows is
// what the importer previewed. Pictures are synthetic so the tests need no files.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDocument } from '../../core/document.js';
import { encode } from '../../core/encoder.js';
import { decode } from '../../core/decode.js';
import { firstDifference } from '../../core/screen.js';
import { applyOp } from '../../core/edit.js';
import { importImage, previewImport, estimateBytes } from '../../core/imageimport.js';

/**
 * @param {number} w
 * @param {number} h
 * @param {(x: number, y: number) => number[]} f
 */
function image(w, h, f) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      data.set([...f(x, y), 255], (y * w + x) * 4);
    }
  }
  return { width: w, height: h, data };
}

const gradient = image(120, 96, (x, y) => [x * 2, y * 2, 255 - x * 2]);
const checker = image(80, 72, (x, y) => (((x >> 3) + Math.floor(y / 6)) & 1 ? [255, 255, 255] : [255, 0, 0]));
const solid = image(40, 24, () => [0, 0, 255]);
const shape = image(100, 100, (x, y) => (Math.hypot(x - 50, y - 50) < 30 ? [255, 255, 0] : [0, 0, 128]));
/** Pseudo-random noise: every character differs. */
const noise = image(160, 96, (x, y) => {
  const h = ((x * 73856093) ^ (y * 19349663)) >>> 0;
  return [h & 255, (h >> 8) & 255, (h >> 16) & 255];
});

/** @type {import('../../core/imageimport.js').ImportMode[]} */
const MODES = ['mosaic', '12x10x1', '12x10x4', '6x10x16'];

/**
 * @param {import('../../core/types').PageDocument} doc
 */
function assertRoundtrip(doc) {
  const { bytes } = encode(doc);
  assert.equal(firstDifference(doc, decode(bytes).state), null);
  return bytes;
}

for (const [name, img] of /** @type {[string, ReturnType<typeof image>][]} */ ([
  ['gradient', gradient], ['checkerboard', checker], ['solid', solid], ['shape', shape]])) {
  for (const mode of MODES) {
    for (const dither of /** @type {const} */ (['none', 'ordered', 'fs', 'atkinson'])) {
      test(`${name} as ${mode} (${dither}) encodes and round-trips`, () => {
        const doc = createDocument();
        const r = importImage(doc, img, { mode, dither, onOverflow: 'merge', adaptiveColors: mode === 'mosaic' });
        assert.ok(r.ok, r.message);
        assert.ok(r.stats.codesUsed <= 94);
        assertRoundtrip(previewImport(doc, r));
      });
    }
  }
}

test('mosaic uses sextant glyphs with space for plain cells', () => {
  const doc = createDocument();
  const r = importImage(doc, checker, { mode: 'mosaic' });
  const cells = /** @type {Extract<import('../../core/types').EditOp, {type: 'cells'}>} */ (r.ops[r.ops.length - 1]);
  assert.equal(cells.changes.length, 24 * 40);
  for (const ch of cells.changes) {
    assert.ok(ch.glyph?.set === 'primary' || ch.glyph?.set === 'mosaic2');
  }
  assert.ok(cells.changes.some((c) => c.glyph?.set === 'mosaic2') === false, 'cell-aligned blocks are plain colors');
});

test('a mosaic picks the better of two colors per cell', () => {
  // Left half of each cell white, right half black: one mosaic character in white on black.
  const half = image(2, 3, (x) => (x & 1 ? [0, 0, 0] : [255, 255, 255]));
  const doc = createDocument();
  const r = importImage(doc, half, { mode: 'mosaic', rows: 1, cols: 1 });
  const cell = /** @type {Extract<import('../../core/types').EditOp, {type: 'cells'}>} */ (r.ops[0]).changes[0];
  assert.equal(cell.glyph?.set, 'mosaic2');
  assert.ok([0x35, 0x6a].includes(cell.glyph?.code ?? 0), `code ${cell.glyph?.code?.toString(16)}`);
});

test('a target rectangle only touches its own cells', () => {
  const doc = createDocument();
  const r = importImage(doc, shape, { mode: 'mosaic', row: 4, col: 6, rows: 5, cols: 8 });
  const cells = /** @type {Extract<import('../../core/types').EditOp, {type: 'cells'}>} */ (r.ops[0]);
  assert.equal(cells.changes.length, 40);
  assert.ok(cells.changes.every((c) => c.row >= 4 && c.row < 9 && c.col >= 6 && c.col < 14));
  assert.throws(() => importImage(doc, shape, { row: 20, rows: 10 }));
});

test('a solid picture needs no custom characters', () => {
  for (const mode of /** @type {const} */ (['12x10x1', '12x10x4', '6x10x16'])) {
    const doc = createDocument();
    const r = importImage(doc, solid, { mode });
    assert.ok(r.ok);
    assert.equal(r.stats.characters, 0, mode);
    assert.equal(r.stats.codesUsed, 0, mode);
    assertRoundtrip(previewImport(doc, r));
  }
});

test('identical characters are stored once', () => {
  // Two-color stripes inside every cell: all 960 cells show the same character.
  const stripes = image(480, 240, (x) => (x % 12 < 6 ? [255, 0, 0] : [0, 255, 0]));
  const doc = createDocument();
  const r = importImage(doc, stripes, { mode: '12x10x1' });
  assert.ok(r.ok);
  assert.equal(r.stats.characters, 1);
  assert.equal(r.stats.codesUsed, 1);
});

test('a character and its inverse in swapped colors are one character', () => {
  const half = image(480, 240, (x) => ((x / 12 | 0) & 1 ? (x % 12 < 6 ? [255, 0, 0] : [0, 0, 255]) : (x % 12 < 6 ? [0, 0, 255] : [255, 0, 0])));
  const r = importImage(createDocument(), half, { mode: '12x10x1' });
  assert.equal(r.stats.characters, 1);
});

test('four-color characters take two code positions', () => {
  const doc = createDocument();
  const r = importImage(doc, shape, { mode: '12x10x4', rows: 6, cols: 6 });
  assert.ok(r.ok);
  assert.equal(r.stats.codesUsed, r.stats.characters * 2);
  const codes = r.ops.filter((o) => o.type === 'drcsGlyph' && o.glyph).map((o) => /** @type {any} */ (o).code);
  assert.ok(codes.every((c) => c % 2 === 1), 'codes step by two from 0x21');
  assert.deepEqual(previewImport(doc, r).dclut4.length, 4);
  assertRoundtrip(previewImport(doc, r));
});

test('budget overflow is reported, not hidden', () => {
  for (const [mode, available] of /** @type {const} */ ([['12x10x1', 94], ['12x10x4', 47], ['6x10x16', 47]])) {
    const doc = createDocument();
    const r = importImage(doc, noise, { mode });
    assert.equal(r.ok, false, mode);
    assert.deepEqual(r.ops, []);
    assert.equal(r.stats.overflow, true);
    assert.equal(r.stats.charactersAvailable, available);
    assert.ok(r.stats.charactersNeeded > available);
    assert.match(r.message, new RegExp(`needs ${r.stats.charactersNeeded} `));
    assert.match(r.message, /smaller area|mosaic/);
  }
});

test('merging fits the budget and says how much was merged', () => {
  const doc = createDocument();
  const r = importImage(doc, noise, { mode: '6x10x16', onOverflow: 'merge' });
  assert.ok(r.ok);
  assert.equal(r.stats.characters, 47);
  assert.equal(r.stats.merged, r.stats.charactersNeeded - 47);
  assert.ok(r.stats.codesUsed <= 94);
  assertRoundtrip(previewImport(doc, r));
});

test('characters in use outside the target keep their code positions', () => {
  const doc = createDocument();
  const first = importImage(doc, shape, { mode: '12x10x4', rows: 6, cols: 6 });
  const page = previewImport(doc, first);
  const second = importImage(page, shape, { mode: '12x10x1', row: 10, col: 20, rows: 4, cols: 6 });
  const after = previewImport(page, second);
  const kept = page.cells.flat().map((c) => c.glyph).find((g) => g.set === 'drcs');
  assert.ok(kept, 'the first picture has custom characters');
  assert.equal(after.drcs['1/40'].glyphs[kept.code].bits, 2);
  assert.equal(firstDifference(page, after) === null, false);
  assertRoundtrip(after);
});

test('colors 16-31 are defined with 4 bits per channel', () => {
  const doc = createDocument();
  const r = importImage(doc, gradient, { mode: '6x10x16', onOverflow: 'merge' });
  const colors = /** @type {any[]} */ (r.ops.filter((o) => o.type === 'color'));
  assert.equal(colors.length, 16);
  for (const op of colors) {
    assert.ok(op.index >= 16 && op.index <= 31);
    assert.ok(op.rgb.every((/** @type {number} */ v) => v % 17 === 0));
    applyOp(doc, op);
  }
  assert.equal(new Set(colors.map((c) => c.rgb.join())).size > 8, true);
});

test('fixed four colors need no color definition', () => {
  const doc = createDocument();
  const r = importImage(doc, shape, { mode: '12x10x4', colors4: 'fixed', onOverflow: 'merge' });
  assert.equal(r.ops.some((o) => o.type === 'color'), false);
  assert.ok(/** @type {number[]} */ (r.dclut4).every((i) => i < 8));
  assertRoundtrip(previewImport(doc, r));
});

test('previewImport leaves the page it is given alone', () => {
  const doc = createDocument();
  const before = JSON.stringify(doc);
  importImage(doc, shape, { mode: '12x10x4', onOverflow: 'merge' });
  previewImport(doc, importImage(doc, shape, { mode: 'mosaic' }));
  assert.equal(JSON.stringify(doc), before);
});

test('estimateBytes counts 10 bits per byte at 1200 bit/s', () => {
  const doc = createDocument();
  const r = importImage(doc, shape, { mode: 'mosaic' });
  const e = estimateBytes(previewImport(doc, r));
  assert.equal(e.bytes, encode(previewImport(doc, r)).bytes.length);
  assert.equal(e.seconds, (e.bytes * 10) / 1200);
});

test('more colors give a smaller error', () => {
  const doc = createDocument();
  const plain = importImage(doc, gradient, { mode: 'mosaic' });
  const adaptive = importImage(doc, gradient, { mode: 'mosaic', adaptiveColors: true });
  assert.ok(adaptive.stats.error < plain.stats.error);
});
