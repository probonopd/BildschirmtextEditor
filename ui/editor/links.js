/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The link editor: which key leads to which page, for the page being edited
 * (doc.meta.links, where the bildschirmtext server keeps it), with validation badges.
 */

import { el, clear } from '../dom.js';
import { resolveTarget } from '../../core/project.js';

/** @typedef {import('../../core/types').Project} Project */

const KEY_PATTERN = /^(#|[0-9]{1,2})$/;

/**
 * What is wrong with one link, or null.
 *
 * @param {Project} project
 * @param {string} key
 * @param {string} target
 * @returns {{level: 'ok' | 'error' | 'info', text: string}}
 */
export function checkLink(project, key, target) {
  if (!KEY_PATTERN.test(key)) {
    return { level: 'error', text: 'key must be 0-99 or #' };
  }
  const to = resolveTarget(target);
  if (!/^[0-9]+[a-z]$/.test(to)) {
    return { level: 'error', text: 'not a page id' };
  }
  const page = project.pages[to];
  if (page) {
    return { level: 'ok', text: page.title };
  }
  return to.startsWith(project.base)
    ? { level: 'error', text: 'page does not exist' }
    : { level: 'info', text: 'outside this project' };
}

/**
 * @param {HTMLElement} root
 * @param {Project} project
 * @param {string} pageId
 * @param {(links: Record<string, string>) => void} setLinks
 */
export function renderLinkEditor(root, project, pageId, setLinks) {
  clear(root);
  const links = project.pages[pageId].doc.meta.links;
  const entries = Object.entries(links).sort(([a], [b]) => (a === '#' ? 1 : b === '#' ? -1 : Number(a) - Number(b)));
  const datalist = el('datalist', { id: 'link-targets' }, ...Object.entries(project.pages).map(([id, p]) => el('option', { value: id, text: p.title })));
  const table = el('div', { class: 'links' });

  /**
   * @param {string} oldKey
   * @param {string} newKey
   * @param {string} target
   */
  function commit(oldKey, newKey, target) {
    const next = { ...links };
    delete next[oldKey];
    if (newKey !== '' || target !== '') {
      if (newKey in next) {
        return false;
      }
      next[newKey] = target;
    }
    setLinks(next);
    return true;
  }

  for (const [key, target] of entries) {
    const badge = checkLink(project, key, target);
    const keyInput = /** @type {HTMLInputElement} */ (el('input', { class: 'link-key', type: 'text', value: key, size: 3, 'aria-label': 'Key', title: 'What the user types: 0-99 or #' }));
    const targetInput = /** @type {HTMLInputElement} */ (el('input', { class: 'link-target', type: 'text', value: target, list: 'link-targets', 'aria-label': 'Target page', title: 'Page id; a missing letter means a' }));
    const apply = () => {
      if (!commit(key, keyInput.value.trim(), targetInput.value.trim())) {
        keyInput.classList.add('bad');
      }
    };
    keyInput.addEventListener('change', apply);
    targetInput.addEventListener('change', apply);
    table.append(el('div', { class: 'link-row' }, keyInput, el('span', { text: '→' }), targetInput,
      el('span', { class: `badge ${badge.level}`, text: badge.text, title: badge.text }),
      el('button', { class: 'btn small', type: 'button', text: '×', title: 'Remove this link', 'aria-label': 'Remove link', onclick: () => commit(key, '', '') })));
  }

  const newKey = /** @type {HTMLInputElement} */ (el('input', { class: 'link-key', type: 'text', size: 3, placeholder: 'key', 'aria-label': 'New key' }));
  const newTarget = /** @type {HTMLInputElement} */ (el('input', { class: 'link-target', type: 'text', list: 'link-targets', placeholder: 'page id', 'aria-label': 'New target' }));
  const add = () => {
    const k = newKey.value.trim();
    const t = newTarget.value.trim();
    if (k && t) {
      if (!commit('', k, t)) {
        newKey.classList.add('bad');
      }
    }
  };
  table.append(el('div', { class: 'link-row' }, newKey, el('span', { text: '→' }), newTarget,
    el('button', { class: 'btn small', type: 'button', text: 'Add', onclick: add })));
  root.append(datalist, table);
  if (entries.length === 0) {
    root.append(el('p', { class: 'hint', text: 'No links yet. A menu choice or "#" (next page) is a key with a target page.' }));
  }
}
