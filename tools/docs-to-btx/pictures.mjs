/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Illustrations that are CEPT examples go on a Btx page as the example itself.
 *
 * Most pictures of the format documentation are renders of a few CEPT bytes (text, mosaic
 * grids, layer diagrams). Converting such a picture to mosaics again destroys exactly what it
 * shows, so the Btx pages decode the example (core/decode.js) and copy its cells at 1:1 cell
 * size into the picture area, together with the custom characters and colors it needs. That
 * is also what a real decoder shows, so scaled-up pictures are shown at native size.
 *
 * Several inputs (a side-by-side picture) share a page while their colors, DCLUTs and custom
 * characters agree and they fit in 40 columns, otherwise each gets a page of its own.
 */

import { decode } from '../../core/decode.js';
import { documentFromState, cloneDocument } from '../../core/document.js';
import { applyOp } from '../../core/edit.js';
import { removeBtxIcon } from '../../core/btx-icon.js';
import { LAYOUT } from '../../core/templates.js';
import { spaceGlyph } from '../../core/terminal.js';
import { parseHex, parseRange } from '../render-example.mjs';

/** @typedef {import('../../core/types').PageDocument} PageDocument */
/** @typedef {import('../../docs/images/format/examples.mjs').Example} Example */

const CELL_COLS = 40;
const CELL_ROWS = 24;
/** Columns between two examples on one page. */
const GAP = 2;

/**
 * One input of an example: the decoded page and the part of it the picture shows.
 *
 * @typedef {object} Part
 * @property {PageDocument} doc
 * @property {number} r0 first row, 0-based
 * @property {number} r1 end row, exclusive
 * @property {number} c0 first column
 * @property {number} c1 end column, exclusive
 */

/**
 * @param {Example} example
 * @returns {Part[]}
 */
export function exampleParts(example) {
  // The same stream twice (two flash phases) is one input for a decoder that flashes by itself.
  return example.hex.filter((hex, i) => example.hex.indexOf(hex) === i).map((hex) => {
    const doc = documentFromState(decode(parseHex(hex)).state);
    if (example.reveal) {
      // The viewer's reveal key is not part of the stream; showing the revealed state means
      // the characters are no longer concealed.
      for (const row of doc.cells) {
        for (const cell of row) {
          cell.attr.conceal = false;
        }
      }
    }
    const [r0, r1] = parseRange(example.rows, CELL_ROWS);
    const [c0, c1] = parseRange(example.cols, CELL_COLS);
    return { doc, r0, r1, c0, c1 };
  });
}

/**
 * Effective background of a row of the example: what shows behind transparent cells.
 *
 * @param {PageDocument} doc
 * @param {number} row
 */
const rowColor = (doc, row) => doc.rowBg[row] ?? doc.screenBg;

/** @param {unknown} a @param {unknown} b */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Whether two inputs can share one page: they must agree on everything that is global to a
 * page (color map, DCLUTs, custom characters, the background of rows they share).
 *
 * @param {Part} a
 * @param {Part} b
 */
function compatible(a, b) {
  if (!same(a.doc.colorMap, b.doc.colorMap) || !same(a.doc.dclut4, b.doc.dclut4) || !same(a.doc.dclut16, b.doc.dclut16)) {
    return false;
  }
  for (const [key, set] of Object.entries(a.doc.drcs)) {
    const other = b.doc.drcs[key];
    if (other && (other.width !== set.width || other.height !== set.height || other.bits !== set.bits)) {
      return false;
    }
    for (const [code, glyph] of Object.entries(set.glyphs)) {
      if (other?.glyphs[Number(code)] && !same(other.glyphs[Number(code)], glyph)) {
        return false;
      }
    }
  }
  const rows = Math.min(a.r1 - a.r0, b.r1 - b.r0);
  for (let k = 0; k < rows; k++) {
    if (rowColor(a.doc, a.r0 + k) !== rowColor(b.doc, b.r0 + k)) {
      return false;
    }
  }
  return true;
}

/**
 * Split the inputs of an example into pages: greedy, in order.
 *
 * @param {Part[]} parts
 * @returns {number[][]} indexes of the inputs of each page
 */
export function groupParts(parts) {
  /** @type {number[][]} */
  const groups = [];
  parts.forEach((part, i) => {
    const group = groups[groups.length - 1];
    if (group) {
      const width = group.reduce((s, k) => s + parts[k].c1 - parts[k].c0 + GAP, 0) + part.c1 - part.c0;
      if (width <= CELL_COLS && group.every((k) => compatible(parts[k], part))) {
        group.push(i);
        return;
      }
    }
    groups.push([i]);
  });
  return groups;
}

/**
 * @typedef {object} Placement
 * @property {number} input index of the input of the example
 * @property {number} row 1-based row of the top left cell
 * @property {number} col 1-based column
 * @property {number} rows
 * @property {number} cols
 */

/**
 * Copy the cells of some inputs into the picture area of a page at 1:1 size, centered,
 * with the custom characters, colors and row backgrounds they need. The page is changed
 * only when everything fits.
 *
 * @param {PageDocument} doc the page with its frame
 * @param {Part[]} parts all inputs of the example
 * @param {number[]} group the inputs to place
 * @param {{first: number, rows: number}} area first row (1-based) and height of the picture area
 * @returns {{ok: true, regions: Placement[]} | {ok: false, reason: string}}
 */
