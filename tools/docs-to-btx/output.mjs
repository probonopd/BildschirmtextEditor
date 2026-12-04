/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Files of a generated site. Everything is deterministic (no dates, sorted by page
 * id), so running the generator twice gives identical bytes and a test can compare the
 * committed samples with a fresh run.
 */

import { gzipSync } from 'node:zlib';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { projectToJson } from '../../core/project.js';
import { exportProject } from '../../core/io/serverexport.js';
import { zipStore } from '../../core/io/zip.js';
import { encode } from '../../core/encoder.js';
import { render, WIDTH, HEIGHT } from '../../core/render.js';
import { encodePng } from '../lib/png.mjs';

/**
 * @param {Uint8Array} px 480 x 240 RGBA
 * @param {number} scale
 * @returns {{width: number, height: number, rgba: Uint8Array}}
 */
function enlarge(px, scale) {
  const w = WIDTH * scale;
  const h = HEIGHT * scale;
  const out = new Uint8Array(w * h * 4);
  // One 32-bit word per pixel: the pictures are repeated thousands of times.
  const src = new Uint32Array(px.buffer, px.byteOffset, WIDTH * HEIGHT);
  const dst = new Uint32Array(out.buffer);
  for (let y = 0; y < h; y++) {
    const row = Math.floor(y / scale) * WIDTH;
    for (let x = 0; x < w; x++) {
      dst[y * w + x] = src[row + Math.floor(x / scale)];
    }
  }
  return { width: w, height: h, rgba: out };
}

/** @type {WeakMap<object, Uint8Array>} */
const rendered = new WeakMap();

/**
 * @param {import('../../core/types').PageDocument} doc
 * @returns {Uint8Array}
 */
function pixels(doc) {
  let px = rendered.get(doc);
  if (!px) {
    px = new Uint8Array(render(/** @type {any} */ (doc)));
    rendered.set(doc, px);
  }
  return px;
}

/**
 * Reading order: the Leitseite, then the page ids in order.
 *
 * @param {import('../../core/types').Project} project
 * @returns {string[]}
 */
export function pageOrder(project) {
  return [project.start, ...Object.keys(project.pages).filter((id) => id !== project.start).sort()];
}

/**
 * All files of a site as path (relative to the output directory) and bytes.
 *
 * @param {import('./build.mjs').SiteConfig} config
 * @param {import('../../core/types').Project} project
 * @returns {Map<string, Uint8Array>}
 */
export function siteFiles(config, project) {
  /** @type {Map<string, Uint8Array>} */
  const files = new Map();
  // The project JSON holds every cell of every page (about 180 KB per page) and is highly
  // repetitive; gzip (no timestamp, so deterministic) makes it small enough to commit.
  files.set(`${config.name}.project.json.gz`, gzipSync(new TextEncoder().encode(projectToJson(project)), { level: 9 }));
  files.set(`${config.name}.zip`, zipStore(exportProject(project)));
  for (const id of pageOrder(project)) {
    const doc = project.pages[id].doc;
    files.set(`cept/${id}.cept`, encode(doc).bytes);
    const pic = enlarge(pixels(doc), 2);
    files.set(`png/${id}.png`, encodePng(pic.width, pic.height, pic.rgba));
  }
  return files;
}

/**
 * The contact sheet: every page at its natural size, 8 per row, in page id order.
 *
 * @param {import('../../core/types').Project} project
 * @returns {Uint8Array}
 */
export function contactSheet(project) {
  const ids = pageOrder(project);
  const columns = 8;
  const gap = 6;
  const rows = Math.ceil(ids.length / columns);
  const width = columns * WIDTH + (columns + 1) * gap;
  const height = rows * HEIGHT + (rows + 1) * gap;
  const out = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    out.set([48, 48, 48, 255], i * 4);
  }
  ids.forEach((id, n) => {
    const pic = enlarge(pixels(project.pages[id].doc), 1);
    const x0 = gap + (n % columns) * (WIDTH + gap);
    const y0 = gap + Math.floor(n / columns) * (HEIGHT + gap);
    for (let y = 0; y < pic.height; y++) {
      out.set(pic.rgba.subarray(y * pic.width * 4, (y + 1) * pic.width * 4), ((y0 + y) * width + x0) * 4);
    }
  });
  return encodePng(width, height, out);
}

/**
 * Write a site. The output directory is emptied first so pages that no longer exist do
 * not linger.
 *
 * @param {import('./build.mjs').SiteConfig} config
 * @param {import('../../core/types').Project} project
 * @param {{outDir: string, contactSheetPath: string}} target absolute paths
 * @returns {{files: number, bytes: number, cept: number}}
 */
export function writeSite(config, project, target) {
  rmSync(target.outDir, { recursive: true, force: true });
  const files = siteFiles(config, project);
  let bytes = 0;
  let cept = 0;
  for (const [path, data] of files) {
    const full = join(target.outDir, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, data);
    bytes += data.length;
    if (path.endsWith('.cept')) {
      cept += data.length;
    }
  }
  mkdirSync(dirname(target.contactSheetPath), { recursive: true });
  writeFileSync(target.contactSheetPath, contactSheet(project));
  return { files: files.size, bytes, cept };
}


