/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Pure model of custom characters (DRCS): formats, the code budget, and the pixel
 * transforms of the editor.
 */

/** @typedef {import('../../core/types').DrcsGlyph} DrcsGlyph */
/** @typedef {import('../../core/types').DrcsSet} DrcsSet */

/** The dot matrices Btx decoders know, with their headers in the stream (reference 3.9.6);
 * `size` names the dictionary variant that describes the matrix to the user. */
export const DRCS_SIZES = [
  { width: 12, height: 10, size: 'full' },
  { width: 12, height: 12, size: 'plain' },
  { width: 6, height: 10, size: 'half' },
  { width: 6, height: 12, size: 'plain' },
  { width: 6, height: 5, size: 'quarter' },
  { width: 6, height: 6, size: 'plain' },
];

/** Color depths: bit planes -> number of colors. */
export const DRCS_DEPTHS = [
  { bits: 1, colors: 2 },
  { bits: 2, colors: 4 },
  { bits: 4, colors: 16 },
];

/** Code positions 0x21-0x7E are available to the characters of one set. */
export const DRCS_CODE_COUNT = 94;
export const DRCS_FIRST_CODE = 0x21;
export const DRCS_LAST_CODE = 0x7e;

/**
 * How many code positions a character takes. Tall characters with 24 bits per row (12 dots
 * of 2 bit planes, or 6 dots of 4) are stored by decoders in two positions, which is what
 * core/encoder.js writes and what real pages do.
 *
 * @param {number} width
 * @param {number} height
 * @param {number} bits
 * @returns {1 | 2}
 */
export function drcsStep(width, height, bits) {
  return height >= 10 && width * bits === 24 ? 2 : 1;
}

/**
 * @param {number} width
 * @param {number} height
 * @param {number} bits
 * @returns {DrcsGlyph}
 */
export function blankDrcsGlyph(width, height, bits) {
  return { width, height, bits, pixels: Array.from({ length: height }, () => new Array(width).fill(0)) };
}

/**
 * Code positions occupied or shadowed by the set's characters.
 *
 * @param {DrcsSet} set
 * @returns {{used: Set<number>, count: number}}
 */
export function codeBudget(set) {
  /** @type {Set<number>} */
  const used = new Set();
  for (const [code, g] of Object.entries(set.glyphs)) {
    const c = Number(code);
    used.add(c);
    if (drcsStep(g.width, g.height, g.bits) === 2) {
      used.add(c + 1);
    }
  }
  return { used, count: used.size };
}

/**
 * First free code that has room for a character of the given step.
 *
 * @param {DrcsSet} set
 * @param {1 | 2} step
 * @returns {number | null}
 */
export function nextFreeCode(set, step) {
  const { used } = codeBudget(set);
  for (let c = DRCS_FIRST_CODE; c + step - 1 <= DRCS_LAST_CODE; c++) {
    let free = true;
    for (let k = 0; k < step; k++) {
      free = free && !used.has(c + k);
    }
    if (free) {
      return c;
    }
  }
  return null;
}

/**
 * @param {DrcsGlyph} g
 * @returns {DrcsGlyph}
 */
export function cloneGlyph(g) {
  return { ...g, pixels: g.pixels.map((row) => [...row]) };
}

/**
 * @param {DrcsGlyph} g
 * @param {'invert' | 'clear' | 'mirror-h' | 'mirror-v' | 'left' | 'right' | 'up' | 'down'} how
 * @returns {DrcsGlyph}
 */
export function transformGlyph(g, how) {
  const out = cloneGlyph(g);
  const max = (1 << g.bits) - 1;
  const at = (/** @type {number} */ x, /** @type {number} */ y) => g.pixels[y]?.[x] ?? 0;
  for (let y = 0; y < g.height; y++) {
    for (let x = 0; x < g.width; x++) {
      switch (how) {
        case 'invert': out.pixels[y][x] = max - at(x, y); break;
        case 'clear': out.pixels[y][x] = 0; break;
        case 'mirror-h': out.pixels[y][x] = at(g.width - 1 - x, y); break;
        case 'mirror-v': out.pixels[y][x] = at(x, g.height - 1 - y); break;
        // Shifting wraps around, so nothing is lost and shifting back restores the picture.
        case 'left': out.pixels[y][x] = at((x + 1) % g.width, y); break;
        case 'right': out.pixels[y][x] = at((x + g.width - 1) % g.width, y); break;
        case 'up': out.pixels[y][x] = at(x, (y + 1) % g.height); break;
        case 'down': out.pixels[y][x] = at(x, (y + g.height - 1) % g.height); break;
      }
    }
  }
  return out;
}
