/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Typing on the page in View mode, as on a decoder keyboard: a digit chooses a menu
 * entry at once, "*" starts a page number that "#" ends, "#" alone goes on, "*#" goes back.
 *
 * Clicks on page numbers already work in View mode; in full screen the keyboard is the only
 * other way to move on, so it must do the same. The typed keys go to the same handlers as a
 * click (the "btx-hotspot" event), so a project, a corpus page and the welcome page all
 * react as they do to clicks.
 */

import { el } from './dom.js';

/** @typedef {ReturnType<typeof import('./store.js').createStore<import('./model.js').AppState>>} Store */

/**
 * @param {import('./screen-canvas.js').PageView} pageView
 * @param {Store} store
 */
export function createViewKeys(pageView, store) {
  const stage = pageView.stage;
  // What is being typed after "*", shown on the page like a decoder's input line.
  const line = el('div', { class: 'view-input', hidden: true });
  stage.append(line);
  let input = '';

  /** @param {string[]} keys */
  function send(keys) {
    document.dispatchEvent(new CustomEvent('btx-hotspot', { detail: { keys, mode: 'view' } }));
  }

  function show() {
    line.textContent = input;
    line.hidden = input === '';
  }

  document.addEventListener('keydown', (e) => {
    if (store.get().mode !== 'view' || e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }
    const target = /** @type {HTMLElement} */ (e.target);
    if (target.closest('input, textarea, select, [contenteditable="true"]')) {
      return;
    }
    const key = e.key;
    if (key === '*') {
      input = '*';
    } else if (/^[0-9]$/.test(key)) {
      if (input === '') {
        send([key]);
      } else {
        input += key;
      }
    } else if (key === '#') {
      send(input === '' ? ['#'] : [...input, '#']);
      input = '';
    } else if (key === 'Backspace' && input !== '') {
      input = input.slice(0, -1);
    } else if (key === 'Escape' && input !== '') {
      input = '';
    } else {
      return;
    }
    e.preventDefault();
    show();
  });

  // A new page starts with an empty input, as after a page change on a terminal.
  store.subscribe((app, prev) => {
    if (app.doc !== prev.doc && input !== '') {
      input = '';
      show();
    }
  });
}
