/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// Btx pages generated from the Markdown chapters must not show today's command lines.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseChapter } from '../../tools/docs-to-btx/markdown.mjs';
import { periodBlocks } from '../../tools/docs-to-btx/period-filter.mjs';

const md = `# Kapitel

Text über CEPT.

## Ausprobieren

\`\`\`
node tools/ceptdump.mjs --text seite.cept
\`\`\`

Noch mehr dazu.

## Weiter

Mit Node 22 geht das.

- erster Punkt
- \`node tools/render-example.mjs\` zeigt es

Schluss.
`;

test('Try-it sections, command lines and tool mentions are left out', () => {
  const blocks = periodBlocks(parseChapter(md, 'x.md').blocks);
  const text = JSON.stringify(blocks);
  assert.doesNotMatch(text, /Ausprobieren|ceptdump|Node 22|render-example|Noch mehr/);
  assert.match(text, /Text über CEPT/);
  assert.match(text, /Weiter/);
  assert.match(text, /erster Punkt/);
  assert.match(text, /Schluss/);
});
