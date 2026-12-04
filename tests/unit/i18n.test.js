/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import en, * as enAreas from '../../ui/i18n/en.js';
import de, * as deAreas from '../../ui/i18n/de.js';
import { detectLanguage, setLang, t, pick } from '../../ui/i18n.js';
import { lintI18n } from '../../tools/i18n-lint.mjs';

/** @param {string} s */
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

test('en and de have exactly the same keys', () => {
  const only = (/** @type {object} */ a, /** @type {object} */ b) => Object.keys(a).filter((k) => !(k in b));
  assert.deepEqual(only(en, de), [], 'keys missing in de');
  assert.deepEqual(only(de, en), [], 'keys missing in en');
});

test('placeholders match, no empty strings, no dashes', () => {
  for (const [key, text] of Object.entries(en)) {
    assert.equal(placeholders(text), placeholders(/** @type {any} */ (de)[key]), `placeholders of ${key}`);
  }
  for (const [name, dict] of [['en', en], ['de', de]]) {
    for (const [key, text] of Object.entries(dict)) {
      assert.equal(typeof text, 'string', `${name} ${key}`);
      assert.ok(text.trim().length > 0, `${name} ${key} is empty`);
      assert.ok(!/[\u2013\u2014]/.test(text), `${name} ${key} has an em or en dash`);
    }
  }
});

// A lone ".other" can be an ordinary key (a category called other); only ".one" starts a plural.
test('plural variants come in pairs', () => {
  for (const key of Object.keys(en)) {
    if (key.endsWith('.one')) {
      assert.ok(`${key.slice(0, -4)}.other` in en, `${key} lacks .other`);
    }
  }
});

test('no key is defined in two areas', () => {
  const seen = new Map();
  for (const [lang, areas] of [['en', enAreas], ['de', deAreas]]) {
    for (const [area, dict] of Object.entries(areas)) {
      if (area === 'default') {
        continue;
      }
      for (const key of Object.keys(dict)) {
        assert.ok(!seen.has(`${lang}:${key}`), `${key} in ${area} and ${seen.get(`${lang}:${key}`)}`);
        seen.set(`${lang}:${key}`, area);
      }
    }
  }
});

test('language detection: saved choice, then first browser language, then English', () => {
  assert.equal(detectLanguage('en', ['de-DE']), 'en');
  assert.equal(detectLanguage(null, ['fr-FR', 'de-AT', 'en']), 'de');
  assert.equal(detectLanguage(null, ['en-US', 'de']), 'en');
  assert.equal(detectLanguage(null, ['fr']), 'en');
  assert.equal(detectLanguage('xx', []), 'en');
});

test('t() interpolates and picks plurals', () => {
  const dict = { en, de };
  const probe = { 'probe.n.one': '{count} page', 'probe.n.other': '{count} pages', 'probe.hi': 'Hi {name}' };
  Object.assign(/** @type {any} */ (dict.en), probe);
  Object.assign(/** @type {any} */ (dict.de), { 'probe.n.one': '{count} Seite', 'probe.n.other': '{count} Seiten', 'probe.hi': 'Hallo {name}' });
  try {
    setLang('en');
    assert.equal(t('probe.n', { count: 1 }), '1 page');
    assert.equal(t('probe.n', { count: 3 }), '3 pages');
    assert.equal(t('probe.hi', { name: 'x' }), 'Hi x');
    setLang('de');
    assert.equal(t('probe.n', { count: 3 }), '3 Seiten');
    assert.equal(pick({ en: 'a', de: 'b' }), 'b');
  } finally {
    for (const k of Object.keys(probe)) {
      delete (/** @type {any} */ (en))[k];
      delete (/** @type {any} */ (de))[k];
    }
    setLang('en');
  }
});

test('ui/ has no user-visible English literal that bypasses t()', () => {
  const findings = lintI18n();
  assert.deepEqual(findings.map((f) => `${f.file}:${f.line}: ${f.text}`), []);
});
