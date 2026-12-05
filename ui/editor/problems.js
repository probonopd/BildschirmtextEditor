/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The problems list: what the encoder refused or warns about, with links that jump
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
 * @param {Problem[]} problems
 * @returns {{count: number, errors: number, warnings: number}}
 */
export function countProblems(problems) {
  const errors = problems.filter((p) => p.severity === 'error').length;
  return { count: problems.length, errors, warnings: problems.length - errors };
}

/**
 * The problems of the page: a button in the status bar that appears while there are some, and
 * the list in the popover it opens.
 *
 * @param {object} o
 * @param {HTMLElement} o.body content of the popover
 * @param {HTMLElement} o.indicator the status bar button, hidden without problems
 * @param {ReturnType<typeof import('../popover.js').createPopover>} o.popover
 * @param {AppStore} o.app
 * @param {Session} o.session
 * @param {() => void} o.focusPage
 */
export function createProblems({ body, indicator, popover, app, session, focusPage }) {
  indicator.addEventListener('click', () => popover.toggle());

  function refresh() {
    const problems = app.get().problems;
    const { count, errors, warnings } = countProblems(problems);
    clear(body);
    indicator.hidden = count === 0;
    indicator.textContent = t('editor.problems.indicator', { count });
    indicator.classList.toggle('error', errors > 0);
    if (count === 0) {
      // Nothing left to show: the panel would only be an empty box.
      popover.close(false);
      return;
    }
    body.append(el('p', { class: 'popover-title', text: t('editor.problems.summary', { errors: t('editor.problems.errors', { count: errors }), warnings: t('editor.problems.warnings', { count: warnings }) }) }));
    const list = el('ul', { class: 'problems' });
    for (const p of problems) {
      const where = p.row === undefined || p.col === undefined ? null
        : el('button', { class: 'link', type: 'button', text: t('editor.problems.where', { row: p.row + 1, col: p.col + 1 }), onclick: () => {
          session.ed.set({ selection: null });
          session.setCursor([p.row ?? 0, p.col ?? 0]);
          popover.close(false);
          focusPage();
        } });
      list.append(el('li', { class: `problem ${p.severity}` },
        el('span', { class: 'sev', text: p.severity === 'error' ? t('editor.problems.error') : t('editor.problems.warning') }),
        el('span', { text: problemMessage(p) }), where));
    }
    body.append(list);
  }

  app.subscribe((now, prev) => {
    if (now.problems !== prev.problems) {
      refresh();
    }
  });
  refresh();
}
