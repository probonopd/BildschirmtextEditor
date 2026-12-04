/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tokenize } from '../../core/tokenizer.js';

/** @param {string} hex e.g. "1f 41 41" */
function bytes(hex) {
  return hex.trim().split(/\s+/).map((h) => parseInt(h, 16));
}

/** Strip offsets so expectations stay readable. */
/** @param {string} hex */
function kinds(hex) {
  return tokenize(bytes(hex)).map(({ offset, length, ...rest }) => rest);
}

test('every byte belongs to exactly one token', () => {
  const input = bytes('1f 2f 42 0c 1f 41 41 9b 31 40 41 42 12 43 1b 28 40 1f 23 20 47 41 1f 41 42 9d 1b 6e');
  const tokens = tokenize(input);
  let expected = 0;
  for (const t of tokens) {
    assert.equal(t.offset, expected);
    expected += t.length;
  }
  assert.equal(expected, input.length);
});

test('characters and C0 controls', () => {
  assert.deepEqual(kinds('41 0c 0d a1'), [
    { kind: 'char', byte: 0x41 },
    { kind: 'c0', code: 0x0c },
    { kind: 'c0', code: 0x0d },
    { kind: 'char', byte: 0xa1 },
  ]);
});

test('repeat takes its count from the low 6 bits', () => {
  assert.deepEqual(kinds('41 12 43'), [
    { kind: 'char', byte: 0x41 },
    { kind: 'repeat', count: 3 },
  ]);
});

test('repeat with a parameter outside columns 4-7 is rejected', () => {
  assert.deepEqual(kinds('12 20'), [
    { kind: 'ignored', reason: 'bad-parameter' },
    { kind: 'char', byte: 0x20 },
  ]);
});

test('C1 controls in 8-bit and 7-bit form are the same token', () => {
  assert.deepEqual(kinds('81 1b 41'), [
    { kind: 'c1', code: 0x81, sevenBit: false },
    { kind: 'c1', code: 0x81, sevenBit: true },
  ]);
});

test('CSI with parameters, 8-bit and 7-bit', () => {
  assert.deepEqual(kinds('9b 31 40 1b 5b 31 3b 32 30 55'), [
    { kind: 'csi', paramBytes: [0x31], params: [1], intermediates: [], final: 0x40, sevenBit: false },
    { kind: 'csi', paramBytes: [0x31, 0x3b, 0x32, 0x30], params: [1, 20], intermediates: [], final: 0x55, sevenBit: true },
  ]);
});

test('CSI without parameters', () => {
  assert.deepEqual(kinds('9b 42'), [
    { kind: 'csi', paramBytes: [], params: [], intermediates: [], final: 0x42, sevenBit: false },
  ]);
});

test('designations of the registered sets and of DRCS', () => {
  assert.deepEqual(kinds('1b 28 40 1b 29 63 1b 2a 62 1b 2b 64 1b 28 20 40 1b 2c 20 40'), [
    { kind: 'designate', register: 0, set: 'primary', final: 0x40 },
    { kind: 'designate', register: 1, set: 'mosaic2', final: 0x63 },
    { kind: 'designate', register: 2, set: 'supplementary', final: 0x62 },
    { kind: 'designate', register: 3, set: 'mosaic3', final: 0x64 },
    { kind: 'designate', register: 0, set: 'drcs', repertory: 1, final: 0x40 },
    { kind: 'designate', register: 0, set: 'drcs', repertory: 2, final: 0x40 },
  ]);
});

test('locking shifts with ESC', () => {
  assert.deepEqual(kinds('1b 6e 1b 6f 1b 7e 1b 7d 1b 7c'), [
    { kind: 'shift', register: 2, area: 'GL' },
    { kind: 'shift', register: 3, area: 'GL' },
    { kind: 'shift', register: 1, area: 'GR' },
    { kind: 'shift', register: 2, area: 'GR' },
    { kind: 'shift', register: 3, area: 'GR' },
  ]);
});

