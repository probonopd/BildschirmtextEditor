/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Unicode text to Btx glyphs and back.
 *
 * Btx has no Unicode: letters with marks are the base letter preceded by a non-spacing
 * diacritic from the G2 set (docs/cept-reference.md 4.3), and other special characters
 * (sz, pound, degree sign, fractions ...) sit in G2 as well. The templates and the UI
 * use these functions to turn typed text into cells and cell contents into text.
 *
 * There is no Euro sign and no German low quote in the standard repertoire, so a few
 * characters are replaced by close relatives (FALLBACKS); everything else that cannot be
 * shown becomes a question mark. unmappedChars() tells the caller what was replaced, so
 * an editor can warn instead of silently changing the text.
 */

/** @typedef {import('./types').Glyph} Glyph */

/**
 * G2 columns 2, 3, 5, 6, 7 as strings indexed by row 0-15 (Table 9). NUL = not in the set.
 * The code of a character is column * 16 + row.
 */
const G2_COLUMNS = {
  2: '\0\u00a1\u00a2\u00a3$\u00a5#\u00a7\u00a4\u2018\u201c\u00ab\u2190\u2191\u2192\u2193',
  3: '\u00b0\u00b1\u00b2\u00b3\u00d7\u00b5\u00b6\u00b7\u00f7\u2019\u201d\u00bb\u00bc\u00bd\u00be\u00bf',
  5: '\u2015\u00b9\u00ae\u00a9\u2122\u266a\0\0\0\0\0\0\u215b\u215c\u215d\u215e',
  6: '\u2126\u00c6\u0110\u00aa\u0126\0\u0132\u013f\u0141\u00d8\u0152\u00ba\u00de\u0166\u014a\u0149',
  7: '\u0138\u00e6\u0111\u00f0\u0127\u0131\u0133\u0140\u0142\u00f8\u0153\u00df\u00fe\u0167\u014b\0',
};

/** Unicode character to G2 code. */
/** @type {Map<string, number>} */
const G2_CODE = new Map();
/** G2 code to Unicode character. */
/** @type {Map<number, string>} */
const G2_CHAR = new Map();
for (const [column, chars] of Object.entries(G2_COLUMNS)) {
  for (let row = 0; row < 16; row++) {
    const ch = chars[row];
    if (ch !== '\0') {
      const code = Number(column) * 16 + row;
      G2_CHAR.set(code, ch);
      // '#' is also in G0 where it is the normal way to write it; keep the G0 form.
      if (!G2_CODE.has(ch)) {
        G2_CODE.set(ch, code);
      }
    }
  }
}
// OHM and MICRO SIGN have Greek look-alikes that texts usually contain instead.
G2_CODE.set('\u03a9', 0x60);
G2_CODE.set('\u03bc', 0x35);

/** Combining mark (Unicode) to the G2 diacritic code, and the isolated (spacing) form. */
const MARKS = [
  // Diaeresis with acute accent, meant for Greek letters (ETS 300 072 Table 9, note 3).
  { combining: '\u0344', code: 0x40, spacing: '\u0385' },
  { combining: '\u0300', code: 0x41, spacing: '`' },
  { combining: '\u0301', code: 0x42, spacing: '\u00b4' },
  { combining: '\u0302', code: 0x43, spacing: '^' },
  { combining: '\u0303', code: 0x44, spacing: '~' },
  { combining: '\u0304', code: 0x45, spacing: '\u00af' },
  { combining: '\u0306', code: 0x46, spacing: '\u02d8' },
  { combining: '\u0307', code: 0x47, spacing: '\u02d9' },
  { combining: '\u0308', code: 0x48, spacing: '\u00a8' },
  { combining: '\u030a', code: 0x4a, spacing: '\u02da' },
  { combining: '\u0327', code: 0x4b, spacing: '\u00b8' },
  { combining: '\u030b', code: 0x4d, spacing: '\u02dd' },
  { combining: '\u0328', code: 0x4e, spacing: '\u02db' },
  { combining: '\u030c', code: 0x4f, spacing: '\u02c7' },
];
const MARK_BY_COMBINING = new Map(MARKS.map((m) => [m.combining, m]));
const MARK_BY_CODE = new Map(MARKS.map((m) => [m.code, m]));
const MARK_BY_SPACING = new Map(MARKS.map((m) => [m.spacing, m]));

/**
 * Replacements for characters Btx cannot show. Plain text, so a replacement can be
 * longer than the original; callers that count cells must count the result.
 */
export const FALLBACKS = new Map([
  ['\u20ac', 'EUR'],
  ['\u2013', '-'],
  ['\u2014', '-'],
  ['\u2212', '-'],
  ['\u201e', '"'],
  ['\u201a', ','],
  ['\u2039', '<'],
  ['\u203a', '>'],
  ['\u2026', '...'],
  ['\u00a0', ' '],
  ['\u2022', '*'],
  ['\u1e9e', 'SS'],
]);

/** @param {string} ch @param {number} code @returns {Glyph} */
const primary = (ch, code = ch.charCodeAt(0)) => ({ set: 'primary', code });

/**
 * Glyphs for one character, or null if Btx has no way to show it (not even by fallback).
 *
 * @param {string} ch a single code point
 * @returns {Glyph[] | null}
 */
