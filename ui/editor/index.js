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
import { t, getLang } from '../i18n.js';
import { createSession } from './session.js';
import { createTools, TOOL_INFO } from './tools.js';
import { createToolbar } from './toolbar.js';
import { createPalette } from './palette.js';
import { createCharPicker } from './charpicker.js';
import { createDrcsEditor } from './drcs-editor.js';
import { createProblems } from './problems.js';
import { createEncodeSync } from './encodesync.js';
import { createStreamEdit } from './streamedit.js';
import { createAutosave, loadAutosave, clearAutosave, parseDocument } from './persist.js';
import { showBanner, confirmDialog } from './notices.js';
import { createProjectController, suggestPageId } from './project.js';
import { createPagesPanel } from './pages-panel.js';
import { createProjectActions } from './project-actions.js';
import { createPopover } from '../popover.js';
import { newPageDialog } from './templates-dialog.js';
import { createImageImport } from './import-image.js';
import { createBrowse } from '../browse.js';

/** @typedef {ReturnType<typeof import('../store.js').createStore<import('../model.js').AppState>>} AppStore */

/**
 * @param {object} deps
 * @param {AppStore} deps.app
 * @param {import('../../core/catalog-types').Catalog} deps.catalog
 * @param {import('../screen-canvas.js').PageView} deps.pageView
 * @param {(message: string, isError?: boolean) => void} deps.say
 * @param {import('../corpus-source.js').CorpusSource} deps.corpus the corpus page shown, which Browse can walk
 * @param {() => Promise<void>} deps.openOverview shows the overview of all pages (*0#), where
 *   Browse starts when nothing browsable is open
 */
