/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * Render small CEPT streams to PNG, for illustrations in docs/learn/format/.
 *
 * Usage:
 *   node tools/render-example.mjs --out pic.png [options] <input> [<input> ...]
 *
 * An input is a .cept file, or with --hex a string of hex bytes. In a hex string, text in
 * double quotes stands for its ASCII bytes, so a page can be written as
 *   --hex '1f 41 41 "Hello" 0d 0a'
 * Several inputs are rendered one after the other and placed side by side.
 *
 * Options:
 *   --out <file>     PNG to write (required)
 *   --scale <n>      integer zoom factor, default 2
 *   --rows <a-b>     crop to rows a..b (1-based, inclusive), default all
 *   --cols <a-b>     crop to columns a..b (1-based, inclusive), default all
 *   --grid           draw the 12 x 10 cell grid over the picture
 *   --reveal         show concealed characters
 *   --time <s>       flash phase in seconds (0 = everything on); repeat it to give each
 *                    side-by-side input its own phase, the last value applies to the rest
 *   --gap <n>        pixels between side-by-side pictures, default 8
 *   --bg <rrggbb>    color shown outside and between pictures, default 303030
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { decode } from '../core/decode.js';
import { render, WIDTH, HEIGHT } from '../core/render.js';
import { encodePng } from './lib/png.mjs';

const CELL_W = 12;
const CELL_H = 10;

/**
 * Turn "1f 41 41 "Hi" 0d" into bytes. Hex bytes are separated by white space; double
 * quoted text is taken as ASCII.
 *
 * @param {string} text
 * @returns {Uint8Array}
 */
export function parseHex(text) {
  /** @type {number[]} */
  const out = [];
  const re = /"([^"]*)"|(\S+)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m[1] !== undefined) {
      for (const ch of m[1]) {
        out.push(ch.charCodeAt(0));
      }
    } else if (/^[0-9a-fA-F]{1,2}$/.test(m[2])) {
      out.push(parseInt(m[2], 16));
    } else {
      throw new Error(`not a hex byte: ${m[2]}`);
    }
  }
  return Uint8Array.from(out);
}

/**
 * @param {string | undefined} range "a-b" or "a"
 * @param {number} max
 * @returns {[number, number]} 0-based half-open
 */
export function parseRange(range, max) {
  if (!range) {
    return [0, max];
  }
  const m = /^(\d+)(?:-(\d+))?$/.exec(range);
  if (!m) {
    throw new Error(`bad range: ${range}`);
  }
  const a = Number(m[1]);
  const b = m[2] ? Number(m[2]) : a;
  if (a < 1 || b < a || b > max) {
    throw new Error(`range ${range} outside 1-${max}`);
  }
  return [a - 1, b];
}

/**
 * Render one stream to an RGBA picture, cropped and scaled.
 *
 * @param {Uint8Array} bytes
 * @param {{rows?: string, cols?: string, scale: number, grid: boolean, reveal: boolean, time: number}} o
 * @returns {{width: number, height: number, rgba: Uint8ClampedArray}}
 */
export function renderStream(bytes, o) {
  const { state } = decode(bytes);
  const full = render(state, { reveal: o.reveal, time: o.time });
  const rows = Math.floor(HEIGHT / CELL_H);
  const [r0, r1] = parseRange(o.rows, rows);
  const [c0, c1] = parseRange(o.cols, WIDTH / CELL_W);
  const w = (c1 - c0) * CELL_W * o.scale;
  const h = (r1 - r0) * CELL_H * o.scale;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const sx = c0 * CELL_W + Math.floor(x / o.scale);
      const sy = r0 * CELL_H + Math.floor(y / o.scale);
      const si = (sy * WIDTH + sx) * 4;
      const di = (y * w + x) * 4;
      rgba.set(full.subarray(si, si + 4), di);
      if (o.grid && (x % (CELL_W * o.scale) === 0 || y % (CELL_H * o.scale) === 0)) {
        // blend a thin gray line so the cells stay countable on any background
        for (let k = 0; k < 3; k++) {
          rgba[di + k] = (rgba[di + k] + 96) >> 1;
        }
      }
    }
  }
  return { width: w, height: h, rgba };
}

/**
 * Place pictures next to each other on a background.
 *
 * @param {{width: number, height: number, rgba: Uint8ClampedArray}[]} pics
 * @param {number} gap pixels between pictures
 * @param {number[]} bgRgb
 * @returns {{width: number, height: number, rgba: Uint8Array}}
 */
export function placeSideBySide(pics, gap, bgRgb) {
  const width = pics.reduce((s, p) => s + p.width, 0) + gap * (pics.length - 1);
  const height = Math.max(...pics.map((p) => p.height));
  const out = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    out.set([bgRgb[0], bgRgb[1], bgRgb[2], 255], i * 4);
  }
  let x0 = 0;
  for (const p of pics) {
    for (let y = 0; y < p.height; y++) {
      out.set(p.rgba.subarray(y * p.width * 4, (y + 1) * p.width * 4), (y * width + x0) * 4);
    }
    x0 += p.width + gap;
  }
  return { width, height, rgba: out };
}

function main() {
  const args = process.argv.slice(2);
  /** @type {Record<string, string | boolean>} */
  const opt = {};
  /** @type {string[]} */
  const hexes = [];
  /** @type {string[]} */
  const files = [];
  /** @type {number[]} */
  const times = [];
  const withValue = new Set(['--out', '--scale', '--rows', '--cols', '--gap', '--bg', '--hex']);
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--hex') {
      hexes.push(args[++i]);
    } else if (a === '--time') {
      times.push(Number(args[++i]));
    } else if (withValue.has(a)) {
      opt[a] = args[++i];
    } else if (a.startsWith('--')) {
      opt[a] = true;
    } else {
      files.push(a);
    }
  }
  if (!opt['--out'] || hexes.length + files.length === 0) {
    console.error('usage: node tools/render-example.mjs --out pic.png [--scale n] [--rows a-b] [--cols a-b] [--grid] [--hex "..."] [file.cept ...]');
    process.exit(2);
  }
  const scale = Number(opt['--scale'] ?? 2);
  if (!Number.isInteger(scale) || scale < 1) {
    throw new Error('--scale must be a positive integer');
  }
  const gap = Number(opt['--gap'] ?? 8);
  const bg = String(opt['--bg'] ?? '303030');
  const bgRgb = [0, 2, 4].map((k) => parseInt(bg.slice(k, k + 2), 16));

  const inputs = [...hexes.map(parseHex), ...files.map((f) => new Uint8Array(readFileSync(f)))];
  const pics = inputs.map((bytes, n) => renderStream(bytes, {
    rows: /** @type {string | undefined} */ (opt['--rows']),
    cols: /** @type {string | undefined} */ (opt['--cols']),
    scale,
    grid: opt['--grid'] === true,
    reveal: opt['--reveal'] === true,
    time: times[Math.min(n, times.length - 1)] ?? 0,
  }));

  const out = placeSideBySide(pics, gap, bgRgb);
  writeFileSync(String(opt['--out']), encodePng(out.width, out.height, out.rgba));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
