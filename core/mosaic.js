/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Block mosaics: the 2 x 3 "sextant" graphics of the G1 set.
 *
 * A mosaic character divides its cell into six blocks. Pictures made from them have a
 * resolution of 80 x 72 "mosaic pixels" on a 40 x 24 page, with one foreground and one
 * background color per cell. The editor's mosaic pencil works in these pixels and turns
 * them into characters with the functions here.
 *
 * Bit layout (reference 4.4): bit 0 top-left, bit 1 top-right, bit 2 middle-left,
 * bit 3 middle-right, bit 4 bottom-left, bit 6 bottom-right. Bit 5 is always set in a
 * mosaic code (it puts the code into columns 2-3 or 6-7). All six on is not 0x7F (that is
 * DEL) but the separate solid block 0x5F.
 */

import { sextants } from './render.js';

export { sextants };

/** Bit of each sextant, in reading order TL, TR, ML, MR, BL, BR. */
const BITS = [0x01, 0x02, 0x04, 0x08, 0x10, 0x40];

/**
 * The G1 code for a set of sextants, or null for "all off" (that is a space).
 *
 * @param {boolean[]} on six flags in reading order
 * @returns {number | null}
 */
export function codeFromSextants(on) {
  let code = 0x20;
  let count = 0;
  for (let i = 0; i < 6; i++) {
    if (on[i]) {
      code |= BITS[i];
      count++;
    }
  }
  if (count === 0) {
    return null;
  }
  if (count === 6) {
    return 0x5f;
  }
  return code;
}

/**
 * Index 0-5 of the sextant at mosaic pixel (px, py) inside its cell.
 *
 * @param {number} px 0-1
 * @param {number} py 0-2
 */
export function sextantIndex(px, py) {
  return py * 2 + px;
}
