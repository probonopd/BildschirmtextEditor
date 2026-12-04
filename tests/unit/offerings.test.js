/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// The two committed offerings must load through the same gzip helper the editor uses.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { OFFERINGS, projectFromGzip, isOffering } from '../../ui/offerings.js';

for (const offering of OFFERINGS) {
  test(`offering ${offering.id} loads from its gzip file`, async () => {
    const project = await projectFromGzip(readFileSync(offering.file));
    assert.ok(Object.keys(project.pages).length > 10);
    assert.ok(project.pages[project.start], 'start page exists');
    assert.equal(`*${project.base}#`, offering.page);
  });
}

test('offering ids are recognized', () => {
  assert.ok(isOffering('btx-docs'));
  assert.ok(!isOffering('../x'));
});

test('corrupt gzip data fails instead of loading something', async () => {
  await assert.rejects(() => projectFromGzip(new Uint8Array([1, 2, 3, 4])));
});