export function createEditor({ app, catalog, pageView, say, corpus, openOverview }) {
  const session = createSession(app);
  const tools = createTools(session, pageView, app);
  const sync = createEncodeSync(app, session, catalog);
  const projects = createProjectController(app, session);
  createAutosave(session, () => projects.project !== null);

  const drcs = createDrcsEditor(session);
  const importer = createImageImport(session);
  const projectActions = createProjectActions(projects, say);

  // The tools of Edit mode that are needed now and then open next to their button, so that the
  // page can use the window.
  const colorsPopover = createPopover({ label: t('app.panel.colors'), className: 'popover-colors' });
  const charsPopover = createPopover({ label: t('app.panel.characters'), className: 'popover-chars' });
  const pagesDrawer = createPopover({ label: t('app.panel.pages'), drawer: true, className: 'popover-pages' });
  const problemsPopover = createPopover({ label: t('app.panel.problems'), anchor: $('#problems-indicator'), className: 'popover-problems' });
  const toolbar = createToolbar($('#toolbar'), session, tools, {
    editColors: (anchor) => colorsPopover.open(anchor),
    toggleCharacters: (anchor) => charsPopover.toggle(anchor),
    togglePages: (anchor) => pagesDrawer.toggle(anchor),
  });
  createPagesPanel(pagesDrawer.body, app, session, projects, say);
  // The list belongs to the project: without one there is nothing to show.
  app.subscribe((now, prev) => {
    if (now.project !== prev.project) {
      toolbar.pagesButton.hidden = !now.project;
      if (!now.project) {
        pagesDrawer.close(false);
      }
    }
  });
  toolbar.pagesButton.hidden = !app.get().project;
  const browse = createBrowse($('#browse-body'), app, pageView, () => session.refresh(), corpus, (id) => projects.select(id), $('#topbar-actions'));
  createPalette(colorsPopover.body, session);
  createCharPicker(charsPopover.body, session, () => ({ catalog }), drcs);
  createProblems({ body: problemsPopover.body, indicator: $('#problems-indicator'), popover: problemsPopover, app, session, focusPage: () => pageView.stage.focus({ preventScroll: true }) });
  // Popovers are Edit mode tools; leaving the mode takes them away.
  app.subscribe((now, prev) => {
    if (now.mode !== prev.mode) {
      for (const p of [colorsPopover, charsPopover, pagesDrawer, problemsPopover]) {
        p.close(false);
      }
    }
  });

  /** Whether the document came from a byte stream whose re-encoding has not been explained yet. */
  let adoptedNote = false;

  const stream = createStreamEdit($('#stream-body'), app, catalog, {
    adopt: () => adoptStream(),
  });

  // ---- keyboard ---------------------------------------------------------------------
  document.addEventListener('keydown', (e) => {
    const mode = app.get().mode;
    if ((mode !== 'edit' && mode !== 'view') || e.defaultPrevented) {
      return;
    }
    const target = /** @type {HTMLElement} */ (e.target);
    const inField = !!target.closest('input[type=text], input[type=number], textarea, select, dialog');
    const mod = e.ctrlKey || e.metaKey;
    if (mode === 'view') {
      // Inside a text field the browser undoes the typing; elsewhere undo steps through the byte edits.
      const key = e.key.toLowerCase();
      if (mod && !e.altKey && !inField && (key === 'z' || key === 'y')) {
        e.preventDefault();
        if (key === 'y' || e.shiftKey) {
          stream.redo();
        } else {
          stream.undo();
        }
      }
      return;
    }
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
      const tool = TOOL_INFO.find((info) => info.key.toLowerCase() === e.key.toLowerCase());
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

  /**
   * @param {boolean} fromPage use the page being edited as the start page of the project
   */
  async function newProject(fromPage) {
    if (await projectActions.newProject(fromPage)) {
      await setMode('edit');
    }
  }

  async function newPage() {
    const doc = await newPageDialog(projects.project);
    if (doc) {
      setDocument(doc, t('editor.untitled'), false);
    }
  }

  /** @param {string} text */
  function openProject(text) {
    projects.openJson(text);
    setMode('edit');
  }

  /**
   * Open a ready-made project (a Btx offering) and click through it like on a terminal.
   * @param {import('../../core/types').Project} project
   */
  async function openOffering(project) {
    projects.open(project, false);
    await setMode('browse');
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
      showBanner(t('editor.adopted.note'));
    }
  }

  /** Whether the one-time note about byte edits was shown. */
  let byteEditNote = false;

  /**
   * An edit made in the byte list. The edited bytes are authoritative (docs/design/core.md,
   * decision 8), so the stream stays what View shows; going on to Edit re-encodes.
   * @param {{offset: number, remove: number, insert: Uint8Array}} edit
   * @returns {Promise<boolean>} whether the edit was applied
   */
  async function editBytes(edit) {
    if (app.get().mode !== 'view') {
      return false;
    }
    if (!byteEditNote) {
      byteEditNote = true;
      showBanner(t('editor.bytes.editNote'));
    }
    stream.applyEdit(edit);
    return true;
  }

  async function adoptStream() {
    const doc = app.get().doc;
    if (!doc) {
      return;
    }
    const ok = await confirmDialog(t('editor.adopt.title'), t('editor.adopt.message'), t('editor.adopt.ok'));
    if (ok) {
      placeDocument(documentFromState(doc.finalState), doc.name, true);
      adoptedNote = false;
      // Otherwise setMode would see the byte edits as not adopted and ask again.
      stream.adopted();
      setMode('edit');
    }
  }

  // ---- modes ------------------------------------------------------------------------
  /** @param {import('../model.js').AppState['mode']} mode */
  async function setMode(mode) {
    const from = app.get().mode;
    if (from === 'view' && mode === 'edit' && stream.dirty) {
      // Leaving stream editing for visual editing is an adoption; it must be a conscious one.
      await adoptStream();
      return;
    }
    if (mode === 'browse' && !browse.canEnter()) {
      // Nothing to walk yet (a page of one's own): start where a Btx user
      // would, at the overview of all offerings.
      await openOverview();
      if (!corpus.canBrowse()) {
        return;
      }
    }
    if (from === 'browse' && mode !== 'browse') {
      browse.leave();
    }
    document.body.dataset.mode = mode;
    app.set({ mode });
    if (mode === 'edit') {
      enterEdit();
    } else if (mode === 'view') {
      if (projects.project) {
        // View shows the project page as bytes, with its clickable spots; Browse drew its own
        // frame and left neither.
        const current = app.get().currentPage;
        if (current) {
          projects.select(current);
        }
        sync.flush();
      }
      if (from !== 'view') {
        stream.enter();
      }
    } else if (mode === 'browse') {
      browse.enter();
    }
  }

  // ---- autosave restore -------------------------------------------------------------
  function offerRestore() {
    const savedProject = projects.loadAutosave();
    if (savedProject) {
      showBanner(t('editor.restore.project', { name: savedProject.project.name, date: new Date(savedProject.savedAt).toLocaleString(getLang()) }), [
        { label: t('editor.restore.restore'), run: () => {
          projects.open(savedProject.project);
          setMode('edit');
        } },
        { label: t('editor.restore.discard'), run: () => projects.close() },
      ]);
      return;
    }
    const saved = loadAutosave();
    if (!saved) {
      return;
    }
    showBanner(t('editor.restore.page', { name: saved.name, date: new Date(saved.savedAt).toLocaleString(getLang()) }), [
      { label: t('editor.restore.restore'), run: () => setDocument(saved.doc, saved.name, true) },
      { label: t('editor.restore.discard'), run: () => clearAutosave() },
    ]);
  }

  return {
    session,
    sync,
    tools,
    adoptLoaded,
    setDocument,
    newPage,
    newProject,
    saveProject: projectActions.saveProject,
    exportZip: projectActions.exportZip,
    openJson,
    openProject,
    openOffering,
    importZip,
    projects,
    /** @param {Blob} [file] */
    importImage(file) {
      setMode('edit').then(() => importer.open(file));
    },
    setMode,
    /** @param {import('../browse.js').BrowseHome} home */
    setBrowseHome: (home) => browse.setHome(home),
    /** What the byte view needs to edit bytes in place. */
    byteEdit: { apply: editBytes, undo: () => stream.undo(), redo: () => stream.redo() },
    offerRestore,
    /** @returns {string} the document as a .btxpage.json text */
    json: () => documentToJson(session.doc),
    /** Encode now and return the bytes, or null when the page has errors. */
    bytes: () => sync.flush(),
  };
}
