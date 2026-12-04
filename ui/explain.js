/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The explain panel: what the selected (or hovered) token means, with its bytes
 * taken apart.
 */

import { el, clear } from './dom.js';
import { hex2, byteRoles, detail, CATEGORY_NAMES } from './format.js';

/** @typedef {import('./model.js').AppState} AppState */
/** @typedef {ReturnType<typeof import('./state.js').createStore<AppState>>} Store */

/**
 * @param {HTMLElement} root
 * @param {Store} store
 */
export function createExplain(root, store) {
  function refresh() {
    const app = store.get();
    clear(root);
    const index = app.hoverToken ?? app.selToken;
    const doc = app.doc;
    if (!doc || index === null || !doc.tokens[index]) {
      root.append(el('p', { class: 'hint', text: 'Select a token in the byte view, or a cell on the page, to read what it does.' }));
      return;
    }
    const t = doc.tokens[index];
    const entry = doc.entries[index];
    const lang = app.lang;
    const raw = doc.bytes.subarray(t.offset, t.offset + t.length);
    const roles = byteRoles(t);

    const bytes = el('div', { class: 'bytes' });
    raw.forEach((b, i) => {
      if (i >= 24) {
        return;
      }
      bytes.append(el('div', { class: 'byte' },
        el('span', { class: 'bx', text: hex2(b) }),
        el('span', { class: 'bb', text: b.toString(2).padStart(8, '0') }),
        el('span', { class: 'bc', text: b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '' }),
        el('span', { class: 'br', text: roles[i] ?? '' })));
    });
    if (raw.length > 24) {
      bytes.append(el('div', { class: 'byte more', text: `... ${raw.length - 24} more bytes` }));
    }

    const trace = doc.traces[index];
    root.append(el('div', { class: 'explain-body' },
      el('div', { class: `explain-head cat-${entry.category}` },
        el('span', { class: 'mn', text: entry.mnemonic || '-' }),
        el('h3', { text: entry.name[lang] }),
        el('span', { class: 'chip', text: CATEGORY_NAMES[entry.category] ?? entry.category }),
        el('span', { class: 'chip', text: `token ${index}, offset ${t.offset}, ${t.length} byte${t.length === 1 ? '' : 's'}` }),
        detail(t) ? el('span', { class: 'chip', text: detail(t) }) : null,
        el('span', { class: 'chip', text: `${doc.modes[index]} attributes` })),
      el('p', { class: 'short', text: entry.short[lang] }),
      el('p', { class: 'long', text: entry.long[lang] }),
      entry.spec.length
        ? el('p', { class: 'spec' }, 'Reference: ', ...entry.spec.map((s) => el('span', { class: 'chip', text: s })))
        : null,
      trace?.notes.length
        ? el('p', { class: 'spec' }, 'Decoder notes: ', ...trace.notes.map((n) => el('span', { class: 'note', text: n })))
        : null,
      trace
        ? el('p', { class: 'effect', text: effectText(trace.cells) })
        : null,
      bytes));
  }

  /** @param {[number, number][]} cells */
  function effectText(cells) {
    if (cells.length === 0) {
      return 'Writes no cell: this token only changes decoder state or has no effect.';
    }
    const rows = cells.filter(([, c]) => c < 0).length;
    const single = cells.length - rows;
    const parts = [];
    if (single) {
      parts.push(`${single} cell${single === 1 ? '' : 's'}`);
    }
    if (rows) {
      parts.push(`${rows} whole row${rows === 1 ? '' : 's'}`);
    }
    return `Changes ${parts.join(' and ')} on the page.`;
  }

  store.subscribe((app, prev) => {
    if (app.doc !== prev.doc || app.hoverToken !== prev.hoverToken || app.selToken !== prev.selToken || app.lang !== prev.lang) {
      refresh();
    }
  });
  refresh();
}
