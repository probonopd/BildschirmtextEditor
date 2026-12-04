/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The drawing tools: mosaic pencil, stamp, rectangle fill, attribute brush and
 * eyedropper. Each turns mouse positions into cell changes with the pure builders of
 * sextant-grid.js and ops.js; a drag is one stroke, so it is one undo step.
 */

import { linePixels, pixelChanges } from './sextant-grid.js';
import { t } from '../i18n.js';
import { rectOf, paintable, fillChanges, brushChanges, PAINTABLE } from './ops.js';
import { charsetName } from './charmap.js';

/** @typedef {import('./session.js').Session} Session */
/** @typedef {import('./tool-types').Tool} Tool */

/**
 * @param {Session} session
 * @param {(tool: import('./session.js').ToolId) => void} selectTool used by the eyedropper to return to the previous tool
 * @returns {Record<'pencil' | 'stamp' | 'rect' | 'brush' | 'pick', Tool>}
 */
export function createDrawTools(session, selectTool) {
  const ed = session.ed;

  // ---- mosaic pencil ----------------------------------------------------------------
  /** @type {[number, number] | null} */
  let last = null;
  let drawing = true;
  /** @type {[number, number] | null} */
  let hoverPixel = null;

  /** @param {[number, number][]} points */
  function paintPixels(points) {
    const changes = pixelChanges(session.doc, points, drawing, ed.get().fg);
    if (changes.length > 0) {
      session.live({ type: 'cells', changes });
    }
  }

  /** @type {Tool} */
  const pencil = {
    id: 'pencil',
    down(pt, e) {
      // Right button or Alt erases; the browser's own menu is suppressed on the page.
      drawing = !(e.button === 2 || e.altKey);
      last = [pt.px, pt.py];
      paintPixels([last]);
    },
    move(pt, _e, pressed) {
      hoverPixel = [pt.px, pt.py];
      if (pressed && last) {
        const here = /** @type {[number, number]} */ ([pt.px, pt.py]);
        // Pointer events arrive every few pixels; interpolating keeps fast strokes connected.
        paintPixels(linePixels(last[0], last[1], here[0], here[1]));
        last = here;
      }
    },
    up() {
      last = null;
    },
    leave() {
      hoverPixel = null;
    },
    overlay(g, geo) {
      if (hoverPixel) {
        g.strokeStyle = '#ffb000';
        g.lineWidth = 1.5;
        g.strokeRect((hoverPixel[0] * geo.cw) / 2, (hoverPixel[1] * geo.ch) / 3, geo.cw / 2, geo.ch / 3);
      }
    },
  };

  // ---- stamp ------------------------------------------------------------------------
  /** @param {number} row @param {number} col */
  function stampAt(row, col) {
    session.live({ type: 'cells', changes: [{ row, col, glyph: { ...ed.get().glyph }, attr: paintable(session.currentAttributes()) }] });
  }

  /** @type {Tool} */
  const stamp = {
    id: 'stamp',
    down(pt) {
      stampAt(pt.row, pt.col);
    },
    move(pt, _e, pressed) {
      if (pressed) {
        stampAt(pt.row, pt.col);
      }
    },
  };

  // ---- rectangle --------------------------------------------------------------------
  /** @type {[number, number] | null} */
  let rectStart = null;
  /** @type {[number, number] | null} */
  let rectEnd = null;

  /** @type {Tool} */
  const rect = {
    id: 'rect',
    down(pt) {
      rectStart = [pt.row, pt.col];
      rectEnd = rectStart;
    },
    move(pt, _e, pressed) {
      if (pressed && rectStart) {
        rectEnd = [pt.row, pt.col];
      }
    },
    up() {
      if (rectStart && rectEnd) {
        const e = ed.get();
        const glyph = e.rectFill === 'glyph' ? e.glyph : null;
        session.apply({ type: 'cells', changes: fillChanges(session.doc, rectOf(rectStart, rectEnd), glyph, session.currentAttributes()) });
      }
      rectStart = null;
      rectEnd = null;
    },
    overlay(g, geo) {
      if (rectStart && rectEnd) {
        const r = rectOf(rectStart, rectEnd);
        g.strokeStyle = '#ffb000';
        g.lineWidth = 2;
        g.setLineDash([6, 4]);
        g.strokeRect(r.c0 * geo.cw + 1, r.r0 * geo.ch + 1, (r.c1 - r.c0 + 1) * geo.cw - 2, (r.r1 - r.r0 + 1) * geo.ch - 2);
      }
    },
  };

  // ---- attribute brush --------------------------------------------------------------
  /** @param {number} row @param {number} col */
  function brushAt(row, col) {
    const changes = brushChanges(session.doc, [[row, col]], session.currentAttributes(), ed.get().brush);
    session.live({ type: 'cells', changes });
  }

  /** @type {Tool} */
  const brush = {
    id: 'brush',
    down(pt) {
      brushAt(pt.row, pt.col);
    },
    move(pt, _e, pressed) {
      if (pressed) {
        brushAt(pt.row, pt.col);
      }
    },
  };

  // ---- eyedropper -------------------------------------------------------------------
  /** @type {Tool} */
  const pick = {
    id: 'pick',
    down(pt) {
      const cell = session.doc.cells[pt.row]?.[pt.col];
      if (!cell) {
        return;
      }
      /** @type {Record<string, unknown>} */
      const patch = { glyph: { ...cell.glyph } };
      for (const k of PAINTABLE) {
        patch[k] = cell.attr[k];
      }
      ed.set(/** @type {Partial<import('./session.js').EditorState>} */ (patch));
      session.say(t('editor.draw.picked', { set: charsetName(cell.glyph.set), code: cell.glyph.code.toString(16).toUpperCase() }));
      selectTool('stamp');
    },
  };

  return { pencil, stamp, rect, brush, pick };
}
