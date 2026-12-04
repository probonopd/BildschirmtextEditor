/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * Convert a PNG into Btx graphics and render the result, to judge the converter by eye.
 *
 * Usage:
 *   node tools/import-image.mjs --out after.png [options] <input.png | --demo>
 *
 * Options:
 *   --mode <m>        mosaic (default), 12x10x1, 12x10x4 or 6x10x16
 *   --dither <d>      none (default), ordered, fs (Floyd-Steinberg) or atkinson
 *   --fit <f>         stretch (default), cover or contain
 *   --rect <r,c,R,C>  target: first row, first column, rows, columns; default 0,0,24,40
 *   --adaptive        mosaic, 12x10x1: define colors 16-31 from the picture
 *   --fixed           12x10x4: use the best 4 of the 8 fixed colors
 *   --merge           merge similar characters when the page has too few code positions
 *   --compare         write original and result side by side
 *   --scale <n>       zoom factor of the result, default 2
 *   --demo            use a built-in synthetic landscape instead of an input file
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createDocument } from '../core/document.js';
import { importImage, previewImport, estimateBytes, sampleGrid } from '../core/imageimport.js';
import { render, WIDTH, HEIGHT } from '../core/render.js';
import { decodePng, encodePng } from './lib/png.mjs';

/**
 * A colorful test scene: sky gradient, sun, hills, a house and a tree. Made of flat areas
 * and smooth ramps, the two things a logo and a photo are made of.
 *
 * @param {number} [width]
 * @param {number} [height]
 * @returns {{width: number, height: number, data: Uint8ClampedArray}}
 */
export function demoScene(width = 400, height = 300) {
  const data = new Uint8ClampedArray(width * height * 4);
  /** @param {number} x @param {number} y @param {number[]} c */
  const put = (x, y, c) => data.set([c[0], c[1], c[2], 255], (y * width + x) * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const t = y / height;
      let c = [40 + 180 * t, 90 + 130 * t, 230 - 30 * t];
      const sun = Math.hypot(x - width * 0.75, y - height * 0.2);
      if (sun < height * 0.1) {
        c = [255, 230, 60];
      } else if (sun < height * 0.16) {
        const k = (sun - height * 0.1) / (height * 0.06);
        c = c.map((v, i) => v * k + [255, 230, 60][i] * (1 - k));
      }
      const hill = height * 0.62 + Math.sin(x / 55) * 22 + Math.sin(x / 17) * 4;
      if (y > hill) {
        const k = (y - hill) / (height - hill);
        c = [30 + 40 * k, 150 - 60 * k, 50];
      }
      if (x > width * 0.12 && x < width * 0.42 && y > height * 0.52 && y < height * 0.8) {
        c = [200, 60, 50];
        if (x > width * 0.2 && x < width * 0.27 && y > height * 0.64) {
          c = [90, 50, 30];
        }
        if (x > width * 0.31 && x < width * 0.37 && y > height * 0.58 && y < height * 0.68) {
          c = [250, 250, 220];
        }
      }
      const roof = height * 0.52 - (width * 0.27 - Math.abs(x - width * 0.27)) * 0.45;
      if (x > width * 0.09 && x < width * 0.45 && y < height * 0.52 && y > roof + height * 0.14) {
        c = [70, 50, 60];
      }
      if (Math.hypot(x - width * 0.62, y - height * 0.6) < height * 0.12 && y < height * 0.62) {
        c = [20, 110, 40];
      }
      if (x > width * 0.61 && x < width * 0.63 && y >= height * 0.6 && y < height * 0.75) {
        c = [100, 60, 30];
      }
      put(x, y, c);
    }
  }
  return { width, height, data };
}

/**
 * Draw a document and return RGBA at 480 x 240 times the scale.
 *
 * @param {import('../core/types').PageDocument} doc
 * @param {number} scale
 */
