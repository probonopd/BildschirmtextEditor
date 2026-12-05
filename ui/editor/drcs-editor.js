/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The editor for custom characters (DRCS, "dynamically redefinable character set"):
 * the page defines its own glyphs and then writes them like text. Shows the code budget
 * and why some characters use two codes.
 */

import { el, clear } from '../dom.js';
import { rgbCss } from '../format.js';
import { t } from '../i18n.js';
import { linePixels } from './sextant-grid.js';
import { createColorPopover } from './formatbar.js';
import {
  DRCS_SIZES, DRCS_DEPTHS, DRCS_CODE_COUNT, drcsStep, blankDrcsGlyph, codeBudget, nextFreeCode, transformGlyph, cloneGlyph,
  floodFill, planConversion, valueIndex, dclutOp,
} from './drcsmodel.js';

/** @typedef {import('./session.js').Session} Session */
/** @typedef {import('../../core/types').DrcsGlyph} DrcsGlyph */
/** @typedef {import('../../core/types').DrcsSet} DrcsSet */

/** Offered set keys: repertory 1 or 2, final byte 0x40 or 0x41 (reference 3.9.6). */
const DEFAULT_KEYS = ['1/40', '1/41', '2/40', '2/41'];

/**
 * @param {Session} session
 * @returns {{edit: (key: string, code: number) => void, create: () => void}}
 */
