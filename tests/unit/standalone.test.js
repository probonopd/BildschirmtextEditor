/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// The single-file build must embed the whole module graph with every relative import
// rewritten, or it fails to start from file:// with no server to fall back on.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectModules } from '../../tools/build-standalone.mjs';

test('the single-file build embeds every module and leaves no relative imports', () => {
  const modules = collectModules('ui/main.js');
  assert.ok(modules.has('core/terminal.js'));
  assert.ok(modules.has('core/encoder.js'));
  for (const [path, source] of modules) {
    assert.doesNotMatch(source, /\bfrom\s*['"]\.{1,2}\//, `${path} still has a relative import`);
    assert.doesNotMatch(source, /import\.meta\.url/, `${path} still uses import.meta.url`);
  }
});

test('the single-file build embeds both Btx offerings as base64 gzip', async () => {
  const { collectBinaryData } = await import('../../tools/build-standalone.mjs');
  const { OFFERINGS } = await import('../../ui/offerings.js');
  const binary = collectBinaryData();
  for (const offering of OFFERINGS) {
    assert.ok(offering.files.de in binary, `${offering.files.de} is not embedded`);
    // Translations are embedded as far as they exist.
    for (const file of Object.values(offering.files)) {
      if (file in binary) {
        // gzip magic bytes 1f 8b, base64 "H4sI"
        assert.ok(binary[file].startsWith('H4sI'), `${file} is not gzip`);
      }
    }
  }
});
