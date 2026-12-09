/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The Btx quiz: pages generated from docs/quiz/fragen.md (German) and questions.md
 * (English). The Markdown format is described at the top of those files.
 *
 * Only the link mechanics a real Btx page had are used: a question page links its answer
 * keys to one result page each ("Richtig!" or "Leider falsch"), a result page links # to the
 * next question and 0 to the Leitseite, and the user steps back with *#. A static page cannot
 * count, so there is no score.
 *
 * Page numbers (base 1985, g = group 1-9, nn = question in the group, k = answer key):
 *
 *   1985a            Leitseite: the groups
 *   19850a, b        Inhaltsverzeichnis
 *   1985 g nn a      question nn of group g
 *   1985 g nn k a    result page of answer k
 *   1985 g 99 a      end of group g
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createProject, validateProject, choiceKeys } from '../../core/project.js';
import { exportBtl } from '../../core/io/btl.js';
import { textToGlyphs, unmappedChars } from '../../core/text.js';
import { findHotspots } from '../../ui/page-links.js';
import { TEXTS, COLORS, WIDTH, BODY_FIRST, BODY_LAST, shorten } from './style.mjs';
import { toWords, wrapWords, substitute } from './wrap.mjs';
import { frame, indexPageOf, chainLinks } from './build.mjs';
import { LAYOUT } from '../../core/templates.js';

/** @typedef {import('../../core/types').PageDocument} PageDocument */
/** @typedef {import('./build.mjs').SiteConfig} SiteConfig */

const LEFT = LAYOUT.left;
const RIGHT = LAYOUT.right;
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const RED = 1;
const GREEN = 2;
const YELLOW = 3;
const CYAN = 6;
const WHITE = 7;
/** Longest group title and question topic, so that menu and index lines keep their dots. */
const TITLE_MAX = 24;
/** Where the text of an answer starts: key, blank, then the text. */
const ANSWER_COL = LEFT + 2;

/**
 * @typedef {object} Question
 * @property {string} topic
 * @property {string} text
 * @property {{text: string, right: boolean}[]} answers
 * @property {string} explanation
 * @property {string[]} sources short-form footnotes
 *
 * @typedef {{title: string, questions: Question[]}} Group
 */

/**
 * Reads the quiz Markdown. Anything that is not as the format wants fails with the line it
 * is in: a quiz with a question that has no right answer must not build.
 *
 * @param {string} markdown
 * @param {string} file for messages
 * @returns {Group[]}
 */
