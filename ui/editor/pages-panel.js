/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The Pages panel: the pages of the open project, adding, renaming and deleting,
 * the link editor and link map of the current page, project problems, and saving or
 * exporting the project.
 */

import { el, clear } from '../dom.js';
import { t } from '../i18n.js';
import { issueText, errorText } from './core-text.js';
import { validateProject, linkGraph } from '../../core/project.js';
import { exportFile } from '../export.js';
import { formDialog, confirmDialog, showBanner } from './notices.js';
import { suggestPageId } from './project.js';
import { renderLinkEditor } from './links.js';
import { drawLinkMap } from './linkmap.js';
import { openLinkMap } from './linkmap-view.js';
import { structureDialog } from './structure-dialog.js';
import { newFromTemplate } from './templates-dialog.js';

/** @typedef {import('./project.js').ProjectController} ProjectController */
/** @typedef {import('./session.js').Session} Session */
/** @typedef {ReturnType<typeof import('../store.js').createStore<import('../model.js').AppState>>} AppStore */

const COLOR_NAMES = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'];

/** @param {string} name */
const colorLabel = (name) => t(`project.color.${name}`);

/**
 * @param {HTMLElement} root
 * @param {AppStore} app
 * @param {Session} session
 * @param {ProjectController} projects
 * @param {(message: string, isError?: boolean) => void} say
 */
export function createPagesPanel(root, app, session, projects, say) {
  const fileInput = /** @type {HTMLInputElement} */ (el('input', { type: 'file', accept: '.json,.zip', hidden: true }));
  document.body.append(fileInput);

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

  /** @param {string} accept @param {(file: File) => Promise<void>} handle */
  function pickFile(accept, handle) {
    fileInput.accept = accept;
    fileInput.onchange = guarded(async () => {
      const file = fileInput.files?.[0];
      fileInput.value = '';
      if (file) {
        await handle(file);
      }
    });
    fileInput.click();
  }

  const newProject = guarded(async (fromCurrent = false) => {
    const v = await formDialog(fromCurrent ? t('project.new.fromPage.title') : t('project.new.title'), [
      { name: 'name', label: t('project.new.name'), value: t('project.new.defaultName') },
      { name: 'base', label: t('project.new.base'), value: '7777', hint: t('project.new.base.hint') },
      { name: 'publisher', label: t('project.new.publisher'), value: t('project.new.defaultName'), hint: t('project.new.publisher.hint') },
      { name: 'color', label: t('project.new.color'), type: 'select', value: '7', options: COLOR_NAMES.map((n, i) => [String(i), colorLabel(n)]) },
    ], t('project.new.create'), (v) => (/^[0-9]+$/.test(String(v.base)) ? (String(v.name).trim() ? null : t('project.new.error.name')) : t('project.new.error.base')));
    if (v) {
      projects.create({ name: String(v.name), base: String(v.base), publisherName: String(v.publisher), publisherColor: Number(v.color) }, fromCurrent === true);
    }
  });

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
      root.append(
        el('p', { class: 'hint', text: t('project.empty.hint') }),
        el('div', { class: 'row-gap' },
          el('button', { class: 'btn small', type: 'button', text: t('project.btn.new'), onclick: () => newProject(false) }),
          el('button', { class: 'btn small', type: 'button', text: t('project.btn.fromPage'), title: t('project.btn.fromPage.title'), onclick: () => newProject(true) }),
          el('button', { class: 'btn small', type: 'button', text: t('project.btn.open'), onclick: () => pickFile('.json', async (f) => {
            projects.openJson(await f.text());
            say(t('project.opened', { name: f.name }));
          }) }),
          el('button', { class: 'btn small', type: 'button', text: t('project.btn.importZip'), title: t('project.btn.importZip.title'), onclick: () => pickFile('.zip', async (f) => {
            const warnings = projects.importZip(new Uint8Array(await f.arrayBuffer()));
            say(t('project.imported', { name: f.name }));
            if (warnings.length > 0) {
              showBanner(t('project.importWarnings', { warnings: warnings.join(' ') }));
            }
          }) })));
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
      el('button', { class: 'btn small', type: 'button', text: t('project.btn.save'), title: t('project.btn.save.title'), onclick: () => exportFile(projects.json(), `${project.base}.btxproject.json`, 'application/json') }),
      el('button', { class: 'btn small', type: 'button', text: t('project.btn.exportZip'), title: t('project.btn.exportZip.title'), onclick: guarded(() => {
        exportFile(projects.exportZip(), `${project.base}-server-data.zip`, 'application/zip');
      }) }),
      el('button', { class: 'btn small', type: 'button', text: t('project.btn.close'), title: t('project.btn.close.title'), onclick: () => projects.close() })));
  }

  app.subscribe((now, prev) => {
    if (now.project !== prev.project || now.projectRev !== prev.projectRev || now.currentPage !== prev.currentPage) {
      render();
    }
  });
  render();
}
