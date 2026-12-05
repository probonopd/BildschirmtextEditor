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
import { encode } from '../core/encoder.js';
import { decodeWithSnapshots } from '../core/decode.js';
import { documentFromState } from '../core/document.js';
import { findHotspots } from './page-links.js';

/**
 * A Btx line delivered 1200 bit/s to the subscriber, and each byte took 10 bits on the line
 * (start bit, 8 data bits, stop bit), so a page arrived at 120 bytes per second and built up
 * visibly. Browse mode replays that by decoding a growing prefix of the page's real bytes.
 */
export const BYTES_PER_SECOND = 1200 / 10;

/** localStorage key of the "play at 1200 bit/s" choice. */
const SPEED_KEY = 'btx.browse.realSpeed';

/** @returns {boolean} */
function loadSpeedChoice() {
  try {
    return localStorage.getItem(SPEED_KEY) !== 'off';
  } catch {
    return true;
  }
}

/** @param {boolean} on */
function saveSpeedChoice(on) {
  try {
    localStorage.setItem(SPEED_KEY, on ? 'on' : 'off');
  } catch {
    // Without storage the choice simply does not survive a reload.
  }
}

/** @typedef {ReturnType<typeof import('./store.js').createStore<import('./model.js').AppState>>} AppStore */

/**
 * @param {HTMLElement} root
 * @param {AppStore} app
 * @param {{toggleFullscreen: () => void}} pageView shows the page; Browse can put it on the whole screen
 * @param {() => void} restoreEditor draws the edited document on the canvas again
 * @param {import('./corpus-source.js').CorpusSource} corpus lets Browse walk the corpus page
 *   that is shown in View mode when no project is open
 */
