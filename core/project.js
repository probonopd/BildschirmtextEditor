/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The project: the Btx equivalent of a website.
 *
 * A provider ("Anbieter") owned a page number such as 7777 and filled it with pages that
 * linked to each other. A project holds exactly that: the base number, the publisher shown
 * in the header line, the pages keyed by their full page id ("7777a", "77771a", "77771b")
 * and the page to show first. Like a PageDocument it is plain data, so it can be cloned,
 * compared and saved as JSON.
 *
 * Links live in each page's document (doc.meta.links), because the bildschirmtext server
 * keeps them in the page's .meta file. Functions here that change page ids therefore also
 * rewrite those links; see docs/learn/projects.md.
 */

import { createDocument } from './document.js';
import { isBlank } from './screen.js';
import { validate } from './encoder.js';

/** @typedef {import('./types').Project} Project */
/** @typedef {import('./types').ProjectPage} ProjectPage */
/** @typedef {import('./types').ProjectIssue} ProjectIssue */
/** @typedef {import('./types').LinkGraph} LinkGraph */
/** @typedef {import('./types').PageDocument} PageDocument */

/** Longest publisher name the server shows in the header (publisher_name[:30]). */
export const MAX_PUBLISHER_NAME = 30;

/**
 * Page ids the server answers with generated pages before it looks at data files
 * (create_page in server/neu-ulm.py). A project below one of these prefixes may be shadowed.
 */
const SERVER_RESERVED_PREFIXES = ['0000', '7', '8', '55', '35', '45', '666', '6502'];

