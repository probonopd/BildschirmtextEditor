/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// The catalog of control functions: the "words" layer that the byte view and the explain
// panel use to turn a token into a name, a category and a description.
//
// Data lives in data/codes.json (plain JSON, so non-programmers can fix a text).
// This module only loads it and maps tokens to keys; it has no knowledge of the texts.

/** @typedef {import('./types').Token} Token */
/** @typedef {import('./catalog-types').CatalogEntry} CatalogEntry */
/** @typedef {import('./catalog-types').Catalog} Catalog */
/** @typedef {'serial' | 'parallel'} C1Mode */

/** Where the catalog sits relative to this file; used when the caller passes no URL. */
const DEFAULT_URL = new URL('../data/codes.json', import.meta.url);

/** Returned for tokens that have no entry, so callers never have to handle null. */
/** @type {CatalogEntry} */
const UNKNOWN_ENTRY = {
  key: 'unknown',
  mnemonic: '',
  name: { en: 'Unknown', de: 'Unbekannt' },
  category: 'other',
  short: { en: 'No description is available for this code.', de: 'Für diesen Code gibt es keine Beschreibung.' },
  long: {
    en: 'The editor does not know this control function. It is shown as it was found in the stream.',
    de: 'Der Editor kennt diese Steuerfunktion nicht. Sie wird so angezeigt, wie sie im Datenstrom stand.',
  },
  spec: [],
  btx: false,
};

/**
 * Loads and indexes the catalog.
 *
 * The app has no build step and runs in browsers and in Node (tests), and the two cannot
 * share one loader: browsers need fetch(), but Node's fetch() refuses plain file paths.
 * So the environment is detected and node:fs is imported lazily, which keeps the import
 * out of the browser's way.
 *
 * @param {string | URL} [url] location of codes.json; defaults to ../data/codes.json
 * @returns {Promise<Catalog>}
 */
export async function loadCatalog(url = DEFAULT_URL) {
  const isNode = typeof process !== 'undefined' && !!process.versions?.node
    && typeof document === 'undefined';
  let text;
  if (isNode) {
    const { readFile } = await import('node:fs/promises');
    text = await readFile(url instanceof URL ? url : new URL(url, DEFAULT_URL), 'utf8');
  } else {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Cannot load catalog ${url}: HTTP ${response.status}`);
    }
    text = await response.text();
  }
  /** @type {CatalogEntry[]} */
  const entries = JSON.parse(text);
  return { entries, byKey: new Map(entries.map((e) => [e.key, e])) };
}

/** @param {number} n two-digit uppercase hex */
function hex(n) {
  return n.toString(16).toUpperCase().padStart(2, '0');
}

/**
 * All keys that describe a token, most specific first.
 * @param {Token} token
 * @param {C1Mode} mode the currently invoked C1 set
 * @returns {string[]}
 */
export function candidateKeys(token, mode) {
  switch (token.kind) {
    case 'char':
      // SPACE and DEL behave differently from other graphic characters.
      return token.byte === 0x20 || token.byte === 0x7F ? [`char:${hex(token.byte)}`, 'char'] : ['char'];
    case 'c0': return [`c0:${hex(token.code)}`];
    case 'repeat': return ['repeat'];
    case 'c1': return [`c1:${mode}:${hex(token.code)}`];
    case 'csi': {
      const fin = hex(token.final);
      // Empty groups stay empty, so "1;;3" never collides with "1;3".
      const params = token.params.map((p) => (p === null ? '' : String(p))).join(';');
      return token.params.length ? [`csi:${params}:${fin}`, `csi:${fin}`] : [`csi:${fin}`];
    }
    case 'designate': return [`designate:${token.set}`];
    case 'shift': return [`shift:${token.register}:${token.area}`];
    case 'c1select': return [`c1select:${token.mode}`];
    case 'fullattr': return [`fullattr:${token.scope}`];
    case 'device': return [`device:${hex(token.final)}`];
    case 'esc': return ['esc'];
    case 'apa': return ['apa'];
    case 'reset': return [`reset:${hex(token.op)}`];
    case 'format': return ['format'];
    case 'unit': return [`unit:${hex(token.vpce)}`, 'unit'];
    case 'ignored': return [`ignored:${token.reason}`];
    default: return [];
  }
}

/**
 * The most specific catalog key for a token.
 * @param {Token} token
 * @param {C1Mode} mode
 * @returns {string}
 */
export function keyFor(token, mode) {
  return candidateKeys(token, mode)[0] ?? 'unknown';
}

/**
 * The catalog entry describing a token, trying the most specific key first.
 * @param {Catalog} catalog
 * @param {Token} token
 * @param {C1Mode} mode
 * @returns {CatalogEntry}
 */
export function lookup(catalog, token, mode) {
  for (const key of candidateKeys(token, mode)) {
    const entry = catalog.byKey.get(key);
    if (entry) {
      return entry;
    }
  }
  return UNKNOWN_ENTRY;
}