test('serial/parallel mode select and full screen/row attributes', () => {
  assert.deepEqual(kinds('1b 22 40 1b 22 41 1b 23 20 54 1b 23 21 5e'), [
    { kind: 'c1select', mode: 'serial' },
    { kind: 'c1select', mode: 'parallel' },
    { kind: 'fullattr', scope: 'screen', code: 0x94 },
    { kind: 'fullattr', scope: 'row', code: 0x9e },
  ]);
});

test('APA addresses row and column from the low 6 bits', () => {
  assert.deepEqual(kinds('1f 41 41 1f 58 68'), [
    { kind: 'apa', row: 1, col: 1 },
    { kind: 'apa', row: 24, col: 40 },
  ]);
});

test('resets and service break', () => {
  assert.deepEqual(kinds('1f 2f 41 1f 2f 40 58 1f 2f 4f'), [
    { kind: 'reset', op: 0x41 },
    { kind: 'reset', op: 0x40, row: 24 },
    { kind: 'reset', op: 0x4f },
  ]);
});

test('text after a reset is page content', () => {
  assert.deepEqual(kinds('1f 2f 42 41'), [
    { kind: 'reset', op: 0x42 },
    { kind: 'char', byte: 0x41 },
  ]);
});

test('format with and without parameters', () => {
  assert.deepEqual(kinds('1f 2d'), [{ kind: 'format' }]);
  assert.deepEqual(kinds('1f 2d 42 71'), [{ kind: 'format', y: 0x42, wrap: false }]);
  assert.deepEqual(kinds('1f 2d 4f 34 30 3b 32 34 3b'), [{ kind: 'format', y: 0x4f, columns: 40, rows: 24 }]);
});

test('data after a non-text unit is ignored until the next US', () => {
  // Color definition, then stray bytes, then APA: the stray bytes are not text.
  assert.deepEqual(kinds('1f 26 20 1f 26 31 36 40 40 1f 2d 41 42 1f 41 41 43'), [
    { kind: 'unit', vpce: 0x26, payload: [0x20] },
    { kind: 'unit', vpce: 0x26, payload: [0x31, 0x36, 0x40, 0x40] },
    { kind: 'format', y: 0x41 },
    { kind: 'ignored', reason: 'after-unit' },
    { kind: 'apa', row: 1, col: 1 },
    { kind: 'char', byte: 0x43 },
  ]);
});

test('DRCS header and pattern units carry their payload', () => {
  assert.deepEqual(kinds('1f 23 20 47 41 1f 23 21 30 40 7f'), [
    { kind: 'unit', vpce: 0x23, payload: [0x20, 0x47, 0x41] },
    { kind: 'unit', vpce: 0x23, payload: [0x21, 0x30, 0x40, 0x7f] },
  ]);
});

test('transparent data undoes US stuffing', () => {
  assert.deepEqual(kinds('1f 3f 00 01 1f 1f 02 1f 41 41'), [
    { kind: 'unit', vpce: 0x3f, payload: [0x00, 0x01, 0x1f, 0x02] },
    { kind: 'apa', row: 1, col: 1 },
  ]);
});

test('truncated sequences at the end of the stream', () => {
  assert.deepEqual(kinds('1b'), [{ kind: 'ignored', reason: 'truncated' }]);
  assert.deepEqual(kinds('9b 31'), [{ kind: 'ignored', reason: 'truncated' }]);
  assert.deepEqual(kinds('1f 41'), [{ kind: 'ignored', reason: 'truncated' }]);
  assert.deepEqual(kinds('12'), [{ kind: 'ignored', reason: 'truncated' }]);
});

test('unknown ESC sequences stay syntactically complete', () => {
  assert.deepEqual(kinds('1b 25 44'), [{ kind: 'esc', intermediates: [0x25], final: 0x44 }]);
});
