/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Full screen in View mode: the page on the left, the byte stream as a tape of units in
 * the black space beside the 4:3 picture, and a speech bubble at the mouse.
 *
 * Browse mode needs nothing but the page in full screen; View mode is about how the bytes
 * make the page, so pointing at an element finds its units on the tape and says in a bubble
 * what they do. While Abspielen runs, the tape follows the unit on the line.
 */

import { el, clear } from './dom.js';
import { t, pick } from './i18n.js';
import { hexBytes, detail } from './format.js';
import { viewState } from './model.js';
import { computeHighlight } from './highlight.js';
import { hotspotAt } from './page-links.js';
import { ARRIVED_EVENT } from './stepper.js';

/** Bytes shown on a chip before it is cut off; the bubble and the byte list have the rest. */
const CHIP_BYTES = 12;
/** Units named in the bubble; a cell rarely depends on more. */
const BUBBLE_UNITS = 4;

/** @typedef {import('./model.js').AppState} AppState */
/** @typedef {ReturnType<typeof import('./store.js').createStore<AppState>>} Store */

/** @param {import('../core/types').Token} tok */
function isTextChar(tok) {
  return tok.kind === 'char' && tok.byte >= 0x20 && tok.byte < 0x7f;
}

/**
 * @param {import('./screen-canvas.js').PageView} pageView
 * @param {Store} store
 * @param {() => void} togglePlay Abspielen; in full screen the stepper's buttons are out of
 *   sight, so the space bar plays and pauses
 */
