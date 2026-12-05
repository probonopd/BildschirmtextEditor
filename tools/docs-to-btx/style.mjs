/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Colors and navigation texts of the generated pages.
 *
 * The frame (title bar, hairline, hint bar) comes from core/templates.js; this module adds
 * what a long text needs on top: the colors of headings, emphasis, code and table heads,
 * the mosaic bullet, and the period navigation texts in the site's language. Corpus
 * pages (Bundespost, DB, CCC) use the same few colors: white text, yellow for headings
 * and keys, cyan for secondary information, a black band for technical listings.
 */

import { LAYOUT } from '../../core/templates.js';

/** Color map indexes of the first color table (0 black, 3 yellow, 6 cyan, 7 white). */
export const COLORS = {
  text: 7,
  heading: 3,
  bold: 3,
  code: 6,
  em: 2,
  ref: 6,
  link: 3,
  tableHead: 3,
  codeBlock: 3,
  codeBand: 0,
  rule: 6,
  bullet: 3,
  hint: 3,
};

/** Page width available for text, between the margins of the templates. */
export const WIDTH = LAYOUT.right - LAYOUT.left + 1;
/** Longest title: the title bar holds the icon (3 columns), a blank, the title and the price (7 characters and a blank). */
export const TITLE_MAX = LAYOUT.right - 4 - 1 - 8;
/** First and last row of the body; row 7 stays blank below the hairline like on corpus pages. */
export const BODY_FIRST = LAYOUT.firstBodyRow + 1;
export const BODY_LAST = LAYOUT.lastBodyRow;
export const BODY_ROWS = BODY_LAST - BODY_FIRST + 1;

/** G1 mosaic: the filled middle third of a cell, drawn as a small bar in front of list items. */
export const BULLET = /** @type {import('../../core/types').Glyph} */ ({ set: 'mosaic2', code: 0x2c });
/** G3 5/1: the thin centered horizontal line of the templates. */
export const HAIRLINE = /** @type {import('../../core/types').Glyph} */ ({ set: 'mosaic3', code: 0x51 });

/**
 * @typedef {object} Texts
 * @property {string} back  hint "back" (the *# key of the terminal)
 * @property {string} index hint "to the Leitseite"
 * @property {string} next  hint "next page"
 * @property {string} choose prompt of menus
 * @property {string} price price shown in the title bar; Btx prices were in DM
 * @property {string} chapter
 * @property {string} contents title of the index pages
 * @property {string} sources title of the footnote pages
 * @property {string} graphic subtitle of picture pages
 * @property {string} choosePage index page hint
 * @property {string} home label of key 0 in a chapter menu
 * @property {string} intro label of the text before the first section
 */

/** @type {Record<string, Texts>} */
export const TEXTS = {
  de: {
    back: 'Zurück: *#',
    index: 'Übersicht: 0',
    next: 'weiter mit #',
    choose: 'Ihre Wahl',
    price: '0,00 DM',
    chapter: 'Kapitel',
    contents: 'Inhaltsverzeichnis',
    sources: 'Quellen',
    graphic: 'Grafik',
    choosePage: 'Seite wählen: *Nummer#',
    intro: 'Einführung',
    home: 'Leitseite',
  },
  en: {
    back: 'Back: *#',
    index: 'Index: 0',
    next: 'Continue with #',
    choose: 'Your choice',
    price: '0,00 DM',
    chapter: 'Chapter',
    contents: 'Contents',
    sources: 'Sources',
    graphic: 'Graphic',
    choosePage: 'Select page: *number#',
    intro: 'Introduction',
    home: 'Home page',
  },
};

/**
 * @param {string} style run style
 * @returns {number} color index
 */
export function colorOfStyle(style) {
  switch (style) {
    case 'bold': return COLORS.bold;
    case 'code': return COLORS.code;
    case 'em': return COLORS.em;
    case 'ref': return COLORS.ref;
    case 'link': return COLORS.link;
    default: return COLORS.text;
  }
}

/**
 * A title cut at a word boundary to fit `max` cells; "..." marks the cut.
 *
 * @param {string} title
 * @param {number} max
 * @returns {string}
 */
export function shorten(title, max) {
  if (title.length <= max) {
    return title;
  }
  const words = title.split(' ');
  let out = words[0];
  for (const w of words.slice(1)) {
    if (`${out} ${w}...`.length > max) {
      break;
    }
    out += ` ${w}`;
  }
  return out.length + 3 <= max && out !== title ? `${out}...` : `${title.slice(0, max - 2)}..`;
}

/**
 * A menu label that fits `max` cells without "...": leader dots follow it, so an ellipsis
 * would read as part of the dots. It is cut at the last colon, comma or dash, else at the
 * last word that fits.
 *
 * @param {string} label
 * @param {number} max
 * @returns {string}
 */
export function fitLabel(label, max) {
  if (label.length <= max) {
    return label;
  }
  const head = label.slice(0, max + 1);
  for (const sep of [': ', ', ', ' - ', ' (']) {
    const at = head.lastIndexOf(sep);
    if (at >= 8) {
      return head.slice(0, at);
    }
  }
  const at = head.lastIndexOf(' ');
  return at >= 8 ? head.slice(0, at) : label.slice(0, max);
}
