/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Page generators in the style of 1980s/90s Btx providers.
 *
 * Every generator returns a finished PageDocument built with applyOp, so the result is an
 * ordinary page the user can keep editing. They share one layout (rows are 1-based, as
 * the user counts them):
 *
 *   1        free: the server draws the publisher name here
 *   3-4      title bar, a telephone icon and the title in white double height on a lighter bar
 *   5        subtitle (cyan), right: page counter
 *   6        hairline separator
 *   7-21     content
 *   23       hint bar ("Ihre Wahl", "Zurueck: *#", "weiter mit #")
 *   24       free: the server draws the page number and the input line here
 *
 * The look follows corpus pages such as 104900a (menu with leader dots, keys at the right)
 * and the Gesamtuebersicht (page 0): dark blue page, brighter title bar, white text, yellow
 * keys and hints.
 *
 * Generators fail with a RangeError instead of cutting text: a menu item that silently
 * lost its last letters would be worse than an error that says what to shorten.
 */

import { createDocument } from './document.js';
import { applyOp } from './edit.js';
import { textToGlyphs, wrapGlyphs } from './text.js';
import { to4 } from './encoder.js';
import { placeBtxIcon } from './btx-icon.js';

/** @typedef {import('./types').PageDocument} PageDocument */
/** @typedef {import('./types').Glyph} Glyph */
/** @typedef {import('./types').Attributes} Attributes */
/** @typedef {import('./types').Project} Project */

const TRANSPARENT = 8;
const COLS = 40;
const TITLE_ROW = 3;
const SUBTITLE_ROW = 5;
const SEPARATOR_ROW = 6;
const FIRST_BODY_ROW = 7;
const LAST_BODY_ROW = 21;
const HINT_ROW = 23;
/** Columns of the telephone icon at the left of the title bar. */
const ICON_COLS = 3;
/** The icon starts where the subtitle starts, so title bar and subtitle share one left edge. */
/** Columns where text may start and end (1-based); column 1 and 40 stay empty like in the originals. */
const LEFT = 3;
const RIGHT = 38;
/** The icon starts where the subtitle starts, so title bar and subtitle share one left edge. */
const ICON_COL = LEFT - 1;

/**
 * The page grid shared by every generator, so tools that lay out their own content (the
 * Markdown converter in tools/docs-to-btx) keep the look of the templates. Rows and columns
 * are 1-based.
 */
export const LAYOUT = { cols: COLS, titleRow: TITLE_ROW, subtitleRow: SUBTITLE_ROW, separatorRow: SEPARATOR_ROW, firstBodyRow: FIRST_BODY_ROW, lastBodyRow: LAST_BODY_ROW, hintRow: HINT_ROW, left: LEFT, right: RIGHT, iconCol: ICON_COL };

/** Color map entries used when no palette is given, and the palette slots otherwise. */
const THEME_DEFAULT = { bg: 12, bar: 4, title: 7, subtitle: 6, text: 7, key: 3, hint: 3, line: 6 };
const THEME_PALETTE = { ...THEME_DEFAULT, bg: 16, bar: 17 };

/**
 * @typedef {object} PageStyle
 * @property {string[]} [palette] "#rrggbb" entries for color map 16-31; the first becomes the page
 *   background and the second the title bar, so a provider can have its own colors
 * @property {boolean} [icon] false leaves out the small telephone icon at the left of the title bar (default: shown)
 * @property {string} [logo] short emblem, drawn at the right of the title bar (up to 8 characters)
 * @property {string} [subtitle] cyan line below the title bar
 * @property {string} [hint] left text of the hint bar
 */

/**
 * Collects cell changes in 1-based coordinates and applies them as one operation.
 */
