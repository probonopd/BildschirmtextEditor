/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Builds the structure of an offering from a bunch of pages, the way a provider's
 * editor team did by hand: a Leitseite (menu) that lists the top-level pages by title with
 * the keys 1-9 (a second menu page behind '#' when there are more), an Inhaltsverzeichnis,
 * group menus for pages that belong together, '#' links between the sub-pages a, b, c of a
 * page, and key 0 back to the Leitseite on every page.
 *
 * It only adds: generated pages and missing links. A page's own content is never touched.
 * Pages it generated carry `page.auto`, so a second run updates them when the inputs
 * changed, leaves them alone when the user edited them, and otherwise changes nothing.
 * Everything it does is returned as a list of changes, so a UI can show it before applying.
 */

import { menuPage, projectIndex } from './templates.js';
import { addPage, removePage, renamePage, nextSubPage, resolveTarget } from './project.js';
import { applyOp } from './edit.js';
import { isBlank } from './screen.js';
import { textToGlyphs } from './text.js';

/** @typedef {import('./types').Project} Project */
/** @typedef {import('./types').PageDocument} PageDocument */

/**
 * @typedef {object} StructureOptions
 * @property {boolean} [renumber] give the listed pages numbers below the base number (menu
 *   entry n becomes <base>n, entry m of a group n becomes <base>nm), default false: pages keep
 *   their ids and generated pages take free ones
 * @property {boolean} [index] add an Inhaltsverzeichnis and list it in the Leitseite, default true
 * @property {boolean} [backKey] key 0 leads back to the Leitseite on every page, default true
 * @property {string} [menuTitle] title of the Leitseite, default the publisher name
 * @property {string} [menuSubtitle] line below the title bar of the Leitseite
 * @property {number} [maxEntries] entries per menu page, 2-9 (more would need two-digit keys,
 *   which clash with the single-digit ones), default 9
 * @property {boolean} [autoGroups] pages whose titles share a prefix ("Kurs: A", "Kurs: B")
 *   get a group menu, default true
 * @property {{title: string, pages: string[]}[]} [groups] groups chosen by the user (page ids
 *   of the first page of each member); they are applied before the prefix rule
 * @property {import('./templates.js').PageStyle} [style] palette, logo and icon of the generated pages
 */

/**
 * @typedef {object} StructureChange
 * @property {'renumber' | 'create' | 'update' | 'keep' | 'remove' | 'link' | 'note'} type
 * @property {string} [page] page the change is about (the old id for 'renumber')
 * @property {string} [to] new id ('renumber'), link target ('link')
 * @property {string} [key] link key ('link')
 * @property {string} [role] 'start', 'group' or 'index' for create, update, keep and remove
 * @property {string} [title] title of a created page, group or note subject
 * @property {string} [code] 'start-own-content' for a note
 */

export const MAX_ENTRIES = 9;
const MIN_ENTRIES = 2;

/** Columns a menu label may take (templates.js: RIGHT - LEFT - 2). */
const LABEL_ROOM = 33;
/** Columns the index label and page number share, minus the two dots at least. */
const INDEX_ROOM = 36 - 2;

/**
 * Cut a text until it fits `max` glyphs (umlauts take two), so the templates never throw
 * for a long title.
 *
 * @param {string} text
 * @param {number} max
 * @returns {string}
 */
function fit(text, max) {
  let s = text.trim();
  while (s.length > 0 && textToGlyphs(s).length > max) {
    s = s.slice(0, -1).trimEnd();
  }
  return s;
}

/**
 * @param {PageDocument} doc
 * @returns {string} a fingerprint of everything the page shows and links to
 */
