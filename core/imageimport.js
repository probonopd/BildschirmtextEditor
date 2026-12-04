/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Turn pictures into Btx graphics.
 *
 * Providers of the 1980s digitized pictures in two ways, and so do we:
 *
 *  - Mosaic: every cell is a 2 x 3 block graphic with one foreground and one background
 *    color. Cheap and unlimited, but only 80 x 72 pixels.
 *  - DRCS: pictures are cut into custom characters. A page has at most 94 code positions
 *    for them, and 4-color 12 x 10 and 16-color 6 x 10 characters take two positions each,
 *    so a photograph never fits unless it is made of few distinct characters.
 *
 * All functions are pure: they take a document and RGBA pixels and return edit operations.
 * Nothing here touches the DOM, so the same code runs in the browser and in the tests.
 */

import { cloneDocument } from './document.js';
import { applyOp } from './edit.js';
import { encode } from './encoder.js';
import { codeFromSextants } from './mosaic.js';

/** @typedef {import('./types').PageDocument} PageDocument */
/** @typedef {import('./types').EditOp} EditOp */
/** @typedef {import('./types').DrcsGlyph} DrcsGlyph */
/** @typedef {import('./types').Rgb} Rgb */

/**
 * @typedef {object} ImageData
 * @property {number} width
 * @property {number} height
 * @property {Uint8ClampedArray | Uint8Array} data RGBA
 */

/**
 * @typedef {'mosaic' | '12x10x1' | '12x10x4' | '6x10x16'} ImportMode
 */

/**
 * @typedef {object} ImportOptions
 * @property {ImportMode} [mode] default 'mosaic'
 * @property {number} [row] first target row, 0-based; default 0
 * @property {number} [col] first target column; default 0
 * @property {number} [rows] default: to the bottom of the page
 * @property {number} [cols] default: to the right edge
 * @property {'none' | 'ordered' | 'fs' | 'atkinson'} [dither] default 'none'
 * @property {'stretch' | 'cover' | 'contain'} [fit] how the picture meets the rectangle; default 'stretch'
 * @property {boolean} [usePageColors] mosaic and 12x10x1: also use the colors 16-31 the page already has
 * @property {boolean} [adaptiveColors] mosaic and 1-bit DRCS: define colors 16-31 from the picture and use them too
 * @property {'redefine' | 'fixed'} [colors4] 4-color DRCS: take the 4 colors from the picture (needs colors 16-19) or the best 4 of colors 0-7
 * @property {'report' | 'merge'} [onOverflow] DRCS: report a too large picture (default) or merge similar characters until it fits
 * @property {string} [drcsKey] default '1/40'
 */

/**
 * @typedef {object} ImportStats
 * @property {ImportMode} mode
 * @property {number} characters custom characters in the result (0 for mosaic)
 * @property {number} charactersNeeded distinct custom characters the picture needs without merging
 * @property {number} charactersAvailable custom characters that fit on the page
 * @property {number} codesUsed code positions taken by the custom characters
 * @property {number} codesAvailable code positions free for them (at most 94)
 * @property {number} colors distinct colors on the page area
 * @property {number} error root mean square color error per dot, 0-255
 * @property {boolean} overflow the picture needs more characters than fit
 * @property {number} merged characters needed minus characters used
 */

/**
 * @typedef {object} ImportResult
 * @property {boolean} ok false if nothing was produced (overflow)
 * @property {EditOp[]} ops
 * @property {number[] | null} dclut4 new 4-color lookup table, also contained in ops as a 'dclut' operation
 * @property {ImportStats} stats
 * @property {string} message explanation for the user
 */

/** Dots per cell for each mode; step = code positions per DRCS character (reference 3.9.6). */
const MODES = {
  mosaic: { ppx: 2, ppy: 3, bits: 0, step: 0 },
  '12x10x1': { ppx: 12, ppy: 10, bits: 1, step: 1 },
  '12x10x4': { ppx: 12, ppy: 10, bits: 2, step: 2 },
  '6x10x16': { ppx: 6, ppy: 10, bits: 4, step: 2 },
};

/** Single dots are noise below this gain per dot (squared error), so flat areas stay flat. */
const MIXED_CELL_PENALTY = 16;

// ---------------------------------------------------------------------------------------
// Public API

/**
 * Convert a picture into edit operations for a rectangle of the page.
 *
 * @param {PageDocument} doc the page the picture goes on (its colors and custom characters matter)
 * @param {ImageData} image
 * @param {ImportOptions} [options]
 * @returns {ImportResult}
 */
export function importImage(doc, image, options = {}) {
  const mode = options.mode ?? 'mosaic';
  const info = MODES[mode];
  if (!info) {
    throw new Error(`Unknown import mode ${mode}.`);
  }
  const row = options.row ?? 0;
  const col = options.col ?? 0;
  const rows = options.rows ?? doc.rows - row;
  const cols = options.cols ?? doc.cols - col;
  if (row < 0 || col < 0 || rows < 1 || cols < 1 || row + rows > doc.rows || col + cols > doc.cols) {
    throw new Error(`The target ${cols} x ${rows} at column ${col}, row ${row} does not fit on the page.`);
  }
  const key = options.drcsKey ?? '1/40';
  const dither = options.dither ?? 'none';
  const gw = cols * info.ppx;
  const gh = rows * info.ppy;
  const grid = sampleGrid(image, gw, gh, options.fit ?? 'stretch', cols, rows);
  /** @type {Plan} */
  const ctx = { doc, grid, gw, gh, row, col, rows, cols, info, dither, key, options };

  if (mode === 'mosaic') {
    return buildMosaic(ctx);
  }
  return buildDrcs(ctx, /** @type {ImportMode} */ (mode));
}

