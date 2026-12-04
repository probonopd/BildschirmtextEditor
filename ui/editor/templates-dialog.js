/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file "New page from template": menu, text and index pages in the style of 1980s
 * providers (core/templates.js), added to the open project.
 */

import { menuPage, textPages, projectIndex } from '../../core/templates.js';
import { createDocument } from '../../core/document.js';
import { nextSubPage } from '../../core/project.js';
import { formDialog } from './banner.js';
import { suggestPageId } from './project.js';

/** @typedef {import('./project.js').ProjectController} ProjectController */

const PALETTES = /** @type {Record<string, string[] | undefined>} */ ({
  standard: undefined,
  blue: ['#0a2a6b', '#2457c5'],
  green: ['#0b3d1e', '#1f8a3c'],
  red: ['#5a0f1a', '#b02a3c'],
});

/**
 * @param {ProjectController} projects
 * @param {string | null} currentId page after which the new page is suggested
 * @returns {Promise<string | null>} id of the first new page, or null when cancelled
 */
export async function newFromTemplate(projects, currentId) {
  const project = projects.project;
  if (!project) {
    return null;
  }
  const values = await formDialog('New page from template', [
    { name: 'kind', label: 'Template', type: 'select', value: 'menu', options: [['menu', 'Menu (numbered choices)'], ['text', 'Text page(s)'], ['index', 'Index of all pages']] },
    { name: 'id', label: 'Page id', value: suggestPageId(project, currentId ?? undefined), hint: `Digits starting with ${project.base}, then a letter.` },
    { name: 'title', label: 'Title', value: '' },
    { name: 'body', label: 'Menu: one choice per line, "label" or "label | page id" (keys 1, 2, ...). Text: the text.', type: 'textarea', rows: 6 },
    { name: 'leaders', label: 'Menu: dots and keys at the right', type: 'checkbox', value: false },
    { name: 'children', label: 'Menu: also create the pages the choices lead to', type: 'checkbox', value: true },
    { name: 'palette', label: 'Colors', type: 'select', value: 'standard', options: [['standard', 'Standard colors'], ['blue', 'Own palette: blue'], ['green', 'Own palette: green'], ['red', 'Own palette: red']] },
  ], 'Create', (v) => {
    const id = String(v.id).trim();
    if (!/^[0-9]+[a-z]$/.test(id) || !id.startsWith(project.base)) {
      return `The page id must be digits starting with ${project.base} and one letter, e.g. ${project.base}a.`;
    }
    if (project.pages[id]) {
      return `Page ${id} exists already.`;
    }
    if (v.kind !== 'index' && String(v.title).trim() === '') {
      return 'Please give the page a title.';
    }
    try {
      build(projects, v, true);
    } catch (e) {
      return e instanceof Error ? e.message : String(e);
    }
    return null;
  });
  if (!values) {
    return null;
  }
  return build(projects, values, false);
}

/**
 * @param {ProjectController} projects
 * @param {Record<string, string | boolean>} v
 * @param {boolean} dryRun only generate, to report errors in the dialog
 * @returns {string} id of the first page
 */
