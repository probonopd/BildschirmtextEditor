/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Import the data directory of a bildschirmtext server as a project: the reverse of
 * core/io/serverexport.js.
 *
 * Every page is put together like the server does (assembleServerPage), decoded, and
 * adopted as a document, so palette and include (custom characters) end up in the page
 * where the editor can change them. Pages the editor cannot read are skipped with a
 * warning instead of being imported wrong.
 */

import { assembleServerPage, parseMeta } from './serverpage.js';
import { unzipStore } from './zip.js';
import { decode } from '../decode.js';
import { documentFromState } from '../document.js';

/** @typedef {import('../types').Project} Project */
/** @typedef {import('../types').ServerFile} ServerFile */

const decoder = new TextDecoder();
const PAGE_REST = /^[0-9]*[a-z]$/;

/**
 * @param {ServerFile[]} files paths like "data/7777/a.meta"; only the directory name
 *   directly above each file counts
 * @param {{base?: string}} [opts] which directory to import when there are several
 * @returns {{project: Project, warnings: string[]}}
 */
export function importServerFiles(files, opts = {}) {
  /** @type {Map<string, Map<string, Uint8Array>>} */
  const dirs = new Map();
  for (const f of files) {
    const parts = f.path.split('/').filter((p) => p !== '');
    const name = /** @type {string} */ (parts.pop());
    const dir = parts.length > 0 ? parts[parts.length - 1] : '';
    if (!dirs.has(dir)) {
      dirs.set(dir, new Map());
    }
    /** @type {Map<string, Uint8Array>} */ (dirs.get(dir)).set(name, f.bytes);
  }

  let base = opts.base;
  if (base === undefined) {
    const candidates = [...dirs].filter(([, entries]) => [...entries.keys()].some((n) => n.endsWith('.meta'))).map(([d]) => d);
    if (candidates.length !== 1) {
      throw new Error(`Found page directories ${JSON.stringify(candidates)}; say which one to import (base).`);
    }
    base = candidates[0];
  }
  const entries = dirs.get(base);
  if (!entries) {
    throw new Error(`No directory ${base} among the files.`);
  }

  /** @param {string} name */
  const text = (name) => {
    const bytes = entries.get(name);
    return bytes === undefined ? undefined : decoder.decode(bytes);
  };

  /** @type {string[]} */
  const warnings = [];
  const globText = text('a.glob');
  const glob = globText === undefined ? {} : parseMeta(globText);

  /** @type {Project['pages']} */
  const pages = {};
  /** @type {string | undefined} */
  let publisherName = glob.publisher_name;
  let publisherColor = glob.publisher_color;

  for (const file of [...entries.keys()].filter((n) => n.endsWith('.meta')).sort()) {
    const rest = file.slice(0, -'.meta'.length);
    const id = base + rest;
    if (!PAGE_REST.test(rest)) {
      warnings.push(`Skipped ${file}: "${id}" is not a page id (digits and one trailing letter).`);
      continue;
    }
    const meta = parseMeta(/** @type {string} */ (text(file)));
    publisherName ??= meta.publisher_name;
    publisherColor ??= meta.publisher_color;

    const cept = entries.get(`${rest}.cept`);
    if (!cept) {
      warnings.push(`Skipped ${id}: no ${rest}.cept${entries.has(`${rest}.cm`) ? ' (compressed .cm pages are not supported)' : ''}.`);
      continue;
    }
    const include = meta.include === undefined ? undefined : entries.get(`${meta.include}.inc`) ?? entries.get(`${meta.include}.cept`);
    if (meta.include !== undefined && !include) {
      warnings.push(`Skipped ${id}: it includes "${meta.include}" but the file is missing.`);
      continue;
    }
    const pal = meta.palette === undefined ? undefined : text(`${meta.palette}.pal`);
    if (meta.palette !== undefined && pal === undefined) {
      warnings.push(`Skipped ${id}: it names the palette "${meta.palette}" but the file is missing.`);
      continue;
    }

    const stream = assembleServerPage({ meta, glob, pal, include, cept });
    const merged = { ...meta, ...glob };
    const doc = documentFromState(decode(stream).state, {
      links: { ...(merged.links ?? {}) },
      clearScreen: merged.clear_screen !== false,
      ...(typeof meta.notes === 'string' ? { notes: meta.notes } : {}),
    });
    pages[id] = { title: typeof meta.title === 'string' ? meta.title : id, doc };
  }

  const ids = Object.keys(pages).sort();
  if (ids.length === 0) {
    throw new Error(`Directory ${base} contains no importable page.`);
  }
  if (typeof publisherColor !== 'number' || publisherColor < 0 || publisherColor > 7) {
    if (publisherColor !== undefined) {
      warnings.push(`Publisher color ${publisherColor} is outside 0-7; using white.`);
    }
    publisherColor = 7;
  }
  const name = publisherName ?? base;
  return {
    project: {
      format: 'btx-project',
      version: 1,
      name,
      base,
      publisher: { name, color: publisherColor },
      start: pages[`${base}a`] ? `${base}a` : ids[0],
      pages,
    },
    warnings,
  };
}

/**
 * @param {Uint8Array} zip a ZIP as written by zipStore
 * @param {{base?: string}} [opts]
 * @returns {{project: Project, warnings: string[]}}
 */
export function importServerZip(zip, opts = {}) {
  return importServerFiles(unzipStore(zip), opts);
}
