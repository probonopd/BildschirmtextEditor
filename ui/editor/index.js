/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Assembles the editor: session, tools, panels, shortcuts, encoder sync and
 * autosave. main.js creates one editor and calls into it for loading, new pages and mode
 * changes.
 */

import { createDocument, documentFromState, documentToJson } from '../../core/document.js';
import { $ } from '../dom.js';
import { createSession } from './session.js';
import { createTools, TOOL_INFO } from './tools.js';
import { createToolbar } from './toolbar.js';
import { createPalette } from './palette.js';
import { createAttributes } from './attributes.js';
import { createCharPicker } from './charpicker.js';
import { createDrcsEditor } from './drcs-editor.js';
import { createProblems } from './problems.js';
import { createEncodeSync } from './encodesync.js';
import { createStreamEdit } from './streamedit.js';
import { createAutosave, loadAutosave, clearAutosave, parseDocument } from './persist.js';
import { showBanner, confirmDialog } from './banner.js';
import { createProjectController, suggestPageId } from './project.js';
import { createPagesPanel } from './pages-panel.js';
import { newPageDialog } from './templates-dialog.js';
import { createImageImport } from './import-image.js';
import { createBrowse } from '../browse.js';

/** @typedef {ReturnType<typeof import('../state.js').createStore<import('../model.js').AppState>>} AppStore */

/**
 * @param {object} deps
 * @param {AppStore} deps.app
 * @param {import('../../core/catalog-types').Catalog} deps.catalog
 * @param {import('../pageview.js').PageView} deps.pageView
 * @param {(message: string, isError?: boolean) => void} deps.say
 */
