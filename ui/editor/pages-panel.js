/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The page list of the open project, shown in a drawer: adding, renaming and deleting
 * pages, the link editor and link map of the current page and the project problems. Starting,
 * opening, saving and exporting a project are in the Open and Save menus.
 */

import { el, clear } from '../dom.js';
import { t } from '../i18n.js';
import { issueText, errorText } from './core-text.js';
import { validateProject, linkGraph } from '../../core/project.js';
import { formDialog, confirmDialog } from './notices.js';
import { suggestPageId } from './project.js';
import { renderLinkEditor } from './links.js';
import { drawLinkMap } from './linkmap.js';
import { openLinkMap } from './linkmap-view.js';
import { structureDialog } from './structure-dialog.js';
import { newFromTemplate } from './templates-dialog.js';

/** @typedef {import('./project.js').ProjectController} ProjectController */
/** @typedef {import('./session.js').Session} Session */
/** @typedef {ReturnType<typeof import('../store.js').createStore<import('../model.js').AppState>>} AppStore */

/**
 * @param {HTMLElement} root
 * @param {AppStore} app
 * @param {Session} session
 * @param {ProjectController} projects
 * @param {(message: string, isError?: boolean) => void} say
 * @param {() => void} makeProject turns the single page into the start page of a new project
 */
