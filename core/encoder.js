/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Document to CEPT bytes.
 *
 * How it works (docs/design/core.md, decisions 1, 4, 5):
 *
 * - The encoder keeps a simulated terminal (core/terminal.js) and runs every token it
 *   emits through it. It never has its own idea of what a byte does: to find out whether a
 *   cell still needs writing, it looks at the simulated screen.
 * - It writes in parallel mode. Parallel attributes are set once and then apply to every
 *   character written, which is simpler and usually shorter than serial attributes, whose
 *   controls take up a cell each.
 * - It writes only cells that differ from what the terminal already shows. After a reset
 *   the screen is all blank, so a mostly empty page becomes a short stream.
 * - At the end it decodes its own output from scratch and compares it with the document
 *   (core/screen.js). If anything differs it throws instead of returning bytes it has not
 *   verified.
 *
 * Every emitted piece carries an Intent, so the byte view can say why a byte is there
 * ("set foreground for row 5, column 3").
 */

import { tokenize } from './tokenizer.js';
import { createState, step, TRANSPARENT, BLACK, defaultColorMap } from './terminal.js';
import { decode } from './decode.js';
import { visualKey, firstDifference, isBlank, effectiveCell } from './screen.js';
import { coveredCells } from './render.js';

/** @typedef {import('./types').PageDocument} PageDocument */
/** @typedef {import('./types').TerminalState} TerminalState */
/** @typedef {import('./types').Attributes} Attributes */
/** @typedef {import('./types').Glyph} Glyph */
/** @typedef {import('./types').DocCell} DocCell */
/** @typedef {import('./types').Intent} Intent */
/** @typedef {import('./types').Problem} Problem */
/** @typedef {import('./types').DrcsGlyph} DrcsGlyph */

export class EncoderError extends Error {}

/**
 * @typedef {object} EncodeResult
 * @property {Uint8Array} bytes the complete, self-contained stream
 * @property {{offset: number, length: number, intent: Intent}[]} intents
 * @property {{colors: Uint8Array, drcs: Uint8Array, content: Uint8Array}} parts
 *   the stream split like a bildschirmtext server page set: color definitions (.pal),
 *   custom characters (.inc) and the page itself (.cept)
 * @property {Problem[]} problems warnings found while encoding
 */

/** Dot matrix sizes that Btx uses for DRCS, with their shorthand header byte (reference 3.9.6). */
const DRCS_SIZE_CODES = { '12x12': 0x46, '12x10': 0x47, '6x12': 0x4a, '6x10': 0x4b, '6x5': 0x4c, '6x6': 0x4f };

/**
 * Check what a Btx decoder cannot show. Errors make encoding impossible; warnings mean the
 * page will work but may surprise.
 *
 * @param {PageDocument} doc
 * @returns {Problem[]}
 */
export function validate(doc) {
  /** @type {Problem[]} */
  const problems = [];
  if (!(doc.cols === 40 && (doc.rows === 24 || doc.rows === 20))) {
    problems.push({ severity: 'error', code: 'format', message: `Btx pages are 40 x 24 or 40 x 20, not ${doc.cols} x ${doc.rows}.` });
  }
  for (const [key, set] of Object.entries(doc.drcs)) {
    for (const g of Object.values(set.glyphs)) {
      const size = `${g.width}x${g.height}`;
      if (!(size in DRCS_SIZE_CODES)) {
        problems.push({ severity: 'error', code: 'drcs-size', message: `Custom characters of ${size} dots are not supported by Btx decoders (set ${key}).` });
        break;
      }
      if (![1, 2, 4].includes(g.bits)) {
        problems.push({ severity: 'error', code: 'drcs-colors', message: `Custom characters need 2, 4 or 16 colors (set ${key}).` });
        break;
      }
    }
    for (const code of Object.keys(set.glyphs).map(Number)) {
      const g = set.glyphs[code];
      if (code < 0x21 || code > 0x7e) {
        problems.push({ severity: 'error', code: 'drcs-code', message: `Custom character code ${code.toString(16)} is outside 21-7E.` });
      } else if (drcsStep(g.width, g.height, g.bits) === 2 && set.glyphs[code + 1]) {
        // Real decoders store such a character in two code positions, so a character at the
        // next code overwrites half of it. Pages in the wild do this when they switch formats.
        problems.push({ severity: 'warning', code: 'drcs-step', message: `Character ${code.toString(16)} uses two code positions; character ${(code + 1).toString(16)} overlaps it on real decoders.` });
      }
    }
  }
  for (let r = 0; r < doc.rows; r++) {
    for (let c = 0; c < doc.cols; c++) {
      const g = doc.cells[r][c].glyph;
      if (g.set === 'greek') {
        problems.push({ severity: 'error', code: 'greek', message: 'The Greek set is not part of Btx.', row: r, col: c });
      }
      if (g.set === 'drcs' && !doc.drcs[g.drcs ?? '1/40']?.glyphs[g.code]) {
        problems.push({ severity: 'warning', code: 'drcs-undefined', message: 'Custom character used but not defined; it shows as blank.', row: r, col: c });
      }
    }
  }
  if (doc.dclut16.join() !== DEFAULT_DCLUT16.join()) {
    problems.push({ severity: 'warning', code: 'dclut16', message: 'A changed 16-color lookup table is written, but Profile 1 decoders only have to load the 4-color one; redefine colors 16-31 for safety.' });
  }
  return problems;
}

