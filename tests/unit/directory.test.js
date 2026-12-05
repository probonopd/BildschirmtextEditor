/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// The corpus index, the three directories built from it, and the virtual pages that serve them.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { buildIndex } from '../../tools/corpus-index.mjs';
import { buildDirectory, DIRECTORY_START, OVERVIEW_LINKS, sortKey } from '../../core/directory.js';
import { encode } from '../../core/encoder.js';
import { decodeWithSnapshots } from '../../core/decode.js';
import { documentFromState } from '../../core/document.js';
import { findHotspots, rowText } from '../../ui/page-links.js';
import { indexFromTree, resolvePageId, interpretKeys, pageIdOfPath } from '../../ui/corpus-nav.js';
import { corpusStatus, useProbe } from '../../ui/online.js';
import { findVirtualPage, fetchVirtualPage, withOverviewLinks } from '../../ui/directory-source.js';

const root = new URL('../..', import.meta.url).pathname;
/** @type {import('../../core/directory.js').CorpusIndex} */
const index = JSON.parse(readFileSync(join(root, 'data/corpus-index.json'), 'utf8'));
/** @type {import('../../core/directory.js').Topics} */
const topics = JSON.parse(readFileSync(join(root, 'data/corpus-topics.json'), 'utf8'));
const corpusData = join(root, '.cache/corpus/bildschirmtext/data');
const hasCorpus = existsSync(corpusData);
const LANGS = /** @type {const} */ (['de', 'en']);

/** @returns {import('../../ui/corpus-nav.js').CorpusIndex} the corpus listing, from the clone */
function corpusTree() {
  /** @type {{path: string, type: string}[]} */
  const entries = [];
  /** @param {string} dir */
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      const dirType = statSync(full).isDirectory();
      entries.push({ path: `data/${relative(corpusData, full)}`, type: dirType ? 'tree' : 'blob' });
      if (dirType) {
        walk(full);
      }
    }
  };
  walk(corpusData);
  return indexFromTree(entries);
}

test('the index is deterministic and matches the pinned corpus', { skip: !hasCorpus }, () => {
  const fresh = JSON.parse(buildIndex());
  assert.deepEqual(JSON.parse(buildIndex()), fresh);
  const pin = /fetch bildschirmtext \S+ ([0-9a-f]{40})/.exec(readFileSync(join(root, 'tools/fetch-corpus.sh'), 'utf8'));
  assert.equal(index.corpus?.commit, pin?.[1], 'the index records the pinned commit');
  assert.deepEqual({ ...index, offerings: undefined }, { ...fresh, offerings: undefined }, 'run node tools/corpus-index.mjs');
  // The offering part follows the generated projects; a regenerated project changes its entries.
  assert.deepEqual(index.offerings.map((o) => [o.id, o.page, o.title]), fresh.offerings.map((/** @type {any} */ o) => [o.id, o.page, o.title]), 'run node tools/corpus-index.mjs');
});

test('our offerings are in the index', () => {
  assert.deepEqual(index.offerings.map((o) => o.page).sort(), ['1977', '1983', '1985']);
  for (const o of index.offerings) {
    assert.ok(o.entries.de.length > 0, o.id);
  }
});

test('no virtual page number collides with a corpus page', { skip: !hasCorpus }, () => {
  const tree = corpusTree();
  const pages = buildDirectory(index, topics, 'de');
  for (const id of pages.keys()) {
    assert.equal(resolvePageId(tree, id), null, `${id} is a corpus page`);
  }
  for (const o of index.offerings) {
    assert.ok(!index.pages.some((p) => p.id.startsWith(o.page)), `${o.page} prefixes a corpus page`);
  }
});

