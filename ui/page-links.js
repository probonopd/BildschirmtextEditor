/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Clickable spots on a Btx page.
 *
 * A Btx page has no hyperlinks: the user read "*1977003#" or "Nachrichten ....... 1" and
 * typed the keys. The editor lets the mouse do the typing: this module finds such spots in
 * the page text and says which keys a click stands for. It is pure (page in, spots out), so
 * it is tested without a browser (tests/unit/page-links.test.js).
 */

import { coveredCells } from '../core/render.js';
import { glyphsToText } from '../core/text.js';

/** @typedef {import('../core/types').PageDocument} PageDocument */

/**
 * @typedef {object} Hotspot
 * @property {number} row 0-based
 * @property {number} from first column, 0-based
 * @property {number} to last column, inclusive
 * @property {string[]} keys the keys a click types, as on a decoder keyboard
 */

/**
 * What a cell reads as for finding page numbers. Only the primary set reads as itself, so
 * mosaics never look like digits; a letter with a mark is a different character than its
 * base letter, so it never passes for a digit or a sub-page letter.
 *
 * @param {import('../core/types').DocCell} cell
 * @returns {string}
 */
function cellChar(cell) {
  const g = cell.glyph;
  if (g.set !== 'primary' || g.code < 0x20 || g.code >= 0x7f) {
    return ' ';
  }
  if (g.diacritic === undefined) {
    return String.fromCharCode(g.code);
  }
  const shown = glyphsToText([g]);
  return shown.length === 1 && shown.charCodeAt(0) > 0x7f ? shown : '?';
}

/**
 * The text of a row as it is seen: one character per cell that is not hidden under an
 * enlarged neighbor, with the columns each character occupies. A double-width character
 * takes two columns, so a page number in double width still reads as one.
 *
 * @param {PageDocument} doc
 * @param {number} row
 * @param {boolean[][]} covered
 * @returns {{text: string, spans: [number, number][]}} spans[k] is the first and last column of text[k]
 */
function rowLayout(doc, row, covered) {
  let text = '';
  /** @type {[number, number][]} */
  const spans = [];
  doc.cells[row].forEach((cell, col) => {
    if (covered[row][col]) {
      return;
    }
    const size = cell.attr.size;
    const wide = (size === 'dw' || size === 'ds') && col < doc.cols - 1;
    text += cellChar(cell);
    spans.push([col, wide ? col + 1 : col]);
  });
  return { text, spans };
}

/**
 * The text of a row, one character per column; the columns hidden under an enlarged
 * character are blank.
 *
 * @param {PageDocument} doc
 * @param {number} row
 * @returns {string}
 */
export function rowText(doc, row) {
  const { text, spans } = rowLayout(doc, row, coveredCells(doc));
  const cols = new Array(doc.cols).fill(' ');
  spans.forEach(([from], k) => {
    cols[from] = text[k];
  });
  return cols.join('');
}

/**
 * Find the clickable spots of a page.
 *
 * @param {PageDocument} doc
 * @param {Record<string, string>} links the page's links (key -> target page)
 * @returns {Hotspot[]}
 */
export function findHotspots(doc, links) {
  /** @type {Hotspot[]} */
  const spots = [];
  const covered = coveredCells(doc);
  for (let row = 0; row < doc.rows; row++) {
    const { text, spans } = rowLayout(doc, row, covered);
    // The spots are found in the text and placed by the columns of its characters.
    const rowStart = spots.length;
    /** @type {(first: number, last: number, keys: string[]) => void} */
    const add = (first, last, keys) => {
      spots.push({ row, from: spans[first][0], to: spans[last][1], keys });
    };
    /** @type {[number, number][]} column ranges already taken by page numbers */
    const taken = [];

    // "*1977003#" or "*1977003a#": a page number typed with star and hash; "*#" goes back.
    for (const m of text.matchAll(/\*(\d*[a-z]?)#/g)) {
      const from = /** @type {number} */ (m.index);
      const to = from + m[0].length - 1;
      taken.push([from, to]);
      add(from, to, [...m[0]]);
    }

    // "weiter mit #": the follow-up page.
    const next = text.search(/weiter mit #|weiter #|Continue with #/);
    if (next >= 0 && !taken.some(([a, b]) => next >= a && next <= b)) {
      const to = text.indexOf('#', next);
      add(next, to, ['#']);
    }

    // Menu entries: a link key that stands alone as a number on the row, e.g.
    // "1  Nachrichten" or "Nachrichten ........ 1". The whole entry is clickable.
    for (const key of Object.keys(links)) {
      if (!/^\d+$/.test(key)) {
        continue;
      }
      // Not part of a longer number, a page number or a price such as "0,00 DM", but dot
      // leaders before the number ("Kapitel ....... 1") are the usual menu style.
      const re = new RegExp(`(?<![0-9*])(?<![0-9][.,])${key}(?![0-9#]|[,.][0-9])`, 'g');
      for (const m of text.matchAll(re)) {
        const at = /** @type {number} */ (m.index);
        if (taken.some(([a, b]) => at >= a && at <= b)) {
          continue;
        }
        const from = text.search(/\S/);
        const to = text.length - 1 - [...text].reverse().join('').search(/\S/);
        // Keys longer than one digit are ended with '#', as on the real keyboard.
        add(Math.min(from, at), Math.max(to, at), key.length > 1 ? [...key, '#'] : [key]);
        break;
      }
    }

    // A table of contents lists page numbers without star and hash: "Einfuehrung.....198311".
    // Several digits at the end of the row, after dot leaders or as the last word, are such a
    // number; a lone digit stays a menu choice (above). A single dot is a decimal point.
    if (spots.length === rowStart) {
      const m = /(?:\.{2,}\s*|\s)(\d{2,})\s*$/.exec(text);
      if (m) {
        const at = /** @type {number} */ (m.index) + m[0].indexOf(m[1]);
        add(Math.min(text.search(/\S/), at), at + m[1].length - 1, ['*', ...m[1], '#']);
      }
    }
  }
  return spots;
}

/**
 * @param {Hotspot[]} spots
 * @param {number} row
 * @param {number} col
 * @returns {Hotspot | null}
 */
export function hotspotAt(spots, row, col) {
  // The most specific spot wins: a page number inside a menu line before the whole line.
  let best = null;
  for (const s of spots) {
    if (s.row === row && col >= s.from && col <= s.to && (!best || s.to - s.from < best.to - best.from)) {
      best = s;
    }
  }
  return best;
}
