/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// The export has to be what the bildschirmtext server reads. The last test therefore runs
// the real server of the corpus (.cache/corpus/bildschirmtext/server/neu-ulm.py) on an
// exported project, navigates with keystrokes over stdin and decodes the bytes it sends.
// It is skipped when the corpus, python3 or the server's python modules are missing.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createProject, addPage } from '../../core/project.js';
import { menuPage, textPage } from '../../core/templates.js';
import { createDocument } from '../../core/document.js';
import { applyOp } from '../../core/edit.js';
import { encode, to4 } from '../../core/encoder.js';
import { decode } from '../../core/decode.js';
import { firstDifference, visualKey, effectiveCell } from '../../core/screen.js';
import { glyphsToText } from '../../core/text.js';
import { exportProject } from '../../core/io/serverexport.js';
import { importServerFiles, importServerZip } from '../../core/io/serverimport.js';
import { assembleServerPage } from '../../core/io/serverpage.js';
import { zipStore } from '../../core/io/zip.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const corpusServer = join(root, '.cache/corpus/bildschirmtext/server');
const dec = new TextDecoder();

/** A page with a custom palette color and a custom character (DRCS). */
function artPage() {
  const doc = createDocument();
  applyOp(doc, { type: 'color', index: 17, rgb: [0x22, 0x44, 0xcc] });
  applyOp(doc, { type: 'drcsFormat', key: '1/40', width: 12, height: 10, bits: 1 });
  const pixels = Array.from({ length: 10 }, (_, y) => Array.from({ length: 12 }, (_, x) => ((x + y) % 3 === 0 ? 1 : 0)));
  applyOp(doc, { type: 'drcsGlyph', key: '1/40', code: 0x21, glyph: { width: 12, height: 10, bits: 1, pixels } });
  applyOp(doc, { type: 'rowBg', row: 5, color: 17 });
  applyOp(doc, {
    type: 'cells',
    changes: [
      { row: 5, col: 4, glyph: { set: 'drcs', code: 0x21, drcs: '1/40' }, attr: { fg: 3 } },
      { row: 7, col: 4, glyph: { set: 'primary', code: 0x58 }, attr: { fg: 17, bg: 8 } },
    ],
  });
  return doc;
}

/** Leitseite -> 1a (+ follow-up 1b), 2a with custom colors and characters. */
function sampleProject(base = '3333') {
  const p = createProject({ name: 'Testanbieter', base, publisherName: 'Testanbieter', publisherColor: 3 });
  p.pages[`${base}a`] = {
    title: 'Hauptmenü',
    doc: menuPage({
      title: 'Hauptmenü',
      icon: false, // the icon would add an include of its own; this test counts them
      items: [{ key: '1', label: 'Nachrichten', target: `${base}1` }, { key: '2', label: 'Kunst', target: `${base}2a` }],
    }),
  };
  addPage(p, `${base}1a`, { title: 'Nachrichten', doc: textPage({ title: 'Nachrichten', icon: false, text: 'Seite eins: äöüß', next: `${base}1b` }) });
  addPage(p, `${base}1b`, { title: 'Nachrichten 2', doc: textPage({ title: 'Nachrichten 2', icon: false, text: 'Seite zwei' }) });
  addPage(p, `${base}2a`, { title: 'Kunst', doc: artPage() });
  return p;
}

/** @param {ReturnType<typeof exportProject>} files @param {string} name */
const file = (files, name) => files.find((f) => f.path === name);

test('the export has the server layout: .cept, .meta per page, a.glob, .pal, .inc', () => {
  const files = exportProject(sampleProject());
  assert.deepEqual(files.map((f) => f.path), [
    'data/3333/1a.cept', 'data/3333/1a.meta', 'data/3333/1b.cept', 'data/3333/1b.meta',
    'data/3333/2a.cept', 'data/3333/2a.meta', 'data/3333/a.cept', 'data/3333/a.glob', 'data/3333/a.meta',
    'data/3333/i1.inc', 'data/3333/p1.pal',
  ].sort());

  assert.deepEqual(JSON.parse(dec.decode(file(files, 'data/3333/a.glob')?.bytes)), { publisher_name: 'Testanbieter', publisher_color: 3 });

  const root = JSON.parse(dec.decode(file(files, 'data/3333/a.meta')?.bytes));
  assert.deepEqual(root, { title: 'Hauptmenü', clear_screen: true, links: { 1: '33331', 2: '33332a' } });

  // no '#' was set, the follow-up page is written down
  const one = JSON.parse(dec.decode(file(files, 'data/3333/1a.meta')?.bytes));
  assert.equal(one.links['#'], '3333' + '1b');
  const art = JSON.parse(dec.decode(file(files, 'data/3333/2a.meta')?.bytes));
  assert.equal(art.palette, 'p1');
  assert.equal(art.include, 'i1');
  assert.equal(JSON.parse(dec.decode(file(files, 'data/3333/1b.meta')?.bytes)).palette, undefined);

  const pal = JSON.parse(dec.decode(file(files, 'data/3333/p1.pal')?.bytes));
  assert.equal(pal.start_color, 16);
  assert.equal(pal.palette.length, 16);
  assert.equal(pal.palette[1], '#2244cc');

  const { parts } = encode(artPage());
  assert.deepEqual(file(files, 'data/3333/i1.inc')?.bytes, parts.drcs);
  assert.deepEqual(file(files, 'data/3333/2a.cept')?.bytes, parts.content);
});

