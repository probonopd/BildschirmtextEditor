/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// Browse mode sends each page on top of the previous screen, as the server did: cursor off,
// reset sets, CS, then the page. CS keeps the backgrounds, so the stream must correct what the
// previous page left; the result must still look exactly like the page.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDocument } from '../../core/document.js';
import { applyOp } from '../../core/edit.js';
import { decode } from '../../core/decode.js';
import { firstDifference } from '../../core/screen.js';
import { pageStream } from '../../ui/browse.js';

function pageA() {
  const doc = createDocument();
  applyOp(doc, { type: 'screenBg', color: 4 });
  applyOp(doc, { type: 'rowBg', row: 3, color: 1 });
  applyOp(doc, { type: 'color', index: 20, rgb: [17 * 3, 17 * 4, 17 * 5] });
  applyOp(doc, { type: 'cells', changes: [{ row: 5, col: 5, glyph: { set: 'primary', code: 0x41 } }] });
  return doc;
}

function pageB() {
  const doc = createDocument();
  applyOp(doc, { type: 'cells', changes: [{ row: 6, col: 6, glyph: { set: 'primary', code: 0x42 } }] });
  return doc;
}

test('a page after another one looks like itself, and the clear screen keeps the old background', () => {
  const first = decode(pageStream(pageA(), null)).state;
  assert.equal(firstDifference(pageA(), first), null);
  const bytes = pageStream(pageB(), first);
  // Right after CS the old blue screen background is still there (no black flash).
  const csAt = bytes.indexOf(0x0c);
  assert.equal(decode(bytes.slice(0, csAt + 1), { initial: first }).state.screenBg, 4);
  assert.equal(firstDifference(pageB(), decode(bytes, { initial: first }).state), null);
});

test('colors and DRCS the decoder already holds are not sent again, as the server skipped them', () => {
  const withDrcs = () => {
    const doc = pageA();
    doc.drcs['1/40'] = { width: 12, height: 10, bits: 1, glyphs: {} };
    const pixels = Array.from({ length: 10 }, (_, y) => Array.from({ length: 12 }, (_, x) => ((x + y) % 3 === 0 ? 1 : 0)));
    applyOp(doc, { type: 'drcsGlyph', key: '1/40', code: 0x21, glyph: { width: 12, height: 10, bits: 1, pixels } });
    applyOp(doc, { type: 'cells', changes: [{ row: 7, col: 7, glyph: { set: 'drcs', code: 0x21, drcs: '1/40' } }] });
    return doc;
  };
  const fresh = pageStream(withDrcs(), null);
  const first = decode(fresh).state;
  const again = pageStream(withDrcs(), first);
  // Neither the color definition (US 26) nor the DRCS (US 23) is in the second stream.
  const has = (/** @type {Uint8Array} */ b, /** @type {number} */ code) => b.some((v, i) => v === 0x1f && b[i + 1] === code);
  assert.ok(has(fresh, 0x23) && has(fresh, 0x26));
  assert.ok(!has(again, 0x23) && !has(again, 0x26));
  assert.ok(again.length < fresh.length);
  assert.equal(firstDifference(withDrcs(), decode(again, { initial: first }).state), null);
});
