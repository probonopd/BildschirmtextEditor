/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
// Builds the byte stream the bildschirmtext server sends to render a corpus page, so the
// oracle decoder sees what a terminal would see. Mirrors create_page and create_preamble
// in server/neu-ulm.py of the corpus (without the publisher header/footer lines).
// Usage: node tools/oracle/mkstream.mjs <dir/page, no extension> > out.cept
import { readFileSync, existsSync } from 'node:fs';
import { dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Thrown for pages needing the server's CM (composed media) generator, which we do not reimplement. */
export class UnsupportedPageError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = 'UnsupportedPageError';
  }
}

const HIDE_CURSOR = [0x14];
const SERIAL_LIMITED_MODE = [0x1f, 0x2f, 0x43];
const CLEAR_SCREEN = [0x0c];
const PARALLEL_MODE = [0x1b, 0x22, 0x41];
const CURSOR_HOME = [0x1f, 0x41, 0x41];

/**
 * Packs a palette into the CLUT definition sequence (server/cept.py define_palette).
 * @param {string[]} palette "#rrggbb" or "#rgb" entries
 * @param {number} [startColor]
 * @returns {number[]}
 */
export function definePalette(palette, startColor = 16) {
  const out = [0x1f, 0x26, 0x20, 0x1f, 0x26, 0x30 + Math.floor(startColor / 10), 0x30 + (startColor % 10)];
  for (const hex of palette) {
    let r;
    let g;
    let b;
    if (hex.length === 7) {
      r = parseInt(hex.slice(1, 3), 16);
      g = parseInt(hex.slice(3, 5), 16);
      b = parseInt(hex.slice(5, 7), 16);
    } else if (hex.length === 4) {
      r = parseInt(hex[1], 16) << 4;
      g = parseInt(hex[2], 16) << 4;
      b = parseInt(hex[3], 16) << 4;
    } else {
      throw new Error(`incorrect palette color "${hex}"`);
    }
    /** @param {number} v @param {number} n */
    const bit = (v, n) => (v >> n) & 1;
    out.push(0x40 | bit(r, 7) << 5 | bit(g, 7) << 4 | bit(b, 7) << 3 | bit(r, 6) << 2 | bit(g, 6) << 1 | bit(b, 6));
    out.push(0x40 | bit(r, 5) << 5 | bit(g, 5) << 4 | bit(b, 5) << 3 | bit(r, 4) << 2 | bit(g, 4) << 1 | bit(b, 4));
  }
  return out;
}

/**
 * @param {string} path
 * @returns {any}
 */
function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

/**
 * @param {string} path file that must exist as plain bytes; its .cm variant is unsupported
 * @returns {Uint8Array}
 */
function readCept(path) {
  if (existsSync(path)) {
    return new Uint8Array(readFileSync(path));
  }
  if (existsSync(path + '.cm') || existsSync(path.replace(/\.cept$/, '.cm'))) {
    throw new UnsupportedPageError(`${path}: needs the CM generator`);
  }
  throw new Error(`${path}: not found`);
}

/**
 * @param {string} pagePath directory plus page name without extension
 * @returns {Uint8Array}
 */
export function buildStream(pagePath) {
  const dir = dirname(pagePath) + '/';
  const name = basename(pagePath);
  const metaFile = pagePath + '.meta';
  if (!existsSync(metaFile)) {
    throw new Error(`${metaFile}: not found`);
  }
  const meta = readJson(metaFile);
  if (!existsSync(pagePath + '.cept') && existsSync(pagePath + '.cm')) {
    throw new UnsupportedPageError(`${name}: .cm pages are not supported`);
  }
  // a.glob overrides the page's own meta, as in the server
  if (existsSync(dir + 'a.glob')) {
    Object.assign(meta, readJson(dir + 'a.glob'));
  }

  /** @type {number[]} */
  const out = [...HIDE_CURSOR];
  if (meta.clear_screen) {
    out.push(...SERIAL_LIMITED_MODE, ...CLEAR_SCREEN);
  }
  if (meta.palette) {
    const pal = readJson(`${dir}${meta.palette}.pal`);
    out.push(...definePalette(pal.palette, pal.start_color ?? 16));
  }
  if (meta.include) {
    const base = dir + meta.include;
    if (existsSync(base + '.inc.cm') && !existsSync(base + '.inc')) {
      throw new UnsupportedPageError(`${meta.include}.inc.cm needs the CM generator`);
    }
    const inc = readCept(existsSync(base + '.inc') ? base + '.inc' : base + '.cept');
    // the palette definition has to be terminated by a 0x1f
    if (inc[0] !== 0x1f) {
      out.push(...CURSOR_HOME);
    }
    for (const b of inc) {
      out.push(b);
    }
  }
  if (meta.cls2) {
    out.push(...SERIAL_LIMITED_MODE, ...CLEAR_SCREEN);
  }
  if (meta.parallel_mode) {
    out.push(...PARALLEL_MODE);
  }
  for (const b of readCept(pagePath + '.cept')) {
    out.push(b);
  }
  return Uint8Array.from(out);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 3) {
    console.error('usage: node tools/oracle/mkstream.mjs <dir/page> > out.cept');
    process.exit(2);
  }
  try {
    process.stdout.write(buildStream(process.argv[2]));
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exit(e instanceof UnsupportedPageError ? 3 : 1);
  }
}
