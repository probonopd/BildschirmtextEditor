/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Browse mode: click through a project like on a terminal in 1985. The page canvas
 * shows the page with the system's header and input line; the keyboard works as on a
 * decoder (digits, *, #), and a small keypad and the list of the page's links serve the
 * mouse.
 */

import { el, clear } from './dom.js';
import { t } from './i18n.js';
import { createBrowser, pressKey, browseFrame } from './browse-model.js';

/** @typedef {ReturnType<typeof import('./state.js').createStore<import('./model.js').AppState>>} AppStore */

/**
 * @param {HTMLElement} root
 * @param {AppStore} app
 * @param {() => void} restoreEditor draws the edited document on the canvas again
 */
export function createBrowse(root, app, restoreEditor) {
  /** @type {import('./browse-model.js').Browser | null} */
  let browser = null;
  const screen = el('div', { class: 'browse-info' });
  const keypad = el('div', { class: 'keypad' });
  const links = el('div', { class: 'browse-links' });
  root.append(
    el('p', { class: 'hint', text: t('project.browse.hint') }),
    screen, keypad, links);

  for (const key of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#']) {
    keypad.append(el('button', { class: 'btn', type: 'button', text: key, onclick: () => press(key), 'aria-label': t('project.browse.key', { key }) }));
  }
  keypad.append(el('button', { class: 'btn wide', type: 'button', text: t('project.browse.back'), title: t('project.browse.back.title'), onclick: () => {
    press('*');
    press('#');
  } }));

  function show() {
    if (!browser) {
      return;
    }
    const doc = browseFrame(browser);
    app.set({ page: doc, pageRev: app.get().pageRev + 1 });
    const parts = [t('project.browse.page', { id: browser.id })];
    if (browser.input) {
      parts.push(t('project.browse.input', { input: browser.input }));
    }
    if (browser.message) {
      parts.push(browser.message);
    }
    screen.textContent = parts.join('   ');
    clear(links);
    const page = browser.project.pages[browser.id];
    const entries = Object.entries(page.doc.meta.links);
    if (entries.length === 0) {
      links.append(el('p', { class: 'hint', text: t('project.browse.noLinks') }));
    }
    for (const [key, target] of entries) {
      links.append(el('button', { class: 'btn small', type: 'button', text: `${key} → ${target}`, title: t('project.browse.link.title', { key }), onclick: () => {
        for (const ch of key) {
          press(ch);
        }
        if (key.length > 1 || key === '#') {
          press('#');
        }
      } }));
    }
  }

  /** @param {string} key */
  function press(key) {
    if (browser) {
      pressKey(browser, key);
      show();
    }
  }

  document.addEventListener('keydown', (e) => {
    if (app.get().mode !== 'browse' || e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }
    const target = /** @type {HTMLElement} */ (e.target);
    if (target.closest('input, textarea, select')) {
      return;
    }
    if (/^[0-9*#a-z]$/.test(e.key) || e.key === 'Backspace' || e.key === 'Escape') {
      e.preventDefault();
      press(e.key);
    }
  });

  return {
    /** Start browsing at the current page of the project. */
    enter() {
      const project = app.get().project;
      if (!project) {
        return false;
      }
      const current = app.get().currentPage;
      browser = createBrowser(project, current && project.pages[current] ? current : project.start);
      show();
      return true;
    },
    leave() {
      browser = null;
      restoreEditor();
    },
  };
}