export class Sheet {
  /**
   * @param {PageStyle} style
   * @param {string} title
   */
  constructor(style, title) {
    this.doc = createDocument();
    /** @type {import('./types').EditOp[]} */
    this.ops = [];
    /** @type {Extract<import('./types').EditOp, {type: 'cells'}>['changes']} */
    this.changes = [];
    this.theme = style.palette ? THEME_PALETTE : THEME_DEFAULT;

    if (style.palette) {
      if (style.palette.length > 16 || style.palette.some((c) => !/^#[0-9a-fA-F]{6}$/.test(c))) {
        throw new RangeError('A palette has up to 16 entries written as "#rrggbb".');
      }
      style.palette.forEach((hex, i) => {
        const rgb = [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
        this.ops.push({ type: 'color', index: 16 + i, rgb: /** @type {import('./types').Rgb} */ (to4(/** @type {import('./types').Rgb} */ (rgb)).map((v) => v * 17)) });
      });
    }

    // The server header and footer rows stay on the black screen; the page area gets its
    // color as row backgrounds, like the originals (screen background black).
    for (let r = 2; r <= 23; r++) {
      this.ops.push({ type: 'rowBg', row: r - 1, color: this.theme.bg });
    }
    for (const r of [TITLE_ROW, TITLE_ROW + 1, HINT_ROW]) {
      this.ops.push({ type: 'rowBg', row: r - 1, color: this.theme.bar });
    }

    const titleGlyphs = textToGlyphs(title);
    const logo = style.logo === undefined ? [] : textToGlyphs(style.logo);
    if (logo.length > 8) {
      throw new RangeError('The logo is too long; use at most 8 characters.');
    }
    // Like page *1909# of the RetroText offering: the icon in the two rows of the title bar,
    // one blank column, then the title in double height.
    const titleCol = style.icon === false ? 2 : ICON_COL + ICON_COLS + 1;
    const room = RIGHT - titleCol - (logo.length > 0 ? logo.length + 1 : 0);
    if (titleGlyphs.length > room) {
      throw new RangeError(`The title "${title}" needs ${titleGlyphs.length} columns in double height; at most ${room} fit.`);
    }
    if (style.icon !== false) {
      placeBtxIcon(this.doc, { row: TITLE_ROW, col: ICON_COL });
    }
    this.put(TITLE_ROW, titleCol, titleGlyphs, { fg: this.theme.title, size: 'dh' });
    if (logo.length > 0) {
      this.put(TITLE_ROW, RIGHT - logo.length + 1, logo, { fg: 7 });
    }
    if (style.subtitle) {
      this.line(SUBTITLE_ROW, LEFT - 1, style.subtitle, { fg: this.theme.subtitle }, RIGHT - LEFT + 2);
    }
    // G3 5/1 is the thin centered horizontal line.
    this.put(SEPARATOR_ROW, 1, Array.from({ length: COLS }, () => /** @type {Glyph} */ ({ set: 'mosaic3', code: 0x51 })), { fg: this.theme.line });
  }

  /**
   * @param {number} row 1-based
   * @param {number} col 1-based
   * @param {Glyph[]} glyphs
   * @param {Partial<Attributes>} attr
   */
  put(row, col, glyphs, attr) {
    glyphs.forEach((glyph, i) => {
      this.changes.push({ row: row - 1, col: col - 1 + i, glyph, attr: { bg: TRANSPARENT, ...attr } });
    });
  }

  /**
   * Text that must fit in `width` cells.
   *
   * @param {number} row
   * @param {number} col
   * @param {string} text
   * @param {Partial<Attributes>} attr
   * @param {number} width
   */
  line(row, col, text, attr, width) {
    const glyphs = textToGlyphs(text);
    if (glyphs.length > width) {
      throw new RangeError(`"${text}" needs ${glyphs.length} columns; at most ${width} fit.`);
    }
    this.put(row, col, glyphs, attr);
  }

  /**
   * The hint bar in row 23.
   *
   * @param {string} left
   * @param {string} [right]
   */
  hints(left, right = '') {
    const l = textToGlyphs(left);
    const r = textToGlyphs(right);
    if (l.length + r.length + 2 > RIGHT - LEFT + 1) {
      throw new RangeError('The hint texts are too long for one row.');
    }
    this.put(HINT_ROW, LEFT, l, { fg: this.theme.hint });
    this.put(HINT_ROW, RIGHT - r.length + 1, r, { fg: this.theme.text });
  }

  /**
   * @param {Record<string, string>} links
   * @returns {PageDocument}
   */
  finish(links) {
    applyOp(this.doc, { type: 'batch', ops: [...this.ops, { type: 'cells', changes: this.changes }, { type: 'meta', patch: { links } }] });
    return this.doc;
  }
}

/**
 * @typedef {object} MenuItem
 * @property {string} key what the user types, "1" to "99" (or "#")
 * @property {string} label
 * @property {string} target page id the key leads to
 */

/**
 * A menu: numbered choices, the way most Leitseiten looked.
 *
 * Up to 7 items are set double spaced, up to 15 single spaced. With `leaders` the keys
 * stand at the right behind a row of dots, as on the pages of the Bundespost itself.
 *
 * @param {PageStyle & {title: string, items: MenuItem[], leaders?: boolean}} opts
 * @returns {PageDocument}
 */
export function menuPage(opts) {
  const { items } = opts;
  if (items.length === 0 || items.length > 15) {
    throw new RangeError(`A menu holds 1 to 15 items, got ${items.length}.`);
  }
  const sheet = new Sheet(opts, opts.title);
  const spacing = items.length <= 7 ? 2 : 1;
  const first = spacing === 2 ? FIRST_BODY_ROW + 1 : FIRST_BODY_ROW;
  /** @type {Record<string, string>} */
  const links = {};

  items.forEach((item, i) => {
    if (!/^(#|[0-9]{1,2})$/.test(item.key)) {
      throw new RangeError(`Menu key "${item.key}" must be 0-99.`);
    }
    if (item.key in links) {
      throw new RangeError(`Menu key "${item.key}" is used twice.`);
    }
    links[item.key] = item.target;
    const row = first + i * spacing;
    if (opts.leaders) {
      const label = textToGlyphs(item.label);
      const key = textToGlyphs(item.key);
      const dots = RIGHT - LEFT + 1 - label.length - key.length;
      if (dots < 2) {
        throw new RangeError(`Menu label "${item.label}" is too long for the leader layout.`);
      }
      sheet.put(row, LEFT, label, { fg: sheet.theme.text });
      sheet.put(row, LEFT + label.length, Array.from({ length: dots }, () => /** @type {Glyph} */ ({ set: 'primary', code: 0x2e })), { fg: sheet.theme.text });
      sheet.put(row, RIGHT - key.length + 1, key, { fg: sheet.theme.key });
    } else {
      // "1  Nachrichten": the key in the accent color, two spaces, the label.
      const key = textToGlyphs(item.key);
      sheet.put(row, LEFT, key, { fg: sheet.theme.key });
      sheet.line(row, LEFT + 3, item.label, { fg: sheet.theme.text }, RIGHT - LEFT - 2);
    }
  });
  sheet.hints(opts.hint ?? 'Ihre Wahl', 'Zur\u00fcck: *#');
  return sheet.finish(links);
}

/** Lines of body text between the separator and the hint bar. */
export const TEXT_LINES = LAST_BODY_ROW - FIRST_BODY_ROW + 1;

/**
 * Word-wrapped text under a title bar.
 *
 * @param {PageStyle & {title: string, text: string, next?: string, counter?: string}} opts
 *   next: page the '#' key leads to; counter: e.g. "1/3", shown in the subtitle row
 * @returns {PageDocument}
 */
export function textPage(opts) {
  const lines = wrapGlyphs(opts.text, RIGHT - LEFT + 1);
  while (lines.length > 0 && lines[lines.length - 1].length === 0) {
    lines.pop();
  }
  if (lines.length > TEXT_LINES) {
    throw new RangeError(`The text needs ${lines.length} lines; ${TEXT_LINES} fit on a page. Use textPages() to split it.`);
  }
  const sheet = new Sheet(opts, opts.title);
  if (opts.counter) {
    const counter = textToGlyphs(opts.counter);
    sheet.put(SUBTITLE_ROW, RIGHT - counter.length + 1, counter, { fg: sheet.theme.subtitle });
  }
  lines.forEach((glyphs, i) => {
    sheet.put(FIRST_BODY_ROW + i, LEFT, glyphs, { fg: sheet.theme.text });
  });
  sheet.hints('Zur\u00fcck: *#', opts.next ? 'weiter mit #' : '');
  return sheet.finish(opts.next ? { '#': opts.next } : {});
}

/**
 * Text that is longer than a page, split between paragraphs where possible, one page per
 * part, with a page counter.
 *
 * @param {PageStyle & {title: string, text: string, ids?: string[], next?: string}} opts
 *   ids: page ids of the parts, in order, to chain them with '#'; next: where '#' leads
 *   after the last part
 * @returns {PageDocument[]}
 */
export function textPages(opts) {
  const chunks = chunk(opts.text, TEXT_LINES);
  const total = chunks.length;
  return chunks.map((text, i) => textPage({
    ...opts,
    text,
    counter: total > 1 ? `${i + 1}/${total}` : undefined,
    next: i < total - 1 ? opts.ids?.[i + 1] : opts.next,
  }));
}

/**
 * Cut a text into parts of at most `max` wrapped lines, between paragraphs if possible
 * and between words otherwise.
 *
 * @param {string} text
 * @param {number} max
 * @returns {string[]}
 */
function chunk(text, max) {
  /** @type {string[]} */
  const parts = [];
  let current = '';
  for (const paragraph of text.replace(/\r\n?/g, '\n').split('\n')) {
    const candidate = current === '' ? paragraph : `${current}\n${paragraph}`;
    if (wrapGlyphs(candidate, RIGHT - LEFT + 1).length <= max) {
      current = candidate;
      continue;
    }
    if (current !== '') {
      parts.push(current);
      current = '';
    }
    // The paragraph alone is longer than a page: cut it between words.
    let rest = paragraph;
    while (wrapGlyphs(rest, RIGHT - LEFT + 1).length > max) {
      const words = rest.split(' ');
      let head = '';
      for (const w of words) {
        const next = head === '' ? w : `${head} ${w}`;
        if (wrapGlyphs(next, RIGHT - LEFT + 1).length > max) {
          break;
        }
        head = next;
      }
      parts.push(head);
      rest = rest.slice(head.length).trimStart();
    }
    current = rest;
  }
  if (current !== '' || parts.length === 0) {
    parts.push(current);
  }
  return parts.map((p) => p.replace(/\n+$/, ''));
}

/**
 * @typedef {object} IndexEntry
 * @property {string} number page number as typed after *, e.g. "77771" or "77771b"
 * @property {string} label
 */

/**
 * An overview ("Inhaltsverzeichnis"): one row per page, the label, dots, and the page
 * number the user types as *number#.
 *
 * @param {PageStyle & {title?: string, entries: IndexEntry[], next?: string, counter?: string}} opts
 * @returns {PageDocument}
 */
export function indexPage(opts) {
  const { entries } = opts;
  const rows = LAST_BODY_ROW - FIRST_BODY_ROW + 1;
  if (entries.length === 0 || entries.length > rows) {
    throw new RangeError(`An index page holds 1 to ${rows} entries, got ${entries.length}.`);
  }
  const sheet = new Sheet({ subtitle: 'Seite w\u00e4hlen: *Nummer#', ...opts }, opts.title ?? 'Inhaltsverzeichnis');
  if (opts.counter) {
    const counter = textToGlyphs(opts.counter);
    sheet.put(SUBTITLE_ROW, RIGHT - counter.length + 1, counter, { fg: sheet.theme.subtitle });
  }
  entries.forEach((entry, i) => {
    const label = textToGlyphs(entry.label);
    const number = textToGlyphs(entry.number);
    const dots = RIGHT - LEFT + 1 - label.length - number.length;
    if (dots < 2) {
      throw new RangeError(`Index label "${entry.label}" is too long for page number ${entry.number}.`);
    }
    const row = FIRST_BODY_ROW + i;
    sheet.put(row, LEFT, label, { fg: sheet.theme.text });
    sheet.put(row, LEFT + label.length, Array.from({ length: dots }, () => /** @type {Glyph} */ ({ set: 'primary', code: 0x2e })), { fg: sheet.theme.text });
    sheet.put(row, RIGHT - number.length + 1, number, { fg: sheet.theme.key });
  });
  sheet.hints(opts.hint ?? 'Zur\u00fcck: *#', opts.next ? 'weiter mit #' : '');
  return sheet.finish(opts.next ? { '#': opts.next } : {});
}

/**
 * The Inhaltsverzeichnis of a project: every page with its title, as many index pages as
 * needed.
 *
 * @param {Project} project
 * @param {{title?: string, exclude?: string[], ids?: string[], next?: string} & PageStyle} [opts]
 *   exclude: pages left out, e.g. the index pages themselves; ids: page ids the index pages
 *   will get, to chain them with '#'
 * @returns {PageDocument[]}
 */
export function projectIndex(project, opts = {}) {
  const skip = new Set(opts.exclude ?? []);
  const entries = Object.entries(project.pages)
    .filter(([id]) => !skip.has(id))
    .map(([id, p]) => ({ number: id, label: p.title }));
  const per = LAST_BODY_ROW - FIRST_BODY_ROW + 1;
  const count = Math.max(1, Math.ceil(entries.length / per));
  /** @type {PageDocument[]} */
  const docs = [];
  for (let i = 0; i < count; i++) {
    docs.push(indexPage({
      ...opts,
      entries: entries.slice(i * per, (i + 1) * per),
      counter: count > 1 ? `${i + 1}/${count}` : undefined,
      next: i < count - 1 ? opts.ids?.[i + 1] : opts.next,
    }));
  }
  return docs;
}
