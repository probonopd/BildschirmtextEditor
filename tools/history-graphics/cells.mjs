/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Draw in mosaic pixels (2 x 3 per cell) and turn the drawing into Btx cells, for
 * graphics that are built directly instead of converted from a picture: the title
 * lettering and the timeline bar.
 *
 * Every cell can show two colors. When a drawing puts more into one cell, the two most
 * frequent colors win, as in a real mosaic editor.
 */

import { codeFromSextants } from '../../core/mosaic.js';

/** Color of a pixel that was not drawn: the page color shows through. */
export const NONE = -1;
const TRANSPARENT = 8;

/** @typedef {{row: number, col: number, glyph: import('../../core/types').Glyph, attr: Partial<import('../../core/types').Attributes>}} CellChange */

/** 5 x 7 capital and small letters for the title lettering; 1 = pixel. */
const FONT = {
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  t: ['01000', '01000', '11110', '01000', '01000', '01001', '00110'],
  x: ['00000', '00000', '10001', '01010', '00100', '01010', '10001'],
};

export class MosaicCanvas {
  /**
   * @param {number} cols
   * @param {number} rows
   */
  constructor(cols, rows) {
    this.cols = cols;
    this.rows = rows;
    this.width = cols * 2;
    this.height = rows * 3;
    this.px = new Int8Array(this.width * this.height).fill(NONE);
  }

  /**
   * @param {number} x
   * @param {number} y
   * @param {number} color
   */
  set(x, y, color) {
    if (x >= 0 && y >= 0 && x < this.width && y < this.height) {
      this.px[y * this.width + x] = color;
    }
  }

  /** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} color */
  rect(x, y, w, h, color) {
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        this.set(x + i, y + j, color);
      }
    }
  }

  /** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} color */
  frame(x, y, w, h, color) {
    this.rect(x, y, w, 1, color);
    this.rect(x, y + h - 1, w, 1, color);
    this.rect(x, y, 1, h, color);
    this.rect(x + w - 1, y, 1, h, color);
  }

  /**
   * A letter of the 5 x 7 font, every font pixel drawn sx x sy pixels large.
   *
   * @param {'B' | 't' | 'x'} ch
   * @param {number} x
   * @param {number} y
   * @param {number} sx
   * @param {number} sy
   * @param {number} color
   * @returns {number} width in pixels
   */
  letter(ch, x, y, sx, sy, color) {
    FONT[ch].forEach((line, j) => {
      [...line].forEach((bit, i) => {
        if (bit === '1') {
          this.rect(x + i * sx, y + j * sy, sx, sy, color);
        }
      });
    });
    return 5 * sx;
  }

  /**
   * The cells of the drawing.
   *
   * @param {number} row first row, 0-based
   * @param {number} col first column, 0-based
   * @returns {CellChange[]}
   */
  cells(row, col) {
    /** @type {CellChange[]} */
    const out = [];
    for (let cy = 0; cy < this.rows; cy++) {
      for (let cx = 0; cx < this.cols; cx++) {
        /** @type {number[]} */
        const six = [];
        for (let k = 0; k < 6; k++) {
          six.push(this.px[(cy * 3 + Math.floor(k / 2)) * this.width + cx * 2 + (k % 2)]);
        }
        if (six.every((c) => c === NONE)) {
          continue;
        }
        /** @type {Map<number, number>} */
        const count = new Map();
        for (const c of six) {
          count.set(c, (count.get(c) ?? 0) + 1);
        }
        const ranked = [...count.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([c]) => c);
        // A cell with only one drawn color keeps the page color as its other color.
        const fg = ranked[0] === NONE ? ranked[1] : ranked[0];
        const bg = ranked.length === 1 ? NONE : ranked.find((c) => c !== fg) ?? NONE;
        const on = six.map((c) => c === fg);
        const code = codeFromSextants(on) ?? 0x20;
        out.push({ row: row + cy, col: col + cx, glyph: { set: 'mosaic2', code }, attr: { fg, bg: bg === NONE ? TRANSPARENT : bg } });
      }
    }
    return out;
  }
}
