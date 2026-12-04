/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// The two committed offerings must load through the same gzip helper the editor uses.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { existsSync } from 'node:fs';
import { OFFERINGS, projectFromGzip, isOffering, offeringFiles, fetchOffering } from '../../ui/offerings.js';

for (const offering of OFFERINGS) {
  for (const [lang, file] of Object.entries(offering.files)) {
    // A translation may not exist yet; the German original must.
    if (lang !== 'de' && !existsSync(file)) {
      continue;
    }
    test(`offering ${offering.id} (${lang}) loads from its gzip file`, async () => {
      const project = await projectFromGzip(readFileSync(file));
      assert.ok(Object.keys(project.pages).length > 10);
      assert.ok(project.pages[project.start], 'start page exists');
      assert.equal(`*${project.base}#`, offering.page);
    });
  }
}

test('the offering file follows the interface language, the other one is the fallback', () => {
  const o = OFFERINGS[0];
  assert.deepEqual(offeringFiles(o, 'de'), [o.files.de, o.files.en]);
  assert.deepEqual(offeringFiles(o, 'en'), [o.files.en, o.files.de]);
});

test('a missing translation falls back to the other language, a missing original fails', async () => {
  const gz = readFileSync(OFFERINGS[0].files.de);
  const original = globalThis.fetch;
  /** @type {string[]} */
  const asked = [];
  globalThis.fetch = /** @type {typeof fetch} */ (async (url) => {
    asked.push(String(url));
    return String(url) === OFFERINGS[0].files.de ? new Response(gz) : new Response('', { status: 404 });
  });
  try {
    const project = await fetchOffering('btx-docs', 'en');
    assert.deepEqual(asked, [OFFERINGS[0].files.en, OFFERINGS[0].files.de]);
    assert.ok(project.pages[project.start]);
    asked.length = 0;
    await assert.rejects(() => fetchOffering('btx-history', 'de'), /HTTP 404/);
    assert.deepEqual(asked, [OFFERINGS[1].files.de, OFFERINGS[1].files.en]);
  } finally {
    globalThis.fetch = original;
  }
});

test('offering ids are recognized', () => {
  assert.ok(isOffering('btx-docs'));
  assert.ok(!isOffering('../x'));
});

test('corrupt gzip data fails instead of loading something', async () => {
  await assert.rejects(() => projectFromGzip(new Uint8Array([1, 2, 3, 4])));
});
