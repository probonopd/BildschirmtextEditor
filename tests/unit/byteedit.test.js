/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHexInput, spliceBytes, tokenRange, tokenIndexAt, splitLines, hexText } from '../../ui/editor/byteedit.js';

/** @param {...number} v */
const b = (...v) => Uint8Array.from(v);

test('parseHexInput accepts spaces, commas, newlines and packed pairs', () => {
  const r = parseHexInput('1f 2F,42\n0a1B');
  assert.equal(r.error, null);
  assert.deepEqual([...r.bytes], [0x1f, 0x2f, 0x42, 0x0a, 0x1b]);
});

test('parseHexInput of empty text is no bytes', () => {
  const r = parseHexInput('  \n ');
  assert.equal(r.error, null);
  assert.equal(r.bytes.length, 0);
});

test('parseHexInput rejects non hex words and odd digit counts', () => {
  assert.deepEqual(parseHexInput('1F zz').error, { code: 'chars', text: 'zz' });
  assert.deepEqual(parseHexInput('1F F').error, { code: 'odd', text: 'F' });
  assert.deepEqual(parseHexInput('1F2').error, { code: 'odd', text: '1F2' });
  assert.deepEqual(parseHexInput('0x1F').error, { code: 'chars', text: '0x1F' });
});

test('spliceBytes replaces, inserts and deletes without touching the input', () => {
  const src = b(1, 2, 3, 4, 5);
  assert.deepEqual([...spliceBytes(src, 1, 2, b(9))], [1, 9, 4, 5]);
  assert.deepEqual([...spliceBytes(src, 5, 0, b(7, 8))], [1, 2, 3, 4, 5, 7, 8]);
  assert.deepEqual([...spliceBytes(src, 0, 5, b())], []);
  assert.deepEqual([...spliceBytes(src, 2, 0, b(0))], [1, 2, 0, 3, 4, 5]);
  assert.deepEqual([...src], [1, 2, 3, 4, 5]);
});

test('spliceBytes rejects ranges outside the stream', () => {
  assert.throws(() => spliceBytes(b(1, 2), 1, 2, b()), RangeError);
  assert.throws(() => spliceBytes(b(1, 2), -1, 0, b()), RangeError);
  assert.throws(() => spliceBytes(b(1, 2), 0, 1.5, b()), RangeError);
});

const tokens = [{ offset: 0, length: 3 }, { offset: 3, length: 1 }, { offset: 4, length: 1 }, { offset: 5, length: 12 }];

test('tokenRange maps one token or a run to its bytes', () => {
  assert.deepEqual(tokenRange(tokens, 0), { offset: 0, length: 3 });
  assert.deepEqual(tokenRange(tokens, 1, 3), { offset: 3, length: 2 });
  assert.deepEqual(tokenRange(tokens, 3), { offset: 5, length: 12 });
  assert.throws(() => tokenRange(tokens, 4), RangeError);
  assert.throws(() => tokenRange(tokens, 2, 2), RangeError);
});

test('tokenIndexAt finds the token containing an offset', () => {
  assert.equal(tokenIndexAt(tokens, 0), 0);
  assert.equal(tokenIndexAt(tokens, 2), 0);
  assert.equal(tokenIndexAt(tokens, 3), 1);
  assert.equal(tokenIndexAt(tokens, 16), 3);
  assert.equal(tokenIndexAt(tokens, 17), -1);
  assert.equal(tokenIndexAt([], 0), -1);
});

test('splitLines and hexText show every byte', () => {
  const bytes = Uint8Array.from({ length: 19 }, (_, i) => i);
  const lines = splitLines(bytes, 8);
  assert.deepEqual(lines.map((l) => [l.offset, l.bytes.length]), [[0, 8], [8, 8], [16, 3]]);
  assert.equal(hexText(b(0x1f, 0xa, 0xff), 2), '1F 0A\nFF');
  assert.ok(!hexText(bytes).includes('.'));
});
