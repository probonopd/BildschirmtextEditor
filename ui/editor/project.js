/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The open project (core/project.js): a provider's pages that link to each other.
 * The controller keeps the project in the app state, makes the session edit the document
 * of the selected page, and offers the operations the Pages panel needs. Edits go straight
 * into the page documents, so the project is always up to date.
 */

import {
  createProject, addPage, removePage, renamePage, projectToJson, projectFromJson, nextSubPage,
} from '../../core/project.js';
import { structureProject, previewStructure } from '../../core/autostructure.js';
import { t } from '../i18n.js';
import { findHotspots } from '../page-links.js';
import { interpretKeys } from '../corpus-nav.js';
import { zipStore } from '../../core/io/zip.js';
import { exportProject } from '../../core/io/serverexport.js';
import { importServerZip } from '../../core/io/serverimport.js';
import { exportBtl, importBtl } from '../../core/io/btl.js';

/** @typedef {import('../../core/types').Project} Project */
/** @typedef {import('../../core/types').PageDocument} PageDocument */
/** @typedef {import('./session.js').Session} Session */
/** @typedef {ReturnType<typeof import('../store.js').createStore<import('../model.js').AppState>>} AppStore */

const KEY = 'btx-editor:project-autosave:v1';
const TOUCH_DELAY_MS = 400;
const SAVE_DELAY_MS = 1000;

/**
 * An unused page id near `from`: the next sub-page letter, otherwise the next free
 * "<base><n>a" (choice n of the start page leads to <base>na, reference docs/learn/projects.md).
 *
 * @param {Project} project
 * @param {string} [from]
 * @returns {string}
 */
export function suggestPageId(project, from) {
  const next = from ? nextSubPage(from) : null;
  if (next && !project.pages[next]) {
    return next;
  }
  for (let n = 1; n < 1000; n++) {
    const id = `${project.base}${n}a`;
    if (!project.pages[id]) {
      return id;
    }
  }
  return `${project.base}0a`;
}

/**
 * @param {AppStore} app
 * @param {Session} session
 */