/**
 * The page as it looks after the import, for a before/after view. The input is not changed.
 *
 * @param {PageDocument} doc
 * @param {ImportResult} result
 * @returns {PageDocument}
 */
export function previewImport(doc, result) {
  const copy = cloneDocument(doc);
  for (const op of result.ops) {
    applyOp(copy, op);
  }
  return copy;
}

/**
 * What the page costs to send. The old terminals ran at 1200 bit/s; a byte takes 10 bits
 * on the line (start, 7 data, parity, stop).
 *
 * @param {PageDocument} doc
 * @returns {{bytes: number, seconds: number}}
 */
export function estimateBytes(doc) {
  const bytes = encode(doc).bytes.length;
  return { bytes, seconds: (bytes * 10) / 1200 };
}

// ---------------------------------------------------------------------------------------
// Internal types

/**
 * @typedef {object} Plan
 * @property {PageDocument} doc
 * @property {Float32Array} grid resampled dots, RGB 0-255
 * @property {number} gw
 * @property {number} gh
 * @property {number} row
 * @property {number} col
 * @property {number} rows
 * @property {number} cols
 * @property {{ppx: number, ppy: number, bits: number, step: number}} info
 * @property {'none' | 'ordered' | 'fs' | 'atkinson'} dither
 * @property {string} key
 * @property {ImportOptions} options
 */

/**
 * @typedef {object} Palette
 * @property {number[]} index color map index of each entry
 * @property {number[][]} rgb 8-bit RGB, snapped to 4 bits per channel
 */

/** @param {number[]} c 4-bit channels */
const expand4 = (c) => c.map((v) => v * 17);

/** @param {ArrayLike<number>} a @param {ArrayLike<number>} b */
function dist(a, b) {
  const r = a[0] - b[0];
  const g = a[1] - b[1];
  const bl = a[2] - b[2];
  return r * r + g * g + bl * bl;
}

// ---------------------------------------------------------------------------------------
// Resampling

/**
 * Area-average the picture onto the dot grid of the target rectangle.
 *
 * @param {ImageData} img
 * @param {number} gw
 * @param {number} gh
 * @param {'stretch' | 'cover' | 'contain'} fit
 * @param {number} cols
 * @param {number} rows
 * @returns {Float32Array}
 */
