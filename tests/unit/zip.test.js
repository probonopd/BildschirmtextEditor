/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { zipStore, unzipStore, crc32 } from '../../core/io/zip.js';

const enc = new TextEncoder();
const files = [
  { path: 'data/7777/a.cept', bytes: Uint8Array.from([0x1f, 0x2f, 0x44, 0xff, 0x00]) },
  { path: 'data/7777/über.meta', bytes: enc.encode('{"links": {}}\n') },
  { path: 'empty', bytes: new Uint8Array() },
];

test('crc32 of the standard check string', () => {
  assert.equal(crc32(enc.encode('123456789')), 0xcbf43926);
});

test('zip is deterministic and reads back', () => {
  const a = zipStore(files);
  const b = zipStore(files);
  assert.deepEqual(a, b);
  const back = unzipStore(a);
  assert.deepEqual(back.map((f) => f.path), files.map((f) => f.path));
  assert.deepEqual(back.map((f) => Array.from(f.bytes)), files.map((f) => Array.from(f.bytes)));
});

test('a damaged entry fails its checksum', () => {
  const zip = zipStore(files);
  zip[30 + files[0].path.length] ^= 0xff; // first byte of the first file
  assert.throws(() => unzipStore(zip));
});

test('python can list and test the archive', (t) => {
  const py = spawnSync('python3', ['--version']);
  if (py.status !== 0) {
    t.skip('python3 not available');
    return;
  }
  const dir = mkdtempSync(join(tmpdir(), 'btx-zip-'));
  try {
    const file = join(dir, 'x.zip');
    writeFileSync(file, zipStore(files));
    const script = 'import sys, zipfile; z = zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; print("|".join(z.namelist())); print(z.read("data/7777/a.cept").hex()); print(z.getinfo("empty").date_time)';
    const r = spawnSync('python3', ['-I', '-c', script, file], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const [names, hex, date] = r.stdout.trim().split('\n');
    assert.equal(names, files.map((f) => f.path).join('|'));
    assert.equal(hex, '1f2f44ff00');
    assert.equal(date, '(1980, 1, 1, 0, 0, 0)');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
