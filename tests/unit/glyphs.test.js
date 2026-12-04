/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { glyphs, glyphWidth, glyphHeight } from '../../core/glyphs.js';

const sets = /** @type {const} */ (['primary', 'mosaic2', 'supplementary', 'mosaic3']);
const bin = (/** @type {number} */ n) => n.toString(2).padStart(12, '0');

test('cell size is 12x10', () => {
  assert.equal(glyphWidth, 12);
  assert.equal(glyphHeight, 10);
});

test('every set has 96 glyphs of 10 rows, each a 12-bit integer', () => {
  for (const name of sets) {
    assert.equal(glyphs[name].length, 96, name);
    for (const g of glyphs[name]) {
      assert.equal(g.length, 10);
      for (const row of g) {
        assert.ok(Number.isInteger(row) && row >= 0 && row < 4096);
      }
    }
  }
});

test('space is blank', () => {
  assert.deepEqual(glyphs.primary[0], new Array(10).fill(0));
});

test("'A' is roughly symmetric and has a bar", () => {
  const a = glyphs.primary[0x41 - 0x20];
  assert.equal(bin(a[5]), '011111111100'); // crossbar
  assert.equal(a[1], 0b000011100000); // apex
  assert.equal(a[0], 0);
});

test("'H' has two stems and a crossbar", () => {
  const h = glyphs.primary[0x48 - 0x20];
  assert.equal(bin(h[1]), '111100011110'); // serifed top
  assert.equal(bin(h[4]), '011111111100');
  assert.equal(h[2], h[3]);
});

test('full block in G3 / G1 exists (all pixels set)', () => {
  assert.ok(glyphs.mosaic2.some((g) => g.every((r) => r === 0xfff)));
});