const DEFAULT_DCLUT16 = Array.from({ length: 16 }, (_, i) => 16 + i);

/**
 * @param {number} width
 * @param {number} height
 * @param {number} bits
 */
function drcsStep(width, height, bits) {
  return height >= 10 && width * bits === 24 ? 2 : 1;
}

/**
 * Encode a document.
 *
 * @param {PageDocument} doc
 * @returns {EncodeResult}
 */
export function encode(doc) {
  const problems = validate(doc);
  const errors = problems.filter((p) => p.severity === 'error');
  if (errors.length > 0) {
    throw new EncoderError(errors.map((p) => p.message).join(' '));
  }

  const w = new Writer();
  // General display reset into parallel mode: blank screen, default attributes and sets,
  // whatever the decoder showed before.
  w.emit([0x1f, 0x2f, 0x42], { why: 'reset' });
  const startColors = w.length;
  writeColors(w, doc);
  const startDrcs = w.length;
  writeDrcs(w, doc);
  const startContent = w.length;
  // The content part must also work on its own after a server-sent preamble, so it
  // re-selects parallel mode and the default sets without clearing the screen.
  w.emit([0x1f, 0x2f, 0x44], { why: 'parallel-mode' });
  writeBackgrounds(w, doc);
  writeCells(w, doc);

  const bytes = Uint8Array.from(w.bytes);
  verify(doc, bytes);
  return {
    bytes,
    intents: w.intents,
    parts: {
      colors: bytes.slice(startColors, startDrcs),
      drcs: bytes.slice(startDrcs, startContent),
      content: bytes.slice(startContent),
    },
    problems,
  };
}

/**
 * Decode the result from scratch and compare. This is the encoder's guarantee.
 *
 * @param {PageDocument} doc
 * @param {Uint8Array} bytes
 */
function verify(doc, bytes) {
  const { state } = decode(bytes);
  const diff = firstDifference(doc, state);
  if (diff) {
    const where = diff.row !== undefined ? ` at row ${diff.row + 1}, column ${(diff.col ?? -1) + 1}` : '';
    throw new EncoderError(`Encoder self-check failed: ${diff.what}${where}: expected ${diff.expected}, got ${diff.actual}.`);
  }
}

/**
 * Collects bytes and keeps a terminal in step with them.
 */
class Writer {
  constructor() {
    /** @type {number[]} */
    this.bytes = [];
    /** @type {{offset: number, length: number, intent: Intent}[]} */
    this.intents = [];
    /** @type {TerminalState} */
    this.sim = createState();
    this.tokenCount = 0;
  }

  get length() {
    return this.bytes.length;
  }

  /**
   * Emit bytes that form complete tokens, and run them through the simulated terminal.
   *
   * @param {number[]} bytes
   * @param {Intent} intent
   */
  emit(bytes, intent) {
    this.intents.push({ offset: this.bytes.length, length: bytes.length, intent });
    this.bytes.push(...bytes);
    // Every emit() call holds complete tokens (a unit runs to the end of its chunk), so
    // the chunk can be tokenized on its own.
    for (const t of tokenize(bytes)) {
      step(this.sim, t, this.tokenCount++);
    }
  }
}

