/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The formatting part of the edit toolbar, like a word processor's: text and
 * background color, size, flash, lined, invert, conceal and character set. It shows the
 * attributes of the editor state (which follow the text cursor) and changes them through
 * applyFormat(), so the side panels stay in sync and a selection is formatted in one step.
 */

import { el } from '../dom.js';
import { t } from '../i18n.js';
import { rgbHex } from '../format.js';
import { SIZES, FLASHES } from './attributes.js';
import { paintSwatch, TRANSPARENT } from './palette.js';
import { applyFormat, firstGlyphOf } from './formatting.js';

/** @typedef {import('./session.js').Session} Session */

const COLOR_COUNT = 32;
const COLUMNS = 8;
const CHARSETS = ['primary', 'mosaic2', 'supplementary', 'mosaic3', 'drcs'];
const STYLES = /** @type {const} */ (['lined', 'invert', 'conceal']);

/**
 * A swatch button that opens a popover with the color map, like a word processor's text
 * color button.
 *
 * @param {Session} session
 * @param {'fg' | 'bg'} key
 * @returns {{node: HTMLElement, refresh: () => void}}
 */
function colorControl(session, key) {
  const ed = session.ed;
  const chip = el('span', { class: 'swatch big' });
  const button = /** @type {HTMLButtonElement} */ (el('button', {
    class: 'btn color-btn',
    type: 'button',
    title: t(`editor.bar.${key}.title`),
    'aria-label': t(`editor.bar.${key}.title`),
    'aria-haspopup': 'true',
    'aria-expanded': 'false',
  }, el('span', { text: t(`editor.bar.${key}.label`) }), chip, el('span', { class: 'caret', 'aria-hidden': 'true' })));
  /** @type {HTMLButtonElement[]} */
  const swatches = [];
  const pop = el('div', { class: 'color-pop', role: 'group', 'aria-label': t(`editor.bar.${key}.title`), hidden: true });
  for (let i = 0; i < COLOR_COUNT; i++) {
    const sw = /** @type {HTMLButtonElement} */ (el('button', { class: 'pal-sw', type: 'button', 'aria-label': t('editor.palette.colorAria', { i }), 'aria-pressed': 'false' }));
    sw.addEventListener('click', () => {
      applyFormat(session, { [key]: i });
      close(true);
    });
    swatches.push(sw);
    pop.append(sw);
  }
  const node = el('div', { class: 'color-ctl' }, button, pop);

  /** @param {boolean} refocus */
  function close(refocus) {
    pop.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside, true);
    if (refocus) {
      button.focus();
    }
  }

  /** @param {Event} e */
  function outside(e) {
    if (!node.contains(/** @type {Node} */ (e.target))) {
      close(false);
    }
  }

  function open() {
    pop.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', outside, true);
    refresh();
    swatches[ed.get()[key]].focus();
  }

  button.addEventListener('click', () => {
    if (pop.hidden) {
      open();
    } else {
      close(true);
    }
  });
  pop.addEventListener('keydown', (e) => {
    const at = swatches.indexOf(/** @type {HTMLButtonElement} */ (document.activeElement));
    /** @type {Record<string, number>} */
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNS, ArrowDown: COLUMNS };
    if (e.key === 'Escape') {
      close(true);
    } else if (e.key in step && at >= 0) {
      swatches[Math.max(0, Math.min(COLOR_COUNT - 1, at + step[e.key]))].focus();
    } else if (e.key === 'Home') {
      swatches[0].focus();
    } else if (e.key === 'End') {
      swatches[COLOR_COUNT - 1].focus();
    } else {
      return;
    }
    e.preventDefault();
  });

  function refresh() {
    const current = ed.get()[key];
    paintSwatch(chip, session.doc, current);
    if (pop.hidden) {
      return;
    }
    swatches.forEach((sw, i) => {
      paintSwatch(sw, session.doc, i);
      sw.setAttribute('aria-pressed', String(i === current));
      sw.title = i === TRANSPARENT ? t('editor.palette.transparent') : `${i}: ${rgbHex(session.doc.colorMap[i])}`;
    });
  }
  return { node, refresh };
}

