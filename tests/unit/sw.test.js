/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// The service worker's decisions, run from the real sw.js in a stub of the worker scope.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../../sw.js', import.meta.url), 'utf8');
/** @type {any} */
const scope = { URL, Request, Response, Headers, caches: {} };
scope.self = scope;
runInNewContext(`${source}\n;globalThis.__shell = SHELL; globalThis.__version = VERSION;`, scope);
const sw = scope.btxSw;
const SCOPE = 'https://example.org/BildschirmtextEditor/';

/** @param {string} url @param {Partial<{method: string, cache: string}>} [more] */
const req = (url, more = {}) => ({ url, method: 'GET', cache: 'default', ...more });

test('the cache name carries the version and older caches of ours are dropped', () => {
  assert.equal(sw.cacheName('abc'), 'btx-editor-abc');
  assert.deepEqual(sw.outdatedCaches(['btx-editor-old', 'btx-editor-new', 'other-app-1'], 'new'), ['btx-editor-old']);
});

test('app files are kept, the large reading material is not', () => {
  assert.equal(sw.routeFor(req(SCOPE), SCOPE), 'shell');
  assert.equal(sw.routeFor(req(`${SCOPE}index.html`), SCOPE), 'shell');
  assert.equal(sw.routeFor(req(`${SCOPE}ui/main.js?v=2`), SCOPE), 'shell');
  assert.equal(sw.routeFor(req(`${SCOPE}data/codes.json`), SCOPE), 'shell');
  assert.equal(sw.routeFor(req(`${SCOPE}samples/btx-quiz/btx-quiz.project.json.gz`), SCOPE), 'shell');
  assert.equal(sw.routeFor(req(`${SCOPE}docs/history/big.png`), SCOPE), 'bypass');
  assert.equal(sw.routeFor(req('https://example.org/other/ui/main.js'), SCOPE), 'bypass');
});

test('corpus pages are their own route, and probes and writes go straight to the network', () => {
  assert.equal(sw.routeFor(req('https://raw.githubusercontent.com/bildschirmtext/bildschirmtext/master/data/0/a.meta'), SCOPE), 'corpus');
  // ui/online.js asks with cache "no-store": a stored copy would fake a connection.
  assert.equal(sw.routeFor(req('https://raw.githubusercontent.com/x/y/0/a.meta', { cache: 'no-store' }), SCOPE), 'bypass');
  assert.equal(sw.routeFor(req(`${SCOPE}ui/main.js`, { cache: 'no-store' }), SCOPE), 'bypass');
  assert.equal(sw.routeFor(req(`${SCOPE}index.html`, { method: 'POST' }), SCOPE), 'bypass');
  assert.equal(sw.routeFor(req('https://tracker.example/x.js'), SCOPE), 'bypass');
});

test('a kept corpus page is shown for a week and not longer', () => {
  const now = 10 * sw.CORPUS_MAX_AGE_MS;
  assert.equal(sw.corpusCopyUsable(now - 1000, now), true);
  assert.equal(sw.corpusCopyUsable(now - sw.CORPUS_MAX_AGE_MS, now), true);
  assert.equal(sw.corpusCopyUsable(now - sw.CORPUS_MAX_AGE_MS - 1, now), false);
  assert.equal(sw.corpusCopyUsable(Number.NaN, now), false);
  assert.equal(sw.corpusCopyUsable(now + 5000, now), false);
});

test('the stamped file list names only files that exist, or the install would fail', () => {
  const files = /** @type {string[]} */ (scope.__shell).filter((f) => f !== './');
  assert.ok(files.includes('index.html') && files.includes('ui/main.js') && files.includes('manifest.webmanifest'));
  for (const f of files) {
    assert.ok(existsSync(new URL(`../../${f}`, import.meta.url)), `${f} is in sw.js but missing`);
    assert.ok(sw.isShellPath(f), `${f} would not be served from the cache`);
  }
  assert.match(scope.__version, /^[0-9a-f]{12}$/, 'run npm run stamp');
});
