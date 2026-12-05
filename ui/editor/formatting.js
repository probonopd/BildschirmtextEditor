/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Formatting shared by the formatting bar and the side panels: which attributes of
 * a cell the bar shows, and how a change of one attribute reaches the selection and the
 * attributes of the next typed or drawn cell. Only the last two functions touch the session.
 */

import { cellsIn, PAINTABLE } from './ops.js';

/** @typedef {import('../../core/types').PageDocument} PageDocument */
/** @typedef {import('../../core/types').Attributes} Attributes */
/** @typedef {import('../../core/types').Glyph} Glyph */
/** @typedef {import('../../core/types').EditOp} EditOp */
/** @typedef {import('./ops.js').Rect} Rect */
/** @typedef {import('./session.js').Session} Session */

/** The attributes the bar edits: everything the text written next carries. */
export const BAR_ATTRIBUTES = /** @type {const} */ (['fg', 'bg', 'size', 'flash', 'lined', 'invert', 'conceal', 'box']);

/** @typedef {Partial<Pick<Attributes, typeof BAR_ATTRIBUTES[number]>>} FormatPatch */

/**
 * One undo step that sets the same attributes on every cell of a rectangle.
 *
 * @param {PageDocument} doc
 * @param {Rect} rect
 * @param {FormatPatch} patch
 * @returns {EditOp}
 */
export function formatOp(doc, rect, patch) {
  return { type: 'cells', changes: cellsIn(doc, rect).map(([row, col]) => ({ row, col, attr: { ...patch } })) };
}

/**
 * What the bar shows for a cell: its paintable attributes and glyph, or null off the page.
 *
 * @param {PageDocument} doc
 * @param {[number, number] | null} pos
 * @returns {(Pick<Attributes, typeof PAINTABLE[number]> & {glyph: Glyph}) | null}
 */
export function cellFormat(doc, pos) {
  const cell = pos ? doc.cells[pos[0]]?.[pos[1]] : undefined;
  if (!cell) {
    return null;
  }
  const { fg, bg, size, flash, lined, invert, conceal, box } = cell.attr;
  return { fg, bg, size, flash, lined, invert, conceal, box, glyph: { ...cell.glyph } };
}

/**
 * Change one or more attributes like a word processor: the selected cells get them as one
 * undo step, and they become the attributes of what is typed or drawn next, which is the
 * state the side panels show.
 *
 * @param {Session} session
 * @param {FormatPatch} patch
 */
export function applyFormat(session, patch) {
  const selection = session.ed.get().selection;
  if (selection) {
    session.apply(formatOp(session.doc, selection, patch));
  }
  session.ed.set(patch);
}

/**
 * Make the attributes (and optionally the glyph) of a cell the current ones, so the bar
 * and the panels follow the text cursor. Not used while typing: the cursor then moves on
 * to a blank cell and would reset what the user chose.
 *
 * @param {Session} session
 * @param {[number, number] | null} pos
 * @param {boolean} [withGlyph]
 */
export function adoptCell(session, pos, withGlyph = true) {
  const format = cellFormat(session.doc, pos);
  if (format) {
    session.ed.set(withGlyph ? format : { ...format, glyph: session.ed.get().glyph });
  }
}

/**
 * The character set the bar and the Characters panel show for a glyph. An isolated accent
 * is a space with a mark, but it is picked from the supplementary set, so that is its set.
 *
 * @param {Glyph} glyph
 * @returns {string}
 */
export function charsetOf(glyph) {
  return glyph.diacritic ? 'supplementary' : glyph.set;
}

/**
 * The glyph the character set menu selects when a set is chosen: the first one the
 * Characters panel lists for it, or null for a custom set that has no characters yet.
 *
 * @param {PageDocument} doc
 * @param {string} set
 * @returns {Glyph | null}
 */
export function firstGlyphOf(doc, set) {
  if (set === 'drcs') {
    for (const [key, drcs] of Object.entries(doc.drcs)) {
      const code = Object.keys(drcs.glyphs).map(Number).sort((a, b) => a - b)[0];
      if (code !== undefined) {
        return { set: 'drcs', code, drcs: key };
      }
    }
    return null;
  }
  return { set: /** @type {Glyph['set']} */ (set), code: set === 'supplementary' ? 0x21 : 0x20 };
}
