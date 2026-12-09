/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Import and export a project as a BTL file: the page library ("Bibliothek") of
 * InfoTool, the Btx software of InfoTeSys for PCs (InfoTool/Btx-1 for subscribers,
 * InfoTool/Btx-3 for providers), whose screens show libraries as C:\INFOTOOL\BTL\*.BTL and
 * licence numbers of the form ITS10377 ("Das große Buch zu BTX", pp. 376-377).
 *
 * Sources: Hans Hübner's retrotex (code.netzhansa.com/hanshuebner/retrotex), used with his
 * permission: its sk-layout.txt lists the fields of the page header ("Seitenkopf") with
 * offsets, its btl-page.lisp reads such files, and its history holds ccc.btl, a real file of
 * the Chaos Computer Club's offering from February 1987 (samples/ccc-1987/). Where the
 * layout leaves a choice open, export does what that file does.
 *
 * File: a 16 KB file header, then one 2 KB record per page. Of the header only the creation
 * date and time are understood (BCD at 0x30); the 1987 file also holds an InfoTool licence
 * number ("ITS30674") and "InfoCept03" there and keeps an index of its pages, which readers
 * do not need and export leaves out. A record starts with the 206-byte page header; the variable parts
 * (choices, rows 1 and 24, decoder definitions, build code) follow it in that order and are
 * found through offset/length pairs counted from the start of the record. Numbers are
 * little endian, flags are numbered from the most significant bit, page numbers are "BCD+"
 * (each digit + 1 in a nibble, 0 ends, the ninth byte is the sheet letter, a = 1).
 *
 * Custom characters and colors live in "decoder definition" areas that a page names in up
 * to three fields (SKOSDRQ1-3); the center sent them before the page and skipped those the
 * terminal already had. In the 1987 file they belong to ordinary pages of the provider
 * (655321000a, and the start page for its sub-pages). Export writes them as records of
 * their own, with free ids of the form <base>99<n>a, which also lets a page with many
 * custom characters fit: its build code alone must fit in the record.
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
/** Rows 1 and 24 are 34 characters each in every record of the 1987 file. */
const ROW_AREA = 34;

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
  // SKOCSEIT ("Kz für Combinedseite"): the 1987 file sets it on every sheet after a.
  laterSheet: [27, 3],
  ownDecoderDefinitions: [27, 7], // SKODRCSV
  buildCode: [28, 0], // SKOACODV
  fields: [28, 2], // SKOFBEDA
  choices: [28, 3], // SKOAWMDA
  transparent: [28, 5], // SKOTRANS
  // Not named in the layout; set on every page of the 1987 file.
  always: [30, 1],
  clearScreen: [30, 3], // SKOFSBGH
  choicesWithSheet: [30, 7], // SKOQSAM2
  information: [34, 0], // SKOISEIT
  dialog: [34, 1], // SKODSEIT
  message: [34, 2], // SKOMSEIN
};

/** Offset/length pairs of the variable parts. */
const AREA = {
  choices: 126, // SKOAMPTR / SKOAMLEN
  row1: 136, // SKOHQPT1 / SKOHQLE1
  row24: 142, // SKOHQPT4 / SKOHQLE4
  decoder: 146, // SKODRPTR / SKODRLEN
  buildCode: 154, // SKOACPTR / SKOACLEN
};

/** Record length (SKOLANGE), rows (SKOANZBZ), row 1 colors (SKOFAZE1). */
const LENGTH_FIELD = 16;
const ROWS_FIELD = 18;
const ROW1_COLORS = 135;
const PAGE_NUMBER = 1;
const DATE_FIELD = 0x30;
/** Share of the pages that decides the provider number of an imported file. */
const PROVIDER_SHARE = 0.8;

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
    setFlag(this.buf, FLAG.always);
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

  /**
   * Rows 1 and 24 as the 1987 file has them: the provider name padded to the full width
   * (the center drew its own header), an empty footer.
   *
   * @param {{name: string, color: number}} publisher
   */
  rows(publisher) {
    const name = textBytes(publisher.name);
    this.buf[ROW1_COLORS] = (publisher.color << 4) | 8;
    this.area(AREA.row1, [...name, ...new Array(Math.max(0, ROW_AREA - name.length)).fill(0x20)]);
    this.area(AREA.row24, new Array(ROW_AREA).fill(0x20));
  }

  finish() {
    // The 1987 file gives the length rounded up to an even number.
    putWord(this.buf, LENGTH_FIELD, this.at + (this.at % 2));
    return this.buf;
  }
}

