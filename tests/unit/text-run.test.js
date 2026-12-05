/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// "ü" in Btx is SS2, the diaeresis from G2 and the letter: three units, one character.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeWithSnapshots } from '../../core/decode.js';
import { isTextToken, runEnd, runText, tokenText, tokenGlyph, isTextGlyph, composingTokens, composedInto, drawnCount } from '../../ui/text-run.js';

/** @param {number[]} bytes */
function docOf(bytes) {
  // A snapshot every 2 tokens, so that stateAt() is exercised across snapshot borders.
  const d = decodeWithSnapshots(Uint8Array.from(bytes), 2);
  return /** @type {any} */ ({ tokens: d.tokens, traces: d.traces, finalState: d.state, stateAt: d.stateAt });
}

test('a word with an umlaut is one run and reads as it is shown', () => {
  // "Übersicht": SS2, diaeresis 0x48, "U", then "bersicht"
  const doc = docOf([0x19, 0x48, 0x55, ...'bersicht'.split('').map((c) => c.charCodeAt(0))]);
  assert.equal(isTextToken(doc, 0), true);
  assert.equal(runEnd(doc, 0), doc.tokens.length);
  assert.equal(runText(doc, 0, doc.tokens.length), 'Übersicht');
  assert.equal(tokenText(doc, 0), '');
  assert.equal(tokenText(doc, 1), '');
  assert.equal(tokenText(doc, 2), 'Ü');
  assert.deepEqual(composingTokens(doc, 2), [0, 1, 2]);
  assert.deepEqual(composingTokens(doc, 3), [3]);
});

test('a lone control code ends a run', () => {
  const doc = docOf([0x41, 0x0d, 0x42]);
  assert.equal(runEnd(doc, 0), 1);
  assert.equal(isTextToken(doc, 1), false);
});

const APA = [0x1f, 0x41, 0x41];
const ascii = (/** @type {string} */ t) => [...t].map((c) => c.charCodeAt(0));

test('a mosaic character is no text, even when its cell was overwritten later', () => {
  // SO 0x35 SI, then the same cell is written again with "X"
  const doc = docOf([...APA, 0x0e, 0x35, 0x0f, ...APA, 0x58]);
  assert.equal(isTextToken(doc, 2), false);
  assert.equal(tokenText(doc, 2), '');
  assert.deepEqual(tokenGlyph(doc, 2), { set: 'mosaic2', code: 0x35 });
  assert.equal(isTextGlyph(/** @type {any} */ (tokenGlyph(doc, 2))), false);
});

test('a mosaic in the middle of a word splits the run', () => {
  const doc = docOf([...APA, ...ascii('AB'), 0x0e, 0x35, 0x36, 0x0f, ...ascii('CD')]);
  assert.equal(runText(doc, 1, runEnd(doc, 1)), 'AB');
  const mosaic = doc.tokens.findIndex((/** @type {any} */ tok) => tok.kind === 'char' && tok.byte === 0x35);
  assert.equal(isTextToken(doc, mosaic), false);
  assert.equal(isTextToken(doc, mosaic + 1), false);
});

test('G2 text reached by locking shift or by GR bytes is text and reads as drawn', () => {
  // ESC n (LS2) 0x23 = pound sign, SI, then the cell is overwritten
  const lock = docOf([...APA, 0x1b, 0x6e, 0x23, 0x0f, ...APA, 0x58]);
  assert.equal(isTextToken(lock, 2), true);
  assert.equal(tokenText(lock, 2), '\u00a3');
  // GR: acute (0xC2) + e, sharp s (0xFB)
  const gr = docOf([...APA, ...ascii('Ma'), 0xc2, 0x65, 0xfb, ...ascii('x')]);
  assert.equal(runText(gr, 1, runEnd(gr, 1)), 'Ma\u00e9\u00dfx');
  assert.equal(runEnd(gr, 1), gr.tokens.length);
});

test('SS2 before a GR byte belongs to the run', () => {
  const doc = docOf([...APA, 0x19, 0xa3]);
  assert.equal(isTextToken(doc, 1), true);
  assert.equal(runText(doc, 1, runEnd(doc, 1)), '\u00a3');
});

test('DRCS and Greek characters are no text', () => {
  const drcs = docOf([...APA, 0x1b, 0x28, 0x20, 0x40, ...ascii('ab'), 0x1b, 0x28, 0x40, ...ascii('c')]);
  assert.equal(isTextToken(drcs, 2), false);
  assert.equal(tokenGlyph(drcs, 2)?.set, 'drcs');
  assert.equal(isTextToken(drcs, 5), true);
  const greek = docOf([...APA, 0x1b, 0x28, 0x21, 0x40, ...ascii('a')]);
  assert.equal(isTextToken(greek, 2), false);
});

test('a shift before a mosaic is no text, a lone mark is no text', () => {
  const ss3 = docOf([...APA, 0x1d, 0x35, 0x41]);
  assert.equal(isTextToken(ss3, 1), false);
  assert.equal(isTextToken(ss3, 2), false);
  assert.equal(isTextToken(ss3, 3), true);
  const lone = docOf([...APA, 0x41, 0x19, 0x48]);
  assert.equal(isTextToken(lone, 2), false);
  assert.equal(isTextToken(lone, 3), false);
});

test('G2 code 0x7F is not text and is not the primary DEL', () => {
  const doc = docOf([...APA, 0x19, 0x7f]);
  assert.equal(isTextToken(doc, 2), false);
  assert.equal(tokenGlyph(doc, 2)?.set, 'supplementary');
});

test('an overwritten umlaut still reads as the umlaut', () => {
  const doc = docOf([...APA, 0x19, 0x48, 0x75, ...APA, 0x58]);
  assert.equal(tokenText(doc, 3), '\u00fc');
  assert.equal(tokenText(doc, 5), 'X');
});

test('drawnCount counts characters, not tokens', () => {
  const doc = docOf([...APA, 0x19, 0x48, 0x75, ...ascii('b')]);
  assert.equal(drawnCount(doc, 1, runEnd(doc, 1)), 2);
});

test('the mark and the shift point to the letter they compose', () => {
  const doc = docOf([...APA, 0x19, 0x48, 0x75]);
  assert.equal(composedInto(doc, 1), 3);
  assert.equal(composedInto(doc, 2), 3);
  assert.equal(composedInto(doc, 3), 3);
  assert.equal(composedInto(doc, 0), 0);
});
