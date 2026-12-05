/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The byte view: the token list with offsets, hex bytes, names and explanations.
 * Consecutive printable characters are shown as one text run. Every byte is shown (long units
 * wrap over several lines) and can be edited in place: the stream is then decoded anew.
 */

import { el, clear } from './dom.js';
import { t, pick, getLang } from './i18n.js';
import { detail, hex2, noteText, positionText } from './format.js';
import { viewState } from './model.js';
import { computeHighlight } from './highlight.js';
import { intentText, intentFinder } from './intent.js';
import { BYTES_PER_LINE, parseHexInput, splitLines, hexText, tokenRange } from './editor/byteedit.js';
import { ARRIVED_EVENT } from './stepper.js';

/** @typedef {import('./model.js').AppState} AppState */
/** @typedef {ReturnType<typeof import('./store.js').createStore<AppState>>} Store */

/**
 * What the byte view needs from the editor to change bytes.
 * @typedef {object} ByteActions
 * @property {(edit: {offset: number, remove: number, insert: Uint8Array}) => Promise<boolean>} apply
 *   replace, insert or delete bytes; resolves once the stream was decoded anew
 * @property {() => boolean} undo
 * @property {() => boolean} redo
 */

/** @typedef {{row: HTMLElement, area: HTMLTextAreaElement, kind: 'replace' | 'insert', holder: HTMLElement}} EditState */

/**
 * @param {HTMLElement} root
 * @param {Store} store
 * @param {ByteActions} [actions] without it the byte view is read-only
 */
