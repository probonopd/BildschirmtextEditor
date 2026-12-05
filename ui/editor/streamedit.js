/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Stream editing in View mode (docs/design/core.md, decision 8): the bytes are
 * authoritative. The user edits bytes in the byte list or as hex text, the stream is decoded after every change and the page shows the
 * result, with the bytes the decoder ignores flagged. Adopting the result as a document
 * hands control back to the encoder, which writes the bytes its own way.
 */

import { el, clear } from '../dom.js';
import { createDoc } from '../model.js';
import { hex2 } from '../format.js';
import { t } from '../i18n.js';
import { spliceBytes, tokenIndexAt } from './byteedit.js';

/** @typedef {ReturnType<typeof import('../store.js').createStore<import('../model.js').AppState>>} AppStore */

const DEBOUNCE_MS = 150;

/** Undo steps kept for byte edits. */
const HISTORY_LIMIT = 200;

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
  // Outside the text editor on purpose: skipped bytes matter whether or not the text is open.
  const flags = el('div', { class: 'stream-flags' });
  const format = el('button', { class: 'btn small', type: 'button', text: t('editor.stream.format'), title: t('editor.stream.formatTitle'), onclick: () => {
    const doc = app.get().doc;
    if (doc) {
      area.value = formatTokens(doc);
      decodeNow(false);
    }
  } });
  const adopt = el('button', { class: 'btn', type: 'button', text: t('editor.stream.adopt'), title: t('editor.stream.adoptTitle'), onclick: hooks.adopt });
  const textEditor = el('div', { class: 'stream-text', hidden: true },
    el('p', { class: 'hint', text: t('editor.stream.hint') }),
    area,
    status,
    el('div', { class: 'row-gap' }, format, adopt),
    el('p', { class: 'hint', text: t('editor.stream.adoptHint') }));
  const toggle = el('button', { class: 'btn small', type: 'button', 'aria-expanded': 'false', text: t('editor.stream.allAsText'), onclick: () => openText(textEditor.hidden) });
  root.append(el('div', { class: 'row-gap' }, toggle), textEditor, flags);

  /** @param {boolean} open */
  function openText(open) {
    const opening = open && textEditor.hidden;
    textEditor.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (opening) {
      area.value = app.get().doc ? formatTokens(/** @type {import('../model.js').Doc} */ (app.get().doc)) : '';
      decodeNow(false);
    }
  }

  /** @type {number[]} */
  let starts = [];
  /** Whether the text was changed by the user since the mode was entered. */
  let dirty = false;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let timer = null;

  /**
   * Undo history of the stream. Each step is the bytes before an edit and the offset to select
   * again; the text area edits are steps too, so Ctrl+Z works across both ways of editing.
   * @type {{undo: {bytes: Uint8Array, select: number | null}[], redo: {bytes: Uint8Array, select: number | null}[]}}
   */
  const history = { undo: [], redo: [] };
  /**
   * The document this controller last put on screen; anything else means the stream was swapped from outside.
   * @type {import('../model.js').Doc | null}
   */
  let lastDoc = null;

  /**
   * @param {Uint8Array} bytes
   * @param {number | null} select
   */
  function remember(bytes, select) {
    history.undo.push({ bytes, select });
    if (history.undo.length > HISTORY_LIMIT) {
      history.undo.shift();
    }
    history.redo = [];
  }

  /**
   * Show a stream the panel produced: the text area follows, so both editors stay in sync.
   * @param {Uint8Array} bytes
   * @param {number | null} select offset of the token to select afterwards
   */
  function show(bytes, select) {
    const shown = app.get().doc;
    const doc = createDoc(bytes, shown?.name ?? 'stream', catalog);
    const token = select === null ? -1 : tokenIndexAt(doc.tokens, Math.min(select, Math.max(0, bytes.length - 1)));
    // Before the store notifies: the subscriber takes any other doc for a stream loaded from outside.
    lastDoc = doc;
    app.set({ doc, step: doc.tokens.length, selToken: token >= 0 ? token : null, selCell: null, hoverToken: null });
    dirty = true;
    refresh();
  }

  /**
   * Flag the bytes the decoder skips, whether or not the text editor is open.
   * @param {import('../model.js').Doc} doc
   */
  function showFlags(doc) {
    clear(flags);
    doc.tokens.forEach((tok, i) => {
      if (tok.kind !== 'ignored') {
        return;
      }
      const kind = /** @type {import('../../core/types').IgnoredToken} */ (tok);
      flags.append(el('button', { class: 'chip flag', type: 'button', text: t('editor.stream.flag', { offset: tok.offset, reason: kind.reason }),
        title: t('editor.stream.flagTitle'), onclick: () => {
          app.set({ selToken: i, selCell: null });
          // Opening fills the text and with it the offsets of the bytes in it.
          openText(true);
          const from = starts[tok.offset];
          const to = (starts[tok.offset + tok.length - 1] ?? from) + 2;
          area.focus();
          area.setSelectionRange(from, to);
        } }));
    });
  }

  /** @param {boolean} [replace] false: only describe the stream that is already shown */
  function decodeNow(replace = true) {
    timer = null;
    const parsed = parseHex(area.value);
    starts = parsed.starts;
    if (parsed.error) {
      status.textContent = t('editor.stream.notHex', { line: parsed.error.line, text: parsed.error.text });
      status.classList.add('error');
      return;
    }
    status.classList.remove('error');
    const shown = app.get().doc;
    const doc = replace || !shown ? createDoc(parsed.bytes, shown?.name ?? 'stream', catalog) : shown;
    if (doc !== shown) {
      if (shown) {
        remember(shown.bytes, null);
      }
      lastDoc = doc;
      app.set({ doc, step: doc.tokens.length, selToken: null, hoverToken: null });
    }
    showFlags(doc);
    const ignored = doc.tokens.filter((tok) => tok.kind === 'ignored');
    const noted = doc.traces.filter((tr) => tr.notes.length > 0).length;
    const counts = t('editor.stream.summary', { bytes: t('editor.stream.bytes', { count: parsed.bytes.length }), tokens: t('editor.stream.tokens', { count: doc.tokens.length }) });
    status.textContent = [counts, ignored.length ? t('editor.stream.ignoredCount', { count: ignored.length }) : '', noted ? t('editor.stream.notesCount', { count: noted }) : ''].filter(Boolean).join(' ');
  }

  area.addEventListener('input', () => {
    dirty = true;
    if (timer) {
      clearTimeout(timer);
    }
    timer = setTimeout(() => decodeNow(), DEBOUNCE_MS);
  });

  /**
   * @param {'undo' | 'redo'} way
   * @returns {boolean} whether a step was taken
   */
  function step(way) {
    const doc = app.get().doc;
    if (!doc || doc !== lastDoc) {
      history.undo = [];
      history.redo = [];
      return false;
    }
    const from = way === 'undo' ? history.undo : history.redo;
    const to = way === 'undo' ? history.redo : history.undo;
    const entry = from.pop();
    if (!entry) {
      return false;
    }
    to.push({ bytes: doc.bytes, select: entry.select });
    show(entry.bytes, entry.select);
    return true;
  }

  /** Bring the flags and, when open, the text in line with the shown stream. */
  function refresh() {
    const doc = app.get().doc;
    if (!textEditor.hidden) {
      area.value = doc ? formatTokens(doc) : '';
      decodeNow(false);
    } else if (doc) {
      showFlags(doc);
    } else {
      clear(flags);
    }
  }

  // A stream loaded from outside (another page, a sample) replaces what the byte edits were about.
  app.subscribe((state) => {
    if (state.mode !== 'view' || state.doc === lastDoc) {
      return;
    }
    dirty = false;
    history.undo = [];
    history.redo = [];
    lastDoc = state.doc;
    refresh();
  });

  return {
    /** Start from the stream that is shown (on entering View). */
    enter() {
      const doc = app.get().doc;
      dirty = false;
      history.undo = [];
      history.redo = [];
      lastDoc = doc ?? null;
      refresh();
    },
    /**
     * Replace, insert or delete bytes of the stream that is shown (View mode only).
     * @param {{offset: number, remove: number, insert: Uint8Array}} edit
     */
    applyEdit(edit) {
      const doc = app.get().doc;
      if (!doc) {
        return;
      }
      const bytes = spliceBytes(doc.bytes, edit.offset, edit.remove, edit.insert);
      if (doc !== lastDoc) {
        history.undo = [];
      }
      remember(doc.bytes, edit.offset);
      show(bytes, edit.offset);
    },
    /** The edited stream became the document (adoption); there is nothing left to adopt. */
    adopted() {
      dirty = false;
    },
    undo: () => step('undo'),
    redo: () => step('redo'),
    get dirty() {
      return dirty;
    },
  };
}
