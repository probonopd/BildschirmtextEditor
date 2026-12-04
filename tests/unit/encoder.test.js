/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// The encoder's contract: decode(encode(doc)) looks like doc (docs/design/core.md,
// decision 4). The fuzz test throws random documents at it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDocument, documentFromState } from '../../core/document.js';
import { encode, packColor, validate } from '../../core/encoder.js';
import { decode } from '../../core/decode.js';
import { looksSame, firstDifference } from '../../core/screen.js';
import { applyOp, History } from '../../core/edit.js';
import { codeFromSextants, sextants } from '../../core/mosaic.js';

/** Small deterministic random generator, so failures can be reproduced from the seed. */
/** @param {number} seed */
function rng(seed) {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}

/** @param {import('../../core/types').PageDocument} doc */
function roundtrip(doc) {
  const { bytes } = encode(doc);
  const back = decode(bytes).state;
  assert.equal(firstDifference(doc, back), null);
  return bytes;
}

test('a blank page encodes to a short stream', () => {
  const bytes = roundtrip(createDocument());
  assert.ok(bytes.length <= 8, `got ${bytes.length} bytes`);
});

test('text with colors, sizes and diacritics', () => {
  const doc = createDocument();
  const text = 'Grüße aus Erlangen';
  const glyphs = [...text].map((ch) => {
    const map = { 'ü': [0x75, 0x48], 'ß': null };
    if (ch === 'ß') {
      return { set: 'supplementary', code: 0x7b };
    }
    const m = /** @type {Record<string, number[] | null>} */ (map)[ch];
    return m ? { set: 'primary', code: m[0], diacritic: m[1] } : { set: 'primary', code: ch.charCodeAt(0) };
  });
  applyOp(doc, {
    type: 'cells',
    changes: glyphs.map((glyph, i) => ({
      row: 2, col: 1 + i, glyph: /** @type {import('../../core/types').Glyph} */ (glyph),
      attr: { fg: 3, bg: i < 5 ? 4 : 8, size: i < 5 ? 'dh' : 'normal' },
    })),
  });
  roundtrip(doc);
});

test('mosaics, smooth mosaics and colors from all four tables', () => {
  const doc = createDocument();
  for (let c = 0; c < 40; c++) {
    applyOp(doc, { type: 'cells', changes: [
      { row: 5, col: c, glyph: { set: 'mosaic2', code: 0x21 + c }, attr: { fg: c % 32 === 8 ? 9 : c % 32, bg: (c * 7) % 32 } },
      { row: 6, col: c, glyph: { set: 'mosaic3', code: 0x21 + c }, attr: { fg: 1 } },
    ] });
  }
  roundtrip(doc);
});

test('redefined colors and a custom character', () => {
  const doc = createDocument();
  applyOp(doc, { type: 'color', index: 20, rgb: [17 * 3, 17 * 9, 17 * 15] });
  doc.drcs['1/40'] = { width: 12, height: 10, bits: 1, glyphs: {} };
  const pixels = Array.from({ length: 10 }, (_, y) => Array.from({ length: 12 }, (_, x) => ((x + y) % 3 === 0 ? 1 : 0)));
  applyOp(doc, { type: 'drcsGlyph', key: '1/40', code: 0x21, glyph: { width: 12, height: 10, bits: 1, pixels } });
  applyOp(doc, { type: 'cells', changes: [{ row: 0, col: 0, glyph: { set: 'drcs', code: 0x21, drcs: '1/40' }, attr: { fg: 20 } }] });
  roundtrip(doc);
});

test('16-color custom characters take two codes', () => {
  const doc = createDocument();
  doc.drcs['1/40'] = { width: 6, height: 10, bits: 4, glyphs: {} };
  for (const code of [0x21, 0x23, 0x25]) {
    const pixels = Array.from({ length: 10 }, (_, y) => Array.from({ length: 6 }, (_, x) => (x * 3 + y + code) % 16));
    doc.drcs['1/40'].glyphs[code] = { width: 6, height: 10, bits: 4, pixels };
  }
  applyOp(doc, { type: 'cells', changes: [0x21, 0x23, 0x25].map((code, i) => ({ row: 1, col: i, glyph: { set: 'drcs', code, drcs: '1/40' } })) });
  roundtrip(doc);
});