// ---------------------------------------------------------------------------------------
// Colors

/**
 * Define the changed entries 16-31 of the color map with US 2/6 (reference 3.9.7), and the
 * 4-color DRCS lookup table if it differs from the default.
 *
 * @param {Writer} w
 * @param {PageDocument} doc
 */
function writeColors(w, doc) {
  const defaults = defaultColorMap();
  /** @type {number[]} */
  const changed = [];
  for (let i = 16; i < 32; i++) {
    if (to4(doc.colorMap[i]).join() !== to4(defaults[i]).join()) {
      changed.push(i);
    }
  }
  if (changed.length > 0) {
    const first = changed[0];
    const last = changed[changed.length - 1];
    w.emit([0x1f, 0x26, 0x20], { why: 'color-header' });
    /** @type {number[]} */
    const data = [];
    for (let i = first; i <= last; i++) {
      data.push(...packColor(to4(doc.colorMap[i])));
    }
    w.emit([0x1f, 0x26, ...String(first).split('').map((d) => d.charCodeAt(0)), ...data], { why: 'colors', row: first, col: last });
  }
  if (doc.dclut4.join() !== '0,1,2,3') {
    // Header: lookup table for DRCS (ICT 2/2 2/0), 5 bits per entry (3/5), entries are
    // color map indexes (4/0).
    w.emit([0x1f, 0x26, 0x20, 0x22, 0x20, 0x35, 0x40], { why: 'dclut-header' });
    w.emit([0x1f, 0x26, 0x30, ...doc.dclut4.map((v) => 0x40 | (v & 0x1f))], { why: 'dclut' });
  }
  if (doc.dclut16.join() !== DEFAULT_DCLUT16.join()) {
    // The 16-color table is DCLUT unit 1 (ICT 2/2 2/1), so that it cannot be mixed up with
    // the 4-color table (unit 0), which is the only one Profile 1 requires to be loadable.
    w.emit([0x1f, 0x26, 0x20, 0x22, 0x21, 0x35, 0x40], { why: 'dclut-header' });
    w.emit([0x1f, 0x26, 0x30, ...doc.dclut16.map((v) => 0x40 | (v & 0x1f))], { why: 'dclut' });
  }
}

/**
 * @param {import('./types').Rgb} rgb
 * @returns {number[]} 4-bit channels
 */
export function to4(rgb) {
  return rgb.map((v) => Math.max(0, Math.min(15, Math.round(v / 17))));
}

/**
 * Two bytes per color, each carrying R G B R G B from the most significant bits down:
 * 01 R3 G3 B3 R2 G2 B2, then 01 R1 G1 B1 R0 G0 B0 (reference 3.9.7).
 *
 * @param {number[]} c 4-bit R, G, B
 * @returns {number[]}
 */
export function packColor([r, g, b]) {
  /** @param {number} shift */
  const pair = (shift) =>
    (((r >> (shift + 1)) & 1) << 5) | (((g >> (shift + 1)) & 1) << 4) | (((b >> (shift + 1)) & 1) << 3) |
    (((r >> shift) & 1) << 2) | (((g >> shift) & 1) << 1) | ((b >> shift) & 1);
  return [0x40 | pair(2), 0x40 | pair(0)];
}

// ---------------------------------------------------------------------------------------
// Custom characters (DRCS)

/**
 * @param {Writer} w
 * @param {PageDocument} doc
 */
function writeDrcs(w, doc) {
  for (const def of drcsDefinitions(doc)) {
    w.emit(def.header(def.deleting), { why: 'drcs-header' });
    for (const unit of drcsUnits(def.glyphs, def.step)) {
      w.emit(unit, { why: 'drcs-patterns', row: unit[2] });
    }
  }
}

/**
 * @typedef {object} DrcsDefinition
 * @property {(deleting: boolean) => number[]} header the format header; a deleting one
 *   (ICS 2/8, or 2/9 for the second repertory) clears the set first
 * @property {boolean} deleting whether this definition is the first of its set
 * @property {number} step code distance between characters of this format
 * @property {{code: number, data: number[]}[]} glyphs the pattern bytes of each character
 */

/**
 * The custom characters of a document, per set and format, in the order a decoder must
 * receive them. Kept apart from the bytes so that a stream can be cut between characters,
 * as BTL export does to fit its 2 KB decoder definition pages.
 *
 * @param {PageDocument} doc
 * @returns {DrcsDefinition[]}
 */
