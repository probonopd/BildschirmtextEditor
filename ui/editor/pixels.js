/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Drawing in mosaic pixels: the 2 x 3 sextants of a cell form a grid of 80 x 72
 * pixels on a 40 x 24 page. Pure functions; the pencil tool only feeds them mouse positions.
 */

import { sextants, codeFromSextants, sextantIndex } from '../../core/mosaic.js';
import { spaceGlyph } from '../../core/terminal.js';
import { isBlank } from '../../core/screen.js';

/** @typedef {import('../../core/types').PageDocument} PageDocument */
/** @typedef {import('../../core/types').EditOp} EditOp */
/** @typedef {Extract<EditOp, {type: 'cells'}>['changes'][number]} CellChange */

/**
 * Every pixel on the straight line between two pixels, both ends included (Bresenham).
 * Interpolating keeps a fast mouse stroke connected: pointer events only arrive every few
 * pixels.
 *
 * @param {number} x0
 * @param {number} y0
 * @param {number} x1
 * @param {number} y1
 * @returns {[number, number][]}
 */
export function linePixels(x0, y0, x1, y1) {
  /** @type {[number, number][]} */
  const out = [];
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    out.push([x, y]);
    if (x === x1 && y === y1) {
      return out;
    }
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

/**
 * The six sextants of a cell, or null when the cell holds something that is not a block
 * mosaic (text, smooth mosaics, custom characters).
 *
 * @param {import('../../core/types').DocCell} cell
 * @returns {boolean[] | null}
 */
export function cellSextants(cell) {
  const g = cell.glyph;
  if (isBlank(g) && !g.diacritic) {
    return [false, false, false, false, false, false];
  }
  if (g.set === 'mosaic2' && ((g.code >= 0x21 && g.code <= 0x3f) || (g.code >= 0x60 && g.code <= 0x7e) || g.code === 0x5f)) {
    return sextants(g.code);
  }
  return null;
}

/**
 * Cell changes that set or clear mosaic pixels. A cell holds one foreground color, so
 * drawing in another color recolors the whole cell: that is the format's limit, not the
 * tool's. Setting a pixel on a text cell replaces the text; clearing pixels never touches
 * non-mosaic cells.
 *
 * @param {PageDocument} doc
 * @param {[number, number][]} points mosaic pixels (x 0..cols*2-1, y 0..rows*3-1)
 * @param {boolean} on
 * @param {number} fg foreground color for cells that receive pixels
 * @returns {CellChange[]}
 */
export function pixelChanges(doc, points, on, fg) {
  /** @type {Map<number, boolean[]>} */
  const bitsOf = new Map();
  for (const [x, y] of points) {
    if (x < 0 || y < 0 || x >= doc.cols * 2 || y >= doc.rows * 3) {
      continue;
    }
    const row = Math.floor(y / 3);
    const col = Math.floor(x / 2);
    const key = row * doc.cols + col;
    let bits = bitsOf.get(key);
    if (!bits) {
      bits = cellSextants(doc.cells[row][col]) ?? (on ? [false, false, false, false, false, false] : undefined);
      if (!bits) {
        continue;
      }
      bits = [...bits];
      bitsOf.set(key, bits);
    }
    bits[sextantIndex(x % 2, y % 3)] = on;
  }
  /** @type {CellChange[]} */
  const changes = [];
  for (const [key, bits] of bitsOf) {
    const row = Math.floor(key / doc.cols);
    const col = key % doc.cols;
    const cell = doc.cells[row][col];
    const code = codeFromSextants(bits);
    const glyph = code === null ? spaceGlyph() : { set: /** @type {const} */ ('mosaic2'), code };
    const sameGlyph = cell.glyph.set === glyph.set && cell.glyph.code === glyph.code && !cell.glyph.diacritic;
    const recolor = code !== null && cell.attr.fg !== fg;
    if (sameGlyph && !recolor) {
      continue;
    }
    changes.push(recolor || code !== null ? { row, col, glyph, attr: { fg } } : { row, col, glyph });
  }
  return changes;
}
