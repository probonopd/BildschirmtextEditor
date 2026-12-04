/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// Regression gates on the real page corpus. They need `tools/fetch-corpus.sh` (and for the
// oracle comparison `tools/oracle/build.sh`) and are skipped otherwise, so a fresh clone can
// run the unit tests without network access.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { corpus, findPages, roundtrip } from '../../tools/roundtrip.mjs';
import { buildStream } from '../../tools/oracle/mkstream.mjs';
import { ORACLE_BINARY, renderWithOracle } from '../../tools/oracle/render.mjs';
import { decode } from '../../core/decode.js';
import { render } from '../../core/render.js';
import { compareImages } from '../../tools/compare.mjs';

const haveCorpus = existsSync(corpus);

test('every corpus page round-trips through the encoder', { skip: !haveCorpus && 'corpus not fetched (tools/fetch-corpus.sh)' }, () => {
  const failures = [];
  let count = 0;
  for (const page of findPages(corpus)) {
    const r = roundtrip(page);
    if (r) {
      count++;
      if (!r.ok) {
        failures.push(`${page}: ${r.error}`);
      }
    }
  }
  assert.ok(count > 500, `only ${count} pages found`);
  assert.deepEqual(failures, []);
});

test('the renderer matches the reference decoder on most corpus pages', {
  skip: (!haveCorpus || !existsSync(ORACLE_BINARY)) && 'corpus or oracle missing (tools/fetch-corpus.sh, tools/oracle/build.sh)',
}, () => {
  let identical = 0;
  let total = 0;
  for (const page of findPages(corpus)) {
    let bytes;
    try {
      bytes = buildStream(page);
    } catch {
      continue;
    }
    total++;
    const diff = new Uint8ClampedArray(480 * 240 * 4);
    if (compareImages(render(decode(bytes).state), renderWithOracle(bytes).rgba, diff) === 0) {
      identical++;
    }
  }
  // 512 of 604 at the time of writing; the rest are known XCept limitations
  // (docs/learn/format/09-real-decoders.md), including DEL with G1 invoked, which XCept draws
  // as a box and the standard as a solid block. A drop means a regression.
  assert.ok(identical >= 512, `${identical} of ${total} identical`);
});
