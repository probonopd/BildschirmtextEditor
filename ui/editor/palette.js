/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The color panel: where colors are edited, not chosen (the format bar chooses what
 * is written with). It shows the 32 entries of the color map, of which only 16-31 can be
 * redefined, and the lookup tables that give the dots of 4- and 16-color custom characters
 * their colors. Every editable entry has a pencil that opens an inline editor; the screen
 * and row backgrounds are set at the end.
 */

import { el } from '../dom.js';
import { icon } from '../icons.js';
import { rgbCss, rgbHex, parseRgbHex } from '../format.js';
import { t } from '../i18n.js';
import { createColorPopover } from './formatbar.js';
import { dclutOp, valueIndex } from './drcsmodel.js';

/** @typedef {import('./session.js').Session} Session */
/** @typedef {import('../../core/types').Rgb} Rgb */

export const TRANSPARENT = 8;
const FIRST_REDEFINABLE = 16;

/**
 * Paint a swatch with a color map entry; the transparent entry is shown as a checkerboard.
 * @param {HTMLElement} node
 * @param {import('../../core/types').PageDocument} doc
 * @param {number} index
 */
export function paintSwatch(node, doc, index) {
  node.classList.toggle('transparent', index === TRANSPARENT);
  node.style.background = index === TRANSPARENT ? '' : rgbCss(doc.colorMap[index] ?? [0, 0, 0]);
}

/** Rows of the color map with their meaning (reference 5.2). */
const GROUPS = [
  { from: 0, labelKey: 'editor.palette.group1' },
  { from: 8, labelKey: 'editor.palette.group2' },
  { from: 16, labelKey: 'editor.palette.group3' },
  { from: 24, labelKey: 'editor.palette.group4' },
];

/** The lookup tables of custom characters; the character depth in bits names each. */
const TABLES = /** @type {const} */ ([
  { bits: 2, titleKey: 'editor.palette.table4' },
  { bits: 4, titleKey: 'editor.palette.table16' },
]);

/**
 * @param {HTMLElement} root
 * @param {Session} session
 */
