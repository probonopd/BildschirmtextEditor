/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The editable page.
 *
 * A document holds what the user sees and edits: every cell with its resolved glyph and
 * attributes, the backgrounds, the redefinable colors, the custom characters and the page
 * metadata. It has no byte stream and no history of how cells got their attributes; that
 * is the decoder's business (decode) and the encoder's (encode).
 *
 * Documents are plain data, so they can be cloned, compared, stored as JSON and sent
 * between the UI and workers without conversion.
 */

import { defaultAttributes, defaultColorMap, spaceGlyph, BLACK } from './terminal.js';

/** @typedef {import('./types').PageDocument} PageDocument */
/** @typedef {import('./types').TerminalState} TerminalState */
/** @typedef {import('./types').PageMeta} PageMeta */

/**
 * A blank 40 x 24 page: spaces, white on transparent, black screen background, default
 * colors and no custom characters. This is what a decoder shows after a reset.
 *
 * @param {Partial<PageMeta>} [meta]
 * @returns {PageDocument}
 */
export function createDocument(meta = {}) {
  const rows = 24;
  const cols = 40;
  return {
    rows,
    cols,
    cells: Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => ({ glyph: spaceGlyph(), attr: defaultAttributes() }))),
    screenBg: BLACK,
    rowBg: new Array(rows).fill(null),
    colorMap: defaultColorMap(),
    dclut4: [0, 1, 2, 3],
    dclut16: Array.from({ length: 16 }, (_, i) => 16 + i),
    drcs: {},
    meta: { links: {}, clearScreen: true, ...meta },
  };
}

/**
 * Adopt a decoded screen as a document (docs/design/core.md, decision 8: switching from
 * stream editing to visual editing).
 *
 * @param {TerminalState} s
 * @param {Partial<PageMeta>} [meta]
 * @returns {PageDocument}
 */
export function documentFromState(s, meta = {}) {
  /** @type {PageDocument} */
  const doc = {
    rows: s.rows,
    cols: s.cols,
    cells: s.cells.map((row) => row.map((c) => ({ glyph: { ...c.glyph }, attr: { ...c.attr } }))),
    screenBg: s.screenBg,
    rowBg: [...s.rowBg],
    colorMap: s.colorMap.map((c) => /** @type {import('./types').Rgb} */ ([...c])),
    dclut4: [...s.dclut4],
    dclut16: [...s.dclut16],
    drcs: structuredClone(s.drcs),
    meta: { links: {}, clearScreen: true, ...meta },
  };
  return doc;
}

/**
 * @param {PageDocument} doc
 * @returns {PageDocument}
 */
export function cloneDocument(doc) {
  return structuredClone(doc);
}

/**
 * Serialize for saving. The format is plain JSON with a version number so that older
 * files can be migrated when the format grows.
 *
 * @param {PageDocument} doc
 * @returns {string}
 */
export function documentToJson(doc) {
  return JSON.stringify({ format: 'btx-page', version: 1, page: doc });
}

/**
 * @param {string} text
 * @returns {PageDocument}
 */
export function documentFromJson(text) {
  const data = JSON.parse(text);
  if (data?.format !== 'btx-page' || data.version !== 1) {
    throw new Error('Not a Bildschirmtext editor page file (expected format "btx-page", version 1).');
  }
  return /** @type {PageDocument} */ (data.page);
}
