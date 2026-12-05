/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// "ü" in Btx is SS2, the diaeresis from G2 and the letter: three units, one character.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decode } from '../../core/decode.js';
import { isTextToken, runEnd, runText, tokenText, composingTokens } from '../../ui/text-run.js';

/** @param {number[]} bytes */
function docOf(bytes) {
  const d = decode(Uint8Array.from(bytes));
  return /** @type {any} */ ({ tokens: d.tokens, traces: d.traces, finalState: d.state });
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
