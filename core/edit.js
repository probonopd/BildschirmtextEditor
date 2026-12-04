/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Edit operations on a document.
 *
 * Every change to a document goes through applyOp(). It mutates the document and returns
 * the inverse operation, so undo is "apply the inverse" and redo is "apply the inverse of
 * the inverse". The UI keeps two stacks of operations and needs no snapshots.
 *
 * Operations are plain data (see EditOp in core/types.d.ts), so they can be logged,
 * replayed in tests, and merged (a drag of the mosaic pencil becomes one batch).
 */

/** @typedef {import('./types').PageDocument} PageDocument */
/** @typedef {import('./types').EditOp} EditOp */
/** @typedef {import('./types').Attributes} Attributes */

/**
 * Apply an operation and return its inverse.
 *
 * @param {PageDocument} doc
 * @param {EditOp} op
 * @returns {EditOp}
 */
export function applyOp(doc, op) {
  switch (op.type) {
    case 'cells': {
      /** @type {Extract<EditOp, {type: 'cells'}>['changes']} */
      const inverse = [];
      for (const ch of op.changes) {
        if (ch.row < 0 || ch.row >= doc.rows || ch.col < 0 || ch.col >= doc.cols) {
          continue;
        }
        const cell = doc.cells[ch.row][ch.col];
        /** @type {Extract<EditOp, {type: 'cells'}>['changes'][number]} */
        const back = { row: ch.row, col: ch.col };
        if (ch.glyph) {
          back.glyph = { ...cell.glyph };
          cell.glyph = { ...ch.glyph };
        }
        if (ch.attr) {
          /** @type {Partial<Attributes>} */
          const old = {};
          for (const k of /** @type {(keyof Attributes)[]} */ (Object.keys(ch.attr))) {
            /** @type {Record<string, unknown>} */ (old)[k] = cell.attr[k];
          }
          back.attr = old;
          cell.attr = { ...cell.attr, ...ch.attr };
        }
        inverse.push(back);
      }
      // Undo must restore in reverse order when one operation touches a cell twice.
      return { type: 'cells', changes: inverse.reverse() };
    }
    case 'rowBg': {
      const old = doc.rowBg[op.row] ?? null;
      doc.rowBg[op.row] = op.color;
      return { type: 'rowBg', row: op.row, color: old };
    }
    case 'screenBg': {
      const old = doc.screenBg;
      doc.screenBg = op.color;
      return { type: 'screenBg', color: old };
    }
    case 'color': {
      if (op.index < 16 || op.index > 31) {
        // Profile 1 decoders ignore definitions of entries 0-15 (reference 5.2); refusing them
        // here keeps the editor from showing colors the page could never produce.
        throw new Error(`Color ${op.index} cannot be redefined; only entries 16-31 can.`);
      }
      const old = /** @type {import('./types').Rgb} */ ([...doc.colorMap[op.index]]);
      doc.colorMap[op.index] = /** @type {import('./types').Rgb} */ ([...op.rgb]);
      return { type: 'color', index: op.index, rgb: old };
    }
    case 'dclut': {
      // Lookup tables of multi-color custom characters: entries are color map indexes.
      const old = [...doc[op.table]];
      doc[op.table] = [...op.entries];
      return { type: 'dclut', table: op.table, entries: old };
    }
    case 'drcsGlyph': {
      const set = doc.drcs[op.key];
      if (!set) {
        throw new Error(`No custom character set ${op.key}; define its format first.`);
      }
      const old = set.glyphs[op.code] ?? null;
      if (op.glyph) {
        set.glyphs[op.code] = structuredClone(op.glyph);
      } else {
        delete set.glyphs[op.code];
      }
      return { type: 'drcsGlyph', key: op.key, code: op.code, glyph: old ? structuredClone(old) : null };
    }
    case 'drcsFormat': {
      const old = doc.drcs[op.key];
      if (!old) {
        doc.drcs[op.key] = { width: op.width, height: op.height, bits: op.bits, glyphs: {} };
        return { type: 'replace', doc: removeDrcs(doc, op.key) };
      }
      const inverse = { type: /** @type {const} */ ('drcsFormat'), key: op.key, width: old.width, height: old.height, bits: old.bits };
      old.width = op.width;
      old.height = op.height;
      old.bits = op.bits;
      return inverse;
    }
    case 'meta': {
      /** @type {Record<string, unknown>} */
      const old = {};
      for (const k of Object.keys(op.patch)) {
        old[k] = structuredClone(/** @type {Record<string, unknown>} */ (/** @type {unknown} */ (doc.meta))[k]);
      }
      Object.assign(doc.meta, structuredClone(op.patch));
      return { type: 'meta', patch: old };
    }
    case 'batch': {
      const inverses = op.ops.map((o) => applyOp(doc, o));
      return { type: 'batch', ops: inverses.reverse() };
    }
    case 'replace': {
      const old = structuredClone(doc);
      Object.assign(doc, structuredClone(op.doc));
      return { type: 'replace', doc: old };
    }
  }
}

/**
 * A copy of the document without one DRCS set, used as the undo of creating it.
 *
 * @param {PageDocument} doc
 * @param {string} key
 * @returns {PageDocument}
 */
function removeDrcs(doc, key) {
  const copy = structuredClone(doc);
  delete copy.drcs[key];
  return copy;
}

/**
 * Undo/redo history around applyOp.
 */
export class History {
  /** @param {PageDocument} doc */
  constructor(doc) {
    this.doc = doc;
    /** @type {EditOp[]} */
    this.undoStack = [];
    /** @type {EditOp[]} */
    this.redoStack = [];
  }

  /**
   * @param {EditOp} op
   */
  apply(op) {
    this.undoStack.push(applyOp(this.doc, op));
    this.redoStack = [];
  }

  /** @returns {boolean} whether something was undone */
  undo() {
    const op = this.undoStack.pop();
    if (!op) {
      return false;
    }
    this.redoStack.push(applyOp(this.doc, op));
    return true;
  }

  /** @returns {boolean} whether something was redone */
  redo() {
    const op = this.redoStack.pop();
    if (!op) {
      return false;
    }
    this.undoStack.push(applyOp(this.doc, op));
    return true;
  }
}
