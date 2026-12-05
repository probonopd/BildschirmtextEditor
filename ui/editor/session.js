/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The editing session: the document, its undo history, and the settings of the
 * tools (current glyph, colors, attributes). Panels and tools talk to the session, never
 * to the document directly, so every change is an operation with an inverse.
 */

import { applyOp, History } from '../../core/edit.js';
import { createDocument } from '../../core/document.js';
import { createStore } from '../store.js';
import { viewState } from '../model.js';
import { attributesFrom } from './ops.js';
import { adoptCell, charsetOf } from './formatting.js';
import { t } from '../i18n.js';

/** @typedef {import('../../core/types').PageDocument} PageDocument */
/** @typedef {import('../../core/types').EditOp} EditOp */
/** @typedef {import('../../core/types').Glyph} Glyph */
/** @typedef {import('../../core/types').Attributes} Attributes */
/** @typedef {import('../../core/types').DocCell} DocCell */
/** @typedef {import('./ops.js').Rect} Rect */
/** @typedef {import('../model.js').AppState} AppState */
/** @typedef {ReturnType<typeof import('../store.js').createStore<AppState>>} AppStore */

/**
 * @typedef {'select' | 'pencil' | 'stamp' | 'rect' | 'brush' | 'pick'} ToolId
 */

/**
 * @typedef {object} EditorState
 * @property {ToolId} tool
 * @property {Glyph} glyph the glyph of the stamp and rectangle tools
 * @property {number} fg color map index
 * @property {number} bg
 * @property {Attributes['size']} size
 * @property {Attributes['flash']} flash
 * @property {boolean} lined
 * @property {boolean} invert
 * @property {boolean} conceal
 * @property {boolean} box
 * @property {'blank' | 'glyph'} rectFill whether the rectangle tool fills with blanks or with the glyph
 * @property {Record<string, boolean>} brush attribute classes the brush applies
 * @property {[number, number] | null} cursor text cursor, [row, col]
 * @property {number} lineStart column that Enter returns to
 * @property {Rect | null} selection
 * @property {DocCell[][] | null} clipboard
 * @property {boolean} canUndo
 * @property {boolean} canRedo
 * @property {number} rev document revision, for panels that depend on the document
 * @property {string} charset the character set the bar and the Characters panel show; follows
 *   the glyph, but can be a custom set that has no character yet
 * @property {string} drcsKey custom character set the DRCS editor works on
 * @property {string} message short note for the user ("refused", "copied")
 */

/** @returns {EditorState} */
function initialEditorState() {
  return {
    tool: 'select',
    glyph: { set: 'primary', code: 0x41 },
    fg: 7,
    bg: 8,
    size: 'normal',
    flash: 'steady',
    lined: false,
    invert: false,
    conceal: false,
    box: false,
    rectFill: 'blank',
    brush: { fg: true, bg: false, size: false, flash: false, lined: false, invert: false, conceal: false, box: false },
    cursor: null,
    lineStart: 0,
    selection: null,
    clipboard: null,
    canUndo: false,
    canRedo: false,
    rev: 0,
    charset: 'primary',
    drcsKey: '1/40',
    message: '',
  };
}

/**
 * @param {AppStore} app
 */
export function createSession(app) {
  let doc = createDocument();
  let history = new History(doc);
  let name = t('editor.untitled');
  let dirty = false;
  /** @type {EditOp[] | null} */
  let stroke = null;
  const ed = createStore(initialEditorState());
  // The eyedropper, the text cursor and the Characters panel all change the glyph; the set
  // shown has to follow without each of them knowing about it.
  ed.subscribe((now, prev) => {
    if (now.glyph !== prev.glyph) {
      ed.set({ charset: charsetOf(now.glyph) });
    }
  });
  /** @type {WeakMap<PageDocument, History>} */
  const histories = new WeakMap();
  /** @type {Set<() => void>} */
  const listeners = new Set();

  function bump() {
    const rev = app.get().pageRev + 1;
    app.set({ page: doc, pageRev: rev });
    ed.set({ canUndo: history.undoStack.length > 0, canRedo: history.redoStack.length > 0, rev });
    for (const fn of listeners) {
      fn();
    }
  }

  const session = {
    ed,
    get doc() { return doc; },
    get name() { return name; },
    /** Whether the user changed the document since it was created or loaded. */
    get dirty() { return dirty; },
    /** @param {() => void} fn called after every change of the document, including undo and redo */
    onChange(fn) {
      listeners.add(fn);
    },

    /**
     * Apply an operation as one undo step.
     * @param {EditOp} op
     */
    apply(op) {
      this.commit();
      history.apply(op);
      dirty = true;
      bump();
    },

    /**
     * Apply an operation as part of the stroke that is in progress (a mouse drag, a slider);
     * the whole stroke becomes one undo step when commit() is called.
     * @param {EditOp} op
     */
    live(op) {
      stroke ??= [];
      stroke.push(applyOp(doc, op));
      dirty = true;
      bump();
    },

    commit() {
      if (stroke && stroke.length > 0) {
        history.undoStack.push({ type: 'batch', ops: stroke.slice().reverse() });
        history.redoStack = [];
        bump();
      }
      stroke = null;
    },

    undo() {
      this.commit();
      if (history.undo()) {
        dirty = true;
        bump();
        this.showSelectionFormat();
      }
    },

    redo() {
      this.commit();
      if (history.redo()) {
        dirty = true;
        bump();
        this.showSelectionFormat();
      }
    },

    /** After undo or redo the formatting bar shows what the selection now looks like. */
    showSelectionFormat() {
      const selection = ed.get().selection;
      if (selection) {
        adoptCell(this, [selection.r0, selection.c0], false);
      }
    },

    /**
     * Start over with another document; the undo history is dropped.
     * @param {PageDocument} next
     * @param {string} label
     * @param {boolean} [isEdit] false for a document that was just loaded
     */
    replace(next, label, isEdit = false) {
      stroke = null;
      doc = next;
      history = new History(doc);
      name = label;
      dirty = isEdit;
      ed.set({ cursor: null, selection: null, message: '' });
      bump();
    },

    /**
     * Switch to another document while keeping the undo history of each one, so moving
     * between the pages of a project loses nothing.
     * @param {PageDocument} next
     * @param {string} label
     */
    open(next, label) {
      this.commit();
      histories.set(doc, history);
      doc = next;
      history = histories.get(next) ?? new History(next);
      name = label;
      ed.set({ cursor: null, selection: null, message: '' });
      bump();
    },

    /** Show the document again, e.g. after another mode drew something else on the page canvas. */
    refresh() {
      bump();
    },

    /**
     * Move the text cursor and make it the selected cell of the byte view.
     * @param {[number, number] | null} cell
     * @param {boolean} [setLineStart]
     */
    setCursor(cell, setLineStart = true) {
      ed.set({ cursor: cell, ...(cell && setLineStart ? { lineStart: cell[1] } : {}) });
      if (!cell) {
        app.set({ selCell: null, selToken: null });
        return;
      }
      const s = viewState(app.get());
      const token = s?.cells[cell[0]]?.[cell[1]]?.glyphToken ?? -1;
      app.set({ selCell: cell, selToken: token >= 0 ? token : null });
    },

    /** The attributes of the next cell written by a tool. @returns {Attributes} */
    currentAttributes() {
      return attributesFrom(ed.get());
    },

    /** @param {string} message */
    say(message) {
      ed.set({ message });
    },
  };
  return session;
}

/** @typedef {ReturnType<typeof createSession>} Session */