export function createDrcsEditor(session) {
  const ed = session.ed;
  const dialog = /** @type {HTMLDialogElement} */ (el('dialog', { class: 'drcs-dialog', 'aria-label': t('editor.drcs.dialogAria') }));
  document.body.append(dialog);

  let code = 0x21;
  /** The value that the left button paints. */
  let color = 1;
  /** @type {'pencil' | 'fill' | 'pick'} */
  let tool = 'pencil';
  /** The value whose lookup table entry the popover edits. */
  let editingValue = 0;
  /** The character the conversion selects were last set for. */
  let convFor = '';

  const keySelect = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': t('editor.drcs.setAria'), title: t('editor.drcs.setTitle') }));
  const sizeSelect = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': t('editor.drcs.dotsAria') }));
  for (const s of DRCS_SIZES) {
    sizeSelect.append(el('option', { value: `${s.width}x${s.height}`, text: t(`editor.drcs.size.${s.size}`, { w: s.width, h: s.height }) }));
  }
  const depthSelect = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': t('editor.drcs.colorsAria') }));
  for (const d of DRCS_DEPTHS) {
    depthSelect.append(el('option', { value: String(d.bits), text: t('editor.drcs.colorCount', { colors: d.colors }) }));
  }
  const convSize = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': t('editor.drcs.convSizeAria') }));
  for (const s of DRCS_SIZES) {
    convSize.append(el('option', { value: `${s.width}x${s.height}`, text: t(`editor.drcs.size.${s.size}`, { w: s.width, h: s.height }) }));
  }
  const convDepth = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': t('editor.drcs.convDepthAria') }));
  for (const d of DRCS_DEPTHS) {
    convDepth.append(el('option', { value: String(d.bits), text: t('editor.drcs.colorCount', { colors: d.colors }) }));
  }
  const convOne = /** @type {HTMLButtonElement} */ (el('button', { class: 'btn small', type: 'button', text: t('editor.drcs.convOne'), title: t('editor.drcs.convOneTip') }));
  const convAll = /** @type {HTMLButtonElement} */ (el('button', { class: 'btn small', type: 'button', text: t('editor.drcs.convAll'), title: t('editor.drcs.convAllTip') }));
  const convNote = el('p', { class: 'hint' });
  const codes = el('div', { class: 'drcs-codes' });
  const grid = /** @type {HTMLCanvasElement} */ (el('canvas', { class: 'drcs-grid', tabindex: '0', title: t('editor.drcs.gridTitle'), 'aria-label': t('editor.drcs.gridAria') }));
  const colors = el('div', { class: 'drcs-colors' });
  const tableNote = el('p', { class: 'hint' });
  const colorPop = createColorPopover(session, {
    label: t('editor.drcs.popAria'),
    getCurrent: () => {
      const g = currentGlyph();
      return (g && valueIndex(session.doc, g.bits, editingValue)) || 0;
    },
    onPick: (index) => setTableEntry(editingValue, index),
    inside: () => palette,
    onClose: (refocus) => {
      if (refocus) {
        /** @type {HTMLElement | null} */ (colors.querySelector(`[data-edit="${editingValue}"]`))?.focus();
      }
    },
  });
  const palette = el('div', { class: 'drcs-palette' }, colors, colorPop.node);
  const budget = el('p', { class: 'hint' });
  const explain = el('p', { class: 'hint' });
  const g2d = /** @type {CanvasRenderingContext2D} */ (grid.getContext('2d'));

  /** @param {string} key */
  function setOf(key) {
    return session.doc.drcs[key];
  }

  /** The format that new characters of the current set get. @returns {{width: number, height: number, bits: number}} */
  function chosenFormat() {
    const [width, height] = sizeSelect.value.split('x').map(Number);
    return { width, height, bits: Number(depthSelect.value) };
  }

  function applyFormat() {
    const key = ed.get().drcsKey;
    const f = chosenFormat();
    const set = setOf(key);
    if (!set || set.width !== f.width || set.height !== f.height || set.bits !== f.bits) {
      session.apply({ type: 'drcsFormat', key, ...f });
    }
  }

  /** @returns {DrcsGlyph | null} */
  function currentGlyph() {
    return setOf(ed.get().drcsKey)?.glyphs[code] ?? null;
  }

  /**
   * Display color of a pixel value.
   * @param {number} bits
   * @param {number} v
   */
  function colorOfValue(bits, v) {
    const doc = session.doc;
    if (bits === 1) {
      return v ? '#f2f2f2' : '#1b1f2a';
    }
    const index = bits === 2 ? doc.dclut4[v] : doc.dclut16[v];
    return index === 8 ? '#1b1f2a' : rgbCss(doc.colorMap[index] ?? [0, 0, 0]);
  }

  function newCharacter() {
    applyFormat();
    const key = ed.get().drcsKey;
    const f = chosenFormat();
    const set = setOf(key);
    const free = nextFreeCode(set, drcsStep(f.width, f.height, f.bits));
    if (free === null) {
      session.say(t('editor.drcs.noFree'));
      return;
    }
    code = free;
    session.apply({ type: 'drcsGlyph', key, code, glyph: blankDrcsGlyph(f.width, f.height, f.bits) });
    // The Characters panel then shows the new character as the chosen one.
    ed.set({ glyph: { set: 'drcs', code, drcs: key } });
  }

  /** @param {DrcsGlyph} g */
  function put(g) {
    session.live({ type: 'drcsGlyph', key: ed.get().drcsKey, code, glyph: g });
  }

  /** @param {Parameters<typeof transformGlyph>[1]} how */
  function transform(how) {
    const g = currentGlyph();
    if (g) {
      session.apply({ type: 'drcsGlyph', key: ed.get().drcsKey, code, glyph: transformGlyph(g, how) });
    }
  }

  // ---- painting ---------------------------------------------------------------------
  let painting = false;
  /** @type {[number, number] | null} */
  let lastDot = null;

  /**
   * @param {DrcsGlyph} g
   * @param {PointerEvent} e
   * @returns {[number, number]}
   */
  function dotAt(g, e) {
    const box = grid.getBoundingClientRect();
    return [
      Math.max(0, Math.min(g.width - 1, Math.floor(((e.clientX - box.left) / box.width) * g.width))),
      Math.max(0, Math.min(g.height - 1, Math.floor(((e.clientY - box.top) / box.height) * g.height))),
    ];
  }

  /** @param {PointerEvent} e */
  function paintAt(e) {
    const g = currentGlyph();
    if (!g) {
      return;
    }
    const [x, y] = dotAt(g, e);
    const value = e.buttons === 2 || e.altKey ? 0 : color;
    // Interpolate so that a fast drag leaves no gaps between pointer events.
    const dots = lastDot ? linePixels(lastDot[0], lastDot[1], x, y) : [[x, y]];
    lastDot = [x, y];
    const next = cloneGlyph(g);
    let changed = false;
    for (const [dx, dy] of dots) {
      if (next.pixels[dy][dx] !== value) {
        next.pixels[dy][dx] = value;
        changed = true;
      }
    }
    if (changed) {
      put(next);
    }
  }
  grid.addEventListener('contextmenu', (e) => e.preventDefault());
  grid.addEventListener('pointerdown', (e) => {
    grid.focus();
    const g = currentGlyph();
    if (!g) {
      return;
    }
    if (tool === 'pick') {
      const [x, y] = dotAt(g, e);
      color = g.pixels[y][x];
      refresh();
      return;
    }
    if (tool === 'fill') {
      const [x, y] = dotAt(g, e);
      session.apply({ type: 'drcsGlyph', key: ed.get().drcsKey, code, glyph: floodFill(g, x, y, e.buttons === 2 || e.altKey ? 0 : color) });
      return;
    }
    painting = true;
    grid.setPointerCapture(e.pointerId);
    paintAt(e);
  });
  grid.addEventListener('pointermove', (e) => {
    if (painting) {
      paintAt(e);
    }
  });
  const stop = () => {
    painting = false;
    lastDot = null;
    session.commit();
  };
  grid.addEventListener('pointerup', stop);
  grid.addEventListener('pointercancel', stop);
  grid.addEventListener('keydown', (e) => {
    const g = currentGlyph();
    if (!g || e.ctrlKey || e.metaKey || e.altKey || !/^[0-9a-f]$/i.test(e.key)) {
      return;
    }
    const v = parseInt(e.key, 16);
    if (v < 1 << g.bits) {
      color = v;
      refresh();
      e.preventDefault();
    }
  });

  /**
   * Redefine what a value shows. The lookup table belongs to the page, not to the character,
   * so every character of that depth changes with it, in one undo step.
   *
   * @param {number} value
   * @param {number} index color map entry
   */
  function setTableEntry(value, index) {
    const g = currentGlyph();
    if (!g || g.bits === 1) {
      return;
    }
    const op = dclutOp(session.doc, g.bits, value, index);
    if (op) {
      session.apply(op);
    }
  }

  /** The format chosen for conversion. @returns {{width: number, height: number, bits: number}} */
  function convFormat() {
    const [width, height] = convSize.value.split('x').map(Number);
    return { width, height, bits: Number(convDepth.value) };
  }

  /** @returns {number[]} */
  function allCodes() {
    return Object.keys(setOf(ed.get().drcsKey)?.glyphs ?? {}).map(Number).sort((a, b) => a - b);
  }

  /**
   * @param {number[]} which
   * @param {boolean} wholeSet
   */
  function convert(which, wholeSet) {
    const plan = planConversion(session.doc, ed.get().drcsKey, which, convFormat(), wholeSet);
    if (!plan.ok) {
      session.say(planMessage(plan));
      return;
    }
    session.apply({ type: 'batch', ops: plan.ops });
    syncFormatControls();
  }

  /** @param {{reason: 'none' | 'budget', code?: number}} plan */
  function planMessage(plan) {
    return plan.reason === 'budget'
      ? t('editor.drcs.convBudget', { code: (plan.code ?? 0).toString(16).toUpperCase() })
      : t('editor.drcs.convNone');
  }
  convOne.addEventListener('click', () => convert([code], false));
  convAll.addEventListener('click', () => convert(allCodes(), true));
  convSize.addEventListener('change', refresh);
  convDepth.addEventListener('change', refresh);

  // ---- layout -----------------------------------------------------------------------
  /** @type {Map<string, HTMLButtonElement>} */
  const toolButtons = new Map();
  const drawTools = el('div', { class: 'drcs-tools', role: 'group', 'aria-label': t('editor.drcs.toolsAria') },
    ...['pencil', 'fill', 'pick'].map((id) => {
      const b = /** @type {HTMLButtonElement} */ (el('button', { class: 'btn small', type: 'button', text: t(`editor.drcs.tool.${id}`), title: t(`editor.drcs.tool.${id}.tip`), 'aria-pressed': String(id === tool) }));
      b.addEventListener('click', () => {
        tool = /** @type {typeof tool} */ (id);
        refresh();
        grid.focus();
      });
      toolButtons.set(id, b);
      return b;
    }));
  const tools = el('div', { class: 'drcs-tools' },
    ...['clear', 'invert', 'mirror-h', 'mirror-v', 'left', 'right', 'up', 'down'].map((how) => {
      const b = el('button', { class: 'btn small', type: 'button', text: t(`editor.drcs.t.${how}`), title: t(`editor.drcs.t.${how}.tip`) });
      b.addEventListener('click', () => transform(/** @type {any} */ (how)));
      return b;
    }));
  const remove = el('button', { class: 'btn small', type: 'button', text: t('editor.drcs.delete'), onclick: () => {
    session.apply({ type: 'drcsGlyph', key: ed.get().drcsKey, code, glyph: null });
  } });
  const useIt = el('button', { class: 'btn', type: 'button', text: t('editor.drcs.use'), title: t('editor.drcs.useTitle'), onclick: () => {
    ed.set({ glyph: { set: 'drcs', code, drcs: ed.get().drcsKey }, tool: 'stamp' });
    dialog.close();
  } });

  const body = el('div', { class: 'drcs-body' },
    el('div', { class: 'drcs-left' },
      el('div', { class: 'row-gap' }, el('label', {}, `${t('editor.drcs.setLabel')} `, keySelect)),
      el('div', { class: 'row-gap' }, el('label', {}, `${t('editor.drcs.dotsLabel')} `, sizeSelect), el('label', {}, `${t('editor.drcs.colorsLabel')} `, depthSelect)),
      el('p', { class: 'hint', text: t('editor.drcs.formatHint') }),
      codes,
      el('div', { class: 'row-gap' }, el('button', { class: 'btn small', type: 'button', text: t('editor.drcs.new'), onclick: newCharacter }), remove),
      budget, explain,
      el('div', { class: 'drcs-convert', role: 'group', 'aria-label': t('editor.drcs.convTitle') },
        el('strong', { text: t('editor.drcs.convTitle') }),
        el('div', { class: 'row-gap' }, convSize, convDepth),
        el('div', { class: 'row-gap' }, convOne, convAll),
        convNote)),
    el('div', { class: 'drcs-right' }, drawTools, grid, tableNote, palette, tools, el('div', { class: 'row-gap' }, useIt)));
  dialog.append(
    el('div', { class: 'dialog-head' }, el('h3', { text: t('editor.drcs.title') }), el('button', { class: 'btn small', type: 'button', text: t('editor.drcs.close'), onclick: () => dialog.close() })),
    body);

  keySelect.addEventListener('change', () => {
    ed.set({ drcsKey: keySelect.value });
    const set = setOf(keySelect.value);
    code = Number(Object.keys(set?.glyphs ?? {})[0] ?? 0x21);
    syncFormatControls();
    refresh();
  });
  sizeSelect.addEventListener('change', applyFormat);
  depthSelect.addEventListener('change', applyFormat);

  function syncFormatControls() {
    const set = setOf(ed.get().drcsKey);
    if (set) {
      sizeSelect.value = `${set.width}x${set.height}`;
      depthSelect.value = String(set.bits);
    }
  }

  /** @param {number} value */
  function openColorPop(value) {
    editingValue = value;
    colorPop.open();
  }

  function refresh() {
    if (!dialog.open) {
      return;
    }
    const key = ed.get().drcsKey;
    const keys = [...new Set([...DEFAULT_KEYS, ...Object.keys(session.doc.drcs)])].sort();
    clear(keySelect);
    for (const k of keys) {
      keySelect.append(el('option', { value: k, text: session.doc.drcs[k] ? k : t('editor.drcs.setEmpty', { key: k }) }));
    }
    keySelect.value = key;

    const set = setOf(key);
    const glyph = set?.glyphs[code] ?? null;
    clear(codes);
    if (set) {
      for (const c of Object.keys(set.glyphs).map(Number).sort((a, b) => a - b)) {
        const b = el('button', { class: 'btn small seg', type: 'button', text: c.toString(16).toUpperCase(), 'aria-pressed': String(c === code) });
        b.addEventListener('click', () => {
          code = c;
          refresh();
        });
        codes.append(b);
      }
    }
    if (!set || Object.keys(set.glyphs).length === 0) {
      codes.append(el('span', { class: 'hint', text: t('editor.drcs.noneYet') }));
    }

    // Budget and the reason for double codes.
    const used = set ? codeBudget(set).count : 0;
    budget.textContent = t('editor.drcs.budget', { used, total: DRCS_CODE_COUNT, key });
    if (glyph) {
      const step = drcsStep(glyph.width, glyph.height, glyph.bits);
      explain.textContent = step === 2
        ? t('editor.drcs.explainTwo', { width: glyph.width, bits: glyph.bits, height: glyph.height, code: code.toString(16).toUpperCase(), next: (code + 1).toString(16).toUpperCase() })
        : t('editor.drcs.explainOne', { width: glyph.width, bits: glyph.bits, total: glyph.width * glyph.bits });
    } else {
      explain.textContent = '';
    }

    // Pixel grid.
    grid.hidden = !glyph;
    if (glyph) {
      const zoom = Math.floor(240 / glyph.width);
      grid.width = glyph.width * zoom;
      grid.height = glyph.height * zoom;
      for (let y = 0; y < glyph.height; y++) {
        for (let x = 0; x < glyph.width; x++) {
          g2d.fillStyle = colorOfValue(glyph.bits, glyph.pixels[y][x]);
          g2d.fillRect(x * zoom, y * zoom, zoom, zoom);
        }
      }
      g2d.strokeStyle = 'rgba(128,128,128,0.5)';
      g2d.lineWidth = 1;
      g2d.beginPath();
      for (let x = 0; x <= glyph.width; x++) {
        g2d.moveTo(x * zoom + 0.5, 0);
        g2d.lineTo(x * zoom + 0.5, grid.height);
      }
      for (let y = 0; y <= glyph.height; y++) {
        g2d.moveTo(0, y * zoom + 0.5);
        g2d.lineTo(grid.width, y * zoom + 0.5);
      }
      g2d.stroke();
    }

    // Value choice with the color each value maps to; for multicolor characters the
    // entries of the page's lookup table can be redefined next to each value.
    clear(colors);
    for (const [id, b] of toolButtons) {
      b.setAttribute('aria-pressed', String(id === tool));
    }
    if (!glyph || glyph.bits === 1) {
      colorPop.close(false);
    }
    tableNote.textContent = !glyph ? '' : glyph.bits === 1 ? t('editor.drcs.table1')
      : t('editor.drcs.tableNote', { colors: 1 << glyph.bits, table: glyph.bits === 2 ? 'dclut4' : 'dclut16' });
    if (glyph) {
      const n = 1 << glyph.bits;
      if (color >= n) {
        color = 1;
      }
      for (let v = 0; v < n; v++) {
        const index = valueIndex(session.doc, glyph.bits, v);
        const sw = el('button', { class: 'pal-sw', type: 'button', 'aria-pressed': String(v === color), 'data-value': v,
          title: glyph.bits === 1 ? t(v ? 'editor.drcs.dotOn' : 'editor.drcs.dotOff')
            : t(glyph.bits === 2 ? 'editor.drcs.dotValue2' : 'editor.drcs.dotValue4', { v, index: index ?? '' }) + ` - ${t('editor.drcs.pickValueTip')}` });
        sw.style.background = colorOfValue(glyph.bits, v);
        sw.addEventListener('click', () => {
          color = v;
          refresh();
        });
        const cell = el('span', { class: 'drcs-val' }, sw);
        if (glyph.bits > 1) {
          sw.addEventListener('dblclick', () => openColorPop(v));
          const edit = el('button', { class: 'btn small drcs-edit', type: 'button', 'data-edit': v,
            title: t('editor.drcs.editTip', { v }), 'aria-label': t('editor.drcs.editTip', { v }) }, el('span', { class: 'caret', 'aria-hidden': 'true' }));
          edit.addEventListener('click', () => openColorPop(v));
          cell.append(edit);
        }
        cell.append(el('span', { class: 'drcs-val-n', text: v.toString(16).toUpperCase() }));
        colors.append(cell);
      }
    }
    colorPop.refresh();

    // Conversion: select the character's own format when another character is chosen, and
    // say beforehand whether it fits, so the buttons do not fail by surprise.
    const convKey = `${key}/${code}`;
    if (glyph && convFor !== convKey) {
      convFor = convKey;
      convSize.value = `${glyph.width}x${glyph.height}`;
      convDepth.value = String(glyph.bits);
    }
    const to = convFormat();
    const same = (/** @type {DrcsGlyph} */ g) => g.width === to.width && g.height === to.height && g.bits === to.bits;
    const planOne = planConversion(session.doc, key, [code], to, false);
    const planAll = planConversion(session.doc, key, allCodes(), to, true);
    convOne.disabled = !glyph || !planOne.ok || same(glyph);
    convAll.disabled = !planAll.ok || (allCodes().every((c) => same(/** @type {DrcsSet} */ (set).glyphs[c])) && set?.width === to.width && set?.height === to.height && set?.bits === to.bits);
    const warnings = [];
    if (glyph && !planOne.ok) {
      warnings.push(`${t('editor.drcs.convOne')}: ${planMessage(planOne)}`);
    }
    if (!planAll.ok && planAll.reason === 'budget') {
      warnings.push(`${t('editor.drcs.convAll')}: ${planMessage(planAll)}`);
    }
    convNote.textContent = warnings.length > 0 ? warnings.join(' ') : t('editor.drcs.convHint');
    convNote.classList.toggle('warn', warnings.length > 0);
    useIt.toggleAttribute('disabled', !glyph);
    remove.toggleAttribute('disabled', !glyph);
  }

  ed.subscribe((now, prev) => {
    if (now.rev !== prev.rev || now.drcsKey !== prev.drcsKey) {
      refresh();
    }
  });

  /** @param {string} key */
  function show(key) {
    ed.set({ drcsKey: key });
    syncFormatControls();
    dialog.showModal();
    refresh();
  }

  return {
    /**
     * Open the editor on a character.
     * @param {string} key
     * @param {number} character
     */
    edit(key, character) {
      code = character;
      show(key);
    },
    /** Open the editor on a new character of the set that is current. */
    create() {
      show(ed.get().drcsKey);
      newCharacter();
    },
  };
}
