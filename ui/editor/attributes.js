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
import { t } from '../i18n.js';

/** @typedef {import('./session.js').Session} Session */

/** @type {{value: string, labelKey: string, tipKey: string}[]} */
export const SIZES = ['normal', 'dh', 'dw', 'ds'].map((value) => ({ value, labelKey: `editor.attr.size.${value}`, tipKey: `editor.attr.size.${value}.tip` }));

/**
 * The control codes are not translated; the description is optional.
 * @type {{value: string, code: string, described: boolean}[]}
 */
export const FLASHES = [
  { value: 'steady', code: 'STD: 89', described: false },
  { value: 'normal', code: 'FSH: 88', described: true },
  { value: 'inverted', code: 'IVF: 9B 30 41', described: true },
  { value: 'reduced', code: 'RIF: 9B 31 41', described: true },
  { value: 'fast1', code: 'FF1: 9B 32 41', described: true },
  { value: 'fast2', code: 'FF2: 9B 33 41', described: false },
  { value: 'fast3', code: 'FF3: 9B 34 41', described: false },
];

/** @type {{key: 'lined' | 'invert' | 'conceal' | 'box', labelKey: string, tipKey: string}[]} */
const TOGGLES = /** @type {const} */ (['lined', 'invert', 'conceal', 'box']).map((key) => ({ key, labelKey: `editor.attr.toggle.${key}`, tipKey: `editor.attr.toggle.${key}.tip` }));

const BRUSH_KEYS = ['fg', 'bg', 'size', 'flash', 'lined', 'invert', 'conceal', 'box'];

/**
 * @param {HTMLElement} root
 * @param {Session} session
 */
export function createAttributes(root, session) {
  const ed = session.ed;

  /** @type {HTMLButtonElement[]} */
  const sizeButtons = SIZES.map((s) => {
    const b = /** @type {HTMLButtonElement} */ (el('button', { class: 'btn small seg', type: 'button', text: t(s.labelKey), title: t(s.tipKey), 'aria-pressed': 'false' }));
    b.addEventListener('click', () => ed.set({ size: /** @type {any} */ (s.value) }));
    return b;
  });

  const flash = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': t('editor.attr.flashAria'), title: t('editor.attr.flashTitle') }));
  for (const f of FLASHES) {
    const label = t(`editor.attr.flash.${f.value}`);
    flash.append(el('option', { value: f.value, text: `${label} (${f.code})`, title: f.described ? `${f.code} - ${t(`editor.attr.flash.${f.value}.tip`)}` : f.code }));
  }
  flash.addEventListener('change', () => ed.set({ flash: /** @type {any} */ (flash.value) }));

  /** @type {Map<string, HTMLInputElement>} */
  const toggles = new Map();
  const toggleRow = el('div', { class: 'toggle-row' });
  for (const toggle of TOGGLES) {
    const box = /** @type {HTMLInputElement} */ (el('input', { type: 'checkbox' }));
    box.addEventListener('change', () => ed.set({ [toggle.key]: box.checked }));
    toggles.set(toggle.key, box);
    toggleRow.append(el('label', { class: 'check', title: t(toggle.tipKey) }, box, el('span', { text: t(toggle.labelKey) })));
  }

  const rectFill = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': t('editor.attr.rectFillAria'), title: t('editor.attr.rectFillTitle') },
    el('option', { value: 'blank', text: t('editor.attr.rectBlank') }),
    el('option', { value: 'glyph', text: t('editor.attr.rectGlyph') })));
  rectFill.addEventListener('change', () => ed.set({ rectFill: /** @type {any} */ (rectFill.value) }));

  /** @type {Map<string, HTMLInputElement>} */
  const brushBoxes = new Map();
  const brushRow = el('div', { class: 'toggle-row' });
  for (const key of BRUSH_KEYS) {
    const box = /** @type {HTMLInputElement} */ (el('input', { type: 'checkbox' }));
    box.addEventListener('change', () => ed.set({ brush: { ...ed.get().brush, [key]: box.checked } }));
    brushBoxes.set(key, box);
    brushRow.append(el('label', { class: 'check' }, box, el('span', { text: t(`editor.attr.brush.${key}`) })));
  }

  root.append(
    el('h4', { text: t('editor.attr.hSize') }), el('div', { class: 'seg-row' }, ...sizeButtons),
    el('h4', { text: t('editor.attr.hFlash') }), flash,
    el('h4', { text: t('editor.attr.hOther') }), toggleRow,
    el('h4', { text: t('editor.attr.hRect') }), rectFill,
    el('h4', { text: t('editor.attr.hBrush') }), brushRow,
    el('p', { class: 'hint', text: t('editor.attr.hint') }));

  function refresh() {
    const e = ed.get();
    SIZES.forEach((s, i) => sizeButtons[i].setAttribute('aria-pressed', String(e.size === s.value)));
    flash.value = e.flash;
    for (const toggle of TOGGLES) {
      /** @type {HTMLInputElement} */ (toggles.get(toggle.key)).checked = e[toggle.key];
    }
    rectFill.value = e.rectFill;
    for (const [k, box] of brushBoxes) {
      box.checked = !!e.brush[k];
    }
  }
  ed.subscribe(refresh);
  refresh();
}
