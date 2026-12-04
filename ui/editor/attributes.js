/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The attribute panel: size, flash, lining, invert, conceal and box, with tooltips
 * that give the control codes the encoder will send (parallel mode), and the options of
 * the brush and rectangle tools.
 */

import { el } from '../dom.js';

/** @typedef {import('./session.js').Session} Session */

/** @type {{value: string, label: string, tip: string}[]} */
const SIZES = [
  { value: 'normal', label: 'Normal', tip: 'Normal size: 8C (NSZ). One cell.' },
  { value: 'dh', label: 'Double height', tip: 'Double height: 8D (DBH). Covers the cell below, so keep the row below free: whatever is there is hidden. Parallel mode draws it upward from the cursor, the editor stores the upper cell as origin.' },
  { value: 'dw', label: 'Double width', tip: 'Double width: 8E (DBW). Covers the next cell to the right; the cursor advances two columns.' },
  { value: 'ds', label: 'Double size', tip: 'Double size: 8F (DBS). Covers a block of 2 x 2 cells.' },
];

/** @type {{value: string, label: string, tip: string}[]} */
const FLASHES = [
  { value: 'steady', label: 'Steady', tip: 'STD: 89' },
  { value: 'normal', label: 'Flash', tip: 'FSH: 88 - 1 Hz, 50% on' },
  { value: 'inverted', label: 'Inverted flash', tip: 'IVF: 9B 30 41 - the opposite phase of normal flash' },
  { value: 'reduced', label: 'Reduced intensity flash', tip: 'RIF: 9B 31 41 - alternates with the paired color of the other table' },
  { value: 'fast1', label: 'Fast flash, phase 1', tip: 'FF1: 9B 32 41 - 2 Hz, on for the first third' },
  { value: 'fast2', label: 'Fast flash, phase 2', tip: 'FF2: 9B 33 41' },
  { value: 'fast3', label: 'Fast flash, phase 3', tip: 'FF3: 9B 34 41' },
];

/** @type {{key: 'lined' | 'invert' | 'conceal' | 'box', label: string, tip: string}[]} */
const TOGGLES = [
  { key: 'lined', label: 'Lined', tip: 'Underline for text: 9A (STL) on, 99 (SPL) off. Mosaics use the separated form instead: blocks with a gap on the left and bottom.' },
  { key: 'invert', label: 'Invert', tip: 'Swap foreground and background: 9D (IPO) on, 9C (NPO) off. Parallel mode only.' },
  { key: 'conceal', label: 'Conceal', tip: 'Hide the character until the user reveals it: 98 (CDY) on, 9F (STC) off.' },
  { key: 'box', label: 'Box', tip: 'Window: the cell shows video instead of the screen background. 8B (SBX) start, 8A (EBX) end.' },
];

const BRUSH_LABELS = /** @type {Record<string, string>} */ ({
  fg: 'Foreground', bg: 'Background', size: 'Size', flash: 'Flash', lined: 'Lined', invert: 'Invert', conceal: 'Conceal', box: 'Box',
});

/**
 * @param {HTMLElement} root
 * @param {Session} session
 */
export function createAttributes(root, session) {
  const ed = session.ed;

  /** @type {HTMLButtonElement[]} */
  const sizeButtons = SIZES.map((s) => {
    const b = /** @type {HTMLButtonElement} */ (el('button', { class: 'btn small seg', type: 'button', text: s.label, title: s.tip, 'aria-pressed': 'false' }));
    b.addEventListener('click', () => ed.set({ size: /** @type {any} */ (s.value) }));
    return b;
  });

  const flash = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': 'Flash', title: 'Flash mode' }));
  for (const f of FLASHES) {
    flash.append(el('option', { value: f.value, text: `${f.label} (${f.tip.split(' - ')[0]})`, title: f.tip }));
  }
  flash.addEventListener('change', () => ed.set({ flash: /** @type {any} */ (flash.value) }));

  /** @type {Map<string, HTMLInputElement>} */
  const toggles = new Map();
  const toggleRow = el('div', { class: 'toggle-row' });
  for (const t of TOGGLES) {
    const box = /** @type {HTMLInputElement} */ (el('input', { type: 'checkbox' }));
    box.addEventListener('change', () => ed.set({ [t.key]: box.checked }));
    toggles.set(t.key, box);
    toggleRow.append(el('label', { class: 'check', title: t.tip }, box, el('span', { text: t.label })));
  }

  const rectFill = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': 'Rectangle fill', title: 'What the rectangle tool fills with' },
    el('option', { value: 'blank', text: 'blanks in the background color' }),
    el('option', { value: 'glyph', text: 'the chosen glyph' })));
  rectFill.addEventListener('change', () => ed.set({ rectFill: /** @type {any} */ (rectFill.value) }));

  /** @type {Map<string, HTMLInputElement>} */
  const brushBoxes = new Map();
  const brushRow = el('div', { class: 'toggle-row' });
  for (const key of Object.keys(BRUSH_LABELS)) {
    const box = /** @type {HTMLInputElement} */ (el('input', { type: 'checkbox' }));
    box.addEventListener('change', () => ed.set({ brush: { ...ed.get().brush, [key]: box.checked } }));
    brushBoxes.set(key, box);
    brushRow.append(el('label', { class: 'check' }, box, el('span', { text: BRUSH_LABELS[key] })));
  }

  root.append(
    el('h4', { text: 'Size' }), el('div', { class: 'seg-row' }, ...sizeButtons),
    el('h4', { text: 'Flash' }), flash,
    el('h4', { text: 'Other attributes' }), toggleRow,
    el('h4', { text: 'Rectangle tool fills with' }), rectFill,
    el('h4', { text: 'Brush tool applies' }), brushRow,
    el('p', { class: 'hint', text: 'Attributes are sent in parallel mode: one control per change, and the control takes no cell. Hover an option to see its code.' }));

  function refresh() {
    const e = ed.get();
    SIZES.forEach((s, i) => sizeButtons[i].setAttribute('aria-pressed', String(e.size === s.value)));
    flash.value = e.flash;
    for (const t of TOGGLES) {
      /** @type {HTMLInputElement} */ (toggles.get(t.key)).checked = e[t.key];
    }
    rectFill.value = e.rectFill;
    for (const [k, box] of brushBoxes) {
      box.checked = !!e.brush[k];
    }
  }
  ed.subscribe(refresh);
  refresh();
}
