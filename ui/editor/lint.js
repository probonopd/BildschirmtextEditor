/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Editor-side warnings that the encoder does not raise because the page is still
 * valid: things that will surprise the person who made them.
 */

import { isBlank } from '../../core/screen.js';

/** @typedef {import('../../core/types').PageDocument} PageDocument */
/** @typedef {import('../../core/types').Problem} Problem */

/**
 * @param {PageDocument} doc
 * @returns {Problem[]}
 */
export function lint(doc) {
  /** @type {Problem[]} */
  const out = [];
  for (let r = 0; r < doc.rows; r++) {
    for (let c = 0; c < doc.cols; c++) {
      const size = doc.cells[r][c].attr.size;
      const tall = size === 'dh' || size === 'ds';
      const wide = size === 'dw' || size === 'ds';
      if (tall && r === doc.rows - 1) {
        out.push({ severity: 'warning', code: 'dh-last-row', message: 'Double height has no effect on the last row (there is no row below to cover).', row: r, col: c });
      }
      if (wide && c === doc.cols - 1) {
        out.push({ severity: 'warning', code: 'dw-last-col', message: 'Double width has no effect in the last column (there is no cell to the right to cover).', row: r, col: c });
      }
      /** @type {[number, number][]} */
      const covered = [];
      if (tall && r < doc.rows - 1) {
        covered.push([r + 1, c]);
      }
      if (wide && c < doc.cols - 1) {
        covered.push([r, c + 1]);
      }
      if (tall && wide && r < doc.rows - 1 && c < doc.cols - 1) {
        covered.push([r + 1, c + 1]);
      }
      for (const [rr, cc] of covered) {
        const g = doc.cells[rr][cc].glyph;
        if (!isBlank(g) || g.diacritic) {
          out.push({
            severity: 'warning',
            code: 'hidden-under-enlarged',
            message: `The character at row ${rr + 1}, column ${cc + 1} is hidden under the enlarged character at row ${r + 1}, column ${c + 1}.`,
            row: rr,
            col: cc,
          });
        }
      }
    }
  }
  return out;
}