for (const lang of LANGS) {
  const pages = buildDirectory(index, topics, lang);
  const ids = new Set(pages.keys());
  const corpusIds = new Set(index.pages.map((p) => p.id));
  const ownIds = new Set(index.offerings.flatMap((o) => [`${o.page}a`, ...(o.entries[lang] ?? o.entries.de).map((e) => e.id)]));

  /** @param {string} id */
  const resolves = (id) => id === '0a' || ids.has(id) || corpusIds.has(id) || ownIds.has(id) || index.providers.some((p) => p.start === id);

  test(`${lang}: our offerings come first, highlighted, on the first provider page`, () => {
    const first = /** @type {NonNullable<ReturnType<typeof pages.get>>} */ (pages.get(DIRECTORY_START.providers));
    assert.deepEqual(first.targets.slice(0, 3), ['1983a', '1977a', '1985a']);
    assert.deepEqual(Object.keys(first.doc.meta.links).slice(0, 3), ['1', '2', '3']);
    const text = Array.from({ length: first.doc.rows }, (_, r) => rowText(first.doc, r)).join('\n');
    assert.match(text, lang === 'de' ? /Neu im Btx/ : /New on Btx/);
    assert.match(text, /\*1983#/);
  });

  test(`${lang}: every corpus provider is listed, alphabetically after ours`, () => {
    const listed = [];
    for (const [id, page] of pages) {
      if (/^01[a-z]$/.test(id)) {
        listed.push(...page.targets);
      }
    }
    const providers = listed.slice(3);
    assert.deepEqual(new Set(providers), new Set(index.providers.map((p) => p.start)));
    const names = providers.map((id) => /** @type {string} */ (index.providers.find((p) => p.start === id)?.name));
    assert.deepEqual(names.map(sortKey), [...names.map(sortKey)].sort());
  });

  test(`${lang}: the keyword index covers every letter that has entries`, () => {
    const letters = new Set(index.pages.filter((p) => p.id.endsWith('a') && p.title).map((p) => sortKey(/** @type {string} */ (p.title))[0]));
    const menu = /** @type {NonNullable<ReturnType<typeof pages.get>>} */ (pages.get(DIRECTORY_START.keywords));
    for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
      const n = letter.charCodeAt(0) - 96;
      const start = `02${String(n).padStart(2, '0')}a`;
      assert.equal(menu.targets.includes(start), ids.has(start), letter);
      if (['a', 'b', 'd'].includes(letter)) {
        assert.ok(letters.has(letter) && ids.has(start), `${letter} has pages`);
      }
    }
    // Our chapter titles are keywords too.
    const own = index.offerings[0].entries[lang]?.[0] ?? index.offerings[0].entries.de[0];
    const letter = sortKey(own.label)[0];
    const all = [...pages].filter(([id]) => id.startsWith(`02${String(letter.charCodeAt(0) - 96).padStart(2, '0')}`));
    assert.ok(all.some(([, p]) => p.targets.includes(own.id)), `${own.label} is listed`);
  });

  test(`${lang}: the subjects hold our offerings and every provider`, () => {
    const listed = new Set();
    for (const [id, page] of pages) {
      if (/^03[1-9][a-z]$/.test(id)) {
        page.targets.forEach((t) => listed.add(t));
      }
    }
    for (const o of index.offerings) {
      assert.ok(listed.has(`${o.page}a`), o.id);
    }
    for (const p of index.providers) {
      assert.ok(listed.has(p.start), p.name);
    }
    assert.ok(ids.has('031a'), 'a first subject page');
  });

  test(`${lang}: every link and every shown number leads to a corpus page, an offering or a directory page`, () => {
    for (const [id, page] of pages) {
      for (const target of Object.values(page.doc.meta.links)) {
        assert.ok(resolves(target), `${id}: link to ${target}`);
      }
      for (const target of page.targets) {
        assert.ok(resolves(target), `${id}: shows ${target}`);
      }
      // What the screen shows as *number# is what typing it leads to.
      const doc = page.doc;
      for (const spot of findHotspots(doc, doc.meta.links)) {
        const action = interpretKeys(spot.keys, doc.meta.links, id);
        if (action.type === 'back') {
          continue;
        }
        assert.equal(action.type, 'goto', `${id}: ${spot.keys.join('')}`);
        assert.ok(resolves(/** @type {{target: string}} */ (action).target), `${id}: ${spot.keys.join('')}`);
      }
    }
  });

  test(`${lang}: pages encode and decode to what was drawn`, () => {
    for (const [id, page] of pages) {
      const { bytes } = encode(page.doc);
      const doc = documentFromState(decodeWithSnapshots(bytes).state);
      for (let r = 0; r < doc.rows; r++) {
        assert.equal(rowText(doc, r), rowText(page.doc, r), `${id} row ${r}`);
      }
    }
  });

  test(`${lang}: the keys 1 to 3 of *0# lead to the directories`, () => {
    assert.deepEqual(OVERVIEW_LINKS, { 1: '01a', 2: '02a', 3: '03a' });
    for (const id of Object.values(OVERVIEW_LINKS)) {
      assert.ok(ids.has(id));
    }
  });
}

test('the overview page gets its three links, other pages stay as they are', () => {
  const meta = withOverviewLinks('0/a', { links: { 6: '10401131' } });
  assert.deepEqual(meta.links, { 1: '01a', 2: '02a', 3: '03a', 6: '10401131' });
  const other = { links: { 1: 'x' } };
  assert.equal(withOverviewLinks('1049/0531a', other), other);
});

test('virtual paths stand for the page ids typed on a terminal', () => {
  assert.equal(pageIdOfPath('virt/dir/0201a'), '0201a');
  assert.equal(pageIdOfPath('virt/offer/19831a'), '19831a');
  assert.equal(pageIdOfPath('hist/10/57575/a'), '57575a');
});

test('directory and offering pages are served as pages, other numbers are left to the corpus', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = /** @type {typeof fetch} */ (async (url) => {
    const s = String(url);
    return new Response(readFileSync(s.startsWith('file:') ? new URL(s) : join(root, s)));
  });
  useProbe(async () => true);
  await corpusStatus.refresh();
  try {
    assert.equal(await findVirtualPage('01'), 'virt/dir/01a');
    assert.equal(await findVirtualPage('0201'), 'virt/dir/0201a');
    assert.equal(await findVirtualPage('19831'), 'virt/offer/19831a');
    assert.equal(await findVirtualPage('1977'), 'virt/offer/1977a');
    assert.equal(await findVirtualPage('1049053'), null);
    assert.equal(await findVirtualPage('0'), null);
    const dir = await fetchVirtualPage('virt/dir/01a');
    assert.ok(dir && dir.bytes.length > 100);
    assert.equal(dir.meta.links?.['#'], '01b');
    const offer = await fetchVirtualPage('virt/offer/1983a');
    assert.ok(offer && Object.keys(offer.meta.links ?? {}).length > 3);
    assert.equal(await fetchVirtualPage('1049/0531a'), null);
    await assert.rejects(() => fetchVirtualPage('virt/dir/09z'));
  } finally {
    globalThis.fetch = original;
  }
});
