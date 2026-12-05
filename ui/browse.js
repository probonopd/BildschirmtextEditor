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
import { resolveTarget } from '../core/project.js';
import { icon } from './icons.js';
import { BIT_RATES } from './stepper.js';
import { encode, to4 } from '../core/encoder.js';
import { TRANSPARENT } from '../core/terminal.js';
import { decode, decodeWithSnapshots } from '../core/decode.js';
import { documentFromState } from '../core/document.js';
import { findHotspots } from './page-links.js';

/**
 * A Btx line delivered 1200 bit/s to the subscriber, and each byte took 10 bits on the line
 * (start bit, 8 data bits, stop bit), so a page arrived at 120 bytes per second and built up
 * visibly. Browse mode replays that by decoding a growing prefix of the page's real bytes, at
 * the line speed chosen in the top bar (the same speeds as Abspielen), or at once.
 */
const BITS_PER_BYTE = 10;
/** The Btx line, used until the reader chooses another speed. */
const DEFAULT_BIT_RATE = 1200;
/** "At once": no transfer is replayed. */
const INSTANT = 0;

/** localStorage key of the chosen line speed in bit/s (0: at once). */
const SPEED_KEY = 'btx.browse.bitRate';
/** The earlier on/off choice; "off" meant at once. */
const OLD_SPEED_KEY = 'btx.browse.realSpeed';

/** @returns {number} bit/s, or INSTANT */
function loadSpeedChoice() {
  try {
    const saved = localStorage.getItem(SPEED_KEY);
    if (saved !== null && (Number(saved) === INSTANT || BIT_RATES.includes(Number(saved)))) {
      return Number(saved);
    }
    return localStorage.getItem(OLD_SPEED_KEY) === 'off' ? INSTANT : DEFAULT_BIT_RATE;
  } catch {
    return DEFAULT_BIT_RATE;
  }
}

/** @param {number} rate */
function saveSpeedChoice(rate) {
  try {
    localStorage.setItem(SPEED_KEY, String(rate));
  } catch {
    // Without storage the choice simply does not survive a reload.
  }
}

/** @typedef {ReturnType<typeof import('./store.js').createStore<import('./model.js').AppState>>} AppStore */

/**
 * The editor's start page as a place to browse from. Its menu entries are the editor's own
 * choices (a new page, an offering), not pages of a project, so a key goes to `choose`.
 *
 * @typedef {object} BrowseHome
 * @property {() => import('../core/types').PageDocument | null} doc the start page, or null
 *   while another page is shown
 * @property {(key: string) => boolean} choose carries out a menu entry; false when the key
 *   chooses nothing
 */

/** Page number shown in the system line for the start page; it has none in the corpus. */
const HOME_ID = 'a';

/**
 * @param {HTMLElement} root
 * @param {AppStore} app
 * @param {{toggleFullscreen: () => void}} pageView shows the page; Browse and View can put it on the whole screen
 * @param {() => void} restoreEditor draws the edited document on the canvas again
 * @param {import('./corpus-source.js').CorpusSource} corpus lets Browse walk the corpus page
 *   that is shown in View mode when no project is open
 * @param {(id: string) => void} [openPage] opens a project page in the editor, so that other
 *   modes continue with the page last read in Browse mode
 * @param {HTMLElement} [actions] the top bar's place for the full screen and 1200 bit/s
 *   controls, so that they are at hand without scrolling
 */
