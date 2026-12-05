/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// The Btx quiz: the Markdown is read strictly, every question has one right answer page, the
// pages link into one playable path, and the facts carry the sources of the history chapters.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sites } from '../../tools/docs-to-btx/sites.mjs';
import { buildSite } from '../../tools/docs-to-btx/build.mjs';
import { parseQuiz } from '../../tools/docs-to-btx/quiz-site.mjs';
import { createBrowser, pressKey } from '../../ui/browse-model.js';
import { findHotspots } from '../../ui/page-links.js';
import { OFFERINGS } from '../../ui/offerings.js';
import { welcomeDocument } from '../../ui/welcome.js';
import { setLang } from '../../ui/i18n.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const LANGS = /** @type {const} */ (['de', 'en']);
const FILES = { de: 'docs/quiz/fragen.md', en: 'docs/quiz/questions.md' };
const SITES = { de: 'btx-quiz', en: 'btx-quiz-en' };

/** @param {'de' | 'en'} lang */
const groupsOf = (lang) => parseQuiz(readFileSync(join(ROOT, FILES[lang]), 'utf8'), FILES[lang]);
/** @param {'de' | 'en'} lang */
function projectOf(lang) {
  const config = sites(ROOT).find((s) => s.config.name === SITES[lang])?.config;
  assert.ok(config, `${SITES[lang]} is configured`);
  return buildSite(config, ROOT).project;
}

test('both quizzes have the same shape: three groups, 24 questions, the same right answers', () => {
  const de = groupsOf('de');
  const en = groupsOf('en');
  assert.equal(de.length, 3);
  assert.equal(de.flatMap((g) => g.questions).length, 24);
  const shape = (/** @type {ReturnType<typeof groupsOf>} */ groups) => groups.map((g) => g.questions.map((q) => `${q.answers.length}:${q.answers.findIndex((a) => a.right)}:${q.sources.length}`));
  assert.deepEqual(shape(en), shape(de));
});

test('the right answers are not always the same key', () => {
  for (const lang of LANGS) {
    const keys = new Set(groupsOf(lang).flatMap((g) => g.questions.map((q) => q.answers.findIndex((a) => a.right))));
    assert.ok(keys.size >= 3, `${lang}: the right answer sits at ${keys.size} different keys`);
  }
});

test('the quiz Markdown is read strictly', () => {
  const ok = '# Gruppe: G\n\n## Frage: T\n\nText?\n\n- [ ] a\n- [x] b\n- [ ] c\n\nErklärung.[^q]\n\n[^q]: Quelle\n';
  assert.equal(parseQuiz(ok, 'ok.md')[0].questions[0].sources[0], 'Quelle');
  assert.throws(() => parseQuiz(ok.replace('[x]', '[ ]'), 'x.md'), /exactly one answer/);
  assert.throws(() => parseQuiz(ok.replace('- [ ] a', '- [x] a'), 'x.md'), /exactly one answer/);
  assert.throws(() => parseQuiz(ok.replace('- [ ] c\n', ''), 'x.md'), /three or four/);
  assert.throws(() => parseQuiz(ok.replace('[^q]: Quelle', ''), 'x.md'), /not defined/);
  assert.throws(() => parseQuiz(`${ok}\n[^z]: unbenutzt\n`, 'x.md'), /never used/);
  assert.throws(() => parseQuiz(ok.replace('Text?\n\n', ''), 'x.md'), /expected question text/);
});

