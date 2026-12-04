/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Styled words, word wrapping and German hyphenation for 40-column pages.
 *
 * Text arrives as runs with a style (plain, bold, code, ...). Every character becomes one
 * "cell" (a Btx glyph plus a foreground color), so the width of a word is its cell count:
 * an umlaut is one cell, the fallback "EUR" for a missing sign is three.
 */

import { textToGlyphs, glyphsToText } from '../../core/text.js';

/** @typedef {import('../../core/types').Glyph} Glyph */
/** @typedef {import('./markdown.mjs').Run} Run */
/** @typedef {{g: Glyph, fg: number}} Cell */
/** @typedef {{cells: Cell[], keep: boolean}} Word keep: never hyphenate (code, numbers, addresses) */

const HYPHEN = /** @type {Glyph} */ ({ set: 'primary', code: 0x2d });
const SPACE = /** @type {Glyph} */ ({ set: 'primary', code: 0x20 });

/**
 * Characters Btx has no sign for, replaced by something a reader understands before the
 * generic fallbacks of core/text.js apply.
 */
export const REPLACEMENTS = new Map([
  ['→', '->'], ['←', '<-'], ['↔', '<->'], ['⇒', '=>'],
  ['≥', '>='], ['≤', '<='], ['≈', '=~'], ['≠', '<>'],
  ['“', '"'], ['”', '"'], ['„', '"'], ['‘', "'"], ['’', "'"],
  ['\u2013', '-'], ['\u2014', '-'], ['\u2026', '...'], ['\u00a0', ' '], ['\u2022', '*'],
  ['✓', '+'], ['✗', 'x'], ['«', '<<'], ['»', '>>'],
]);

/**
 * @param {string} text
 * @returns {string}
 */
export function substitute(text) {
  let out = '';
  for (const ch of text) {
    out += REPLACEMENTS.get(ch) ?? ch;
  }
  return out;
}

/**
 * @param {string} text
 * @param {number} fg
 * @returns {Cell[]}
 */
export function cellsOf(text, fg) {
  return textToGlyphs(substitute(text)).map((g) => ({ g, fg }));
}

/**
 * @param {Cell[]} cells
 * @returns {string}
 */
export function textOf(cells) {
  return glyphsToText(cells.map((c) => c.g));
}

/**
 * Split runs into words. Words join across run boundaries when no space separates them
 * (`code`, with a comma behind it is one word).
 *
 * @param {Run[]} runs
 * @param {(style: string) => number} colorOf
 * @returns {Word[]}
 */
