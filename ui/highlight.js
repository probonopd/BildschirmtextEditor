/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The two-way link between cells and tokens: given a cell or a token, which cells and
 * tokens belong to it.
 */

import { coveredCells } from '../core/render.js';
import { composingTokens, composedInto } from './text-run.js';

/**
 * @typedef {object} Highlight
 * @property {Set<number>} cells keys from cellKey()
 * @property {Map<number, 'glyph' | 'attr'>} tokens token index to its role for the cell
 */

/**
 * @param {number} r
 * @param {number} c
 */
export function cellKey(r, c) {
  return r * 1000 + c;
}

/** @returns {Highlight} */
export function emptyHighlight() {
  return { cells: new Set(), tokens: new Map() };
}

/**
 * @param {import('./model.js').Doc} doc
 * @param {import('../core/types').TerminalState} state
 * @param {[number, number] | null} cell
 * @param {number | null} token
 * @returns {Highlight}
 */
export function computeHighlight(doc, state, cell, token) {
  const h = emptyHighlight();
  if (cell) {
    const [r, c] = cell;
    const cellData = state.cells[r]?.[c];
    h.cells.add(cellKey(r, c));
    if (cellData) {
      if (cellData.glyphToken >= 0) {
        for (const k of glyphUnits(doc, cellData.glyphToken)) {
          h.tokens.set(k, 'glyph');
        }
      }
      for (const t of Object.values(cellData.attrTokens)) {
        if (t !== undefined && t >= 0 && !h.tokens.has(t)) {
          h.tokens.set(t, 'attr');
        }
      }
    }
  }
  if (token !== null && doc.traces[token]) {
    // A shift or a mark before a letter has no cell of its own: it stands for the letter's.
    const owner = composedInto(doc, token);
    for (const k of glyphUnits(doc, owner)) {
      h.tokens.set(k, 'glyph');
    }
    h.tokens.set(token, 'glyph');
    for (const [r, c] of doc.traces[owner].cells) {
      if (c < 0) {
        for (let col = 0; col < state.cols; col++) {
          h.cells.add(cellKey(r, col));
        }
      } else {
        h.cells.add(cellKey(r, c));
      }
    }
  }
  return h;
}

/**
 * The tokens that together draw what token i drew: a letter with a mark is the shift, the
 * mark and the letter.
 *
 * @param {import('./model.js').Doc} doc
 * @param {number} i
 * @returns {number[]}
 */
function glyphUnits(doc, i) {
  return doc.tokens[i].kind === 'char' ? composingTokens(doc, i) : [i];
}

/**
 * The cell that holds an enlarged character when the pointer is over one of the cells it
 * covers. Its origin is the top left cell, so the candidates are the left neighbor, the one
 * above and the one above to the left.
 *
 * @param {Pick<import('../core/types').TerminalState, 'rows' | 'cols' | 'cells'>} s
 * @param {[number, number]} cell
 * @returns {[number, number]}
 */
export function originCell(s, cell) {
  const [r, c] = cell;
  const covered = coveredCells(/** @type {import('../core/types').TerminalState} */ (s));
  if (!covered[r]?.[c]) {
    return cell;
  }
  for (const [dr, dc] of [[0, -1], [-1, 0], [-1, -1]]) {
    const rr = r + dr;
    const cc = c + dc;
    if (rr < 0 || cc < 0 || covered[rr][cc]) {
      continue;
    }
    const size = s.cells[rr][cc].attr.size;
    const wide = (size === 'dw' || size === 'ds') && cc < s.cols - 1;
    const tall = (size === 'dh' || size === 'ds') && rr < s.rows - 1;
    if ((dc === 0 || wide) && (dr === 0 || tall)) {
      return [rr, cc];
    }
  }
  return cell;
}