export function parseQuiz(markdown, file) {
  const fail = (/** @type {string} */ message) => {
    throw new Error(`${file}: ${message}`);
  };
  /** @type {Map<string, string>} */
  const notes = new Map();
  /** @type {string[]} */
  const body = [];
  for (const line of markdown.replace(/\r\n?/g, '\n').split('\n')) {
    const m = /^\[\^([^\]]+)\]:\s*(.+)$/.exec(line);
    if (m) {
      if (notes.has(m[1])) {
        fail(`footnote [^${m[1]}] is defined twice`);
      }
      notes.set(m[1], m[2].trim());
    } else {
      body.push(line);
    }
  }

  /** @type {{title: string, questions: {topic: string, lines: string[]}[]}[]} */
  const raw = [];
  for (const line of body) {
    let m;
    if ((m = /^#\s+(?:Gruppe|Group):\s*(.+?)\s*$/.exec(line))) {
      raw.push({ title: m[1], questions: [] });
    } else if ((m = /^##\s+(?:Frage|Question)(?::\s*(.*?))?\s*$/.exec(line))) {
      if (raw.length === 0) {
        fail('a question comes before the first group');
      }
      raw[raw.length - 1].questions.push({ topic: m[1] ?? '', lines: [] });
    } else if (raw.length > 0 && raw[raw.length - 1].questions.length > 0) {
      const qs = raw[raw.length - 1].questions;
      qs[qs.length - 1].lines.push(line);
    }
    // Text before the first group describes the format and is not part of the quiz.
  }
  if (raw.length === 0) {
    fail('no group');
  }

  /** @type {Set<string>} */
  const used = new Set();
  const groups = raw.map((g, gi) => {
    if (g.title.length > TITLE_MAX) {
      fail(`group "${g.title}" is longer than ${TITLE_MAX} characters`);
    }
    if (g.questions.length === 0 || g.questions.length > 97) {
      fail(`group "${g.title}" needs between 1 and 97 questions`);
    }
    return {
      title: g.title,
      questions: g.questions.map((q, qi) => {
        const where = `group ${gi + 1}, question ${qi + 1}`;
        if (q.topic === '' || q.topic.length > TITLE_MAX) {
          fail(`${where}: the topic needs 1 to ${TITLE_MAX} characters`);
        }
        /** @type {{list: boolean, lines: string[]}[]} */
        const chunks = [];
        let blank = true;
        for (const line of q.lines) {
          if (line.trim() === '') {
            blank = true;
          } else if (blank) {
            chunks.push({ list: line.startsWith('- ['), lines: [line.trim()] });
            blank = false;
          } else {
            chunks[chunks.length - 1].lines.push(line.trim());
          }
        }
        if (chunks.length !== 3 || chunks[0].list || !chunks[1].list || chunks[2].list) {
          fail(`${where} ("${q.topic}"): expected question text, answer list, explanation`);
        }
        const answers = chunks[1].lines.map((line) => {
          const m = /^- \[( |x)\]\s+(.+)$/.exec(line);
          if (!m) {
            fail(`${where}: "${line}" is not an answer "- [ ] text" or "- [x] text"`);
          }
          return { text: /** @type {RegExpExecArray} */ (m)[2], right: /** @type {RegExpExecArray} */ (m)[1] === 'x' };
        });
        if (answers.length < 3 || answers.length > 4) {
          fail(`${where}: ${answers.length} answers, expected three or four`);
        }
        if (answers.filter((a) => a.right).length !== 1) {
          fail(`${where}: exactly one answer must be marked [x]`);
        }
        /** @type {string[]} */
        const sources = [];
        const explanation = chunks[2].lines.join(' ').replace(/\[\^([^\]]+)\]/g, (_, label) => {
          const note = notes.get(label);
          if (note === undefined) {
            fail(`${where}: footnote [^${label}] is not defined`);
          }
          used.add(label);
          sources.push(/** @type {string} */ (note));
          return '';
        }).trim();
        return { topic: q.topic, text: chunks[0].lines.join(' '), answers, explanation, sources };
      }),
    };
  });
  for (const label of notes.keys()) {
    if (!used.has(label)) {
      fail(`footnote [^${label}] is never used`);
    }
  }
  return groups;
}

/** What the quiz pages say themselves; the page texts of the site frame are in style.mjs. */
const QUIZ_TEXTS = {
  de: {
    title: 'Btx-Quiz',
    subtitle: 'Testen Sie Ihr Wissen',
    intro: 'Wie gut kennen Sie Bildschirmtext? Wählen Sie eine Gruppe und antworten Sie mit den Zifferntasten.',
    right: 'Richtig!',
    wrong: 'Leider falsch',
    rightIs: (/** @type {number} */ k) => `Richtig ist Antwort ${k}.`,
    source: 'Quelle:',
    done: 'Geschafft!',
    doneText: (/** @type {string} */ group) => `Alle Fragen der Gruppe "${group}" sind beantwortet.`,
    again: 'Gruppe noch einmal',
    nextGroup: 'Nächste Gruppe',
    home: 'Leitseite',
    homeHint: 'Leitseite: 0',
    questionHint: 'Zurück: *#',
    // "weiter mit #" does not fit beside both hints on the answer pages.
    resultNext: 'weiter: #',
    next: 'weiter mit #',
    contents: TEXTS.de.contents,
    pageTitle: (/** @type {string} */ group, /** @type {number} */ n) => `${group}: Frage ${n}`,
    hyphenate: true,
  },
  en: {
    title: 'Btx Quiz',
    subtitle: 'Test your knowledge',
    intro: 'How well do you know Bildschirmtext? Pick a group and answer with the number keys.',
    right: 'Correct!',
    wrong: 'Sorry, wrong',
    rightIs: (/** @type {number} */ k) => `The right answer is ${k}.`,
    source: 'Source:',
    done: 'Done!',
    doneText: (/** @type {string} */ group) => `You have answered all questions of the group "${group}".`,
    again: 'Group once more',
    nextGroup: 'Next group',
    home: 'Home page',
    homeHint: 'Home: 0',
    questionHint: 'Back: *#',
    resultNext: 'Continue: #',
    next: 'Continue with #',
    contents: TEXTS.en.contents,
    pageTitle: (/** @type {string} */ group, /** @type {number} */ n) => `${group}: Question ${n}`,
    hyphenate: false,
  },
};