export function toWords(runs, colorOf) {
  /** @type {Word[]} */
  const words = [];
  /** @type {Cell[]} */
  let cur = [];
  let keep = false;
  const end = () => {
    if (cur.length > 0) {
      const text = textOf(cur);
      words.push({ cells: cur, keep: keep || /[0-9/@_]|:\/\//.test(text) });
      cur = [];
      keep = false;
    }
  };
  for (const run of runs) {
    const fg = colorOf(run.style);
    // Pieces: words and the single spaces between them.
    for (const piece of run.text.split(/(\s+)/)) {
      if (piece === '') {
        continue;
      }
      if (/^\s+$/.test(piece)) {
        end();
      } else {
        cur.push(...cellsOf(piece, fg));
        keep ||= run.style === 'code';
      }
    }
  }
  end();
  return words;
}

const VOWELS = 'aeiouäöüy';
const CLUSTERS = ['sch', 'ch', 'ck', 'ph', 'th', 'qu'];
const DIPHTHONGS = ['ei', 'ai', 'au', 'eu', 'äu', 'ie', 'ee', 'oo', 'aa'];
/** Consonant pairs that stay together at the start of a syllable (Pro-gramm, Ta-fel, Be-trieb). */
const STARTS = ['br', 'cr', 'dr', 'fr', 'gr', 'kr', 'pr', 'tr', 'bl', 'cl', 'fl', 'gl', 'kl', 'pl', 'schr', 'schl', 'str', 'spr', 'chr'];

/**
 * Hyphenation points of one lower-case run of letters: indexes i where the word may be
 * split between letter i-1 and i. A rule-of-thumb for German (consonants between two
 * vowels: the last one goes to the next syllable), good enough that a split never looks
 * wrong; a word the rules do not understand is simply not split.
 *
 * @param {string} s
 * @returns {number[]}
 */
export function hyphenPoints(s) {
  /** @type {{t: string, v: boolean, at: number}[]} */
  const units = [];
  for (let i = 0; i < s.length;) {
    const rest = s.slice(i);
    const dip = DIPHTHONGS.find((d) => rest.startsWith(d));
    const clu = CLUSTERS.find((d) => rest.startsWith(d));
    if (dip) {
      units.push({ t: dip, v: true, at: i });
      i += dip.length;
    } else if (clu) {
      units.push({ t: clu, v: false, at: i });
      i += clu.length;
    } else {
      units.push({ t: s[i], v: VOWELS.includes(s[i]), at: i });
      i++;
    }
  }
  /** @type {number[]} */
  const points = [];
  for (let u = 0; u < units.length; u++) {
    if (!units[u].v) {
      continue;
    }
    let n = u + 1;
    while (n < units.length && !units[n].v) {
      n++;
    }
    if (n >= units.length) {
      break;
    }
    // Consonant units between the two nuclei: u+1 .. n-1.
    const count = n - u - 1;
    if (count === 0) {
      points.push(units[n].at);
    } else if (count === 1) {
      points.push(units[u + 1].at);
    } else {
      let split = n - 1;
      if (count >= 2 && STARTS.includes(units[n - 2].t + units[n - 1].t)) {
        split = n - 2;
      }
      if (split > u) {
        points.push(units[split].at);
      }
    }
    // Do not stop at u: the next loop iteration continues from the next nucleus.
  }
  return [...new Set(points)].filter((p) => p >= 2 && s.length - p >= 3).sort((a, b) => a - b);
}

/**
 * Where a word may be split, as [index, needsHyphen].
 *
 * @param {Word} word
 * @param {boolean} hyphenate whether to use syllable breaks as well as natural ones
 * @returns {{at: number, hyphen: boolean}[]}
 */
function breakPoints(word, hyphenate) {
  const text = textOf(word.cells);
  /** @type {{at: number, hyphen: boolean}[]} */
  const out = [];
  for (let i = 1; i < text.length; i++) {
    const prev = text[i - 1];
    const next = text[i];
    // After "-", "/", "_", "?", "&", "=" and a "." between letters: the spot where a
    // hyphenated compound or an address is split by every typesetter.
    if (('-/_?&='.includes(prev) && /[^\s-]/.test(next)) || (prev === '.' && /[A-Za-z]/.test(next) && i > 1 && /[A-Za-z]/.test(text[i - 2]))) {
      out.push({ at: i, hyphen: false });
    }
  }
  if (hyphenate && !word.keep) {
    // Letter runs of at least 7 characters between non-letters.
    const re = /[A-Za-zÀ-ÿ]{7,}/g;
    let m;
    while ((m = re.exec(text)) !== null) {
      for (const p of hyphenPoints(m[0].toLowerCase())) {
        out.push({ at: m.index + p, hyphen: true });
      }
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

/**
 * Greedy wrap of words into lines of at most `width` cells. A word that does not fit is
 * split at a natural or syllable break, as late as possible; a word without any break
 * that is longer than a whole line is cut at the line end with a hyphen (never silently).
 *
 * @param {Word[]} words
 * @param {number} width
 * @param {{hyphenate?: boolean, firstWidth?: number}} [opts] firstWidth: room in the first line
 * @returns {Cell[][]}
 */
export function wrapWords(words, width, opts = {}) {
  /** @type {Cell[][]} */
  const lines = [];
  /** @type {Cell[]} */
  let line = [];
  let limit = opts.firstWidth ?? width;
  const newline = () => {
    lines.push(line);
    line = [];
    limit = width;
  };
  for (const word of words) {
    let rest = word;
    for (;;) {
      const gap = line.length > 0 ? 1 : 0;
      if (line.length + gap + rest.cells.length <= limit) {
        line.push(...(gap ? [{ g: SPACE, fg: 7 }] : []), ...rest.cells);
        break;
      }
      // Longest head that fits, with its hyphen if it needs one.
      const room = limit - line.length - gap;
      const pts = breakPoints(rest, opts.hyphenate === true).filter((p) => p.at + (p.hyphen ? 1 : 0) <= room);
      // A split that leaves the line nearly empty is worse than starting a new line.
      const best = pts.length > 0 ? pts[pts.length - 1] : null;
      const useful = best !== null && (line.length > 0 ? best.at >= 3 : true);
      if (useful && best) {
        const head = rest.cells.slice(0, best.at);
        if (gap) {
          line.push({ g: SPACE, fg: 7 });
        }
        line.push(...head);
        if (best.hyphen) {
          line.push({ g: HYPHEN, fg: head[head.length - 1].fg });
        }
        rest = { cells: rest.cells.slice(best.at), keep: rest.keep };
        newline();
        continue;
      }
      if (line.length > 0) {
        newline();
        continue;
      }
      // Alone in an empty line and still too long: cut.
      const head = rest.cells.slice(0, width - 1);
      line.push(...head, { g: HYPHEN, fg: head[head.length - 1].fg });
      rest = { cells: rest.cells.slice(width - 1), keep: rest.keep };
      newline();
    }
  }
  if (line.length > 0 || lines.length === 0) {
    lines.push(line);
  }
  return lines;
}

/**
 * The longest word of a text: the narrowest column it can be set in without a cut.
 *
 * @param {Word[]} words
 * @returns {number}
 */
export function longestWord(words) {
  return words.reduce((n, w) => Math.max(n, w.cells.length), 0);
}