export function drcsDefinitions(doc) {
  /** @type {DrcsDefinition[]} */
  const defs = [];
  for (const [key, set] of Object.entries(doc.drcs)) {
    const [repertory, finalHex] = key.split('/');
    const final = parseInt(finalHex, 16);
    // Characters keep the format they were defined with, and a set can hold several
    // formats when a page changed the header between definitions. Each format gets its own
    // header; only the first one deletes the old set, so characters from earlier pages
    // cannot leak into this one.
    /** @type {Map<string, number[]>} */
    const groups = new Map();
    for (const code of Object.keys(set.glyphs).map(Number).sort((x, y) => x - y)) {
      const g = set.glyphs[code];
      const format = `${g.width}x${g.height}x${g.bits}`;
      groups.set(format, [...(groups.get(format) ?? []), code]);
    }
    let first = true;
    for (const [format, codes] of groups) {
      const [width, height, bits] = format.split('x').map(Number);
      const ics = repertory === '2' ? 0x21 : 0x20;
      const size = /** @type {Record<string, number>} */ (DRCS_SIZE_CODES)[`${width}x${height}`];
      defs.push({
        header: (deleting) => [0x1f, 0x23, 0x20, ics + (deleting ? 8 : 0), 0x20, final, size, 0x40 + bits],
        deleting: first,
        step: drcsStep(width, height, bits),
        glyphs: codes.map((code) => ({ code, data: encodeDrcsGlyph(set.glyphs[code], width, height, bits) })),
      });
      first = false;
    }
  }
  return defs;
}

/**
 * One pattern unit per run of codes that follow each other at the format's step.
 *
 * @param {{code: number, data: number[]}[]} glyphs sorted by code
 * @param {number} step
 * @returns {number[][]}
 */
export function drcsUnits(glyphs, step) {
  /** @type {number[][]} */
  const units = [];
  let i = 0;
  while (i < glyphs.length) {
    const unit = [0x1f, 0x23, glyphs[i].code];
    let expected = glyphs[i].code;
    while (i < glyphs.length && glyphs[i].code === expected) {
      unit.push(...glyphs[i].data);
      expected += step;
      i++;
    }
    units.push(unit);
  }
  return units;
}

/**
 * Direct coding of one character: one block per bit plane, each introduced by its B byte
 * (3/0 for the lowest plane). Rows use the compact S commands where they fit.
 *
 * @param {DrcsGlyph} g
 * @param {number} width
 * @param {number} height
 * @param {number} bits
 * @returns {number[]}
 */
export function encodeDrcsGlyph(g, width, height, bits) {
  /** @type {number[]} */
  const out = [];
  for (let plane = 0; plane < bits; plane++) {
    const rows = Array.from({ length: height }, (_, y) =>
      Array.from({ length: width }, (_, x) => ((g.pixels[y]?.[x] ?? 0) >> plane) & 1));
    out.push(0x30 + plane, ...encodePlane(rows, width));
  }
  return out;
}

/**
 * @param {number[][]} rows 0/1 dots
 * @param {number} width 6 or 12, so every row is a whole number of 6-dot bytes
 * @returns {number[]}
 */
function encodePlane(rows, width) {
  /** @type {number[]} */
  const out = [];
  const same = (/** @type {number[]} */ a, /** @type {number[]} */ b) => a.every((v, i) => v === b[i]);
  let y = 0;
  while (y < rows.length) {
    const rest = rows.slice(y);
    if (rest.every((r) => r.every((v) => v === 0))) {
      out.push(0x20); // Sf: fill the rest of the character with 0
      return out;
    }
    if (y > 0 && rest.every((r) => same(r, rows[y - 1]))) {
      out.push(0x2e); // Sr: fill the rest with the last row
      return out;
    }
    if (y > 0 && same(rows[y], rows[y - 1])) {
      let n = 0;
      while (y + n < rows.length && n < 10 && same(rows[y + n], rows[y - 1])) {
        n++;
      }
      out.push(0x20 + n); // R1-R10: repeat the last row n times
      y += n;
      continue;
    }
    const row = rows[y];
    if (row.every((v) => v === 0)) {
      out.push(0x2c); // S0: a row of 0
    } else if (row.every((v) => v === 1)) {
      out.push(0x2d); // S1: a row of 1
    } else {
      for (let x = 0; x < width; x += 6) {
        let d = 0;
        for (let k = 0; k < 6; k++) {
          d = (d << 1) | (row[x + k] ?? 0);
        }
        out.push(0x40 | d);
      }
    }
    y++;
  }
  return out;
}

