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
import { t } from '../i18n.js';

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
        out.push({ severity: 'warning', code: 'dh-last-row', message: t('editor.lint.dhLastRow'), row: r, col: c });
      }
      if (wide && c === doc.cols - 1) {
        out.push({ severity: 'warning', code: 'dw-last-col', message: t('editor.lint.dwLastCol'), row: r, col: c });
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
            message: t('editor.lint.hidden', { row: rr + 1, col: cc + 1, byRow: r + 1, byCol: c + 1 }),
            row: rr,
            col: cc,
          });
        }
      }
    }
  }
  return out;
}