for (const lang of LANGS) {
  test(`${SITES[lang]}: every question has exactly one "right" page, the others are "wrong"`, () => {
    const project = projectOf(lang);
    const groups = groupsOf(lang);
    groups.forEach((group, gi) => {
      group.questions.forEach((q, qi) => {
        const id = `1985${gi + 1}${String(qi + 1).padStart(2, '0')}`;
        const question = project.pages[`${id}a`];
        assert.ok(question, `${id}a exists`);
        assert.deepEqual(Object.keys(question.doc.meta.links).sort(), ['0', ...q.answers.map((_, k) => String(k + 1))].sort());
        // The headline in double height is green for right and red for wrong.
        const colors = q.answers.map((_, k) => {
          const doc = project.pages[question.doc.meta.links[String(k + 1)]].doc;
          assert.equal(doc.cells[7][2].attr.size, 'dh');
          return doc.cells[7][2].attr.fg;
        });
        assert.equal(colors.filter((c) => c === 2).length, 1, `${id}: one green page`);
        assert.equal(colors.indexOf(2), q.answers.findIndex((a) => a.right), `${id}: the green page is the right answer`);
        assert.ok(colors.every((c) => c === 2 || c === 1));
      });
    });
  });

  test(`${SITES[lang]}: the answers can be clicked by their digits, and nothing else on a page is a second button`, () => {
    const project = projectOf(lang);
    for (const [id, page] of Object.entries(project.pages)) {
      const digits = Object.keys(page.doc.meta.links).filter((k) => /^\d$/.test(k)).sort();
      const spots = findHotspots(page.doc, page.doc.meta.links).filter((s) => s.keys.length === 1 && /^\d$/.test(s.keys[0])).map((s) => s.keys[0]).sort();
      assert.deepEqual(spots, digits, id);
    }
  });

  test(`${SITES[lang]}: the Leitseite leads through every question by # and the last group ends with 0 to the Leitseite`, () => {
    const project = projectOf(lang);
    const b = createBrowser(project);
    // Group menu: key 1 opens the first question; then answer the first key each time and go on with #.
    /** @type {string[]} */
    const seen = [];
    pressKey(b, '1');
    for (let step = 0; step < 200 && b.id !== project.start; step++) {
      const id = b.id;
      if (/^1985\d99a$/.test(id)) {
        // The end of a group; # goes to the next group. After the last group there is no
        // next page, as on Btx: 0 leads to the Leitseite.
        pressKey(b, project.pages[id].doc.meta.links['#'] ? '#' : '0');
      } else if (/^1985\d\d\da$/.test(id)) {
        seen.push(id);
        pressKey(b, '1');
      } else {
        pressKey(b, '#');
      }
    }
    assert.equal(b.id, project.start, 'the last group leads back to the Leitseite');
    assert.equal(seen.length, 24, 'all questions were visited in one path');
    assert.equal(new Set(seen).size, 24);
  });

  test(`${SITES[lang]}: a result page goes back to its question with *# and on with #`, () => {
    const project = projectOf(lang);
    const b = createBrowser(project);
    pressKey(b, '1');
    const question = b.id;
    pressKey(b, '2');
    assert.notEqual(b.id, question);
    const result = b.id;
    pressKey(b, '*');
    pressKey(b, '#');
    assert.equal(b.id, question, '*# is the question again');
    pressKey(b, '2');
    assert.equal(b.id, result);
    pressKey(b, '0');
    assert.equal(b.id, project.start, '0 is the Leitseite');
  });

  test(`${SITES[lang]}: no source-meta phrases, no modern tools, no dashes in the quiz text`, () => {
    const text = readFileSync(join(ROOT, FILES[lang]), 'utf8');
    assert.ok(!/[\u2013\u2014]/.test(text), 'no en or em dashes');
    // Only the explanations and answers end up on pages; the header describes the format.
    const body = text.slice(text.indexOf(lang === 'de' ? '# Gruppe:' : '# Group:'));
    assert.ok(!/\b(laut|according to|so der Autor|nach Angaben|states that|writes that)\b/i.test(body), 'no phrases that talk about the source');
    assert.ok(!/\b(npm|npx|node|github|python|http|docs-to-btx|editor)\b/i.test(body), 'no modern tools');
    assert.ok(!/\b(score|Punktestand)\b/i.test(body), 'no score');
  });

  test(`${SITES[lang]}: every footnote is a short form of a source of the history chapters`, () => {
    const dir = lang === 'de' ? 'docs/history' : 'docs/history/en';
    const known = readdirSync(join(ROOT, dir)).filter((f) => f.endsWith('.md'))
      .flatMap((f) => readFileSync(join(ROOT, dir, f), 'utf8').split('\n'))
      .filter((l) => /^\[\^\d+\]: /.test(l))
      .map((l) => l.replace(/^\[\^\d+\]: /, '').replace(/["„“”]/g, ''));
    for (const group of groupsOf(lang)) {
      for (const q of group.questions) {
        for (const source of q.sources) {
          // Short form: leave out the year in parentheses and the page.
          const key = source.replace(/["„“”]/g, '').replace(/,\s*(S|p)\.\s.*$/, '').replace(/\s*\(\d{4}\)$/, '');
          assert.ok(known.some((full) => full.includes(key)), `"${source}" (${q.topic}) is not a source of ${dir}`);
        }
      }
    }
    // Facts of the history group always name their source; the technical group may not need one.
    for (const q of groupsOf(lang)[1].questions) {
      assert.ok(q.sources.length > 0, `${q.topic} has a source`);
    }
  });
}

test('the German and the English quiz have the same page numbers', () => {
  assert.deepEqual(Object.keys(projectOf('en').pages).sort(), Object.keys(projectOf('de').pages).sort());
});

test('the quiz is an offering at *1985# in both languages and on the welcome page as key 6', () => {
  const offering = OFFERINGS.find((o) => o.id === 'btx-quiz');
  assert.ok(offering);
  assert.equal(offering.page, '*1985#');
  assert.deepEqual(offering.files, { de: 'samples/btx-quiz/btx-quiz.project.json.gz', en: 'samples/btx-quiz-en/btx-quiz-en.project.json.gz' });
  // The welcome page and the key handler in ui/main.js address the offerings by position.
  assert.equal(OFFERINGS[2].id, 'btx-quiz');
  for (const lang of LANGS) {
    setLang(lang);
    const doc = welcomeDocument();
    assert.equal(doc.meta.links['6'], '6a');
    const text = doc.cells.map((row) => row.map((c) => (c.glyph.set === 'primary' ? String.fromCharCode(c.glyph.code) : ' ')).join('')).join('\n');
    assert.match(text, /Quiz/);
  }
  setLang('de');
});
