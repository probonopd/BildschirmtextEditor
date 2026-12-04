/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * Round trip every corpus page: decode -> document -> encode -> decode, and check that the
 * page looks the same (core/screen.js). The encoder verifies itself, so any failure is an
 * exception with the first differing cell.
 *
 * Usage: node tools/roundtrip.mjs [--verbose] [page ...]
 * Also reports how the encoded size compares with the original stream.
 */

import { readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildStream, UnsupportedPageError } from './oracle/mkstream.mjs';
import { decode } from '../core/decode.js';
import { documentFromState } from '../core/document.js';
import { encode } from '../core/encoder.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const corpus = join(root, '.cache/corpus/bildschirmtext/data');

/**
 * @param {string} dir
 * @returns {string[]}
 */
export function findPages(dir) {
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
 * @param {string} page
 * @returns {{ok: true, original: number, encoded: number} | {ok: false, error: string} | null}
 *   null if the page cannot be assembled
 */
export function roundtrip(page) {
  let bytes;
  try {
    bytes = buildStream(page);
  } catch (e) {
    if (e instanceof UnsupportedPageError || e instanceof SyntaxError) {
      return null;
    }
    throw e;
  }
  const doc = documentFromState(decode(bytes).state);
  try {
    const result = encode(doc);
    return { ok: true, original: bytes.length, encoded: result.bytes.length };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

function main() {
  const args = process.argv.slice(2);
  const verbose = args.includes('--verbose');
  const pages = args.filter((a) => !a.startsWith('--'));
  const list = pages.length ? pages : findPages(corpus);
  let ok = 0;
  let failed = 0;
  let original = 0;
  let encoded = 0;
  for (const page of list) {
    const r = roundtrip(page);
    if (!r) {
      continue;
    }
    if (r.ok) {
      ok++;
      original += r.original;
      encoded += r.encoded;
      if (verbose) {
        console.log(`ok    ${relative(corpus, page)}  ${r.original} -> ${r.encoded} bytes`);
      }
    } else {
      failed++;
      console.log(`FAIL  ${relative(corpus, page)}  ${r.error}`);
    }
  }
  console.log(`\n${ok} ok, ${failed} failed; encoded size ${original ? Math.round((encoded / original) * 100) : 0}% of the original streams`);
  process.exitCode = failed > 0 ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
