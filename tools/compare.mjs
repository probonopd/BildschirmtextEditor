/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * Compare our renderer with the reference decoder (XCept/btx_decoder) on corpus pages.
 *
 * Usage: node tools/compare.mjs [--out dir] [--limit n] [--encoded] [page ...]
 * Without pages, every page of .cache/corpus/bildschirmtext/data is used.
 *
 * Prints one line per page with the share of differing pixels, sorted worst first, and
 * writes side-by-side PNGs (ours | oracle | difference) for differing pages into --out.
 *
 * Known oracle limitations that cause expected differences (docs/research.md 2.0): XCept
 * does not flash, caps redefined colors at 0xF0 per channel, and lacks some DRCS sizes.
 * Pixels are therefore compared with a tolerance of 16 per channel.
 *
 * With --encoded, the oracle renders both the original stream and our re-encoding of it
 * (decode -> document -> encode), which checks the encoder against an independent decoder.
 */

import { readdirSync, statSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildStream, UnsupportedPageError } from './oracle/mkstream.mjs';
import { renderWithOracle } from './oracle/render.mjs';
import { encodePng } from './lib/png.mjs';
import { decode } from '../core/decode.js';
import { render, WIDTH, HEIGHT } from '../core/render.js';
import { documentFromState } from '../core/document.js';
import { encode } from '../core/encoder.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const corpus = join(root, '.cache/corpus/bildschirmtext/data');

/**
 * All page paths (without extension) that have a .cept file.
 *
 * @param {string} dir
 * @returns {string[]}
 */
function findPages(dir) {
  /** @type {string[]} */
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      out.push(...findPages(p));
    } else if (name.endsWith('.cept') && existsSync(p.replace(/\.cept$/, '.meta'))) {
      out.push(p.replace(/\.cept$/, ''));
    }
  }
  return out.sort();
}

/**
 * Share of pixels that differ by more than the tolerance in any channel.
 *
 * @param {Uint8Array | Uint8ClampedArray} a
 * @param {Uint8Array | Uint8ClampedArray} b
 * @param {Uint8ClampedArray} diff receives a visualization
 */
export function compareImages(a, b, diff) {
  let bad = 0;
  for (let i = 0; i < WIDTH * HEIGHT; i++) {
    const k = i * 4;
    const d = Math.max(Math.abs(a[k] - b[k]), Math.abs(a[k + 1] - b[k + 1]), Math.abs(a[k + 2] - b[k + 2]));
    const isBad = d > 16;
    if (isBad) {
      bad++;
    }
    diff[k] = isBad ? 255 : a[k] / 4;
    diff[k + 1] = isBad ? 0 : a[k + 1] / 4;
    diff[k + 2] = isBad ? 0 : a[k + 2] / 4;
    diff[k + 3] = 255;
  }
  return bad / (WIDTH * HEIGHT);
}

function main() {
  const args = process.argv.slice(2);
  let out = join(root, '.cache/compare');
  let limit = Infinity;
  let encoded = false;
  /** @type {string[]} */
  const pages = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--out') {
      out = args[++i];
    } else if (args[i] === '--encoded') {
      encoded = true;
    } else if (args[i] === '--limit') {
      limit = Number(args[++i]);
    } else {
      pages.push(args[i]);
    }
  }
  const list = (pages.length ? pages : findPages(corpus)).slice(0, limit);
  mkdirSync(out, { recursive: true });

  /** @type {{page: string, share: number}[]} */
  const results = [];
  let skipped = 0;
  for (const page of list) {
    let bytes;
    try {
      bytes = buildStream(page);
    } catch (e) {
      // .cm pages need the server's page compiler; a few .meta files in the corpus are not
      // valid JSON (the server cannot serve them either).
      if (e instanceof UnsupportedPageError || e instanceof SyntaxError) {
        skipped++;
        continue;
      }
      throw e;
    }
    const ours = encoded
      ? renderWithOracle(encode(documentFromState(decode(bytes).state)).bytes).rgba
      : render(decode(bytes).state);
    const oracle = renderWithOracle(bytes);
    const diff = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
    const share = compareImages(ours, oracle.rgba, diff);
    const name = relative(corpus, page).replaceAll('/', '_');
    results.push({ page: name, share });
    if (share > 0) {
      const side = new Uint8ClampedArray(WIDTH * 3 * HEIGHT * 4);
      for (let y = 0; y < HEIGHT; y++) {
        side.set(ours.subarray(y * WIDTH * 4, (y + 1) * WIDTH * 4), y * WIDTH * 12);
        side.set(oracle.rgba.subarray(y * WIDTH * 4, (y + 1) * WIDTH * 4), y * WIDTH * 12 + WIDTH * 4);
        side.set(diff.subarray(y * WIDTH * 4, (y + 1) * WIDTH * 4), y * WIDTH * 12 + WIDTH * 8);
      }
      writeFileSync(join(out, `${name}.png`), encodePng(WIDTH * 3, HEIGHT, side));
    }
  }
  results.sort((x, y) => y.share - x.share);
  for (const r of results) {
    console.log(`${(r.share * 100).toFixed(2).padStart(6)}%  ${r.page}`);
  }
  const exact = results.filter((r) => r.share === 0).length;
  console.log(`\n${results.length} pages compared, ${exact} identical, ${skipped} skipped (.cm pages or broken .meta)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
