/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file What makes two pages "the same page".
 *
 * The encoder may write a page in many different ways (docs/design/core.md, decision 3).
 * Its output counts as correct when the decoded result looks the same as the document,
 * as defined here. Everything that compares pages uses this module: the encoder's
 * self-check, the round-trip tests and the editor's "unchanged" detection.
 *
 * "Looks the same" ignores what cannot be seen:
 * - cells hidden under an enlarged character;
 * - the foreground color, flash and conceal state of a blank cell (a space shows only its
 *   background) unless it is underlined or inverted, where the foreground does show;
 * - the difference between the space of G0 and the space of any other set.
 */

import { coveredCells, isBlockMosaic } from './render.js';
import { TRANSPARENT } from './terminal.js';

/** @typedef {import('./types').Displayable} Displayable */
/** @typedef {import('./types').DocCell} DocCell */
/** @typedef {import('./types').Glyph} Glyph */

/**
 * @param {Glyph} g
 * @returns {boolean}
 */
export function isBlank(g) {
  // A diacritical mark on a space is the mark on its own (reference 4.3), not a blank.
  if (g.code === 0x20 && g.set !== 'drcs' && !g.diacritic) {
    return true;
  }
  return false;
}

/**
 * A string that is equal for two cells exactly when they look the same.
 *
 * @param {DocCell} cell
 * @returns {string}
 */
export function visualKey(cell) {
  const { glyph: g, attr: a } = cell;
  const blank = isBlank(g);
  const fgMatters = !blank || a.lined || a.invert;
  const glyphKey = blank ? 'sp' : `${g.set}:${g.code}:${g.diacritic ?? 0}:${g.drcs ?? ''}`;
  return [
    glyphKey,
    fgMatters ? a.fg : '-',
    a.bg,
    a.size,
    fgMatters ? a.flash : '-',
    fgMatters ? a.conceal : '-',
    // Lining shows on text and mosaics only through the glyph itself.
    fgMatters ? a.lined : '-',
    a.invert,
    a.box,
    a.protected,
    a.marked,
  ].join('|');
}

/**
 * The cell with sizes that cannot take effect at its position reduced: double height does
 * nothing on the last row, double width nothing in the last column (reference 3.3), so
 * such cells look like normal-sized ones.
 *
 * @param {Displayable} page
 * @param {number} r
 * @param {number} c
 * @returns {DocCell}
 */
export function effectiveCell(page, r, c) {
  const cell = page.cells[r][c];
  const size = cell.attr.size;
  const tall = (size === 'dh' || size === 'ds') && r < page.rows - 1;
  const wide = (size === 'dw' || size === 'ds') && c < page.cols - 1;
  const effective = tall && wide ? 'ds' : tall ? 'dh' : wide ? 'dw' : 'normal';
  if (effective === size) {
    return cell;
  }
  return { glyph: cell.glyph, attr: { ...cell.attr, size: effective } };
}

/**
 * @typedef {object} Difference
 * @property {string} what
 * @property {number} [row]
 * @property {number} [col]
 * @property {string} [expected]
 * @property {string} [actual]
 */

/**
 * Compare two displayable pages. Returns the first difference, or null if they look the
 * same.
 *
 * @param {Displayable} a expected
 * @param {Displayable} b actual
 * @returns {Difference | null}
 */
export function firstDifference(a, b) {
  if (a.rows !== b.rows || a.cols !== b.cols) {
    return { what: 'format', expected: `${a.cols}x${a.rows}`, actual: `${b.cols}x${b.rows}` };
  }
  if (a.screenBg !== b.screenBg) {
    return { what: 'screen background', expected: String(a.screenBg), actual: String(b.screenBg) };
  }
  for (let r = 0; r < a.rows; r++) {
    const ra = a.rowBg[r] ?? a.screenBg;
    const rb = b.rowBg[r] ?? b.screenBg;
    if (ra !== rb) {
      return { what: 'row background', row: r, expected: String(ra), actual: String(rb) };
    }
  }
  for (let i = 16; i < 32; i++) {
    const ca = quantize(a.colorMap[i]);
    const cb = quantize(b.colorMap[i]);
    if (ca !== cb) {
      return { what: `color ${i}`, expected: ca, actual: cb };
    }
  }
  const covered = coveredCells(a);
  const coveredB = coveredCells(b);
  for (let r = 0; r < a.rows; r++) {
    for (let c = 0; c < a.cols; c++) {
      if (covered[r][c] !== coveredB[r][c]) {
        return { what: 'covered', row: r, col: c, expected: String(covered[r][c]), actual: String(coveredB[r][c]) };
      }
      if (covered[r][c]) {
        continue;
      }
      const ka = visualKey(effectiveCell(a, r, c));
      const kb = visualKey(effectiveCell(b, r, c));
      if (ka !== kb) {
        return { what: 'cell', row: r, col: c, expected: ka, actual: kb };
      }
      const ga = a.cells[r][c].glyph;
      if (ga.set === 'drcs') {
        const da = JSON.stringify(a.drcs[ga.drcs ?? '1/40']?.glyphs[ga.code] ?? null);
        const db = JSON.stringify(b.drcs[ga.drcs ?? '1/40']?.glyphs[ga.code] ?? null);
        if (da !== db) {
          return { what: 'drcs glyph', row: r, col: c, expected: da, actual: db };
        }
      }
    }
  }
  return null;
}

/**
 * @param {Displayable} a
 * @param {Displayable} b
 * @returns {boolean}
 */
export function looksSame(a, b) {
  return firstDifference(a, b) === null;
}

/**
 * A page can only define colors with 4 bits per channel (reference 3.9.7), so colors are
 * compared at that precision.
 *
 * @param {import('./types').Rgb | undefined} rgb
 * @returns {string}
 */
export function quantize(rgb) {
  if (!rgb) {
    return '-';
  }
  return rgb.map((v) => Math.round(v / 17).toString(16)).join('');
}

/**
 * Is this glyph a block mosaic (sextant graphic)?
 *
 * @param {Glyph} g
 */
export function isMosaicGlyph(g) {
  return g.set === 'mosaic2' && isBlockMosaic(g.code);
}

/**
 * Does a cell let the layer below show through (transparent background)?
 *
 * @param {DocCell} cell
 */
export function hasTransparentBackground(cell) {
  return cell.attr.bg === TRANSPARENT;
}
