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
import { assembleServerPage, parseMeta, definePalette } from '../../core/io/serverpage.js';

export { definePalette };

/** Thrown for pages needing the server's CM (composed media) generator, which we do not reimplement. */
export class UnsupportedPageError extends Error {
  /** @param {string} message */
  constructor(message) {
    super(message);
    this.name = 'UnsupportedPageError';
  }
}

/**
 * @param {string} path
 * @returns {any}
 */
function readJson(path) {
  // strict: the oracle comparison must skip pages the real server cannot serve either
  return parseMeta(readFileSync(path, 'utf8'), { strict: true });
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
  const glob = existsSync(dir + 'a.glob') ? readJson(dir + 'a.glob') : undefined;
  // the glob can override which palette and include are used
  const effective = { ...meta, ...glob };

  const pal = effective.palette ? readJson(`${dir}${effective.palette}.pal`) : undefined;
  /** @type {Uint8Array | undefined} */
  let include;
  if (effective.include) {
    const base = dir + effective.include;
    if (existsSync(base + '.inc.cm') && !existsSync(base + '.inc')) {
      throw new UnsupportedPageError(`${effective.include}.inc.cm needs the CM generator`);
    }
    include = readCept(existsSync(base + '.inc') ? base + '.inc' : base + '.cept');
  }
  return assembleServerPage({ meta, glob, pal, include, cept: readCept(pagePath + '.cept') });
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