// ---- export ---------------------------------------------------------------------------

/** Room for decoder definitions in a record of their own, behind rows 1 and 24. */
const DECODER_CAPACITY = BTL_CAPACITY - 2 * ROW_AREA;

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
      if (current.length + bytesOf([...pending, g]).length > DECODER_CAPACITY) {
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
 * The choices area: the number of keys, the number of slots, an index byte per key (slot
 * number, 0 for none), then the slots. A slot is the target's digits (8 bytes, sheet a), or,
 * when a target is another sheet, region and full page number (10 bytes, SKOQSAM2); the
 * 1987 file only has the short form.
 *
 * @param {string} id
 * @param {Record<string, string>} links
 * @returns {{bytes: number[], twoDigit: boolean, withSheet: boolean}}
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
  const targets = Object.fromEntries(keys.map((k) => [k, resolveTarget(links[k])]));
  const withSheet = Object.values(targets).some((t) => !t.endsWith('a'));
  /** @type {number[]} */
  const slots = [];
  let count = 0;
  const index = order.map((key) => {
    if (!(key in targets)) {
      return 0;
    }
    const number = encodePageNumber(targets[key]);
    slots.push(...(withSheet ? [0, ...number] : number.slice(0, 8)));
    return ++count;
  });
  return { bytes: [order.length, count, ...index, ...slots], twoDigit, withSheet };
}

/**
 * @typedef {object} RecordContext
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
  // '#' to the next sheet is what the center did anyway; the 1987 file leaves it out.
  if (ctx.next && links['#'] !== undefined && resolveTarget(links['#']) === ctx.next) {
    delete links['#'];
  }
  const choices = choicesArea(id, links);

  const w = new RecordWriter(id);
  setFlag(w.buf, FLAG.information);
  setFlag(w.buf, FLAG.buildCode);
  if (!id.endsWith('a')) {
    setFlag(w.buf, FLAG.laterSheet);
  }
  if (doc.meta.clearScreen !== false) {
    setFlag(w.buf, FLAG.clearScreen);
  }
  if (choices.twoDigit) {
    setFlag(w.buf, FLAG.twoDigitChoices);
  }
  if (choices.withSheet) {
    setFlag(w.buf, FLAG.choicesWithSheet);
  }
  if (Object.keys(links).length > 0) {
    setFlag(w.buf, FLAG.choices);
    w.area(AREA.choices, choices.bytes);
  }
  w.rows(ctx.publisher);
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
    pageRecord(`${base}a`, doc, { publisher, next: null, decoderPage: () => `${base}990a` });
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
 * @param {{date?: Date}} [opts] creation time written into the file header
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
      setFlag(w.buf, FLAG.information);
      setFlag(w.buf, FLAG.ownDecoderDefinitions);
      w.rows(project.publisher);
      w.area(AREA.decoder, chunk);
      records.push(w.finish());
    }
    return id;
  };

  for (const id of ids) {
    const next = nextSubPage(id);
    records.push(pageRecord(id, project.pages[id].doc, {
      publisher: project.publisher,
      next: next && project.pages[next] ? next : null,
      decoderPage,
    }));
  }

  const out = new Uint8Array(FILE_HEADER + records.length * RECORD);
  const date = opts.date ?? new Date();
  // Two-digit years: the files were written in the 1980s and 1990s.
  const bcd = (/** @type {number} */ n) => ((Math.floor(n / 10) % 10) << 4) | (n % 10);
  out.set([date.getFullYear() % 100, date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds()].map(bcd), DATE_FIELD);
  records.forEach((r, i) => out.set(r, FILE_HEADER + i * RECORD));
  return out;
}

// ---- import ---------------------------------------------------------------------------

/**
 * @param {Uint8Array} record
 * @returns {Record<string, string>}
 */
