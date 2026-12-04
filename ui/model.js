/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The loaded page (stream, tokens, traces) and the app state shared by all panels.
 */

import { decodeWithSnapshots } from '../core/decode.js';
import { lookup } from '../core/catalog.js';

/** @typedef {import('../core/types').TerminalState} TerminalState */
/** @typedef {import('../core/catalog-types').Catalog} Catalog */
/** @typedef {import('../core/catalog-types').CatalogEntry} CatalogEntry */

/**
 * @typedef {object} Doc
 * @property {string} name label shown in the header
 * @property {Uint8Array} bytes
 * @property {import('../core/types').Token[]} tokens
 * @property {import('../core/types').TraceEntry[]} traces
 * @property {TerminalState} finalState
 * @property {(k: number) => TerminalState} stateAt
 * @property {CatalogEntry[]} entries catalog entry per token
 * @property {('serial'|'parallel')[]} modes C1 mode in force before each token
 */

/**
 * @typedef {object} AppState
 * @property {Doc | null} doc
 * @property {number} step number of executed tokens, 0..tokens.length
 * @property {[number, number] | null} hoverCell
 * @property {[number, number] | null} selCell
 * @property {number | null} hoverToken
 * @property {number | null} selToken
 * @property {boolean} grid
 * @property {boolean} reveal
 * @property {boolean} cursor
 * @property {boolean} flash animate flashing
 * @property {'en' | 'de'} lang
 * @property {boolean} playing
 * @property {number} playDelay milliseconds per token while playing
 */

/** @type {AppState} */
export const INITIAL_STATE = {
  doc: null,
  step: 0,
  hoverCell: null,
  selCell: null,
  hoverToken: null,
  selToken: null,
  grid: false,
  reveal: false,
  cursor: false,
  flash: true,
  lang: 'en',
  playing: false,
  playDelay: 60,
};

/**
 * @param {Uint8Array} bytes
 * @param {string} name
 * @param {Catalog} catalog
 * @returns {Doc}
 */
export function createDoc(bytes, name, catalog) {
  const decoded = decodeWithSnapshots(bytes);
  /** @type {CatalogEntry[]} */
  const entries = [];
  /** @type {('serial'|'parallel')[]} */
  const modes = [];
  // The meaning of a C1 code depends on the invoked set, so the mode is replayed per token
  // (the same way tools/ceptdump.mjs does it).
  /** @type {'serial' | 'parallel'} */
  let mode = 'serial';
  for (const t of decoded.tokens) {
    modes.push(mode);
    entries.push(lookup(catalog, t, mode));
    if (t.kind === 'c1select') {
      mode = t.mode;
    } else if (t.kind === 'reset' && t.op >= 0x41 && t.op <= 0x44) {
      mode = t.op === 0x41 || t.op === 0x43 ? 'serial' : 'parallel';
    }
  }
  return {
    name,
    bytes,
    tokens: decoded.tokens,
    traces: decoded.traces,
    finalState: decoded.state,
    stateAt: decoded.stateAt,
    entries,
    modes,
  };
}

/** @type {{doc: Doc | null, k: number, state: TerminalState | null}} */
const cache = { doc: null, k: -1, state: null };

/**
 * The terminal after `app.step` tokens. Cached, because every panel asks for it.
 * @param {AppState} app
 * @returns {TerminalState | null}
 */
export function viewState(app) {
  const doc = app.doc;
  if (!doc) {
    return null;
  }
  if (cache.doc !== doc || cache.k !== app.step) {
    cache.doc = doc;
    cache.k = app.step;
    cache.state = app.step >= doc.tokens.length ? doc.finalState : doc.stateAt(app.step);
  }
  return cache.state;
}
