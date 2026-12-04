/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Screen to pixels.
 *
 * The renderer knows glyphs and colors, nothing about bytes. It draws the terminal state
 * into a 480 x 240 RGBA buffer: 40 columns of 12 dots, 24 rows of 10 dots (20 rows of 12
 * dots in the 40 x 20 format). The real picture had non-square dots; scaling to 4:3 is up
 * to the viewer.
 *
 * Layers, from the top (reference 5.1): character foreground, character background,
 * full-screen/full-row background, video. Transparent shows the layer below; video is
 * drawn in `videoColor`.
 */

import { glyphs, glyphWidth } from './glyphs.js';
import { TRANSPARENT } from './terminal.js';

/** @typedef {import('./types').TerminalState} TerminalState */
/** @typedef {import('./types').Cell} Cell */
/** @typedef {import('./types').Rgb} Rgb */
/** @typedef {import('./types').Glyph} Glyph */

export const WIDTH = 480;
export const HEIGHT = 240;

/**
 * @typedef {object} RenderOptions
 * @property {number} [time] seconds, selects the flash phase; 0 shows everything "on"
 * @property {boolean} [reveal] show concealed characters
 * @property {Rgb} [videoColor] what shows through where everything is transparent
 * @property {boolean} [cursor] draw the cursor if the page switched it on
 */

/**
 * @param {TerminalState} s
 * @param {RenderOptions} [opts]
 * @returns {Uint8ClampedArray} RGBA, WIDTH * HEIGHT * 4
 */
export function render(s, opts = {}) {
  const out = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  const cellH = Math.floor(HEIGHT / s.rows);
  const cellW = glyphWidth;
  const time = opts.time ?? 0;
  const video = opts.videoColor ?? [0, 0, 0];

  const covered = coveredCells(s);

  for (let r = 0; r < s.rows; r++) {
    for (let c = 0; c < s.cols; c++) {
      if (covered[r][c]) {
        continue;
      }
      const cell = s.cells[r][c];
      const a = cell.attr;
      const wide = (a.size === 'dw' || a.size === 'ds') && c < s.cols - 1;
      const tall = (a.size === 'dh' || a.size === 'ds') && r < s.rows - 1;
      const sx = wide ? 2 : 1;
      const sy = tall ? 2 : 1;

      // Layer a: full-row or full-screen background, or video in a window (box).
      const layerA = a.box ? null : colorOf(s, s.rowBg[r] ?? s.screenBg);
      const under = layerA ?? video;

      let fgIndex = a.fg;
      let bgIndex = a.bg;
      if (a.invert) {
        [fgIndex, bgIndex] = [bgIndex, fgIndex];
      }
      const bg = colorOf(s, bgIndex) ?? under;
      let fg = colorOf(s, fgIndex) ?? under;

      let showFg = flashOn(a.flash, a.invert, time);
      if (a.flash === 'reduced') {
        showFg = true;
        if (!flashOn('normal', a.invert, time)) {
          // Reduced intensity flash swaps to the same entry of the paired color table.
          fg = colorOf(s, fgIndex ^ 8) ?? under;
        }
      }
      if (a.conceal && !opts.reveal) {
        showFg = false;
      }

      const bitmap = glyphBitmap(s, cell.glyph, a.lined, cellW, cellH);

      for (let y = 0; y < cellH * sy; y++) {
        for (let x = 0; x < cellW * sx; x++) {
          const v = bitmap.pixel(Math.floor(x / sx), Math.floor(y / sy));
          let color = bg;
          if (bitmap.colors) {
            // Color DRCS: every dot has its own color; while the flash is "off" or the
            // character is concealed, the background shows instead (reference 3.9.6).
            color = showFg ? (colorOf(s, bitmap.colors[v] ?? 0) ?? under) : bg;
          } else if (v && showFg) {
            color = fg;
          }
          put(out, c * cellW + x, r * cellH + y, color);
        }
      }
    }
  }

  if (opts.cursor && s.cursor.visible) {
    const x0 = s.cursor.col * cellW;
    const y0 = s.cursor.row * cellH;
    for (let y = 0; y < cellH; y++) {
      for (let x = 0; x < cellW; x++) {
        const i = ((y0 + y) * WIDTH + x0 + x) * 4;
        out[i] = 255 - out[i];
        out[i + 1] = 255 - out[i + 1];
        out[i + 2] = 255 - out[i + 2];
      }
    }
  }
  return out;
}

/**
 * Which cells are hidden under an enlarged character. The origin is always the top-left
 * cell; double height covers the cell below, double width the one to the right.
 *
 * @param {TerminalState} s
 * @returns {boolean[][]}
 */
export function coveredCells(s) {
  const covered = Array.from({ length: s.rows }, () => new Array(s.cols).fill(false));
  for (let r = 0; r < s.rows; r++) {
    for (let c = 0; c < s.cols; c++) {
      if (covered[r][c]) {
        continue;
      }
      const size = s.cells[r][c].attr.size;
      const wide = (size === 'dw' || size === 'ds') && c < s.cols - 1;
      const tall = (size === 'dh' || size === 'ds') && r < s.rows - 1;
      if (wide) {
        covered[r][c + 1] = true;
      }
      if (tall) {
        covered[r + 1][c] = true;
        if (wide) {
          covered[r + 1][c + 1] = true;
        }
      }
    }
  }
  return covered;
}

/**
 * @param {TerminalState} s
 * @param {number} index
 * @returns {Rgb | null} null for transparent
 */
export function colorOf(s, index) {
  if (index === TRANSPARENT) {
    return null;
  }
  return s.colorMap[index] ?? [0, 0, 0];
}

