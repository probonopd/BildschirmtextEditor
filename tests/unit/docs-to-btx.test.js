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

/** @param {import('../../core/types').PageDocument} doc */
const rowsOf = (doc) => doc.cells.map((row) => row.map((c) => String.fromCharCode(c.glyph.code)).join(''));

test('history site: Leitseite, map, timeline, photos and credits are all there and linked', async () => {
  const found = sites(ROOT).find((s) => s.config.name === 'btx-history');
  assert.ok(found?.enabled);
  const { project, report } = buildSite(found.config, ROOT);
  checkProject(project);
  const home = project.pages[project.start].doc;
  assert.equal(home.meta.links['0'], '197700a');
  // Every entry of the Leitseite leads to an existing page.
  for (const target of Object.values(home.meta.links)) {
    assert.ok(project.pages[target], `Leitseite links to ${target}`);
  }
  assert.equal(Object.keys(home.meta.links).length, 9, 'keys 0-7 and #');
  // The title graphic uses mosaic cells.
  assert.ok(home.cells.some((row) => row.some((c) => c.glyph.set === 'mosaic2')));
  // Map and photos were converted from the committed pictures, nothing was missing.
  assert.deepEqual(report.warnings, []);
  // Only photos that stay recognizable at Btx resolution are kept (docs/images/history/README.md).
  assert.equal(report.graphics.length, 3, 'the map and two photos');
  const mapId = home.meta.links['2'];
  const map = project.pages[mapId].doc;
  assert.deepEqual(Object.keys(map.meta.links).sort(), ['#', '0', '1', '10', '11', '12', '2', '3', '4', '5', '6', '7', '8', '9']);
  assert.match(rowsOf(map).join('\n'), /12/);
  // The credits name every author and license.
  const images = JSON.parse(readFileSync(join(ROOT, 'tools/history-graphics/images.json'), 'utf8'));
  const credits = Object.values(project.pages).filter((p) => p.title.startsWith('Bildnachweis')).map((p) => rowsOf(p.doc).join('\n')).join('\n');
  for (const img of images.images) {
    assert.ok(credits.includes(img.author), `credit of ${img.id}`);
    assert.ok(credits.includes(img.license), `license of ${img.id}`);
    assert.ok(images.allowedLicenses.includes(img.license));
    assert.match(img.sha256, /^[0-9a-f]{64}$/, `${img.id} must be pinned`);
    assert.ok(existsSync(join(ROOT, `docs/images/history/photo-${img.id}.png`)), `photo-${img.id}.png is committed`);
  }
  assert.ok(existsSync(join(ROOT, 'docs/images/history/map.png')));
});

test('history site: place labels of the map never collide and every place has a chapter', async () => {
  const { cellOf } = await import('../../tools/history-graphics/projection.mjs');
  const places = JSON.parse(readFileSync(join(ROOT, 'tools/history-graphics/places.json'), 'utf8'));
  const used = new Set();
  for (const p of places) {
    const at = cellOf(p.lat, p.lon);
    assert.ok(at.col >= 0 && at.col < 40 && at.row >= 0 && at.row < 15, `${p.name} is on the map`);
    for (let i = 0; i < String(p.n).length; i++) {
      const key = `${at.row}/${at.col + i}`;
      assert.ok(!used.has(key), `${p.name} overlaps another label`);
      used.add(key);
    }
  }
});

test('menu labels are cut at a natural break, without an ellipsis', async () => {
  const { fitLabel } = await import('../../tools/docs-to-btx/style.mjs');
  assert.equal(fitLabel('Kurz', 20), 'Kurz');
  assert.equal(fitLabel('Prestel bleibt klein, aber die Idee wandert', 30), 'Prestel bleibt klein');
  assert.equal(fitLabel('Ein sehr langes Etikett ohne Satzzeichen hier', 24), 'Ein sehr langes Etikett');
});

test('history transform: timeline table becomes dated list lines in period sections', async () => {
  const { transformHistory } = await import('../../tools/docs-to-btx/history-site.mjs');
  const out = transformHistory('zeitleiste.md', '# Z\n\n| Datum | Ereignis | Ort | Kap. | Quelle |\n|---|---|---|---|---|\n| 1974-09-23 | Ceefax | London | 1 | [^4] |\n| 1983-09-01 | Start | DE | 5 | [^1] |\n');
  assert.match(out, /## Bis 1979/);
  assert.match(out, /- \*\*23\.09\.1974\*\* Ceefax\[\^4\]/);
  assert.match(out, /## 1980 bis 1989/);
  assert.equal(transformHistory('01-x.md', 'unchanged'), 'unchanged');
});
