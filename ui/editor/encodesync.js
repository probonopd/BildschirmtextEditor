/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Keeps the byte view in step with the document: after changes settle, the document
 * is encoded and the stream is shown as the current page of the byte view, stepper and
 * decoder state. Encoding is fast, so a short debounce is enough.
 */

import { encode, validate, EncoderError } from '../../core/encoder.js';
import { createDoc } from '../model.js';
import { lint } from './lint.js';

/** @typedef {import('./session.js').Session} Session */
/** @typedef {ReturnType<typeof import('../store.js').createStore<import('../model.js').AppState>>} AppStore */

const DEBOUNCE_MS = 150;

/**
 * @param {AppStore} app
 * @param {Session} session
 * @param {import('../../core/catalog-types').Catalog} catalog
 */
export function createEncodeSync(app, session, catalog) {
  /** @type {ReturnType<typeof setTimeout> | null} */
  let timer = null;

  /** Encode now; returns the bytes or null when the page cannot be encoded. */
  function flush() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    const doc = session.doc;
    const extra = lint(doc);
    try {
      const result = encode(doc);
      const stream = createDoc(result.bytes, session.name, catalog, result.intents);
      const cell = app.get().selCell;
      const token = cell ? stream.finalState.cells[cell[0]]?.[cell[1]]?.glyphToken ?? -1 : -1;
      app.set({
        doc: stream,
        step: stream.tokens.length,
        problems: [...result.problems, ...extra],
        selToken: token >= 0 ? token : null,
        hoverToken: null,
      });
      return result.bytes;
    } catch (e) {
      if (!(e instanceof EncoderError) && !(e instanceof Error)) {
        throw e;
      }
      const known = validate(doc);
      // A verification failure is not among the validation findings; it must still be visible.
      const message = e instanceof Error ? e.message : String(e);
      const shown = known.some((p) => p.severity === 'error' && message.includes(p.message))
        ? known
        : [...known, { severity: /** @type {const} */ ('error'), code: 'encode', message }];
      app.set({ problems: [...shown, ...extra] });
      return null;
    }
  }

  function schedule() {
    const now = app.get();
    if (now.mode === 'view' && now.project && now.currentPage) {
      // A click in View mode opened another page of the project: show it at once, with its
      // bytes and its clickable spots.
      flush();
      return;
    }
    if (now.mode !== 'edit') {
      return;
    }
    if (timer) {
      clearTimeout(timer);
    }
    timer = setTimeout(flush, DEBOUNCE_MS);
  }

  session.onChange(schedule);
  return { flush, schedule };
}