export function createPagesPanel(root, app, session, projects, say, makeProject) {
  /** @param {(...args: any[]) => void | Promise<void>} fn */
  function guarded(fn) {
    return async (/** @type {any[]} */ ...args) => {
      try {
        await fn(...args);
      } catch (e) {
        say(errorText(e), true);
      }
    };
  }

  /** The large link map; picking a page there edits it. */
  const showLinkMap = guarded(async () => {
    const project = app.get().project;
    if (project) {
      await openLinkMap({ project, current: app.get().currentPage, onSelect: (id) => projects.select(id) });
    }
  });

  const buildStructure = guarded(async () => {
    const changes = await structureDialog(projects);
    if (changes) {
      say(t('project.structure.done', { count: changes.length }));
      await showLinkMap();
    }
  });

  function render() {
    const project = app.get().project;
    clear(root);
    if (!project) {
      // A single page grows into an offering from here: the way to more pages is where the
      // pages would be listed.
      root.append(el('p', { class: 'hint', text: t('project.single.hint') }),
        el('div', { class: 'row-gap' },
          el('button', { class: 'btn small primary', type: 'button', text: t('project.single.make'), onclick: makeProject })));
      return;
    }

    const current = app.get().currentPage;
    root.append(el('div', { class: 'project-head' },
      el('strong', { text: project.name }),
      el('span', { class: 'hint', text: ` *${project.base}#  -  ${project.publisher.name}` })));

    const list = el('ul', { class: 'page-list', role: 'listbox', 'aria-label': t('project.pages') });
    const issues = validateProject(project);
    for (const [id, page] of Object.entries(project.pages)) {
      const bad = issues.some((i) => i.page === id && i.severity === 'error');
      const item = el('li', {}, el('button', { class: `page-item${id === current ? ' current' : ''}`, type: 'button', role: 'option', 'aria-selected': String(id === current), onclick: () => projects.select(id) },
        el('code', { text: id }), el('span', { class: 'page-title', text: page.title }),
        id === project.start ? el('span', { class: 'chip', text: t('project.chip.start'), title: t('project.chip.start.title') }) : null,
        bad ? el('span', { class: 'chip bad', text: '!', title: t('project.chip.bad.title') }) : null));
      list.append(item);
    }
    root.append(list);

    root.append(el('div', { class: 'row-gap' },
      el('button', { class: 'btn small', type: 'button', text: t('project.btn.add'), onclick: guarded(async () => {
        const v = await formDialog(t('project.add.title'), [
          { name: 'id', label: t('project.page.id'), value: suggestPageId(project, current ?? undefined), hint: t('project.page.id.hint', { base: project.base }) },
          { name: 'title', label: t('project.page.title'), value: '' },
        ], t('project.add.ok'), (x) => {
          const id = String(x.id).trim();
          return /^[0-9]+[a-z]$/.test(id) && id.startsWith(project.base) ? (project.pages[id] ? t('project.page.exists', { id }) : null) : t('project.page.badId', { base: project.base });
        });
        if (v) {
          const id = String(v.id).trim();
          projects.add(id, String(v.title) || id);
          projects.select(id);
        }
      }) }),
      el('button', { class: 'btn small', type: 'button', text: t('project.btn.template'), onclick: guarded(async () => {
        await newFromTemplate(projects, current);
      }) }),
      el('button', { class: 'btn small', type: 'button', text: t('project.structure.btn'), title: t('project.structure.btn.title'), onclick: buildStructure }),
      projects.canUndoStructure ? el('button', { class: 'btn small', type: 'button', text: t('project.structure.undo'), title: t('project.structure.undo.title'), onclick: () => {
        projects.undoStructure();
        say(t('project.structure.undone'));
      } }) : null,
      el('button', { class: 'btn small', type: 'button', text: t('project.btn.rename'), disabled: !current, onclick: guarded(async () => {
        if (!current) {
          return;
        }
        const v = await formDialog(t('project.rename.title', { id: current }), [
          { name: 'id', label: t('project.page.id'), value: current, hint: t('project.rename.hint') },
          { name: 'title', label: t('project.page.title'), value: project.pages[current].title },
        ], t('project.rename.ok'), (x) => {
          const id = String(x.id).trim();
          return /^[0-9]+[a-z]$/.test(id) && id.startsWith(project.base) ? (id !== current && project.pages[id] ? t('project.page.exists', { id }) : null) : t('project.page.badId', { base: project.base });
        });
        if (v) {
          projects.setTitle(current, String(v.title));
          const n = projects.rename(current, String(v.id).trim());
          say(n > 0 ? t('project.rename.done', { count: n }) : t('project.rename.plain'));
        }
      }) }),
      el('button', { class: 'btn small', type: 'button', text: t('project.btn.delete'), disabled: !current || current === project.start, title: current === project.start ? t('project.delete.title.start') : t('project.delete.title'), onclick: guarded(async () => {
        if (current && await confirmDialog(t('project.delete.confirm.title', { id: current }), t('project.delete.confirm.text'), t('project.btn.delete'))) {
          const n = projects.remove(current);
          say(t('project.delete.done', { count: n }));
        }
      }) }),
      el('button', { class: 'btn small', type: 'button', text: t('project.btn.makeStart'), disabled: !current || current === project.start, onclick: () => current && projects.setStart(current) })));

    if (current && project.pages[current]) {
      const linksBox = el('div');
      renderLinkEditor(linksBox, project, current, (links) => session.apply({ type: 'meta', patch: { links } }));
      root.append(el('details', { open: true }, el('summary', {}, t('project.links.summary', { id: current })), linksBox));
      const graph = linkGraph(project);
      root.append(el('details', { open: true }, el('summary', {}, t('project.linkmap.summary')),
        el('button', { class: 'btn small', type: 'button', text: t('project.linkmap.open'), title: t('project.linkmap.open.title'), onclick: showLinkMap }),
        drawLinkMap(graph, project.start, current, (id) => projects.select(id)),
        el('p', { class: 'hint', text: t('project.linkmap.hint') })));
    }

    const probs = el('ul', { class: 'problems' });
    for (const i of issues) {
      probs.append(el('li', { class: `problem ${i.severity === 'info' ? 'warning' : i.severity}` },
        el('span', { class: 'sev', text: t(`project.sev.${i.severity}`) }),
        el('span', { text: issueText(i) }),
        i.page && project.pages[i.page] ? el('button', { class: 'link', type: 'button', text: i.page, onclick: () => projects.select(/** @type {string} */ (i.page)) }) : null));
    }
    const errors = issues.filter((i) => i.severity === 'error').length;
    root.append(el('details', { open: issues.length > 0 }, el('summary', {}, issues.length === 0 ? t('project.problems.summary.none') : t('project.problems.summary', { errors, others: issues.length - errors })),
      issues.length === 0 ? el('p', { class: 'hint', text: t('project.problems.none') }) : probs));

    root.append(el('div', { class: 'row-gap' },
      el('button', { class: 'btn small', type: 'button', text: t('project.btn.close'), title: t('project.btn.close.title'), onclick: () => projects.close() })));
  }

  app.subscribe((now, prev) => {
    if (now.project !== prev.project || now.projectRev !== prev.projectRev || now.currentPage !== prev.currentPage) {
      render();
    }
  });
  render();
}
