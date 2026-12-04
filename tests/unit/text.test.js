/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textToGlyphs, glyphsToText, unmappedChars, wrapGlyphs } from '../../core/text.js';
import { createDocument } from '../../core/document.js';
import { applyOp } from '../../core/edit.js';
import { encode } from '../../core/encoder.js';
import { decode } from '../../core/decode.js';

test('ASCII is G0, one glyph per character', () => {
  const g = textToGlyphs('Ab 1?');
  assert.deepEqual(g.map((x) => [x.set, x.code]), [['primary', 0x41], ['primary', 0x62], ['primary', 0x20], ['primary', 0x31], ['primary', 0x3f]]);
});

test('umlauts are a diacritic 0x48 on the base letter, sz is G2 0x7B', () => {
  assert.deepEqual(textToGlyphs('ä'), [{ set: 'primary', code: 0x61, diacritic: 0x48 }]);
  assert.deepEqual(textToGlyphs('Ü'), [{ set: 'primary', code: 0x55, diacritic: 0x48 }]);
  assert.deepEqual(textToGlyphs('ß'), [{ set: 'supplementary', code: 0x7b }]);
});

test('other ISO 6937 accents use the G2 marks', () => {
  assert.deepEqual(textToGlyphs('é')[0], { set: 'primary', code: 0x65, diacritic: 0x42 });
  assert.deepEqual(textToGlyphs('è')[0], { set: 'primary', code: 0x65, diacritic: 0x41 });
  assert.deepEqual(textToGlyphs('ñ')[0], { set: 'primary', code: 0x6e, diacritic: 0x44 });
  assert.deepEqual(textToGlyphs('ç')[0], { set: 'primary', code: 0x63, diacritic: 0x4b });
  assert.deepEqual(textToGlyphs('č')[0], { set: 'primary', code: 0x63, diacritic: 0x4f });
  assert.deepEqual(textToGlyphs('å')[0], { set: 'primary', code: 0x61, diacritic: 0x4a });
});

test('the dollar sign and G2 symbols have their own places', () => {
  assert.deepEqual(textToGlyphs('$'), [{ set: 'supplementary', code: 0x24 }]);
  assert.deepEqual(textToGlyphs('~'), [{ set: 'primary', code: 0x20, diacritic: 0x44 }], 'tilde = G2 mark on a space');
  assert.deepEqual(textToGlyphs('£°½'), [0x23, 0x30, 0x3d].map((code) => ({ set: 'supplementary', code })));
});

test('Euro and other missing characters fall back and are reported', () => {
  assert.equal(glyphsToText(textToGlyphs('3 €')), '3 EUR');
  assert.equal(glyphsToText(textToGlyphs('a–b')), 'a-b');
  assert.equal(glyphsToText(textToGlyphs('中')), '?');
  assert.deepEqual(unmappedChars('3 €, ä, 中, €'), ['€', '中']);
});

test('text round trips through glyphs', () => {
  const samples = [
    'Größe: ÄÖÜ äöü ß',
    'Café, crème, señor, façade, češka',
    'Preis 5 $ 4 £, 20°, ½ ¾ §',
    'ABC abc XYZ 0123456789 !"#%&()*+,-./:;<=>?@[\\]^_`{|}',
  ];
  for (const s of samples) {
    assert.equal(glyphsToText(textToGlyphs(s)), s);
  }
});

test('glyphsToText: G0 quirks and non-text cells', () => {
  assert.equal(glyphsToText([{ set: 'primary', code: 0x24 }]), '¤');
  assert.equal(glyphsToText([{ set: 'primary', code: 0x7e }]), '‾');
  assert.equal(glyphsToText([{ set: 'mosaic2', code: 0x2f }]), ' ');
});

test('text with accents encodes and decodes to the same glyphs', () => {
  const text = 'Größe éèñç $ £';
  const glyphs = textToGlyphs(text);
  const doc = createDocument();
  applyOp(doc, { type: 'cells', changes: glyphs.map((glyph, i) => ({ row: 5, col: i, glyph })) });
  const { state } = decode(encode(doc).bytes);
  assert.equal(glyphsToText(state.cells[5].slice(0, glyphs.length).map((c) => c.glyph)), text);
});

test('wrapGlyphs wraps at word borders, keeps paragraphs, cuts long words', () => {
  const lines = wrapGlyphs('aaa bbb ccc\n\nddd', 7).map(glyphsToText);
  assert.deepEqual(lines, ['aaa bbb', 'ccc', '', 'ddd']);
  assert.deepEqual(wrapGlyphs('abcdefghij', 4).map(glyphsToText), ['abcd', 'efgh', 'ij']);
  // EUR takes three cells
  assert.deepEqual(wrapGlyphs('12 € 34', 6).map(glyphsToText), ['12 EUR', '34']);
});