export function createViewTape(pageView, store, togglePlay) {
  const stage = pageView.stage;
  const list = el('div', { class: 'tape-list', role: 'list' });
  const tape = el('div', { class: 'view-tape', 'aria-label': t('viewer.tape.aria') },
    el('div', { class: 'tape-head', text: t('viewer.tape.title') }), list);
  const bubble = el('div', { class: 'tape-bubble', hidden: true });
  stage.append(tape, bubble);

  /** chip per token index; text runs share one chip */
  /** @type {Map<number, HTMLElement>} */
  let chips = new Map();
  /** @type {import('./model.js').Doc | null} */
  let builtFor = null;
  /** @type {HTMLElement[]} */
  let lit = [];
  /** @type {HTMLElement | null} */
  let now = null;
  let pointer = { x: 0, y: 0 };

  const active = () => document.fullscreenElement === stage && store.get().mode === 'view';

  /** @param {import('./model.js').Doc} doc */
  function build(doc) {
    clear(list);
    chips = new Map();
    lit = [];
    now = null;
    builtFor = doc;
    const frag = document.createDocumentFragment();
    let i = 0;
    while (i < doc.tokens.length) {
      const tok = doc.tokens[i];
      let j = i + 1;
      if (isTextChar(tok)) {
        while (j < doc.tokens.length && isTextChar(doc.tokens[j])) {
          j++;
        }
      }
      const last = doc.tokens[j - 1];
      const bytes = doc.bytes.subarray(tok.offset, last.offset + last.length);
      const text = j > i + 1 || isTextChar(tok)
        ? `"${String.fromCharCode(...doc.tokens.slice(i, j).map((k) => /** @type {import('../core/types').CharToken} */ (k).byte))}"`
        : '';
      const entry = doc.entries[i];
      const chip = el('div', { class: `chip-unit cat-${isTextChar(tok) ? 'text' : entry.category}`, role: 'listitem' },
        el('span', { class: 'cu-head' },
          el('span', { class: 'cu-mn', text: isTextChar(tok) ? 'TEXT' : (entry.mnemonic || '?') }), // i18n-ok mnemonic
          el('span', { class: 'cu-off', text: String(tok.offset) })),
        el('span', { class: 'cu-hex', text: hexBytes(bytes, CHIP_BYTES) }),
        text ? el('span', { class: 'cu-text', text }) : el('span', { class: 'cu-name', text: pick(entry.name) }));
      for (let k = i; k < j; k++) {
        chips.set(k, chip);
      }
      frag.append(chip);
      i = j;
    }
    list.append(frag);
  }

  /** @param {HTMLElement} chip */
  function center(chip) {
    const box = list.getBoundingClientRect();
    const r = chip.getBoundingClientRect();
    list.scrollTo({ top: list.scrollTop + (r.top - box.top) - (box.height - r.height) / 2, behavior: 'smooth' });
  }

  /** @param {AppState} app */
  function showHover(app) {
    lit.forEach((c) => c.classList.remove('on'));
    lit = [];
    const s = viewState(app);
    if (!app.doc || !s || !app.hoverCell) {
      bubble.hidden = true;
      return;
    }
    const tokens = [...computeHighlight(app.doc, s, app.hoverCell, null).tokens.keys()].sort((a, b) => a - b);
    for (const k of tokens) {
      const chip = chips.get(k);
      if (chip && !lit.includes(chip)) {
        chip.classList.add('on');
        lit.push(chip);
      }
    }
    if (lit.length > 0) {
      center(lit[lit.length - 1]);
    }
    fillBubble(app, tokens);
  }

  /**
   * @param {AppState} app
   * @param {number[]} tokens
   */
  function fillBubble(app, tokens) {
    const doc = /** @type {import('./model.js').Doc} */ (app.doc);
    clear(bubble);
    if (tokens.length === 0) {
      bubble.hidden = true;
      return;
    }
    for (const k of tokens.slice(-BUBBLE_UNITS)) {
      const tok = doc.tokens[k];
      const entry = doc.entries[k];
      const name = isTextChar(tok)
        ? t('viewer.tape.char', { char: String.fromCharCode(/** @type {import('../core/types').CharToken} */ (tok).byte) })
        : [pick(entry.name), detail(tok)].filter(Boolean).join(': ');
      bubble.append(el('div', { class: 'tb-line' },
        el('b', { text: hexBytes(doc.bytes.subarray(tok.offset, tok.offset + tok.length), CHIP_BYTES) }),
        ` ${name}`));
    }
    const [r, c] = /** @type {[number, number]} */ (app.hoverCell);
    const spot = hotspotAt(app.hotspots, r, c);
    if (spot) {
      bubble.append(el('div', { class: 'tb-link', text: t('viewer.tape.link', { keys: spot.keys.join('') }) }));
    }
    bubble.hidden = false;
    place();
  }

  /** Above and right of the pointer, kept inside the picture. */
  function place() {
    const box = stage.getBoundingClientRect();
    const w = bubble.offsetWidth;
    const h = bubble.offsetHeight;
    const x = Math.min(pointer.x - box.left + 16, box.width - tape.offsetWidth - w - 8);
    const y = pointer.y - box.top - h - 16 < 8 ? pointer.y - box.top + 24 : pointer.y - box.top - h - 16;
    bubble.style.left = `${Math.max(8, x)}px`;
    bubble.style.top = `${y}px`;
  }

  /** While playing, the tape follows the unit on the line. */
  /** @param {AppState} app */
  function showStep(app) {
    now?.classList.remove('now');
    now = app.playing ? chips.get(Math.min(app.step, (app.doc?.tokens.length ?? 1) - 1)) ?? null : null;
    if (now) {
      now.classList.add('now');
      center(now);
    }
  }

  stage.addEventListener('pointermove', (e) => {
    pointer = { x: e.clientX, y: e.clientY };
    if (active() && !bubble.hidden) {
      place();
    }
  });
  stage.addEventListener('keydown', (e) => {
    if (active() && e.key === ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      togglePlay();
    }
  });
  document.addEventListener(ARRIVED_EVENT, () => {
    if (active()) {
      showStep(store.get());
    }
  });
  document.addEventListener('fullscreenchange', () => {
    const app = store.get();
    if (active() && app.doc && app.doc !== builtFor) {
      build(app.doc);
    }
    if (!active()) {
      bubble.hidden = true;
    }
  });

  store.subscribe((app, prev) => {
    if (!active()) {
      return;
    }
    if (app.doc && app.doc !== builtFor) {
      build(app.doc);
    }
    if (app.hoverCell !== prev.hoverCell || app.doc !== prev.doc) {
      showHover(app);
    }
    if (app.step !== prev.step || app.playing !== prev.playing) {
      showStep(app);
    }
  });
}
