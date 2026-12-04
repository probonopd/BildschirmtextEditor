/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assembleServerPage, parseMeta, definePalette } from '../../core/io/serverpage.js';
import { buildStream } from '../../tools/oracle/mkstream.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const data = join(root, '.cache/corpus/bildschirmtext/data');

test('plain page: hide cursor then content', () => {
  const out = assembleServerPage({ meta: {}, cept: Uint8Array.of(0x41) });
  assert.deepEqual(Array.from(out), [0x14, 0x41]);
});

test('clear screen, parallel mode, include without palette terminator', () => {
  const out = assembleServerPage({
    meta: '{"clear_screen": true, "include": "a", "cls2": true, "parallel_mode": true}',
    include: Uint8Array.of(0x42),
    cept: Uint8Array.of(0x43),
  });
  assert.deepEqual(Array.from(out), [
    0x14, 0x1f, 0x2f, 0x43, 0x0c, 0x1f, 0x41, 0x41, 0x42, 0x1f, 0x2f, 0x43, 0x0c, 0x1b, 0x22, 0x41, 0x43,
  ]);
});

test('glob overrides meta', () => {
  const out = assembleServerPage({ meta: { clear_screen: true }, glob: { clear_screen: false }, cept: new Uint8Array() });
  assert.deepEqual(Array.from(out), [0x14]);
});

test('palette sequence starts at color 16', () => {
  const seq = definePalette(['#000000']);
  assert.deepEqual(seq.slice(0, 7), [0x1f, 0x26, 0x20, 0x1f, 0x26, 0x31, 0x36]);
  assert.equal(seq.length, 9);
});

test('missing palette or include fails clearly', () => {
  assert.throws(() => assembleServerPage({ meta: { palette: 'a' }, cept: new Uint8Array() }), /palette/);
  assert.throws(() => assembleServerPage({ meta: { include: 'a' }, cept: new Uint8Array() }), /include/);
});

test('parseMeta tolerates trailing commas, strict does not, garbage throws', () => {
  assert.deepEqual(parseMeta('{"a": 1,}'), { a: 1 });
  assert.throws(() => parseMeta('{"a": 1,}', { strict: true }), SyntaxError);
  assert.throws(() => parseMeta('{"a": '), /Invalid server metadata/);
});

test('matches mkstream on corpus pages', (t) => {
  if (!existsSync(data)) {
    t.skip('corpus missing: run tools/fetch-corpus.sh');
    return;
  }
  for (const page of ['0/a', 'hist/12/25800/a', 'hist/10/57575/a', '1049/0531a', '65533/145b']) {
    const base = join(data, page);
    const dir = dirname(base) + '/';
    const read = (/** @type {string} */ p) => new Uint8Array(readFileSync(p));
    const meta = parseMeta(readFileSync(base + '.meta', 'utf8'));
    const glob = existsSync(dir + 'a.glob') ? parseMeta(readFileSync(dir + 'a.glob', 'utf8')) : undefined;
    const eff = { ...meta, ...glob };
    const out = assembleServerPage({
      meta,
      glob,
      pal: eff.palette ? parseMeta(readFileSync(`${dir}${eff.palette}.pal`, 'utf8')) : undefined,
      include: eff.include ? read(dir + eff.include + '.inc') : undefined,
      cept: read(base + '.cept'),
    });
    assert.deepEqual(out, buildStream(base), page);
  }
});