/**
 * @param {string} text
 * @param {number} width
 * @param {boolean} hyphenate
 * @returns {import('./wrap.mjs').Cell[][]}
 */
function wrapped(text, width, hyphenate) {
  return wrapWords(toWords([{ text, style: 'plain' }], () => WHITE), width, { hyphenate });
}

/**
 * Puts wrapped lines on a sheet, one color.
 *
 * @param {import('../../core/templates.js').Sheet} sheet
 * @param {number} row first row
 * @param {number} col
 * @param {import('./wrap.mjs').Cell[][]} lines
 * @param {number} fg
 */
function putLines(sheet, row, col, lines, fg) {
  lines.forEach((cells, i) => {
    sheet.put(row + i, col, cells.map((c) => c.g), { fg });
  });
}

/**
 * Menu line with dot leaders and the key at the right, as the menus of the other sites.
 *
 * @param {import('../../core/templates.js').Sheet} sheet
 * @param {number} row
 * @param {string} key
 * @param {string} label
 */
function menuLine(sheet, row, key, label) {
  const k = textToGlyphs(key);
  const l = textToGlyphs(substitute(label));
  if (l.length + k.length + 2 > WIDTH) {
    throw new RangeError(`The menu line "${label}" is too long.`);
  }
  sheet.put(row, LEFT, l, { fg: COLORS.text });
  sheet.put(row, LEFT + l.length, Array.from({ length: WIDTH - l.length - k.length }, () => ({ set: /** @type {const} */ ('primary'), code: 0x2e })), { fg: COLORS.text });
  sheet.put(row, RIGHT - k.length + 1, k, { fg: COLORS.heading });
}

/**
 * Checks what a click can do on a finished page: every link key that is a digit must be
 * found on the page exactly once, so that a stray digit in a text can never be a second,
 * wrong button.
 *
 * @param {PageDocument} doc
 * @param {string} id
 */
function assertClickable(doc, id) {
  const links = doc.meta.links;
  const spots = findHotspots(doc, links).filter((s) => s.keys.length === 1 && /^\d$/.test(s.keys[0]));
  const keys = Object.keys(links).filter((k) => /^\d$/.test(k)).sort();
  const found = spots.map((s) => s.keys[0]).sort();
  if (JSON.stringify(keys) !== JSON.stringify(found)) {
    throw new Error(`Page ${id}: the digits of its text do not match its keys (keys ${keys.join('')}, clickable ${found.join('')}). A single digit 0-4 in a text counts as a key; write it as a word.`);
  }
}

/**
 * Builds the quiz project.
 *
 * @param {SiteConfig} config
 * @param {string} root repository root
 * @returns {{project: import('../../core/types').Project, report: import('./build.mjs').Report}}
 */
