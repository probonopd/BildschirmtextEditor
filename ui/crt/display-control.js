/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The "Display" selector next to the page toggles: preset and strength of the CRT look.
 */

import { el } from '../dom.js';
import { t } from '../i18n.js';
import { PRESETS } from './crt-math.js';
import { effectivePreset, loadDisplayChoice, saveDisplayChoice } from './display-choice.js';

/** @typedef {ReturnType<typeof import('../store.js').createStore<import('../model.js').AppState>>} Store */

/**
 * @param {HTMLElement} container
 * @param {Store} store
 */
export function createDisplayControl(container, store) {
  const saved = loadDisplayChoice();
  store.set({ display: saved.preset, displayStrength: saved.strength });

  const select = /** @type {HTMLSelectElement} */ (el('select', {
    'aria-label': t('display.label'),
    title: t('display.title'),
  }));
  for (const p of PRESETS) {
    select.append(el('option', { value: p.id, text: t(p.labelKey) }));
  }
  const slider = /** @type {HTMLInputElement} */ (el('input', {
    type: 'range', min: '0', max: '100', step: '5', 'aria-label': t('display.strength'), title: t('display.strength'),
  }));
  slider.className = 'display-strength';
  container.append(el('label', { class: 'display-pick' }, `${t('display.label')} `, select), slider);

  function sync() {
    const app = store.get();
    const editing = app.mode === 'edit' || app.mode === 'bytes';
    select.value = effectivePreset(app.mode, app.display);
    slider.value = String(app.displayStrength);
    select.disabled = editing;
    slider.disabled = editing || select.value === 'sharp';
    // Editing positions single dots, which a bent and blurred picture hides.
    select.title = editing ? t('display.editing') : t('display.title');
  }
  select.addEventListener('change', () => {
    store.set({ display: select.value });
    saveDisplayChoice(select.value, store.get().displayStrength);
  });
  slider.addEventListener('input', () => {
    store.set({ displayStrength: Number(slider.value) });
    saveDisplayChoice(store.get().display, Number(slider.value));
  });
  store.subscribe(sync);
  sync();
}
