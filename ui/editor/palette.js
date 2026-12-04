/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The color panel: the 32 entries of the color map, foreground and background
 * choice, an RGB editor for the redefinable entries, and the screen and row backgrounds.
 */

import { el } from '../dom.js';
import { rgbCss, rgbHex } from '../format.js';

/** @typedef {import('./session.js').Session} Session */

const TRANSPARENT = 8;

/** Rows of the palette with their meaning (reference 5.2). */
const GROUPS = [
  { from: 0, label: 'Table 1: the 8 basic colors (0-7)' },
  { from: 8, label: 'Table 2: half intensity (9-15); 8 is transparent: the screen or video shows through' },
  { from: 16, label: 'Table 3: redefinable (16-23); double-click to edit' },
  { from: 24, label: 'Table 4: redefinable (24-31); double-click to edit' },
];

/**
 * @param {HTMLElement} root
 * @param {Session} session
 */
export function createPalette(root, session) {
  const ed = session.ed;
  /** @type {HTMLElement[]} */
  const swatches = [];
  const editor = el('div', { class: 'rgb-editor', hidden: true });
  const info = el('div', { class: 'hint' });
  const screenSwatch = el('span', { class: 'swatch' });
  const rowSwatch = el('span', { class: 'swatch' });

  const grid = el('div', { class: 'palette' });
  for (const group of GROUPS) {
    grid.append(el('div', { class: 'palette-label', text: group.label }));
    const row = el('div', { class: 'palette-row' });
    for (let i = group.from; i < group.from + 8; i++) {
      const sw = el('button', { class: 'pal-sw', type: 'button', 'data-i': i, 'aria-label': `Color ${i}` });
      sw.addEventListener('click', () => ed.set({ fg: i }));
      sw.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        ed.set({ bg: i });
      });
      sw.addEventListener('dblclick', () => {
        if (i >= 16) {
          openEditor(i);
        } else {
          session.say(`Color ${i} is fixed: Btx pages can only redefine entries 16-31.`);
        }
      });
      swatches[i] = sw;
      row.append(sw);
    }
    grid.append(row);
  }

  /** @type {number} */
  let editing = -1;

  /** @param {number} index */
  function openEditor(index) {
    editing = index;
    const box = el('div');
    editor.replaceChildren(box);
    editor.hidden = false;
    const rgb = session.doc.colorMap[index];
    /** @type {HTMLInputElement[]} */
    const sliders = [];
    const readout = el('code', { class: 'rgb-hex' });
    const preview = el('span', { class: 'swatch big' });
    const refresh = () => {
      const c = session.doc.colorMap[index];
      readout.textContent = `${rgbHex(c)}  (4-bit: ${c.map((v) => Math.round(v / 17)).join(', ')})`;
      preview.style.background = rgbCss(c);
    };
    ['R', 'G', 'B'].forEach((name, k) => {
      const slider = /** @type {HTMLInputElement} */ (el('input', { type: 'range', min: '0', max: '15', step: '1', value: String(Math.round(rgb[k] / 17)), 'aria-label': `${name} (0-15)` }));
      slider.addEventListener('input', () => {
        const next = sliders.map((s) => Number(s.value) * 17);
        session.live({ type: 'color', index, rgb: /** @type {import('../../core/types').Rgb} */ (next) });
      });
      // One undo step per drag, not one per slider position.
      slider.addEventListener('change', () => session.commit());
      sliders.push(slider);
      box.append(el('label', { class: 'slider-row' }, el('span', { text: name }), slider, el('span', { class: 'slider-val', text: '' })));
    });
    box.prepend(el('div', { class: 'rgb-head' }, preview, el('strong', { text: `Color ${index}` }),
      el('button', { class: 'btn small', type: 'button', text: 'Close', onclick: () => { editing = -1; editor.hidden = true; } })));
    box.append(readout, el('p', { class: 'hint', text: 'Btx color definitions have 4 bits per channel (0-15), so there are 4096 colors; a page can redefine only these 16 entries.' }));
    refresh();
    ed.set({ fg: index });
    box.addEventListener('input', () => {
      box.querySelectorAll('.slider-val').forEach((v, k) => {
        v.textContent = String(sliders[k].value);
      });
      refresh();
    });
    box.querySelectorAll('.slider-val').forEach((v, k) => {
      v.textContent = String(sliders[k].value);
    });
  }

  const editBtn = el('button', { class: 'btn small', type: 'button', text: 'Edit color...', onclick: () => {
    const fg = ed.get().fg;
    if (fg >= 16) {
      openEditor(fg);
    }
  } });

  const setScreen = el('button', { class: 'btn small', type: 'button', text: 'Screen = background color', title: 'Sets the background of the whole screen to the chosen background color (full-screen attribute: ESC 23 20 + color)', onclick: () => {
    session.apply({ type: 'screenBg', color: ed.get().bg });
  } });
  const setRow = el('button', { class: 'btn small', type: 'button', text: 'Row = background color', title: 'Sets the background of the whole row of the text cursor (full-row attribute: ESC 23 21 + color)', onclick: () => {
    const cur = ed.get().cursor;
    if (cur) {
      session.apply({ type: 'rowBg', row: cur[0], color: ed.get().bg });
    }
  } });
  const clearRow = el('button', { class: 'btn small', type: 'button', text: 'Clear row', title: 'Removes the row background so the screen background shows again', onclick: () => {
    const cur = ed.get().cursor;
    if (cur) {
      session.apply({ type: 'rowBg', row: cur[0], color: null });
    }
  } });

  const chips = el('div', { class: 'fgbg' });
  const fgChip = el('span', { class: 'swatch big' });
  const bgChip = el('span', { class: 'swatch big' });
  chips.append(el('span', { text: 'Foreground' }), fgChip, el('span', { text: 'Background' }), bgChip, editBtn);

  root.append(chips, grid, editor,
    el('h4', { text: 'Backgrounds of the whole screen and of rows' }),
    el('div', { class: 'row-gap' }, el('span', { text: 'Screen' }), screenSwatch, setScreen),
    el('div', { class: 'row-gap' }, el('span', { class: 'row-label', text: 'Row' }), rowSwatch, setRow, clearRow),
    info);

  /** @param {HTMLElement} node @param {number} index */
  function paint(node, index) {
    node.classList.toggle('transparent', index === TRANSPARENT);
    node.style.background = index === TRANSPARENT ? '' : rgbCss(session.doc.colorMap[index] ?? [0, 0, 0]);
  }

  function refresh() {
    const e = ed.get();
    const doc = session.doc;
    swatches.forEach((sw, i) => {
      paint(sw, i);
      sw.classList.toggle('is-fg', e.fg === i);
      sw.classList.toggle('is-bg', e.bg === i);
      const c = doc.colorMap[i];
      sw.title = `${i}: ${i === TRANSPARENT ? 'transparent' : rgbHex(c)}${i >= 16 ? ' (redefinable)' : ''}\nLeft click: foreground. Right click: background.${i >= 16 ? ' Double-click: edit.' : ''}`;
    });
    paint(fgChip, e.fg);
    paint(bgChip, e.bg);
    paint(screenSwatch, doc.screenBg);
    const row = e.cursor?.[0];
    const rowColor = row === undefined ? null : doc.rowBg[row] ?? null;
    paint(rowSwatch, rowColor ?? doc.screenBg);
    root.querySelector('.row-label')?.replaceChildren(row === undefined ? 'Row (click a cell)' : `Row ${row + 1}${rowColor === null ? ' (uses screen)' : ''}`);
    setRow.toggleAttribute('disabled', row === undefined);
    clearRow.toggleAttribute('disabled', row === undefined || rowColor === null);
    editBtn.toggleAttribute('disabled', e.fg < 16);
    if (editing >= 0 && !editor.hidden) {
      const c = doc.colorMap[editing];
      const sliders = editor.querySelectorAll('input');
      sliders.forEach((s, k) => {
        s.value = String(Math.round(c[k] / 17));
      });
    }
    info.textContent = '';
  }

  ed.subscribe(refresh);
  refresh();
}
