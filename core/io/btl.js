/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Import and export a project as a BTL file, the format in which providers and the
 * Btx center exchanged pages.
 *
 * Source of the layout: Hans Hübner's retrotex (code.netzhansa.com/hanshuebner/retrotex),
 * whose sk-layout.txt lists the fields of the page header ("Seitenkopf") with offsets and
 * whose btl-page.lisp reads such files; used with his permission. As far as is known no
 * real BTL files have survived: agencies kept pages in their own tools' formats and BTL
 * only carried them to and from the center. This module therefore follows retrotex's
 * reader exactly, and where the layout leaves something open it is noted below.
 *
 * File: a 16 KB file header, of which only the creation date (BCD YY MM DD at 0x30) is
 * known, then one 2 KB record per page. A record starts with the 206-byte page header;
 * the variable parts (choices, row 1, decoder definitions, build code) follow it and are
 * found through offset/length pairs counted from the start of the record. Numbers are
 * little endian, flags are numbered from the most significant bit, page numbers are
 * "BCD+" (each digit + 1 in a nibble, 0 ends, the ninth byte is the sheet letter, a = 1).
 *
 * Custom characters and colors went into separate "decoder definition" pages that a page
 * names in up to three fields (SKOSDRQ1-3); the center sent them before the page and
 * skipped those the terminal already had. Export does the same, which also lets a page with
 * many custom characters fit: its build code alone must fit in the record. Which page
 * numbers agencies gave decoder definition pages is not known; export uses free ids of the
 * form <base>99<n>a.
 */

import { encode, drcsDefinitions, drcsUnits } from '../encoder.js';
import { decode } from '../decode.js';
import { documentFromState } from '../document.js';
import { firstDifference } from '../screen.js';
import { validateProject, nextSubPage, resolveTarget } from '../project.js';
import { textToGlyphs, glyphsToText } from '../text.js';

/** @typedef {import('../types').Project} Project */
/** @typedef {import('../types').PageDocument} PageDocument */
/** @typedef {import('../types').Glyph} Glyph */

const FILE_HEADER = 0x4000;
const RECORD = 0x800;
const SK_SIZE = 206;
/** Room for the variable parts of a record. */
export const BTL_CAPACITY = RECORD - SK_SIZE;
const DECODER_FIELDS = [95, 105, 115];

/** The reset the center sent before a page whose header asks to clear the screen. */
const RESET = [0x1f, 0x2f, 0x42];

