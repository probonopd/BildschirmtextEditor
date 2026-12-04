/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 *
 * Renders every glyph of every set to docs/images/font-xcept.png so a human can
 * check the font by eye. Usage: node tools/font/contact-sheet.mjs
 * Includes a minimal PNG encoder, to stay free of npm dependencies.
 */
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { glyphs, glyphWidth, glyphHeight } from '../../core/glyphs.js';

const SCALE = 2;
const COLS = 16; // one row per high nibble of the code, like a code table
const PAD = 2;
const LABEL = 8; // column reserved for the row label, in pixels
const cellW = glyphWidth * SCALE + PAD;
const cellH = glyphHeight * SCALE + PAD;
const setNames = /** @type {const} */ (['primary', 'mosaic2', 'supplementary', 'mosaic3']);
const rowsPerSet = 96 / COLS;
const gap = 6;
const width = LABEL * 2 + COLS * cellW;
const height = setNames.length * (rowsPerSet * cellH + gap) + gap;

const BG = [255, 255, 255];
const GRID = [200, 200, 200];
const INK = [0, 0, 0];
const px = new Uint8Array(width * height * 3);
for (let i = 0; i < width * height; i++) {
  px.set(BG, i * 3);
}
/** @param {number} x @param {number} y @param {number[]} c */
const put = (x, y, c) => px.set(c, (y * width + x) * 3);

// Tiny 3x5 hex digits for the row labels (the high nibble of the code).
const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001'];

setNames.forEach((name, s) => {
  const top = gap + s * (rowsPerSet * cellH + gap);
  for (let i = 0; i < 96; i++) {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const ox = LABEL + col * cellW;
    const oy = top + row * cellH;
    for (let x = 0; x < cellW; x++) {
      put(ox + x, oy + cellH - 1, GRID);
    }
    for (let y = 0; y < cellH; y++) {
      put(ox + cellW - 1, oy + y, GRID);
    }
    glyphs[name][i].forEach((bits, y) => {
      for (let x = 0; x < glyphWidth; x++) {
        if ((bits >> (glyphWidth - 1 - x)) & 1) {
          for (let dy = 0; dy < SCALE; dy++) {
            for (let dx = 0; dx < SCALE; dx++) {
              put(ox + x * SCALE + dx, oy + y * SCALE + dy, INK);
            }
          }
        }
      }
    });
  }
  // Row labels: high nibble of the code (2..7), one per row; set boundary is the gap.
  for (let row = 0; row < rowsPerSet; row++) {
    const d = DIGITS[row + 2];
    for (let k = 0; k < 15; k++) {
      if (d[k] === '1') {
        put(2 + (k % 3), top + row * cellH + 6 + Math.floor(k / 3), INK);
      }
    }
  }
});

/** @param {Uint8Array} buf @returns {number} */
function crc32(buf) {
  let c = ~0;
  for (const b of buf) {
    c ^= b;
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return ~c >>> 0;
}
/** @param {string} type @param {Uint8Array} data */
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  out.set(data, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
const raw = Buffer.alloc((width * 3 + 1) * height); // filter byte 0 per scanline
for (let y = 0; y < height; y++) {
  raw.set(px.subarray(y * width * 3, (y + 1) * width * 3), y * (width * 3 + 1) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(width, 0);
ihdr.writeUInt32BE(height, 4);
ihdr.set([8, 2, 0, 0, 0], 8); // 8 bit, RGB
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw)),
  chunk('IEND', new Uint8Array(0)),
]);
writeFileSync(fileURLToPath(new URL('../../docs/images/font-xcept.png', import.meta.url)), png);