// ---------------------------------------------------------------------------------------
// Backgrounds

/**
 * Full-screen and full-row backgrounds (reference 3.2, full screen / full row attributes).
 *
 * @param {Writer} w
 * @param {PageDocument} doc
 */
function writeBackgrounds(w, doc) {
  if (w.sim.screenBg !== doc.screenBg) {
    w.emit(backgroundAttribute(w, 'screen', doc.screenBg), { why: 'screen-background' });
  }
  for (let r = 0; r < doc.rows; r++) {
    const want = doc.rowBg[r] ?? doc.screenBg;
    const have = w.sim.rowBg[r] ?? w.sim.screenBg;
    if (want !== have) {
      w.emit([0x1f, 0x41 + r, 0x41], { why: 'position', row: r, col: 0 });
      w.emit(backgroundAttribute(w, 'row', want), { why: 'row-background', row: r });
    }
  }
}

/**
 * ESC 2/3 2/0|2/1 Fe with a background color; switches the color table first if needed.
 *
 * @param {Writer} w
 * @param {'screen' | 'row'} scope
 * @param {number} color
 * @returns {number[]}
 */
function backgroundAttribute(w, scope, color) {
  /** @type {number[]} */
  const out = [];
  let fe = 0x5e; // TRB: transparent
  if (color !== TRANSPARENT) {
    const table = color >> 3;
    if (w.sim.clut !== table) {
      out.push(0x9b, 0x30 + table, 0x40);
    }
    fe = 0x50 + (color & 7);
  }
  out.push(0x1b, 0x23, scope === 'screen' ? 0x20 : 0x21, fe);
  return out;
}

// ---------------------------------------------------------------------------------------
// Cells

/**
 * Walk the page row by row and write every visible cell that the terminal does not show
 * yet.
 *
 * @param {Writer} w
 * @param {PageDocument} doc
 */
function writeCells(w, doc) {
  const covered = coveredCells(doc);
  /** @type {{row: number, col: number}[]} */
  const todo = [];
  for (let r = 0; r < doc.rows; r++) {
    for (let c = 0; c < doc.cols; c++) {
      if (!covered[r][c]) {
        todo.push({ row: r, col: c });
      }
    }
  }

  for (let i = 0; i < todo.length; i++) {
    const { row, col } = todo[i];
    const want = normalizedCell(doc, row, col);
    if (cellMatches(w, doc, row, col, want)) {
      continue;
    }
    writeCell(w, doc, row, col, want, todo.slice(i + 1, i + 3).map((p) => doc.cells[p.row][p.col].glyph));

    // Repeat: identical cells right after this one are written with RPT, which repeats the
    // last character with the current parallel attributes (reference 3.1).
    let n = 0;
    let k = i + 1;
    const width = isWide(want.attr.size) ? 2 : 1;
    while (k < todo.length && n < 63) {
      const next = todo[k];
      if (next.row !== row || next.col !== col + (n + 1) * width) {
        break;
      }
      const nc = normalizedCell(doc, next.row, next.col);
      if (visualKey(nc) !== visualKey(want) || cellMatches(w, doc, next.row, next.col, nc)) {
        break;
      }
      n++;
      k++;
    }
    if (n >= 2 && !want.glyph.diacritic) {
      w.emit([0x12, 0x40 + n], { why: 'repeat', row, col: col + width });
      i = k - 1;
    }
  }
}

/**
 * @param {import('./types').Size} size
 */
function isWide(size) {
  return size === 'dw' || size === 'ds';
}

/**
 * @param {PageDocument | TerminalState} page
 * @param {number} r
 * @param {number} c
 * @returns {DocCell}
 */
function normalizedCell(page, r, c) {
  return effectiveCell(page, r, c);
}

/**
 * Does the simulated terminal already show this cell as wanted?
 *
 * @param {Writer} w
 * @param {PageDocument} doc
 * @param {number} r
 * @param {number} c
 * @param {DocCell} want
 */
