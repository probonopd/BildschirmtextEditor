/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeWithSnapshots } from '../../core/decode.js';
import { describeGlyph, glyphLabel, entryName, detail, byteRoles } from '../../ui/format.js';

/** @param {number[]} bytes */
function docOf(bytes) {
  const d = decodeWithSnapshots(Uint8Array.from(bytes), 2);
  return /** @type {any} */ ({ tokens: d.tokens, traces: d.traces, finalState: d.state, stateAt: d.stateAt });
}

const APA = [0x1f, 0x41, 0x41];

test('G0 0x24 and 0x7E are shown as the currency sign and the overline', () => {
  assert.match(describeGlyph({ set: 'primary', code: 0x24 }), /"¤"/);
  assert.match(describeGlyph({ set: 'primary', code: 0x7e }), /"‾"/);
  assert.match(describeGlyph({ set: 'primary', code: 0x41 }), /"A"/);
});

test('G2 characters and letters with a mark are shown as drawn', () => {
  assert.match(describeGlyph({ set: 'supplementary', code: 0x23 }), /"£"/);
  assert.match(describeGlyph({ set: 'primary', code: 0x75, diacritic: 0x48 }), /"ü"/);
  assert.doesNotMatch(describeGlyph({ set: 'mosaic2', code: 0x35 }), /"/);
  assert.doesNotMatch(describeGlyph({ set: 'supplementary', code: 0x7f }), /"/);
});

test('a glyph label names the set and the code', () => {
  assert.match(glyphLabel({ set: 'mosaic2', code: 0x35 }), /^Mosaic?k? 0x35$/);
  assert.equal(glyphLabel({ set: 'drcs', code: 0x21 }), 'DRCS 0x21');
});

test('a designation is named after the register it loads', () => {
  const entry = /** @type {any} */ ({ name: { en: 'Designate: primary set (G0)', de: 'Zuweisen: Primärsatz (G0)' } });
  const tok = /** @type {any} */ ({ kind: 'designate', register: 1, set: 'primary' });
  assert.match(entryName(entry, tok), /\(G1\)/);
});

test('a repeat names what it repeats', () => {
  const uml = docOf([...APA, 0x19, 0x48, 0x75, 0x12, 0x43]);
  assert.match(detail(uml.tokens[4], uml, 4), /"ü"/);
  const mosaic = docOf([...APA, 0x0e, 0x35, 0x12, 0x42, 0x0f]);
  assert.match(detail(mosaic.tokens[3], mosaic, 3), /Mosaic?k? 0x35/);
  assert.doesNotMatch(detail(mosaic.tokens[3]), /0x35/);
});

test('the second byte of a 7-bit CSI is the introducer, not an opening parenthesis', () => {
  const roles = byteRoles(/** @type {any} */ ({ kind: 'csi', sevenBit: true, length: 3, paramBytes: [], intermediates: [] }));
  assert.equal(roles[1], 'CSI');
});

test('0x7F after a single shift is not named DEL', () => {
  const doc = docOf([...APA, 0x19, 0x7f]);
  const entry = /** @type {any} */ ({ name: { en: 'DEL', de: 'DEL' } });
  assert.notEqual(entryName(entry, doc.tokens[2], doc, 2), 'DEL');
});

test('a typed hex color snaps to the 16 levels per channel a page can hold', async () => {
  const { parseRgbHex } = await import('../../ui/format.js');
  assert.deepEqual(parseRgbHex('#f80'), [255, 136, 0]);
  assert.deepEqual(parseRgbHex(' 102030 '), [17, 34, 51]);
  assert.deepEqual(parseRgbHex('#ffffff'), [255, 255, 255]);
  assert.deepEqual(parseRgbHex('#7f7f7f'), [119, 119, 119]);
  assert.equal(parseRgbHex('#12'), null);
  assert.equal(parseRgbHex('red'), null);
});