export function createBrowse(root, app, pageView, restoreEditor, corpus, openPage = () => {}, actions = root) {
  /** @type {import('./browse-model.js').Browser | null} */
  let browser = null;
  /** @type {BrowseHome | null} */
  let home = null;
  /** @type {import('../core/types').Project | null} */
  let homeProject = null;
  const screen = el('div', { class: 'browse-info' });
  const keypad = el('div', { class: 'keypad' });
  const links = el('div', { class: 'browse-links' });
  let bitRate = loadSpeedChoice();
  const speed = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': t('project.browse.speed'), class: 'speed' },
    el('option', { value: String(INSTANT), text: t('project.browse.speed.instant'), selected: bitRate === INSTANT }),
    ...BIT_RATES.map((rate) => el('option', { value: String(rate), text: t('viewer.stepper.rate', { rate }), selected: rate === bitRate }))));
  speed.addEventListener('change', () => {
    const before = bitRate;
    bitRate = Number(speed.value);
    saveSpeedChoice(bitRate);
    if (bitRate === INSTANT) {
      finishTransfer();
    } else if (transfer && before !== INSTANT) {
      // Keep what has arrived so far and go on at the new speed from there.
      const arrived = ((performance.now() - transfer.start) / 1000) * (before / BITS_PER_BYTE);
      transfer.start = performance.now() - (arrived / (bitRate / BITS_PER_BYTE)) * 1000;
    }
  });
  const fullscreen = el('button', {
    class: 'btn primary browse-only fs-btn', type: 'button',
    title: t('project.browse.fullscreen.title'), onclick: () => pageView.toggleFullscreen(),
  }, icon('fullscreen'), el('span', { text: t('project.browse.fullscreen') }));
  actions.append(
    el('label', { class: 'field browse-only', title: t('project.browse.speed.title') }, el('span', { text: t('project.browse.speed') }), speed),
    fullscreen);
  root.append(keypad, screen, links, el('p', { class: 'hint', text: t('project.browse.hint') }));

  /**
   * The page being transmitted: its bytes, when the transfer started, and the decoder with
   * snapshots so that each animation frame only decodes the bytes that arrived.
   *
   * @type {{pageId: string, bytes: Uint8Array, start: number, decoded: ReturnType<typeof decodeWithSnapshots>, raf: number, prev: import('../core/types').TerminalState | null} | null}
   */
  let transfer = null;
  /**
   * The decoder's state after the last page, kept from page to page as a real decoder kept
   * its screen memory: the next page arrives on top of it.
   *
   * @type {import('../core/types').TerminalState | null}
   */
  let terminal = null;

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
    if (bitRate !== INSTANT && browser.id !== shownPageId) {
      startTransfer(browser.id, doc);
    } else if (transfer) {
      // Typing during a transfer changes only the input line; keep the transfer running on
      // the new bytes from where it is.
      transfer.bytes = pageStream(doc, transfer.prev);
      transfer.decoded = decodeWithSnapshots(transfer.bytes, 64, undefined, transfer.prev ?? undefined);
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
    // The start page names its choices on the page itself; its keys lead to no page ids.
    const entries = browser.project === homeProject ? [] : Object.entries(page.doc.meta.links);
    if (entries.length === 0 && browser.project !== homeProject) {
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
    const prev = terminal;
    const bytes = pageStream(doc, prev);
    const decoded = decodeWithSnapshots(bytes, 64, undefined, prev ?? undefined);
    terminal = decoded.state;
    transfer = { pageId, bytes, start: performance.now(), decoded, raf: 0, prev };
    const frame = () => {
      if (!transfer) {
        return;
      }
      const arrived = Math.floor(((performance.now() - transfer.start) / 1000) * (bitRate / BITS_PER_BYTE));
      const { tokens, stateAt } = transfer.decoded;
      // A token takes effect when its last byte has arrived.
      let k = 0;
      while (k < tokens.length && tokens[k].offset + tokens[k].length <= arrived) {
        k++;
      }
      const total = transfer.bytes.length;
      const done = k >= tokens.length;
      // A page that starts with its custom characters and colors stays dark for seconds; the
      // status bar shows that it is on its way.
      app.set({
        page: documentFromState(stateAt(k)), pageRev: app.get().pageRev + 1,
        transfer: done ? null : { received: Math.min(arrived, total), total, bytesPerSecond: bitRate / BITS_PER_BYTE },
      });
      if (done) {
        terminal = transfer.decoded.state;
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
      app.set({ page: documentFromState(decoded.state), pageRev: app.get().pageRev + 1, transfer: null });
    } else {
      app.set({ transfer: null });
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
        get: (target, id) => target[/** @type {string} */ (id)] ?? (typeof id === 'string' && /^([0-9]+|[0-9]+[a-z]?-[0-9]+)[a-z]$/.test(id) ? stub : undefined),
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
        if (browser.project === homeProject && home && /^[0-9]$/.test(key)) {
          if (!home.choose(key)) {
            browser.message = 'Eingabe nicht möglich';
            show();
          }
          return;
        }
        if (corpus.owns(browser.project)) {
          const id = pageToFetch(browser, key);
          if (id) {
            await corpus.loadInto(browser.project, id);
          }
        } else if (key === '#' && /^\*[0-9]+[a-z]?$/.test(browser.input) && !browser.project.pages[resolveTarget(browser.input.slice(1))]) {
          // A page number the open project does not have: the corpus may (*0#, another offering).
          const jumped = await corpus.openFrom(browser.input.slice(1), browser.id);
          if (jumped) {
            browser = createBrowser(jumped.project, jumped.id);
            if (jumped.origin) {
              browser.history.push(jumped.origin);
            }
            show();
            return;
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
    const mode = app.get().mode;
    if ((mode !== 'browse' && mode !== 'view') || e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }
    const target = /** @type {HTMLElement} */ (e.target);
    if (target.closest('input, textarea, select')) {
      return;
    }
    if (e.key === 'f' || e.key === 'F') {
      // F is the one letter Browse keeps for itself; the decoder keys are digits, * and #.
      // View mode has full screen too, with the byte tape (ui/view-tape.js).
      e.preventDefault();
      pageView.toggleFullscreen();
      return;
    }
    if (mode !== 'browse') {
      return;
    }
    if (/^[0-9*#a-z]$/.test(e.key) || e.key === 'Backspace' || e.key === 'Escape') {
      e.preventDefault();
      press(e.key);
    }
  });

  /** @returns {import('../core/types').Project | null} the start page as a project of one page */
  function homeProjectNow() {
    const doc = home?.doc();
    if (!doc) {
      return null;
    }
    homeProject = {
      format: 'btx-project',
      version: 1,
      name: 'start',
      base: '',
      publisher: { name: 'Bildschirmtext Editor', color: 7 }, // i18n-ok product name
      start: HOME_ID,
      pages: { [HOME_ID]: { title: '', doc } },
    };
    return homeProject;
  }

  return {
    /** Start browsing at the current page of the project. */
    enter() {
      const project = app.get().project ?? (corpus.canBrowse() ? corpus.browseProject() : homeProjectNow());
      if (!project) {
        return false;
      }
      const current = app.get().currentPage;
      browser = createBrowser(project, current && project.pages[current] ? current : project.start);
      show();
      return true;
    },
    /** @param {BrowseHome} h */
    setHome(h) {
      home = h;
    },
    /** @returns {boolean} whether there is something to browse */
    canEnter() {
      return Boolean(app.get().project || corpus.canBrowse() || home?.doc());
    },
    leave() {
      if (transfer) {
        cancelAnimationFrame(transfer.raf);
        transfer = null;
      }
      // Other modes continue with the page that was being read, not with the one Browse
      // started from.
      const lastId = browser?.id;
      const lastProject = browser?.project;
      browser = null;
      shownPageId = '';
      terminal = null;
      app.set({ hotspots: [] });
      if (lastProject && lastId && corpus.owns(lastProject)) {
        const path = corpus.pathOf(lastId) ?? corpus.current?.path;
        if (path) {
          // The address already names the page (show() keeps it current); announce it so the
          // viewer loads that page.
          history.replaceState(null, '', `#sample=${path}`);
          if (path !== corpus.current?.path) {
            window.dispatchEvent(new HashChangeEvent('hashchange'));
            return;
          }
        }
      } else if (lastId && lastProject && lastProject === app.get().project && lastId !== app.get().currentPage) {
        openPage(lastId);
      }
      restoreEditor();
    },
  };
}

/**
 * The bytes a decoder received for a page during browsing.
 *
 * Between pages the bildschirmtext server sent the cursor off and, for pages that ask for a
 * clear screen, "reset sets" and CS (US 2/15 4/3, 0C); it never sent a general display reset.
 * CS blanks the characters but keeps the full-screen and full-row backgrounds (ETS 300 072
 * Table 2; XCept and the server behave the same), so the old background stayed and the new
 * page built up on top of it. Our pages are encoded for a fresh terminal, so the stream first
 * corrects what the previous page left that the new page would not overwrite: backgrounds and
 * redefined colors.
 *
 * Like the server, which sent a page's palette and its include (the DRCS) only when they
 * differed from the previous page's (last_filename_palette, last_filename_include), the stream
 * leaves out color definitions and DRCS the decoder already holds: it kept them from page to
 * page, and sending them again only delayed the first character.
 *
 * @param {import('../core/types').PageDocument} doc
 * @param {import('../core/types').TerminalState | null} prev the decoder after the previous page
 * @returns {Uint8Array}
 */
export function pageStream(doc, prev) {
  const { parts } = encode(doc);
  /** @type {number[]} */
  const out = [0x14];
  if (doc.meta?.clearScreen !== false) {
    out.push(0x1f, 0x2f, 0x43, 0x0c);
  }
  if (prev) {
    out.push(...leftovers(doc, prev));
  }
  const held = prev ? decode(Uint8Array.from(out), { initial: prev }).state : null;
  out.push(...(held && holds(held, parts.colors, (s) => s.colorMap) ? [] : parts.colors));
  out.push(...(held && holds(held, parts.drcs, (s) => s.drcs) ? [] : parts.drcs));
  out.push(...parts.content);
  return Uint8Array.from(out);
}

/**
 * @param {import('../core/types').TerminalState} state the decoder before the bytes
 * @param {Uint8Array} bytes definitions (colors or DRCS)
 * @param {(s: import('../core/types').TerminalState) => unknown} part what they define
 * @returns {boolean} whether the decoder already holds what the bytes would define
 */
function holds(state, bytes, part) {
  if (bytes.length === 0) {
    return true;
  }
  return JSON.stringify(part(decode(bytes, { initial: state }).state)) === JSON.stringify(part(state));
}

/**
 * Bytes that undo what the previous page left and the new page's own bytes assume to be at
 * their defaults.
 *
 * @param {import('../core/types').PageDocument} doc
 * @param {import('../core/types').TerminalState} prev
 * @returns {number[]}
 */
function leftovers(doc, prev) {
  /** @type {number[]} */
  const out = [];
  /**
   * @param {number} color
   * @param {number} scope 0x20 screen, 0x21 row
   */
  const background = (color, scope) => {
    if (color === TRANSPARENT) {
      out.push(0x1b, 0x23, scope, 0x5e);
    } else {
      out.push(0x9b, 0x30 + (color >> 3), 0x40, 0x1b, 0x23, scope, 0x50 + (color & 7));
    }
  };
  let changed = false;
  if (prev.screenBg !== doc.screenBg) {
    background(doc.screenBg, 0x20);
    changed = true;
  }
  for (let r = 0; r < doc.rows; r++) {
    const want = doc.rowBg[r] ?? doc.screenBg;
    const have = prev.rowBg[r] ?? doc.screenBg;
    if (want !== have) {
      out.push(0x1f, 0x41 + r, 0x41);
      background(want, 0x21);
      changed = true;
    }
  }
  if (changed) {
    // The page's bytes assume the first color table, as after a reset.
    out.push(0x9b, 0x30, 0x40);
  }
  // Last, because decoders ignore everything after a unit until the next US, and the page's
  // own parts all start with US.
  for (let i = 16; i < 32; i++) {
    if (to4(prev.colorMap[i]).join() !== to4(doc.colorMap[i]).join()) {
      // Back to the default colors; the page's own color definitions follow.
      out.push(0x1f, 0x26, 0x21);
      break;
    }
  }
  return out;
}

