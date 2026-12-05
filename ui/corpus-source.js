/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The corpus as a navigation source: remembers which corpus page is shown, loads the
 * pages that links lead to on demand, and offers the corpus as a virtual project so that
 * Browse mode can walk through it like through an offering.
 */

import { fetchSamplePage, findCorpusPage } from './samples.js';
import { findVirtualPage } from './directory-source.js';
import { pageIdOfPath, rootOfPath } from './corpus-nav.js';
import { decodeWithSnapshots } from '../core/decode.js';
import { documentFromState } from '../core/document.js';

/** @typedef {import('../core/types').Project} Project */
/** @typedef {import('../core/types').ProjectPage} ProjectPage */
/** @typedef {import('../core/io/serverpage.js').ServerMeta & {publisher_name?: string}} PageMetaFile */

/**
 * @typedef {object} CorpusPage
 * @property {string} path path below data/ ("1049/0531a")
 * @property {string} id page id as typed ("10490531a")
 * @property {Uint8Array} bytes
 * @property {PageMetaFile} meta
 */

/**
 * @param {string} path
 * @param {import('./samples.js').SamplePage} sample
 * @returns {CorpusPage}
 */
export function corpusPage(path, sample) {
  return { path, id: pageIdOfPath(path), bytes: sample.bytes, meta: sample.meta };
}

/**
 * A page of the corpus as a page of a project: the decoded final screen plus the links and
 * the publisher of the page, which Browse mode draws into the header line.
 *
 * @param {CorpusPage} page
 * @returns {ProjectPage}
 */
export function projectPageOf(page) {
  const meta = page.meta;
  const doc = documentFromState(decodeWithSnapshots(page.bytes).state, {
    links: meta.links ?? {},
    // The server draws its own two-line header for "!BTX"; the plain name stands in for it.
    publisherName: meta.publisher_name === '!BTX' ? 'Bildschirmtext' : meta.publisher_name,
    publisherColor: meta.publisher_color,
  });
  return { title: page.id, doc };
}

export function createCorpusSource() {
  /** @type {CorpusPage | null} */
  let current = null;
  /** @type {string[]} paths left by clicking, for "*#" */
  const history = [];
  /** @type {Project | null} */
  let virtual = null;
  /** @type {Map<string, string>} page id of the virtual project -> corpus path */
  const paths = new Map();

  return {
    /** The corpus page shown in View mode, or null when the shown page has another source. */
    get current() {
      return current;
    },
    /** @param {CorpusPage} page */
    setCurrent(page) {
      current = page;
      virtual = null;
    },
    /** Forget the page, e.g. when something else (a local file, the welcome page) is shown. */
    clear() {
      current = null;
      virtual = null;
      history.length = 0;
    },
    /** @param {string} path */
    pushHistory(path) {
      history.push(path);
    },
    /** @returns {string | undefined} */
    popHistory() {
      return history.pop();
    },

    /**
     * @param {string} pageId
     * @returns {Promise<string | null>} the corpus path the id stands for
     */
    find(pageId) {
      return findCorpusPage(pageId, current ? rootOfPath(current.path) : '');
    },

    /**
     * Whether Browse mode can walk the corpus from the page that is shown.
     * @returns {boolean}
     */
    canBrowse() {
      return current !== null;
    },

    /**
     * The corpus as a project that starts empty and fills as pages are visited.
     * @returns {Project}
     */
    browseProject() {
      if (!current) {
        throw new Error('No corpus page is shown'); // i18n-ok programming error
      }
      if (!virtual) {
        virtual = {
          format: 'btx-project',
          version: 1,
          name: 'bildschirmtext',
          base: '',
          publisher: { name: 'Bildschirmtext', color: 7 },
          start: current.id,
          pages: { [current.id]: projectPageOf(current) },
        };
        paths.clear();
        paths.set(current.id, current.path);
      }
      return virtual;
    },

    /**
     * Leave an offering that is open in the editor for a page it does not have, such as the
     * overview *0#: the corpus is browsed from there on, in the same Browse session.
     *
     * @param {string} target page number as typed after "*"
     * @param {string} originId page the user comes from; it is carried over when it is one of
     *   ours, so that "*#" returns to it
     * @returns {Promise<{project: Project, id: string, origin: string | null} | null>} null when no page has that number
     */
    async openFrom(target, originId) {
      const path = await findCorpusPage(target, '');
      if (!path) {
        return null;
      }
      const id = pageIdOfPath(path);
      virtual = {
        format: 'btx-project',
        version: 1,
        name: 'bildschirmtext',
        base: '',
        publisher: { name: 'Bildschirmtext', color: 7 },
        start: id,
        pages: {},
      };
      paths.clear();
      await this.loadInto(virtual, id);
      // A page of the user's own project is not ours to fetch; only our offerings can be returned to.
      const origin = (await findVirtualPage(originId)) ? originId : null;
      if (origin) {
        await this.loadInto(virtual, origin);
      }
      return { project: virtual, id, origin };
    },

    /**
     * @param {Project} project
     * @returns {boolean} whether the project is the virtual corpus project
     */
    owns(project) {
      return project === virtual;
    },

    /**
     * @param {string} pageId page id of the virtual project
     * @returns {string | undefined} where the page lives in the corpus, for the address
     */
    pathOf(pageId) {
      return paths.get(pageId);
    },

    /**
     * Fetch the page a page id stands for into the virtual project, if the corpus has it.
     *
     * @param {Project} project
     * @param {string} pageId
     * @returns {Promise<boolean>} whether the project has the page now
     */
    async loadInto(project, pageId) {
      if (project.pages[pageId]) {
        return true;
      }
      const path = await this.find(pageId);
      if (!path) {
        return false;
      }
      project.pages[pageId] = projectPageOf(corpusPage(path, await fetchSamplePage(path)));
      paths.set(pageId, path);
      return true;
    },
  };
}

/** @typedef {ReturnType<typeof createCorpusSource>} CorpusSource */