export function createProjectController(app, session) {
  /** @type {Project | null} */
  let project = null;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let touchTimer = null;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let saveTimer = null;
  /** The project as it was before the last automatic structure, for one undo step. */
  /** @type {string | null} */
  let structureUndo = null;

  function touchNow() {
    touchTimer = null;
    app.set({ projectRev: app.get().projectRev + 1 });
    scheduleSave();
  }

  function touch() {
    if (touchTimer) {
      clearTimeout(touchTimer);
    }
    touchTimer = setTimeout(touchNow, TOUCH_DELAY_MS);
  }

  function scheduleSave() {
    if (!project) {
      return;
    }
    if (saveTimer) {
      clearTimeout(saveTimer);
    }
    saveTimer = setTimeout(() => {
      try {
        if (project) {
          localStorage.setItem(KEY, JSON.stringify({ json: projectToJson(project), savedAt: Date.now() }));
        }
      } catch {
        // Private window or full storage: autosave is a convenience only.
      }
    }, SAVE_DELAY_MS);
  }

  session.onChange(() => {
    if (project) {
      touch();
    }
  });

  /** @param {string} id */
  function select(id) {
    const page = project?.pages[id];
    if (!project || !page) {
      throw new Error(t('project.error.noPage', { id }));
    }
    session.open(page.doc, id);
    app.set({ currentPage: id, hotspots: findHotspots(page.doc, page.doc.meta.links) });
  }

  /** Pages left by clicking in View mode, so that "*#" can go back as on a terminal. */
  /** @type {string[]} */
  const viewHistory = [];

  // In View mode a click on a page number or menu entry opens that page of the project,
  // the way the keys would have on a decoder (Browse mode handles its own clicks).
  document.addEventListener('btx-hotspot', (e) => {
    const { keys, mode } = /** @type {CustomEvent<{keys: string[], mode: string}>} */ (e).detail;
    const current = app.get().currentPage;
    if (mode !== 'view' || !project || !current) {
      return;
    }
    const action = interpretKeys(keys, project.pages[current]?.doc.meta.links ?? {}, current);
    if (action.type === 'back') {
      const back = viewHistory.pop();
      if (back && project.pages[back]) {
        select(back);
      }
    } else if (action.type === 'goto' && project.pages[action.target]) {
      viewHistory.push(current);
      select(action.target);
    }
  });

  /**
   * @param {Project} next
   * @param {boolean} [autosave] false for generated offerings: they can be fetched again, so
   *   storing megabytes of them would only offer to "restore" them on the next visit
   */
  function load(next, autosave = true) {
    project = next;
    structureUndo = null;
    app.set({ project: next, projectRev: app.get().projectRev + 1 });
    select(next.start);
    if (autosave) {
      scheduleSave();
    }
  }

  /**
   * Show a page again after the structure changed the documents under it.
   * @param {string | null} id
   */
  function reopen(id) {
    if (!project) {
      return;
    }
    select(id && project.pages[id] ? id : project.start);
    touchNow();
  }

  const controller = {
    get project() { return project; },

    /**
     * @param {{name: string, base: string, publisherName?: string, publisherColor?: number}} opts
     * @param {boolean} [fromCurrent] use the page being edited as the Leitseite
     */
    create(opts, fromCurrent = false) {
      const p = createProject(opts);
      if (fromCurrent) {
        p.pages[p.start].doc = session.doc;
      }
      load(p);
    },

    /**
     * @param {Project} p
     * @param {boolean} [autosave]
     */
    open: load,
    select,

    /**
     * @param {string} id
     * @param {string} title
     * @param {PageDocument} [doc]
     */
    add(id, title, doc) {
      if (!project) {
        throw new Error(t('project.error.noProject'));
      }
      addPage(project, id, { title, doc });
      touchNow();
    },

    /** @param {string} id @returns {number} links removed */
    remove(id) {
      if (!project) {
        return 0;
      }
      const wasCurrent = app.get().currentPage === id;
      const { removedLinks } = removePage(project, id);
      if (wasCurrent) {
        select(project.start);
      }
      touchNow();
      return removedLinks.length;
    },

    /** @param {string} oldId @param {string} newId @returns {number} links updated */
    rename(oldId, newId) {
      if (!project) {
        return 0;
      }
      const n = renamePage(project, oldId, newId);
      if (app.get().currentPage === oldId) {
        select(newId);
      }
      touchNow();
      return n;
    },

    /** @param {string} id */
    setStart(id) {
      if (project && project.pages[id]) {
        project.start = id;
        touchNow();
      }
    },

    /** @param {string} id @param {string} title */
    setTitle(id, title) {
      if (project?.pages[id]) {
        project.pages[id].title = title;
        touchNow();
      }
    },

    /**
     * What building the structure would do, without doing it.
     * @param {import('../../core/autostructure.js').StructureOptions} opts
     * @returns {import('../../core/autostructure.js').StructureChange[]}
     */
    previewStructure(opts) {
      if (!project) {
        throw new Error(t('project.error.noProject'));
      }
      return previewStructure(project, opts);
    },

    /**
     * Build the structure as one step that undoStructure() takes back.
     * @param {import('../../core/autostructure.js').StructureOptions} opts
     * @returns {import('../../core/autostructure.js').StructureChange[]}
     */
    applyStructure(opts) {
      if (!project) {
        throw new Error(t('project.error.noProject'));
      }
      // Fail on a copy first: the real project must not be left half changed.
      previewStructure(project, opts);
      const before = projectToJson(project);
      const { changes } = structureProject(project, opts);
      structureUndo = before;
      const current = app.get().currentPage;
      const renamed = changes.find((c) => c.type === 'renumber' && c.page === current);
      reopen(renamed?.to ?? current);
      return changes;
    },

    get canUndoStructure() { return structureUndo !== null; },

    undoStructure() {
      if (!project || structureUndo === null) {
        return;
      }
      const old = projectFromJson(structureUndo);
      structureUndo = null;
      // Keep the project object: other parts of the app hold it.
      Object.assign(project, old);
      reopen(app.get().currentPage);
    },

    /**
     * Leave the project; the page being edited stays as a single page.
     *
     * @param {boolean} [keepAutosave] true when the project is only set aside (going to the
     *   start page), so that its autosaved copy can still be restored
     */
    close(keepAutosave = false) {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      project = null;
      structureUndo = null;
      app.set({ project: null, currentPage: null, projectRev: app.get().projectRev + 1 });
      if (keepAutosave) {
        return;
      }
      try {
        localStorage.removeItem(KEY);
      } catch {
        // Nothing stored.
      }
    },

    touch: touchNow,
    json: () => (project ? projectToJson(project) : ''),

    /** @param {string} text */
    openJson(text) {
      load(projectFromJson(text));
    },

    /** @returns {Uint8Array} the ZIP of the bildschirmtext server data directory */
    exportZip() {
      if (!project) {
        throw new Error(t('project.error.noProject'));
      }
      return zipStore(exportProject(project));
    },

    /** @returns {Uint8Array} the project as a BTL file, the exchange format of the Btx center */
    exportBtl() {
      if (!project) {
        throw new Error(t('project.error.noProject'));
      }
      return exportBtl(project);
    },

    /**
     * @param {Uint8Array} bytes
     * @returns {string[]} warnings of the import
     */
    importBtl(bytes) {
      const { project: p, warnings } = importBtl(bytes);
      load(p);
      return warnings;
    },

    /**
     * @param {Uint8Array} zip
     * @returns {string[]} warnings of the import
     */
    importZip(zip) {
      const { project: p, warnings } = importServerZip(zip);
      load(p);
      return warnings;
    },

    /** @returns {{project: Project, savedAt: number} | null} */
    loadAutosave() {
      try {
        const raw = localStorage.getItem(KEY);
        if (!raw) {
          return null;
        }
        const data = JSON.parse(raw);
        return { project: projectFromJson(data.json), savedAt: Number(data.savedAt) || 0 };
      } catch {
        return null;
      }
    },
  };
  return controller;
}

/** @typedef {ReturnType<typeof createProjectController>} ProjectController */
