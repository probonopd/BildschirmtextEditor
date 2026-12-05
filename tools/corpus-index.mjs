/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// Builds data/corpus-index.json: what the three directories of core/directory.js list.
// Reads the pinned clones of the corpus and of the tape recoveries (tools/fetch-corpus.sh) and the gzipped projects of
// our own offerings. The output is deterministic, so a changed corpus pin or a regenerated
// offering shows up as a diff and tests/unit/directory.test.js can check it.
//
// Usage: node tools/corpus-index.mjs            writes data/corpus-index.json
//        node tools/corpus-index.mjs --check    exits 1 when the committed file is stale

import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildStream, UnsupportedPageError } from './oracle/mkstream.mjs';
import { decode } from '../core/decode.js';
import { glyphsToText } from '../core/text.js';
import { parseMeta } from '../core/io/serverpage.js';
import { indexFromTree, resolvePageId, pageIdOfPath } from '../ui/corpus-nav.js';
import { OFFERINGS } from '../ui/offerings.js';
import { buildTapePart } from './tape-index.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(root, '.cache/corpus/bildschirmtext/data');
const OUT = join(root, 'data/corpus-index.json');
const FETCH_SCRIPT = join(root, 'tools/fetch-corpus.sh');

/**
 * Folders that are not providers: "0" is the overview itself and "8" the server's own
 * mailbox pages, neither is listed in the directories.
 */
const SKIP_FOLDERS = new Set(['0', '8']);

/**
 * Names for folders whose pages carry no publisher name; read off the pages themselves
 * (1049 calls itself "Btx Neuer Standard", 65533 is the CCC's Telebox mailbox).
 */
const NAMES = { 1049: 'Btx Neuer Standard', 65533: 'Telebox' };

/** Longest title kept; longer ones do not fit a directory row anyway. */
const MAX_TITLE = 30;

/** @returns {string} the commit tools/fetch-corpus.sh pins for the bildschirmtext corpus */
function pinnedCommit() {
  const m = /fetch bildschirmtext \S+ ([0-9a-f]{40})/.exec(readFileSync(FETCH_SCRIPT, 'utf8'));
  if (!m) {
    throw new Error('No bildschirmtext pin in tools/fetch-corpus.sh');
  }
  return m[1];
}

/**
 * @param {string} dir
 * @param {{dirs: Set<string>, files: Set<string>}} out
 */
function walk(dir, out) {
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    const rel = relative(DATA, full);
    if (statSync(full).isDirectory()) {
      out.dirs.add(rel);
      walk(full, out);
    } else {
      out.files.add(rel);
    }
  }
}

