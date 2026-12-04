/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Stream editing (docs/design/core.md, decision 8): the bytes are authoritative.
 * The user edits hex text, the stream is decoded after every change and the page shows the
 * result, with the bytes the decoder ignores flagged. Adopting the result as a document
 * hands control back to the encoder, which writes the bytes its own way.
 */

import { el, clear } from '../dom.js';
import { createDoc } from '../model.js';
import { hex2 } from '../format.js';
import { t } from '../i18n.js';

/** @typedef {ReturnType<typeof import('../store.js').createStore<import('../model.js').AppState>>} AppStore */

const DEBOUNCE_MS = 150;

/**
 * Parse hex text. Bytes are separated by white space or commas; "1F2F42" is read as three
 * bytes; everything after ";" on a line is a comment.
 *
 * @param {string} text
 * @returns {{bytes: Uint8Array, starts: number[], error: {line: number, text: string} | null}}
 *   starts: text index of each byte
 */
export function parseHex(text) {
  /** @type {number[]} */
  const bytes = [];
  /** @type {number[]} */
  const starts = [];
  let offset = 0;
  const lines = text.split('\n');
  for (let n = 0; n < lines.length; n++) {
    const line = lines[n];
    const code = line.indexOf(';') >= 0 ? line.slice(0, line.indexOf(';')) : line;
    for (const m of code.matchAll(/[^\s,]+/g)) {
      const word = m[0];
      if (!/^(?:[0-9a-fA-F]{2})+$/.test(word) && !/^[0-9a-fA-F]$/.test(word)) {
        return { bytes: Uint8Array.from(bytes), starts, error: { line: n + 1, text: word } };
      }
      const width = word.length === 1 ? 1 : 2;
      for (let i = 0; i < word.length; i += width) {
        bytes.push(parseInt(word.slice(i, i + width), 16));
        starts.push(offset + (m.index ?? 0) + i);
      }
    }
    offset += line.length + 1;
  }
  return { bytes: Uint8Array.from(bytes), starts, error: null };
}

/**
 * Hex text with one token per line; consecutive text characters share a line, as in the
 * byte view.
 *
 * @param {import('../model.js').Doc} doc
 * @returns {string}
 */
export function formatTokens(doc) {
  /** @type {string[]} */
  const lines = [];
  let run = '';
  const flush = () => {
    if (run) {
      lines.push(run.trim());
      run = '';
    }
  };
  for (const t of doc.tokens) {
    const hex = [...doc.bytes.subarray(t.offset, t.offset + t.length)].map(hex2).join(' ');
    if (t.kind === 'char' && t.byte >= 0x20 && t.byte < 0x7f) {
      run += ` ${hex}`;
    } else {
      flush();
      lines.push(hex);
    }
  }
  flush();
  return lines.join('\n');
}

/**
 * @param {HTMLElement} root
 * @param {AppStore} app
 * @param {import('../../core/catalog-types').Catalog} catalog
 * @param {{adopt: () => void}} hooks
 */
export function createStreamEdit(root, app, catalog, hooks) {
  const area = /** @type {HTMLTextAreaElement} */ (el('textarea', {
    class: 'hex-area', spellcheck: false, 'aria-label': t('editor.stream.aria'),
    placeholder: t('editor.stream.placeholder'),
  }));
  const status = el('div', { class: 'stream-status', role: 'status' });
  const flags = el('div', { class: 'stream-flags' });
  const format = el('button', { class: 'btn small', type: 'button', text: t('editor.stream.format'), title: t('editor.stream.formatTitle'), onclick: () => {
    const doc = app.get().doc;
    if (doc) {
      area.value = formatTokens(doc);
      decodeNow(false);
    }
  } });
  const adopt = el('button', { class: 'btn', type: 'button', text: t('editor.stream.adopt'), title: t('editor.stream.adoptTitle'), onclick: hooks.adopt });
  root.append(
    el('p', { class: 'hint', text: t('editor.stream.hint') }),
    area, status, flags,
    el('div', { class: 'row-gap' }, format, adopt),
    el('p', { class: 'hint', text: t('editor.stream.adoptHint') }));

  /** @type {number[]} */
  let starts = [];
  /** Whether the text was changed by the user since the mode was entered. */
  let dirty = false;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let timer = null;

  /** @param {boolean} [replace] false: only describe the stream that is already shown */
  function decodeNow(replace = true) {
    timer = null;
    const parsed = parseHex(area.value);
    starts = parsed.starts;
    clear(flags);
    if (parsed.error) {
      status.textContent = t('editor.stream.notHex', { line: parsed.error.line, text: parsed.error.text });
      status.classList.add('error');
      return;
    }
    status.classList.remove('error');
    const shown = app.get().doc;
    const doc = replace || !shown ? createDoc(parsed.bytes, shown?.name ?? 'stream', catalog) : shown;
    if (doc !== shown) {
      app.set({ doc, step: doc.tokens.length, selToken: null, hoverToken: null });
    }
    const ignored = doc.tokens.map((t, i) => ({ t, i })).filter(({ t }) => t.kind === 'ignored');
    const noted = doc.traces.filter((tr) => tr.notes.length > 0).length;
    const counts = t('editor.stream.summary', { bytes: t('editor.stream.bytes', { count: parsed.bytes.length }), tokens: t('editor.stream.tokens', { count: doc.tokens.length }) });
    status.textContent = [counts, ignored.length ? t('editor.stream.ignoredCount', { count: ignored.length }) : '', noted ? t('editor.stream.notesCount', { count: noted }) : ''].filter(Boolean).join(' ');
    for (const { t: tok, i } of ignored) {
      const kind = /** @type {import('../../core/types').IgnoredToken} */ (tok);
      flags.append(el('button', { class: 'chip flag', type: 'button', text: t('editor.stream.flag', { offset: tok.offset, reason: kind.reason }),
        title: t('editor.stream.flagTitle'), onclick: () => {
          app.set({ selToken: i, selCell: null });
          const from = starts[tok.offset];
          const to = (starts[tok.offset + tok.length - 1] ?? from) + 2;
          area.focus();
          area.setSelectionRange(from, to);
        } }));
    }
  }

  area.addEventListener('input', () => {
    dirty = true;
    if (timer) {
      clearTimeout(timer);
    }
    timer = setTimeout(() => decodeNow(), DEBOUNCE_MS);
  });

  return {
    /** Load the current stream into the text area (on entering the mode). */
    enter() {
      const doc = app.get().doc;
      area.value = doc ? formatTokens(doc) : '';
      dirty = false;
      decodeNow(false);
    },
    get dirty() {
      return dirty;
    },
  };
}