/**
 * Is the foreground visible at this time? Normal flash: 1 Hz, half on. Fast flash: 2 Hz,
 * on for one of three phases (reference 3.5). Invert also inverts the flash clock.
 *
 * @param {import('./types').Flash} flash
 * @param {boolean} invert
 * @param {number} time
 * @returns {boolean}
 */
export function flashOn(flash, invert, time) {
  if (flash === 'steady' || time === 0) {
    return true;
  }
  const slow = Math.floor(time * 2) % 2 === 0;
  const third = Math.floor(((time % 0.5) / 0.5) * 3) + 1;
  let on;
  switch (flash) {
    case 'normal': on = slow; break;
    case 'inverted': on = !slow; break;
    case 'fast1': on = third === 1; break;
    case 'fast2': on = third === 2; break;
    case 'fast3': on = third === 3; break;
    default: on = true;
  }
  return invert ? !on : on;
}

/**
 * @typedef {object} Bitmap
 * @property {(x: number, y: number) => number} pixel 0 = background, 1 = foreground; for
 *   color DRCS the dot's color number
 * @property {number[] | null} colors for color DRCS: color map index per color number
 */

/**
 * The dots of one cell.
 *
 * @param {TerminalState} s
 * @param {Glyph} g
 * @param {boolean} lined
 * @param {number} w cell width in dots
 * @param {number} h cell height in dots
 * @returns {Bitmap}
 */
export function glyphBitmap(s, g, lined, w, h) {
  if (g.set === 'drcs') {
    const d = s.drcs[g.drcs ?? '1/40']?.glyphs[g.code];
    if (!d) {
      return { pixel: () => 0, colors: null };
    }
    // DRCS matrices other than 12 x 10 are scaled to the cell, as decoders did for the
    // 6-dot-wide sets.
    /** @type {(x: number, y: number) => number} */
    const pixel = (x, y) => d.pixels[Math.floor((y * d.height) / h)]?.[Math.floor((x * d.width) / w)] ?? 0;
    if (d.bits === 1) {
      return { pixel, colors: null };
    }
    const colors = d.bits === 2 ? s.dclut4 : d.bits === 4 ? s.dclut16 : [0, 1, 2, 3, 4, 5, 6, 7];
    return { pixel, colors };
  }
  if (g.set === 'mosaic2' && isBlockMosaic(g.code)) {
    return { pixel: mosaicFn(g.code, lined, w, h), colors: null };
  }
  const rows = fontRows(g);
  // Lining underlines text; on mosaics it selects the separated form instead (handled above).
  const underline = lined && g.set !== 'mosaic3';
  return {
    pixel: (x, y) => {
      if (underline && y === h - 1) {
        return 1;
      }
      return (rows[Math.floor((y * 10) / h)] >> (11 - x)) & 1;
    },
    colors: null,
  };
}

/**
 * Block mosaics are G1 codes 0x21-0x3F, 0x60-0x7E and the solid block 0x5F.
 *
 * @param {number} code
 */
export function isBlockMosaic(code) {
  return (code >= 0x21 && code <= 0x3f) || (code >= 0x60 && code <= 0x7e) || code === 0x5f;
}

/**
 * Sextants of a block mosaic code (reference 4.4): bit 0 top-left, 1 top-right, 2 middle-left,
 * 3 middle-right, 4 bottom-left, 6 bottom-right.
 *
 * @param {number} code
 * @returns {boolean[]} [TL, TR, ML, MR, BL, BR]
 */
export function sextants(code) {
  if (code === 0x5f) {
    return [true, true, true, true, true, true];
  }
  return [code & 1, code & 2, code & 4, code & 8, code & 0x10, code & 0x40].map(Boolean);
}

/**
 * Draw a block mosaic from its sextants. "Lined" mosaics use the separated form, with a gap
 * on the left and bottom edge of each block (reference 4.4); the gap width is not specified,
 * we use one dot.
 *
 * @param {number} code
 * @param {boolean} separated
 * @param {number} w
 * @param {number} h
 * @returns {(x: number, y: number) => number}
 */
function mosaicFn(code, separated, w, h) {
  const bits = sextants(code);
  const colEdge = w / 2;
  const rowEdges = [Math.round(h / 3), Math.round((2 * h) / 3), h];
  return (x, y) => {
    const col = x < colEdge ? 0 : 1;
    const row = y < rowEdges[0] ? 0 : y < rowEdges[1] ? 1 : 2;
    if (!bits[row * 2 + col]) {
      return 0;
    }
    if (separated) {
      const left = col === 0 ? 0 : colEdge;
      const bottom = rowEdges[row] - 1;
      if (x === left || y === bottom) {
        return 0;
      }
    }
    return 1;
  };
}

/**
 * Rows of a font glyph, with a diacritical mark merged in.
 *
 * @param {Glyph} g
 * @returns {number[]}
 */
function fontRows(g) {
  const set = g.set === 'greek' ? 'primary' : g.set;
  /** @type {Record<string, number[][]>} */
  const font = /** @type {any} */ (glyphs);
  const table = font[set] ?? font.primary;
  const base = table[(g.code & 0x7f) - 0x20] ?? table[0];
  if (!g.diacritic) {
    return base;
  }
  const mark = font.supplementary[g.diacritic - 0x20];
  return base.map((row, i) => row | (mark[i] ?? 0));
}

/**
 * @param {Uint8ClampedArray} out
 * @param {number} x
 * @param {number} y
 * @param {Rgb} rgb
 */
function put(out, x, y, rgb) {
  if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT) {
    return;
  }
  const i = (y * WIDTH + x) * 4;
  out[i] = rgb[0];
  out[i + 1] = rgb[1];
  out[i + 2] = rgb[2];
  out[i + 3] = 255;
}
