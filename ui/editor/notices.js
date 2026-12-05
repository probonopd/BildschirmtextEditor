/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Dismissable notes at the top of the page, and a confirmation dialog.
 */

import { el } from '../dom.js';
import { t } from '../i18n.js';

/**
 * @param {string} text
 * @param {{label: string, run: () => void}[]} [actions] buttons; every action also dismisses the banner
 * @returns {() => void} dismiss
 */
export function showBanner(text, actions = []) {
  const host = document.getElementById('banners');
  if (!host) {
    return () => {};
  }
  // The same note can be asked for again (every switch to Edit mode, every byte edit); it is
  // shown once, so notes never pile up.
  const shown = Array.from(host.children).find((n) => n instanceof HTMLElement && n.dataset.text === text);
  if (shown) {
    return () => shown.remove();
  }
  const node = el('div', { class: 'banner', role: 'status', 'data-text': text }, el('span', { text }));
  const dismiss = () => node.remove();
  for (const a of actions) {
    node.append(el('button', { class: 'btn small', type: 'button', text: a.label, onclick: () => {
      a.run();
      dismiss();
    } }));
  }
  node.append(el('button', { class: 'btn small', type: 'button', text: t('editor.banner.dismiss'), onclick: dismiss }));
  host.append(node);
  return dismiss;
}

/**
 * @param {string} title
 * @param {string} message
 * @param {string} okLabel
 * @returns {Promise<boolean>}
 */
export function confirmDialog(title, message, okLabel) {
  return new Promise((resolve) => {
    const dialog = /** @type {HTMLDialogElement} */ (el('dialog', { class: 'confirm-dialog' }));
    let answer = false;
    dialog.append(
      el('h3', { text: title }),
      el('p', { text: message }),
      el('div', { class: 'row-gap' },
        el('button', { class: 'btn', type: 'button', text: okLabel, onclick: () => {
          answer = true;
          dialog.close();
        } }),
        el('button', { class: 'btn', type: 'button', text: t('editor.banner.cancel'), onclick: () => dialog.close() })));
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(answer);
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

/**
 * @typedef {object} FormField
 * @property {string} name
 * @property {string} label
 * @property {'text' | 'textarea' | 'select' | 'checkbox'} [type] default text
 * @property {string | boolean} [value]
 * @property {[string, string][]} [options] for select: [value, label]
 * @property {string} [hint]
 * @property {number} [rows] for textarea
 */

/**
 * A small form in a modal dialog. `check` may return an error message, which is shown in
 * the dialog and keeps it open, so the user can correct the input instead of retyping it.
 *
 * @param {string} title
 * @param {FormField[]} fields
 * @param {string} okLabel
 * @param {(values: Record<string, string | boolean>) => string | null} [check]
 * @returns {Promise<Record<string, string | boolean> | null>} null when cancelled
 */
export function formDialog(title, fields, okLabel, check) {
  return new Promise((resolve) => {
    const dialog = /** @type {HTMLDialogElement} */ (el('dialog', { class: 'confirm-dialog form-dialog' }));
    /** @type {Map<string, HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>} */
    const inputs = new Map();
    const form = el('form', { method: 'dialog' });
    for (const f of fields) {
      /** @type {HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement} */
      let input;
      if (f.type === 'textarea') {
        input = /** @type {HTMLTextAreaElement} */ (el('textarea', { rows: f.rows ?? 5, value: String(f.value ?? '') }));
      } else if (f.type === 'select') {
        input = /** @type {HTMLSelectElement} */ (el('select', {}, ...(f.options ?? []).map(([v, l]) => el('option', { value: v, text: l }))));
        input.value = String(f.value ?? '');
      } else if (f.type === 'checkbox') {
        input = /** @type {HTMLInputElement} */ (el('input', { type: 'checkbox', checked: !!f.value }));
      } else {
        input = /** @type {HTMLInputElement} */ (el('input', { type: 'text', value: String(f.value ?? '') }));
      }
      inputs.set(f.name, input);
      form.append(el('label', { class: 'form-row' }, el('span', { text: f.label }), input, f.hint ? el('small', { class: 'hint', text: f.hint }) : null));
    }
    const error = el('p', { class: 'form-error', role: 'alert' });
    const ok = el('button', { class: 'btn', type: 'submit', text: okLabel });
    form.append(error, el('div', { class: 'row-gap' }, ok, el('button', { class: 'btn', type: 'button', text: t('editor.banner.cancel'), onclick: () => dialog.close() })));
    /** @type {Record<string, string | boolean> | null} */
    let answer = null;
    form.addEventListener('submit', (e) => {
      /** @type {Record<string, string | boolean>} */
      const values = {};
      for (const f of fields) {
        const input = /** @type {HTMLInputElement} */ (inputs.get(f.name));
        values[f.name] = f.type === 'checkbox' ? input.checked : input.value;
      }
      const problem = check ? check(values) : null;
      if (problem) {
        e.preventDefault();
        error.textContent = problem;
        return;
      }
      answer = values;
    });
    dialog.append(el('h3', { text: title }), form);
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(answer);
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}
