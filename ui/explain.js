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
import { hex2, byteRoles, detail, entryName, noteText, modeName, CATEGORY_NAMES } from './format.js';
import { tokenText } from './text-run.js';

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

    // Only a graphic character is a character, and it shows what the decoder drew from it.
    const drawn = tok.kind === 'char' ? tokenText(doc, index) : '';
    const bytes = el('div', { class: 'bytes' });
    raw.forEach((b, i) => {
      if (i >= 24) {
        return;
      }
      bytes.append(el('div', { class: 'byte' },
        el('span', { class: 'bx', text: hex2(b) }),
        el('span', { class: 'bb', text: b.toString(2).padStart(8, '0') }),
        el('span', { class: 'bc', text: i === 0 ? drawn : '' }),
        el('span', { class: 'br', text: roles[i] ?? '' })));
    });
    if (raw.length > 24) {
      bytes.append(el('div', { class: 'byte more', text: t('viewer.explain.moreBytes', { count: raw.length - 24 }) }));
    }

    const trace = doc.traces[index];
    root.append(el('div', { class: 'explain-body' },
      el('div', { class: `explain-head cat-${entry.category}` },
        el('span', { class: 'mn', text: entry.mnemonic || '-' }),
        el('h3', { text: entryName(entry, tok, doc, index) }),
        el('span', { class: 'chip', text: CATEGORY_NAMES[entry.category] ?? entry.category }),
        el('span', { class: 'chip', text: t('viewer.explain.tokenInfo', { index, offset: tok.offset, bytes: t('viewer.bytes', { count: tok.length }) }) }),
        detail(tok, doc, index) ? el('span', { class: 'chip', text: detail(tok, doc, index) }) : null,
        el('span', { class: 'chip', text: t('viewer.explain.modeAttributes', { mode: modeName(doc.modes[index]) }) })),
      el('p', { class: 'short', text: pick(entry.short) }),
      el('p', { class: 'long', text: pick(entry.long) }),
      entry.spec.length
        ? el('p', { class: 'spec' }, `${t('viewer.explain.reference')} `, ...specLinks(entry.spec))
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

/**
 * Where the documents behind the catalog's references can be read. The standards are free
 * downloads; the repository cannot carry them because their copyright forbids redistribution.
 */
const SPEC_DOCUMENTS = [
  { prefix: 'ETS 300 072', url: 'https://www.etsi.org/deliver/etsi_i_ets/300001_300099/300072/01_60/ets_300072e01p.pdf' },
  { prefix: 'T.101 Annex C', url: 'https://search.itu.int/history/HistoryDigitalCollectionDocLibrary/4.260.43.en.1045.pdf' },
  { prefix: 'CEPT-Codes', url: 'https://github.com/bildschirmtext/bildschirmtext/blob/master/doc/CEPT-Codes%20f%C3%BCr%20BTX.md' },
];

/**
 * References as links to their documents, separated so that copied text stays readable.
 *
 * @param {string[]} refs e.g. "ETS 300 072 P1 3.3"
 * @returns {(HTMLElement | string)[]}
 */
function specLinks(refs) {
  /** @type {(HTMLElement | string)[]} */
  const out = [];
  refs.forEach((ref, i) => {
    if (i > 0) {
      out.push(', ');
    }
    const doc = SPEC_DOCUMENTS.find((d) => ref.startsWith(d.prefix));
    out.push(doc
      ? el('a', { class: 'chip', href: doc.url, target: '_blank', rel: 'noopener', title: t('viewer.explain.referenceOpen', { ref }), text: ref })
      : el('span', { class: 'chip', text: ref }));
  });
  return out;
}

