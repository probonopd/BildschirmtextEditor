/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The two-way link between cells and tokens: given a cell or a token, which cells and
 * tokens belong to it.
 */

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
        h.tokens.set(cellData.glyphToken, 'glyph');
      }
      for (const t of Object.values(cellData.attrTokens)) {
        if (t !== undefined && t >= 0 && !h.tokens.has(t)) {
          h.tokens.set(t, 'attr');
        }
      }
    }
  }
  if (token !== null && doc.traces[token]) {
    h.tokens.set(token, 'glyph');
    for (const [r, c] of doc.traces[token].cells) {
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
