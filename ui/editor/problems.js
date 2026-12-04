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

/** @typedef {import('./session.js').Session} Session */
/** @typedef {ReturnType<typeof import('../state.js').createStore<import('../model.js').AppState>>} AppStore */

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
      title.textContent = problems.length === 0 ? 'none' : `${errors} error${errors === 1 ? '' : 's'}, ${problems.length - errors} warning${problems.length - errors === 1 ? '' : 's'}`;
      title.classList.toggle('error', errors > 0);
    }
    if (problems.length === 0) {
      root.append(el('p', { class: 'hint', text: 'The page encodes without problems.' }));
      return;
    }
    const list = el('ul', { class: 'problems' });
    for (const p of problems) {
      const where = p.row === undefined || p.col === undefined ? null
        : el('button', { class: 'link', type: 'button', text: `row ${p.row + 1}, col ${p.col + 1}`, onclick: () => {
          session.ed.set({ selection: null });
          session.setCursor([p.row ?? 0, p.col ?? 0]);
          focusPage();
        } });
      list.append(el('li', { class: `problem ${p.severity}` },
        el('span', { class: 'sev', text: p.severity === 'error' ? 'Error' : 'Warning' }),
        el('span', { text: p.message }), where));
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
