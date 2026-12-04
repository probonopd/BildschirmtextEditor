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
    el('p', { class: 'hint', text: 'Type like on a terminal: a number for a menu choice, *page number# for any page, # for the next page, *# to go back. The header and input line are drawn by the system, as the server did.' }),
    screen, keypad, links);

  for (const key of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#']) {
    keypad.append(el('button', { class: 'btn', type: 'button', text: key, onclick: () => press(key), 'aria-label': `Key ${key}` }));
  }
  keypad.append(el('button', { class: 'btn wide', type: 'button', text: '*#  back', title: 'Back to the previous page', onclick: () => {
    press('*');
    press('#');
  } }));

  function show() {
    if (!browser) {
      return;
    }
    const doc = browseFrame(browser);
    app.set({ page: doc, pageRev: app.get().pageRev + 1 });
    screen.textContent = `Page ${browser.id}${browser.input ? `   input: ${browser.input}` : ''}${browser.message ? `   ${browser.message}` : ''}`;
    clear(links);
    const page = browser.project.pages[browser.id];
    const entries = Object.entries(page.doc.meta.links);
    if (entries.length === 0) {
      links.append(el('p', { class: 'hint', text: 'This page has no links. Type *page number# to go elsewhere.' }));
    }
    for (const [key, target] of entries) {
      links.append(el('button', { class: 'btn small', type: 'button', text: `${key} → ${target}`, title: `Same as typing ${key === '#' ? '#' : key}`, onclick: () => {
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
    const t = /** @type {HTMLElement} */ (e.target);
    if (t.closest('input, textarea, select')) {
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
