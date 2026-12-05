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
/** @typedef {import('../../core/types').PageDocument} PageDocument */
/** @typedef {import('../../core/types').EditOp} EditOp */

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

/**
 * Flood fill (4-connected) of the area of equal values around a dot.
 *
 * @param {DrcsGlyph} g
 * @param {number} x
 * @param {number} y
 * @param {number} value
 * @returns {DrcsGlyph}
 */
export function floodFill(g, x, y, value) {
  const out = cloneGlyph(g);
  const old = g.pixels[y]?.[x];
  if (old === undefined || old === value) {
    return out;
  }
  /** @type {[number, number][]} */
  const todo = [[x, y]];
  while (todo.length > 0) {
    const [px, py] = /** @type {[number, number]} */ (todo.pop());
    if (px < 0 || py < 0 || px >= g.width || py >= g.height || out.pixels[py][px] !== old) {
      continue;
    }
    out.pixels[py][px] = value;
    todo.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
  }
  return out;
}

/**
 * Nearest-neighbor resampling: each new dot copies the old dot that covers its center, so
 * a shrunk character loses dots and an enlarged one repeats them, without new values.
 *
 * @param {DrcsGlyph} g
 * @param {number} width
 * @param {number} height
 * @returns {DrcsGlyph}
 */
export function resampleGlyph(g, width, height) {
  const out = blankDrcsGlyph(width, height, g.bits);
  for (let y = 0; y < height; y++) {
    const sy = Math.min(g.height - 1, Math.floor(((y + 0.5) * g.height) / height));
    for (let x = 0; x < width; x++) {
      const sx = Math.min(g.width - 1, Math.floor(((x + 0.5) * g.width) / width));
      out.pixels[y][x] = g.pixels[sy]?.[sx] ?? 0;
    }
  }
  return out;
}

/** The transparent entry of the color map. */
const TRANSPARENT_INDEX = 8;

/**
 * Color map index shown by a value of a multicolor character, null for 1 bit (the cell's
 * own colors).
 *
 * @param {Pick<PageDocument, 'dclut4' | 'dclut16'>} doc
 * @param {number} bits
 * @param {number} v
 * @returns {number | null}
 */
export function valueIndex(doc, bits, v) {
  if (bits === 1) {
    return null;
  }
  return (bits === 2 ? doc.dclut4[v] : doc.dclut16[v]) ?? 0;
}

/**
 * The operation that makes a dot value of a multicolor character show another color map
 * entry. The lookup table belongs to the page, so every character of that depth changes.
 *
 * @param {PageDocument} doc
 * @param {number} bits 2 or 4
 * @param {number} value
 * @param {number} index color map entry
 * @returns {EditOp | null} null for a character depth without a lookup table
 */
export function dclutOp(doc, bits, value, index) {
  if (bits !== 2 && bits !== 4) {
    return null;
  }
  const table = bits === 2 ? 'dclut4' : 'dclut16';
  const entries = [...doc[table]];
  entries[value] = index;
  return { type: 'dclut', table, entries };
}

/**
 * Map the dot values of a character to another color depth. To more colors the values are
 * kept (they still mean the same lookup table entries or, from 1 bit, background and
 * foreground as values 0 and 1). To fewer colors every old value goes to the new value whose
 * color map entry is nearest in RGB (ties: the lower value); a transparent old value goes to
 * a transparent new value, else to 0, and an opaque one never to a transparent value. To
 * 1 bit, 0 stays 0 and every other value becomes 1 unless its color is black or transparent.
 *
 * @param {DrcsGlyph} g
 * @param {Pick<PageDocument, 'dclut4' | 'dclut16' | 'colorMap'>} doc
 * @param {number} bits new depth
 * @returns {DrcsGlyph}
 */
export function convertDepth(g, doc, bits) {
  if (bits === g.bits) {
    return cloneGlyph(g);
  }
  const out = cloneGlyph(g);
  out.bits = bits;
  if (bits > g.bits) {
    return out;
  }
  const rgbOf = (/** @type {number} */ index) => doc.colorMap[index] ?? [0, 0, 0];
  /** @type {number[]} */
  const map = [];
  for (let v = 0; v < 1 << g.bits; v++) {
    const from = valueIndex(doc, g.bits, v) ?? v;
    if (bits === 1) {
      const rgb = rgbOf(from);
      map.push(v === 0 || from === TRANSPARENT_INDEX || (rgb[0] === 0 && rgb[1] === 0 && rgb[2] === 0) ? 0 : 1);
      continue;
    }
    const targets = Array.from({ length: 1 << bits }, (_, w) => /** @type {number} */ (valueIndex(doc, bits, w)));
    if (from === TRANSPARENT_INDEX) {
      const t = targets.indexOf(TRANSPARENT_INDEX);
      map.push(t < 0 ? 0 : t);
      continue;
    }
    let best = 0;
    let bestDistance = Infinity;
    const a = rgbOf(from);
    targets.forEach((index, w) => {
      if (index === TRANSPARENT_INDEX) {
        return;
      }
      const b = rgbOf(index);
      const d = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
      if (d < bestDistance) {
        bestDistance = d;
        best = w;
      }
    });
    map.push(best);
  }
  out.pixels = g.pixels.map((row) => row.map((v) => map[v] ?? 0));
  return out;
}

/**
 * @param {Pick<PageDocument, 'dclut4' | 'dclut16' | 'colorMap'>} doc
 * @param {DrcsGlyph} g
 * @param {{width: number, height: number, bits: number}} to
 * @returns {DrcsGlyph}
 */
export function convertGlyph(doc, g, to) {
  return resampleGlyph(convertDepth(g, doc, to.bits), to.width, to.height);
}

/**
 * Operations that convert characters of a set to another format, or the reason why that is
 * not possible. A converted character may need two code positions where it needed one; it
 * is refused (nothing changes) when that runs over code 7E or into another character,
 * because moving it would change the codes the page's text uses.
 *
 * @param {PageDocument} doc
 * @param {string} key
 * @param {number[]} codes characters to convert
 * @param {{width: number, height: number, bits: number}} to
 * @param {boolean} setFormat also make `to` the format of new characters of the set
 * @returns {{ok: true, ops: import('../../core/types').EditOp[]} | {ok: false, reason: 'none' | 'budget', code?: number}}
 */
export function planConversion(doc, key, codes, to, setFormat) {
  const set = doc.drcs[key];
  const selected = codes.filter((c) => set?.glyphs[c]);
  if (!set || selected.length === 0) {
    return { ok: false, reason: 'none' };
  }
  const step = drcsStep(to.width, to.height, to.bits);
  /** @type {Map<number, number>} */
  const owner = new Map();
  for (const [code, g] of Object.entries(set.glyphs)) {
    const c = Number(code);
    if (selected.includes(c)) {
      continue;
    }
    for (let k = 0; k < drcsStep(g.width, g.height, g.bits); k++) {
      owner.set(c + k, c);
    }
  }
  for (const c of selected) {
    for (let k = 0; k < step; k++) {
      if (c + k > DRCS_LAST_CODE || owner.has(c + k)) {
        return { ok: false, reason: 'budget', code: c };
      }
      owner.set(c + k, c);
    }
  }
  /** @type {import('../../core/types').EditOp[]} */
  const ops = selected.map((code) => ({ type: 'drcsGlyph', key, code, glyph: convertGlyph(doc, set.glyphs[code], to) }));
  if (setFormat) {
    ops.push({ type: 'drcsFormat', key, width: to.width, height: to.height, bits: to.bits });
  }
  return { ok: true, ops };
}