export function createEditor({ app, catalog, pageView, say }) {
  const session = createSession(app);
  const tools = createTools(session, pageView, app);
  const sync = createEncodeSync(app, session, catalog);
  const projects = createProjectController(app, session);
  createAutosave(session, () => projects.project !== null);

  const drcs = createDrcsEditor(session);
  const importer = createImageImport(session);
  createToolbar($('#toolbar'), session, tools, () => drcs.open());
  createPagesPanel($('#pages-body'), app, session, projects, say);
  const browse = createBrowse($('#browse-body'), app, () => session.refresh());
  createPalette($('#palette-body'), session);
  createAttributes($('#attributes-body'), session);
  createCharPicker($('#chars-body'), session, () => ({ catalog, lang: app.get().lang }));
  createProblems($('#problems-body'), app, session, () => pageView.stage.focus({ preventScroll: true }));

  /** Whether the document came from a byte stream whose re-encoding has not been explained yet. */
  let adoptedNote = false;

  const stream = createStreamEdit($('#stream-body'), app, catalog, {
    adopt: () => adoptStream(),
  });

  // ---- keyboard ---------------------------------------------------------------------
  document.addEventListener('keydown', (e) => {
    if (app.get().mode !== 'edit' || e.defaultPrevented) {
      return;
    }
    const target = /** @type {HTMLElement} */ (e.target);
    const inField = !!target.closest('input[type=text], input[type=number], textarea, select, dialog');
    const mod = e.ctrlKey || e.metaKey;
    if (mod && !e.altKey && !inField) {
      const key = e.key.toLowerCase();
      if (key === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          session.redo();
        } else {
          session.undo();
        }
      } else if (key === 'y') {
        e.preventDefault();
        session.redo();
      }
      return;
    }
    if (e.altKey && !mod && /^Digit[1-9]$/.test(e.code)) {
      const tool = TOOL_INFO[Number(e.code.slice(5)) - 1];
      if (tool) {
        e.preventDefault();
        tools.selectTool(tool.id);
      }
      return;
    }
    // Single letters pick tools unless they would be typed text.
    const typing = target === pageView.stage && session.ed.get().tool === 'select';
    if (!mod && !e.altKey && !inField && !typing && e.key.length === 1) {
      const tool = TOOL_INFO.find((t) => t.key.toLowerCase() === e.key.toLowerCase());
      if (tool) {
        e.preventDefault();
        tools.selectTool(tool.id);
      }
    }
  });

  // ---- document loading -------------------------------------------------------------
  /**
   * Take over the screen of a loaded byte stream as the document.
   * @param {import('../model.js').Doc} doc
   */
  function adoptLoaded(doc) {
    placeDocument(documentFromState(doc.finalState), doc.name, false);
    adoptedNote = true;
    if (app.get().mode === 'edit') {
      enterEdit();
    }
  }

  /**
   * @param {import('../../core/types').PageDocument} doc
   * @param {string} name
   * @param {boolean} [edited]
   */
  function setDocument(doc, name, edited = true) {
    placeDocument(doc, name, edited);
    adoptedNote = false;
    setMode('edit');
  }

  /**
   * Make a document the one being edited: it replaces the single page, or in a project
   * becomes one more page of it (replacing the current page would detach it from the project).
   * @param {import('../../core/types').PageDocument} doc
   * @param {string} name
   * @param {boolean} edited
   */
  function placeDocument(doc, name, edited) {
    const project = projects.project;
    if (!project) {
      session.replace(doc, name, edited);
      return;
    }
    const id = suggestPageId(project, app.get().currentPage ?? undefined);
    projects.add(id, name, doc);
    projects.select(id);
  }

  async function newPage() {
    const doc = await newPageDialog(projects.project);
    if (doc) {
      setDocument(doc, 'untitled', false);
    }
  }

  /** @param {string} text */
  function openProject(text) {
    projects.openJson(text);
    setMode('edit');
  }

  /** @param {Uint8Array} zip @returns {string[]} warnings */
  function importZip(zip) {
    const warnings = projects.importZip(zip);
    setMode('edit');
    return warnings;
  }

  /**
   * @param {string} text
   * @param {string} name
   */
  function openJson(text, name) {
    setDocument(parseDocument(text), name.replace(/\.btxpage\.json$|\.json$/, ''), false);
  }

  function enterEdit() {
    sync.flush();
    if (adoptedNote) {
      adoptedNote = false;
      showBanner('Visual editing re-encodes this page. The editor reads the screen the bytes produce and writes its own bytes for it, so the stream may differ from the file you opened while the picture stays the same.');
    }
  }

  async function adoptStream() {
    const doc = app.get().doc;
    if (!doc) {
      return;
    }
    const ok = await confirmDialog('Adopt the stream as a document?',
      'The page is read as it appears on screen and edited visually. The encoder then writes its own bytes for it: your byte-level choices (order, attribute style, set switching) are normalized. Undo history starts fresh.', 'Adopt');
    if (ok) {
      placeDocument(documentFromState(doc.finalState), doc.name, true);
      adoptedNote = false;
      setMode('edit');
    }
  }

  // ---- modes ------------------------------------------------------------------------
  /** @param {import('../model.js').AppState['mode']} mode */
  async function setMode(mode) {
    const from = app.get().mode;
    if (from === 'bytes' && mode === 'edit' && stream.dirty) {
      // Leaving stream editing for visual editing is an adoption; it must be a conscious one.
      await adoptStream();
      return;
    }
    if (mode === 'browse' && !projects.project) {
      showBanner('Browse walks through a project: pages that link to each other. Create one in Edit mode (Pages panel), or open a project file.');
      return;
    }
    if (from === 'browse' && mode !== 'browse') {
      browse.leave();
    }
    document.body.dataset.mode = mode;
    app.set({ mode });
    if (mode === 'edit') {
      enterEdit();
    } else if (mode === 'bytes') {
      stream.enter();
    } else if (mode === 'browse') {
      browse.enter();
    }
  }

  // ---- autosave restore -------------------------------------------------------------
  function offerRestore() {
    const savedProject = projects.loadAutosave();
    if (savedProject) {
      showBanner(`A project "${savedProject.project.name}" from your last session was saved in this browser (${new Date(savedProject.savedAt).toLocaleString()}).`, [
        { label: 'Restore', run: () => {
          projects.open(savedProject.project);
          setMode('edit');
        } },
        { label: 'Discard', run: () => projects.close() },
      ]);
      return;
    }
    const saved = loadAutosave();
    if (!saved) {
      return;
    }
    showBanner(`A page "${saved.name}" from your last session was saved in this browser (${new Date(saved.savedAt).toLocaleString()}).`, [
      { label: 'Restore', run: () => setDocument(saved.doc, saved.name, true) },
      { label: 'Discard', run: () => clearAutosave() },
    ]);
  }

  return {
    session,
    sync,
    tools,
    adoptLoaded,
    setDocument,
    newPage,
    openJson,
    openProject,
    importZip,
    projects,
    /** @param {Blob} [file] */
    importImage(file) {
      setMode('edit').then(() => importer.open(file));
    },
    setMode,
    offerRestore,
    /** @returns {string} the document as a .btxpage.json text */
    json: () => documentToJson(session.doc),
    /** Encode now and return the bytes, or null when the page has errors. */
    bytes: () => sync.flush(),
  };
}