export function createBrowse(root, app, pageView, restoreEditor, corpus) {
  /** @type {import('./browse-model.js').Browser | null} */
  let browser = null;
  const screen = el('div', { class: 'browse-info' });
  const keypad = el('div', { class: 'keypad' });
  const links = el('div', { class: 'browse-links' });
  const speed = /** @type {HTMLInputElement} */ (el('input', { type: 'checkbox' }));
  speed.checked = loadSpeedChoice();
  speed.addEventListener('change', () => {
    saveSpeedChoice(speed.checked);
    if (!speed.checked) {
      finishTransfer();
    }
  });
  const fullscreen = el('button', {
    class: 'btn', type: 'button', text: t('project.browse.fullscreen'),
    title: t('project.browse.fullscreen.title'), onclick: () => pageView.toggleFullscreen(),
  });
  root.append(
    el('p', { class: 'hint', text: t('project.browse.hint') }),
    fullscreen,
    el('label', { class: 'check', title: t('project.browse.speed.title') }, speed, ` ${t('project.browse.speed')}`),
    screen, keypad, links);

  /**
   * The page being transmitted: its bytes, when the transfer started, and the decoder with
   * snapshots so that each animation frame only decodes the bytes that arrived.
   *
   * @type {{pageId: string, bytes: Uint8Array, start: number, decoded: ReturnType<typeof decodeWithSnapshots>, raf: number} | null}
   */
  let transfer = null;
  /** The page shown last, so that typing on a page does not transmit it again. */
  let shownPageId = '';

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
    app.set({ hotspots: findHotspots(doc, browser.project.pages[browser.id].doc.meta.links) });
    if (speed.checked && browser.id !== shownPageId) {
      startTransfer(browser.id, doc);
    } else if (transfer) {
      // Typing during a transfer changes only the input line; keep the transfer running on
      // the new bytes from where it is.
      transfer.bytes = encode(doc).bytes;
      transfer.decoded = decodeWithSnapshots(transfer.bytes);
    } else {
      app.set({ page: doc, pageRev: app.get().pageRev + 1 });
    }
    shownPageId = browser.id;
    const corpusPath = corpus.owns(browser.project) ? corpus.pathOf(browser.id) : undefined;
    if (corpusPath) {
      // Keep the address shareable; replaceState adds no history entry and fires no hashchange.
      history.replaceState(null, '', `#sample=${corpusPath}`);
    }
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

  /**
   * @param {string} pageId
   * @param {import('../core/types').PageDocument} doc
   */
  function startTransfer(pageId, doc) {
    if (transfer) {
      cancelAnimationFrame(transfer.raf);
    }
    const bytes = encode(doc).bytes;
    transfer = { pageId, bytes, start: performance.now(), decoded: decodeWithSnapshots(bytes), raf: 0 };
    const frame = () => {
      if (!transfer) {
        return;
      }
      const arrived = Math.floor(((performance.now() - transfer.start) / 1000) * BYTES_PER_SECOND);
      const { tokens, stateAt } = transfer.decoded;
      // A token takes effect when its last byte has arrived.
      let k = 0;
      while (k < tokens.length && tokens[k].offset + tokens[k].length <= arrived) {
        k++;
      }
      app.set({ page: documentFromState(stateAt(k)), pageRev: app.get().pageRev + 1 });
      if (k >= tokens.length) {
        transfer = null;
        return;
      }
      transfer.raf = requestAnimationFrame(frame);
    };
    frame();
  }

  /** Show the rest of the page at once (checkbox switched off, or leaving browse mode). */
  function finishTransfer() {
    if (!transfer) {
      return;
    }
    cancelAnimationFrame(transfer.raf);
    const { decoded } = transfer;
    transfer = null;
    if (browser) {
      app.set({ page: documentFromState(decoded.state), pageRev: app.get().pageRev + 1 });
    }
  }

  /**
   * Which page typing a key would lead to, found by trying the key on a copy of the browser
   * in which every page id exists. The key logic stays in browse-model.js; this only learns
   * what has to be fetched first.
   *
   * @param {import('./browse-model.js').Browser} b
   * @param {string} key
   * @returns {string | null} id of the page, if it is not loaded yet
   */
  function pageToFetch(b, key) {
    const pages = b.project.pages;
    const stub = { title: '', doc: { meta: { links: {} } } };
    const probe = {
      ...b,
      history: [...b.history],
      project: { ...b.project, pages: new Proxy(pages, {
        get: (target, id) => target[/** @type {string} */ (id)] ?? (typeof id === 'string' && /^[0-9]+[a-z]$/.test(id) ? stub : undefined),
      }) },
    };
    pressKey(/** @type {import('./browse-model.js').Browser} */ (probe), key);
    return probe.id !== b.id && !pages[probe.id] ? probe.id : null;
  }

  /** Keys are handled one after the other, because fetching a page of the corpus takes time. */
  let queue = Promise.resolve();

  /** @param {string} key */
  function press(key) {
    queue = queue.then(async () => {
      if (!browser) {
        return;
      }
      try {
        if (corpus.owns(browser.project)) {
          const id = pageToFetch(browser, key);
          if (id) {
            await corpus.loadInto(browser.project, id);
          }
        }
        pressKey(browser, key);
      } catch (e) {
        browser.input = '';
        browser.message = e instanceof Error ? e.message : String(e);
      }
      show();
    });
  }

  document.addEventListener('btx-hotspot', (e) => {
    const { keys, mode } = /** @type {CustomEvent<{keys: string[], mode: string}>} */ (e).detail;
    if (mode === 'browse') {
      for (const key of keys) {
        press(key);
      }
    }
  });

  document.addEventListener('keydown', (e) => {
    if (app.get().mode !== 'browse' || e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }
    const target = /** @type {HTMLElement} */ (e.target);
    if (target.closest('input, textarea, select')) {
      return;
    }
    if (e.key === 'f' || e.key === 'F') {
      // F is the one letter Browse keeps for itself; the decoder keys are digits, * and #.
      e.preventDefault();
      pageView.toggleFullscreen();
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
      const project = app.get().project ?? (corpus.canBrowse() ? corpus.browseProject() : null);
      if (!project) {
        return false;
      }
      const current = app.get().currentPage;
      browser = createBrowser(project, current && project.pages[current] ? current : project.start);
      show();
      return true;
    },
    leave() {
      if (transfer) {
        cancelAnimationFrame(transfer.raf);
        transfer = null;
      }
      browser = null;
      shownPageId = '';
      if (corpus.current) {
        history.replaceState(null, '', `#sample=${corpus.current.path}`);
      }
      app.set({ hotspots: [] });
      restoreEditor();
    },
  };
}