function docHash(doc) {
  const text = JSON.stringify(doc);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${text.length}:${h.toString(16)}`;
}

/** @param {PageDocument} doc */
function isEmptyDoc(doc) {
  return doc.cells.every((row) => row.every((c) => isBlank(c.glyph)))
    && doc.rowBg.every((c) => c === null || c === undefined)
    && Object.keys(doc.meta.links).length === 0;
}

/** A text page's "Title 2/3" is one page of a text; the entry shows the title alone. */
const baseTitle = (/** @type {string} */ title) => title.replace(/\s+\d+\/\d+$/, '').trim();

/**
 * "Kurs: Einleitung" and "Kurs - Teil 2" belong to "Kurs"; "Kapitel 1" and "Kapitel 2" too.
 *
 * @param {string} title
 * @returns {{prefix: string, rest: string} | null}
 */
function splitTitle(title) {
  const named = /^(.+?)\s*(?::|\s[-/]\s)\s*(.+)$/.exec(title);
  if (named) {
    return { prefix: named[1].trim(), rest: named[2].trim() };
  }
  const numbered = /^(.*\D)\s+\d+$/.exec(title);
  return numbered ? { prefix: numbered[1].trim(), rest: title } : null;
}

/** @param {number} n @param {number} width */
const pad = (n, width) => String(n).padStart(width, '0');

/**
 * Run the structure builder on `project` (changed in place) and report what it did. To
 * preview, use previewStructure().
 *
 * @param {Project} project
 * @param {StructureOptions} [options]
 * @returns {{changes: StructureChange[]}}
 * @throws {Error} when an id it needs is taken by a page with content of its own; nothing
 *   is guaranteed to be unchanged then, so callers work on a copy (see previewStructure)
 */
export function structureProject(project, options = {}) {
  const opts = {
    renumber: false,
    index: true,
    backKey: true,
    menuTitle: project.publisher.name || project.name,
    menuSubtitle: '',
    maxEntries: MAX_ENTRIES,
    autoGroups: true,
    groups: [],
    style: {},
    ...options,
  };
  const maxEntries = Math.min(MAX_ENTRIES, Math.max(MIN_ENTRIES, Math.floor(opts.maxEntries)));
  const base = project.base;
  /** @type {StructureChange[]} */
  const changes = [];

  // ---- 1. pages and sub-page chains ---------------------------------------------------
  const ids = Object.keys(project.pages);
  /** The page before in a chain of sub-pages exists, so this is a follow-up, not a first page. */
  const isFollowUp = (/** @type {string} */ id) => id.slice(-1) !== 'a' && !!project.pages[id.slice(0, -1) + String.fromCharCode(id.charCodeAt(id.length - 1) - 1)];
  /** @type {Map<string, string[]>} head id -> ids of its chain a, b, c */
  const chains = new Map();
  for (const id of ids) {
    if (isFollowUp(id)) {
      continue;
    }
    const chain = [id];
    for (let n = nextSubPage(id); n && project.pages[n]; n = nextSubPage(n)) {
      chain.push(n);
    }
    chains.set(id, chain);
  }
  const generated = (/** @type {string} */ id) => !!project.pages[id].auto;
  const heads = [...chains.keys()].filter((id) => id !== project.start && !generated(id));

  // ---- 2. which heads the Leitseite lists ---------------------------------------------
  // A page a user menu already links to is placed; the rest hangs off the Leitseite. Links
  // to the start page (back keys) and '#' to the next sub-page place nothing.
  const placed = new Set();
  /** @type {Map<string, string[]>} */
  const edges = new Map();
  for (const [id, p] of Object.entries(project.pages)) {
    if (generated(id)) {
      continue;
    }
    const out = [];
    for (const target of Object.values(p.doc.meta.links)) {
      const to = resolveTarget(target);
      if (to !== project.start && to !== nextSubPage(id) && project.pages[to]) {
        placed.add(to);
        out.push(to);
      }
    }
    const next = nextSubPage(id);
    if (next && project.pages[next]) {
      out.push(next);
    }
    edges.set(id, out);
  }
  const listed = new Set(heads.filter((id) => !placed.has(id)));
  const reached = new Set();
  /** @param {string[]} seeds */
  const expand = (seeds) => {
    const queue = [...seeds];
    while (queue.length > 0) {
      const at = /** @type {string} */ (queue.shift());
      if (reached.has(at)) {
        continue;
      }
      reached.add(at);
      queue.push(...(edges.get(at) ?? []));
    }
  };
  expand([...listed, ...(edges.get(project.start) ?? [])]);
  // Pages that only link to each other in a ring would never be reached: list the first of them.
  for (const id of heads) {
    if (!reached.has(id)) {
      listed.add(id);
      expand([id]);
    }
  }
  const top = heads.filter((id) => listed.has(id));

  // ---- 3. groups ------------------------------------------------------------------------
  /** @typedef {{kind: 'page', head: string, label: string} | {kind: 'group', key: string, title: string, members: {head: string, label: string}[]}} Entry */
  /** @type {Map<string, {title: string, members: {head: string, label: string}[]}>} */
  const groups = new Map();
  const grouped = new Set();
  for (const g of opts.groups) {
    const members = g.pages.filter((id) => top.includes(id) && !grouped.has(id));
    if (members.length > 0 && g.title.trim() !== '') {
      const title = g.title.trim();
      groups.set(title, { title, members: members.map((head) => ({ head, label: baseTitle(project.pages[head].title) })) });
      members.forEach((id) => grouped.add(id));
    }
  }
  if (opts.autoGroups) {
    /** @type {Map<string, {head: string, label: string}[]>} */
    const byPrefix = new Map();
    for (const head of top) {
      const split = grouped.has(head) ? null : splitTitle(baseTitle(project.pages[head].title));
      if (split && split.prefix !== '') {
        byPrefix.set(split.prefix, [...(byPrefix.get(split.prefix) ?? []), { head, label: split.rest }]);
      }
    }
    for (const [prefix, members] of byPrefix) {
      if (members.length >= 2 && !groups.has(prefix)) {
        groups.set(prefix, { title: prefix, members });
        members.forEach((m) => grouped.add(m.head));
      }
    }
  }
  /** @type {Entry[]} */
  const entries = [];
  for (const head of top) {
    if (!grouped.has(head)) {
      entries.push({ kind: 'page', head, label: baseTitle(project.pages[head].title) });
      continue;
    }
    for (const [key, g] of groups) {
      if (g.members[0].head === head) {
        entries.push({ kind: 'group', key, title: g.title, members: g.members });
      }
    }
  }
  // The first page of a user group may not be its first member in project order.
  for (const [key, g] of groups) {
    if (!entries.some((e) => e.kind === 'group' && e.key === key)) {
      const at = entries.findIndex((e) => e.kind === 'page' && g.members.some((m) => m.head === e.head));
      entries.splice(Math.max(at, 0), 0, { kind: 'group', key, title: g.title, members: g.members });
    }
  }
  const visible = entries.filter((e) => e.kind === 'group' || !grouped.has(e.head));

  // ---- 4. the pages generated earlier --------------------------------------------------
  /** @type {Map<string, string[]>} "role:key" -> ids in sub-page order */
  const earlier = new Map();
  for (const id of ids) {
    const a = project.pages[id].auto;
    if (a) {
      earlier.set(`${a.role}:${a.key}`, [...(earlier.get(`${a.role}:${a.key}`) ?? []), id]);
    }
  }

  // ---- 5. renumber ----------------------------------------------------------------------
  /** @type {Map<string, string>} */
  const renames = new Map();
  /** @param {string[]} oldIds @param {string} stem new ids stem + letters */
  const mapChain = (oldIds, stem) => {
    oldIds.forEach((old, k) => renames.set(old, `${stem}${String.fromCharCode(97 + k)}`));
  };
  const slotWidth = String(visible.length).length;
  /** @type {Map<string, string>} group key -> id of its menu */
  const groupId = new Map();
  if (opts.renumber) {
    visible.forEach((e, i) => {
      const slot = `${base}${pad(i + 1, slotWidth)}`;
      if (e.kind === 'page') {
        mapChain(/** @type {string[]} */ (chains.get(e.head)), slot);
        return;
      }
      groupId.set(e.key, `${slot}a`);
      const old = earlier.get(`group:${e.key}`);
      if (old) {
        mapChain(old, slot);
      }
      const width = String(e.members.length).length;
      e.members.forEach((m, j) => mapChain(/** @type {string[]} */ (chains.get(m.head)), `${slot}${pad(j + 1, width)}`));
    });
    const index = earlier.get('index:index');
    if (opts.index && index) {
      mapChain(index, `${base}${pad(0, slotWidth)}`);
    }
  }
  for (const [from, to] of [...renames]) {
    if (from === to) {
      renames.delete(from);
    }
  }
  if (renames.size > 0) {
    for (const to of renames.values()) {
      if (project.pages[to] && !renames.has(to)) {
        throw new Error(`Cannot give a page the number ${to}: it is taken by a page of its own. Page ${to} stays; renumbering was not done.`);
      }
    }
    // Two phases, so that 77772a -> 77771a while 77771a -> 77772a does not collide.
    /** @type {[string, string, string][]} */
    const steps = [...renames].map(([from, to], i) => [from, `${base}${'9'.repeat(8)}${i}z`, to]);
    for (const [from, temp] of steps) {
      renamePage(project, from, temp);
    }
    for (const [from, temp, to] of steps) {
      renamePage(project, temp, to);
      changes.push({ type: 'renumber', page: from, to });
    }
  }
  const idOf = (/** @type {string} */ id) => renames.get(id) ?? id;

  // ---- 6. ids of the pages to generate -------------------------------------------------
  const taken = new Set(Object.keys(project.pages));
  /** @returns {string} */
  const freeId = () => {
    for (let n = 1; n < 100000; n++) {
      const id = `${base}${n}a`;
      if (!taken.has(id)) {
        taken.add(id);
        return id;
      }
    }
    throw new Error('No free page number left below the base number.');
  };
  for (const e of visible) {
    if (e.kind === 'group' && !groupId.has(e.key)) {
      groupId.set(e.key, earlier.get(`group:${e.key}`)?.[0] ?? freeId());
    }
  }
  const indexOld = earlier.get('index:index')?.[0];
  const indexId = !opts.index
    ? null
    : opts.renumber ? `${base}${pad(0, slotWidth)}a` : indexOld ?? (taken.has(`${base}0a`) ? freeId() : `${base}0a`);

  // ---- 7. generate ----------------------------------------------------------------------
  /** @type {Set<string>} */
  const kept = new Set();
  /**
   * Menu pages for `items`, chained with '#' when more than `maxEntries` entries.
   *
   * @param {'start' | 'group'} role
   * @param {string} key
   * @param {string} firstId
   * @param {string} title
   * @param {string} subtitle
   * @param {{label: string, target: string}[]} items
   * @param {boolean} back
   */
  const generateMenu = (role, key, firstId, title, subtitle, items, back) => {
    const count = Math.ceil(items.length / maxEntries);
    const partIds = [firstId];
    for (let i = 1; i < count; i++) {
      const next = nextSubPage(/** @type {string} */ (partIds[i - 1]));
      if (!next) {
        throw new Error('Too many menu entries: the sub-page letters ran out.');
      }
      partIds.push(next);
    }
    partIds.forEach((id, i) => {
      const part = items.slice(i * maxEntries, (i + 1) * maxEntries).map((it, k) => ({ key: String(k + 1), ...it }));
      const menu = [...part];
      if (i < count - 1) {
        menu.push({ key: '#', label: 'weiter', target: partIds[i + 1] });
      }
      if (back) {
        menu.push({ key: '0', label: 'Leitseite', target: project.start });
      }
      // Title bar columns (templates.js): right edge 38, the title starts at 5 behind the icon, at 2 without.
      const room = 38 - (opts.style.icon === false ? 2 : 5) - (opts.style.logo ? opts.style.logo.length + 1 : 0);
      const pageTitle = fit(title, room);
      const pageSubtitle = count > 1 ? `${subtitle ? `${subtitle}  ` : ''}${i + 1}/${count}` : subtitle;
      const doc = menuPage({ ...opts.style, title: pageTitle, subtitle: pageSubtitle || undefined, items: menu });
      place(id, role, key, title, JSON.stringify([pageTitle, pageSubtitle, menu, opts.style]), doc);
    });
  };

  /**
   * Add or refresh one generated page; never touches one the user wrote or edited.
   *
   * @param {string} id
   * @param {'start' | 'group' | 'index'} role
   * @param {string} key
   * @param {string} title
   * @param {string} sig
   * @param {PageDocument} doc
   * @returns {boolean} false when the page was left alone
   */
  const place = (id, role, key, title, sig, doc) => {
    kept.add(id);
    const page = project.pages[id];
    const auto = { role, key, sig, hash: docHash(doc) };
    if (!page) {
      addPage(project, id, { title, doc }).auto = auto;
      changes.push({ type: 'create', page: id, role, title });
      return true;
    }
    if (page.auto && page.auto.role === role && page.auto.key === key) {
      if (page.auto.sig === sig) {
        return true;
      }
      if (docHash(page.doc) !== page.auto.hash) {
        changes.push({ type: 'keep', page: id, role });
        return false;
      }
      page.doc = doc;
      page.auto = auto;
      if (role !== 'start') {
        page.title = title;
      }
      changes.push({ type: 'update', page: id, role });
      return true;
    }
    if (role === 'start' && id === project.start && isEmptyDoc(page.doc)) {
      page.doc = doc;
      page.auto = auto;
      changes.push({ type: 'update', page: id, role });
      return true;
    }
    if (role === 'start' && id === project.start) {
      changes.push({ type: 'note', code: 'start-own-content', page: id });
      return false;
    }
    throw new Error(`Cannot generate page ${id}: the page exists and has content of its own.`);
  };

  /** @type {{label: string, target: string}[]} */
  const startItems = visible.map((e) => (e.kind === 'page'
    ? { label: fit(e.label, LABEL_ROOM), target: idOf(e.head) }
    : { label: fit(e.title, LABEL_ROOM), target: /** @type {string} */ (groupId.get(e.key)) }));
  if (indexId) {
    startItems.push({ label: 'Inhaltsverzeichnis', target: indexId });
  }
  const startTitle = fit(opts.menuTitle, 28);
  if (startItems.length > 0) {
    generateMenu('start', 'start', project.start, startTitle, opts.menuSubtitle, startItems, false);
  }
  for (const e of visible) {
    if (e.kind === 'group') {
      generateMenu('group', e.key, /** @type {string} */ (groupId.get(e.key)), e.title, '', e.members.map((m) => ({ label: fit(m.label, LABEL_ROOM), target: idOf(m.head) })), opts.backKey);
    }
  }
  if (indexId) {
    // Every page a visitor can start at: the first page of each text, not the generated ones.
    const content = Object.keys(project.pages).filter((id) => !project.pages[id].auto && id !== project.start && !isFollowUp(id));
    /** @type {Record<string, {title: string}>} */
    const listing = {};
    for (const id of content) {
      listing[id] = { title: fit(baseTitle(project.pages[id].title), INDEX_ROOM - id.length) };
    }
    if (content.length > 0) {
      const per = 15;
      const count = Math.ceil(content.length / per);
      const partIds = [indexId];
      for (let i = 1; i < count; i++) {
        partIds.push(/** @type {string} */ (nextSubPage(partIds[i - 1])));
      }
      const hint = opts.backKey ? 'Leitseite: 0' : undefined;
      const docs = projectIndex(/** @type {Project} */ (/** @type {unknown} */ ({ pages: listing })), { ...opts.style, ids: partIds, hint });
      const sig = JSON.stringify([listing, hint, opts.style]);
      docs.forEach((doc, i) => place(partIds[i], 'index', 'index', 'Inhaltsverzeichnis', `${sig}#${i}`, doc));
    }
  }

  // Generated pages nobody asks for any more (a menu that shrank, a group that vanished).
  for (const [id, p] of Object.entries(project.pages)) {
    if (p.auto && !kept.has(id) && id !== project.start) {
      removePage(project, id);
      changes.push({ type: 'remove', page: id, role: p.auto.role });
    }
  }

  // ---- 8. links -------------------------------------------------------------------------
  /** @param {string} id @param {string} key @param {string} target */
  const link = (id, key, target) => {
    const links = project.pages[id].doc.meta.links;
    applyOp(project.pages[id].doc, { type: 'meta', patch: { links: { ...links, [key]: target } } });
    changes.push({ type: 'link', page: id, key, to: target });
  };
  const startPage = project.pages[project.start];
  if (startPage && !startPage.auto && startItems.length > 0 && !isEmptyDoc(startPage.doc)) {
    // The Leitseite is the user's own: it cannot show the entries, but the keys still work.
    startItems.slice(0, maxEntries).forEach((item, i) => {
      const key = String(i + 1);
      if (!(key in startPage.doc.meta.links)) {
        link(project.start, key, item.target);
      }
    });
  }
  for (const id of Object.keys(project.pages)) {
    const links = project.pages[id].doc.meta.links;
    const next = nextSubPage(id);
    if (next && project.pages[next] && !('#' in links)) {
      link(id, '#', next);
    }
    if (opts.backKey && id !== project.start && !('0' in project.pages[id].doc.meta.links)) {
      link(id, '0', project.start);
    }
  }
  return { changes };
}

/**
 * What structureProject() would do, on a copy.
 *
 * @param {Project} project
 * @param {StructureOptions} [options]
 * @returns {StructureChange[]}
 * @throws {Error} as structureProject()
 */
export function previewStructure(project, options = {}) {
  return structureProject(structuredClone(project), options).changes;
}
