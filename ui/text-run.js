/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Text as it appears on the screen, from the units that wrote it.
 *
 * A letter like "ü" is not one byte in Btx: a single shift to the supplementary set (SS2,
 * 19), the diaeresis from that set (48) and then the base letter (75). Reading the bytes as
 * ASCII would show "Hu" and break the word in two; these helpers keep such sequences inside
 * one text run and name the character that the decoder actually drew.
 */

import { glyphsToText } from '../core/text.js';

/** @typedef {import('./model.js').Doc} Doc */

const SS2 = 0x19;
const SS3 = 0x1d;

/** @typedef {import('../core/types').Glyph} Glyph */

/** @type {WeakMap<Doc, Map<number, Glyph | null>>} glyphs recovered by replaying the decoder */
const replayed = new WeakMap();

/**
 * The glyph token i drew, as the decoder put it into its cell. Null for a unit that drew
 * nothing by itself (a character that is not a character, a diacritical mark waiting for
 * its letter).
 *
 * @param {Doc} doc
 * @param {number} i
 * @returns {Glyph | null}
 */
export function tokenGlyph(doc, i) {
  return doc.tokens[i].kind === 'char' ? drawnGlyph(doc, i) : null;
}

/**
 * The glyph token i left in its cell, whatever kind of token it is (a serial attribute
 * occupies a cell, too).
 *
 * @param {Doc} doc
 * @param {number} i
 * @returns {Glyph | null}
 */
export function drawnGlyph(doc, i) {
  const at = doc.traces[i]?.cells[0];
  if (!at) {
    return null;
  }
  const cell = doc.finalState.cells[at[0]]?.[at[1]];
  if (cell && cell.glyphToken === i) {
    return cell.glyph;
  }
  // The cell was written again later; only the state right after the token still knows what
  // it drew. The byte cannot tell: shifts and locked sets change what it means.
  let cache = replayed.get(doc);
  if (!cache) {
    cache = new Map();
    replayed.set(doc, cache);
  }
  if (!cache.has(i)) {
    const then = doc.stateAt(i + 1).cells[at[0]]?.[at[1]];
    cache.set(i, then && then.glyphToken === i ? then.glyph : null);
  }
  return cache.get(i) ?? null;
}

/**
 * Whether a glyph reads as text: a letter, digit or sign of the primary set, or a character
 * of the supplementary set. Mosaics, downloaded characters and Greek do not.
 *
 * @param {Glyph} g
 * @returns {boolean}
 */
export function isTextGlyph(g) {
  if (g.set === 'primary') {
    return g.code >= 0x20 && g.code < 0x7f;
  }
  // glyphsToText shows unassigned supplementary codes as "?", which no G2 character is.
  return g.set === 'supplementary' && glyphsToText([g]) !== '?';
}

/**
 * @param {Doc} doc
 * @param {number} i
 */
function isShift(doc, i) {
  const tok = doc.tokens[i];
  return tok.kind === 'c0' && (tok.code === SS2 || tok.code === SS3);
}

/**
 * @param {Doc} doc
 * @param {number} i
 */
function drewNothing(doc, i) {
  return doc.tokens[i].kind === 'char' && (doc.traces[i]?.cells.length ?? 0) === 0;
}

/**
 * The first token from k on that is not a shift or a mark before a letter.
 *
 * @param {Doc} doc
 * @param {number} k
 */
function skipComposing(doc, k) {
  while (k < doc.tokens.length && (isShift(doc, k) || drewNothing(doc, k))) {
    k++;
  }
  return k;
}

/**
 * @param {Doc} doc
 * @param {number} i
 * @returns {boolean} whether token i belongs to a run of text
 */
export function isTextToken(doc, i) {
  const tok = doc.tokens[i];
  if (tok.kind === 'char') {
    const g = tokenGlyph(doc, i);
    if (g) {
      return isTextGlyph(g);
    }
  } else if (!isShift(doc, i)) {
    return false;
  }
  // A shift or a mark belongs to the character it composes, when that is text.
  const letter = skipComposing(doc, i);
  const g = letter < doc.tokens.length ? tokenGlyph(doc, letter) : null;
  return g !== null && isTextGlyph(g);
}

/**
 * The end (exclusive) of the text run that starts at token i.
 *
 * @param {Doc} doc
 * @param {number} i
 */
export function runEnd(doc, i) {
  let j = i;
  while (j < doc.tokens.length && isTextToken(doc, j)) {
    j++;
  }
  return j;
}

/**
 * The character token i put on the screen, or '' for a unit that drew no text by itself (a
 * single shift, a diacritical mark waiting for its letter, a mosaic).
 *
 * @param {Doc} doc
 * @param {number} i
 * @returns {string}
 */
export function tokenText(doc, i) {
  const g = tokenGlyph(doc, i);
  return g && isTextGlyph(g) ? glyphsToText([g]) : '';
}

/**
 * @param {Doc} doc
 * @param {number} from
 * @param {number} to exclusive
 */
export function runText(doc, from, to) {
  let text = '';
  for (let k = from; k < to; k++) {
    text += tokenText(doc, k);
  }
  return text;
}

/**
 * The units that together make the character of token i: the shift and the diacritical
 * mark before the letter.
 *
 * @param {Doc} doc
 * @param {number} i
 * @returns {number[]} token indices, i included
 */
export function composingTokens(doc, i) {
  const out = [i];
  let k = i - 1;
  while (k >= 0) {
    const tok = doc.tokens[k];
    const drewNothing = tok.kind === 'char' && (doc.traces[k]?.cells.length ?? 0) === 0;
    const shift = tok.kind === 'c0' && (tok.code === SS2 || tok.code === SS3);
    if (!drewNothing && !shift) {
      break;
    }
    out.unshift(k);
    k--;
  }
  return out;
}

/**
 * How many characters the tokens from..to draw; a letter with a mark takes three tokens.
 *
 * @param {Doc} doc
 * @param {number} from
 * @param {number} to exclusive
 */
export function drawnCount(doc, from, to) {
  let count = 0;
  for (let k = from; k < to; k++) {
    if (tokenText(doc, k) !== '') {
      count++;
    }
  }
  return count;
}

/**
 * The token that draws what token i prepares: a shift or a mark leads to its letter. Any
 * other token stands for itself.
 *
 * @param {Doc} doc
 * @param {number} i
 * @returns {number}
 */
export function composedInto(doc, i) {
  if (!isShift(doc, i) && !drewNothing(doc, i)) {
    return i;
  }
  const letter = skipComposing(doc, i);
  return letter < doc.tokens.length && doc.tokens[letter].kind === 'char' ? letter : i;
}