function readChoices(record) {
  // Later sheets of the 1987 file carry choices without the SKOAWMDA flag; the area decides.
  const area = readArea(record, AREA.choices);
  if (!area) {
    return {};
  }
  const order = hasFlag(record, FLAG.twoDigitChoices) ? TWO_DIGIT_KEYS : ONE_DIGIT_KEYS;
  const withSheet = hasFlag(record, FLAG.choicesWithSheet);
  const slotLength = withSheet ? 10 : 8;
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
    if (withSheet) {
      target = decodePageNumber(area, at + 1);
    } else {
      // The short slot holds the digits only; the target is sheet a.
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
 * The provider number of a file: the longest digit prefix that most of its pages share. A
 * file can also carry a few pages of other numbers (the 1987 file has 0a and 99a, for
 * example); those are left out of the project.
 *
 * @param {string[]} ids
 * @returns {string}
 */
function providerOf(ids) {
  let base = '';
  for (let n = 1; ; n++) {
    /** @type {Map<string, number>} */
    const counts = new Map();
    for (const id of ids) {
      if (id.length > n) {
        const p = id.slice(0, n);
        counts.set(p, (counts.get(p) ?? 0) + 1);
      }
    }
    const best = [...counts].filter(([p]) => /^[0-9]+$/.test(p)).sort((a, b) => b[1] - a[1])[0];
    if (!best || best[1] < ids.length * PROVIDER_SHARE) {
      return base;
    }
    base = best[0];
  }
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
  const withBuildCode = [...records.keys()].filter((id) => {
    const record = /** @type {Uint8Array} */ (records.get(id));
    // The 1987 file has pages with build code whose SKOACODV flag is not set; the area
    // decides, as in retrotex.
    return (readArea(record, AREA.buildCode)?.length ?? 0) > 0;
  }).sort();
  if (withBuildCode.length === 0) {
    throw new BtlError('The BTL file contains no page with build code.');
  }
  const base = providerOf(withBuildCode);
  if (!base) {
    throw new BtlError(`The pages of the BTL file share no provider number: ${withBuildCode.slice(0, 10).join(', ')}.`);
  }
  const others = withBuildCode.filter((id) => !id.startsWith(base));
  if (others.length > 0) {
    warnings.push(`Left out pages of other numbers than ${base}: ${others.join(', ')}.`);
  }

  /** @type {Set<string>} */
  const missing = new Set();
  /**
   * What the center sent for a page: the decoder definitions it names, its own, its build
   * code. The later sheets of the 1987 file do not clear the screen but redraw all of it.
   *
   * @param {string} id
   * @returns {number[]}
   */
  const streamOf = (id) => {
    const record = /** @type {Uint8Array} */ (records.get(id));
    /** @type {number[]} */
    const out = hasFlag(record, FLAG.clearScreen) ? [...RESET] : [];
    for (const field of DECODER_FIELDS) {
      const ref = decodePageNumber(record, field);
      if (!ref || ref === id) {
        continue;
      }
      const def = records.get(ref);
      const area = def ? readArea(def, AREA.decoder) : null;
      if (area) {
        out.push(...area);
      } else {
        missing.add(ref);
      }
    }
    out.push(...(readArea(record, AREA.decoder) ?? []), ...(readArea(record, AREA.buildCode) ?? []));
    return out;
  };

  /** @type {Project['pages']} */
  const pages = {};
  for (const id of withBuildCode.filter((x) => x.startsWith(base))) {
    const record = /** @type {Uint8Array} */ (records.get(id));
    if (hasFlag(record, FLAG.dialog) || hasFlag(record, FLAG.message)) {
      warnings.push(`${id} is a ${hasFlag(record, FLAG.dialog) ? 'dialog' : 'message'} page; only its picture and choices are imported.`);
    }
    if (hasFlag(record, FLAG.fields) || hasFlag(record, FLAG.transparent)) {
      warnings.push(`${id} has input fields or transparent data, which are not imported.`);
    }
    const links = readChoices(record);
    const next = nextSubPage(id);
    if (next && records.has(next) && !('#' in links)) {
      links['#'] = next;
    }
    const doc = documentFromState(decode(Uint8Array.from(streamOf(id))).state, {
      links,
      clearScreen: hasFlag(record, FLAG.clearScreen),
    });
    pages[id] = { title: id, doc };
  }
  if (missing.size > 0) {
    warnings.push(`The file lacks the decoder definitions of ${[...missing].sort().join(', ')}; pages that use them may miss colors or custom characters.`);
  }

  const ids = Object.keys(pages);
  const start = pages[`${base}a`] ? `${base}a` : ids[0];
  const row1 = readArea(/** @type {Uint8Array} */ (records.get(start)), AREA.row1);
  const name = (row1 && bytesText(row1)) || base;
  const color = /** @type {Uint8Array} */ (records.get(start))[ROW1_COLORS] >> 4;
  return {
    project: {
      format: 'btx-project',
      version: 1,
      name,
      base,
      publisher: { name, color: color <= 7 ? color : 7 },
      start,
      pages,
    },
    warnings,
  };
}
