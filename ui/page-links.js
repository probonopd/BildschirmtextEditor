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

/** @typedef {import('../core/types').PageDocument} PageDocument */

/**
 * @typedef {object} Hotspot
 * @property {number} row 0-based
 * @property {number} from first column, 0-based
 * @property {number} to last column, inclusive
 * @property {string[]} keys the keys a click types, as on a decoder keyboard
 */

/**
 * The text of a row, one character per cell. Characters outside the primary set become
 * spaces, so mosaics never look like digits.
 *
 * @param {PageDocument} doc
 * @param {number} row
 * @returns {string}
 */
export function rowText(doc, row) {
  return doc.cells[row].map((cell) => {
    const g = cell.glyph;
    return g.set === 'primary' && g.code >= 0x20 && g.code < 0x7f ? String.fromCharCode(g.code) : ' ';
  }).join('');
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
  for (let row = 0; row < doc.rows; row++) {
    const text = rowText(doc, row);
    /** @type {[number, number][]} column ranges already taken by page numbers */
    const taken = [];

    // "*1977003#" or "*1977003a#": a page number typed with star and hash; "*#" goes back.
    for (const m of text.matchAll(/\*(\d*[a-z]?)#/g)) {
      const from = /** @type {number} */ (m.index);
      const to = from + m[0].length - 1;
      taken.push([from, to]);
      spots.push({ row, from, to, keys: [...m[0]] });
    }

    // "weiter mit #": the follow-up page.
    const next = text.search(/weiter mit #|weiter #|Continue with #/);
    if (next >= 0 && !taken.some(([a, b]) => next >= a && next <= b)) {
      const to = text.indexOf('#', next);
      spots.push({ row, from: next, to, keys: ['#'] });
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
        spots.push({ row, from: Math.min(from, at), to: Math.max(to, at), keys: key.length > 1 ? [...key, '#'] : [key] });
        break;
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