export function createByteView(root, store, actions) {
  const list = el('div', { class: 'byte-list', role: 'list', 'aria-label': t('viewer.byteview.aria') });
  root.append(list);

  /** @type {Map<number, HTMLElement>} element showing each token (a text-run character or a row) */
  let tokenEls = new Map();
  /** @type {Map<number, HTMLElement>} */
  let rowEls = new Map();
  /** @type {number[]} */
  let hlTokens = [];
  /** @type {number[]} */
  let selTokens = [];
  let renderedStep = -1;
  /** @type {import('./model.js').Doc | null} */
  let renderedDoc = null;
  /** The bytes each row shows: where they start and how many. */
  /** @type {WeakMap<HTMLElement, {offset: number, length: number}>} */
  const ranges = new WeakMap();
  /**
   * The inline hex editor that is open, if any.
   * @type {EditState | null}
   */
  let editing = null;

  /** @param {AppState} app */
  function build(app) {
    clear(list);
    tokenEls = new Map();
    rowEls = new Map();
    hlTokens = [];
    selTokens = [];
    renderedStep = -1;
    editing = null;
    const doc = app.doc;
    if (!doc) {
      list.append(el('p', { class: 'hint pad', text: t('viewer.byteview.empty') }));
      return;
    }
    const frag = document.createDocumentFragment();
    const why = intentFinder(doc.intents);
    let i = 0;
    while (i < doc.tokens.length) {
      const tok = doc.tokens[i];
      if (isTextChar(tok)) {
        let j = i;
        while (j < doc.tokens.length && isTextChar(doc.tokens[j])) {
          j++;
        }
        frag.append(buildRun(doc, i, j, why));
        i = j;
        continue;
      }
      const entry = doc.entries[i];
      const raw = doc.bytes.subarray(tok.offset, tok.offset + tok.length);
      const row = el('div', { class: `tok cat-${entry.category}`, role: 'listitem', 'data-t': i, tabIndex: -1 },
        el('span', { class: 'off', text: String(tok.offset) }),
        hexCell(raw, tok.offset),
        el('span', { class: 'mn', text: entry.mnemonic || (tok.kind === 'char' ? 'CHR' : '?') }),
        el('span', { class: 'desc' },
          el('span', { class: 'name', text: pick(entry.name) }),
          detail(tok) || glyphNote(doc, i) ? el('span', { class: 'param', text: detail(tok) || glyphNote(doc, i) }) : null,
          el('span', { class: 'short', text: pick(entry.short) })),
        intentLine(why(tok.offset)),
        doc.traces[i]?.notes.length
          ? el('span', { class: 'notes' }, ...doc.traces[i].notes.map((n) => el('span', { class: 'note', text: noteText(n), title: t('viewer.byteview.noteTitle', { note: noteText(n) }) })))
          : null,
        actionButtons());
      ranges.set(row, tokenRange(doc.tokens, i));
      tokenEls.set(i, row);
      rowEls.set(i, row);
      frag.append(row);
      i++;
    }
    list.append(frag);
    renderedDoc = doc;
    // one tab stop for the whole list; the arrow keys move within it
    /** @type {HTMLElement | null} */ (list.querySelector('.tok'))?.setAttribute('tabindex', '0');
  }

  /**
   * All bytes of a unit, a fixed number per line. Continuation lines carry their offset so a
   * long unit (a DRCS definition has hundreds of bytes) can still be located.
   * @param {Uint8Array} raw
   * @param {number} offset
   */
  function hexCell(raw, offset) {
    const cell = el('span', { class: actions ? 'hex editable' : 'hex', title: actions ? t('viewer.byteview.editTitle') : null });
    fillHex(cell, raw, offset);
    return cell;
  }

  /**
   * @param {HTMLElement} cell
   * @param {Uint8Array} raw
   * @param {number} offset
   */
  function fillHex(cell, raw, offset) {
    clear(cell);
    for (const line of splitLines(raw)) {
      // One element per byte, so that a click can tell which byte to edit.
      /** @type {(Node | string)[]} */
      const bytes = [];
      Array.from(line.bytes).forEach((b, i) => {
        if (i > 0) {
          bytes.push(' ');
        }
        bytes.push(el('span', { class: 'hx-b', 'data-i': String(line.offset + i), text: hex2(b) }));
      });
      cell.append(el('span', { class: 'hx-line' },
        line.offset > 0 ? el('span', { class: 'hx-off', text: String(offset + line.offset) }) : null,
        ...bytes));
    }
  }

  /** Edit, insert and delete controls; shown on hover, selection and keyboard focus. */
  function actionButtons() {
    if (!actions) {
      return null;
    }
    return el('span', { class: 'acts' },
      el('button', { class: 'act', type: 'button', 'data-act': 'edit', text: 'Hex', title: t('viewer.byteview.edit'), 'aria-label': t('viewer.byteview.edit'), tabIndex: -1 }), // i18n-ok hex label
      el('button', { class: 'act', type: 'button', 'data-act': 'insert', text: '+', title: t('viewer.byteview.insert'), 'aria-label': t('viewer.byteview.insert'), tabIndex: -1 }),
      el('button', { class: 'act', type: 'button', 'data-act': 'delete', text: 'x', title: t('viewer.byteview.delete'), 'aria-label': t('viewer.byteview.delete'), tabIndex: -1 }));
  }

  /** @param {import('../core/types').Intent | null} intent */
  function intentLine(intent) {
    return intent ? el('span', { class: 'why', text: t('viewer.byteview.why', { text: intentText(intent) }) }) : null;
  }

  /**
   * @param {import('./model.js').Doc} doc
   * @param {number} from
   * @param {number} to exclusive
   * @param {(offset: number) => import('../core/types').Intent | null} why
   */
  function buildRun(doc, from, to, why) {
    const first = doc.tokens[from];
    const last = doc.tokens[to - 1];
    const raw = doc.bytes.subarray(first.offset, last.offset + last.length);
    const text = el('span', { class: 'run' });
    for (let k = from; k < to; k++) {
      const tok = /** @type {import('../core/types').CharToken} */ (doc.tokens[k]);
      const note = glyphNote(doc, k);
      // A character that landed in another set (mosaic, DRCS, G2) is not the letter it looks like.
      const span = el('span', { class: `ch${note && !note.startsWith('primary') ? ' ch-other' : ''}`, 'data-t': k, text: String.fromCharCode(tok.byte), title: [note, charWhy(why(tok.offset))].filter(Boolean).join(' - ') || null });
      tokenEls.set(k, span);
      text.append(span);
    }
    const row = el('div', { class: 'tok cat-text run-row', role: 'listitem', 'data-t': from, tabIndex: -1 },
      el('span', { class: 'off', text: String(first.offset) }),
      hexCell(raw, first.offset),
      el('span', { class: 'mn', text: 'TEXT' }), // i18n-ok mnemonic
      el('span', { class: 'desc' }, el('span', { class: 'name', text: t('viewer.characters', { count: to - from }) }), text, intentLine(why(first.offset))),
      actionButtons());
    ranges.set(row, tokenRange(doc.tokens, from, to));
    for (let k = from; k < to; k++) {
      rowEls.set(k, row);
    }
    return row;
  }

  /** @param {import('../core/types').Intent | null} intent */
  function charWhy(intent) {
    return intent && intent.row !== undefined && intent.col !== undefined ? positionText(intent.row, intent.col) : '';
  }

  /**
   * What a character token turned into on screen, e.g. "mosaic2 0x35".
   * @param {import('./model.js').Doc} doc
   * @param {number} i
   */
  function glyphNote(doc, i) {
    if (doc.tokens[i].kind !== 'char') {
      return '';
    }
    const first = doc.traces[i]?.cells[0];
    const glyph = first && doc.finalState.cells[first[0]]?.[first[1]];
    if (!glyph || glyph.glyphToken !== i) {
      return '';
    }
    return `${glyph.glyph.set} 0x${hex2(glyph.glyph.code)}`;
  }

  /** @param {import('../core/types').Token} tok */
  function isTextChar(tok) {
    return tok.kind === 'char' && tok.byte >= 0x20 && tok.byte < 0x7f;
  }

  /**
   * While playing, keep the arriving bytes in view, in step with the screen. Only the list
   * scrolls: scrollIntoView would also scroll the window and move the page out of sight.
   *
   * @param {HTMLElement} row
   */
  function followRow(row) {
    const box = root.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    if (r.bottom > box.bottom) {
      root.scrollTop += r.bottom - box.bottom;
    } else if (r.top < box.top) {
      root.scrollTop -= box.top - r.top;
    }
  }

  /** @param {AppState} app */
  function updateFuture(app) {
    const doc = app.doc;
    if (!doc) {
      return;
    }
    const lo = Math.min(renderedStep < 0 ? 0 : renderedStep, app.step);
    const hi = renderedStep < 0 ? doc.tokens.length : Math.max(renderedStep, app.step);
    for (let i = lo; i < hi; i++) {
      tokenEls.get(i)?.classList.toggle('future', i >= app.step);
      const row = rowEls.get(i);
      if (row && !row.classList.contains('run-row')) {
        row.classList.toggle('future', i >= app.step);
      }
    }
    // a run row is dimmed when all of its characters are in the future
    if (renderedStep < 0 || renderedStep !== app.step) {
      for (const row of new Set(rowEls.values())) {
        if (row.classList.contains('run-row')) {
          row.classList.toggle('future', Number(row.dataset.t) >= app.step);
        }
      }
    }
    tokenEls.get(renderedStep - 1)?.classList.remove('current');
    rowEls.get(renderedStep - 1)?.classList.remove('current');
    if (app.step > 0) {
      tokenEls.get(app.step - 1)?.classList.add('current');
      rowEls.get(app.step - 1)?.classList.add('current');
      const row = rowEls.get(app.step - 1);
      if (app.playing && row) {
        followRow(row);
      }
    }
    renderedStep = app.step;
  }

  /**
   * @param {number[]} previous
   * @param {Map<number, 'glyph' | 'attr'>} next
   * @param {string} prefix class prefix "hl" or "sel"
   * @returns {number[]}
   */
  function applyClasses(previous, next, prefix) {
    for (const i of previous) {
      const e = tokenEls.get(i);
      e?.classList.remove(`${prefix}-glyph`, `${prefix}-attr`);
      rowEls.get(i)?.classList.remove(prefix);
    }
    for (const [i, role] of next) {
      tokenEls.get(i)?.classList.add(`${prefix}-${role}`);
      rowEls.get(i)?.classList.add(prefix);
    }
    return Array.from(next.keys());
  }

  /** @param {AppState} app */
  function updateHighlights(app) {
    const s = viewState(app);
    if (!app.doc || !s) {
      return;
    }
    hlTokens = applyClasses(hlTokens, computeHighlight(app.doc, s, app.hoverCell, app.hoverToken).tokens, 'hl');
    selTokens = applyClasses(selTokens, computeHighlight(app.doc, s, app.selCell, app.selToken).tokens, 'sel');
  }

  /** @param {Event} e */
  function tokenAt(e) {
    const target = /** @type {HTMLElement} */ (e.target).closest('[data-t]');
    return target ? Number(/** @type {HTMLElement} */ (target).dataset.t) : null;
  }

  // ---- editing bytes in place ---------------------------------------------------------
  /** @param {EditState} e */
  function close(e) {
    if (e.kind === 'insert') {
      e.holder.remove();
    } else if (renderedDoc) {
      const range = ranges.get(e.row) ?? { offset: 0, length: 0 };
      fillHex(e.holder, renderedDoc.bytes.subarray(range.offset, range.offset + range.length), range.offset);
    }
  }

  function cancelEdit() {
    const e = editing;
    if (e) {
      // cleared first: removing the focused field fires blur, which must not apply anything
      editing = null;
      close(e);
    }
  }

  /** @param {HTMLTextAreaElement} area */
  function validate(area) {
    const parsed = parseHexInput(area.value);
    area.classList.toggle('invalid', parsed.error !== null);
    area.setAttribute('aria-invalid', String(parsed.error !== null));
    area.title = parsed.error ? t(parsed.error.code === 'odd' ? 'viewer.byteview.errOdd' : 'viewer.byteview.errChars', { text: parsed.error.text }) : t('viewer.byteview.editHint');
    return parsed;
  }

  /**
   * Apply an edit and keep the list where it was; the edited token stays selected.
   * @param {{offset: number, remove: number, insert: Uint8Array}} edit
   * @returns {Promise<boolean>}
   */
  async function run(edit) {
    if (!actions) {
      return false;
    }
    const top = root.scrollTop;
    const ok = await actions.apply(edit);
    root.scrollTop = top;
    const sel = store.get().selToken;
    const row = sel === null ? null : rowEls.get(sel);
    if (row) {
      row.focus({ preventScroll: true });
      row.scrollIntoView({ block: 'nearest' });
    }
    return ok;
  }

  /**
   * @param {HTMLElement} row
   * @param {'replace' | 'insert'} kind
   * @param {number} [byteIndex] byte within the token that was clicked; it is selected so
   *   that typing replaces just that byte
   */
  function startEdit(row, kind, byteIndex) {
    const range = ranges.get(row);
    if (!actions || !range || !renderedDoc) {
      return;
    }
    cancelEdit();
    const raw = renderedDoc.bytes.subarray(range.offset, range.offset + range.length);
    const area = /** @type {HTMLTextAreaElement} */ (el('textarea', {
      class: 'hex-edit', spellcheck: false, rows: Math.max(1, Math.ceil(raw.length / BYTES_PER_LINE)),
      'aria-label': t(kind === 'insert' ? 'viewer.byteview.insert' : 'viewer.byteview.edit'),
    }));
    area.value = kind === 'insert' ? '' : hexText(raw);
    /** @type {HTMLElement} */
    let holder;
    if (kind === 'insert') {
      holder = el('div', { class: 'tok ins-row' },
        el('span', { class: 'off', text: String(range.offset + range.length) }),
        el('span', { class: 'hex' }, area),
        el('span', { class: 'mn', text: '+' }),
        el('span', { class: 'desc hint', text: t('viewer.byteview.insertHint') }));
      row.after(holder);
    } else {
      holder = /** @type {HTMLElement} */ (row.querySelector('.hex'));
      clear(holder);
      holder.append(area);
    }
    /** @type {EditState} */
    const e = { row, area, kind, holder };
    editing = e;
    validate(area);
    area.addEventListener('input', () => {
      const parsed = validate(area);
      if (!parsed.error) {
        area.rows = Math.max(1, Math.ceil(parsed.bytes.length / BYTES_PER_LINE));
      }
    });
    area.addEventListener('keydown', async (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Escape') {
        ev.preventDefault();
        cancelEdit();
        row.focus({ preventScroll: true });
      } else if (ev.key === 'Enter' && !ev.shiftKey) {
        ev.preventDefault();
        await commit(e);
      }
    });
    area.addEventListener('blur', async () => {
      if (editing === e && !validate(area).error) {
        await commit(e);
      } else if (editing === e) {
        cancelEdit();
      }
    });
    area.focus();
    if (byteIndex !== undefined && kind === 'replace') {
      // Position of the byte in hexText(): BYTES_PER_LINE bytes per line, "XX " each, the
      // last one of a line followed by a newline instead of a space.
      const at = Math.floor(byteIndex / BYTES_PER_LINE) * BYTES_PER_LINE * 3 + (byteIndex % BYTES_PER_LINE) * 3;
      area.setSelectionRange(at, at + 2);
    } else {
      // Never select everything: a single byte of a long unit must be editable without
      // retyping the rest.
      area.setSelectionRange(0, 0);
    }
  }

  /**
   * @param {EditState} e
   * @returns {Promise<void>}
   */
  async function commit(e) {
    if (editing !== e) {
      return;
    }
    const parsed = validate(e.area);
    if (parsed.error) {
      return;
    }
    const range = ranges.get(e.row);
    const doc = renderedDoc;
    if (!range || !doc) {
      cancelEdit();
      return;
    }
    const same = e.kind === 'replace'
      && parsed.bytes.length === range.length
      && parsed.bytes.every((b, i) => b === doc.bytes[range.offset + i]);
    if (same || (e.kind === 'insert' && parsed.bytes.length === 0)) {
      cancelEdit();
      e.row.focus({ preventScroll: true });
      return;
    }
    editing = null;
    const edit = e.kind === 'insert'
      ? { offset: range.offset + range.length, remove: 0, insert: parsed.bytes }
      : { offset: range.offset, remove: range.length, insert: parsed.bytes };
    if (!(await run(edit))) {
      close(e);
    }
  }

  /** @param {HTMLElement} row */
  function deleteRow(row) {
    const range = ranges.get(row);
    if (range) {
      cancelEdit();
      run({ offset: range.offset, remove: range.length, insert: new Uint8Array() });
    }
  }

  list.addEventListener('pointerover', (e) => store.set({ hoverToken: tokenAt(e) }));
  list.addEventListener('pointerleave', () => store.set({ hoverToken: null }));
  list.addEventListener('click', (e) => {
    const target = /** @type {HTMLElement} */ (e.target);
    const token = tokenAt(e);
    if (token !== null) {
      store.set({ selToken: token, selCell: null });
    }
    const row = /** @type {HTMLElement | null} */ (target.closest('.tok[data-t]'));
    const act = /** @type {HTMLElement | null} */ (target.closest('[data-act]'))?.dataset.act;
    if (!row || !actions || target.closest('textarea')) {
      return;
    }
    if (act === 'edit' || (!act && target.closest('.hex'))) {
      const clicked = /** @type {HTMLElement | null} */ (target.closest('.hx-b'));
      startEdit(row, 'replace', clicked ? Number(clicked.dataset.i) : undefined);
    } else if (act === 'insert') {
      startEdit(row, 'insert');
    } else if (act === 'delete') {
      deleteRow(row);
    }
  });
  list.addEventListener('keydown', (e) => {
    const row = /** @type {HTMLElement} */ (e.target);
    if (!actions || !row.classList.contains('tok') || e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      startEdit(row, 'replace');
    } else if (e.key === 'Insert') {
      e.preventDefault();
      startEdit(row, 'insert');
    } else if (e.key === 'Delete') {
      e.preventDefault();
      deleteRow(row);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      let next = e.key === 'ArrowDown' ? row.nextElementSibling : row.previousElementSibling;
      while (next && !(/** @type {HTMLElement} */ (next)).dataset.t) {
        next = e.key === 'ArrowDown' ? next.nextElementSibling : next.previousElementSibling;
      }
      if (next) {
        store.set({ selToken: Number(/** @type {HTMLElement} */ (next).dataset.t), selCell: null });
        /** @type {HTMLElement} */ (next).focus();
      }
    }
  });

  /** The row whose bytes are arriving while playing in real time. */
  /** @type {HTMLElement | null} */
  let receiving = null;
  function stopReceiving() {
    if (receiving) {
      receiving.classList.remove('receiving');
      receiving.querySelectorAll('.hx-b.arrived').forEach((b) => b.classList.remove('arrived'));
      receiving = null;
    }
  }
  document.addEventListener(ARRIVED_EVENT, (e) => {
    const arrived = /** @type {CustomEvent<number | null>} */ (e).detail;
    const app = store.get();
    const row = arrived === null || !app.doc ? null : rowEls.get(app.step) ?? null;
    const range = row ? ranges.get(row) : undefined;
    if (!row || !range || arrived === null) {
      stopReceiving();
      return;
    }
    if (row !== receiving) {
      stopReceiving();
      receiving = row;
      row.classList.add('receiving');
    }
    const have = arrived - range.offset;
    row.querySelectorAll('.hx-b').forEach((b) => {
      b.classList.toggle('arrived', Number(/** @type {HTMLElement} */ (b).dataset.i) < have);
    });
    followRow(row);
  });

  store.subscribe((app, prev) => {
    if (app.doc !== prev.doc) {
      build(app);
    }
    if (app.doc !== prev.doc || app.step !== prev.step) {
      updateFuture(app);
      // a freshly loaded page stays scrolled to the top
      if (app.doc === prev.doc && app.step !== prev.step && app.step > 0) {
        const row = rowEls.get(app.step - 1);
        // keep the executing token visible without jumping the list while the user hovers it
        row?.scrollIntoView({ block: 'nearest' });
      }
    }
    updateHighlights(app);
    // Hovering a cell brings the bytes that made it into view; that is the point of the link.
    if (app.hoverCell !== prev.hoverCell && app.hoverCell && app.doc && !app.dragging) {
      const s = viewState(app);
      const token = s ? s.cells[app.hoverCell[0]][app.hoverCell[1]].glyphToken : -1;
      if (token >= 0) {
        rowEls.get(token)?.scrollIntoView({ block: 'nearest' });
      }
    }
    if (app.selToken !== prev.selToken && app.selToken !== null && app.hoverToken === null) {
      rowEls.get(app.selToken)?.scrollIntoView({ block: 'nearest' });
    }
  });

  build(store.get());

  return { get doc() { return renderedDoc; }, get lang() { return getLang(); } };
}