function draw(doc, scale) {
  const px = render(/** @type {any} */ (doc));
  const w = WIDTH * scale;
  const h = HEIGHT * scale;
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const s = (Math.floor(y / scale) * WIDTH + Math.floor(x / scale)) * 4;
      out.set(px.subarray(s, s + 4), (y * w + x) * 4);
    }
  }
  return { width: w, height: h, rgba: out };
}

/**
 * The picture as the converter sees it (resampled to the target), at the size of the result.
 *
 * @param {{width: number, height: number, data: Uint8ClampedArray}} img
 * @param {{row: number, col: number, rows: number, cols: number}} r
 * @param {string} fit
 * @param {number} scale
 */
function drawSource(img, r, fit, scale) {
  const gw = r.cols * 12;
  const gh = r.rows * 10;
  const grid = sampleGrid(img, gw, gh, /** @type {'stretch'} */ (fit), r.cols, r.rows);
  const w = WIDTH * scale;
  const h = HEIGHT * scale;
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const gx = Math.floor(x / scale) - r.col * 12;
      const gy = Math.floor(y / scale) - r.row * 10;
      if (gx >= 0 && gy >= 0 && gx < gw && gy < gh) {
        const i = (gy * gw + gx) * 3;
        out.set([grid[i], grid[i + 1], grid[i + 2], 255], (y * w + x) * 4);
      } else {
        out.set([0, 0, 0, 255], (y * w + x) * 4);
      }
    }
  }
  return { width: w, height: h, rgba: out };
}

function main() {
  const args = process.argv.slice(2);
  /** @type {Record<string, string | true>} */
  const opt = {};
  /** @type {string[]} */
  const files = [];
  const flags = ['--adaptive', '--fixed', '--merge', '--compare', '--demo'];
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      opt[args[i]] = flags.includes(args[i]) ? true : args[++i];
    } else {
      files.push(args[i]);
    }
  }
  if (!opt['--out'] || (!opt['--demo'] && files.length !== 1)) {
    console.error('usage: import-image.mjs --out file.png [options] <input.png | --demo>');
    process.exit(2);
  }
  const img = opt['--demo'] ? demoScene() : decodePng(new Uint8Array(readFileSync(files[0])));
  const [row, col, rows, cols] = String(opt['--rect'] ?? '0,0,24,40').split(',').map(Number);
  const scale = Number(opt['--scale'] ?? 2);
  const fit = String(opt['--fit'] ?? 'stretch');
  const doc = createDocument();
  const result = importImage(doc, img, {
    mode: /** @type {any} */ (opt['--mode'] ?? 'mosaic'),
    dither: /** @type {any} */ (opt['--dither'] ?? 'none'),
    fit: /** @type {any} */ (fit),
    row, col, rows, cols,
    adaptiveColors: opt['--adaptive'] === true,
    colors4: opt['--fixed'] === true ? 'fixed' : 'redefine',
    onOverflow: opt['--merge'] === true ? 'merge' : 'report',
  });
  console.log(result.message);
  console.log(JSON.stringify(result.stats));
  const after = previewImport(doc, result);
  const cost = result.ok ? estimateBytes(after) : null;
  if (cost) {
    console.log(`${cost.bytes} bytes, ${cost.seconds.toFixed(1)} s at 1200 bit/s`);
  }
  const right = draw(after, scale);
  if (opt['--compare']) {
    const left = drawSource(img, { row, col, rows, cols }, fit, scale);
    const gap = 8;
    const w = left.width + gap + right.width;
    const out = new Uint8Array(w * left.height * 4).fill(48);
    for (let y = 0; y < left.height; y++) {
      out.set(left.rgba.subarray(y * left.width * 4, (y + 1) * left.width * 4), y * w * 4);
      out.set(right.rgba.subarray(y * right.width * 4, (y + 1) * right.width * 4), (y * w + left.width + gap) * 4);
    }
    writeFileSync(String(opt['--out']), encodePng(w, left.height, out));
  } else {
    writeFileSync(String(opt['--out']), encodePng(right.width, right.height, right.rgba));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