function build(projects, v, dryRun) {
  const project = /** @type {import('../../core/types').Project} */ (projects.project);
  const id = String(v.id).trim();
  const title = String(v.title).trim();
  const body = String(v.body);
  const palette = PALETTES[String(v.palette)];
  const style = palette ? { palette } : {};
  /** @type {{id: string, title: string, doc: import('../../core/types').PageDocument}[]} */
  const pages = [];

  if (v.kind === 'menu') {
    const stem = id.slice(0, -1);
    const lines = body.split('\n').map((l) => l.trim()).filter(Boolean);
    const items = lines.map((line, i) => {
      const [label, target] = line.split('|').map((s) => s.trim());
      return { key: String(i + 1), label, target: target || `${stem}${i + 1}a` };
    });
    pages.push({ id, title, doc: menuPage({ ...style, title, items, leaders: !!v.leaders }) });
    if (v.children) {
      for (const item of items) {
        if (item.target.startsWith(project.base) && !project.pages[item.target] && !pages.some((p) => p.id === item.target)) {
          pages.push({ id: item.target, title: item.label, doc: /** @type {any} */ (null) });
        }
      }
    }
  } else if (v.kind === 'text') {
    const ids = [id];
    const count = textPages({ ...style, title, text: body }).length;
    for (let i = 1; i < count; i++) {
      const next = nextSubPage(ids[i - 1]);
      if (!next) {
        throw new RangeError('The text needs more than 26 pages.');
      }
      ids.push(next);
    }
    textPages({ ...style, title, text: body, ids }).forEach((doc, i) => pages.push({ id: ids[i], title: count > 1 ? `${title} ${i + 1}/${count}` : title, doc }));
  } else {
    const per = 15;
    const count = Math.max(1, Math.ceil(Object.keys(project.pages).length / per));
    const ids = [id];
    for (let i = 1; i < count; i++) {
      ids.push(/** @type {string} */ (nextSubPage(ids[i - 1])));
    }
    projectIndex(project, { ...style, title: title || 'Inhaltsverzeichnis', exclude: ids, ids }).forEach((doc, i) => pages.push({ id: ids[i], title: title || 'Inhaltsverzeichnis', doc }));
  }

  if (!dryRun) {
    for (const p of pages) {
      projects.add(p.id, p.title, p.doc ?? undefined);
    }
    projects.select(id);
  }
  return id;
}

/**
 * "New page": a blank page or one of the templates, as a single page that is not yet in a
 * project. In a project the index template lists the project's pages.
 *
 * @param {import('../../core/types').Project | null} project
 * @returns {Promise<import('../../core/types').PageDocument | null>}
 */
export async function newPageDialog(project) {
  /** @type {[string, string][]} */
  const kinds = [['blank', 'Blank page'], ['menu', 'Menu (numbered choices)'], ['text', 'Text page']];
  if (project) {
    kinds.push(['index', 'Index of all pages of the project']);
  }
  /** @param {Record<string, string | boolean>} v @returns {import('../../core/types').PageDocument} */
  const make = (v) => {
    const style = PALETTES[String(v.palette)] ? { palette: PALETTES[String(v.palette)] } : {};
    const title = String(v.title).trim();
    if (v.kind === 'blank') {
      return createDocument();
    }
    if (title === '' && v.kind !== 'index') {
      throw new RangeError('Please give the page a title.');
    }
    if (v.kind === 'menu') {
      const items = String(v.body).split('\n').map((l) => l.trim()).filter(Boolean).map((line, i) => {
        const [label, target] = line.split('|').map((s) => s.trim());
        return { key: String(i + 1), label, target: target || `${i + 1}a` };
      });
      return menuPage({ ...style, title, items, leaders: !!v.leaders });
    }
    if (v.kind === 'text') {
      const pages = textPages({ ...style, title, text: String(v.body) });
      if (pages.length > 1) {
        throw new RangeError('This text is longer than one page. Create a project to split it into linked pages.');
      }
      return pages[0];
    }
    return projectIndex(/** @type {import('../../core/types').Project} */ (project), { ...style, title: title || 'Inhaltsverzeichnis' })[0];
  };
  /** @type {import('../../core/types').PageDocument | null} */
  let made = null;
  const values = await formDialog('New page', [
    { name: 'kind', label: 'Start from', type: 'select', value: 'blank', options: kinds },
    { name: 'title', label: 'Title (menu, text, index)', value: '' },
    { name: 'body', label: 'Menu: one choice per line ("label" or "label | page id"). Text: the text.', type: 'textarea', rows: 5 },
    { name: 'leaders', label: 'Menu: dots and keys at the right', type: 'checkbox', value: false },
    { name: 'palette', label: 'Colors', type: 'select', value: 'standard', options: [['standard', 'Standard colors'], ['blue', 'Own palette: blue'], ['green', 'Own palette: green'], ['red', 'Own palette: red']] },
  ], 'Create', (v) => {
    try {
      made = make(v);
      return null;
    } catch (e) {
      return e instanceof Error ? e.message : String(e);
    }
  });
  return values ? made : null;
}
