/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 *
 * Generates core/glyphs-xcept.js from third_party/xcept/rawfont.c.
 * Usage: node tools/font/xcept-to-js.mjs
 *
 * The output is a pure function of the input file (no dates, no ordering
 * surprises), so regenerating gives a byte-identical file.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../../', import.meta.url);
const src = readFileSync(new URL('third_party/xcept/rawfont.c', root), 'utf8');
const license = readFileSync(new URL('third_party/xcept/LICENSE', root), 'utf8').trimEnd();

// Order of the sets in the C array (see the comments in rawfont.c).
const SETS = ['primary', 'mosaic2', 'supplementary', 'mosaic3'];
const GLYPHS = 96;
// XCept stores 12 rows of two bytes; rows 10 and 11 are empty in every glyph, and
// the real terminal cell is 10 rows high, so we keep rows 0-9.
const RAW_ROWS = 12;
const ROWS = 10;

// Strip comments first: the "0x20" labels would otherwise be read as numbers.
const body = src.slice(src.indexOf('raw_font[]')).replace(/\/\*[\s\S]*?\*\//g, '');
const bytes = (body.match(/\b\d+\b/g) ?? []).map(Number);
if (bytes.length !== SETS.length * GLYPHS * RAW_ROWS * 2) {
  throw new Error(`unexpected raw font size ${bytes.length}`);
}

/** @param {number} set @param {number} glyph @returns {number[]} */
function decode(set, glyph) {
  const rows = [];
  for (let r = 0; r < RAW_ROWS; r++) {
    const o = (set * GLYPHS + glyph) * RAW_ROWS * 2 + r * 2;
    // Each byte holds 6 pixels (bit 5 = leftmost); the first byte is the left
    // half of the 12 pixel row, the second byte the right half.
    const value = (bytes[o] << 6) | bytes[o + 1];
    if (r < ROWS) {
      rows.push(value);
    } else if (value !== 0) {
      throw new Error('non-empty dropped row');
    }
  }
  return rows;
}

let out = `/*
 * GENERATED FILE - do not edit. Run: node tools/font/xcept-to-js.mjs
 *
 * Source: third_party/xcept/rawfont.c (XCept BTX decoder, font extracted from the
 * ROM of the Siemens/Commodore "Universal Btx Decoder" cartridge for the C64).
 * This data is derived from that font and is under its license:
 *
${license.split('\n').map((l) => (' * ' + l).trimEnd()).join('\n')}
 *
 * Layout: each set has 96 glyphs (code 0x20-0x7F, index = code - 0x20). A glyph is
 * 10 rows, top to bottom; a row is a 12-bit integer, bit 11 = leftmost pixel.
 * Sets: primary = G0, mosaic2 = G1 (stored in XCept, not generated),
 * supplementary = G2 (0x41-0x4F are non-spacing diacritics), mosaic3 = G3.
 */

/** @typedef {number[][]} GlyphSet 96 glyphs of 10 row bitmasks each */

export const glyphWidth = 12;
export const glyphHeight = 10;

export const glyphs = {
`;
SETS.forEach((name, s) => {
  out += `  /** @type {GlyphSet} */\n  ${name}: [\n`;
  for (let g = 0; g < GLYPHS; g++) {
    const code = (0x20 + g).toString(16).toUpperCase();
    out += `    [${decode(s, g).join(', ')}], // 0x${code}\n`;
  }
  out += '  ],\n';
});
out += '};\n';

writeFileSync(fileURLToPath(new URL('core/glyphs-xcept.js', root)), out);
