/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Tiny i18n: flat key -> string dictionaries for English and German, {placeholder}
 * interpolation and a one/other plural rule. One setting drives the interface texts and the
 * catalog explanations. Switching the language reloads the page (see ui/main.js), so every
 * panel builds its texts once in the language that is active and no panel has to know how
 * to re-translate itself.
 */

import en from './i18n/en.js';
import de from './i18n/de.js';

/** @typedef {'en' | 'de'} Lang */

export const LANGUAGES = /** @type {{code: Lang, name: string}[]} */ ([
  { code: 'en', name: 'English' },
  { code: 'de', name: 'Deutsch' },
]);

export const STORAGE_KEY = 'btx-editor:lang';

/** @type {Record<Lang, Record<string, string>>} */
export const DICTIONARIES = { en, de };

/** @type {Lang | null} */
let current = null;

/**
 * The first browser language that we have a translation for wins. German variants (de-AT,
 * de-CH) count as German; anything else falls back to English.
 *
 * @param {string | null | undefined} saved the user's earlier choice
 * @param {readonly string[]} browserLanguages navigator.languages, most preferred first
 * @returns {Lang}
 */
export function detectLanguage(saved, browserLanguages) {
  if (saved === 'en' || saved === 'de') {
    return saved;
  }
  for (const tag of browserLanguages) {
    const primary = String(tag).toLowerCase().split('-')[0];
    if (primary === 'de') {
      return 'de';
    }
    if (primary === 'en') {
      return 'en';
    }
  }
  return 'en';
}

/** @returns {string | null} */
function readSaved() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    // Private window or blocked storage: the browser language decides.
    return null;
  }
}

/** @returns {Lang} */
export function getLang() {
  if (!current) {
    const langs = typeof navigator !== 'undefined' ? (navigator.languages?.length ? navigator.languages : [navigator.language ?? 'en']) : ['en'];
    current = detectLanguage(readSaved(), langs);
  }
  return current;
}

/**
 * @param {Lang} lang
 * @param {{persist?: boolean}} [options] persist: remember the choice in localStorage
 */
export function setLang(lang, { persist = false } = {}) {
  current = lang;
  if (persist) {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Without storage the choice only lasts until reload; nothing else to do.
    }
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
  }
}

/**
 * @param {string} template
 * @param {Record<string, string | number> | undefined} params
 */
function interpolate(template, params) {
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (whole, name) => (name in params ? String(params[name]) : whole));
}

/**
 * Translate a key. With a numeric `count` parameter the variants "key.one" and "key.other"
 * are used when the dictionary has them (English and German share the rule: exactly 1 is
 * singular).
 *
 * @param {string} key
 * @param {Record<string, string | number>} [params]
 * @returns {string}
 */
export function t(key, params) {
  const dict = DICTIONARIES[getLang()];
  let k = key;
  if (params && typeof params.count === 'number' && `${key}.one` in dict) {
    k = params.count === 1 ? `${key}.one` : `${key}.other`;
  }
  const text = dict[k];
  if (text === undefined) {
    // Shown verbatim so a missing key is visible at once; the parity test keeps this from happening.
    console.error(`i18n: missing key "${k}" for "${getLang()}"`);
    return k;
  }
  return interpolate(text, params);
}

/**
 * Text that goes onto a Btx page. Bildschirmtext was a German service, so its pages are
 * German whatever language the editor's interface uses.
 *
 * @param {string} key
 * @param {Record<string, string | number>} [params]
 * @returns {string}
 */
export function pageText(key, params) {
  const text = DICTIONARIES.de[key];
  if (text === undefined) {
    console.error(`i18n: missing key "${key}" for "de"`);
    return key;
  }
  return interpolate(text, params);
}

/**
 * Whether a key exists, for texts whose key is computed from data (error codes from core).
 *
 * @param {string} key
 * @returns {boolean}
 */
export function hasKey(key) {
  return key in DICTIONARIES[getLang()];
}

/**
 * Pick the current language from a text that carries both (the catalog's {en, de} objects).
 * @param {{en: string, de: string}} localized
 * @returns {string}
 */
export function pick(localized) {
  return localized[getLang()];
}

/**
 * Fill the static markup of index.html: data-i18n sets the text, data-i18n-title, -aria-label
 * and -placeholder set those attributes.
 * @param {ParentNode} [root]
 */
export function applyStatic(root = document) {
  for (const node of Array.from(root.querySelectorAll('[data-i18n]'))) {
    node.textContent = t(/** @type {string} */ (node.getAttribute('data-i18n')));
  }
  for (const attr of ['title', 'aria-label', 'placeholder']) {
    for (const node of Array.from(root.querySelectorAll(`[data-i18n-${attr}]`))) {
      node.setAttribute(attr, t(/** @type {string} */ (node.getAttribute(`data-i18n-${attr}`))));
    }
  }
}

/** Set <html lang> and translate the static markup; call once before the panels are built. */
export function initI18n() {
  setLang(getLang());
  applyStatic();
}
