/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Turns the encoder's intents (core/types.d.ts Intent) into sentences for the byte
 * view: "why is this byte here".
 */

import { t } from './i18n.js';
import { positionText } from './format.js';

/** @typedef {import('../core/types').Intent} Intent */

/** Every `why` code core/encoder.js emits; the viewer needs a text for each. */
export const INTENT_CODES = [
  'reset', 'parallel-mode', 'color-header', 'colors', 'dclut-header', 'dclut', 'drcs-header', 'drcs-patterns',
  'screen-background', 'row-background', 'position', 'character', 'diacritic', 'repeat', 'designate', 'shift',
  'color-table', 'foreground', 'background', 'size', 'flash', 'conceal', 'lined', 'invert', 'box', 'marked', 'protected',
];

/**
 * @param {Intent} i
 * @returns {string} " (row 3, column 4)" or ""
 */
function where(i) {
  return i.row === undefined ? '' : ` (${positionText(i.row, i.col)})`;
}

/**
 * @param {Intent} i
 * @returns {string}
 */
export function intentText(i) {
  // The 'colors' and 'drcs-patterns' texts carry numbers that the encoder stores in row and col.
  return t(`viewer.intent.${i.why}`, {
    where: where(i),
    first: i.row ?? 0,
    last: i.col ?? 0,
    code: (i.row ?? 0).toString(16).toUpperCase(),
  });
}

/**
 * The intent whose bytes contain `offset` (binary search; intents are sorted by offset).
 *
 * @param {{offset: number, length: number, intent: Intent}[]} intents
 * @returns {(offset: number) => Intent | null}
 */
export function intentFinder(intents) {
  return (offset) => {
    let lo = 0;
    let hi = intents.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const it = intents[mid];
      if (offset < it.offset) {
        hi = mid - 1;
      } else if (offset >= it.offset + it.length) {
        lo = mid + 1;
      } else {
        return it.intent;
      }
    }
    return null;
  };
}