export function sampleGrid(img, gw, gh, fit, cols, rows) {
  if (img.data.length !== img.width * img.height * 4) {
    throw new Error('Image data does not match its width and height.');
  }
  // Screen dots are taller than wide: a cell is 12 x 10 dots but looks about 8 x 10 on a 4:3
  // tube, so "keep the proportions" has to be measured in these units, not in dots.
  const targetAspect = (cols * 8) / (rows * 10);
  const srcAspect = img.width / img.height;
  let sx0 = 0;
  let sy0 = 0;
  let sw = img.width;
  let sh = img.height;
  if (fit === 'cover' && srcAspect > targetAspect) {
    sw = img.height * targetAspect;
    sx0 = (img.width - sw) / 2;
  } else if (fit === 'cover') {
    sh = img.width / targetAspect;
    sy0 = (img.height - sh) / 2;
  } else if (fit === 'contain' && srcAspect > targetAspect) {
    sh = img.width / targetAspect;
    sy0 = (img.height - sh) / 2;
  } else if (fit === 'contain') {
    sw = img.height * targetAspect;
    sx0 = (img.width - sw) / 2;
  }
  const out = new Float32Array(gw * gh * 3);
  const d = img.data;
  for (let y = 0; y < gh; y++) {
    const y0 = sy0 + (y * sh) / gh;
    const y1 = sy0 + ((y + 1) * sh) / gh;
    for (let x = 0; x < gw; x++) {
      const x0 = sx0 + (x * sw) / gw;
      const x1 = sx0 + ((x + 1) * sw) / gw;
      // At least one source pixel wide, so enlarging does not produce holes.
      const ix0 = Math.max(0, Math.floor(x0 + (x1 - x0) / 2 - Math.max(x1 - x0, 1) / 2 + 0.0001));
      const ix1 = Math.min(img.width, Math.max(ix0 + 1, Math.ceil(x1 - 0.0001)));
      const iy0 = Math.max(0, Math.floor(y0 + (y1 - y0) / 2 - Math.max(y1 - y0, 1) / 2 + 0.0001));
      const iy1 = Math.min(img.height, Math.max(iy0 + 1, Math.ceil(y1 - 0.0001)));
      let r = 0;
      let g = 0;
      let b = 0;
      let n = 0;
      // Outside the picture ('contain') the dots stay black.
      if (x1 > 0 && y1 > 0 && x0 < img.width && y0 < img.height) {
        for (let yy = iy0; yy < iy1; yy++) {
          for (let xx = ix0; xx < ix1; xx++) {
            const i = (yy * img.width + xx) * 4;
            // Transparent pixels are shown black, like a blank screen.
            const a = d[i + 3] / 255;
            r += d[i] * a;
            g += d[i + 1] * a;
            b += d[i + 2] * a;
            n++;
          }
        }
      }
      const o = (y * gw + x) * 3;
      if (n > 0) {
        out[o] = r / n;
        out[o + 1] = g / n;
        out[o + 2] = b / n;
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------
// Palettes

/** 8 x 8 Bayer matrix, values 0-63. */
const BAYER = (() => {
  /** @type {number[][]} */
  let m = [[0]];
  while (m.length < 8) {
    const n = m.length;
    /** @type {number[][]} */
    const next = Array.from({ length: n * 2 }, () => new Array(n * 2).fill(0));
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        next[y][x] = 4 * m[y][x];
        next[y][x + n] = 4 * m[y][x] + 2;
        next[y + n][x] = 4 * m[y][x] + 3;
        next[y + n][x + n] = 4 * m[y][x] + 1;
      }
    }
    m = next;
  }
  return m;
})();

/**
 * Colors a cell may use: the 8 colors of table 1, plus the colors 16-31 the page has (or the
 * ones this import defines). Equal colors are listed once, under the lowest index.
 *
 * @param {PageDocument} doc
 * @param {boolean} withPage
 * @param {number[][] | null} defined 4-bit colors defined for 16-31 by this import
 * @returns {Palette}
 */
function cellPalette(doc, withPage, defined) {
  /** @type {Palette} */
  const pal = { index: [], rgb: [] };
  const seen = new Set();
  /** @param {number} i @param {number[]} rgb */
  const add = (i, rgb) => {
    const q = rgb.map((v) => Math.round(v / 17) * 17);
    const k = q.join();
    if (!seen.has(k)) {
      seen.add(k);
      pal.index.push(i);
      pal.rgb.push(q);
    }
  };
  for (let i = 0; i < 8; i++) {
    add(i, doc.colorMap[i]);
  }
  if (defined) {
    defined.forEach((c, n) => add(16 + n, expand4(c)));
  } else if (withPage) {
    for (let i = 16; i < 32; i++) {
      add(i, doc.colorMap[i]);
    }
  }
  return pal;
}

/**
 * Count the grid's colors at 4 bits per channel, the precision a page can define.
 *
 * @param {Float32Array} grid
 * @returns {Float64Array} 4096 counts, index r*256+g*16+b
 */
function histogram4(grid) {
  const h = new Float64Array(4096);
  for (let i = 0; i < grid.length; i += 3) {
    h[(Math.round(grid[i] / 17) << 8) | (Math.round(grid[i + 1] / 17) << 4) | Math.round(grid[i + 2] / 17)]++;
  }
  return h;
}

/**
 * Choose k colors that represent the picture: median cut for the start, a few rounds of
 * k-means to settle them. Works on the histogram, so it costs the same for any image size.
 *
 * @param {Float32Array} grid
 * @param {number} k
 * @returns {number[][]} k colors, 4 bits per channel, dark to light
 */
function pickColors(grid, k) {
  const hist = histogram4(grid);
  /** @type {{bins: number[], total: number}[]} */
  let boxes = [{ bins: [], total: 0 }];
  for (let i = 0; i < 4096; i++) {
    if (hist[i] > 0) {
      boxes[0].bins.push(i);
      boxes[0].total += hist[i];
    }
  }
  if (boxes[0].bins.length === 0) {
    return Array.from({ length: k }, () => [0, 0, 0]);
  }
  /** @param {number} bin @param {number} ch 0 = r, 1 = g, 2 = b */
  const chan = (bin, ch) => (bin >> (8 - 4 * ch)) & 15;
  /** @param {{bins: number[]}} box */
  const widest = (box) => {
    let best = { ch: 0, range: -1 };
    for (let ch = 0; ch < 3; ch++) {
      let lo = 15;
      let hi = 0;
      for (const b of box.bins) {
        lo = Math.min(lo, chan(b, ch));
        hi = Math.max(hi, chan(b, ch));
      }
      if (hi - lo > best.range) {
        best = { ch, range: hi - lo };
      }
    }
    return best;
  };
  while (boxes.length < k) {
    // Split the box that has the most picture area times color spread.
    let pick = -1;
    let score = 0;
    boxes.forEach((box, i) => {
      if (box.bins.length > 1) {
        const s = box.total * (widest(box).range + 1);
        if (s > score) {
          score = s;
          pick = i;
        }
      }
    });
    if (pick < 0) {
      break;
    }
    const box = boxes[pick];
    const { ch } = widest(box);
    const sorted = [...box.bins].sort((a, b) => chan(a, ch) - chan(b, ch));
    let acc = 0;
    let cut = 1;
    for (let i = 0; i < sorted.length - 1; i++) {
      acc += hist[sorted[i]];
      cut = i + 1;
      if (acc >= box.total / 2) {
        break;
      }
    }
    const lo = sorted.slice(0, cut);
    const hi = sorted.slice(cut);
    const sum = (/** @type {number[]} */ bs) => bs.reduce((s, b) => s + hist[b], 0);
    boxes.splice(pick, 1, { bins: lo, total: sum(lo) }, { bins: hi, total: sum(hi) });
  }
  /** @type {number[][]} */
  let centers = boxes.map((box) => {
    const c = [0, 0, 0];
    for (const b of box.bins) {
      for (let ch = 0; ch < 3; ch++) {
        c[ch] += chan(b, ch) * hist[b];
      }
    }
    return c.map((v) => v / box.total);
  });
  for (let iter = 0; iter < 6; iter++) {
    const sums = centers.map(() => [0, 0, 0, 0]);
    for (let b = 0; b < 4096; b++) {
      if (hist[b] === 0) {
        continue;
      }
      const p = [chan(b, 0), chan(b, 1), chan(b, 2)];
      let best = 0;
      let bd = Infinity;
      centers.forEach((c, i) => {
        const d = dist(p, c);
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
      for (let ch = 0; ch < 3; ch++) {
        sums[best][ch] += p[ch] * hist[b];
      }
      sums[best][3] += hist[b];
    }
    centers = centers.map((c, i) => (sums[i][3] > 0 ? [sums[i][0] / sums[i][3], sums[i][1] / sums[i][3], sums[i][2] / sums[i][3]] : c));
  }
  const out = centers.map((c) => c.map((v) => Math.max(0, Math.min(15, Math.round(v)))));
  while (out.length < k) {
    out.push([...out[out.length - 1]]);
  }
  // Dark to light, so colors 16.. read like a ramp in the palette view.
  return out.sort((a, b) => a[0] * 3 + a[1] * 6 + a[2] - (b[0] * 3 + b[1] * 6 + b[2]));
}

/**
 * The best 4 of the 8 fixed colors for the picture, by trying all 70 combinations.
 *
 * @param {Float32Array} grid
 * @param {PageDocument} doc
 * @returns {number[]} color map indexes
 */
function bestFixedFour(grid, doc) {
  const hist = histogram4(grid);
  const fixed = Array.from({ length: 8 }, (_, i) => doc.colorMap[i]);
  const bins = [];
  for (let b = 0; b < 4096; b++) {
    if (hist[b] > 0) {
      bins.push({ rgb: [((b >> 8) & 15) * 17, ((b >> 4) & 15) * 17, (b & 15) * 17], n: hist[b] });
    }
  }
  const cost = bins.map((p) => fixed.map((c) => dist(p.rgb, c)));
  let best = [0, 1, 2, 3];
  let bestCost = Infinity;
  for (let a = 0; a < 8; a++) {
    for (let b = a + 1; b < 8; b++) {
      for (let c = b + 1; c < 8; c++) {
        for (let d = c + 1; d < 8; d++) {
          let total = 0;
          for (let i = 0; i < bins.length; i++) {
            total += bins[i].n * Math.min(cost[i][a], cost[i][b], cost[i][c], cost[i][d]);
          }
          if (total < bestCost) {
            bestCost = total;
            best = [a, b, c, d];
          }
        }
      }
    }
  }
  return best;
}

/**
 * Error diffusion kernels: [dx, dy, weight] for the neighbors that receive the color error
 * of a dot.
 *
 * Floyd-Steinberg passes on all of the error, which keeps average colors exact but leaves
 * a fine noise everywhere. Atkinson (Bill Atkinson, for the 1984 Macintosh) passes on only
 * six eighths, spread wider: highlights and shadows clip to clean areas and contrast stays
 * high. That suits Btx well, where each mosaic cell or 2-color character has only two
 * colors and noise costs extra characters (identical characters are shared, noisy ones are
 * not).
 *
 * @type {Record<string, [number, number, number][] | undefined>}
 */
const DIFFUSION = {
  fs: [[1, 0, 7 / 16], [-1, 1, 3 / 16], [0, 1, 5 / 16], [1, 1, 1 / 16]],
  atkinson: [[1, 0, 1 / 8], [2, 0, 1 / 8], [-1, 1, 1 / 8], [0, 1, 1 / 8], [1, 1, 1 / 8], [0, 2, 1 / 8]],
};

/**
 * Map every dot to its nearest palette entry, optionally spreading the error to the
 * neighbors (Floyd-Steinberg) or adding a threshold pattern first (ordered).
 *
 * @param {Float32Array} grid
 * @param {number} gw
 * @param {number} gh
 * @param {number[][]} pal 8-bit RGB
 * @param {'none' | 'ordered' | 'fs' | 'atkinson'} dither
 * @returns {Uint8Array} palette position per dot
 */
function mapDots(grid, gw, gh, pal, dither) {
  const out = new Uint8Array(gw * gh);
  const work = Float32Array.from(grid);
  const spread = 255 / Math.cbrt(pal.length);
  const v = [0, 0, 0];
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const o = (y * gw + x) * 3;
      const t = dither === 'ordered' ? (BAYER[y & 7][x & 7] / 64 - 0.5) * spread : 0;
      for (let ch = 0; ch < 3; ch++) {
        v[ch] = Math.max(0, Math.min(255, work[o + ch] + t));
      }
      let best = 0;
      let bd = Infinity;
      for (let i = 0; i < pal.length; i++) {
        const d = dist(v, pal[i]);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      out[y * gw + x] = best;
      const kernel = DIFFUSION[dither];
      if (kernel) {
        for (let ch = 0; ch < 3; ch++) {
          const e = v[ch] - pal[best][ch];
          for (const [dx, dy, w] of kernel) {
            const tx = x + dx;
            const ty = y + dy;
            if (tx >= 0 && tx < gw && ty < gh) {
              work[(ty * gw + tx) * 3 + ch] += e * w;
            }
          }
        }
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------
// Two colors per cell (mosaic and 12 x 10 x 1)

/**
 * @typedef {object} PairCell
 * @property {number} fg palette position
 * @property {number} bg palette position
 * @property {Uint8Array} mask 1 = foreground; all zero for a plain cell
 */

/**
 * For every cell the best foreground/background pair of the palette and which dots take
 * which. With dithering the error of a decided cell moves on to the cells right and below.
 *
 * @param {Plan} p
 * @param {number[][]} pal 8-bit RGB
 * @returns {PairCell[]}
 */
function quantizePairs(p, pal) {
  const { gw, gh, rows, cols, dither } = p;
  const { ppx, ppy } = p.info;
  const n = ppx * ppy;
  const K = pal.length;
  const work = Float32Array.from(p.grid);
  const spread = 255 / Math.cbrt(K);
  const v = new Float64Array(n * 3);
  const d = new Float64Array(n * K);
  /** @type {PairCell[]} */
  const cells = [];
  for (let cr = 0; cr < rows; cr++) {
    for (let cc = 0; cc < cols; cc++) {
      for (let q = 0; q < n; q++) {
        const x = cc * ppx + (q % ppx);
        const y = cr * ppy + Math.floor(q / ppx);
        const o = (y * gw + x) * 3;
        const t = dither === 'ordered' ? (BAYER[y & 7][x & 7] / 64 - 0.5) * spread : 0;
        for (let ch = 0; ch < 3; ch++) {
          v[q * 3 + ch] = Math.max(0, Math.min(255, work[o + ch] + t));
        }
        for (let c = 0; c < K; c++) {
          d[q * K + c] = dist([v[q * 3], v[q * 3 + 1], v[q * 3 + 2]], pal[c]);
        }
      }
      let single = 0;
      let singleErr = Infinity;
      for (let c = 0; c < K; c++) {
        let e = 0;
        for (let q = 0; q < n; q++) {
          e += d[q * K + c];
        }
        if (e < singleErr) {
          singleErr = e;
          single = c;
        }
      }
      let pa = 0;
      let pb = 0;
      let pairErr = Infinity;
      for (let a = 0; a < K; a++) {
        for (let b = a + 1; b < K; b++) {
          let e = 0;
          for (let q = 0; q < n && e < pairErr; q++) {
            e += Math.min(d[q * K + a], d[q * K + b]);
          }
          if (e < pairErr) {
            pairErr = e;
            pa = a;
            pb = b;
          }
        }
      }
      const mask = new Uint8Array(n);
      /** @type {PairCell} */
      let cell;
      if (pairErr + n * MIXED_CELL_PENALTY < singleErr) {
        for (let q = 0; q < n; q++) {
          mask[q] = d[q * K + pb] < d[q * K + pa] ? 1 : 0;
        }
        cell = { fg: pb, bg: pa, mask };
      } else {
        cell = { fg: single, bg: single, mask };
      }
      cells.push(cell);
      const kernel = DIFFUSION[dither];
      if (kernel) {
        const here = cr * cols + cc;
        for (let q = 0; q < n; q++) {
          const x = cc * ppx + (q % ppx);
          const y = cr * ppy + Math.floor(q / ppx);
          const chosen = pal[cell.mask[q] ? cell.fg : cell.bg];
          for (const [dx, dy, w] of kernel) {
            const tx = x + dx;
            const ty = y + dy;
            if (tx < 0 || ty < 0 || tx >= gw || ty >= gh) {
              continue;
            }
            // Cells that are decided already cannot take more error.
            if (Math.floor(ty / ppy) * cols + Math.floor(tx / ppx) <= here) {
              continue;
            }
            for (let ch = 0; ch < 3; ch++) {
              work[(ty * gw + tx) * 3 + ch] += (v[q * 3 + ch] - chosen[ch]) * w;
            }
          }
        }
      }
    }
  }
  return cells;
}

/**
 * @param {Plan} p
 * @returns {{palette: Palette, defined: number[][] | null}}
 */
function pairPalette(p) {
  const defined = p.options.adaptiveColors ? pickColors(p.grid, 16) : null;
  return { palette: cellPalette(p.doc, p.options.usePageColors === true, defined), defined };
}

/** Plain attributes for imported cells: nothing that would change how dots are drawn. */
const BASE_ATTR = { size: /** @type {const} */ ('normal'), flash: /** @type {const} */ ('steady'), conceal: false, lined: false, invert: false };

/**
 * @param {number[][]} defined
 * @returns {EditOp[]}
 */
function colorOps(defined) {
  return defined.map((c, n) => ({ type: /** @type {const} */ ('color'), index: 16 + n, rgb: /** @type {Rgb} */ (expand4(c)) }));
}

/**
 * @param {Plan} p
 * @returns {ImportResult}
 */
function buildMosaic(p) {
  const { palette, defined } = pairPalette(p);
  const cells = quantizePairs(p, palette.rgb);
  /** @type {Extract<EditOp, {type: 'cells'}>['changes']} */
  const changes = [];
  const used = new Set();
  let sse = 0;
  let prevFg = -1;
  let prevBg = -1;
  cells.forEach((cell, i) => {
    const cr = Math.floor(i / p.cols);
    const cc = i % p.cols;
    // Flipping the mask and swapping the colors draws the same dots; pick the form that
    // keeps the colors of the previous cell, so fewer attribute bytes are needed.
    let { fg, bg } = cell;
    let on = Array.from(cell.mask, (m) => m === 1);
    const code = codeFromSextants(on);
    if (code === null || code === 0x5f) {
      // Plain cell: a space with a background color, cheaper than a mosaic with one color.
      const color = code === null ? bg : fg;
      changes.push({ row: p.row + cr, col: p.col + cc, glyph: { set: 'primary', code: 0x20 }, attr: { ...BASE_ATTR, bg: palette.index[color], fg: prevFg < 0 ? 7 : prevFg } });
      used.add(color);
      prevBg = palette.index[color];
    } else {
      const flipScore = (+(palette.index[bg] === prevFg) + +(palette.index[fg] === prevBg)) - (+(palette.index[fg] === prevFg) + +(palette.index[bg] === prevBg));
      if (flipScore > 0) {
        [fg, bg] = [bg, fg];
        on = on.map((b) => !b);
      }
      const c = codeFromSextants(on);
      changes.push({ row: p.row + cr, col: p.col + cc, glyph: { set: 'mosaic2', code: c ?? 0x20 }, attr: { ...BASE_ATTR, fg: palette.index[fg], bg: palette.index[bg] } });
      used.add(fg);
      used.add(bg);
      prevFg = palette.index[fg];
      prevBg = palette.index[bg];
    }
    for (let q = 0; q < cell.mask.length; q++) {
      const x = cc * 2 + (q % 2);
      const y = cr * 3 + Math.floor(q / 2);
      sse += dist(palette.rgb[cell.mask[q] ? cell.fg : cell.bg], [p.grid[(y * p.gw + x) * 3], p.grid[(y * p.gw + x) * 3 + 1], p.grid[(y * p.gw + x) * 3 + 2]]);
    }
  });
  /** @type {EditOp[]} */
  const ops = [...(defined ? colorOps(defined) : []), { type: 'cells', changes }];
  return {
    ok: true,
    ops,
    dclut4: null,
    stats: {
      mode: 'mosaic', characters: 0, charactersNeeded: 0, charactersAvailable: 0, codesUsed: 0, codesAvailable: 0,
      colors: used.size, error: Math.sqrt(sse / (p.gw * p.gh * 3)), overflow: false, merged: 0,
    },
    message: `Mosaic ${p.cols * 2} x ${p.rows * 3} dots, ${used.size} colors, no custom characters needed.`,
  };
}

// ---------------------------------------------------------------------------------------
// Custom characters

/**
 * Code positions free for new characters, and how many characters of this mode fit.
 * Characters in use outside the target stay where they are.
 *
 * @param {Plan} p
 * @returns {{free: number[], keep: Set<number>}} codes to hand out, codes of the old set to keep
 */
function freeCodes(p) {
  const set = p.doc.drcs[p.key];
  const step = p.info.step;
  /** @type {Set<number>} */
  const keep = new Set();
  /** @type {Set<number>} */
  const taken = new Set();
  if (set) {
    for (let r = 0; r < p.doc.rows; r++) {
      for (let c = 0; c < p.doc.cols; c++) {
        const inside = r >= p.row && r < p.row + p.rows && c >= p.col && c < p.col + p.cols;
        const g = p.doc.cells[r][c].glyph;
        if (!inside && g.set === 'drcs' && (g.drcs ?? '1/40') === p.key && set.glyphs[g.code]) {
          keep.add(g.code);
          taken.add(g.code);
          if (set.glyphs[g.code].height >= 10 && set.glyphs[g.code].width * set.glyphs[g.code].bits === 24) {
            taken.add(g.code + 1);
          }
        }
      }
    }
  }
  /** @type {number[]} */
  const free = [];
  for (let code = 0x21; code <= 0x7e; code += 1) {
    if (taken.has(code)) {
      continue;
    }
    if (step === 2) {
      if (code + 1 > 0x7e || taken.has(code + 1)) {
        continue;
      }
      free.push(code);
      taken.add(code);
      taken.add(code + 1);
    } else {
      free.push(code);
    }
  }
  return { free, keep };
}

/**
 * Weighted k-means with a deterministic start (farthest first), used to merge similar
 * characters when there are more than fit.
 *
 * @param {Float32Array[]} vecs
 * @param {number[]} weights
 * @param {number} k
 * @returns {{assign: Int32Array, centers: Float32Array[]}}
 */
function cluster(vecs, weights, k) {
  const n = vecs.length;
  const dim = vecs[0].length;
  /** @param {Float32Array} a @param {Float32Array} b */
  const d2 = (a, b) => {
    let s = 0;
    for (let i = 0; i < dim; i++) {
      const t = a[i] - b[i];
      s += t * t;
    }
    return s;
  };
  let first = 0;
  for (let i = 1; i < n; i++) {
    if (weights[i] > weights[first]) {
      first = i;
    }
  }
  const centers = [Float32Array.from(vecs[first])];
  const near = vecs.map((v) => d2(v, centers[0]));
  while (centers.length < k) {
    let pick = 0;
    for (let i = 1; i < n; i++) {
      if (near[i] * weights[i] > near[pick] * weights[pick]) {
        pick = i;
      }
    }
    centers.push(Float32Array.from(vecs[pick]));
    for (let i = 0; i < n; i++) {
      near[i] = Math.min(near[i], d2(vecs[i], vecs[pick]));
    }
  }
  const assign = new Int32Array(n);
  for (let iter = 0; iter < 10; iter++) {
    for (let i = 0; i < n; i++) {
      let best = 0;
      let bd = Infinity;
      for (let c = 0; c < k; c++) {
        const d = d2(vecs[i], centers[c]);
        if (d < bd) {
          bd = d;
          best = c;
        }
      }
      assign[i] = best;
    }
    const sums = centers.map(() => new Float64Array(dim));
    const tot = new Float64Array(k);
    for (let i = 0; i < n; i++) {
      tot[assign[i]] += weights[i];
      for (let j = 0; j < dim; j++) {
        sums[assign[i]][j] += vecs[i][j] * weights[i];
      }
    }
    for (let c = 0; c < k; c++) {
      if (tot[c] > 0) {
        for (let j = 0; j < dim; j++) {
          centers[c][j] = sums[c][j] / tot[c];
        }
      }
    }
  }
  return { assign, centers };
}

/**
 * @typedef {object} CellPlan
 * @property {number} fg color map index
 * @property {number} bg color map index
 * @property {number} glyph index into the glyph list, -1 for a plain cell (space)
 */

/**
 * @param {Plan} p
 * @param {ImportMode} mode
 * @returns {ImportResult}
 */
function buildDrcs(p, mode) {
  const { ppx, ppy, bits } = p.info;
  const n = ppx * ppy;
  const { free, keep } = freeCodes(p);
  const capacity = free.length;
  const stepNote = p.info.step === 2 ? ' (two code positions each)' : '';

  /** @type {number[][]} */
  let palRgb;
  /** @type {number[]} */
  let palIndex;
  /** @type {EditOp[]} */
  let colors = [];
  /** @type {number[] | null} */
  let dclut4 = null;
  /** @type {PairCell[] | null} */
  let pairs = null;
  /** @type {Uint8Array | null} */
  let dots = null;

  if (mode === '12x10x1') {
    const pp = pairPalette(p);
    palRgb = pp.palette.rgb;
    palIndex = pp.palette.index;
    if (pp.defined) {
      colors = colorOps(pp.defined);
    }
    pairs = quantizePairs(p, palRgb);
  } else if (mode === '12x10x4') {
    if (p.options.colors4 === 'fixed') {
      palIndex = bestFixedFour(p.grid, p.doc);
      palRgb = palIndex.map((i) => p.doc.colorMap[i]);
    } else {
      const four = pickColors(p.grid, 4);
      palIndex = [16, 17, 18, 19];
      palRgb = four.map(expand4);
      colors = colorOps(four);
    }
    dclut4 = [...palIndex];
    dots = mapDots(p.grid, p.gw, p.gh, palRgb, p.dither);
  } else {
    const sixteen = pickColors(p.grid, 16);
    palIndex = Array.from({ length: 16 }, (_, i) => 16 + i);
    palRgb = sixteen.map(expand4);
    colors = colorOps(sixteen);
    dots = mapDots(p.grid, p.gw, p.gh, palRgb, p.dither);
  }

  // Describe each cell by the pattern of its dots; equal patterns share one character.
  /** @type {Map<string, number>} */
  const unique = new Map();
  /** @type {Uint8Array[]} */
  const patterns = [];
  /** @type {number[]} */
  const usage = [];
  /** @type {CellPlan[]} */
  const cells = [];
  /** @type {number[]} per cell: fg/bg of pair cells, by position in palRgb */
  const cellFg = [];
  /** @type {number[]} */
  const cellBg = [];
  for (let i = 0; i < p.rows * p.cols; i++) {
    const cr = Math.floor(i / p.cols);
    const cc = i % p.cols;
    /** @type {Uint8Array} */
    let pat;
    let fg = 0;
    let bg = 0;
    if (pairs) {
      const cell = pairs[i];
      fg = cell.fg;
      bg = cell.bg;
      pat = cell.mask;
      // The same shape drawn inverted in swapped colors is the same character.
      if (pat[0] === 1) {
        pat = pat.map((m) => 1 - m);
        [fg, bg] = [bg, fg];
      }
    } else {
      pat = new Uint8Array(n);
      for (let q = 0; q < n; q++) {
        pat[q] = /** @type {Uint8Array} */ (dots)[(cr * ppy + Math.floor(q / ppx)) * p.gw + cc * ppx + (q % ppx)];
      }
    }
    cellFg.push(fg);
    cellBg.push(bg);
    const flat = pat.every((v) => v === pat[0]);
    if (flat) {
      // A plain area is a space with a background color, not a character.
      cells.push({ fg: 7, bg: palIndex[pairs ? bg : pat[0]], glyph: -1 });
      continue;
    }
    const k = pat.join('');
    let id = unique.get(k);
    if (id === undefined) {
      id = patterns.length;
      unique.set(k, id);
      patterns.push(pat);
      usage.push(0);
    }
    usage[id]++;
    cells.push({ fg: pairs ? palIndex[fg] : 7, bg: pairs ? palIndex[bg] : 0, glyph: id });
  }

  const needed = patterns.length;
  /** @returns {ImportStats} */
  const baseStats = () => ({
    mode, characters: 0, charactersNeeded: needed, charactersAvailable: capacity, codesUsed: 0,
    codesAvailable: free.length * (p.info.step || 1), colors: 0, error: 0, overflow: needed > capacity, merged: 0,
  });

  /** @type {Uint8Array[]} */
  let finalPatterns = patterns;
  /** @type {number[]} */
  let remap = patterns.map((_, i) => i);
  if (needed > capacity) {
    const hint = `The picture needs ${needed} different custom characters${stepNote}, but only ${capacity} fit on the page (${free.length * p.info.step} of 94 code positions are free). Choose a smaller area, or the mosaic mode, or let similar characters be merged.`;
    if (p.options.onOverflow !== 'merge' || capacity === 0) {
      return { ok: false, ops: [], dclut4: null, stats: baseStats(), message: hint };
    }
    // Vectors: the dots as colors (color modes) or as 0/1 (two colors per cell).
    const vecs = patterns.map((pat) => {
      const v = new Float32Array(pairs ? n : n * 3);
      for (let q = 0; q < n; q++) {
        if (pairs) {
          v[q] = pat[q] * 255;
        } else {
          v.set(palRgb[pat[q]], q * 3);
        }
      }
      return v;
    });
    const { assign, centers } = cluster(vecs, usage, capacity);
    finalPatterns = [];
    remap = new Array(needed).fill(-1);
    /** @type {Map<number, number>} */
    const made = new Map();
    for (let i = 0; i < needed; i++) {
      const c = assign[i];
      let id = made.get(c);
      if (id === undefined) {
        id = finalPatterns.length;
        made.set(c, id);
        const pat = new Uint8Array(n);
        for (let q = 0; q < n; q++) {
          if (pairs) {
            pat[q] = centers[c][q] >= 127.5 ? 1 : 0;
          } else {
            let bestC = 0;
            let bd = Infinity;
            for (let k = 0; k < palRgb.length; k++) {
              const d = dist([centers[c][q * 3], centers[c][q * 3 + 1], centers[c][q * 3 + 2]], palRgb[k]);
              if (d < bd) {
                bd = d;
                bestC = k;
              }
            }
            pat[q] = bestC;
          }
        }
        finalPatterns.push(pat);
      }
      remap[i] = id;
    }
  }

  // Build glyphs and cell changes.
  /** @type {DrcsGlyph[]} */
  const glyphs = finalPatterns.map((pat) => ({
    width: ppx,
    height: ppy,
    bits,
    pixels: Array.from({ length: ppy }, (_, y) => Array.from({ length: ppx }, (_, x) => pat[y * ppx + x])),
  }));
  /** @type {Extract<EditOp, {type: 'cells'}>['changes']} */
  const changes = [];
  const usedColors = new Set();
  let sse = 0;
  let prevFg = 7;
  let prevBg = 0;
  cells.forEach((cell, i) => {
    const cr = Math.floor(i / p.cols);
    const cc = i % p.cols;
    if (cell.glyph < 0) {
      changes.push({ row: p.row + cr, col: p.col + cc, glyph: { set: 'primary', code: 0x20 }, attr: { ...BASE_ATTR, fg: prevFg, bg: cell.bg } });
      usedColors.add(cell.bg);
      prevBg = cell.bg;
    } else {
      const id = remap[cell.glyph];
      const attr = pairs ? { fg: cell.fg, bg: cell.bg } : { fg: prevFg, bg: prevBg };
      changes.push({ row: p.row + cr, col: p.col + cc, glyph: { set: 'drcs', code: free[id], drcs: p.key }, attr: { ...BASE_ATTR, ...attr } });
      if (pairs) {
        prevFg = attr.fg;
        prevBg = attr.bg;
        usedColors.add(attr.fg);
        usedColors.add(attr.bg);
      }
    }
    // Error against the original dots, with what is really shown.
    const pat = cell.glyph < 0 ? null : finalPatterns[remap[cell.glyph]];
    for (let q = 0; q < n; q++) {
      const gx = cc * ppx + (q % ppx);
      const gy = cr * ppy + Math.floor(q / ppx);
      let shown;
      if (cell.glyph < 0) {
        shown = palRgb[palIndex.indexOf(cell.bg)];
      } else if (pairs) {
        shown = /** @type {Uint8Array} */ (pat)[q] ? palRgb[palIndex.indexOf(cell.fg)] : palRgb[palIndex.indexOf(cell.bg)];
      } else {
        shown = palRgb[/** @type {Uint8Array} */ (pat)[q]];
        usedColors.add(palIndex[/** @type {Uint8Array} */ (pat)[q]]);
      }
      sse += dist(shown ?? [0, 0, 0], [p.grid[(gy * p.gw + gx) * 3], p.grid[(gy * p.gw + gx) * 3 + 1], p.grid[(gy * p.gw + gx) * 3 + 2]]);
    }
  });

  // Operations: format first, then free what the old picture held, then the new characters.
  /** @type {EditOp[]} */
  const ops = [{ type: 'drcsFormat', key: p.key, width: ppx, height: ppy, bits }];
  const oldSet = p.doc.drcs[p.key];
  if (oldSet) {
    for (const code of Object.keys(oldSet.glyphs).map(Number)) {
      if (!keep.has(code)) {
        ops.push({ type: 'drcsGlyph', key: p.key, code, glyph: null });
      }
    }
  }
  glyphs.forEach((glyph, id) => ops.push({ type: 'drcsGlyph', key: p.key, code: free[id], glyph }));
  if (dclut4) {
    ops.push({ type: 'dclut', table: 'dclut4', entries: [...dclut4] });
  }
  ops.push(...colors, { type: 'cells', changes });

  const used = glyphs.length;
  const stats = baseStats();
  stats.characters = used;
  stats.codesUsed = used * p.info.step;
  stats.merged = needed - used;
  stats.overflow = needed > capacity;
  stats.colors = usedColors.size;
  stats.error = Math.sqrt(sse / (p.gw * p.gh * 3));
  const merged = needed > used ? ` ${needed - used} similar characters were merged to fit.` : '';
  return {
    ok: true,
    ops,
    dclut4,
    stats,
    message: `${used} custom characters${stepNote} of ${capacity} possible, ${stats.codesUsed} of ${stats.codesAvailable} code positions.${merged}`,
  };
}
