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
import { validateProject, linkGraph } from '../../core/project.js';
import { exportFile } from '../export.js';
import { formDialog, confirmDialog, showBanner } from './banner.js';
import { suggestPageId } from './project.js';
import { renderLinkEditor } from './links.js';
import { drawLinkMap } from './linkmap.js';
import { newFromTemplate } from './templates-dialog.js';

/** @typedef {import('./project.js').ProjectController} ProjectController */
/** @typedef {import('./session.js').Session} Session */
/** @typedef {ReturnType<typeof import('../state.js').createStore<import('../model.js').AppState>>} AppStore */

const COLOR_NAMES = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'];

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
        say(e instanceof Error ? e.message : String(e), true);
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
    const v = await formDialog(fromCurrent ? 'Make a project from this page' : 'New project', [
      { name: 'name', label: 'Project name', value: 'Mein Angebot' },
      { name: 'base', label: 'Provider page number', value: '7777', hint: 'Digits only. Every page id of the project starts with it; users call it with *number#.' },
      { name: 'publisher', label: 'Publisher name in the header line', value: 'Mein Angebot', hint: 'At most 30 characters.' },
      { name: 'color', label: 'Publisher color', type: 'select', value: '7', options: COLOR_NAMES.map((n, i) => [String(i), n]) },
    ], 'Create', (v) => (/^[0-9]+$/.test(String(v.base)) ? (String(v.name).trim() ? null : 'Please name the project.') : 'The provider number must consist of digits only.'));
    if (v) {
      projects.create({ name: String(v.name), base: String(v.base), publisherName: String(v.publisher), publisherColor: Number(v.color) }, fromCurrent === true);
    }
  });

  function render() {
    const project = app.get().project;
    clear(root);
    if (!project) {
      root.append(
        el('p', { class: 'hint', text: 'You are editing a single page. A project is a Btx offering: many pages under one provider number that link to each other.' }),
        el('div', { class: 'row-gap' },
          el('button', { class: 'btn small', type: 'button', text: 'New project...', onclick: () => newProject(false) }),
          el('button', { class: 'btn small', type: 'button', text: 'Project from this page...', title: 'Use the page being edited as the start page of a new project', onclick: () => newProject(true) }),
          el('button', { class: 'btn small', type: 'button', text: 'Open project...', onclick: () => pickFile('.json', async (f) => {
            projects.openJson(await f.text());
            say(`Opened ${f.name}`);
          }) }),
          el('button', { class: 'btn small', type: 'button', text: 'Import server ZIP...', title: 'Read a bildschirmtext server data directory as a project', onclick: () => pickFile('.zip', async (f) => {
            const warnings = projects.importZip(new Uint8Array(await f.arrayBuffer()));
            say(`Imported ${f.name}`);
            if (warnings.length > 0) {
              showBanner(`Import warnings: ${warnings.join(' ')}`);
            }
          }) })));
      return;
    }

    const current = app.get().currentPage;
    root.append(el('div', { class: 'project-head' },
      el('strong', { text: project.name }),
      el('span', { class: 'hint', text: ` *${project.base}#  -  ${project.publisher.name}` })));

    const list = el('ul', { class: 'page-list', role: 'listbox', 'aria-label': 'Pages' });
    const issues = validateProject(project);
    for (const [id, page] of Object.entries(project.pages)) {
      const bad = issues.some((i) => i.page === id && i.severity === 'error');
      const item = el('li', {}, el('button', { class: `page-item${id === current ? ' current' : ''}`, type: 'button', role: 'option', 'aria-selected': String(id === current), onclick: () => projects.select(id) },
        el('code', { text: id }), el('span', { class: 'page-title', text: page.title }),
        id === project.start ? el('span', { class: 'chip', text: 'start', title: 'The start page (Leitseite): shown first' }) : null,
        bad ? el('span', { class: 'chip bad', text: '!', title: 'This page has errors, see below' }) : null));
      list.append(item);
    }
    root.append(list);

    root.append(el('div', { class: 'row-gap' },
      el('button', { class: 'btn small', type: 'button', text: 'Add page...', onclick: guarded(async () => {
        const v = await formDialog('Add page', [
          { name: 'id', label: 'Page id', value: suggestPageId(project, current ?? undefined), hint: `Digits starting with ${project.base}, then a letter` },
          { name: 'title', label: 'Title', value: '' },
        ], 'Add', (x) => {
          const id = String(x.id).trim();
          return /^[0-9]+[a-z]$/.test(id) && id.startsWith(project.base) ? (project.pages[id] ? `Page ${id} exists already.` : null) : `Use digits starting with ${project.base} and one letter.`;
        });
        if (v) {
          const id = String(v.id).trim();
          projects.add(id, String(v.title) || id);
          projects.select(id);
        }
      }) }),
      el('button', { class: 'btn small', type: 'button', text: 'From template...', onclick: guarded(async () => {
        await newFromTemplate(projects, current);
      }) }),
      el('button', { class: 'btn small', type: 'button', text: 'Rename...', disabled: !current, onclick: guarded(async () => {
        if (!current) {
          return;
        }
        const v = await formDialog(`Rename ${current}`, [
          { name: 'id', label: 'Page id', value: current, hint: 'Links to this page and the start page are updated.' },
          { name: 'title', label: 'Title', value: project.pages[current].title },
        ], 'Rename', (x) => {
          const id = String(x.id).trim();
          return /^[0-9]+[a-z]$/.test(id) && id.startsWith(project.base) ? (id !== current && project.pages[id] ? `Page ${id} exists already.` : null) : `Use digits starting with ${project.base} and one letter.`;
        });
        if (v) {
          projects.setTitle(current, String(v.title));
          const n = projects.rename(current, String(v.id).trim());
          say(n > 0 ? `Renamed; ${n} link${n === 1 ? '' : 's'} updated.` : 'Renamed.');
        }
      }) }),
      el('button', { class: 'btn small', type: 'button', text: 'Delete', disabled: !current || current === project.start, title: current === project.start ? 'The start page cannot be deleted; choose another start page first' : 'Delete this page', onclick: guarded(async () => {
        if (current && await confirmDialog(`Delete page ${current}?`, 'The page and every link that points to it are removed. This cannot be undone with Undo.', 'Delete')) {
          const n = projects.remove(current);
          say(`Deleted; ${n} link${n === 1 ? '' : 's'} removed.`);
        }
      }) }),
      el('button', { class: 'btn small', type: 'button', text: 'Make start page', disabled: !current || current === project.start, onclick: () => current && projects.setStart(current) })));

    if (current && project.pages[current]) {
      const linksBox = el('div');
      renderLinkEditor(linksBox, project, current, (links) => session.apply({ type: 'meta', patch: { links } }));
      root.append(el('details', { open: true }, el('summary', {}, `Links of ${current}`), linksBox));
      const graph = linkGraph(project);
      root.append(el('details', { open: true }, el('summary', {}, 'Link map'),
        drawLinkMap(graph, project.start, current, (id) => projects.select(id)),
        el('p', { class: 'hint', text: 'Columns count the keystrokes from the start page. Dashed gray: the # follow-up the server adds. Red: link to a missing page. Gray boxes: not reachable by links (still callable with *number#).' })));
    }

    const probs = el('ul', { class: 'problems' });
    for (const i of issues) {
      probs.append(el('li', { class: `problem ${i.severity === 'info' ? 'warning' : i.severity}` },
        el('span', { class: 'sev', text: i.severity === 'error' ? 'Error' : i.severity === 'warning' ? 'Warning' : 'Note' }),
        el('span', { text: i.message }),
        i.page && project.pages[i.page] ? el('button', { class: 'link', type: 'button', text: i.page, onclick: () => projects.select(/** @type {string} */ (i.page)) }) : null));
    }
    const errors = issues.filter((i) => i.severity === 'error').length;
    root.append(el('details', { open: issues.length > 0 }, el('summary', {}, `Project problems (${issues.length === 0 ? 'none' : `${errors} errors, ${issues.length - errors} others`})`),
      issues.length === 0 ? el('p', { class: 'hint', text: 'No problems found.' }) : probs));

    root.append(el('div', { class: 'row-gap' },
      el('button', { class: 'btn small', type: 'button', text: 'Save project', title: 'Download the project as .btxproject.json', onclick: () => exportFile(projects.json(), `${project.base}.btxproject.json`, 'application/json') }),
      el('button', { class: 'btn small', type: 'button', text: 'Export server ZIP', title: 'The data directory for the bildschirmtext server, as one ZIP', onclick: guarded(() => {
        exportFile(projects.exportZip(), `${project.base}-server-data.zip`, 'application/zip');
      }) }),
      el('button', { class: 'btn small', type: 'button', text: 'Close project', title: 'Keep editing the current page as a single page', onclick: () => projects.close() })));
  }

  app.subscribe((now, prev) => {
    if (now.project !== prev.project || now.projectRev !== prev.projectRev || now.currentPage !== prev.currentPage) {
      render();
    }
  });
  render();
}
