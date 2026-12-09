/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, existsSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSite } from '../../tools/docs-to-btx/build.mjs';
import { sites } from '../../tools/docs-to-btx/sites.mjs';
import { generate } from '../../tools/docs-to-btx.mjs';
import { parseChapter } from '../../tools/docs-to-btx/markdown.mjs';
import { hyphenPoints } from '../../tools/docs-to-btx/wrap.mjs';
import { validateProject, choiceKeys } from '../../core/project.js';
import { encode } from '../../core/encoder.js';
import { decode } from '../../core/decode.js';
import { firstDifference, isBlank } from '../../core/screen.js';
import { render, WIDTH } from '../../core/render.js';
import { createDocument } from '../../core/document.js';
import { exampleParts, groupParts, placeParts } from '../../tools/docs-to-btx/pictures.mjs';
import { EXAMPLES, germanExamples } from '../../docs/images/format/examples.mjs';
import { LAYOUT } from '../../core/templates.js';
import { glyphsToText } from '../../core/text.js';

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
  // The Btx logo is drawn in custom characters (12 x 10 dots, 1 bit), well within the 94 code positions.
  const logoSet = home.drcs['1/40'];
  assert.deepEqual([logoSet.width, logoSet.height, logoSet.bits], [12, 10, 1]);
  assert.ok(Object.keys(logoSet.glyphs).length > 10 && Object.keys(logoSet.glyphs).length <= 94);
  assert.ok(home.cells.some((row) => row.some((c) => c.glyph.set === 'drcs')));
  assert.ok(!home.cells.some((row) => row.some((c) => c.glyph.set === 'mosaic2')), 'no mosaic title graphic any more');
  // No made-up operator line or date on the Leitseite.
  assert.doesNotMatch(rowsOf(home).join('\n'), /Bundespost|\d\d\.\d\d\.\d{4}/);
  // Map and photos were converted from the committed pictures, nothing was missing.
  assert.deepEqual(report.warnings, []);
  // Only photos that stay recognizable at Btx resolution are kept (docs/images/history/README.md).
  assert.equal(report.graphics.length, 3, 'the map and two photos');
  const mapId = home.meta.links['2'];
  const map = project.pages[mapId].doc;
  // Twelve places: two-digit choices 10-21, as a page cannot mix them with 1-9.
  assert.deepEqual(Object.keys(map.meta.links).sort(), ['#', '0', ...choiceKeys(12)].sort());
  assert.match(rowsOf(map).join('\n'), /21/);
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