test('without custom colors or characters there is no .pal and no .inc', () => {
  const files = exportProject(sampleProject()).filter((f) => !f.path.includes('2a') && !/\.(pal|inc)$/.test(f.path));
  const p = createProject({ name: 'T', base: '4444' });
  const names = exportProject(p).map((f) => f.path);
  assert.deepEqual(names, ['data/4444/a.cept', 'data/4444/a.glob', 'data/4444/a.meta']);
  assert.ok(files.length > 0);
});

test('identical palettes and includes are shared, a page using colors 16-31 in a custom-palette project gets one', () => {
  const p = sampleProject();
  addPage(p, '33333a', { title: 'Kunst 2', doc: artPage() });
  const plain = createDocument();
  applyOp(plain, { type: 'cells', changes: [{ row: 3, col: 3, glyph: { set: 'primary', code: 0x41 }, attr: { fg: 20 } }] });
  addPage(p, '33334a', { title: 'Plain', doc: plain });
  const files = exportProject(p);
  assert.equal(files.filter((f) => f.path.endsWith('.inc')).length, 1);
  assert.equal(files.filter((f) => f.path.endsWith('.pal')).length, 2);
  assert.equal(JSON.parse(dec.decode(file(files, 'data/3333/3a.meta')?.bytes)).palette, 'p1');
  assert.equal(JSON.parse(dec.decode(file(files, 'data/3333/4a.meta')?.bytes)).palette, 'p2');
});

test('the server preamble of a page draws the palette and the characters', () => {
  const files = exportProject(sampleProject());
  const text = (/** @type {string} */ n) => dec.decode(file(files, `data/3333/${n}`)?.bytes);
  const stream = assembleServerPage({ meta: text('2a.meta'), glob: text('a.glob'), pal: text('p1.pal'), include: file(files, 'data/3333/i1.inc')?.bytes, cept: file(files, 'data/3333/2a.cept')?.bytes ?? new Uint8Array() });
  const { state } = decode(stream);
  assert.deepEqual(to4(state.colorMap[17]), to4([0x22, 0x44, 0xcc]));
  assert.ok(state.drcs['1/40'].glyphs[0x21]);
});

test('export refuses a project with errors', () => {
  const p = sampleProject();
  applyOp(p.pages['3333a'].doc, { type: 'meta', patch: { links: { 5: '33337a' } } });
  assert.throws(() => exportProject(p), /33337a/);
});

test('files and ZIP import back to the same project', () => {
  const p = sampleProject();
  const files = exportProject(p);
  for (const { project, warnings } of [importServerFiles(files), importServerZip(zipStore(files))]) {
    assert.deepEqual(warnings, []);
    assert.equal(project.base, '3333');
    assert.deepEqual(project.publisher, { name: 'Testanbieter', color: 3 });
    assert.equal(project.start, '3333a');
    assert.deepEqual(Object.keys(project.pages), Object.keys(p.pages).sort());
    for (const [id, page] of Object.entries(p.pages)) {
      const back = project.pages[id];
      assert.equal(back.title, page.title);
      assert.equal(firstDifference(page.doc, back.doc), null, id);
      const links = { ...page.doc.meta.links };
      if (id === '33331a') {
        links['#'] = '33331b';
      }
      assert.deepEqual(back.doc.meta.links, links);
    }
    // the custom character survived the .inc
    assert.deepEqual(project.pages['33332a'].doc.drcs['1/40'].glyphs[0x21], p.pages['33332a'].doc.drcs['1/40'].glyphs[0x21]);
    // and the whole thing exports again to the same files
    assert.deepEqual(exportProject(project).map((f) => f.path), files.map((f) => f.path));
  }
});

test('import warns about pages it cannot read and needs to know which directory', () => {
  const files = exportProject(sampleProject());
  const missing = files.filter((f) => f.path !== 'data/3333/1b.cept');
  const { project, warnings } = importServerFiles(missing);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /3333[0-9a-z]*1b/);
  assert.equal(project.pages['33331b'], undefined);
  const twoDirs = [...files, { path: 'data/5555/a.meta', bytes: new TextEncoder().encode('{}') }];
  assert.throws(() => importServerFiles(twoDirs), /which one/);
  assert.equal(importServerFiles(twoDirs, { base: '3333' }).project.base, '3333');
});

// ---------------------------------------------------------------------------------------
// The real server

