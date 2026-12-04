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
import { t } from '../i18n.js';
import { formDialog } from './notices.js';
import { errorText } from './core-text.js';
import { suggestPageId } from './project.js';

/** @typedef {import('./project.js').ProjectController} ProjectController */

const PALETTES = /** @type {Record<string, string[] | undefined>} */ ({
  standard: undefined,
  blue: ['#0a2a6b', '#2457c5'],
  green: ['#0b3d1e', '#1f8a3c'],
  red: ['#5a0f1a', '#b02a3c'],
});

/** @returns {[string, string][]} */
const paletteOptions = () => [['standard', t('project.tpl.palette.standard')], ['blue', t('project.tpl.palette.blue')], ['green', t('project.tpl.palette.green')], ['red', t('project.tpl.palette.red')]];

/**
 * Template ids to dictionary keys. core/templates.js only knows the generators, not their
 * names, so an id this table lacks is shown by its id rather than hidden.
 * @param {string} id
 * @returns {string}
 */
export function templateName(id) {
  const key = `project.tpl.kind.${id}`;
  return ['blank', 'menu', 'text', 'index'].includes(id) ? t(key) : id;
}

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
  const values = await formDialog(t('project.tpl.title'), [
    { name: 'kind', label: t('project.tpl.kind'), type: 'select', value: 'menu', options: [['menu', templateName('menu')], ['text', t('project.tpl.kind.text.pages')], ['index', templateName('index')]] },
    { name: 'id', label: t('project.page.id'), value: suggestPageId(project, currentId ?? undefined), hint: t('project.page.id.hint', { base: project.base }) },
    { name: 'title', label: t('project.page.title'), value: '' },
    { name: 'body', label: t('project.tpl.body.project'), type: 'textarea', rows: 6 },
    { name: 'leaders', label: t('project.tpl.leaders'), type: 'checkbox', value: false },
    { name: 'children', label: t('project.tpl.children'), type: 'checkbox', value: true },
    { name: 'palette', label: t('project.tpl.palette'), type: 'select', value: 'standard', options: paletteOptions() },
  ], t('project.new.create'), (v) => {
    const id = String(v.id).trim();
    if (!/^[0-9]+[a-z]$/.test(id) || !id.startsWith(project.base)) {
      return t('project.tpl.error.id', { base: project.base });
    }
    if (project.pages[id]) {
      return t('project.page.exists', { id });
    }
    if (v.kind !== 'index' && String(v.title).trim() === '') {
      return t('project.tpl.error.title');
    }
    try {
      build(projects, v, true);
    } catch (e) {
      return errorText(e);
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
        throw new RangeError(t('project.tpl.error.tooLong'));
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
    projectIndex(project, { ...style, title: title || t('project.tpl.indexTitle'), exclude: ids, ids }).forEach((doc, i) => pages.push({ id: ids[i], title: title || t('project.tpl.indexTitle'), doc }));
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
  const kinds = [['blank', templateName('blank')], ['menu', templateName('menu')], ['text', templateName('text')]];
  if (project) {
    kinds.push(['index', t('project.tpl.kind.index.project')]);
  }
  /** @param {Record<string, string | boolean>} v @returns {import('../../core/types').PageDocument} */
  const make = (v) => {
    const style = PALETTES[String(v.palette)] ? { palette: PALETTES[String(v.palette)] } : {};
    const title = String(v.title).trim();
    if (v.kind === 'blank') {
      return createDocument();
    }
    if (title === '' && v.kind !== 'index') {
      throw new RangeError(t('project.tpl.error.title'));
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
        throw new RangeError(t('project.tpl.error.onePage'));
      }
      return pages[0];
    }
    return projectIndex(/** @type {import('../../core/types').Project} */ (project), { ...style, title: title || t('project.tpl.indexTitle') })[0];
  };
  /** @type {import('../../core/types').PageDocument | null} */
  let made = null;
  const values = await formDialog(t('project.newPage.title'), [
    { name: 'kind', label: t('project.newPage.kind'), type: 'select', value: 'blank', options: kinds },
    { name: 'title', label: t('project.newPage.titleField'), value: '' },
    { name: 'body', label: t('project.tpl.body.single'), type: 'textarea', rows: 5 },
    { name: 'leaders', label: t('project.tpl.leaders'), type: 'checkbox', value: false },
    { name: 'palette', label: t('project.tpl.palette'), type: 'select', value: 'standard', options: paletteOptions() },
  ], t('project.new.create'), (v) => {
    try {
      made = make(v);
      return null;
    } catch (e) {
      return errorText(e);
    }
  });
  return values ? made : null;
}
