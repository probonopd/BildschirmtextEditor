/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Builders for cell edit operations: what the tools want to change, as plain data.
 * Nothing here touches the document; the session applies the result, so every builder can
 * be tested without a browser.
 */

import { defaultAttributes, spaceGlyph } from '../../core/terminal.js';

/** @typedef {import('../../core/types').PageDocument} PageDocument */
/** @typedef {import('../../core/types').Glyph} Glyph */
/** @typedef {import('../../core/types').Attributes} Attributes */
/** @typedef {import('../../core/types').DocCell} DocCell */
/** @typedef {import('../../core/types').EditOp} EditOp */
/** @typedef {Extract<EditOp, {type: 'cells'}>['changes'][number]} CellChange */

/**
 * @typedef {object} Rect
 * @property {number} r0 first row
 * @property {number} c0 first column
 * @property {number} r1 last row, inclusive
 * @property {number} c1 last column, inclusive
 */

/** Attributes a tool can paint (marked and protected belong to the page's interactive layer). */
export const PAINTABLE = /** @type {const} */ (['fg', 'bg', 'size', 'flash', 'lined', 'invert', 'conceal', 'box']);

/**
 * @param {[number, number]} a
 * @param {[number, number]} b
 * @returns {Rect}
 */
export function rectOf(a, b) {
  return { r0: Math.min(a[0], b[0]), c0: Math.min(a[1], b[1]), r1: Math.max(a[0], b[0]), c1: Math.max(a[1], b[1]) };
}

/**
 * The attributes the user has selected, as a full record.
 *
 * @param {Pick<Attributes, typeof PAINTABLE[number]>} p
 * @returns {Attributes}
 */
export function attributesFrom(p) {
  return { ...defaultAttributes(), fg: p.fg, bg: p.bg, size: p.size, flash: p.flash, lined: p.lined, invert: p.invert, conceal: p.conceal, box: p.box };
}

/**
 * @param {Attributes} a
 * @returns {Partial<Attributes>} only the paintable fields
 */
export function paintable(a) {
  /** @type {Record<string, unknown>} */
  const out = {};
  for (const k of PAINTABLE) {
    out[k] = a[k];
  }
  return /** @type {Partial<Attributes>} */ (out);
}

/**
 * Cells a rectangle covers, clipped to the page.
 *
 * @param {PageDocument} doc
 * @param {Rect} rect
 * @returns {[number, number][]}
 */
export function cellsIn(doc, rect) {
  /** @type {[number, number][]} */
  const out = [];
  for (let r = Math.max(0, rect.r0); r <= Math.min(doc.rows - 1, rect.r1); r++) {
    for (let c = Math.max(0, rect.c0); c <= Math.min(doc.cols - 1, rect.c1); c++) {
      out.push([r, c]);
    }
  }
  return out;
}

/**
 * Fill a rectangle: with blanks in the background color (fill = null), or with a glyph.
 *
 * @param {PageDocument} doc
 * @param {Rect} rect
 * @param {Glyph | null} glyph
 * @param {Attributes} attr
 * @returns {CellChange[]}
 */
export function fillChanges(doc, rect, glyph, attr) {
  return cellsIn(doc, rect).map(([row, col]) => ({
    row,
    col,
    glyph: glyph ? { ...glyph } : spaceGlyph(),
    attr: glyph ? paintable(attr) : { ...paintable(attr), size: 'normal', lined: false, invert: false, conceal: false, flash: 'steady' },
  }));
}

/**
 * Blank cells with default attributes.
 *
 * @param {PageDocument} doc
 * @param {Rect} rect
 * @returns {CellChange[]}
 */
export function clearChanges(doc, rect) {
  return cellsIn(doc, rect).map(([row, col]) => ({ row, col, glyph: spaceGlyph(), attr: defaultAttributes() }));
}

/**
 * Apply only the attributes the user checked.
 *
 * @param {PageDocument} doc
 * @param {[number, number][]} cells
 * @param {Attributes} attr
 * @param {Record<string, boolean>} flags which attribute classes to apply
 * @returns {CellChange[]}
 */
export function brushChanges(doc, cells, attr, flags) {
  /** @type {Record<string, unknown>} */
  const patch = {};
  for (const k of PAINTABLE) {
    if (flags[k]) {
      patch[k] = attr[k];
    }
  }
  return cells
    .filter(([r, c]) => r >= 0 && c >= 0 && r < doc.rows && c < doc.cols)
    .map(([row, col]) => ({ row, col, attr: /** @type {Partial<Attributes>} */ (patch) }));
}

/**
 * @param {PageDocument} doc
 * @param {Rect} rect
 * @returns {DocCell[][]} a deep copy
 */
export function copyRegion(doc, rect) {
  /** @type {DocCell[][]} */
  const out = [];
  for (let r = rect.r0; r <= rect.r1; r++) {
    /** @type {DocCell[]} */
    const row = [];
    for (let c = rect.c0; c <= rect.c1; c++) {
      const cell = doc.cells[r]?.[c];
      row.push(cell ? { glyph: { ...cell.glyph }, attr: { ...cell.attr } } : { glyph: spaceGlyph(), attr: defaultAttributes() });
    }
    out.push(row);
  }
  return out;
}

/**
 * @param {PageDocument} doc
 * @param {DocCell[][]} clip
 * @param {number} row top-left target
 * @param {number} col
 * @returns {CellChange[]}
 */
export function pasteChanges(doc, clip, row, col) {
  /** @type {CellChange[]} */
  const out = [];
  clip.forEach((cells, dr) => {
    cells.forEach((cell, dc) => {
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && c >= 0 && r < doc.rows && c < doc.cols) {
        out.push({ row: r, col: c, glyph: { ...cell.glyph }, attr: { ...cell.attr } });
      }
    });
  });
  return out;
}

/**
 * Where the cursor goes after a character was typed: a double-width character covers the
 * next cell as well.
 *
 * @param {Attributes['size']} size
 * @returns {number}
 */
export function advanceFor(size) {
  return size === 'dw' || size === 'ds' ? 2 : 1;
}
