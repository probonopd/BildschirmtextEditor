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
import { t, pick } from './i18n.js';
import { hex2, byteRoles, detail, noteText, modeName, CATEGORY_NAMES } from './format.js';

/** @typedef {import('./model.js').AppState} AppState */
/** @typedef {ReturnType<typeof import('./store.js').createStore<AppState>>} Store */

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
      root.append(el('p', { class: 'hint', text: t('viewer.explain.empty') }));
      return;
    }
    const tok = doc.tokens[index];
    const entry = doc.entries[index];
    const raw = doc.bytes.subarray(tok.offset, tok.offset + tok.length);
    const roles = byteRoles(tok);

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
      bytes.append(el('div', { class: 'byte more', text: t('viewer.explain.moreBytes', { count: raw.length - 24 }) }));
    }

    const trace = doc.traces[index];
    root.append(el('div', { class: 'explain-body' },
      el('div', { class: `explain-head cat-${entry.category}` },
        el('span', { class: 'mn', text: entry.mnemonic || '-' }),
        el('h3', { text: pick(entry.name) }),
        el('span', { class: 'chip', text: CATEGORY_NAMES[entry.category] ?? entry.category }),
        el('span', { class: 'chip', text: t('viewer.explain.tokenInfo', { index, offset: tok.offset, bytes: t('viewer.bytes', { count: tok.length }) }) }),
        detail(tok) ? el('span', { class: 'chip', text: detail(tok) }) : null,
        el('span', { class: 'chip', text: t('viewer.explain.modeAttributes', { mode: modeName(doc.modes[index]) }) })),
      el('p', { class: 'short', text: pick(entry.short) }),
      el('p', { class: 'long', text: pick(entry.long) }),
      entry.spec.length
        ? el('p', { class: 'spec' }, `${t('viewer.explain.reference')} `, ...entry.spec.map((s) => el('span', { class: 'chip', text: s })))
        : null,
      trace?.notes.length
        ? el('p', { class: 'spec' }, `${t('viewer.explain.notes')} `, ...trace.notes.map((n) => el('span', { class: 'note', text: noteText(n) })))
        : null,
      trace
        ? el('p', { class: 'effect', text: effectText(trace.cells) })
        : null,
      bytes));
  }

  /** @param {[number, number][]} cells */
  function effectText(cells) {
    if (cells.length === 0) {
      return t('viewer.effect.none');
    }
    const rows = cells.filter(([, c]) => c < 0).length;
    const single = cells.length - rows;
    const parts = [];
    if (single) {
      parts.push(t('viewer.cells', { count: single }));
    }
    if (rows) {
      parts.push(t('viewer.wholeRows', { count: rows }));
    }
    return t('viewer.effect.changes', { what: parts.join(` ${t('viewer.effect.and')} `) });
  }

  store.subscribe((app, prev) => {
    if (app.doc !== prev.doc || app.hoverToken !== prev.hoverToken || app.selToken !== prev.selToken) {
      refresh();
    }
  });
  refresh();
}