export function buildQuizSite(config, root) {
  const texts = TEXTS[config.lang];
  const qt = QUIZ_TEXTS[config.lang];
  if (!config.questions) {
    throw new Error(`${config.name}: the site config needs "questions", the Markdown file of the quiz.`);
  }
  const file = join(config.input, config.questions);
  const groups = parseQuiz(readFileSync(join(root, file), 'utf8'), file);
  if (groups.length > 9) {
    throw new Error(`${file}: at most 9 groups fit the page numbers.`);
  }

  /** @type {import('./build.mjs').Report} */
  const report = { warnings: [], unmapped: new Map(), graphics: [], dropped: [] };
  const project = createProject({ name: config.title, base: config.base, publisherName: config.publisherName, publisherColor: config.publisherColor });
  project.pages = {};
  const home = `${config.base}a`;
  project.start = home;
  /** @param {string} id @param {string} title @param {PageDocument} doc */
  const add = (id, title, doc) => {
    assertClickable(doc, id);
    project.pages[id] = { title: shorten(title, 60), doc };
  };

  const pad2 = (/** @type {number} */ n) => String(n).padStart(2, '0');
  const prefix = (/** @type {number} */ g, /** @type {number} */ q) => `${config.base}${g}${pad2(q)}`;
  const questionId = (/** @type {number} */ g, /** @type {number} */ q) => `${prefix(g, q)}a`;
  const answerId = (/** @type {number} */ g, /** @type {number} */ q, /** @type {number} */ k) => `${prefix(g, q)}${k}a`;
  const finaleId = (/** @type {number} */ g) => `${prefix(g, 99)}a`;
  /** Where # leads after question q of group g: the next question or the end of the group. */
  const afterId = (/** @type {number} */ g, /** @type {number} */ q) => (q < groups[g - 1].questions.length ? questionId(g, q + 1) : finaleId(g));

  // Everything the pages say, to report characters Btx has no sign for.
  /** @type {string[]} */
  const allText = [qt.title, qt.subtitle, qt.intro];

  groups.forEach((group, gi) => {
    const g = gi + 1;
    const total = group.questions.length;
    group.questions.forEach((q, qi) => {
      const n = qi + 1;
      allText.push(group.title, q.topic, q.text, q.explanation, ...q.sources, ...q.answers.map((a) => a.text));
      // Two digits each: a lone "1" in the counter would be a second button for key 1.
      const counter = `${pad2(n)}/${pad2(total)}`;
      const hyphenate = qt.hyphenate;

      // The question page: text, then the answers with their keys.
      const question = frame(texts, qt.title, group.title, counter, { left: texts.choose, right: qt.homeHint });
      const qLines = wrapped(q.text, WIDTH, hyphenate);
      const answerLines = q.answers.map((a) => wrapped(a.text, WIDTH - 2, hyphenate));
      const answerRows = answerLines.reduce((sum, l) => sum + l.length, 0);
      const room = BODY_LAST - BODY_FIRST + 1;
      // A blank row between the answers when they fit with it, else they stand directly below each other.
      const gap = qLines.length + 1 + answerRows + (q.answers.length - 1) <= room ? 1 : 0;
      if (qLines.length + 1 + answerRows + (gap ? q.answers.length - 1 : 0) > room) {
        throw new RangeError(`${file}: question "${q.topic}" needs more than ${room} rows; shorten it.`);
      }
      putLines(question, BODY_FIRST, LEFT, qLines, WHITE);
      let row = BODY_FIRST + qLines.length + 1;
      q.answers.forEach((a, k) => {
        question.put(row, LEFT, textToGlyphs(String(k + 1)), { fg: YELLOW });
        putLines(question, row, ANSWER_COL, answerLines[k], WHITE);
        row += answerLines[k].length + gap;
      });
      /** @type {Record<string, string>} */
      const links = { '0': home };
      q.answers.forEach((_, k) => {
        links[String(k + 1)] = answerId(g, n, k + 1);
      });
      add(questionId(g, n), qt.pageTitle(group.title, n), question.finish(links));

      // One result page per answer key.
      const rightKey = q.answers.findIndex((a) => a.right) + 1;
      q.answers.forEach((a, k) => {
        const result = frame(texts, qt.title, group.title, counter, { left: qt.questionHint + '  ' + qt.homeHint, right: qt.resultNext });
        result.put(BODY_FIRST, LEFT, textToGlyphs(a.right ? qt.right : qt.wrong), { fg: a.right ? GREEN : RED, size: 'dh' });
        let at = BODY_FIRST + 2;
        if (!a.right) {
          result.line(at, LEFT, qt.rightIs(rightKey), { fg: YELLOW }, WIDTH);
          at += 1;
        }
        at += 1;
        const explanation = wrapped(q.explanation, WIDTH, hyphenate);
        putLines(result, at, LEFT, explanation, WHITE);
        // The source stands at the bottom of the body, so a short explanation leaves the gap in the middle.
        const sources = wrapWords(toWords([{ text: `${qt.source} ${q.sources.join('; ')}`, style: 'plain' }], () => CYAN), WIDTH, { hyphenate: false });
        const sourceRow = BODY_LAST - sources.length + 1;
        if (q.sources.length > 0) {
          if (at + explanation.length >= sourceRow) {
            throw new RangeError(`${file}: the explanation of "${q.topic}" and its source need more than the rows of a page; shorten it.`);
          }
          putLines(result, sourceRow, LEFT, sources, CYAN);
        } else if (at + explanation.length > BODY_LAST + 1) {
          throw new RangeError(`${file}: the explanation of "${q.topic}" needs more than the rows of a page; shorten it.`);
        }
        add(answerId(g, n, k + 1), `${qt.pageTitle(group.title, n)}: ${a.right ? qt.right : qt.wrong}`, result.finish({ '0': home, '#': afterId(g, n) }));
      });
    });

    // The end of the group.
    const nextTarget = g < groups.length ? questionId(g + 1, 1) : home;
    const finale = frame(texts, qt.title, group.title, '', { left: texts.choose, right: nextTarget === home ? '' : qt.next });
    finale.put(BODY_FIRST, LEFT, textToGlyphs(qt.done), { fg: GREEN, size: 'dh' });
    putLines(finale, BODY_FIRST + 3, LEFT, wrapped(qt.doneText(group.title), WIDTH, qt.hyphenate), WHITE);
    /** @type {Record<string, string>} */
    const finaleLinks = chainLinks(home, nextTarget);
    menuLine(finale, BODY_FIRST + 8, '1', qt.again);
    finaleLinks['1'] = questionId(g, 1);
    if (g < groups.length) {
      menuLine(finale, BODY_FIRST + 10, '2', `${qt.nextGroup}: ${groups[g].title}`);
      finaleLinks['2'] = questionId(g + 1, 1);
    }
    menuLine(finale, BODY_FIRST + (g < groups.length ? 12 : 10), '0', qt.home);
    allText.push(qt.doneText(group.title), qt.nextGroup);
    add(finaleId(g), `${group.title}: ${qt.done}`, finale.finish(finaleLinks));
  });

  // The index lists every question with the number to type.
  /** @type {{label: string, number: string, head: boolean}[]} */
  const entries = [];
  groups.forEach((group, gi) => {
    entries.push({ label: group.title, number: prefix(gi + 1, 1), head: true });
    group.questions.forEach((q, qi) => {
      entries.push({ label: `  ${q.topic}`, number: prefix(gi + 1, qi + 1), head: false });
    });
  });
  const indexPrefix = `${config.base}0`;
  const perPage = BODY_LAST - BODY_FIRST + 1;
  const indexCount = Math.ceil(entries.length / perPage);
  for (let i = 0; i < indexCount; i++) {
    const id = `${indexPrefix}${LETTERS[i]}`;
    const next = i < indexCount - 1 ? `${indexPrefix}${LETTERS[i + 1]}` : home;
    add(id, `${qt.contents} ${i + 1}/${indexCount}`, indexPageOf(texts, texts.contents, entries.slice(i * perPage, (i + 1) * perPage), indexCount > 1 ? `${i + 1}/${indexCount}` : '', chainLinks(home, next)));
  }

  // The Leitseite: a short introduction and the groups.
  const groupKeys = choiceKeys(groups.length);
  const items = groups.map((group, gi) => ({ key: groupKeys[gi], label: group.title, target: questionId(gi + 1, 1) }));
  const leit = frame(texts, qt.title, qt.subtitle, '', { left: texts.choose, right: '' });
  putLines(leit, BODY_FIRST, LEFT, wrapped(qt.intro, WIDTH, qt.hyphenate), WHITE);
  const menuFirst = BODY_FIRST + 5;
  [...items, { key: '0', label: qt.contents, target: `${indexPrefix}a` }].forEach((item, i) => {
    menuLine(leit, menuFirst + i * 2, item.key, item.label);
  });
  // A strip of block mosaics in the six colors, the way the editor's own welcome page ends.
  const colors = [RED, YELLOW, GREEN, CYAN, 4, 5];
  const blocks = [0x70, 0x7c, 0x5f];
  for (let c = LEFT; c <= RIGHT; c++) {
    leit.put(BODY_LAST, c, [{ set: 'mosaic2', code: blocks[(c * 7 + (c >> 2)) % 3] }], { fg: colors[Math.floor(c / 3) % colors.length] });
  }
  /** @type {Record<string, string>} */
  const leitLinks = { '#': items[0].target, '0': `${indexPrefix}a` };
  items.forEach((item) => {
    leitLinks[item.key] = item.target;
  });
  add(home, qt.title, leit.finish(leitLinks));

  for (const ch of unmappedChars(substitute(allText.join('\n')))) {
    report.unmapped.set(ch, [config.questions]);
  }
  project.name = config.title;
  const issues = validateProject(project).filter((i) => i.severity === 'error' || i.code === 'header-footer-used');
  if (issues.length > 0) {
    throw new Error(`The generated project is invalid:\n${issues.map((i) => i.message).join('\n')}`);
  }
  // Our offerings must be pages the center could have taken: the export throws if not.
  exportBtl(project);
  return { project, report };
}