/** @param {string} s */
function tidy(s) {
  return s
    // Leaders, page numbers and key hints at the end of a row are not part of a title.
    .replace(/[.…·]{2,}.*$/, '')
    .replace(/\s+\*?\d+#?\s*$/, '')
    .replace(/\s{2,}.*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * The heading of a page: the topmost large-size line, else the first line of readable text.
 *
 * @param {string} path path below data/ without extension
 * @returns {string | null} null when the page has no readable heading
 */
function titleOf(path) {
  const state = decode(buildStream(join(DATA, path))).state;
  /** @type {{row: number, big: boolean, text: string}[]} */
  const lines = [];
  state.cells.forEach((cells, row) => {
    if (row === 0 || row > 10) {
      return;
    }
    const text = glyphsToText(cells.map((c) => c.glyph)).trim();
    const big = cells.some((c) => c.glyph.code !== 0x20 && c.attr.size !== 'normal');
    lines.push({ row, big, text });
  });
  const readable = (/** @type {string} */ s) => {
    const letters = (s.match(/\p{L}/gu) ?? []).length;
    return letters >= 3 && letters / s.length >= 0.6 && !/^\d/.test(s);
  };
  for (const pick of [(/** @type {{big: boolean}} */ l) => l.big, () => true]) {
    for (const l of lines.filter(pick)) {
      const text = tidy(l.text);
      if (readable(text)) {
        return text.length > MAX_TITLE ? `${text.slice(0, MAX_TITLE - 1).trimEnd()}.` : text;
      }
    }
  }
  return null;
}

/**
 * @param {string} file
 * @returns {Record<string, any>}
 */
function metaOf(file) {
  return existsSync(file) ? parseMeta(readFileSync(file, 'utf8')) : {};
}

/** @returns {{providers: any[], pages: any[]}} */
function corpusPart() {
  const tree = { dirs: new Set(), files: new Set() };
  walk(DATA, tree);
  const index = indexFromTree([...tree.dirs].map((p) => ({ path: `data/${p}`, type: 'tree' })).concat([...tree.files].map((p) => ({ path: `data/${p}`, type: 'blob' }))));
  /** @type {Map<string, {name: string, pages: any[]}>} provider folder number -> provider */
  const providers = new Map();
  for (const file of [...tree.files].sort()) {
    if (!file.endsWith('.meta')) {
      continue;
    }
    const path = file.slice(0, -'.meta'.length);
    const folder = dirname(path).replace(/^hist\/\d+\//, '');
    if (SKIP_FOLDERS.has(folder)) {
      continue;
    }
    const id = pageIdOfPath(path);
    // Pages the viewer cannot show: composed pages (.cm) need the server's generator, and a
    // page that a lower root shadows is not what its number leads to.
    if (!tree.files.has(`${path}.cept`) || resolvePageId(index, id) !== path) {
      continue;
    }
    let title = null;
    try {
      title = titleOf(path);
    } catch (e) {
      // The real server cannot send such a page either (broken .meta, composed .cm page).
      if (!(e instanceof UnsupportedPageError) && !(e instanceof SyntaxError)) {
        throw e;
      }
      continue;
    }
    const dir = dirname(path);
    const name = metaOf(join(DATA, dir, 'a.glob')).publisher_name || metaOf(join(DATA, `${path}.meta`)).publisher_name || '';
    let p = providers.get(folder);
    if (!p) {
      p = { name: '', pages: [] };
      providers.set(folder, p);
    }
    p.name ||= name;
    p.pages.push({ id, path, title });
  }
  const out = [];
  const pages = [];
  for (const folder of [...providers.keys()].sort()) {
    const p = /** @type {{name: string, pages: any[]}} */ (providers.get(folder));
    p.pages.sort((a, b) => (a.id < b.id ? -1 : 1));
    const start = p.pages.find((q) => q.id === `${folder}a`) ?? p.pages[0];
    // The server shows its own header for "!BTX"; a folder without a publisher name is named by its start page.
    const name = /** @type {Record<string, string>} */ (NAMES)[folder] ?? (p.name || start.title || folder);
    out.push({ folder, start: start.id, name, pages: p.pages.length });
    for (const q of p.pages) {
      pages.push({ id: q.id, folder, path: q.path, title: q.title });
    }
  }
  return { providers: out, pages };
}

/**
 * Chapter and section titles of an offering, in one language, as keyword sources: pages
 * "<base><digits>a" whose title has at most one colon level ("Chapter: Section"), without the
 * contents pages. The quiz is reduced to its categories (the questions are no keywords).
 *
 * @param {{id: string}} offering
 * @param {any} project
 * @returns {{id: string, label: string}[]}
 */
function entriesOf(offering, project) {
  /** @type {{id: string, label: string}[]} */
  const entries = [];
  const seen = new Set();
  for (const [id, page] of Object.entries(project.pages)) {
    /** @type {string} */
    const title = /** @type {any} */ (page).title;
    if (!id.endsWith('a') || id === project.start || /Inhaltsverzeichnis|Contents/.test(title)) {
      continue;
    }
    const digits = id.length - 1 - project.base.length;
    let label;
    if (offering.id === 'btx-quiz') {
      const category = title.split(': ')[0];
      if (!title.includes(': ') || seen.has(category)) {
        continue;
      }
      label = category;
    } else {
      const parts = title.replace(/ \d+\/\d+$/, '').split(': ');
      if (parts.length > 2 || digits > 4) {
        continue;
      }
      label = parts[parts.length - 1];
    }
    seen.add(label);
    entries.push({ id, label: label.replace(/\.\.\.$/, '').trim() });
  }
  return entries.sort((a, b) => (a.id < b.id ? -1 : 1));
}

/** @returns {object[]} */
function offeringsPart() {
  const out = [];
  for (const o of OFFERINGS) {
    /** @type {Record<string, any>} */
    const title = {};
    /** @type {Record<string, any>} */
    const entries = {};
    let base = '';
    for (const lang of /** @type {const} */ (['de', 'en'])) {
      const file = join(root, o.files[lang]);
      if (!existsSync(file)) {
        continue;
      }
      const project = JSON.parse(gunzipSync(readFileSync(file)).toString('utf8'));
      base = project.base;
      title[lang] = project.name;
      entries[lang] = entriesOf(o, project);
    }
    if (base) {
      out.push({ id: o.id, page: base, title, entries });
    }
  }
  return out;
}

/** @returns {string} the index as the committed file has it */
export function buildIndex() {
  if (!existsSync(DATA)) {
    throw new Error('The corpus is missing; run tools/fetch-corpus.sh'); // i18n-ok
  }
  const index = {
    corpus: { repository: 'bildschirmtext/bildschirmtext', commit: pinnedCommit() },
    ...corpusPart(),
    offerings: offeringsPart(),
    tapes: buildTapePart(),
  };
  // One line per provider, page and entry keeps the file small and a regenerated corpus readable in a diff.
  const lines = (/** @type {any[]} */ list) => `[\n${list.map((x) => `  ${JSON.stringify(x)}`).join(',\n')}\n ]`;
  return `{\n "corpus": ${JSON.stringify(index.corpus)},\n "providers": ${lines(index.providers)},\n "pages": ${lines(index.pages)},\n "offerings": ${JSON.stringify(index.offerings)},\n "tapes": {"repository": ${JSON.stringify(index.tapes.repository)}, "commit": ${JSON.stringify(index.tapes.commit)}, "pages": ${lines(index.tapes.pages)}}\n}\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = buildIndex();
  if (process.argv.includes('--check')) {
    if (!existsSync(OUT) || readFileSync(OUT, 'utf8') !== text) {
      console.error('data/corpus-index.json is stale; run node tools/corpus-index.mjs');
      process.exit(1);
    }
  } else {
    writeFileSync(OUT, text);
    console.log(`wrote ${relative(root, OUT)}`);
  }
}
