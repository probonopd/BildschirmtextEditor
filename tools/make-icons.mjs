/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * Draw the app icon (the Btx telephone of core/btx-icon.js on a dark screen) as an SVG and as
 * 192 and 512 px PNGs for the web app manifest:  node tools/make-icons.mjs
 *
 * The generated files are committed; run this only when the logo changes.
 */

import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ICON } from '../core/btx-icon.js';
import { encodePng } from './lib/png.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const BACKGROUND = [0x14, 0x16, 0x1c];
const FOREGROUND = [0xf0, 0xb0, 0x30];
const MARGIN = 0.16;
const RADIUS = 0.18;

const dotsW = ICON[0].length;
const dotsH = ICON.length;

/**
 * @param {number} size
 * @returns {Uint8Array} RGBA pixels, the icon centered on a rounded square
 */
function render(size) {
  const rgba = new Uint8Array(size * size * 4);
  const scale = (size * (1 - 2 * MARGIN)) / dotsW;
  const x0 = (size - dotsW * scale) / 2;
  const y0 = (size - dotsH * scale) / 2;
  const r = size * RADIUS;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Distance into the corner circle decides whether a pixel is outside the rounded square.
      const cx = x + 0.5 < r ? r : x + 0.5 > size - r ? size - r : x + 0.5;
      const cy = y + 0.5 < r ? r : y + 0.5 > size - r ? size - r : y + 0.5;
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > r) {
        continue;
      }
      const dx = Math.floor((x + 0.5 - x0) / scale);
      const dy = Math.floor((y + 0.5 - y0) / scale);
      const on = dx >= 0 && dx < dotsW && dy >= 0 && dy < dotsH && ICON[dy][dx] === '#';
      rgba.set([...(on ? FOREGROUND : BACKGROUND), 255], (y * size + x) * 4);
    }
  }
  return rgba;
}

/** One rect per run of dots, so the SVG stays small. */
function svg() {
  const hex = (/** @type {number[]} */ c) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  const unit = 100 / (dotsW / (1 - 2 * MARGIN));
  const x0 = 50 - (dotsW * unit) / 2;
  const y0 = 50 - (dotsH * unit) / 2;
  const rects = [];
  for (let y = 0; y < dotsH; y++) {
    for (const run of ICON[y].matchAll(/#+/g)) {
      rects.push(`<rect x="${(x0 + run.index * unit).toFixed(2)}" y="${(y0 + y * unit).toFixed(2)}" width="${(run[0].length * unit).toFixed(2)}" height="${unit.toFixed(2)}"/>`);
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">\n<rect width="100" height="100" rx="${RADIUS * 100}" fill="${hex(BACKGROUND)}"/>\n<g fill="${hex(FOREGROUND)}" shape-rendering="crispEdges">\n${rects.join('\n')}\n</g>\n</svg>\n`;
}

mkdirSync(join(root, 'icons'), { recursive: true });
writeFileSync(join(root, 'icons/icon.svg'), svg());
for (const size of [192, 512]) {
  writeFileSync(join(root, `icons/icon-${size}.png`), encodePng(size, size, render(size)));
}
console.log('icons/icon.svg, icons/icon-192.png, icons/icon-512.png');
