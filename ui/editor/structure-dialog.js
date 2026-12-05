/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file "Build offering structure": the options of core/autostructure.js in a dialog, with
 * the list of planned changes shown live before anything is applied.
 */

import { el, clear } from '../dom.js';
import { t } from '../i18n.js';
import { errorText } from './core-text.js';

/** @typedef {import('./project.js').ProjectController} ProjectController */
/** @typedef {import('../../core/autostructure.js').StructureChange} StructureChange */
/** @typedef {import('../../core/autostructure.js').StructureOptions} StructureOptions */

/**
 * The changes as readable lines; the many links of one kind become one line.
 *
 * @param {StructureChange[]} changes
 * @returns {string[]}
 */
export function describeChanges(changes) {
  const role = (/** @type {string | undefined} */ r) => t(`project.structure.role.${r ?? 'start'}`);
  const back = changes.filter((c) => c.type === 'link' && c.key === '0').length;
  const next = changes.filter((c) => c.type === 'link' && c.key === '#').length;
  /** @type {string[]} */
  const lines = [];
  for (const c of changes) {
    const params = { page: c.page ?? '', to: c.to ?? '', key: c.key ?? '', title: c.title ?? '', role: role(c.role) };
    if (c.type === 'link') {
      if (c.key !== '0' && c.key !== '#') {
        lines.push(t('project.structure.change.link.other', params));
      }
    } else if (c.type === 'note') {
      lines.push(t(`project.structure.change.note.${c.code}`, params));
    } else {
      lines.push(t(`project.structure.change.${c.type}`, params));
    }
  }
  if (back > 0) {
    lines.push(t('project.structure.change.link.back', { count: back }));
  }
  if (next > 0) {
    lines.push(t('project.structure.change.link.next', { count: next }));
  }
  return lines;
}

/**
 * @param {ProjectController} projects
 * @returns {Promise<StructureChange[] | null>} what was done, or null when cancelled
 */
export function structureDialog(projects) {
  const project = projects.project;
  if (!project) {
    return Promise.resolve(null);
  }
  const example = Object.keys(project.pages).filter((id) => id !== project.start).slice(0, 2).join(' ') || `${project.base}1a ${project.base}2a`;
  return new Promise((resolve) => {
    const dialog = /** @type {HTMLDialogElement} */ (el('dialog', { class: 'confirm-dialog structure-dialog' }));
    const input = (/** @type {string} */ type, /** @type {Record<string, any>} */ props) => /** @type {HTMLInputElement} */ (el('input', { type, ...props }));
    const renumber = input('checkbox', { checked: false });
    const index = input('checkbox', { checked: true });
    const back = input('checkbox', { checked: true });
    const autoGroups = input('checkbox', { checked: true });
    const menuTitle = input('text', { value: project.publisher.name || project.name });
    const menuSubtitle = input('text', { value: '' });
    const max = input('number', { value: '9', min: '2', max: '9' });
    const groups = /** @type {HTMLTextAreaElement} */ (el('textarea', { rows: 3, spellcheck: false }));
    const error = el('p', { class: 'form-error', role: 'alert' });
    const list = el('ul', { class: 'structure-changes', 'aria-live': 'polite' });
    const ok = /** @type {HTMLButtonElement} */ (el('button', { class: 'btn', type: 'submit', text: t('project.structure.apply') }));

    /** @param {string} label @param {HTMLElement} control @param {string} [hint] */
    const row = (label, control, hint) => el('label', { class: control instanceof HTMLInputElement && control.type === 'checkbox' ? 'form-row check-row' : 'form-row' },
      control instanceof HTMLInputElement && control.type === 'checkbox' ? control : null,
      el('span', { text: label }),
      control instanceof HTMLInputElement && control.type === 'checkbox' ? null : control,
      hint ? el('small', { class: 'hint', text: hint }) : null);

    /** @returns {StructureOptions} */
    function options() {
      const parsed = [];
      for (const line of groups.value.split('\n').map((l) => l.trim()).filter(Boolean)) {
        const cut = line.lastIndexOf(':');
        const ids = cut > 0 ? line.slice(cut + 1).split(/[\s,]+/).filter(Boolean) : [];
        if (cut <= 0 || ids.length === 0) {
          throw new Error(t('project.structure.groups.badLine', { line, example }));
        }
        for (const id of ids) {
          if (!project?.pages[id]) {
            throw new Error(t('project.structure.groups.noPage', { id }));
          }
        }
        parsed.push({ title: line.slice(0, cut).trim(), pages: ids });
      }
      return {
        renumber: renumber.checked,
        index: index.checked,
        backKey: back.checked,
        autoGroups: autoGroups.checked,
        menuTitle: menuTitle.value.trim() || project?.publisher.name,
        menuSubtitle: menuSubtitle.value.trim(),
        maxEntries: Number(max.value) || 9,
        groups: parsed,
      };
    }

    function refresh() {
      clear(list);
      error.textContent = '';
      try {
        const lines = describeChanges(projects.previewStructure(options()));
        if (lines.length === 0) {
          list.append(el('li', { class: 'hint', text: t('project.structure.preview.none') }));
        }
        for (const line of lines) {
          list.append(el('li', { text: line }));
        }
        ok.disabled = lines.length === 0;
      } catch (e) {
        error.textContent = errorText(e);
        ok.disabled = true;
      }
    }

    const form = el('form', { method: 'dialog' },
      el('p', { class: 'hint', text: t('project.structure.intro') }),
      row(t('project.structure.menuTitle'), menuTitle),
      row(t('project.structure.menuSubtitle'), menuSubtitle),
      row(t('project.structure.renumber'), renumber, t('project.structure.renumber.hint', { base: project.base })),
      row(t('project.structure.index'), index),
      row(t('project.structure.back'), back),
      row(t('project.structure.autoGroups'), autoGroups),
      row(t('project.structure.groups'), groups, t('project.structure.groups.hint', { example })),
      row(t('project.structure.max'), max, t('project.structure.max.hint')),
      el('h4', { text: t('project.structure.preview') }), list, error,
      el('div', { class: 'row-gap' }, ok, el('button', { class: 'btn', type: 'button', text: t('editor.banner.cancel'), onclick: () => dialog.close() })));
    for (const c of [renumber, index, back, autoGroups, menuTitle, menuSubtitle, max, groups]) {
      c.addEventListener('input', refresh);
    }
    /** @type {StructureChange[] | null} */
    let result = null;
    form.addEventListener('submit', (ev) => {
      try {
        result = projects.applyStructure(options());
      } catch (e) {
        ev.preventDefault();
        error.textContent = errorText(e);
      }
    });
    dialog.append(el('h3', { text: t('project.structure.title') }), form);
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(result);
    });
    document.body.append(dialog);
    refresh();
    dialog.showModal();
  });
}