/** Choice keys of an information page, in the order of the index table (sk-choice-mapping). */
const ONE_DIGIT_KEYS = ['#', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const TWO_DIGIT_KEYS = ['#', '0', ...Array.from({ length: 90 }, (_, i) => String(i + 10))];

/**
 * Flags as [byte offset, bit number from the most significant bit] (sk-layout.txt).
 * @type {Record<string, [number, number]>}
 */
const FLAG = {
  twoDigitChoices: [27, 0], // SKOWM2ST
  chainedSheetFollows: [27, 2], // SKOVBLAT
  lastSheet: [27, 6], // SKOLBLAT
  buildCode: [28, 0], // SKOACODV
  fields: [28, 2], // SKOFBEDA
  choices: [28, 3], // SKOAWMDA
  transparent: [28, 5], // SKOTRANS
  clearScreen: [30, 3], // SKOFSBGH
  choicesWithSheet: [30, 7], // SKOQSAM2
  information: [34, 0], // SKOISEIT
};

/** Offset/length pairs of the variable parts. */
const AREA = {
  choices: 126, // SKOAMPTR / SKOAMLEN
  row1: 136, // SKOHQPT1 / SKOHQLE1
  decoder: 146, // SKODRPTR / SKODRLEN
  buildCode: 154, // SKOACPTR / SKOACLEN
};

/** Record length (SKOLANGE), rows (SKOANZBZ), row 1 colors (SKOFAZE1), digits of the provider number (SKOSZEST). */
const LENGTH_FIELD = 16;
const ROWS_FIELD = 18;
const ROW1_COLORS = 135;
const BASE_DIGITS = 80;
const PAGE_NUMBER = 1;
const DATE_FIELD = 0x30;

export class BtlError extends Error {}

// ---- low-level fields ----------------------------------------------------------------

/**
 * @param {Uint8Array} buf
 * @param {number} offset
 * @param {number} value
 */
function putWord(buf, offset, value) {
  buf[offset] = value & 0xff;
  buf[offset + 1] = value >> 8;
}

/**
 * @param {Uint8Array} buf
 * @param {number} offset
 */
function getWord(buf, offset) {
  return buf[offset] | (buf[offset + 1] << 8);
}

/**
 * @param {Uint8Array} buf
 * @param {[number, number]} flag
 */
function setFlag(buf, [offset, bit]) {
  buf[offset] |= 0x80 >> bit;
}

/**
 * @param {Uint8Array} buf
 * @param {[number, number]} flag
 */
function hasFlag(buf, [offset, bit]) {
  return (buf[offset] & (0x80 >> bit)) !== 0;
}

/**
 * A page id as BCD+ (9 bytes): up to 16 digits, then the sheet letter.
 *
 * @param {string} id e.g. "77771b"
 * @returns {number[]}
 */
export function encodePageNumber(id) {
  const m = /^([0-9]{1,16})([a-z])$/.exec(id);
  if (!m) {
    throw new BtlError(`"${id}" is not a page id BTL can hold (up to 16 digits and a letter).`);
  }
  const nibbles = [...m[1]].map((d) => Number(d) + 1);
  const out = new Array(9).fill(0);
  for (let i = 0; i < nibbles.length; i++) {
    out[i >> 1] |= (i % 2 === 0 ? nibbles[i] << 4 : nibbles[i]);
  }
  out[8] = m[2].charCodeAt(0) - 0x60;
  return out;
}

/**
 * @param {Uint8Array} buf
 * @param {number} offset
 * @returns {string | null} null when the field is empty
 */
export function decodePageNumber(buf, offset) {
  let digits = '';
  for (let i = 0; i < 8; i++) {
    const hi = buf[offset + i] >> 4;
    const lo = buf[offset + i] & 0x0f;
    if (hi === 0) {
      break;
    }
    digits += String(hi - 1);
    if (lo === 0) {
      break;
    }
    digits += String(lo - 1);
  }
  if (digits === '') {
    return null;
  }
  const sheet = buf[offset + 8];
  if (sheet < 1 || sheet > 26) {
    throw new BtlError(`Page number ${digits} has no valid sheet letter (byte ${sheet}).`);
  }
  return digits + String.fromCharCode(0x60 + sheet);
}

/**
 * Text for row 1 as the center wrote it: G0 characters, G2 ones through SS2.
 *
 * @param {string} text
 * @returns {number[]}
 */
function textBytes(text) {
  return textToGlyphs(text).flatMap((g) => {
    if (g.set === 'primary') {
      return g.diacritic ? [0x19, g.diacritic, g.code] : [g.code];
    }
    if (g.set === 'supplementary') {
      return [0x19, g.code];
    }
    throw new BtlError(`The character set ${g.set} cannot appear in the provider name.`);
  });
}

/**
 * @param {Uint8Array} bytes
 * @returns {string}
 */
function bytesText(bytes) {
  /** @type {Glyph[]} */
  const glyphs = [];
  for (let i = 0; i < bytes.length; i++) {
    if (bytes[i] === 0x19 && i + 1 < bytes.length) {
      const code = bytes[++i];
      if (code >= 0x41 && code <= 0x4f && i + 1 < bytes.length) {
        glyphs.push({ set: 'primary', code: bytes[++i], diacritic: code });
      } else {
        glyphs.push({ set: 'supplementary', code });
      }
    } else if (bytes[i] >= 0x20 && bytes[i] < 0x7f) {
      glyphs.push({ set: 'primary', code: bytes[i] });
    }
  }
  return glyphsToText(glyphs).trim();
}

/**
 * @param {Uint8Array} record
 * @param {number} area
 * @returns {Uint8Array | null}
 */
function readArea(record, area) {
  const ptr = getWord(record, area);
  const len = getWord(record, area + 2);
  if (ptr === 0) {
    return null;
  }
  if (ptr + len > RECORD) {
    throw new BtlError(`An area of page ${decodePageNumber(record, PAGE_NUMBER)} ends beyond its record.`);
  }
  return record.subarray(ptr, ptr + len);
}

/** Lays out the variable parts of one record behind its page header. */
class RecordWriter {
  /** @param {string} id */
  constructor(id) {
    this.id = id;
    this.buf = new Uint8Array(RECORD);
    this.at = SK_SIZE;
    this.buf.set(encodePageNumber(id), PAGE_NUMBER);
    putWord(this.buf, ROWS_FIELD, 24);
  }

  /**
   * @param {number} area
   * @param {ArrayLike<number>} bytes
   */
  area(area, bytes) {
    if (bytes.length === 0) {
      return;
    }
    if (this.at + bytes.length > RECORD) {
      throw new BtlError(`Page ${this.id} needs ${this.at + bytes.length - SK_SIZE} bytes, but a BTL record has room for ${BTL_CAPACITY}.`);
    }
    putWord(this.buf, area, this.at);
    putWord(this.buf, area + 2, bytes.length);
    this.buf.set(bytes, this.at);
    this.at += bytes.length;
  }

  finish() {
    putWord(this.buf, LENGTH_FIELD, this.at);
    return this.buf;
  }
}

// ---- export ---------------------------------------------------------------------------

/**
 * Colors and custom characters of a page in chunks that each fit a decoder definition
 * record, cut between characters. A chunk that starts inside a set repeats the format
 * header without deleting the set, so the characters of the earlier chunk stay.
 *
 * @param {PageDocument} doc
 * @param {Uint8Array} colors
 * @returns {number[][]}
 */
function decoderChunks(doc, colors) {
  /** @type {number[][]} */
  const chunks = [[...colors]];
  for (const def of drcsDefinitions(doc)) {
    /** @type {{code: number, data: number[]}[]} */
    let pending = [];
    let deleting = def.deleting;
    const bytesOf = (/** @type {{code: number, data: number[]}[]} */ glyphs) =>
      [...def.header(deleting), ...drcsUnits(glyphs, def.step).flat()];
    for (const g of def.glyphs) {
      const current = chunks[chunks.length - 1];
      if (current.length + bytesOf([...pending, g]).length > BTL_CAPACITY) {
        if (pending.length > 0) {
          current.push(...bytesOf(pending));
          deleting = false;
        }
        pending = [];
        chunks.push([]);
      }
      pending.push(g);
    }
    if (pending.length > 0) {
      chunks[chunks.length - 1].push(...bytesOf(pending));
    }
  }
  return chunks.filter((c) => c.length > 0);
}

/**
 * The choices area: an index byte per key (slot number, 0 for none), then 10-byte slots of
 * region (unused, 0) and target page number.
 *
 * @param {string} id
 * @param {Record<string, string>} links
 * @returns {{bytes: number[], twoDigit: boolean}}
 */
function choicesArea(id, links) {
  const keys = Object.keys(links);
  const single = keys.filter((k) => /^[1-9]$/.test(k));
  const double = keys.filter((k) => /^[0-9]{2}$/.test(k));
  if (single.length > 0 && double.length > 0) {
    throw new BtlError(`Page ${id} mixes one-digit (${single.join(', ')}) and two-digit choices (${double.join(', ')}); a BTL page has either.`);
  }
  const twoDigit = double.length > 0;
  const order = twoDigit ? TWO_DIGIT_KEYS : ONE_DIGIT_KEYS;
  const unknown = keys.filter((k) => !order.includes(k));
  if (unknown.length > 0) {
    throw new BtlError(`Page ${id} has choices a BTL page cannot hold: ${unknown.join(', ')}.`);
  }
  /** @type {number[]} */
  const slots = [];
  const index = order.map((key) => {
    if (!(key in links)) {
      return 0;
    }
    slots.push(0, ...encodePageNumber(resolveTarget(links[key])));
    return slots.length / 10;
  });
  return { bytes: [order.length, slots.length / 10, ...index, ...slots], twoDigit };
}

/**
 * @typedef {object} RecordContext
 * @property {string} base provider number
 * @property {{name: string, color: number}} publisher
 * @property {string | null} next the follow-up sheet, when the project has it
 * @property {(chunk: number[]) => string} decoderPage page id of the decoder definition
 *   record that holds the chunk
 */

/**
 * The record of one page. Throws when the page cannot be a BTL page.
 *
 * @param {string} id
 * @param {PageDocument} doc
 * @param {RecordContext} ctx
 * @returns {Uint8Array}
 */
function pageRecord(id, doc, ctx) {
  const { parts } = encode(doc);
  const chunks = decoderChunks(doc, parts.colors);
  if (chunks.length > DECODER_FIELDS.length) {
    throw new BtlError(`Page ${id} needs ${chunks.length} decoder definition pages for its colors and custom characters; BTL allows ${DECODER_FIELDS.length}.`);
  }
  // The guarantee the encoder gives for a page must hold for what the center would send.
  const stream = Uint8Array.from([...RESET, ...chunks.flat(), ...parts.content]);
  const diff = firstDifference(doc, decode(stream).state);
  if (diff) {
    throw new BtlError(`Page ${id} does not survive the split into decoder definitions: ${diff.what}.`);
  }

  const links = { ...doc.meta.links };
  // Without a '#' choice the center sent the next sheet; written down, the file says the
  // same as the project.
  if (ctx.next && !('#' in links)) {
    links['#'] = ctx.next;
  }
  const choices = choicesArea(id, links);

  const w = new RecordWriter(id);
  setFlag(w.buf, FLAG.information);
  setFlag(w.buf, FLAG.buildCode);
  setFlag(w.buf, FLAG.choicesWithSheet);
  setFlag(w.buf, ctx.next ? FLAG.chainedSheetFollows : FLAG.lastSheet);
  if (doc.meta.clearScreen !== false) {
    setFlag(w.buf, FLAG.clearScreen);
  }
  if (choices.twoDigit) {
    setFlag(w.buf, FLAG.twoDigitChoices);
  }
  if (Object.keys(links).length > 0) {
    setFlag(w.buf, FLAG.choices);
    w.area(AREA.choices, choices.bytes);
  }
  w.buf[BASE_DIGITS] = ctx.base.length;
  w.buf[ROW1_COLORS] = ctx.publisher.color << 4;
  w.area(AREA.row1, textBytes(ctx.publisher.name));
  chunks.forEach((chunk, i) => {
    w.buf.set(encodePageNumber(ctx.decoderPage(chunk)), DECODER_FIELDS[i]);
  });
  w.area(AREA.buildCode, parts.content);
  return w.finish();
}

/**
 * Why a page could not be part of a BTL file, so that page generators can choose a
 * variant that fits (a picture with custom characters instead of mosaics, for example).
 * The page is tried as the provider's start page: its own number may not be known yet.
 *
 * @param {PageDocument} doc
 * @param {{name: string, color: number}} publisher
 * @param {string} base
 * @returns {string | null} null when it fits
 */
export function btlPageProblem(doc, publisher, base) {
  try {
    pageRecord(`${base}a`, doc, { base, publisher, next: null, decoderPage: () => `${base}990a` });
    return null;
  } catch (e) {
    if (e instanceof BtlError) {
      return e.message;
    }
    throw e;
  }
}

/**
 * @param {Project} project
 * @param {{date?: Date}} [opts] creation date written into the file header
 * @returns {Uint8Array}
 */
export function exportBtl(project, opts = {}) {
  const errors = validateProject(project).filter((i) => i.severity === 'error');
  if (errors.length > 0) {
    throw new BtlError(`The project cannot be exported: ${errors.map((e) => e.message).join(' ')}`);
  }
  const ids = Object.keys(project.pages).sort();
  const taken = new Set(ids);
  /** @type {Map<string, string>} chunk bytes -> decoder page id */
  const decoderPages = new Map();
  /** @type {Uint8Array[]} */
  const records = [];

  /** @param {number[]} chunk */
  const decoderPage = (chunk) => {
    const key = chunk.join(',');
    let id = decoderPages.get(key);
    if (!id) {
      let n = 0;
      while (taken.has(`${project.base}99${n}a`)) {
        n++;
      }
      id = `${project.base}99${n}a`;
      taken.add(id);
      decoderPages.set(key, id);
      const w = new RecordWriter(id);
      w.area(AREA.decoder, chunk);
      records.push(w.finish());
    }
    return id;
  };

  for (const id of ids) {
    const next = nextSubPage(id);
    const chained = Boolean(next && project.pages[next]);
    records.push(pageRecord(id, project.pages[id].doc, {
      base: project.base,
      publisher: project.publisher,
      next: chained ? next : null,
      decoderPage,
    }));
  }

  const out = new Uint8Array(FILE_HEADER + records.length * RECORD);
  const date = opts.date ?? new Date();
  // The field holds two-digit years only; the files were written in the 1980s and 1990s.
  const bcd = (/** @type {number} */ n) => ((Math.floor(n / 10) % 10) << 4) | (n % 10);
  out.set([bcd(date.getFullYear() % 100), bcd(date.getMonth() + 1), bcd(date.getDate())], DATE_FIELD);
  records.forEach((r, i) => out.set(r, FILE_HEADER + i * RECORD));
  return out;
}

// ---- import ---------------------------------------------------------------------------

/**
 * @param {Uint8Array} record
 * @returns {Record<string, string>}
 */
function readChoices(record) {
  const area = hasFlag(record, FLAG.choices) ? readArea(record, AREA.choices) : null;
  if (!area) {
    return {};
  }
  const order = hasFlag(record, FLAG.twoDigitChoices) ? TWO_DIGIT_KEYS : ONE_DIGIT_KEYS;
  const slotLength = hasFlag(record, FLAG.choicesWithSheet) ? 10 : 8;
  const count = area[0];
  /** @type {Record<string, string>} */
  const links = {};
  for (let i = 0; i < count && i < order.length; i++) {
    const slot = area[2 + i] - 1;
    if (slot < 0) {
      continue;
    }
    const at = 2 + count + slot * slotLength;
    let target;
    if (slotLength === 10) {
      target = decodePageNumber(area, at + 1);
    } else {
      // Without sheet letters the slot holds 8 bytes of digits; the target is sheet a.
      const padded = new Uint8Array(9);
      padded.set(area.subarray(at, at + 8));
      padded[8] = 1;
      target = decodePageNumber(padded, 0);
    }
    if (target) {
      links[order[i]] = target;
    }
  }
  return links;
}

/**
 * @param {Uint8Array} bytes a BTL file
 * @returns {{project: Project, warnings: string[]}}
 */
export function importBtl(bytes) {
  if (bytes.length < FILE_HEADER + RECORD || (bytes.length - FILE_HEADER) % RECORD !== 0) {
    throw new BtlError(`This is not a BTL file: ${bytes.length} bytes is not a 16 KB header followed by 2 KB records.`);
  }
  /** @type {string[]} */
  const warnings = [];
  /** @type {Map<string, Uint8Array>} */
  const records = new Map();
  for (let at = FILE_HEADER; at < bytes.length; at += RECORD) {
    const record = bytes.subarray(at, at + RECORD);
    const id = decodePageNumber(record, PAGE_NUMBER);
    if (id) {
      records.set(id, record);
    }
  }
  const decoderIds = new Set([...records.values()].flatMap((r) =>
    DECODER_FIELDS.map((f) => decodePageNumber(r, f)).filter((x) => x !== null)));

  /** @type {Project['pages']} */
  const pages = {};
  let base = '';
  let publisherName = '';
  let publisherColor = 7;
  for (const [id, record] of [...records].sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (decoderIds.has(id)) {
      continue;
    }
    const build = hasFlag(record, FLAG.buildCode) ? readArea(record, AREA.buildCode) : null;
    if (!build) {
      warnings.push(`Skipped ${id}: it has no build code.`);
      continue;
    }
    if (!hasFlag(record, FLAG.information)) {
      warnings.push(`${id} is not an information page; only its picture and choices are imported.`);
    }
    if (hasFlag(record, FLAG.fields) || hasFlag(record, FLAG.transparent)) {
      warnings.push(`${id} has input fields or transparent data, which are not imported.`);
    }
    /** @type {number[]} */
    const definitions = [];
    for (const field of DECODER_FIELDS) {
      const ref = decodePageNumber(record, field);
      if (!ref) {
        continue;
      }
      const def = records.get(ref);
      const area = def ? readArea(def, AREA.decoder) : null;
      if (!area) {
        throw new BtlError(`Page ${id} needs the decoder definitions of page ${ref}, which the file does not contain.`);
      }
      definitions.push(...area);
    }
    const clearScreen = hasFlag(record, FLAG.clearScreen);
    const stream = Uint8Array.from([...(clearScreen ? RESET : []), ...definitions, ...build]);
    const doc = documentFromState(decode(stream).state, { links: readChoices(record), clearScreen });
    pages[id] = { title: id, doc };

    if (!base && record[BASE_DIGITS] > 0 && record[BASE_DIGITS] < id.length) {
      base = id.slice(0, record[BASE_DIGITS]);
    }
    const row1 = readArea(record, AREA.row1);
    if (!publisherName && row1) {
      publisherName = bytesText(row1);
      publisherColor = record[ROW1_COLORS] >> 4 <= 7 ? record[ROW1_COLORS] >> 4 : 7;
    }
  }

  const ids = Object.keys(pages);
  if (ids.length === 0) {
    throw new BtlError('The BTL file contains no page with build code.');
  }
  if (!base) {
    // Without the provider number's length, the digits all pages share stand in for it.
    base = ids.reduce((prefix, id) => {
      let n = 0;
      while (n < prefix.length && prefix[n] === id[n]) {
        n++;
      }
      return prefix.slice(0, n);
    }, ids[0].slice(0, -1)).replace(/[a-z]$/, '');
  }
  const outside = ids.filter((id) => !id.startsWith(base));
  if (outside.length > 0) {
    throw new BtlError(`Pages ${outside.join(', ')} do not belong to provider ${base}.`);
  }
  const name = publisherName || base;
  return {
    project: {
      format: 'btx-project',
      version: 1,
      name,
      base,
      publisher: { name, color: publisherColor },
      start: pages[`${base}a`] ? `${base}a` : ids.sort()[0],
      pages,
    },
    warnings,
  };
}
