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
import { t } from '../i18n.js';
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
    return { level: 'error', text: t('project.link.badKey') };
  }
  const to = resolveTarget(target);
  if (!/^[0-9]+[a-z]$/.test(to)) {
    return { level: 'error', text: t('project.link.notPageId') };
  }
  const page = project.pages[to];
  if (page) {
    return { level: 'ok', text: page.title };
  }
  return to.startsWith(project.base)
    ? { level: 'error', text: t('project.link.missing') }
    : { level: 'info', text: t('project.link.outside') };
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
    const keyInput = /** @type {HTMLInputElement} */ (el('input', { class: 'link-key', type: 'text', value: key, size: 3, 'aria-label': t('project.link.key'), title: t('project.link.key.title') }));
    const targetInput = /** @type {HTMLInputElement} */ (el('input', { class: 'link-target', type: 'text', value: target, list: 'link-targets', 'aria-label': t('project.link.target'), title: t('project.link.target.title') }));
    const apply = () => {
      if (!commit(key, keyInput.value.trim(), targetInput.value.trim())) {
        keyInput.classList.add('bad');
      }
    };
    keyInput.addEventListener('change', apply);
    targetInput.addEventListener('change', apply);
    table.append(el('div', { class: 'link-row' }, keyInput, el('span', { text: '→' }), targetInput,
      el('span', { class: `badge ${badge.level}`, text: badge.text, title: badge.text }),
      el('button', { class: 'btn small', type: 'button', text: '×', title: t('project.link.remove.title'), 'aria-label': t('project.link.remove'), onclick: () => commit(key, '', '') })));
  }

  const newKey = /** @type {HTMLInputElement} */ (el('input', { class: 'link-key', type: 'text', size: 5, placeholder: t('project.link.new.keyPlaceholder'), 'aria-label': t('project.link.new.key') }));
  const newTarget = /** @type {HTMLInputElement} */ (el('input', { class: 'link-target', type: 'text', list: 'link-targets', placeholder: t('project.link.new.targetPlaceholder'), 'aria-label': t('project.link.new.target') }));
  const add = () => {
    const k = newKey.value.trim();
    const target = newTarget.value.trim();
    if (k && target) {
      if (!commit('', k, target)) {
        newKey.classList.add('bad');
      }
    }
  };
  table.append(el('div', { class: 'link-row' }, newKey, el('span', { text: '→' }), newTarget,
    el('button', { class: 'btn small', type: 'button', text: t('project.link.add'), onclick: add })));
  root.append(datalist, table);
  if (entries.length === 0) {
    root.append(el('p', { class: 'hint', text: t('project.link.none') }));
  }
}
