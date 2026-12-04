/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The Problems panel: what the encoder refused or warns about, with links that jump
 * to the cell concerned.
 */

import { el, clear } from '../dom.js';
import { t } from '../i18n.js';

/** @typedef {import('./session.js').Session} Session */
/** @typedef {import('../../core/types').Problem} Problem */

/**
 * How to take the parameters back out of the core's English messages (core stays English and
 * has no structured parameters), per problem code. A code that is not listed, or a message
 * that no longer matches, is shown as the core wrote it.
 * @type {Record<string, {pattern: RegExp, params: (m: RegExpMatchArray) => Record<string, string>}>}
 */
const EXTRACTORS = {
  format: { pattern: /not (\d+) x (\d+)\.$/, params: (m) => ({ cols: m[1], rows: m[2] }) },
  'drcs-size': { pattern: /of (\S+) dots .*\(set (.+)\)\.$/, params: (m) => ({ size: m[1], key: m[2] }) },
  'drcs-colors': { pattern: /\(set (.+)\)\.$/, params: (m) => ({ key: m[1] }) },
  'drcs-code': { pattern: /code (\w+) is outside/, params: (m) => ({ code: m[1] }) },
  'drcs-step': { pattern: /^Character (\w+) .*character (\w+) overlaps/, params: (m) => ({ code: m[1], next: m[2] }) },
  greek: { pattern: /^/, params: () => ({}) },
  'drcs-undefined': { pattern: /^/, params: () => ({}) },
  dclut16: { pattern: /^/, params: () => ({}) },
};

/**
 * The message of a problem in the language of the interface.
 * @param {Problem} problem
 * @returns {string}
 */
export function problemMessage(problem) {
  const extractor = EXTRACTORS[problem.code];
  const match = extractor ? problem.message.match(extractor.pattern) : null;
  return extractor && match ? t(`editor.problem.${problem.code}`, extractor.params(match)) : problem.message;
}
/** @typedef {ReturnType<typeof import('../store.js').createStore<import('../model.js').AppState>>} AppStore */

/**
 * @param {HTMLElement} root
 * @param {AppStore} app
 * @param {Session} session
 * @param {() => void} focusPage
 */
export function createProblems(root, app, session, focusPage) {
  const title = document.getElementById('problems-count');

  function refresh() {
    const problems = app.get().problems;
    clear(root);
    const errors = problems.filter((p) => p.severity === 'error').length;
    if (title) {
      title.textContent = problems.length === 0 ? t('editor.problems.none') : t('editor.problems.summary', { errors: t('editor.problems.errors', { count: errors }), warnings: t('editor.problems.warnings', { count: problems.length - errors }) });
      title.classList.toggle('error', errors > 0);
    }
    if (problems.length === 0) {
      root.append(el('p', { class: 'hint', text: t('editor.problems.ok') }));
      return;
    }
    const list = el('ul', { class: 'problems' });
    for (const p of problems) {
      const where = p.row === undefined || p.col === undefined ? null
        : el('button', { class: 'link', type: 'button', text: t('editor.problems.where', { row: p.row + 1, col: p.col + 1 }), onclick: () => {
          session.ed.set({ selection: null });
          session.setCursor([p.row ?? 0, p.col ?? 0]);
          focusPage();
        } });
      list.append(el('li', { class: `problem ${p.severity}` },
        el('span', { class: 'sev', text: p.severity === 'error' ? t('editor.problems.error') : t('editor.problems.warning') }),
        el('span', { text: problemMessage(p) }), where));
    }
    root.append(list);
  }

  app.subscribe((now, prev) => {
    if (now.problems !== prev.problems) {
      refresh();
    }
  });
  refresh();
}
