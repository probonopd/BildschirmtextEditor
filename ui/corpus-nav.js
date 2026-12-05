/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Following links among the pages of the bildschirmtext corpus: which stored page a
 * page id stands for, and what the keys of a click mean on a page. Pure logic (no network,
 * no DOM), so it is tested without a browser (tests/unit/corpus-nav.test.js).
 */

import { resolveTarget, nextSubPage } from '../core/project.js';

/**
 * What the corpus holds, as far as navigation needs to know.
 *
 * @typedef {object} CorpusIndex
 * @property {Set<string>} dirs directories below data/, without trailing slash ("1049", "hist/10/57575")
 * @property {Set<string>} files files below data/ ("1049/0531a.meta")
 */

/**
 * The server looks for a page below these directories, in this order (neu-ulm.py,
 * create_page). The rest of the corpus (hist/12) is only reachable by its path.
 */
export const SERVER_ROOTS = ['', 'hist/10/', 'hist/11/'];

/**
 * @param {{path: string, type: string}[]} entries entries of the GitHub tree API
 * @returns {CorpusIndex}
 */
export function indexFromTree(entries) {
  /** @type {CorpusIndex} */
  const index = { dirs: new Set(), files: new Set() };
  for (const e of entries) {
    if (!e.path.startsWith('data/')) {
      continue;
    }
    const rel = e.path.slice('data/'.length);
    (e.type === 'tree' ? index.dirs : index.files).add(rel);
  }
  return index;
}

/**
 * The page the server sends for a page id: per root the longest prefix of the id that is a
 * directory, the rest of the id is the file name. A page needs its .meta. The sub-page
 * letter "a" is assumed for an id that ends in a digit.
 *
 * @param {CorpusIndex} index
 * @param {string} pageId e.g. "10490531a" or "1049053"
 * @param {string} [contextRoot] root of the page the user comes from, tried last when it is
 *   not one of the server's (so "#" works on the pages of hist/12, which the server never sends)
 * @returns {string | null} path below data/ without extension ("1049/0531a"), or null
 */
export function resolvePageId(index, pageId, contextRoot = '') {
  if (!/^[0-9]+[a-z]?$/.test(pageId)) {
    return null;
  }
  const id = resolveTarget(pageId);
  const roots = SERVER_ROOTS.includes(contextRoot) ? SERVER_ROOTS : [...SERVER_ROOTS, contextRoot];
  for (const root of roots) {
    for (let i = id.length - 1; i >= 0; i--) {
      const dir = root + id.slice(0, i + 1);
      if (index.dirs.has(dir)) {
        const rest = id.slice(i + 1);
        if (rest !== '' && index.files.has(`${dir}/${rest}.meta`)) {
          return `${dir}/${rest}`;
        }
        break;
      }
    }
  }
  return null;
}

/**
 * @param {string} path e.g. "hist/10/57575/a" or "1049/0531a"
 * @returns {string} the page id a user types for it: "57575a", "10490531a"
 */
export function pageIdOfPath(path) {
  // "virt/..." are pages of our own (ui/directory-source.js): the directories and the offerings.
  return path.replace(/^(hist\/\d+|virt\/[a-z]+)\//, '').replaceAll('/', '');
}

/**
 * @param {string} path
 * @returns {string} the root the page lives in: "" or "hist/12/"
 */
export function rootOfPath(path) {
  const m = /^hist\/\d+\//.exec(path);
  return m ? m[0] : '';
}

/**
 * What the keys of a click or of typing "*page#" mean on a page.
 *
 * @typedef {{type: 'goto', target: string} | {type: 'back'} | {type: 'none', reason: 'noNext' | 'unknownKey'}} NavAction
 */

/**
 * @param {string[]} keys keys typed, as on a decoder keyboard ("*", "1", "2", "#", ...)
 * @param {Record<string, string>} links link keys of the page
 * @param {string} currentId page id of the page shown
 * @returns {NavAction}
 */
export function interpretKeys(keys, links, currentId) {
  const typed = keys.join('');
  if (typed === '*#') {
    return { type: 'back' };
  }
  if (typed.startsWith('*') && typed.endsWith('#')) {
    return { type: 'goto', target: resolveTarget(typed.slice(1, -1)) };
  }
  if (typed === '#') {
    const next = '#' in links ? resolveTarget(links['#']) : nextSubPage(currentId);
    return next ? { type: 'goto', target: next } : { type: 'none', reason: 'noNext' };
  }
  const key = typed.replace(/#$/, '');
  return key in links ? { type: 'goto', target: resolveTarget(links[key]) } : { type: 'none', reason: 'unknownKey' };
}