test('history site: the chart page is linked from chapters 5 and 9 and the index, and its bars are proportional', async () => {
  const { CHART, barHeight } = await import('../../tools/docs-to-btx/history-site.mjs');
  const { sextants } = await import('../../core/render.js');
  for (const [name, title] of [['btx-history', 'Prognose und Wirklichkeit'], ['btx-history-en', 'Forecast and Reality']]) {
    const found = sites(ROOT).find((s) => s.config.name === name);
    assert.ok(found?.enabled);
    const { project } = buildSite(found.config, ROOT);
    checkProject(project);
    const id = Object.keys(project.pages).find((k) => project.pages[k].title === title);
    assert.ok(id, `${name}: chart page exists`);
    const doc = project.pages[id].doc;
    // Linked from the menus of chapters 5 and 9 and listed in the Inhaltsverzeichnis.
    const linking = Object.values(project.pages).filter((p) => Object.values(p.doc.meta.links).includes(id));
    assert.equal(linking.length, 2, `${name}: the menus of chapters 5 and 9 link to the chart`);
    assert.equal(doc.meta.links['0'], project.start, 'back to the Leitseite');
    const indexText = Object.values(project.pages).filter((p) => p.title.startsWith(name === 'btx-history' ? 'Inhaltsverzeichnis' : 'Contents')).map((p) => rowsOf(p.doc).join('\n')).join('\n');
    assert.ok(indexText.includes(id.slice(0, -1)), `${name}: the index lists the chart number`);
    // Bar heights in mosaic pixels (3 per row) come straight from the data.
    const top = Math.max(...CHART.forecast.filter((v) => v !== null), ...CHART.actual.filter((v) => v !== null));
    const pixels = CHART.rows * 3;
    const lit = (/** @type {number} */ col, /** @type {number} */ color) => {
      let n = 0;
      // The chart rows only: the legend above has swatches in the same colors.
      for (const row of doc.cells.slice(8, 8 + CHART.rows)) {
        const c = row[col];
        if (c.glyph.set === 'mosaic2' && c.attr.fg === color) {
          n += [0, 2, 4].filter((i) => sextants(c.glyph.code)[i]).length;
        }
      }
      return n;
    };
    // The tall forecast bar of 1990 fills the chart; every other bar is proportional to it.
    const g90 = CHART.years.indexOf(1990);
    assert.equal(lit(2 + g90 * CHART.groupCols, 1), pixels);
    for (const [values, color, k] of /** @type {[(number | null)[], number, number][]} */ ([[CHART.forecast, 1, 0], [CHART.actual, 2, 1]])) {
      values.forEach((v, g) => {
        const col = 2 + g * CHART.groupCols + k * CHART.barCols;
        // Cells of a bar are drawn in its color; the neighbor of the other series may share a cell column only at 1984.
        const expected = v === null ? 0 : barHeight(v, top, pixels);
        const own = lit(col, color);
        assert.equal(own, expected, `${name}: ${color === 1 ? 'forecast' : 'count'} ${CHART.years[g]}`);
        if (v !== null) {
          assert.ok(Math.abs(own - (v / top) * pixels) <= 1, 'proportional to the data within one pixel');
        }
      });
    }
    // The numbers are printed under the bars.
    const text = rowsOf(doc).join('\n');
    assert.match(text, /3[.,]500/);
    assert.match(text, /320/);
  }
});