function cellMatches(w, doc, r, c, want) {
  const have = w.sim.cells[r][c];
  const haveNorm = normalizedCell(w.sim, r, c);
  if (visualKey(haveNorm) !== visualKey(want)) {
    return false;
  }
  if (want.glyph.set === 'drcs') {
    // The same code can show different shapes on different pages; the shape is fixed by the
    // DRCS definitions written earlier, so equal codes are enough here.
    return have.glyph.drcs === want.glyph.drcs;
  }
  return true;
}

/**
 * Position, attributes, character set, character.
 *
 * @param {Writer} w
 * @param {PageDocument} doc
 * @param {number} row
 * @param {number} col
 * @param {DocCell} want
 * @param {Glyph[]} lookahead the next glyphs, to choose between single and locking shifts
 */
function writeCell(w, doc, row, col, want, lookahead) {
  const a = want.attr;
  // Parallel double height grows upward: to put the upper half on `row`, write on the row
  // below (reference 3.3).
  const cursorRow = (a.size === 'dh' || a.size === 'ds') && row < doc.rows - 1 ? row + 1 : row;
  moveCursor(w, cursorRow, col);
  setAttributes(w, a, row, col);
  writeGlyph(w, want.glyph, lookahead, row, col);

  const have = normalizedCell(w.sim, row, col);
  if (visualKey(have) !== visualKey(want)) {
    throw new EncoderError(`Encoder could not produce row ${row + 1}, column ${col + 1}: wanted ${visualKey(want)}, got ${visualKey(have)}.`);
  }
}

/**
 * @param {Writer} w
 * @param {number} row
 * @param {number} col
 */
function moveCursor(w, row, col) {
  const cur = w.sim.cursor;
  if (cur.row === row && cur.col === col) {
    return;
  }
  if (cur.row === row && col > cur.col && col - cur.col <= 2) {
    // One or two APF are shorter than APA and keep the parallel attributes, which APA resets.
    w.emit(new Array(col - cur.col).fill(0x09), { why: 'position', row, col });
    return;
  }
  w.emit([0x1f, 0x41 + row, 0x41 + col], { why: 'position', row, col });
}

/**
 * Bring the parallel attribute record to `a`.
 *
 * @param {Writer} w
 * @param {Attributes} a
 * @param {number} row
 * @param {number} col
 */
function setAttributes(w, a, row, col) {
  const p = w.sim.parallel;
  const intent = (/** @type {string} */ why) => ({ why, row, col });

  /**
   * @param {number} color
   * @param {number} base 0x80 foreground, 0x90 background
   * @param {string} why
   */
  const setColor = (color, base, why) => {
    if (base === 0x90 && color === TRANSPARENT) {
      w.emit([0x9e], intent(why));
      return;
    }
    const table = color >> 3;
    if (w.sim.clut !== table) {
      w.emit([0x9b, 0x30 + table, 0x40], intent('color-table'));
    }
    w.emit([base + (color & 7)], intent(why));
  };

  if (p.fg !== a.fg) {
    setColor(a.fg, 0x80, 'foreground');
  }
  if (p.bg !== a.bg) {
    setColor(a.bg, 0x90, 'background');
  }
  if (p.size !== a.size) {
    w.emit([{ normal: 0x8c, dh: 0x8d, dw: 0x8e, ds: 0x8f }[a.size]], intent('size'));
  }
  if (p.flash !== a.flash) {
    /** @type {Record<string, number[]>} */
    const codes = {
      steady: [0x89], normal: [0x88], inverted: [0x9b, 0x30, 0x41], reduced: [0x9b, 0x31, 0x41],
      fast1: [0x9b, 0x32, 0x41], fast2: [0x9b, 0x33, 0x41], fast3: [0x9b, 0x34, 0x41],
    };
    w.emit(codes[a.flash], intent('flash'));
  }
  if (p.conceal !== a.conceal) {
    w.emit([a.conceal ? 0x98 : 0x9f], intent('conceal'));
  }
  if (p.lined !== a.lined) {
    w.emit([a.lined ? 0x9a : 0x99], intent('lined'));
  }
  if (p.invert !== a.invert) {
    w.emit([a.invert ? 0x9d : 0x9c], intent('invert'));
  }
  if (p.box !== a.box) {
    w.emit([a.box ? 0x8b : 0x8a], intent('box'));
  }
  if (p.marked !== a.marked) {
    w.emit([0x9b, 0x32, a.marked ? 0x53 : 0x54], intent('marked'));
  }
  if (p.protected !== a.protected) {
    w.emit([0x9b, 0x32, a.protected ? 0x50 : 0x51], intent('protected'));
  }
}

