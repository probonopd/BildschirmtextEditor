/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, existsSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite } from '../../tools/docs-to-btx/build.mjs';
import { sites } from '../../tools/docs-to-btx/sites.mjs';
import { generate } from '../../tools/docs-to-btx.mjs';
import { parseChapter } from '../../tools/docs-to-btx/markdown.mjs';
import { hyphenPoints } from '../../tools/docs-to-btx/wrap.mjs';
import { validateProject } from '../../core/project.js';
import { encode } from '../../core/encoder.js';
import { decode } from '../../core/decode.js';
import { firstDifference, isBlank } from '../../core/screen.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/** @param {import('../../core/types').Project} project */
function checkProject(project) {
  const issues = validateProject(project).filter((i) => i.severity !== 'info');
  assert.deepEqual(issues, [], 'no broken links, no use of the header and footer rows');
  for (const [id, page] of Object.entries(project.pages)) {
    const doc = page.doc;
    const { bytes, problems } = encode(doc);
    assert.deepEqual(problems, [], id);
    assert.equal(firstDifference(doc, decode(bytes).state), null, `${id} does not round-trip`);
    for (const row of [0, 23]) {
      assert.ok(doc.cells[row].every((c) => isBlank(c.glyph)), `${id}: row ${row + 1} must stay free for the server`);
    }
  }
}

for (const { config, enabled } of sites(ROOT)) {
  if (!enabled) {
    continue;
  }

  test(`${config.name}: every page encodes and links; the committed samples are up to date (run npm run docs:btx)`, () => {
    const dir = mkdtempSync(join(tmpdir(), 'btx-docs-'));
    try {
      const out = join(dir, 'out');
      const { project } = generate(config, out, join(dir, 'sheet.png'));
      checkProject(project);
      assert.ok(Object.keys(project.pages).length > 20);
      /** @param {string} base @returns {string[]} */
      const list = (base) => {
        /** @type {string[]} */
        const found = [];
        const walk = (/** @type {string} */ d) => {
          for (const name of readdirSync(d)) {
            const p = join(d, name);
            if (statSync(p).isDirectory()) {
              walk(p);
            } else {
              found.push(p.slice(base.length + 1));
            }
          }
        };
        walk(base);
        return found.sort();
      };
      const committed = resolve(ROOT, config.out);
      assert.ok(existsSync(committed), `${config.out} is missing; run npm run docs:btx`);
      assert.deepEqual(list(out), list(committed), 'the set of generated files differs from the committed one');
      for (const path of list(out)) {
        assert.ok(readFileSync(join(out, path)).equals(readFileSync(join(committed, path))), `${config.out}/${path} is stale; run npm run docs:btx`);
      }
      assert.ok(readFileSync(join(dir, 'sheet.png')).equals(readFileSync(resolve(ROOT, config.contactSheet))), `${config.contactSheet} is stale; run npm run docs:btx`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

test('a German site with footnotes, umlauts and long words builds without cut words', () => {
  const { project, report } = buildSite({
    name: 'fixture',
    title: 'Btx-Geschichte',
    publisherName: 'Btx-Geschichte',
    publisherColor: 7,
    base: '1977',
    input: 'tests/fixtures/docs-to-btx',
    out: 'unused',
    contactSheet: 'unused',
    lang: 'de',
    hyphenate: true,
    extras: [{ title: 'Zeittafel', image: 'docs/images/format/overview.png' }],
  }, ROOT);
  checkProject(project);
  // The footnotes of chapter 1 are collected on their own sub-pages.
  const sources = Object.entries(project.pages).filter(([, p]) => /: Quellen( \d|$)/.test(p.title));
  assert.equal(sources.length, 1);
  const text = (/** @type {string} */ id) => project.pages[id].doc.cells.map((row) => row.map((c) => String.fromCharCode(c.glyph.code)).join('')).join('\n');
  assert.match(text(sources[0][0]), /\[1\]/);
  assert.match(text(sources[0][0]), /wikipedia/);
  assert.equal(report.graphics.length, 1);
  // The Leitseite links to both chapters, the extra page and the index.
  const home = project.pages[project.start].doc.meta.links;
  assert.deepEqual(Object.keys(home).sort(), ['#', '0', '1', '2', '3']);
});

test('hyphenation follows German syllables', () => {
  assert.deepEqual(hyphenPoints('bildschirmtext'), [4, 10]);
  assert.ok(hyphenPoints('telekommunikation').includes(7));
  assert.deepEqual(hyphenPoints('stra\u00dfenbahn'), [4, 7]);
  assert.deepEqual(hyphenPoints('klein'), []);
});

test('markdown: footnotes, links and tables are read', () => {
  const c = parseChapter('# T\n\nText[^a] and [x](02-b.md) `c`.\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n[^a]: Quelle\n', '01-a.md');
  assert.equal(c.title, 'T');
  assert.deepEqual(c.footnoteOrder, ['a']);
  assert.equal(c.footnotes.size, 1);
  assert.deepEqual(c.blocks.map((b) => b.type), ['paragraph', 'table']);
});
