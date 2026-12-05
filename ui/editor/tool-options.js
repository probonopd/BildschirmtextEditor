/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The options of the active tool, shown in the toolbar only while that tool is
 * active: what the rectangle fills with and which attributes the brush applies. What is
 * written (colors, size, styles, character set) is chosen in the format bar, not here.
 */

import { el } from '../dom.js';
import { t } from '../i18n.js';

/** @typedef {import('./session.js').Session} Session */

const BRUSH_KEYS = ['fg', 'bg', 'size', 'flash', 'lined', 'invert', 'conceal', 'box'];

/**
 * @param {Session} session
 * @returns {HTMLElement} the group to put into the toolbar
 */
export function createToolOptions(session) {
  const ed = session.ed;

  const rectFill = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': t('editor.attr.rectFillAria'), title: t('editor.attr.rectFillTitle') },
    el('option', { value: 'blank', text: t('editor.attr.rectBlank') }),
    el('option', { value: 'glyph', text: t('editor.attr.rectGlyph') })));
  rectFill.addEventListener('change', () => ed.set({ rectFill: /** @type {any} */ (rectFill.value) }));
  const rectOptions = el('div', { class: 'tool-group tool-options', role: 'group', 'aria-label': t('editor.attr.hRect') },
    el('span', { class: 'tool-options-label', text: t('editor.attr.hRect') }), rectFill);

  /** @type {Map<string, HTMLInputElement>} */
  const brushBoxes = new Map();
  const brushOptions = el('div', { class: 'tool-group tool-options', role: 'group', 'aria-label': t('editor.attr.hBrush') },
    el('span', { class: 'tool-options-label', text: t('editor.attr.hBrush') }));
  for (const key of BRUSH_KEYS) {
    const box = /** @type {HTMLInputElement} */ (el('input', { type: 'checkbox' }));
    box.addEventListener('change', () => ed.set({ brush: { ...ed.get().brush, [key]: box.checked } }));
    brushBoxes.set(key, box);
    brushOptions.append(el('label', { class: 'check' }, box, el('span', { text: t(`editor.attr.brush.${key}`) })));
  }

  const group = el('div', { class: 'tool-options-host' }, rectOptions, brushOptions);

  function refresh() {
    const e = ed.get();
    rectOptions.hidden = e.tool !== 'rect';
    brushOptions.hidden = e.tool !== 'brush';
    rectFill.value = e.rectFill;
    for (const [k, box] of brushBoxes) {
      box.checked = !!e.brush[k];
    }
  }
  ed.subscribe(refresh);
  refresh();
  return group;
}