/**
 * Write one glyph. G0 (the primary set) always stays in the left half, so letters and
 * digits are plain bytes; the other sets are reached through the right half (GR) or a
 * single shift (reference 2.5).
 *
 * @param {Writer} w
 * @param {Glyph} g
 * @param {Glyph[]} lookahead
 * @param {number} row
 * @param {number} col
 */
function writeGlyph(w, g, lookahead, row, col) {
  const intent = { why: 'character', row, col };
  if (isBlank(g)) {
    w.emit([0x20], intent);
    return;
  }
  if (g.set === 'primary' && g.diacritic) {
    ensurePrimaryInGl(w, intent);
    const mark = reach(w, 'supplementary', null, g.diacritic, [g, ...lookahead], { why: 'diacritic', row, col });
    w.emit([...mark], { why: 'diacritic', row, col });
    w.emit([g.code], intent);
    return;
  }
  if (g.set === 'primary') {
    ensurePrimaryInGl(w, intent);
    w.emit([g.code], intent);
    return;
  }
  const bytes = reach(w, g.set, g.drcs ?? null, g.code, lookahead, intent);
  w.emit(bytes, intent);
}

/**
 * @param {Writer} w
 * @param {Intent} intent
 */
function ensurePrimaryInGl(w, intent) {
  if (w.sim.gl !== 0 || w.sim.g[0] !== 'primary') {
    if (w.sim.g[0] !== 'primary') {
      w.emit([0x1b, 0x28, 0x40], { ...intent, why: 'designate' });
    }
    w.emit([0x0f], { ...intent, why: 'shift' });
  }
}

/**
 * Make a set available and return the byte(s) that show `code` from it. Emits designations
 * and locking shifts as needed; returns a single shift plus code or a GR byte.
 *
 * @param {Writer} w
 * @param {import('./types').CharsetId} set
 * @param {string | null} drcs
 * @param {number} code
 * @param {Glyph[]} lookahead
 * @param {Intent} intent
 * @returns {number[]}
 */
function reach(w, set, drcs, code, lookahead, intent) {
  const s = w.sim;
  const holds = (/** @type {number} */ r) => s.g[r] === set && (set !== 'drcs' || s.gDrcs[r] === drcs);

  let reg = [1, 2, 3].find(holds);
  if (reg === undefined) {
    // Load the set into the register whose current set is needed least soon.
    const soon = lookahead.map((g) => g.set);
    const candidates = [3, 1, 2].filter((r) => !soon.includes(s.g[r]));
    reg = candidates[0] ?? 3;
    const designation = set === 'drcs'
      ? [0x1b, 0x28 + reg, 0x20, parseInt((drcs ?? '1/40').split('/')[1], 16)]
      : [0x1b, 0x28 + reg, { primary: 0x40, supplementary: 0x62, mosaic2: 0x63, mosaic3: 0x64, greek: 0x40, drcs: 0x40 }[set]];
    w.emit(designation, { ...intent, why: 'designate' });
  }

  if (code === 0x7f || code === 0x20) {
    // Positions 2/0 and 7/15 do not exist in the right half (A0 and FF are not characters),
    // so these two need the left half: a single shift, or a temporary locking shift.
    ensurePrimaryInGl(w, intent);
    if (reg === 2 || reg === 3) {
      return [reg === 2 ? 0x19 : 0x1d, code];
    }
    w.emit([0x0e], { ...intent, why: 'shift' });
    w.emit([code], intent);
    return [0x0f];
  }

  if (s.gr === reg) {
    return [code | 0x80];
  }
  const nextSame = lookahead.length > 0 && lookahead[0].set === set && !isBlank(lookahead[0]);
  if ((reg === 2 || reg === 3) && !nextSame) {
    return [reg === 2 ? 0x19 : 0x1d, code];
  }
  w.emit([0x1b, { 1: 0x7e, 2: 0x7d, 3: 0x7c }[reg] ?? 0x7e], { ...intent, why: 'shift' });
  return [code | 0x80];
}

export { BLACK };
