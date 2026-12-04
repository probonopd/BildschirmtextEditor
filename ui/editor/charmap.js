/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Unicode text to Btx glyphs and back (docs/cept-reference.md 4.1-4.3).
 *
 * Btx has no Unicode: letters live in the primary set (G0, almost ASCII), accents are
 * non-spacing marks of the supplementary set (G2) that combine with the letter that
 * follows, and a few letters (sharp s, ligatures, slashed o ...) have a G2 code of their
 * own. A character that has none of these forms cannot be typed into a page.
 */

/** @typedef {import('../../core/types').Glyph} Glyph */

/** G2 graphic characters, by code (reference 4.2). Codes 0x41-0x4F are diacritics, not listed. */
const G2_CHARS = /** @type {Record<number, string>} */ ({
  0x21: '¡', 0x22: '¢', 0x23: '£', 0x24: '$', 0x25: '¥', 0x26: '#', 0x27: '§',
  0x28: '¤', 0x29: '‘', 0x2a: '“', 0x2b: '«', 0x2c: '←', 0x2d: '↑',
  0x2e: '→', 0x2f: '↓',
  0x30: '°', 0x31: '±', 0x32: '²', 0x33: '³', 0x34: '×', 0x35: 'µ',
  0x36: '¶', 0x37: '·', 0x38: '÷', 0x39: '’', 0x3a: '”', 0x3b: '»',
  0x3c: '¼', 0x3d: '½', 0x3e: '¾', 0x3f: '¿',
  0x50: '―', 0x51: '¹', 0x52: '®', 0x53: '©', 0x54: '™', 0x55: '♪',
  0x5c: '⅛', 0x5d: '⅜', 0x5e: '⅝', 0x5f: '⅞',
  0x60: 'Ω', 0x61: 'Æ', 0x62: 'Đ', 0x63: 'ª', 0x64: 'Ħ', 0x66: 'Ĳ',
  0x67: 'Ŀ', 0x68: 'Ł', 0x69: 'Ø', 0x6a: 'Œ', 0x6b: 'º', 0x6c: 'Þ',
  0x6d: 'Ŧ', 0x6e: 'Ŋ', 0x6f: 'ŉ',
  0x70: 'ĸ', 0x71: 'æ', 0x72: 'đ', 0x73: 'ð', 0x74: 'ħ', 0x75: 'ı',
  0x76: 'ĳ', 0x77: 'ŀ', 0x78: 'ł', 0x79: 'ø', 0x7a: 'œ', 0x7b: 'ß',
  0x7c: 'þ', 0x7d: 'ŧ', 0x7e: 'ŋ',
});

/** Combining marks of Unicode -> G2 diacritic code (reference 4.3). */
const DIACRITIC_OF_COMBINING = /** @type {Record<number, number>} */ ({
  0x300: 0x41, 0x301: 0x42, 0x302: 0x43, 0x303: 0x44, 0x304: 0x45, 0x306: 0x46, 0x307: 0x47,
  0x308: 0x48, 0x30a: 0x4a, 0x327: 0x4b, 0x30b: 0x4d, 0x328: 0x4e, 0x30c: 0x4f,
});

/** The mark standing alone (diacritic + space), by G2 code. */
const ISOLATED_MARK = /** @type {Record<number, string>} */ ({
  0x41: '`', 0x42: '´', 0x43: '^', 0x44: '~', 0x45: '¯', 0x46: '˘', 0x47: '˙',
  0x48: '¨', 0x4a: '˚', 0x4b: '¸', 0x4d: '˝', 0x4e: '˛', 0x4f: 'ˇ',
});

/** @type {Map<string, number>} */
const G2_CODE_OF_CHAR = new Map(Object.entries(G2_CHARS).map(([code, ch]) => [ch, Number(code)]));

/** Names of the diacritics, for tooltips and the character picker. */
export const DIACRITIC_NAMES = /** @type {Record<number, string>} */ ({
  0x41: 'grave', 0x42: 'acute', 0x43: 'circumflex', 0x44: 'tilde', 0x45: 'macron', 0x46: 'breve',
  0x47: 'dot above', 0x48: 'diaeresis (umlaut)', 0x4a: 'ring', 0x4b: 'cedilla', 0x4d: 'double acute',
  0x4e: 'ogonek', 0x4f: 'caron',
});

/** @param {number} code */
export function isDiacriticCode(code) {
  return code in DIACRITIC_NAMES;
}

/**
 * The glyph that shows one typed character, or null when Btx has no form for it.
 *
 * @param {string} ch a single user-perceived character (precomposed or with combining marks)
 * @returns {Glyph | null}
 */
export function glyphForChar(ch) {
  if (ch.length === 0) {
    return null;
  }
  if (ch === '$') {
    // G0 2/4 is the currency sign, not the dollar (reference 4.1); the dollar is in G2.
    return { set: 'supplementary', code: 0x24 };
  }
  if (ch === '¤') {
    return { set: 'primary', code: 0x24 };
  }
  if (ch === '~') {
    // G0 7/14 is an overline; a real tilde only exists as the isolated G2 mark.
    return { set: 'primary', code: 0x20, diacritic: 0x44 };
  }
  if (ch.length === 1 && ch >= ' ' && ch <= '}') {
    return { set: 'primary', code: ch.charCodeAt(0) };
  }
  const g2 = G2_CODE_OF_CHAR.get(ch);
  if (g2 !== undefined) {
    return { set: 'supplementary', code: g2 };
  }
  const nfd = ch.normalize('NFD');
  if (nfd.length === 2 && /[A-Za-z]/.test(nfd[0])) {
    const mark = DIACRITIC_OF_COMBINING[nfd.charCodeAt(1)];
    if (mark !== undefined) {
      return { set: 'primary', code: nfd.charCodeAt(0), diacritic: mark };
    }
  }
  return null;
}

/**
 * Best Unicode text for a glyph, for "copy as text". Mosaics and custom characters have no
 * text form and become spaces.
 *
 * @param {Glyph} g
 * @returns {string}
 */
export function charForGlyph(g) {
  if (g.set === 'primary') {
    if (g.diacritic) {
      if (g.code === 0x20) {
        return ISOLATED_MARK[g.diacritic] ?? ' ';
      }
      const combining = Object.keys(DIACRITIC_OF_COMBINING).find((k) => DIACRITIC_OF_COMBINING[Number(k)] === g.diacritic);
      return combining === undefined ? String.fromCharCode(g.code) : (String.fromCharCode(g.code) + String.fromCharCode(Number(combining))).normalize('NFC');
    }
    if (g.code === 0x24) {
      return '¤';
    }
    if (g.code === 0x7e) {
      return '‾';
    }
    return g.code >= 0x20 && g.code < 0x7f ? String.fromCharCode(g.code) : ' ';
  }
  if (g.set === 'supplementary') {
    return G2_CHARS[g.code] ?? ' ';
  }
  return ' ';
}