const BASE_PATTERN = /^[0-9]+$/;
const PAGE_ID_PATTERN = /^[0-9]+[a-z]$/;
const LINK_KEY_PATTERN = /^(#|[0-9]{1,2})$/;

/**
 * The keys of a menu with `count` entries. The center let a page have either one-digit
 * choices 1-9 or two-digit choices 10-99, never both (the SKOWM2ST flag of the page header,
 * see core/io/btl.js), so a longer menu is numbered from 10.
 *
 * @param {number} count
 * @returns {string[]}
 */
export function choiceKeys(count) {
  if (count > 90) {
    throw new RangeError(`A menu can have at most 90 entries, not ${count}.`);
  }
  const first = count > 9 ? 10 : 1;
  return Array.from({ length: count }, (_, i) => String(first + i));
}

/**
 * Page id a link target stands for. The server appends "a" to a target that ends in a
 * digit (neu-ulm.py, main loop), so "77771" and "77771a" are the same page.
 *
 * @param {string} target
 * @returns {string}
 */
export function resolveTarget(target) {
  return /[0-9]$/.test(target) ? `${target}a` : target;
}

/**
 * The follow-up sub-page the server sends when the user presses just '#': the next letter.
 *
 * @param {string} id
 * @returns {string | null} null after "z"
 */
export function nextSubPage(id) {
  const last = id.slice(-1);
  if (last < 'a' || last >= 'z') {
    return null;
  }
  return id.slice(0, -1) + String.fromCharCode(last.charCodeAt(0) + 1);
}

/**
 * @param {string} base
 * @param {string} id
 */
function checkPageId(base, id) {
  if (!PAGE_ID_PATTERN.test(id)) {
    throw new Error(`"${id}" is not a page id: expected digits followed by one lower-case letter, e.g. "${base}a".`);
  }
  if (!id.startsWith(base)) {
    throw new Error(`Page id "${id}" does not start with the provider number ${base}.`);
  }
}

/**
 * A new project with an empty Leitseite (the first page, "<base>a").
 *
 * @param {object} opts
 * @param {string} opts.name project name, only shown in the editor
 * @param {string} opts.base the provider's page number, digits only
 * @param {string} [opts.publisherName] shown in the header line; defaults to the name
 * @param {number} [opts.publisherColor] 0-7, default 7 (white)
 * @returns {Project}
 */
export function createProject(opts) {
  if (!BASE_PATTERN.test(opts.base)) {
    throw new Error(`The provider number must consist of digits only, got "${opts.base}".`);
  }
  const start = `${opts.base}a`;
  return {
    format: 'btx-project',
    version: 1,
    name: opts.name,
    base: opts.base,
    publisher: { name: opts.publisherName ?? opts.name, color: opts.publisherColor ?? 7 },
    start,
    pages: { [start]: { title: 'Leitseite', doc: createDocument() } },
  };
}

/**
 * @param {Project} project
 * @param {string} id full page id, e.g. "77771a"
 * @param {{title?: string, doc?: PageDocument}} [opts]
 * @returns {ProjectPage} the stored page
 */
export function addPage(project, id, opts = {}) {
  checkPageId(project.base, id);
  if (project.pages[id]) {
    throw new Error(`Page ${id} already exists.`);
  }
  const page = { title: opts.title ?? id, doc: opts.doc ?? createDocument() };
  project.pages[id] = page;
  return page;
}

/**
 * Remove a page and every link that pointed to it, so no broken links are left behind.
 *
 * @param {Project} project
 * @param {string} id
 * @returns {{page: ProjectPage, removedLinks: {page: string, key: string, target: string}[]}}
 */
export function removePage(project, id) {
  const page = project.pages[id];
  if (!page) {
    throw new Error(`No page ${id}.`);
  }
  if (id === project.start) {
    throw new Error(`Page ${id} is the start page; choose another start page first.`);
  }
  delete project.pages[id];
  /** @type {{page: string, key: string, target: string}[]} */
  const removedLinks = [];
  for (const [from, p] of Object.entries(project.pages)) {
    const links = p.doc.meta.links;
    for (const [key, target] of Object.entries(links)) {
      if (resolveTarget(target) === id) {
        delete links[key];
        removedLinks.push({ page: from, key, target });
      }
    }
  }
  return { page, removedLinks };
}

/**
 * Change a page id and every link (and the start page) that refers to it. The order of
 * the pages is kept.
 *
 * @param {Project} project
 * @param {string} oldId
 * @param {string} newId
 * @returns {number} number of links that were updated
 */
export function renamePage(project, oldId, newId) {
  if (!project.pages[oldId]) {
    throw new Error(`No page ${oldId}.`);
  }
  checkPageId(project.base, newId);
  if (newId === oldId) {
    return 0;
  }
  if (project.pages[newId]) {
    throw new Error(`Page ${newId} already exists.`);
  }
  /** @type {Record<string, ProjectPage>} */
  const pages = {};
  for (const [id, p] of Object.entries(project.pages)) {
    pages[id === oldId ? newId : id] = p;
  }
  project.pages = pages;
  if (project.start === oldId) {
    project.start = newId;
  }
  let updated = 0;
  for (const p of Object.values(project.pages)) {
    const links = p.doc.meta.links;
    for (const [key, target] of Object.entries(links)) {
      if (resolveTarget(target) === oldId) {
        links[key] = newId;
        updated++;
      }
    }
  }
  return updated;
}

/**
 * The map of a project: pages as nodes, links as edges, including the follow-up edge the
 * server adds on '#' when a page has a next sub-page and no '#' link of its own.
 *
 * @param {Project} project
 * @returns {LinkGraph}
 */
export function linkGraph(project) {
  /** @type {import('./types').LinkEdge[]} */
  const edges = [];
  /** @type {Map<string, import('./types').LinkNode>} */
  const externals = new Map();
  for (const [id, p] of Object.entries(project.pages)) {
    const links = p.doc.meta.links;
    for (const [key, target] of Object.entries(links)) {
      const to = resolveTarget(target);
      const broken = to.startsWith(project.base) && !project.pages[to];
      edges.push({ from: id, to, key, implicit: false, broken });
      if (!to.startsWith(project.base) && !externals.has(to)) {
        externals.set(to, { id: to, title: to, start: false, reachable: true, external: true });
      }
    }
    const next = nextSubPage(id);
    if (next && project.pages[next] && !('#' in links)) {
      edges.push({ from: id, to: next, key: '#', implicit: true, broken: false });
    }
  }

  const reachable = new Set([project.start]);
  const queue = [project.start];
  while (queue.length > 0) {
    const at = /** @type {string} */ (queue.shift());
    for (const e of edges) {
      if (e.from === at && !e.broken && project.pages[e.to] && !reachable.has(e.to)) {
        reachable.add(e.to);
        queue.push(e.to);
      }
    }
  }

  const nodes = Object.entries(project.pages).map(([id, p]) => ({
    id,
    title: p.title,
    start: id === project.start,
    reachable: reachable.has(id),
    external: false,
  }));
  return { nodes: [...nodes, ...externals.values()], edges };
}

/**
 * Check everything the server or a user would trip over.
 *
 * @param {Project} project
 * @returns {ProjectIssue[]}
 */
export function validateProject(project) {
  /** @type {ProjectIssue[]} */
  const issues = [];
  if (!BASE_PATTERN.test(project.base)) {
    issues.push({ severity: 'error', code: 'bad-base', message: `The provider number "${project.base}" must consist of digits only.` });
  }
  if (SERVER_RESERVED_PREFIXES.some((p) => project.base.startsWith(p))) {
    issues.push({
      severity: 'info',
      code: 'reserved-prefix',
      message: `The server answers some page numbers starting with ${project.base.slice(0, 1)} itself (login, messages, wiki); a page below ${project.base} could be shadowed by one of them.`,
    });
  }
  if (project.publisher.name.length > MAX_PUBLISHER_NAME) {
    issues.push({ severity: 'warning', code: 'publisher-name-long', message: `The server shows only the first ${MAX_PUBLISHER_NAME} characters of the publisher name.` });
  }
  if (!project.pages[project.start]) {
    issues.push({ severity: 'error', code: 'no-start', message: `The start page ${project.start} does not exist.` });
  }

  const graph = linkGraph(project);
  for (const node of graph.nodes) {
    if (!node.external && !node.reachable && project.pages[project.start]) {
      issues.push({
        severity: 'warning',
        code: 'unreachable',
        page: node.id,
        message: `Page ${node.id} cannot be reached from the start page by links (it can still be called with *${node.id}#).`,
      });
    }
  }

  for (const [id, p] of Object.entries(project.pages)) {
    const doc = p.doc;
    if (!PAGE_ID_PATTERN.test(id) || !id.startsWith(project.base)) {
      issues.push({ severity: 'error', code: 'outside-base', page: id, message: `Page ${id} is not below the provider number ${project.base}; the server would not find it.` });
    }
    for (const [key, target] of Object.entries(doc.meta.links)) {
      if (!LINK_KEY_PATTERN.test(key)) {
        issues.push({ severity: 'warning', code: 'link-key', page: id, key, message: `Link key "${key}" cannot be typed on a Btx keypad as a choice; use # or 0-99.` });
      }
      const to = resolveTarget(target);
      if (to.startsWith(project.base) && !project.pages[to]) {
        issues.push({ severity: 'error', code: 'broken-link', page: id, key, message: `Page ${id}: key ${key} leads to ${to}, which does not exist.` });
      } else if (!to.startsWith(project.base)) {
        issues.push({ severity: 'info', code: 'external-link', page: id, key, message: `Page ${id}: key ${key} leads to ${to}, a page of another provider.` });
      }
    }
    const keys = Object.keys(doc.meta.links);
    if (keys.some((k) => /^[1-9]$/.test(k)) && keys.some((k) => /^[0-9]{2}$/.test(k))) {
      issues.push({ severity: 'warning', code: 'mixed-choices', page: id, message: `Page ${id} mixes one-digit and two-digit choices; a Btx page has either 1-9 or 10-99, and BTL export refuses it.` });
    }
    const next = nextSubPage(id);
    if (next && project.pages[next] && !('#' in doc.meta.links)) {
      issues.push({ severity: 'warning', code: 'missing-next-link', page: id, message: `Page ${id} has a follow-up page ${next} but no '#' link; the export adds it.` });
    }
    // The server draws the publisher name into row 1 and the page number into row 24 and
    // redraws both after the page, so whatever the page has there is lost.
    for (const row of [0, doc.rows - 1]) {
      if (doc.cells[row].some((c) => !isBlank(c.glyph)) || (doc.rowBg[row] ?? null) !== null) {
        issues.push({
          severity: 'warning',
          code: 'header-footer-used',
          page: id,
          message: `Page ${id}: row ${row + 1} is overwritten by the server's ${row === 0 ? 'header' : 'footer'}.`,
        });
      }
    }
    if (doc.meta.clearScreen === false) {
      issues.push({ severity: 'info', code: 'no-clear-screen', page: id, message: `Page ${id} does not clear the screen; cells it leaves blank keep the previous page.` });
    }
    for (const problem of validate(doc)) {
      if (problem.severity === 'error') {
        issues.push({ severity: 'error', code: 'encode-error', page: id, message: `Page ${id}: ${problem.message}` });
      }
    }
  }
  return issues;
}

/**
 * @param {Project} project
 * @returns {string}
 */
export function projectToJson(project) {
  return JSON.stringify(project);
}

/**
 * Read a saved project. Broken links and the like are not errors here (validateProject
 * reports them); a file that is not a project, or has the wrong shape, is.
 *
 * @param {string} text
 * @returns {Project}
 */
export function projectFromJson(text) {
  const data = JSON.parse(text);
  if (data?.format !== 'btx-project' || data.version !== 1) {
    throw new Error('Not a Bildschirmtext editor project file (expected format "btx-project", version 1).');
  }
  if (typeof data.name !== 'string' || typeof data.base !== 'string' || typeof data.start !== 'string') {
    throw new Error('Project file lacks name, base or start.');
  }
  if (typeof data.publisher?.name !== 'string' || typeof data.publisher.color !== 'number') {
    throw new Error('Project file lacks the publisher name and color.');
  }
  if (typeof data.pages !== 'object' || data.pages === null) {
    throw new Error('Project file lacks pages.');
  }
  for (const [id, p] of Object.entries(data.pages)) {
    const page = /** @type {any} */ (p);
    if (typeof page?.title !== 'string' || !Array.isArray(page.doc?.cells) || page.doc.cells.length !== page.doc.rows) {
      throw new Error(`Page ${id} of the project file is damaged.`);
    }
    page.doc.meta ??= { links: {} };
    page.doc.meta.links ??= {};
  }
  return /** @type {Project} */ (data);
}
