/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The byte view: the token list with offsets, hex bytes, names and explanations.
 * Consecutive printable characters are shown as one text run.
 */

import { el, clear } from './dom.js';
import { hexBytes, detail, hex2 } from './format.js';
import { viewState } from './model.js';
import { computeHighlight } from './highlight.js';
import { intentText, intentFinder } from './intent.js';

/** @typedef {import('./model.js').AppState} AppState */
/** @typedef {ReturnType<typeof import('./state.js').createStore<AppState>>} Store */

/** Longest run of hex bytes shown for one row, like tools/ceptdump.mjs. */
const MAX_HEX = 10;

/**
 * @param {HTMLElement} root
 * @param {Store} store
 */
export function createByteView(root, store) {
  const list = el('div', { class: 'byte-list', role: 'list', 'aria-label': 'Decoded tokens' });
  root.append(list);

  /** @type {Map<number, HTMLElement>} element showing each token (a text-run character or a row) */
  let tokenEls = new Map();
  /** @type {Map<number, HTMLElement>} */
  let rowEls = new Map();
  /** @type {number[]} */
  let hlTokens = [];
  /** @type {number[]} */
  let selTokens = [];
  let renderedStep = -1;
  /** @type {import('./model.js').Doc | null} */
  let renderedDoc = null;
  /** @type {string} */
  let renderedLang = '';

  /** @param {AppState} app */
  function build(app) {
    clear(list);
    tokenEls = new Map();
    rowEls = new Map();
    hlTokens = [];
    selTokens = [];
    renderedStep = -1;
    const doc = app.doc;
    if (!doc) {
      list.append(el('p', { class: 'hint pad', text: 'Nothing loaded yet. Pick a sample, open a .cept file or start a new page: every byte of the page will be listed here with its meaning.' }));
      return;
    }
    const lang = app.lang;
    const frag = document.createDocumentFragment();
    const why = intentFinder(doc.intents);
    let i = 0;
    while (i < doc.tokens.length) {
      const t = doc.tokens[i];
      if (isTextChar(t)) {
        let j = i;
        while (j < doc.tokens.length && isTextChar(doc.tokens[j])) {
          j++;
        }
        frag.append(buildRun(doc, i, j, why));
        i = j;
        continue;
      }
      const entry = doc.entries[i];
      const raw = doc.bytes.subarray(t.offset, t.offset + t.length);
      const row = el('div', { class: `tok cat-${entry.category}`, role: 'listitem', 'data-t': i, tabIndex: -1 },
        el('span', { class: 'off', text: String(t.offset) }),
        el('span', { class: 'hex', text: hexBytes(raw, MAX_HEX) }),
        el('span', { class: 'mn', text: entry.mnemonic || (t.kind === 'char' ? 'CHR' : '?') }),
        el('span', { class: 'desc' },
          el('span', { class: 'name', text: entry.name[lang] }),
          detail(t) || glyphNote(doc, i) ? el('span', { class: 'param', text: detail(t) || glyphNote(doc, i) }) : null,
          el('span', { class: 'short', text: entry.short[lang] })),
        intentLine(why(t.offset)),
        doc.traces[i]?.notes.length
          ? el('span', { class: 'notes' }, ...doc.traces[i].notes.map((n) => el('span', { class: 'note', text: n, title: `Decoder note: ${n}` })))
          : null);
      tokenEls.set(i, row);
      rowEls.set(i, row);
      frag.append(row);
      i++;
    }
    list.append(frag);
    renderedDoc = doc;
    renderedLang = lang;
  }

  /** @param {import('../core/types').Intent | null} intent */
  function intentLine(intent) {
    return intent ? el('span', { class: 'why', text: `Why: ${intentText(intent)}` }) : null;
  }

  /**
   * @param {import('./model.js').Doc} doc
   * @param {number} from
   * @param {number} to exclusive
   * @param {(offset: number) => import('../core/types').Intent | null} why
   */
  function buildRun(doc, from, to, why) {
    const first = doc.tokens[from];
    const last = doc.tokens[to - 1];
    const raw = doc.bytes.subarray(first.offset, last.offset + last.length);
    const text = el('span', { class: 'run' });
    for (let k = from; k < to; k++) {
      const t = /** @type {import('../core/types').CharToken} */ (doc.tokens[k]);
      const note = glyphNote(doc, k);
      // A character that landed in another set (mosaic, DRCS, G2) is not the letter it looks like.
      const span = el('span', { class: `ch${note && !note.startsWith('primary') ? ' ch-other' : ''}`, 'data-t': k, text: String.fromCharCode(t.byte), title: [note, charWhy(why(t.offset))].filter(Boolean).join(' - ') || null });
      tokenEls.set(k, span);
      text.append(span);
    }
    const row = el('div', { class: 'tok cat-text run-row', role: 'listitem', 'data-t': from, tabIndex: -1 },
      el('span', { class: 'off', text: String(first.offset) }),
      el('span', { class: 'hex', text: hexBytes(raw, MAX_HEX) }),
      el('span', { class: 'mn', text: 'TEXT' }),
      el('span', { class: 'desc' }, el('span', { class: 'name', text: `${to - from} char${to - from === 1 ? '' : 's'}` }), text, intentLine(why(first.offset))));
    for (let k = from; k < to; k++) {
      rowEls.set(k, row);
    }
    return row;
  }

  /** @param {import('../core/types').Intent | null} intent */
  function charWhy(intent) {
    return intent && intent.row !== undefined && intent.col !== undefined ? `row ${intent.row + 1}, column ${intent.col + 1}` : '';
  }

  /**
   * What a character token turned into on screen, e.g. "mosaic2 0x35".
   * @param {import('./model.js').Doc} doc
   * @param {number} i
   */
  function glyphNote(doc, i) {
    if (doc.tokens[i].kind !== 'char') {
      return '';
    }
    const first = doc.traces[i]?.cells[0];
    const glyph = first && doc.finalState.cells[first[0]]?.[first[1]];
    if (!glyph || glyph.glyphToken !== i) {
      return '';
    }
    return `${glyph.glyph.set} 0x${hex2(glyph.glyph.code)}`;
  }

  /** @param {import('../core/types').Token} t */
  function isTextChar(t) {
    return t.kind === 'char' && t.byte >= 0x20 && t.byte < 0x7f;
  }

  /** @param {AppState} app */
  function updateFuture(app) {
    const doc = app.doc;
    if (!doc) {
      return;
    }
    const lo = Math.min(renderedStep < 0 ? 0 : renderedStep, app.step);
    const hi = renderedStep < 0 ? doc.tokens.length : Math.max(renderedStep, app.step);
    for (let i = lo; i < hi; i++) {
      tokenEls.get(i)?.classList.toggle('future', i >= app.step);
      const row = rowEls.get(i);
      if (row && !row.classList.contains('run-row')) {
        row.classList.toggle('future', i >= app.step);
      }
    }
    // a run row is dimmed when all of its characters are in the future
    if (renderedStep < 0 || renderedStep !== app.step) {
      for (const row of new Set(rowEls.values())) {
        if (row.classList.contains('run-row')) {
          row.classList.toggle('future', Number(row.dataset.t) >= app.step);
        }
      }
    }
    tokenEls.get(renderedStep - 1)?.classList.remove('current');
    rowEls.get(renderedStep - 1)?.classList.remove('current');
    if (app.step > 0) {
      tokenEls.get(app.step - 1)?.classList.add('current');
      rowEls.get(app.step - 1)?.classList.add('current');
    }
    renderedStep = app.step;
  }

  /**
   * @param {number[]} previous
   * @param {Map<number, 'glyph' | 'attr'>} next
   * @param {string} prefix class prefix "hl" or "sel"
   * @returns {number[]}
   */
  function applyClasses(previous, next, prefix) {
    for (const i of previous) {
      const e = tokenEls.get(i);
      e?.classList.remove(`${prefix}-glyph`, `${prefix}-attr`);
      rowEls.get(i)?.classList.remove(prefix);
    }
    for (const [i, role] of next) {
      tokenEls.get(i)?.classList.add(`${prefix}-${role}`);
      rowEls.get(i)?.classList.add(prefix);
    }
    return Array.from(next.keys());
  }

  /** @param {AppState} app */
  function updateHighlights(app) {
    const s = viewState(app);
    if (!app.doc || !s) {
      return;
    }
    hlTokens = applyClasses(hlTokens, computeHighlight(app.doc, s, app.hoverCell, app.hoverToken).tokens, 'hl');
    selTokens = applyClasses(selTokens, computeHighlight(app.doc, s, app.selCell, app.selToken).tokens, 'sel');
  }

  /** @param {Event} e */
  function tokenAt(e) {
    const target = /** @type {HTMLElement} */ (e.target).closest('[data-t]');
    return target ? Number(/** @type {HTMLElement} */ (target).dataset.t) : null;
  }

  list.addEventListener('pointerover', (e) => store.set({ hoverToken: tokenAt(e) }));
  list.addEventListener('pointerleave', () => store.set({ hoverToken: null }));
  list.addEventListener('click', (e) => {
    const t = tokenAt(e);
    if (t !== null) {
      store.set({ selToken: t, selCell: null });
    }
  });

  store.subscribe((app, prev) => {
    if (app.doc !== prev.doc || app.lang !== prev.lang) {
      build(app);
    }
    if (app.doc !== prev.doc || app.step !== prev.step) {
      updateFuture(app);
      // a freshly loaded page stays scrolled to the top
      if (app.doc === prev.doc && app.step !== prev.step && app.step > 0) {
        const row = rowEls.get(app.step - 1);
        // keep the executing token visible without jumping the list while the user hovers it
        row?.scrollIntoView({ block: 'nearest' });
      }
    }
    updateHighlights(app);
    // Hovering a cell brings the bytes that made it into view; that is the point of the link.
    if (app.hoverCell !== prev.hoverCell && app.hoverCell && app.doc && !app.dragging) {
      const s = viewState(app);
      const t = s ? s.cells[app.hoverCell[0]][app.hoverCell[1]].glyphToken : -1;
      if (t >= 0) {
        rowEls.get(t)?.scrollIntoView({ block: 'nearest' });
      }
    }
    if (app.selToken !== prev.selToken && app.selToken !== null && app.hoverToken === null) {
      rowEls.get(app.selToken)?.scrollIntoView({ block: 'nearest' });
    }
  });

  build(store.get());

  return { get doc() { return renderedDoc; }, get lang() { return renderedLang; } };
}
