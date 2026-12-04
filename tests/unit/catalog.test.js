/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// The catalog is data; these tests protect its shape and the token-to-key mapping that the
// byte view depends on.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCatalog, keyFor, lookup } from '../../core/catalog.js';

const CATEGORIES = ['cursor', 'charset', 'attribute', 'color', 'format', 'reset',
  'drcs', 'definition', 'device', 'protocol', 'text', 'other'];
const catalog = await loadCatalog();

test('keys are unique and entries are complete', () => {
  const seen = new Set();
  for (const e of catalog.entries) {
    assert.ok(!seen.has(e.key), `duplicate key ${e.key}`);
    seen.add(e.key);
    assert.ok(CATEGORIES.includes(e.category), `${e.key}: category ${e.category}`);
    for (const t of [e.name, e.short, e.long]) {
      assert.ok(t.en.length > 0 && t.de.length > 0, `${e.key}: text missing`);
    }
    assert.ok(Array.isArray(e.spec) && typeof e.btx === 'boolean', `${e.key}: spec/btx`);
    assert.ok(!/\u2014/.test(JSON.stringify(e)), `${e.key}: em dash`);
  }
  assert.equal(catalog.byKey.size, catalog.entries.length);
});

test('every C1 code 80-9F has serial and parallel entries', () => {
  for (let c = 0x80; c <= 0x9F; c++) {
    const h = c.toString(16).toUpperCase();
    assert.ok(catalog.byKey.has(`c1:serial:${h}`), `serial ${h}`);
    assert.ok(catalog.byKey.has(`c1:parallel:${h}`), `parallel ${h}`);
  }
});

test('every C0 code used in the reference has an entry', () => {
  for (const h of ['00', '08', '09', '0A', '0B', '0C', '0D', '0E', '0F', '11', '13', '14',
    '18', '19', '1A', '1B', '1C', '1D', '1E', '1F']) {
    assert.ok(catalog.byKey.has(`c0:${h}`), `c0:${h}`);
  }
  assert.ok(catalog.byKey.has('repeat') && catalog.byKey.has('char'));
});

test('keyFor maps tokens to keys', () => {
  const p = { offset: 0, length: 1 };
  assert.equal(keyFor({ ...p, kind: 'c0', code: 0x0C }, 'serial'), 'c0:0C');
  assert.equal(keyFor({ ...p, kind: 'c1', code: 0x81, sevenBit: false }, 'parallel'), 'c1:parallel:81');
  assert.equal(keyFor({ ...p, kind: 'csi', paramBytes: [0x30], params: [0], intermediates: [], final: 0x40, sevenBit: false }, 'serial'), 'csi:0:40');
  assert.equal(keyFor({ ...p, kind: 'shift', register: 2, area: 'GL' }, 'serial'), 'shift:2:GL');
  assert.equal(keyFor({ ...p, kind: 'reset', op: 0x41 }, 'serial'), 'reset:41');
});

test('lookup falls back from specific to generic to unknown', () => {
  const p = { offset: 0, length: 3 };
  /** @param {(number|null)[]} params @param {number} final */
  const csi = (params, final) => /** @type {import('../../core/types').Token} */ ({
    ...p, kind: 'csi', paramBytes: [], params, intermediates: [], final, sevenBit: false });
  assert.equal(lookup(catalog, csi([1], 0x40), 'serial').key, 'csi:1:40');
  assert.equal(lookup(catalog, csi([9], 0x40), 'serial').key, 'csi:40');
  assert.equal(lookup(catalog, csi([1, 5], 0x55), 'serial').key, 'csi:55');
  assert.equal(lookup(catalog, csi([], 0x42), 'serial').key, 'csi:42');
  assert.equal(lookup(catalog, csi([], 0x7E), 'serial').key, 'unknown');
  const unit = lookup(catalog, { ...p, kind: 'unit', vpce: 0x39, payload: [] }, 'serial');
  assert.equal(unit.key, 'unit');
  const dbh = lookup(catalog, { ...p, kind: 'c1', code: 0x8D, sevenBit: true }, 'serial');
  assert.equal(dbh.mnemonic, 'DBH');
  const sp = lookup(catalog, { ...p, kind: 'char', byte: 0x20 }, 'serial');
  assert.equal(sp.key, 'char:20');
  assert.equal(lookup(catalog, { ...p, kind: 'char', byte: 0x41 }, 'serial').key, 'char');
});
