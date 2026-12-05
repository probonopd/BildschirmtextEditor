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

/**
 * @param {Doc} doc
 * @param {number} i
 * @returns {boolean} whether token i belongs to a run of text
 */
export function isTextToken(doc, i) {
  const tok = doc.tokens[i];
  if (tok.kind === 'char') {
    return tok.byte >= 0x20 && tok.byte < 0x7f;
  }
  // A single shift belongs to the character it fetches.
  const next = doc.tokens[i + 1];
  return tok.kind === 'c0' && (tok.code === SS2 || tok.code === SS3) && next?.kind === 'char';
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
 * The character token i put on the screen, or '' for a unit that drew nothing by itself
 * (a single shift, a diacritical mark waiting for its letter).
 *
 * @param {Doc} doc
 * @param {number} i
 * @returns {string}
 */
export function tokenText(doc, i) {
  const tok = doc.tokens[i];
  if (tok.kind !== 'char') {
    return '';
  }
  const at = doc.traces[i]?.cells[0];
  if (!at) {
    return '';
  }
  const cell = doc.finalState.cells[at[0]]?.[at[1]];
  if (cell && cell.glyphToken === i) {
    return glyphsToText([cell.glyph]);
  }
  // Overwritten later: the byte is the best remaining clue, unless a shift changed its set.
  const prev = doc.tokens[i - 1];
  const shifted = prev?.kind === 'c0' && (prev.code === SS2 || prev.code === SS3);
  return shifted ? '' : String.fromCharCode(tok.byte);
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