/**
 * @param {Session} session
 * @returns {HTMLElement} the group to put into the toolbar
 */
export function createFormatBar(session) {
  const ed = session.ed;
  const fg = colorControl(session, 'fg');
  const bg = colorControl(session, 'bg');

  const size = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': t('editor.bar.size'), title: t('editor.bar.size') },
    ...SIZES.map((s) => el('option', { value: s.value, text: t(s.labelKey), title: t(s.tipKey) }))));
  size.addEventListener('change', () => applyFormat(session, { size: /** @type {any} */ (size.value) }));

  // The toggle needs a kind to switch back to after "steady"; the menu is the only place it is chosen.
  let flashKind = /** @type {import('../../core/types').Flash} */ ('normal');
  const flashToggle = /** @type {HTMLButtonElement} */ (el('button', { class: 'btn', type: 'button', text: t('editor.attr.flash.normal'), title: t('editor.bar.flashTitle'), 'aria-pressed': 'false' }));
  flashToggle.addEventListener('click', () => applyFormat(session, { flash: ed.get().flash === 'steady' ? flashKind : 'steady' }));
  const flashMenu = /** @type {HTMLSelectElement} */ (el('select', { class: 'flash-menu', 'aria-label': t('editor.attr.flashAria'), title: t('editor.attr.flashTitle') },
    ...FLASHES.filter((f) => f.value !== 'steady').map((f) => el('option', { value: f.value, text: t(`editor.attr.flash.${f.value}`), title: f.code }))));
  flashMenu.addEventListener('change', () => applyFormat(session, { flash: /** @type {any} */ (flashMenu.value) }));

  /** @type {Map<string, HTMLButtonElement>} */
  const styleButtons = new Map();
  for (const key of STYLES) {
    const b = /** @type {HTMLButtonElement} */ (el('button', { class: 'btn', type: 'button', text: t(`editor.attr.toggle.${key}`), title: t(`editor.attr.toggle.${key}.tip`), 'aria-pressed': 'false' }));
    b.addEventListener('click', () => applyFormat(session, { [key]: !ed.get()[key] }));
    styleButtons.set(key, b);
  }

  const charset = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': t('editor.bar.charset'), title: t('editor.bar.charsetTitle') },
    ...CHARSETS.map((id) => el('option', { value: id, text: t(`editor.picker.tab.${id}`), title: t(`editor.picker.tab.${id}.tip`) }))));
  charset.addEventListener('change', () => {
    const glyph = firstGlyphOf(session.doc, charset.value);
    if (glyph) {
      ed.set({ glyph });
    }
  });

  const group = el('div', { class: 'tool-group format-bar', role: 'toolbar', 'aria-label': t('editor.bar.aria') },
    fg.node, bg.node, size,
    flashToggle, flashMenu, ...styleButtons.values(),
    charset);

  function refresh() {
    const e = ed.get();
    fg.refresh();
    bg.refresh();
    size.value = e.size;
    if (e.flash !== 'steady') {
      flashKind = e.flash;
    }
    flashToggle.setAttribute('aria-pressed', String(e.flash !== 'steady'));
    flashMenu.value = flashKind;
    for (const [key, b] of styleButtons) {
      b.setAttribute('aria-pressed', String(e[/** @type {typeof STYLES[number]} */ (key)]));
    }
    charset.value = e.glyph.set;
    /** @type {HTMLOptionElement} */ (charset.querySelector('option[value="drcs"]')).disabled = firstGlyphOf(session.doc, 'drcs') === null && e.glyph.set !== 'drcs';
  }
  ed.subscribe(refresh);
  session.onChange(refresh);
  refresh();
  return group;
}
