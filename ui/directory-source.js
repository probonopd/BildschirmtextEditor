/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Pages that the corpus does not hold but that *0# leads to: the three directories
 * (core/directory.js) and the pages of our own offerings. They look like corpus pages to the
 * rest of the viewer: a path ("virt/dir/01a", "virt/offer/19831a"), a stream, a meta. So
 * clicks, Browse mode, the back stack and the address (#sample=virt/dir/01a) need no special
 * case; ui/samples.js asks this module first.
 *
 * Why the offerings are loaded here: the directories link to *1983#, *1977# and *1985#, and
 * following such a link must open our course in the same session instead of leaving it.
 */

import { getLang } from './i18n.js';
import { corpusStatus } from './online.js';
import { OFFERINGS, fetchOffering } from './offerings.js';
import { buildDirectory, OVERVIEW_LINKS } from '../core/directory.js';
import { resolveTarget } from '../core/project.js';
import { encode } from '../core/encoder.js';

/** @typedef {import('../core/types').Project} Project */
/** @typedef {import('../core/types').PageDocument} PageDocument */
/** @typedef {import('./samples.js').SamplePage} SamplePage */

/** Path prefixes of the two kinds of virtual pages. */
const DIR_PREFIX = 'virt/dir/';
const OFFER_PREFIX = 'virt/offer/';

/** The corpus page whose keys 1 to 3 lead to the directories. */
const OVERVIEW_PATH = '0/a';

/** @type {Promise<{index: any, topics: any}> | null} */
let dataPromise = null;
/** @type {Map<string, Map<string, import('../core/directory.js').DirectoryPage>>} */
const directories = new Map();
/** @type {Map<string, Promise<Project>>} */
const projects = new Map();

/** @returns {Promise<{index: any, topics: any}>} */
function loadData() {
  dataPromise ??= (async () => {
    const [index, topics] = await Promise.all(['corpus-index.json', 'corpus-topics.json'].map(async (name) => {
      const url = new URL(`../data/${name}`, import.meta.url);
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`${url}: HTTP ${response.status}`); // i18n-ok
      }
      return response.json();
    }));
    return { index, topics };
  })();
  dataPromise.catch(() => {
    dataPromise = null;
  });
  return dataPromise;
}

/** @returns {'de' | 'en'} */
function lang() {
  return getLang() === 'de' ? 'de' : 'en';
}

/** @returns {Promise<Map<string, import('../core/directory.js').DirectoryPage>>} */
async function directory() {
  const l = lang();
  const corpus = corpusStatus.online;
  const key = `${l}:${corpus}`;
  let pages = directories.get(key);
  if (!pages) {
    const { index, topics } = await loadData();
    pages = buildDirectory(index, topics, l, { corpus });
    directories.set(key, pages);
  }
  return pages;
}

/**
 * @param {string} id
 * @returns {{id: string, base: string} | undefined} the offering whose page numbers the id starts with
 */
function offeringOf(id) {
  return OFFERINGS
    .map((o) => ({ id: o.id, base: o.page.slice(1, -1) }))
    .find((o) => id.startsWith(o.base));
}

/**
 * @param {string} offeringId
 * @returns {Promise<Project>} the offering in the interface language, loaded once
 */
function offeringProject(offeringId) {
  const key = `${offeringId}:${lang()}`;
  let project = projects.get(key);
  if (!project) {
    project = fetchOffering(offeringId);
    projects.set(key, project);
    project.catch(() => projects.delete(key));
  }
  return project;
}

/**
 * Where a page id leads if it is one of ours.
 *
 * @param {string} pageId as typed, "01", "02a", "19831"
 * @returns {Promise<string | null>} a path for fetchVirtualPage, or null for every other page
 */
export async function findVirtualPage(pageId) {
  const id = resolveTarget(pageId);
  if (/^0[1-3]/.test(id) && (await directory()).has(id)) {
    return `${DIR_PREFIX}${id}`;
  }
  const offering = offeringOf(id);
  if (offering && (await offeringProject(offering.id)).pages[id]) {
    return `${OFFER_PREFIX}${id}`;
  }
  return null;
}

/**
 * The meta the viewer reads from a corpus page: links and the publisher of the header line
 * (publisher_name is read by ui/corpus-source.js, but not part of the server's own meta type).
 *
 * @param {Record<string, string>} links
 * @param {string} name
 * @param {number} color
 * @returns {SamplePage['meta']}
 */
function pageMeta(links, name, color) {
  return /** @type {SamplePage['meta']} */ (/** @type {unknown} */ ({ links, publisher_name: name, publisher_color: color }));
}

/**
 * @param {string} path
 * @returns {Promise<SamplePage | null>} null if the path is not a virtual page
 */
export async function fetchVirtualPage(path) {
  if (path.startsWith(DIR_PREFIX)) {
    const page = (await directory()).get(path.slice(DIR_PREFIX.length));
    if (!page) {
      throw new Error(`No directory page ${path}`); // i18n-ok
    }
    // The server draws "Bildschirmtext" in the header of its own pages.
    return { bytes: encode(page.doc).bytes, meta: pageMeta(page.doc.meta.links, 'Bildschirmtext', 7) };
  }
  if (path.startsWith(OFFER_PREFIX)) {
    const id = path.slice(OFFER_PREFIX.length);
    const offering = offeringOf(id);
    const project = offering ? await offeringProject(offering.id) : null;
    const doc = project?.pages[id]?.doc;
    if (!project || !doc) {
      throw new Error(`No page ${id}`); // i18n-ok
    }
    return {
      bytes: encode(doc).bytes,
      meta: pageMeta(doc.meta.links, doc.meta.publisherName ?? project.publisher.name, doc.meta.publisherColor ?? project.publisher.color),
    };
  }
  return null;
}

/**
 * The corpus page *0# names the three directories but links nothing to them; the keys are
 * added here, so that the page file stays what the corpus has.
 *
 * @template {Record<string, any>} M
 * @param {string} path
 * @param {M} meta
 * @returns {M}
 */
export function withOverviewLinks(path, meta) {
  return path === OVERVIEW_PATH ? { ...meta, links: { ...meta.links, ...OVERVIEW_LINKS } } : meta;
}