test('random documents round-trip (fuzz)', () => {
  const sets = /** @type {const} */ (['primary', 'primary', 'primary', 'mosaic2', 'mosaic3', 'supplementary']);
  const sizes = /** @type {const} */ (['normal', 'normal', 'normal', 'dh', 'dw', 'ds']);
  const flashes = /** @type {const} */ (['steady', 'steady', 'normal', 'inverted', 'fast2']);
  for (let seed = 1; seed <= 40; seed++) {
    const r = rng(seed);
    const pick = (/** @type {readonly any[]} */ a) => a[Math.floor(r() * a.length)];
    const doc = createDocument();
    doc.screenBg = pick([0, 4, 8, 17]);
    if (r() < 0.5) {
      applyOp(doc, { type: 'rowBg', row: Math.floor(r() * 24), color: pick([1, 2, 8, 30]) });
    }
    if (r() < 0.5) {
      applyOp(doc, { type: 'color', index: 16 + Math.floor(r() * 16), rgb: [17 * Math.floor(r() * 16), 17 * Math.floor(r() * 16), 17 * Math.floor(r() * 16)] });
    }
    /** @type {import('../../core/types').EditOp & {type: 'cells'}} */
    const op = { type: 'cells', changes: [] };
    for (let k = 0; k < 200; k++) {
      const set = pick(sets);
      let code = 0x21 + Math.floor(r() * 94);
      if (set === 'supplementary' && code >= 0x40 && code <= 0x4f) {
        code = 0x23; // diacritics are not characters on their own
      }
      op.changes.push({
        row: Math.floor(r() * 24),
        col: Math.floor(r() * 40),
        glyph: r() < 0.1 ? { set: 'primary', code: 0x61, diacritic: 0x42 } : { set, code },
        attr: {
          fg: Math.floor(r() * 32), bg: Math.floor(r() * 32), size: pick(sizes), flash: pick(flashes),
          lined: r() < 0.1, invert: r() < 0.1, conceal: r() < 0.05,
        },
      });
    }
    applyOp(doc, op);
    try {
      roundtrip(doc);
    } catch (e) {
      throw new Error(`seed ${seed}: ${e instanceof Error ? e.message : e}`);
    }
  }
});

test('the re-encoding of a decoded stream looks the same', () => {
  const bytes = [0x1f, 0x42, 0x41, 0x81, 0x48, 0x61, 0x6c, 0x6c, 0x6f, 0x9d, 0x12, 0x45];
  const state = decode(bytes).state;
  const doc = documentFromState(state);
  assert.ok(looksSame(state, decode(encode(doc).bytes).state));
});

test('color packing follows the RGB bit order of the spec (3.9.7)', () => {
  assert.deepEqual(packColor([15, 13, 0]), [0x76, 0x66]);
});

test('validation rejects formats Btx cannot show', () => {
  const doc = createDocument();
  doc.drcs['1/40'] = { width: 8, height: 8, bits: 1, glyphs: { 0x21: { width: 8, height: 8, bits: 1, pixels: [] } } };
  assert.ok(validate(doc).some((p) => p.severity === 'error' && p.code === 'drcs-size'));
});

test('undo and redo restore the document exactly', () => {
  const doc = createDocument();
  const before = JSON.stringify(doc);
  const h = new History(doc);
  h.apply({ type: 'cells', changes: [{ row: 1, col: 1, glyph: { set: 'primary', code: 0x41 }, attr: { fg: 1 } }] });
  h.apply({ type: 'screenBg', color: 4 });
  const after = JSON.stringify(doc);
  assert.ok(h.undo());
  assert.ok(h.undo());
  assert.equal(JSON.stringify(doc), before);
  assert.ok(h.redo());
  assert.ok(h.redo());
  assert.equal(JSON.stringify(doc), after);
});

test('mosaic codes and sextants convert both ways', () => {
  for (let code = 0x21; code <= 0x7e; code++) {
    if ((code >= 0x40 && code <= 0x5f)) {
      continue;
    }
    assert.equal(codeFromSextants(sextants(code)), code);
  }
  assert.equal(codeFromSextants([true, true, true, true, true, true]), 0x5f);
  assert.equal(codeFromSextants([false, false, false, false, false, false]), null);
});

test('a diacritic on a space is the isolated mark and survives encoding (4.3)', () => {
  const doc = createDocument();
  applyOp(doc, { type: 'cells', changes: [{ row: 3, col: 3, glyph: { set: 'primary', code: 0x20, diacritic: 0x44 } }] });
  roundtrip(doc);
});