function glyphsForChar(ch) {
  const cp = /** @type {number} */ (ch.codePointAt(0));
  if (ch === '$') {
    // G0 2/4 is the currency sign, the dollar sign lives in G2.
    return [{ set: 'supplementary', code: 0x24 }];
  }
  if (ch === '\u00a4') {
    return [primary(ch, 0x24)];
  }
  if (ch === '\u203e') {
    return [primary(ch, 0x7e)];
  }
  if (cp >= 0x20 && cp <= 0x7d) {
    return [primary(ch)];
  }
  if (cp === 0x7e || cp === 0x7f) {
    return null;
  }
  const g2 = G2_CODE.get(ch);
  if (g2 !== undefined) {
    return [{ set: 'supplementary', code: g2 }];
  }
  const parts = ch.normalize('NFD');
  if (parts.length === 2 && /[A-Za-z]/.test(parts[0])) {
    const mark = MARK_BY_COMBINING.get(parts[1]);
    if (mark) {
      return [{ set: 'primary', code: parts.charCodeAt(0), diacritic: mark.code }];
    }
  }
  return null;
}

/**
 * Convert text to glyphs, one per cell. Characters Btx cannot show are replaced via
 * FALLBACKS, or by their base letter when they only differ by a mark Btx lacks, or by '?'.
 * Control characters become spaces.
 *
 * @param {string} str
 * @returns {Glyph[]}
 */
export function textToGlyphs(str) {
  /** @type {Glyph[]} */
  const out = [];
  for (const ch of str.normalize('NFC')) {
    out.push(...convert(ch));
  }
  return out;
}

/**
 * @param {string} ch
 * @returns {Glyph[]}
 */
function convert(ch) {
  const direct = glyphsForChar(ch);
  if (direct) {
    return direct;
  }
  const cp = /** @type {number} */ (ch.codePointAt(0));
  if (cp < 0x20 || cp === 0x7f) {
    return [primary(' ')];
  }
  // A spacing accent without a G0 position (e.g. ~, which is an overline in G0) is the G2
  // non-spacing mark on a space (reference 4.3).
  const mark = MARK_BY_SPACING.get(ch);
  if (mark) {
    return [{ set: 'primary', code: 0x20, diacritic: mark.code }];
  }
  const fallback = FALLBACKS.get(ch);
  if (fallback !== undefined) {
    return [...fallback].flatMap(convert);
  }
  const base = ch.normalize('NFD')[0];
  if (base !== ch && base.charCodeAt(0) < 0x7f) {
    return convert(base);
  }
  return [primary('?')];
}

/**
 * The characters of a text that textToGlyphs had to replace.
 *
 * @param {string} str
 * @returns {string[]} distinct characters, in order of appearance
 */
export function unmappedChars(str) {
  /** @type {Set<string>} */
  const seen = new Set();
  for (const ch of str.normalize('NFC')) {
    const cp = /** @type {number} */ (ch.codePointAt(0));
    if (cp >= 0x20 && cp !== 0x7f && !glyphsForChar(ch)) {
      seen.add(ch);
    }
  }
  return [...seen];
}

/**
 * Convert glyphs back to text. Cells that are not text (mosaics, custom characters)
 * become spaces.
 *
 * @param {Glyph[]} glyphs
 * @returns {string}
 */
export function glyphsToText(glyphs) {
  return glyphs.map(glyphToChar).join('');
}

/**
 * @param {Glyph} g
 * @returns {string}
 */
function glyphToChar(g) {
  if (g.set === 'primary') {
    if (g.diacritic !== undefined) {
      const mark = MARK_BY_CODE.get(g.diacritic);
      if (g.code === 0x20) {
        return mark ? mark.spacing : ' ';
      }
      return mark ? (String.fromCharCode(g.code) + mark.combining).normalize('NFC') : String.fromCharCode(g.code);
    }
    if (g.code === 0x24) {
      return '\u00a4';
    }
    if (g.code === 0x7e) {
      return '\u203e';
    }
    return g.code >= 0x20 && g.code < 0x7f ? String.fromCharCode(g.code) : ' ';
  }
  if (g.set === 'supplementary') {
    return G2_CHAR.get(g.code) ?? '?';
  }
  return ' ';
}

/**
 * Greedy word wrap into lines of at most `width` cells, measured in glyphs (so a
 * replacement such as EUR counts as three). Blank lines in the text are kept as
 * paragraph breaks; words longer than a line are cut.
 *
 * @param {string} text
 * @param {number} width
 * @returns {Glyph[][]}
 */
export function wrapGlyphs(text, width) {
  /** @type {Glyph[][]} */
  const lines = [];
  for (const paragraph of text.replace(/\r\n?/g, '\n').split('\n')) {
    /** @type {Glyph[]} */
    let line = [];
    for (const word of paragraph.split(/ +/).filter((w) => w !== '')) {
      let g = textToGlyphs(word);
      while (g.length > width) {
        if (line.length > 0) {
          lines.push(line);
          line = [];
        }
        lines.push(g.slice(0, width));
        g = g.slice(width);
      }
      if (line.length > 0 && line.length + 1 + g.length > width) {
        lines.push(line);
        line = [];
      }
      line = line.length > 0 ? [...line, primary(' '), ...g] : g;
    }
    lines.push(line);
  }
  return lines;
}
