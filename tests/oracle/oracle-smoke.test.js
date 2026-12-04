/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
// Smoke test of the oracle toolchain: needs tools/oracle/build.sh and tools/fetch-corpus.sh run first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderWithOracle, ORACLE_BINARY } from '../../tools/oracle/render.mjs';
import { buildStream } from '../../tools/oracle/mkstream.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const data = join(root, '.cache/corpus/bildschirmtext/data');
const pages = ['0/a', '104/01131a', '1049/013a', '1909/25a', '11/a'];

test('oracle renders corpus pages', (t) => {
  if (!existsSync(ORACLE_BINARY)) {
    t.skip('oracle not built: run tools/oracle/build.sh');
    return;
  }
  if (!existsSync(data)) {
    t.skip('corpus missing: run tools/fetch-corpus.sh');
    return;
  }
  for (const page of pages) {
    const { width, height, rgba, cells } = renderWithOracle(buildStream(join(data, page)), { cells: true });
    assert.equal(width, 480, page);
    assert.equal(height, 240, page);
    assert.equal(rgba.length, 480 * 240 * 4, page);
    const colors = new Set();
    for (let i = 0; i < rgba.length; i += 4) {
      colors.add((rgba[i] << 16) | (rgba[i + 1] << 8) | rgba[i + 2]);
    }
    assert.ok(colors.size > 1, `${page}: image is a single color`);
    assert.equal(cells?.length, 24 * 40, page);
  }
});
