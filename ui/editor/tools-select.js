/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The select / text tool: a text cursor you type at, rectangle selection, and
 * copy, cut, paste and delete on selections.
 */

import { glyphForChar, charForGlyph } from './charmap.js';
import { rectOf, paintable, advanceFor, clearChanges, copyRegion, pasteChanges } from './ops.js';
import { adoptCell } from './formatting.js';
import { spaceGlyph } from '../../core/terminal.js';
import { t } from '../i18n.js';

/** @typedef {import('./session.js').Session} Session */
/** @typedef {import('../screen-canvas.js').PageView} PageView */
/** @typedef {import('./tool-types').Tool} Tool */
/** @typedef {import('./ops.js').Rect} Rect */

/** Typed characters within this time form one undo step. */
const TYPING_GROUP_MS = 800;

/**
 * @param {Session} session
 * @param {PageView} view
 */
export function createSelectTool(session, view) {
  const ed = session.ed;
  /** @type {[number, number] | null} */
  let anchor = null;
  let selecting = false;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let groupTimer = null;

  /** @returns {Rect | null} the selection, or the cursor cell */
  function region() {
    const e = ed.get();
    if (e.selection) {
      return e.selection;
    }
    return e.cursor ? { r0: e.cursor[0], c0: e.cursor[1], r1: e.cursor[0], c1: e.cursor[1] } : null;
  }

  /** @param {number} dr @param {number} dc @param {boolean} [keepLine] */
  function moveCursor(dr, dc, keepLine = false) {
    const [r, c] = ed.get().cursor ?? [0, 0];
    const doc = session.doc;
    session.setCursor([Math.max(0, Math.min(doc.rows - 1, r + dr)), Math.max(0, Math.min(doc.cols - 1, c + dc))], !keepLine);
    if (!keepLine) {
      // Walking over styled text shows its formatting; typing, which also moves the
      // cursor, keeps what the user chose.
      adoptCell(session, ed.get().cursor);
    }
  }

  function endGroupSoon() {
    if (groupTimer) {
      clearTimeout(groupTimer);
    }
    groupTimer = setTimeout(() => session.commit(), TYPING_GROUP_MS);
  }

  /**
   * Type text at the cursor with the current attributes.
   * @param {string} text
   */
  function typeText(text) {
    const e = ed.get();
    if (!e.cursor) {
      return;
    }
    const doc = session.doc;
    let [row, col] = e.cursor;
    const attr = paintable(session.currentAttributes());
    /** @type {{row: number, col: number, glyph: import('../../core/types').Glyph, attr: Partial<import('../../core/types').Attributes>}[]} */
    const changes = [];
    const refused = [];
    for (const ch of text.normalize('NFC').match(/\P{M}\p{M}*/gu) ?? []) {
      if (ch === '\n') {
        row = Math.min(doc.rows - 1, row + 1);
        col = e.lineStart;
        continue;
      }
      const glyph = glyphForChar(ch);
      if (!glyph) {
        refused.push(ch);
        continue;
      }
      changes.push({ row, col, glyph, attr });
      col += advanceFor(e.size);
      if (col >= doc.cols) {
        col = e.lineStart;
        row = Math.min(doc.rows - 1, row + 1);
      }
    }
    if (changes.length > 0) {
      session.live({ type: 'cells', changes });
      endGroupSoon();
    }
    session.setCursor([row, Math.min(col, doc.cols - 1)], false);
    session.say(refused.length > 0 ? t('editor.select.refused', { chars: refused.map((c) => `"${c}"`).join(' ') }) : '');
  }

  /** @param {Rect} rect */
  function select(rect) {
    ed.set({ selection: rect });
  }

  function copy() {
    const rect = region();
    if (!rect) {
      return false;
    }
    ed.set({ clipboard: copyRegion(session.doc, rect) });
    session.say(t('editor.select.copied', { rows: rect.r1 - rect.r0 + 1, cols: rect.c1 - rect.c0 + 1 }));
    return true;
  }

  /** Copy the selection as plain text, for other programs. */
  function copyText() {
    const rect = region();
    if (!rect) {
      return;
    }
    const lines = copyRegion(session.doc, rect).map((row) => row.map((c) => charForGlyph(c.glyph)).join('').replace(/\s+$/, ''));
    const text = lines.join('\n');
    try {
      navigator.clipboard.writeText(text).then(
        () => session.say(t('editor.select.copiedText')),
        () => session.say(t('editor.select.clipboardRefused')));
    } catch {
      session.say(t('editor.select.clipboardRefused'));
    }
  }

  function cut() {
    const rect = region();
    if (rect && copy()) {
      session.apply({ type: 'cells', changes: clearChanges(session.doc, rect) });
    }
  }

  function paste() {
    const clip = ed.get().clipboard;
    const rect = region();
    if (!clip || !rect) {
      session.say(t(clip ? 'editor.select.clickFirst' : 'editor.select.nothingCopied'));
      return;
    }
    session.apply({ type: 'cells', changes: pasteChanges(session.doc, clip, rect.r0, rect.c0) });
    select({ r0: rect.r0, c0: rect.c0, r1: Math.min(session.doc.rows - 1, rect.r0 + clip.length - 1), c1: Math.min(session.doc.cols - 1, rect.c0 + (clip[0]?.length ?? 1) - 1) });
  }

  function deleteRegion() {
    const rect = region();
    if (rect) {
      session.apply({ type: 'cells', changes: clearChanges(session.doc, rect) });
    }
  }

  /** @type {Tool} */
  const tool = {
    id: 'select',

    down(pt) {
      anchor = [pt.row, pt.col];
      selecting = true;
      ed.set({ selection: null });
      session.setCursor([pt.row, pt.col]);
      adoptCell(session, [pt.row, pt.col]);
    },

    move(pt, _e, pressed) {
      if (!selecting || !pressed || !anchor) {
        return;
      }
      if (anchor[0] !== pt.row || anchor[1] !== pt.col) {
        select(rectOf(anchor, [pt.row, pt.col]));
      }
    },

    up() {
      selecting = false;
    },

    key(e) {
      const mod = e.ctrlKey || e.metaKey;
      if (mod) {
        switch (e.key.toLowerCase()) {
          case 'c': copy(); return true;
          case 'x': cut(); return true;
          case 'v': paste(); return true;
          case 'a': select({ r0: 0, c0: 0, r1: session.doc.rows - 1, c1: session.doc.cols - 1 }); return true;
          default: return false;
        }
      }
      if (e.altKey) {
        return false;
      }
      const e0 = ed.get();
      switch (e.key) {
        case 'ArrowUp': case 'ArrowDown': case 'ArrowLeft': case 'ArrowRight': {
          const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
          const from = e0.cursor ?? [0, 0];
          if (e.shiftKey) {
            const base = e0.selection ? [e0.selection.r0 === from[0] ? e0.selection.r1 : e0.selection.r0, e0.selection.c0 === from[1] ? e0.selection.c1 : e0.selection.c0] : from;
            moveCursor(d[0], d[1], true);
            const now = ed.get().cursor ?? from;
            select(rectOf(/** @type {[number, number]} */ (base), now));
          } else {
            ed.set({ selection: null });
            moveCursor(d[0], d[1]);
          }
          return true;
        }
        case 'Home': session.setCursor([e0.cursor?.[0] ?? 0, 0]); adoptCell(session, ed.get().cursor); return true;
        case 'End': session.setCursor([e0.cursor?.[0] ?? 0, session.doc.cols - 1]); adoptCell(session, ed.get().cursor); return true;
        case 'Enter':
          if (e0.cursor) {
            session.commit();
            session.setCursor([Math.min(session.doc.rows - 1, e0.cursor[0] + 1), e0.lineStart], false);
          }
          return true;
        case 'Escape':
          if (e0.selection) {
            ed.set({ selection: null });
          } else {
            view.stage.blur();
          }
          return true;
        case 'Backspace':
          if (e0.selection) {
            deleteRegion();
          } else if (e0.cursor && e0.cursor[1] > 0) {
            const [r, c] = e0.cursor;
            session.live({ type: 'cells', changes: [{ row: r, col: c - 1, glyph: spaceGlyph() }] });
            endGroupSoon();
            session.setCursor([r, c - 1], false);
          }
          return true;
        case 'Delete':
          if (e0.selection) {
            deleteRegion();
          } else if (e0.cursor) {
            session.apply({ type: 'cells', changes: [{ row: e0.cursor[0], col: e0.cursor[1], glyph: spaceGlyph() }] });
          }
          return true;
        default:
          if (e.key.length >= 1 && [...e.key].length === 1 && e0.cursor) {
            typeText(e.key);
            return true;
          }
          return false;
      }
    },

    overlay(g, geo) {
      const e = ed.get();
      const doc = session.doc;
      if (e.selection) {
        const s = e.selection;
        g.fillStyle = 'rgba(40,140,230,0.22)';
        g.strokeStyle = '#2a8cf0';
        g.lineWidth = 2;
        g.setLineDash([6, 4]);
        g.fillRect(s.c0 * geo.cw, s.r0 * geo.ch, (s.c1 - s.c0 + 1) * geo.cw, (s.r1 - s.r0 + 1) * geo.ch);
        g.strokeRect(s.c0 * geo.cw + 1, s.r0 * geo.ch + 1, (s.c1 - s.c0 + 1) * geo.cw - 2, (s.r1 - s.r0 + 1) * geo.ch - 2);
      }
      if (e.cursor) {
        const [r, c] = e.cursor;
        const size = doc.cells[r]?.[c]?.attr.size ?? 'normal';
        const w = (size === 'dw' || size === 'ds') && c < geo.cols - 1 ? 2 : 1;
        const h = (size === 'dh' || size === 'ds') && r < geo.rows - 1 ? 2 : 1;
        g.setLineDash([]);
        g.lineWidth = 3;
        g.strokeStyle = '#000';
        g.strokeRect(c * geo.cw + 1, r * geo.ch + 1, w * geo.cw - 2, h * geo.ch - 2);
        g.lineWidth = 1.5;
        g.strokeStyle = '#ffb000';
        g.strokeRect(c * geo.cw + 1, r * geo.ch + 1, w * geo.cw - 2, h * geo.ch - 2);
      }
    },
  };

  return Object.assign(tool, { typeText, copy, cut, copyText, paste, deleteRegion, select });
}