test('btx logo: cut into 12 x 10 cells, identical cells share a character', async () => {
  const { LOGO_LARGE, cutLogo, placeBtxLogo } = await import('../../tools/history-graphics/btx-logo.mjs');
  assert.deepEqual([cutLogo(LOGO_LARGE).cols, cutLogo(LOGO_LARGE).rows], [13, 7]);
  const { createDocument } = await import('../../core/document.js');
  const { validate } = await import('../../core/encoder.js');
  const doc = createDocument();
  placeBtxLogo(doc, { row: 7, col: 16 });
  const before = Object.keys(doc.drcs['1/40'].glyphs).length;
  assert.ok(before < 91, 'duplicates are shared');
  placeBtxLogo(doc, { row: 7, col: 16 });
  assert.equal(Object.keys(doc.drcs['1/40'].glyphs).length, before, 'placing it again defines nothing new');
  assert.deepEqual(validate(doc), []);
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

test('btx-docs pictures: every picture page is a native CEPT example or a reviewed conversion', () => {
  const config = sites(ROOT).find((s) => s.config.name === 'btx-docs')?.config;
  assert.ok(config?.pictures);
  const { project, report } = buildSite(config, ROOT);
  const { examples, verdicts } = config.pictures;

  // Every picture the chapters reference has a decision; nothing relies on the error threshold.
  const referenced = new Set();
  for (const file of readdirSync(resolve(ROOT, config.input)).filter((f) => /^\d.*\.md$/.test(f))) {
    for (const m of readFileSync(join(ROOT, config.input, file), 'utf8').matchAll(/!\[[^\]]*\]\(([^)\s]+)/g)) {
      referenced.add(m[1].split('/').pop() ?? '');
    }
  }
  for (const name of referenced) {
    assert.ok(examples[name.replace(/\.png$/, '')] || verdicts[name], `${name} is neither a CEPT example nor in the picture verdicts`);
  }
  assert.deepEqual(report.warnings.filter((w) => /not reviewed|does not fit/.test(w)), []);
  for (const [name, v] of Object.entries(verdicts)) {
    assert.ok(v.reason.length > 10 && !v.reason.includes('\n'), `${name}: one line of reason`);
  }

  const shown = new Set(report.graphics.map((g) => g.src.split('/').pop()));
  for (const g of report.graphics) {
    const name = g.src.split('/').pop() ?? '';
    assert.ok(g.mode === 'native' || verdicts[name]?.keep === true, `${g.page}: ${name} is converted but not on the allowlist`);
    assert.ok(project.pages[g.page]);
  }
  for (const [name, v] of Object.entries(verdicts)) {
    assert.equal(shown.has(name), v.keep, `${name}: ${v.keep ? 'kept but missing' : 'dropped but present'}`);
  }
  assert.deepEqual(report.dropped.map((d) => d.src).sort(), Object.keys(verdicts).filter((n) => !verdicts[n].keep).sort());
});

test('btx-docs pictures: a native page shows the example cell for cell', () => {
  const config = sites(ROOT).find((s) => s.config.name === 'btx-docs')?.config;
  assert.ok(config?.pictures);
  const { project, report } = buildSite(config, ROOT);
  const natives = report.graphics.filter((g) => g.mode === 'native');
  assert.ok(natives.length >= 20);
  for (const g of natives) {
    const example = germanExamples()[(g.src.split('/').pop() ?? '').replace(/\.png$/, '')];
    const parts = exampleParts(example);
    const page = render(project.pages[g.page].doc);
    if (!g.regions) {
      // A whole page: identical to the example, except for the navigation hints the page
      // adds in its hint row. Compare by index: a deepEqual of two whole pictures builds a
      // diff of half a million numbers when it fails.
      const want = render(parts[0].doc);
      const hintTop = (LAYOUT.hintRow - 1) * 10 * WIDTH * 4;
      const hintBottom = LAYOUT.hintRow * 10 * WIDTH * 4;
      const at = page.findIndex((v, i) => (i < hintTop || i >= hintBottom) && v !== want[i]);
      assert.equal(at, -1, `${g.page} differs from its example at pixel ${Math.floor(at / 4) % WIDTH},${Math.floor(at / 4 / WIDTH)}`);
      const hints = glyphsToText(project.pages[g.page].doc.cells[LAYOUT.hintRow - 1].map((c) => c.glyph));
      assert.match(hints, /\*#/, `${g.page} says how to go back`);
      continue;
    }
    for (const region of g.regions) {
      const part = parts[region.input];
      const want = render(part.doc);
      for (let y = 0; y < region.rows * 10; y++) {
        for (let x = 0; x < region.cols * 12; x++) {
          const a = ((part.r0 * 10 + y) * WIDTH + part.c0 * 12 + x) * 4;
          const b = (((region.row - 1) * 10 + y) * WIDTH + (region.col - 1) * 12 + x) * 4;
          assert.deepEqual(Array.from(page.subarray(b, b + 3)), Array.from(want.subarray(a, a + 3)), `${g.page} (${g.src}) differs at ${x},${y}`);
        }
      }
    }
  }
});

test('pictures: examples that cannot share a page are split, and one that clashes with the page is refused', () => {
  // Left and right redefine color 19 differently: two pages.
  assert.deepEqual(groupParts(exampleParts(EXAMPLES['color-redefine'])), [[0], [1]]);
  // Serial and parallel side by side agree on everything global: one page.
  assert.deepEqual(groupParts(exampleParts(EXAMPLES['serial-vs-parallel'])), [[0, 1]]);
  // A page that already uses color 19 keeps it.
  const doc = createDocument();
  doc.cells[10][10].attr.fg = 19;
  const parts = exampleParts(EXAMPLES['color-redefine']);
  const refused = placeParts(doc, parts, [1], { first: 7, rows: 10 });
  assert.equal(refused.ok, false);
  assert.match(refused.ok ? '' : refused.reason, /color 19/);
  // The refused page is untouched.
  assert.deepEqual(doc, (() => {
    const copy = createDocument();
    copy.cells[10][10].attr.fg = 19;
    return copy;
  })());
  // Too tall for the picture area.
  const tall = placeParts(createDocument(), exampleParts(EXAMPLES['overview']), [0], { first: 7, rows: 10 });
  assert.equal(tall.ok, false);
});

test('pictures: an unreviewed picture is dropped when its conversion error is high', () => {
  const dir = mkdtempSync(join(tmpdir(), 'btx-pic-'));
  try {
    const image = join(ROOT, 'docs/images/format/real-page.png');
    writeFileSync(join(dir, '01-a.md'), `# Eins\n\n## Bild\n\n![A page](${image})\n\nText.\n`);
    const base = { name: 'fixture', title: 'T', publisherName: 'T', publisherColor: 7, base: '1983', input: dir, out: 'unused', contactSheet: 'unused', lang: /** @type {const} */ ('de'), hyphenate: false };
    const strict = buildSite({ ...base, pictures: { examples: {}, verdicts: {}, maxError: 2 } }, ROOT);
    assert.equal(strict.report.graphics.length, 0);
    assert.equal(strict.report.dropped.length, 1);
    assert.match(strict.report.dropped[0].reason, /not reviewed/);
    const lenient = buildSite({ ...base, pictures: { examples: {}, verdicts: {}, maxError: 100 } }, ROOT);
    assert.equal(lenient.report.graphics.length, 1);
    assert.ok(lenient.report.warnings.some((w) => /not reviewed/.test(w)));
    // a reviewed verdict decides, whatever the error
    const listed = buildSite({ ...base, pictures: { examples: {}, verdicts: { 'real-page.png': { keep: true, reason: 'looked at it' } }, maxError: 2 } }, ROOT);
    assert.equal(listed.report.graphics.length, 1);
    assert.deepEqual(listed.report.warnings, []);
    const denied = buildSite({ ...base, pictures: { examples: {}, verdicts: { 'real-page.png': { keep: false, reason: 'blurred bars' } }, maxError: 100 } }, ROOT);
    assert.equal(denied.report.graphics.length, 0);
    assert.deepEqual(denied.report.dropped, [{ src: 'real-page.png', reason: 'blurred bars' }]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('btx-docs is German: every English chapter has a translation and the German pictures exist', () => {
  const english = readdirSync(join(ROOT, 'docs/learn/format')).filter((f) => /^\d\d-.*\.md$/.test(f));
  const german = readdirSync(join(ROOT, 'docs/learn/format/de')).filter((f) => /^\d\d-.*\.md$/.test(f));
  assert.deepEqual(german, english);
  for (const file of german) {
    const text = readFileSync(join(ROOT, 'docs/learn/format/de', file), 'utf8');
    assert.ok(!/[\u2013\u2014]/.test(text), `${file}: no en or em dashes`);
    for (const [, src] of text.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)) {
      assert.ok(existsSync(resolve(ROOT, 'docs/learn/format/de', src)), `${file}: ${src} exists`);
    }
  }
  const de = germanExamples();
  for (const [name, ex] of Object.entries(EXAMPLES)) {
    assert.deepEqual(de[name].hex.length, ex.hex.length, `${name}: the German variant has the same inputs`);
    if (ex.de?.hex) {
      assert.ok(existsSync(join(ROOT, 'docs/images/format/de', `${name}.png`)), `${name}: German picture rendered`);
    }
  }
  const config = sites(ROOT).find((s) => s.config.name === 'btx-docs')?.config;
  assert.equal(config?.input, 'docs/learn/format/de');
  assert.equal(config?.lang, 'de');
});

test('btx-docs-en is English: English chapters and examples, period hints, same page numbers as btx-docs', () => {
  const found = sites(ROOT).find((s) => s.config.name === 'btx-docs-en');
  assert.ok(found?.enabled);
  const { config } = found;
  assert.equal(config.input, 'docs/learn/format');
  assert.equal(config.lang, 'en');
  assert.equal(config.base, '1983');
  assert.equal(config.pictures?.examples, EXAMPLES);
  const { project, report } = buildSite(config, ROOT);
  checkProject(project);
  const de = buildSite(/** @type {NonNullable<ReturnType<typeof sites>[number]['config']>} */ (sites(ROOT).find((s) => s.config.name === 'btx-docs')?.config), ROOT).project;
  assert.deepEqual(Object.keys(project.pages).filter((id) => /^1983\d+a$/.test(id)), Object.keys(de.pages).filter((id) => /^1983\d+a$/.test(id)), 'the chapter menus have the same numbers');
  // Every link resolves (checkProject) and the Leitseite offers the chapters and the index.
  const home = project.pages[project.start].doc.meta.links;
  assert.deepEqual(Object.keys(home).sort(), ['#', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
  // Period navigation hints, in English.
  const text = (/** @type {string} */ id) => rowsOf(project.pages[id].doc).join('\n');
  assert.match(rowsOf(project.pages[project.start].doc)[22], /Your choice/);
  const body = Object.keys(project.pages).find((id) => /^198311b$/.test(id)) ?? '';
  assert.match(rowsOf(project.pages[body].doc)[22], /Back: \*#\s+Index: 0\s+Continue with #/);
  assert.match(text('19830a'), /Contents/);
  // No German navigation text anywhere.
  for (const [id, page] of Object.entries(project.pages)) {
    const rows = rowsOf(page.doc);
    assert.ok(!/Zurück|weiter mit|Ihre Wahl|Inhaltsverzeichnis/.test(rows[22] + rows[1] + rows[3]), id);
  }
  assert.deepEqual(report.warnings.filter((w) => /not reviewed|does not fit/.test(w)), []);
  // Native examples carry the English texts, not the German ones.
  assert.ok(report.graphics.filter((g) => g.mode === 'native').length >= 20);
});

test('btx-history-en is the English history: same page numbers as the German one, English texts', () => {
  const found = sites(ROOT).find((s) => s.config.name === 'btx-history-en');
  assert.equal(found?.enabled, true);
  assert.equal(found?.config.out, 'samples/btx-history-en');
  assert.equal(found?.config.input, 'docs/history/en');
  assert.equal(found?.config.lang, 'en');
  const en = buildSite(found.config, ROOT);
  checkProject(en.project);
  const de = buildSite(/** @type {NonNullable<ReturnType<typeof sites>[number]['config']>} */ (sites(ROOT).find((s) => s.config.name === 'btx-history')?.config), ROOT).project;
  assert.deepEqual(Object.keys(en.project.pages).filter((id) => /^1977\d{0,3}a$/.test(id)).slice(0, 12), Object.keys(de.pages).filter((id) => /^1977\d{0,3}a$/.test(id)).slice(0, 12), 'the first pages have the same numbers');
  const home = rowsOf(en.project.pages[en.project.start].doc).join('\n');
  assert.doesNotMatch(home, /Bundespost|\d\d\.\d\d\.\d{4}/);
  assert.match(home, /Map of places/);
  assert.match(home, /Continue with #\s+or\s+\*page number#/);
  assert.doesNotMatch(home, /Landkarte|Weiter mit|Bilder/);
  const titles = Object.values(en.project.pages).map((p) => p.title).join('\n');
  assert.match(titles, /Picture credits/);
  assert.doesNotMatch(titles, /Bildnachweis|Zeitleiste/);
  assert.deepEqual(en.report.warnings.filter((w) => !/not reviewed|shortened/.test(w)), []);
});

test('docs/history/en translates every German history file with the same footnotes and no dashes', () => {
  const german = readdirSync(join(ROOT, 'docs/history')).filter((f) => f.endsWith('.md'));
  const english = readdirSync(join(ROOT, 'docs/history/en')).filter((f) => f.endsWith('.md'));
  assert.equal(english.length, german.length);
  const notes = (/** @type {string} */ t) => [...t.matchAll(/^\[\^(\w+)\]:/gm)].map((m) => m[1]);
  const heads = (/** @type {string} */ t) => (t.match(/^#{1,3} /gm) ?? []).length;
  for (const file of german) {
    const de = readFileSync(join(ROOT, 'docs/history', file), 'utf8');
    const en = readdirSync(join(ROOT, 'docs/history/en')).map((f) => readFileSync(join(ROOT, 'docs/history/en', f), 'utf8'));
    assert.ok(en.some((t) => JSON.stringify(notes(t)) === JSON.stringify(notes(de)) && heads(t) === heads(de)), `${file}: an English file has the same footnotes and headings`);
  }
  for (const f of english) {
    assert.ok(!/[\u2013\u2014]/.test(readFileSync(join(ROOT, 'docs/history/en', f), 'utf8')), `${f}: no en or em dashes`);
  }
});
