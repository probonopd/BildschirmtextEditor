/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeWithSnapshots } from '../../core/decode.js';
import { computeHighlight, originCell } from '../../ui/highlight.js';

/** @param {number[]} bytes */
function docOf(bytes) {
  const d = decodeWithSnapshots(Uint8Array.from(bytes), 2);
  return /** @type {any} */ ({ tokens: d.tokens, traces: d.traces, finalState: d.state, stateAt: d.stateAt });
}

const apa = (/** @type {number} */ r, /** @type {number} */ c) => [0x1f, 0x40 + r, 0x40 + c];
const ascii = (/** @type {string} */ t) => [...t].map((ch) => ch.charCodeAt(0));
const PARALLEL = [0x1b, 0x22, 0x41];

test('hovering the cell of a letter with a mark lights the shift and the mark, too', () => {
  const doc = docOf([...apa(1, 1), 0x19, 0x48, 0x75]);
  const h = computeHighlight(doc, doc.finalState, [0, 0], null);
  assert.deepEqual([...h.tokens.keys()].sort(), [1, 2, 3]);
  assert.equal(h.tokens.get(1), 'glyph');
});

test('hovering the shift or the mark lights the cell of the letter', () => {
  const doc = docOf([...apa(1, 1), 0x19, 0x48, 0x75]);
  for (const token of [1, 2]) {
    const h = computeHighlight(doc, doc.finalState, null, token);
    assert.deepEqual([...h.cells], [0]);
    assert.deepEqual([...h.tokens.keys()].sort(), [1, 2, 3]);
  }
});

test('a plain character lights only itself', () => {
  const doc = docOf([...apa(1, 1), ...ascii('ab')]);
  assert.deepEqual([...computeHighlight(doc, doc.finalState, [0, 1], null).tokens.keys()], [2]);
});

test('every half of a double-width character maps to its origin', () => {
  const doc = docOf([...PARALLEL, ...apa(3, 1), 0x8e, ...ascii('AB')]);
  const s = doc.finalState;
  assert.deepEqual(originCell(s, [2, 0]), [2, 0]);
  assert.deepEqual(originCell(s, [2, 1]), [2, 0]);
  assert.deepEqual(originCell(s, [2, 2]), [2, 2]);
  assert.deepEqual(originCell(s, [2, 3]), [2, 2]);
  assert.deepEqual(originCell(s, [2, 4]), [2, 4]);
  assert.deepEqual(originCell(s, [5, 5]), [5, 5]);
});

test('the covered row of a double-height character maps up', () => {
  const doc = docOf([...PARALLEL, ...apa(3, 1), 0x8d, ...ascii('AB')]);
  const s = doc.finalState;
  assert.deepEqual(originCell(s, [1, 0]), [1, 0]);
  assert.deepEqual(originCell(s, [2, 0]), [1, 0]);
  assert.deepEqual(originCell(s, [2, 1]), [1, 1]);
});

test('the three covered quarters of a double-size character map to its corner', () => {
  const doc = docOf([...PARALLEL, ...apa(3, 1), 0x8f, ...ascii('AB')]);
  const s = doc.finalState;
  assert.deepEqual(originCell(s, [1, 1]), [1, 0]);
  assert.deepEqual(originCell(s, [2, 0]), [1, 0]);
  assert.deepEqual(originCell(s, [2, 1]), [1, 0]);
  assert.deepEqual(originCell(s, [2, 2]), [1, 2]);
});
