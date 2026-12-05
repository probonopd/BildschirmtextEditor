/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// External pages are only offered while the corpus can be reached; our own offerings stay.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { probeReachable, createCorpusStatus } from '../../ui/online.js';
import { buildDirectory } from '../../core/directory.js';
import { welcomeDocument } from '../../ui/welcome.js';
import { rowText } from '../../ui/page-links.js';

/** @type {import('../../core/directory.js').CorpusIndex} */
const index = JSON.parse(readFileSync(new URL('../../data/corpus-index.json', import.meta.url), 'utf8'));
/** @type {import('../../core/directory.js').Topics} */
const topics = JSON.parse(readFileSync(new URL('../../data/corpus-topics.json', import.meta.url), 'utf8'));

test('a probe is reachable only when the file comes back', async () => {
  assert.equal(await probeReachable(async () => new Response('{}'), 'x', 100), true);
  assert.equal(await probeReachable(async () => new Response('', { status: 404 }), 'x', 100), false);
  assert.equal(await probeReachable(async () => { throw new TypeError('offline'); }, 'x', 100), false);
});

test('a probe that does not answer in time counts as unreachable', async () => {
  const hang = /** @type {typeof fetch} */ ((_url, init) => new Promise((_, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
  }));
  assert.equal(await probeReachable(hang, 'x', 20), false);
});

test('the status starts unreachable, follows the probe and tells listeners', async () => {
  let answer = true;
  const status = createCorpusStatus(async () => answer);
  /** @type {boolean[]} */
  const seen = [];
  status.subscribe((v) => seen.push(v));
  assert.equal(status.online, false);
  assert.equal(await status.refresh(), true);
  assert.equal(status.online, true);
  answer = false;
  await status.refresh();
  assert.equal(status.online, false);
  await status.refresh();
  assert.deepEqual(seen, [true, false], 'only changes are reported');
  answer = true;
  await status.refresh();
  status.markOffline();
  assert.equal(status.online, false);
});

for (const lang of /** @type {const} */ (['de', 'en'])) {
  test(`${lang}: without the corpus the directories list only our offerings`, () => {
    const pages = buildDirectory(index, topics, lang, { corpus: false });
    const own = new Set(index.offerings.flatMap((o) => [`${o.page}a`, ...(o.entries[lang] ?? o.entries.de).map((e) => e.id)]));
    assert.ok(pages.size > 3);
    for (const [id, page] of pages) {
      for (const target of page.targets) {
        assert.ok(own.has(target) || pages.has(target), `${id}: ${target} is external`);
      }
    }
    assert.deepEqual(pages.get('01a')?.targets, ['1983a', '1977a', '1985a']);
    // The subject menu lists only subjects that hold one of ours.
    assert.ok(!pages.has('033a'));
    assert.ok(buildDirectory(index, topics, lang).has('033a'));
    // The archive of reconstructed pages is external too: no menu, no mention on the start pages.
    assert.ok(![...pages.keys()].some((id) => id.startsWith('04')));
    assert.ok(!pages.get('01a')?.targets.includes('04a'));
    assert.ok(buildDirectory(index, topics, lang).has('04a'));
  });
}

test('the welcome page leaves out the samples while the corpus is unreachable', () => {
  const text = (/** @type {boolean} */ samples) => {
    const doc = welcomeDocument({ samples });
    return Array.from({ length: doc.rows }, (_, r) => rowText(doc, r)).join('\n');
  };
  assert.match(text(true), /Beispiel|Sample/);
  assert.doesNotMatch(text(false), /Beispiel|Sample/);
  assert.match(text(false), /\*0#/);
});