export function placeParts(doc, parts, group, area) {
  const first = placePartsOn(doc, parts, group, area);
  if (first.ok || !/already defined|changes dclut/.test(first.reason)) {
    return first;
  }
  // The example brings its own custom characters, which want the code positions of the icon
  // in the title bar: such a page goes without the icon.
  const bare = cloneDocument(doc);
  removeBtxIcon(bare, { row: LAYOUT.titleRow, col: LAYOUT.iconCol });
  const second = placePartsOn(bare, parts, group, area);
  if (second.ok) {
    applyOp(doc, { type: 'replace', doc: bare });
  }
  return second.ok ? second : first;
}

/**
 * @param {PageDocument} doc
 * @param {Part[]} parts
 * @param {number[]} group
 * @param {{first: number, rows: number}} area
 * @returns {{ok: true, regions: Placement[]} | {ok: false, reason: string}}
 */
function placePartsOn(doc, parts, group, area) {
  const chosen = group.map((i) => parts[i]);
  const height = Math.max(...chosen.map((p) => p.r1 - p.r0));
  const width = chosen.reduce((s, p) => s + p.c1 - p.c0, 0) + GAP * (chosen.length - 1);
  if (height > area.rows || width > CELL_COLS) {
    return { ok: false, reason: `needs ${width} x ${height} cells, the picture area has ${CELL_COLS} x ${area.rows}` };
  }
  const trial = cloneDocument(doc);
  const used = usedColors(trial);
  const top = area.first - 1 + Math.floor((area.rows - height) / 2);
  let left = Math.floor((CELL_COLS - width) / 2);
  /** @type {Placement[]} */
  const regions = [];
  /** @type {(number | null)[]} */
  const band = new Array(height).fill(null);
  for (const index of group) {
    const part = parts[index];
    const src = part.doc;
    // Colors: entries 16-31 are page wide, so one the frame already uses cannot change.
    for (let i = 16; i < 32; i++) {
      if (!same(src.colorMap[i], trial.colorMap[i])) {
        if (used.has(i)) {
          return { ok: false, reason: `redefines color ${i}, which the page uses` };
        }
        applyOp(trial, { type: 'color', index: i, rgb: src.colorMap[i] });
      }
    }
    for (const table of /** @type {const} */ (['dclut4', 'dclut16'])) {
      if (!same(src[table], trial[table])) {
        if (Object.keys(trial.drcs).length > 0) {
          return { ok: false, reason: `changes ${table}, which custom characters of the page use` };
        }
        applyOp(trial, { type: 'dclut', table, entries: src[table] });
      }
    }
    for (const [key, set] of Object.entries(src.drcs)) {
      const have = trial.drcs[key];
      if (have && (have.width !== set.width || have.height !== set.height || have.bits !== set.bits)) {
        return { ok: false, reason: `custom character set ${key} is already defined differently` };
      }
      if (!have) {
        applyOp(trial, { type: 'drcsFormat', key, width: set.width, height: set.height, bits: set.bits });
      }
      for (const [code, glyph] of Object.entries(set.glyphs)) {
        const old = trial.drcs[key].glyphs[Number(code)];
        if (old && !same(old, glyph)) {
          return { ok: false, reason: `custom character ${key} ${code} is already defined differently` };
        }
        applyOp(trial, { type: 'drcsGlyph', key, code: Number(code), glyph });
      }
    }
    // The row background of the picture band is what the example shows behind transparent cells.
    for (let k = 0; k < part.r1 - part.r0; k++) {
      band[k] = rowColor(src, part.r0 + k);
    }
    /** @type {Extract<import('../../core/types').EditOp, {type: 'cells'}>['changes']} */
    const changes = [];
    for (let r = part.r0; r < part.r1; r++) {
      for (let c = part.c0; c < part.c1; c++) {
        const cell = src.cells[r][c];
        // A custom character that was never defined shows as blank (the 0x22 of a two-part
        // character); a space is the same picture without the encoder's warning.
        const undefinedDrcs = cell.glyph.set === 'drcs' && !src.drcs[cell.glyph.drcs ?? '1/40']?.glyphs[cell.glyph.code];
        changes.push({ row: top + r - part.r0, col: left + c - part.c0, glyph: undefinedDrcs ? spaceGlyph() : cell.glyph, attr: cell.attr });
      }
    }
    applyOp(trial, { type: 'cells', changes });
    regions.push({ input: index, row: top + 1, col: left + 1, rows: part.r1 - part.r0, cols: part.c1 - part.c0 });
    left += part.c1 - part.c0 + GAP;
  }
  band.forEach((color, k) => {
    applyOp(trial, { type: 'rowBg', row: top + k, color });
  });
  applyOp(doc, { type: 'replace', doc: trial });
  return { ok: true, regions };
}

/**
 * Color map entries a page uses in its cells and backgrounds.
 *
 * @param {PageDocument} doc
 * @returns {Set<number>}
 */
function usedColors(doc) {
  const used = new Set([doc.screenBg]);
  for (const color of doc.rowBg) {
    if (color !== null) {
      used.add(color);
    }
  }
  for (const row of doc.cells) {
    for (const cell of row) {
      used.add(cell.attr.fg);
      used.add(cell.attr.bg);
    }
  }
  return used;
}