/**
 * Run neu-ulm.py on the exported files, type keys, and return the bytes of every page it
 * sent. The server breaks off a transmission when input is waiting, so each key is sent
 * only after the previous page has been written completely (it logs "links:" then).
 *
 * @param {string} serverDir copy of the corpus server
 * @param {string} pythonPath extra module path (stubs)
 * @param {string} page
 * @param {string[]} keys
 * @returns {Promise<{pages: Uint8Array[], log: string}>}
 */
async function runServer(serverDir, pythonPath, page, keys) {
  const child = spawn('python3', ['neu-ulm.py', `--page=${page}`], {
    cwd: serverDir,
    env: { ...process.env, PYTHONPATH: pythonPath, PYTHONWARNINGS: 'ignore' },
  });
  /** @type {Buffer[]} */
  const out = [];
  let log = '';
  child.stdout.on('data', (d) => out.push(d));
  child.stderr.on('data', (d) => {
    log += d;
  });
  const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
  /** @param {number} n */
  const waitForPages = async (n) => {
    for (let i = 0; i < 100; i++) {
      if ((log.match(/links:/g) ?? []).length >= n) {
        await sleep(200);
        return;
      }
      if (log.includes('Traceback')) {
        break;
      }
      await sleep(100);
    }
    child.kill();
    throw new Error(`server did not show page ${n}:\n${log}`);
  };
  /** @type {number[]} */
  const ends = [];
  try {
    await waitForPages(1);
    ends.push(Buffer.concat(out).length);
    for (const [i, key] of keys.entries()) {
      child.stdin.write(key);
      await waitForPages(i + 2);
      ends.push(Buffer.concat(out).length);
    }
  } finally {
    child.kill();
  }
  const all = Buffer.concat(out);
  return { pages: ends.map((end, i) => all.subarray(i === 0 ? 0 : ends[i - 1], end)), log };
}

/**
 * What the server shows must be the page: rows 2-23, their backgrounds, colors and custom
 * characters; row 1 and 24 are the server's own.
 *
 * @param {import('../../core/types').PageDocument} doc
 * @param {Uint8Array} stream
 * @param {string} id
 */
function assertServedPage(doc, stream, id) {
  const { state } = decode(stream);
  for (let r = 1; r <= 22; r++) {
    for (let c = 0; c < doc.cols; c++) {
      assert.equal(visualKey(effectiveCell(state, r, c)), visualKey(effectiveCell(doc, r, c)), `${id} row ${r + 1} column ${c + 1}`);
    }
    assert.equal(state.rowBg[r] ?? state.screenBg, doc.rowBg[r] ?? doc.screenBg, `${id} background of row ${r + 1}`);
  }
  for (let i = 16; i < 32; i++) {
    assert.deepEqual(to4(state.colorMap[i]), to4(doc.colorMap[i]), `${id} color ${i}`);
  }
  assert.deepEqual(state.drcs, doc.drcs, `${id} custom characters`);
  const header = glyphsToText(state.cells[0].map((c) => c.glyph));
  const footer = glyphsToText(state.cells[23].map((c) => c.glyph));
  assert.ok(header.startsWith('Testanbieter'), `${id} header: ${header}`);
  assert.ok(footer.trimEnd().endsWith(id), `${id} footer: ${footer}`);
}

test('the real server serves the exported pages and follows the links', async (t) => {
  const python = spawnSync('python3', ['-c', 'import bs4, PIL']);
  if (!existsSync(join(corpusServer, 'neu-ulm.py')) || python.status !== 0) {
    t.skip('corpus server or python3 with bs4 and PIL not available');
    return;
  }
  const dir = mkdtempSync(join(tmpdir(), 'btx-server-'));
  try {
    // The server imports feedparser for RSS pages it never serves here; an empty module is enough.
    const stubs = join(dir, 'stubs');
    mkdirSync(stubs);
    writeFileSync(join(stubs, 'feedparser.py'), '');
    cpSync(corpusServer, join(dir, 'server'), { recursive: true });
    mkdirSync(join(dir, 'data'));

    const project = sampleProject();
    for (const f of exportProject(project)) {
      mkdirSync(dirname(join(dir, f.path)), { recursive: true });
      writeFileSync(join(dir, f.path), f.bytes);
    }
    const doc = (/** @type {string} */ id) => project.pages[id].doc;

    // Leitseite, key 1 (the target is written without the sub-page letter), then #: the follow-up page.
    const run = await runServer(join(dir, 'server'), stubs, '3333', ['1', '\x1c']);
    assert.equal(run.pages.length, 3);
    assertServedPage(doc('3333a'), run.pages[0], '3333a');
    assertServedPage(doc('33331a'), run.pages[1], '33331a');
    assertServedPage(doc('33331b'), run.pages[2], '33331b');

    // The page with its own palette and custom characters, asked for directly.
    const art = await runServer(join(dir, 'server'), stubs, '33332a', []);
    assertServedPage(doc('33332a'), art.pages[0], '33332a');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
