/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The page shown on first start: a menu in the style of a 1980s provider's Leitseite,
 * built with the same templates the editor offers, so the first thing a visitor sees is what
 * a Btx page looks like (title bar, numbered choices, a mosaic graphic, hint bar).
 */

import { pageText } from './i18n.js';
import { menuPage } from '../core/templates.js';
import { applyOp } from '../core/edit.js';

/** Foreground colors of the graphic: red, yellow, green, cyan, blue, magenta. */
const SKYLINE_COLORS = [1, 3, 2, 6, 4, 5];
/** Block mosaic codes: bottom row only, bottom two rows, all three rows (reference 4.4). */
const SKYLINE_BLOCKS = [0x70, 0x7c, 0x5f];

/**
 * @param {{samples?: boolean}} [options] samples false leaves out the entry for the sample pages
 *   (they come from the internet and are only offered while it can be reached)
 * @returns {import('../core/types').PageDocument}
 */
export function welcomeDocument({ samples = true } = {}) {
  const doc = menuPage({
    title: 'Bildschirmtext Editor', // i18n-ok
    subtitle: pageText('app.welcome.subtitle'),
    items: [
      ...(samples ? [{ key: '1', label: pageText('app.welcome.samples'), target: '1a' }] : []),
      { key: '2', label: pageText('app.welcome.new'), target: '2a' },
      { key: '3', label: pageText('app.welcome.import'), target: '3a' },
      { key: '4', label: pageText('app.welcome.tutorial'), target: '4a' },
      { key: '5', label: pageText('app.welcome.history'), target: '5a' },
      { key: '6', label: pageText('app.welcome.quiz'), target: '6a' },
      { key: '7', label: pageText('app.welcome.overview'), target: '7a' },
    ],
    leaders: true,
    hint: pageText('app.welcome.hint'),
  });
  // A skyline made of block mosaics: one foreground color per cell is all the format allows,
  // which is why the bars are colored cell by cell.
  /** @type {Extract<import('../core/types').EditOp, {type: 'cells'}>['changes']} */
  const changes = [];
  for (let c = 2; c < 38; c++) {
    const code = SKYLINE_BLOCKS[(c * 7 + (c >> 2)) % 3];
    changes.push({ row: 20, col: c, glyph: { set: 'mosaic2', code }, attr: { fg: SKYLINE_COLORS[Math.floor(c / 3) % SKYLINE_COLORS.length] } });
  }
  applyOp(doc, { type: 'cells', changes });
  return doc;
}
