/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Give a page the background most of its rows share as the screen color.
 *
 * A row background costs about 7 bytes on the line (position, color table, full-row
 * attribute), so a page whose 22 rows are each set to the same blue spends more than a
 * second at 1200 bit/s before its first character appears. Btx pages of the time set such a
 * color once for the whole screen and only the rows that differ; the picture is the same.
 *
 * The first and the last row belong to the system's header and input line, which the page
 * leaves empty; they are not counted and stay empty, so the system lines stand on the
 * screen color as they did on real pages.
 */

import { applyOp } from '../../core/edit.js';

/** @typedef {import('../../core/types').PageDocument} PageDocument */

/**
 * @param {PageDocument} doc changed in place
 */
export function compactBackgrounds(doc) {
  const colorOf = (/** @type {number} */ r) => doc.rowBg[r] ?? doc.screenBg;
  /** @type {Map<number, number>} */
  const counts = new Map();
  const own = (/** @type {number} */ r) => r > 0 && r < doc.rows - 1;
  for (let r = 1; r < doc.rows - 1; r++) {
    counts.set(colorOf(r), (counts.get(colorOf(r)) ?? 0) + 1);
  }
  const [common] = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  if (common === doc.screenBg) {
    return;
  }
  const colors = Array.from({ length: doc.rows }, (_, r) => colorOf(r));
  applyOp(doc, { type: 'screenBg', color: common });
  for (let r = 0; r < doc.rows; r++) {
    if (own(r)) {
      applyOp(doc, { type: 'rowBg', row: r, color: colors[r] === common ? null : colors[r] });
    }
  }
}