export function createPalette(root, session) {
  const ed = session.ed;

  /** What the inline editor works on, or null while it is closed.
   * @type {{kind: 'color', index: number} | {kind: 'entry', bits: 2 | 4, value: number} | null} */
  let editing = null;
  /** @type {HTMLButtonElement | null} */
  let editedButton = null;

  /** @type {Map<number, HTMLElement>} */
  const mapSwatches = new Map();
  /** @type {{bits: 2 | 4, value: number, swatch: HTMLElement}[]} */
  const entrySwatches = [];

  /**
   * @param {string} label accessible name of the pencil
   * @param {() => void} open
   * @returns {HTMLButtonElement}
   */
  function pencil(label, open) {
    const b = /** @type {HTMLButtonElement} */ (el('button', { class: 'btn small pal-pencil', type: 'button', title: label, 'aria-label': label }, icon('edit')));
    b.addEventListener('click', () => {
      editedButton = b;
      open();
    });
    return b;
  }

  // ---- color map ----------------------------------------------------------------------
  const grid = el('div', { class: 'palette' });
  for (const group of GROUPS) {
    grid.append(el('div', { class: 'palette-label', text: t(group.labelKey) }));
    const row = el('div', { class: 'palette-row' });
    for (let i = group.from; i < group.from + 8; i++) {
      const editable = i >= FIRST_REDEFINABLE;
      const sw = el('span', { class: editable ? 'pal-sw' : 'pal-sw fixed', 'data-i': i });
      mapSwatches.set(i, sw);
      row.append(el('div', { class: 'pal-cell' }, sw,
        editable ? pencil(t('editor.palette.editColor', { i }), () => openColor(i)) : el('span', { class: 'pal-fixed', text: String(i), title: t('editor.palette.fixed', { i }) })));
    }
    grid.append(row);
  }

  // ---- lookup tables of custom characters -----------------------------------------------
  const tables = el('div', { class: 'palette' });
  for (const table of TABLES) {
    tables.append(el('div', { class: 'palette-label', text: t(table.titleKey) }));
    const row = el('div', { class: 'palette-row' });
    for (let value = 0; value < 1 << table.bits; value++) {
      const swatch = el('span', { class: 'pal-sw' });
      entrySwatches.push({ bits: table.bits, value, swatch });
      row.append(el('div', { class: 'pal-cell' }, swatch,
        pencil(t('editor.palette.editEntry', { value: value.toString(16).toUpperCase(), colors: 1 << table.bits }), () => openEntry(table.bits, value))));
    }
    tables.append(row);
  }

  // ---- inline editor ----------------------------------------------------------------------
  const editor = el('div', { class: 'rgb-editor', hidden: true });
  const mapHost = el('div');
  const tableHost = el('div');
  const preview = el('span', { class: 'swatch big' });
  const heading = el('strong');
  const readout = el('code', { class: 'rgb-hex' });
  const hexField = /** @type {HTMLInputElement} */ (el('input', { type: 'text', class: 'hex-field', size: '8', maxlength: '7', spellcheck: false, 'aria-label': t('editor.palette.hexAria'), title: t('editor.palette.hexTitle') }));
  /** @type {HTMLInputElement[]} */
  const sliders = [];
  /** @type {HTMLElement[]} */
  const values = [];
  const sliderRows = ['R', 'G', 'B'].map((name, k) => {
    const slider = /** @type {HTMLInputElement} */ (el('input', { type: 'range', min: '0', max: '15', step: '1', 'aria-label': t('editor.palette.channelAria', { name }) }));
    slider.addEventListener('input', () => {
      if (editing?.kind !== 'color') {
        return;
      }
      const next = /** @type {Rgb} */ (sliders.map((s) => Number(s.value) * 17));
      session.live({ type: 'color', index: editing.index, rgb: next });
    });
    // One undo step per drag, not one per slider position.
    slider.addEventListener('change', () => session.commit());
    sliders.push(slider);
    const value = el('span', { class: 'slider-val' });
    values.push(value);
    return el('label', { class: 'slider-row' }, el('span', { text: name }), slider, value);
  });
  hexField.addEventListener('change', () => {
    const rgb = parseRgbHex(hexField.value);
    if (editing?.kind !== 'color') {
      return;
    }
    if (rgb) {
      session.apply({ type: 'color', index: editing.index, rgb });
    } else {
      session.say(t('editor.palette.hexInvalid'));
    }
    // The field has focus, so refresh() leaves it alone; show what the page now holds.
    hexField.value = rgbHex(session.doc.colorMap[editing.index]);
    refresh();
  });
  const colorBody = el('div', {},
    ...sliderRows,
    el('label', { class: 'row-gap' }, el('span', { text: t('editor.palette.hexLabel') }), hexField),
    readout,
    el('p', { class: 'hint', text: t('editor.palette.depthHint') }));

  const picker = createColorPopover(session, {
    label: t('editor.palette.entryAria'),
    getCurrent: () => {
      const e = editing;
      return e?.kind === 'entry' ? valueIndex(session.doc, e.bits, e.value) ?? 0 : 0;
    },
    onPick: (index) => {
      const e = editing;
      const op = e?.kind === 'entry' ? dclutOp(session.doc, e.bits, e.value, index) : null;
      if (op) {
        session.apply(op);
      }
    },
    inside: () => editor,
    onClose: (refocus) => close(refocus),
  });
  const entryBody = el('div', {}, picker.node, el('p', { class: 'hint', text: t('editor.palette.entryHint') }));

  const closeButton = el('button', { class: 'btn small', type: 'button', text: t('editor.palette.close'), onclick: () => close(true) });
  editor.append(el('div', { class: 'rgb-head' }, preview, heading, closeButton), colorBody, entryBody);
  editor.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !picker.isOpen()) {
      e.stopPropagation();
      close(true);
    }
  });

  /** @param {number} index */
  function openColor(index) {
    picker.close(false);
    editing = { kind: 'color', index };
    mapHost.append(editor);
    show();
  }

  /**
   * @param {2 | 4} bits
   * @param {number} value
   */
  function openEntry(bits, value) {
    editing = { kind: 'entry', bits, value };
    tableHost.append(editor);
    show();
    picker.open();
  }

  function show() {
    editor.hidden = false;
    refresh();
    if (editing?.kind === 'color') {
      sliders[0].focus();
    }
  }

  /** @param {boolean} refocus */
  function close(refocus) {
    if (!editing) {
      return;
    }
    editing = null;
    editor.hidden = true;
    session.commit();
    picker.close(false);
    if (refocus) {
      editedButton?.focus();
    }
  }

  // ---- backgrounds ----------------------------------------------------------------------------
  const screenSwatch = el('span', { class: 'swatch' });
  const rowSwatch = el('span', { class: 'swatch' });
  const setScreen = el('button', { class: 'btn small', type: 'button', text: t('editor.palette.setScreen'), title: t('editor.palette.setScreenTitle'), onclick: () => {
    session.apply({ type: 'screenBg', color: ed.get().bg });
  } });
  const setRow = el('button', { class: 'btn small', type: 'button', text: t('editor.palette.setRow'), title: t('editor.palette.setRowTitle'), onclick: () => {
    const cur = ed.get().cursor;
    if (cur) {
      session.apply({ type: 'rowBg', row: cur[0], color: ed.get().bg });
    }
  } });
  const clearRow = el('button', { class: 'btn small', type: 'button', text: t('editor.palette.clearRow'), title: t('editor.palette.clearRowTitle'), onclick: () => {
    const cur = ed.get().cursor;
    if (cur) {
      session.apply({ type: 'rowBg', row: cur[0], color: null });
    }
  } });

  root.append(
    el('p', { class: 'hint', text: t('editor.palette.hint') }),
    grid, mapHost,
    el('h4', { text: t('editor.palette.tables') }),
    el('p', { class: 'hint', text: t('editor.palette.tablesHint') }),
    tables, tableHost,
    el('h4', { text: t('editor.palette.backgrounds') }),
    el('div', { class: 'row-gap' }, el('span', { text: t('editor.palette.screen') }), screenSwatch, setScreen),
    el('div', { class: 'row-gap' }, el('span', { class: 'row-label', text: t('editor.palette.row') }), rowSwatch, setRow, clearRow));

  function refresh() {
    const doc = session.doc;
    const e = ed.get();
    for (const [i, sw] of mapSwatches) {
      paintSwatch(sw, doc, i);
      sw.title = i === TRANSPARENT ? t('editor.palette.transparent') : `${i}: ${rgbHex(doc.colorMap[i])}`;
    }
    for (const { bits, value, swatch } of entrySwatches) {
      const index = valueIndex(doc, bits, value) ?? 0;
      paintSwatch(swatch, doc, index);
      swatch.title = t('editor.palette.entryTitle', { value: value.toString(16).toUpperCase(), index });
    }
    const row = e.cursor?.[0];
    const rowColor = row === undefined ? null : doc.rowBg[row] ?? null;
    paintSwatch(rowSwatch, doc, rowColor ?? doc.screenBg);
    paintSwatch(screenSwatch, doc, doc.screenBg);
    root.querySelector('.row-label')?.replaceChildren(row === undefined ? t('editor.palette.rowNone') : t(rowColor === null ? 'editor.palette.rowNScreen' : 'editor.palette.rowN', { n: row + 1 }));
    setRow.toggleAttribute('disabled', row === undefined);
    clearRow.toggleAttribute('disabled', row === undefined || rowColor === null);

    if (!editing || editor.hidden) {
      return;
    }
    colorBody.hidden = editing.kind !== 'color';
    entryBody.hidden = editing.kind !== 'entry';
    if (editing.kind === 'color') {
      const c = doc.colorMap[editing.index];
      heading.textContent = t('editor.palette.colorHeading', { i: editing.index });
      preview.style.background = rgbCss(c);
      preview.classList.remove('transparent');
      sliders.forEach((s, k) => {
        s.value = String(Math.round(c[k] / 17));
        values[k].textContent = s.value;
      });
      if (document.activeElement !== hexField) {
        hexField.value = rgbHex(c);
      }
      readout.textContent = t('editor.palette.readout', { bits: c.map((v) => Math.round(v / 17)).join(', ') });
    } else {
      const index = valueIndex(doc, editing.bits, editing.value) ?? 0;
      heading.textContent = t('editor.palette.entryHeading', { value: editing.value.toString(16).toUpperCase(), colors: 1 << editing.bits, index });
      paintSwatch(preview, doc, index);
      picker.refresh();
    }
  }

  ed.subscribe(refresh);
  refresh();
}
