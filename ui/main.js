/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Wires the panels together. Each panel subscribes to the shared state on its own;
 * this file only creates them, loads pages and handles the global controls.
 */

import { loadCatalog } from '../core/catalog.js';
import { byteSummary } from './format.js';
import { createStore } from './store.js';
import { INITIAL_STATE, createDoc } from './model.js';
import { $, el } from './dom.js';
import { t, hasKey, getLang, setLang, initI18n, LANGUAGES } from './i18n.js';
import { createPageView } from './screen-canvas.js';
import { createViewTape } from './view-tape.js';
import { createViewKeys } from './view-keys.js';
import { createByteView } from './byteview.js';
import { createInspector } from './inspector.js';
import { createExplain } from './explain.js';
import { createStepper } from './stepper.js';
import { createStatePanel } from './decoder-view.js';
import { loadFiles, wireFileInputs } from './files.js';
import { SAMPLES, fetchSamplePage, isValidSamplePath, sampleLabel, corpusBase } from './samples.js';
import { createCorpusSource, corpusPage } from './corpus-source.js';
import { interpretKeys } from './corpus-nav.js';
import { exportPng, exportCept, exportPageJson, copyPng } from './export.js';
import { createEditor } from './editor/index.js';
import { demoStream, DEMO_NAME } from './demo.js';
import { welcomeDocument } from './welcome.js';
import { corpusStatus, startCorpusStatus } from './online.js';
import { createDisplayControl } from './crt/display-control.js';
import { findHotspots } from './page-links.js';
import { documentFromState } from '../core/document.js';
import { OFFERINGS, isOffering, offeringLabel, fetchOffering } from './offerings.js';
import { encode } from '../core/encoder.js';
import { decorateModes } from './icons.js';
import { createStatusBar } from './statusbar.js';
import { createContextMenu } from './context-menu.js';
import { createLayoutMemory } from './splitter.js';
import { shortcutFor, shortcutLabel } from './shortcuts.js';
import { registerServiceWorker } from './pwa.js';

const HASH_KEY = 'sample';
const OFFERING_KEY = 'offering';
const WELCOME_NAME = 'welcome.cept';
/** The welcome page's choices, as links so that ui/page-links.js finds them on the page. */
/** The corpus page *0#, whose keys 1 to 3 lead to the directories (ui/directory-source.js). */
const OVERVIEW_PAGE = '0/a';
/** The same entry while the corpus cannot be reached: the directories (ours only) stand in for it. */
const OVERVIEW_OFFLINE = 'virt/dir/01a';
const WELCOME_LINKS = { 1: 'samples', 2: 'new', 3: 'import', 4: 'course', 5: 'history', 6: 'quiz', 7: 'overview' };
const DEMO_OPTION = '__demo__';
const WELCOME_OPTION = '__welcome__';

/**
 * Errors from core carry a code where they can reach the user; show those translated and
 * fall back to the English message for anything else.
 *
 * @param {unknown} e
 * @returns {string}
 */
function errorText(e) {
  const err = /** @type {{code?: string, params?: Record<string, string>, message?: string}} */ (e);
  if (err && typeof err.code === 'string' && hasKey(`error.${err.code}`)) {
    return t(`error.${err.code}`, err.params ?? {});
  }
  return e instanceof Error ? e.message : String(e);
}

async function main() {
  // The notice for browsers that blocked this module watches for this flag (index.html).
  /** @type {any} */ (window).__btxStarted = true;
  initI18n();
  decorateModes(document);
  const catalog = await loadCatalog();
  const store = createStore({ ...INITIAL_STATE, lang: getLang() });
  // The speed select of Browse mode lives in the top bar, made by ui/browse.js.
  const browseRate = () => Number(/** @type {HTMLSelectElement | null} */ (document.querySelector('#topbar-actions select.speed'))?.value ?? 1200);
  const statusBar = createStatusBar($('#statusbar'), () => {
    const app = store.get();
    const edit = app.mode === 'edit';
    return {
      mode: app.mode,
      name: edit ? editor.session.name : app.doc?.name ?? '',
      pageId: app.project ? app.currentPage : null,
      cursor: edit ? editor.session.ed.get().cursor : null,
      hover: app.hoverCell,
      bytes: app.doc ? app.doc.bytes.length : null,
      bitRate: app.mode === 'browse' ? browseRate() : app.playBitRate,
      zoom: page.getZoom(),
      transfer: app.transfer,
    };
  });

  /**
   * @param {string} message
   * @param {boolean} [isError]
   */
  function say(message, isError = false) {
    // Only errors take room in the status bar; the page and the panels already show what happened.
    statusBar.message(message, isError);
  }
  // An error belongs to the action that caused it: the next click or key clears it.
  document.addEventListener('pointerdown', () => statusBar.message('', false), true);

  // Which corpus page is shown, so that clicks on it can be followed (ui/corpus-source.js).
  const corpus = createCorpusSource();

  /**
   * @param {Uint8Array} bytes
   * @param {string} name
   * @param {object} [opts]
   * @param {Record<string, string>} [opts.links] the page's links, if they are known
   * @param {import('./corpus-source.js').CorpusPage} [opts.source] set when the page is a page of the corpus
   */
  function show(bytes, name, { links = {}, source } = {}) {
    const doc = createDoc(bytes, name, catalog);
    if (source) {
      corpus.setCurrent(source);
    } else {
      corpus.clear();
    }
    // The clickable spots come from the screen the stream draws. Project pages get theirs
    // from ui/editor/project.js and Browse mode from ui/browse.js.
    const hotspots = findHotspots(documentFromState(doc.finalState), name === WELCOME_NAME ? WELCOME_LINKS : links);
    store.set({ doc, step: doc.tokens.length, selCell: null, selToken: null, hoverCell: null, hoverToken: null, playing: false, hotspots });
    // Every loaded page is also adopted as the editable document; the viewer keeps showing
    // the original bytes until the user enters Edit mode.
    editor.adoptLoaded(doc);
  }

  // Size and transmission time of the stream that is shown. Serial lines of the time carried
  // 1200 bit/s, and a byte takes 10 bits (start, 8 data, stop).
  store.subscribe((app, prev) => {
    if (app.doc !== prev.doc && app.doc) {
      const n = app.doc.bytes.length;
      $('#byte-count').textContent = byteSummary(n, app.doc.tokens.length);
      document.title = `${app.doc.name} - Bildschirmtext Editor`; // i18n-ok product name
    }
  });

  const page = createPageView($('#page'), store);
  const editor = createEditor({ app: store, catalog, pageView: page, say, corpus, openOverview });
  createByteView($('#bytes'), store, editor.byteEdit);
  createInspector($('#inspector'), store);
  createExplain($('#explain'), store);
  const stepper = createStepper($('#stepper'), store);
  createViewTape(page, store, () => stepper.togglePlay());
  createViewKeys(page, store);
  createStatePanel($('#state'), store);
  const layout = createLayoutMemory($('main'), store);
  store.subscribe(statusBar.refresh);
  editor.session.ed.subscribe(statusBar.refresh);
  page.onZoom(statusBar.refresh);
  $('#topbar-actions').addEventListener('change', statusBar.refresh);
  statusBar.refresh();

  // Toggles above the page.
  const toggles = $('#toggles');
  /** @type {[keyof import('./model.js').AppState, string, string][]} */
  const defs = [
    ['grid', t('app.toggle.grid'), t('app.toggle.grid.title')],
    ['reveal', t('app.toggle.reveal'), t('app.toggle.reveal.title')],
    ['cursor', t('app.toggle.cursor'), t('app.toggle.cursor.title')],
    ['flash', t('app.toggle.flash'), t('app.toggle.flash.title')],
  ];
  for (const [key, label, title] of defs) {
    const b = el('button', { class: 'btn toggle', type: 'button', text: label, title, 'aria-pressed': String(store.get()[key]) });
    b.addEventListener('click', () => store.set({ [key]: !store.get()[key] }));
    store.subscribe((app) => b.setAttribute('aria-pressed', String(app[key])));
    toggles.append(b);
  }
  createDisplayControl(toggles, store);

  // Samples
  const select = /** @type {HTMLSelectElement} */ ($('#sample'));
  // The editor's own start page, to get back to it from anywhere.
  select.append(el('option', { value: WELCOME_OPTION, text: t('app.welcomeOption') }));
  select.append(el('option', { value: DEMO_OPTION, text: t('app.demoOption') }));
  const sampleOptions = SAMPLES.map((s) => /** @type {HTMLOptionElement} */ (el('option', { value: s.path, text: sampleLabel(s) })));
  select.append(...sampleOptions);
  // Offerings are whole projects, not single pages; the prefix keeps their values apart
  // from the sample paths.
  const OFFERING_PREFIX = 'offering:';
  const offeringGroup = el('optgroup', { label: t('app.offeringGroup') });
  // First, so that the directories of all Btx offerings (and ours among them) are one click away.
  const overviewOption = /** @type {HTMLOptionElement} */ (el('option', { value: OVERVIEW_OFFLINE, text: t('app.overviewOption') }));
  offeringGroup.append(overviewOption);
  for (const o of OFFERINGS) {
    offeringGroup.append(el('option', { value: OFFERING_PREFIX + o.id, text: offeringLabel(o) }));
  }
  select.append(offeringGroup);
  /** @param {string} id */
  async function loadOffering(id) {
    const offering = OFFERINGS.find((o) => o.id === id);
    if (!offering) {
      return;
    }
    say(t('app.status.loadingOffering', { name: offeringLabel(offering) }));
    corpus.clear();
    try {
      const project = await fetchOffering(id);
      await editor.openOffering(project);
      say(t('app.status.offeringOpened', { name: offeringLabel(offering) }));
    } catch (e) {
      say(errorText(e), true);
    }
  }
  /** @param {string} path */
  async function loadSample(path) {
    say(t('app.status.loading', { path }));
    try {
      const page = await fetchSamplePage(path);
      show(page.bytes, path, { links: page.meta.links ?? {}, source: corpusPage(path, page) });
      if (store.get().mode === 'browse') {
        // Browse was walking another page (the start page, another sample): walk this one.
        await editor.setMode('browse');
      }
      say('');
    } catch (e) {
      say(errorText(e), true);
    }
  }
  /** The overview *0#, or our own directories while the corpus cannot be reached. */
  async function openOverview() {
    const path = corpusStatus.online ? OVERVIEW_PAGE : OVERVIEW_OFFLINE;
    corpus.clear();
    select.value = '';
    // replaceState: setting the hash would load the page a second time via hashchange.
    history.replaceState(null, '', `${location.pathname}${location.search}#${HASH_KEY}=${path}`);
    await loadSample(path);
  }
  select.addEventListener('change', () => {
    if (select.value === WELCOME_OPTION) {
      history.replaceState(null, '', location.pathname + location.search);
      // The start page belongs to no project: set the open one aside (its autosaved copy stays
      // restorable) and show the page in View mode, where its menu answers keys as on first
      // start. Mode first: entering View shows the project page, which the start page replaces.
      if (editor.projects.project) {
        editor.projects.close(true);
      }
      const welcome = () => showWelcome();
      if (store.get().mode !== 'view') {
        editor.setMode('view').then(welcome);
      } else {
        welcome();
      }
      select.value = '';
    } else if (select.value === DEMO_OPTION) {
      history.replaceState(null, '', location.pathname + location.search);
      show(demoStream(), DEMO_NAME);
    } else if (select.value.startsWith(OFFERING_PREFIX)) {
      corpus.clear();
      location.hash = `${OFFERING_KEY}=${select.value.slice(OFFERING_PREFIX.length)}`;
    } else if (select.value) {
      corpus.clear();
      location.hash = `${HASH_KEY}=${select.value}`;
    }
  });
  /** @returns {string | null} the offering named by the address, if any */
  function offeringFromHash() {
    const id = new URLSearchParams(location.hash.slice(1)).get(OFFERING_KEY);
    return id && isOffering(id) ? id : null;
  }
  /** @returns {Promise<boolean> | boolean} whether the address named something to load */
  function fromHash() {
    const params = new URLSearchParams(location.hash.slice(1));
    const offeringId = offeringFromHash();
    if (offeringId) {
      select.value = OFFERING_PREFIX + offeringId;
      return loadOffering(offeringId).then(() => true);
    }
    const path = params.get(HASH_KEY);
    if (path && isValidSamplePath(path)) {
      select.value = SAMPLES.some((s) => s.path === path) ? path : '';
      loadSample(path);
      return true;
    }
    return false;
  }
  window.addEventListener('hashchange', fromHash);

  // Files
  /** @param {File[]} files */
  async function openFiles(files) {
    try {
      const json = files.find((f) => f.name.toLowerCase().endsWith('.json'));
      const zip = files.find((f) => f.name.toLowerCase().endsWith('.zip'));
      const btl = files.find((f) => f.name.toLowerCase().endsWith('.btl'));
      if (json || zip || btl) {
        corpus.clear();
        const f = /** @type {File} */ (json ?? zip ?? btl);
        if (!json) {
          const bytes = new Uint8Array(await f.arrayBuffer());
          const warnings = zip ? editor.importZip(bytes) : editor.importBtl(bytes);
          say(warnings.length > 0 ? t('app.status.importedWarnings', { name: f.name, warnings: warnings.join(' ') }) : t('app.status.imported', { name: f.name }));
        } else {
          const text = await f.text();
          if (JSON.parse(text)?.format === 'btx-project') {
            editor.openProject(text);
          } else {
            editor.openJson(text, f.name);
          }
          say(t('app.status.opened', { name: f.name }));
        }
        select.value = '';
        history.replaceState(null, '', location.pathname + location.search);
        return;
      }
      const loaded = await loadFiles(files);
      show(loaded.bytes, loaded.name, { links: loaded.links });
      select.value = '';
      history.replaceState(null, '', location.pathname + location.search);
      say(loaded.note ?? '');
    } catch (e) {
      say(errorText(e), true);
    }
  }
  wireFileInputs(/** @type {HTMLInputElement} */ ($('#file')), document.body, openFiles);

  // Language and export
  // One setting drives interface and catalog texts. Panels build their texts once, so a
  // switch reloads the page; the open document is handed over through sessionStorage first.
  const lang = /** @type {HTMLSelectElement} */ ($('#lang'));
  for (const language of LANGUAGES) {
    lang.append(el('option', { value: language.code, text: language.name }));
  }
  lang.value = getLang();
  lang.addEventListener('change', () => {
    saveHandoff();
    setLang(lang.value === 'de' ? 'de' : 'en', { persist: true });
    location.reload();
  });
  const HANDOFF_KEY = 'btx-editor:lang-handoff';
  function saveHandoff() {
    const app = store.get();
    /** @type {Record<string, any>} */
    const data = { mode: app.mode };
    // A sample is reloaded from the hash; any other loaded stream travels as bytes.
    if (app.doc && !new URLSearchParams(location.hash.slice(1)).get(HASH_KEY) && app.doc.bytes.length < 500000) {
      data.name = app.doc.name;
      data.bytes = btoa(Array.from(app.doc.bytes, (b) => String.fromCharCode(b)).join(''));
    }
    // An offering is fetched again from the address; its megabytes would not fit the storage.
    if (!offeringFromHash()) {
      if (editor.projects.project) {
        data.project = editor.projects.json();
      } else if (editor.session.dirty) {
        data.page = editor.json();
        data.pageName = editor.session.name;
      }
    }
    try {
      sessionStorage.setItem(HANDOFF_KEY, JSON.stringify(data));
    } catch {
      // Storage refused (quota, private window): the language still switches, the open work is lost.
    }
  }
  function takeHandoff() {
    try {
      const raw = sessionStorage.getItem(HANDOFF_KEY);
      sessionStorage.removeItem(HANDOFF_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
  function exportPicture() {
    const app = store.get();
    if (app.doc) {
      exportPng(page.picture(), app.doc.name);
    }
  }
  function exportStream() {
    const app = store.get();
    // In edit mode the file must hold the current document, not the last debounced encoding.
    const bytes = app.mode === 'edit' ? editor.bytes() : app.doc?.bytes;
    if (!bytes) {
      say(t('app.status.cannotEncode'), true);
      return;
    }
    exportCept(bytes, app.mode === 'edit' ? editor.session.name : app.doc?.name ?? 'page');
  }
  /** @type {Record<string, () => void>} */
  const menuActions = {
    new: () => editor.newPage(),
    newProject: () => editor.newProject(false),
    fromPage: () => editor.newProject(true),
    files: () => $('#file').click(),
    image: () => editor.importImage(),
    json: () => exportPageJson(editor.json(), editor.session.name),
    project: () => editor.saveProject(),
    zip: () => editor.exportZip(),
    btl: () => editor.exportBtl(),
    png: exportPicture,
    cept: exportStream,
  };
  // Entries about a project are there only while it makes sense: saving and exporting need one,
  // and a project made from the page needs a page that is not part of a project yet.
  /** @type {[string, string, (hasProject: boolean) => boolean][]} */
  const projectEntries = [['#menu-open', 'fromPage', (has) => !has], ['#menu-save', 'project', (has) => has], ['#menu-save', 'zip', (has) => has], ['#menu-save', 'btl', (has) => has]];
  function syncMenus() {
    const has = !!store.get().project;
    for (const [menuId, value, wanted] of projectEntries) {
      const option = /** @type {HTMLOptionElement} */ ($(`${menuId} option[value="${value}"]`));
      option.hidden = !wanted(has);
      option.disabled = !wanted(has);
    }
  }
  store.subscribe((app, prev) => {
    if (app.project !== prev.project) {
      syncMenus();
    }
  });
  syncMenus();
  // The shortcut is part of the entry, as in a desktop menu; the menus and their titles name it.
  const keyNames = { ctrl: t('editor.toolbar.mod'), shift: t('app.key.shift') };
  /** @type {[string, string, import('./shortcuts.js').ActionId][]} */
  const menuShortcuts = [['#menu-open', 'new', 'new'], ['#menu-open', 'files', 'open'], ['#menu-save', 'json', 'save'], ['#menu-save', 'cept', 'saveBytes']];
  for (const [menuId, value, action] of menuShortcuts) {
    const option = $(`${menuId} option[value="${value}"]`);
    option.textContent = `${option.textContent}  ${shortcutLabel(action, keyNames)}`;
  }
  $('#menu-open').title = `${t('app.menu.open')} (${shortcutLabel('open', keyNames)})`;
  $('#menu-save').title = `${t('app.menu.save')} (${shortcutLabel('save', keyNames)})`;

  // The Open and Save lists are menus: choosing an entry runs it, and the list shows its
  // title again.
  for (const id of ['#menu-open', '#menu-save']) {
    const menu = /** @type {HTMLSelectElement} */ ($(id));
    menu.addEventListener('change', () => {
      const action = menuActions[menu.value];
      menu.value = '';
      action?.();
    });
  }

  // Application shortcuts. Typing on the page (digits, * and # in Browse and View) is not
  // touched: the table only holds keys with Ctrl or function keys.
  const contextMenu = createContextMenu();
  /** @type {Partial<Record<import('./shortcuts.js').ActionId, () => void>>} */
  const shortcutActions = {
    open: menuActions.files,
    save: menuActions.json,
    saveBytes: menuActions.cept,
    new: menuActions.new,
    docs: () => window.open(t('app.docs.url'), '_blank', 'noopener'),
    fullscreen: () => page.toggleFullscreen(),
    zoomReset: () => page.resetZoom(),
  };
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented) {
      return;
    }
    const target = /** @type {HTMLElement} */ (e.target);
    const inField = !!target.closest('textarea, [contenteditable="true"], input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="button"]):not([type="file"])');
    const shortcut = shortcutFor(e, { mode: store.get().mode, inField });
    const run = shortcut && shortcutActions[shortcut.id];
    // A dialog owns the keyboard; only the help stays reachable.
    if (!run || (shortcut.id !== 'docs' && document.querySelector('dialog[open]'))) {
      return;
    }
    e.preventDefault();
    run();
  });

  // Right click on the page: the browser's own menu has nothing to offer there.
  page.stage.addEventListener('contextmenu', (e) => {
    const app = store.get();
    // The pencil draws with the right button; Shift brings the menu back.
    if (app.mode === 'edit' && editor.session.ed.get().tool === 'pencil' && !e.shiftKey) {
      return;
    }
    e.preventDefault();
    const mod = t('editor.toolbar.mod');
    /** @type {import('./context-menu.js').MenuItem[]} */
    let items = [];
    if (app.mode === 'edit') {
      const select = editor.tools.select;
      const doc = editor.session.doc;
      items = [
        { label: t('app.context.copy'), hint: `${mod}+C`, run: () => select.copy() },
        { label: t('app.context.paste'), hint: `${mod}+V`, run: () => select.paste() },
        { label: t('app.context.selectAll'), hint: `${mod}+A`, run: () => select.select({ r0: 0, c0: 0, r1: doc.rows - 1, c1: doc.cols - 1 }) },
      ];
    } else if (app.mode === 'view') {
      const cell = page.cellAt(e);
      items = [
        {
          label: t('app.context.explain'),
          disabled: !cell,
          run: () => {
            if (cell) {
              page.selectCell(cell);
            }
            layout.selectTab('explain');
            $('#explain').scrollIntoView({ block: 'nearest' });
          },
        },
        { label: t('app.context.savePng'), run: exportPicture },
      ];
    } else {
      items = [
        { label: t('app.context.back'), run: () => document.dispatchEvent(new CustomEvent('btx-hotspot', { detail: { keys: ['*', '#'], mode: 'browse' } })) },
        { label: t('app.context.savePng'), run: exportPicture },
      ];
    }
    if (!document.fullscreenElement && app.doc) {
      items.push({ label: t('app.context.copyPng'), run: () => copyPng(page.picture()).catch(() => say(t('app.context.copyPngFailed'), true)) });
    }
    items.push({ label: t('app.context.zoomReset'), hint: shortcutLabel('zoomReset', keyNames), disabled: page.getZoom() === 1, run: () => page.resetZoom() });
    contextMenu.open(e.clientX, e.clientY, items);
  });

  // Ctrl and the mouse wheel zoom the page view alone, not the whole window as in a browser.
  $('#page').addEventListener('wheel', (e) => {
    if ((e.ctrlKey || e.metaKey) && !page.isFullscreen()) {
      e.preventDefault();
      page.zoomWheel(e.deltaY);
    }
  }, { passive: false });

  // Pictures and the page are not things to drag away, as they would be on a website.
  document.addEventListener('dragstart', (e) => {
    if (e.target instanceof Element && e.target.closest('img, canvas, a, svg')) {
      e.preventDefault();
    }
  });

  // Modes
  /** @type {[string, 'view' | 'edit' | 'browse'][]} */
  const modes = [['#mode-browse', 'browse'], ['#mode-view', 'view'], ['#mode-edit', 'edit']];
  for (const [selector, mode] of modes) {
    $(selector).addEventListener('click', () => editor.setMode(mode));
  }
  store.subscribe((app) => {
    for (const [selector, mode] of modes) {
      $(selector).setAttribute('aria-pressed', String(app.mode === mode));
    }
  });

  // Keyboard: arrows step the decoder unless the focus is on a control that uses them.
  document.addEventListener('keydown', (e) => {
    const target = /** @type {HTMLElement} */ (e.target);
    if (e.ctrlKey || e.metaKey || e.altKey || target.closest('.page-stage, input, select, textarea, dialog') || store.get().mode === 'edit') {
      return;
    }
    const app = store.get();
    const big = e.shiftKey ? 10 : 1;
    switch (e.key) {
      case 'ArrowRight': stepper.go(app.step + big); break;
      case 'ArrowLeft': stepper.go(app.step - big); break;
      case 'Home': stepper.go(0); break;
      case 'End': stepper.go(app.doc?.tokens.length ?? 0); break;
      case ' ':
        if (target.tagName === 'BUTTON' || target.tagName === 'SUMMARY') {
          return;
        }
        stepper.togglePlay();
        break;
      default: return;
    }
    e.preventDefault();
  });

  /**
   * Carry out a choice of the welcome page.
   *
   * @param {string} key
   * @returns {boolean} whether the key was a choice
   */
  function welcomeChoice(key) {
    switch (key) {
      case '1':
        if (!corpusStatus.online) {
          return false;
        }
        select.focus();
        break;
      case '2': editor.newPage(); break;
      case '3': editor.importImage(); break;
      case '4': location.hash = `${OFFERING_KEY}=${OFFERINGS[0].id}`; break;
      case '5': location.hash = `${OFFERING_KEY}=${OFFERINGS[1].id}`; break;
      case '6': location.hash = `${OFFERING_KEY}=${OFFERINGS[2].id}`; break;
      case '7': location.hash = `${HASH_KEY}=${corpusStatus.online ? OVERVIEW_PAGE : OVERVIEW_OFFLINE}`; break;
      default: return false;
    }
    return true;
  }

  // The welcome page's choices also work from the keyboard: typing in View mode goes through
  // the same path as a click (ui/view-keys.js and the btx-hotspot handler below).

  /**
   * Follow the keys of a click on a page of the corpus, as the server would have for the
   * same keys typed on a decoder.
   *
   * @param {string[]} keys
   */
  async function followInView(keys) {
    const here = corpus.current;
    if (!here) {
      // A page of a local file has no server behind it that could send the next one.
      say(t('app.nav.unavailable'), true);
      return;
    }
    const action = interpretKeys(keys, here.meta.links ?? {}, here.id);
    try {
      if (action.type === 'back') {
        const back = corpus.popHistory();
        if (back) {
          location.hash = `${HASH_KEY}=${back}`;
        } else {
          say(t('app.nav.noPrevious'), true);
        }
      } else if (action.type === 'goto') {
        const path = await corpus.find(action.target);
        if (path) {
          corpus.pushHistory(here.path);
          location.hash = `${HASH_KEY}=${path}`;
        } else {
          say(t('app.nav.notFound', { id: action.target }), true);
        }
      } else if (action.reason === 'noNext') {
        say(t('app.nav.noNext'), true);
      }
    } catch (e) {
      say(errorText(e), true);
    }
  }

  // A click on a page number, menu entry or "weiter mit #" does what its keys do (ui/page-links.js
  // finds the spots on the page; ui/screen-canvas.js reports the click). On the welcome page
  // they are the editor's own choices; in a project, ui/editor/project.js follows them.
  document.addEventListener('btx-hotspot', (e) => {
    const { keys, mode } = /** @type {CustomEvent<{keys: string[], mode: string}>} */ (e).detail;
    const app = store.get();
    if (mode !== 'view' || app.project || !app.doc) {
      return;
    }
    if (app.doc.name === WELCOME_NAME) {
      welcomeChoice(keys[0]);
    } else {
      followInView(keys);
    }
  });

  // Pages from the internet are only offered while they can be reached (ui/online.js); our own
  // offerings ship with the editor and always are.
  function showWelcome() {
    show(encode(welcomeDocument({ samples: corpusStatus.online })).bytes, WELCOME_NAME);
  }
  function applyCorpusStatus() {
    const online = corpusStatus.online;
    for (const o of sampleOptions) {
      o.hidden = !online;
      o.disabled = !online;
    }
    overviewOption.value = online ? OVERVIEW_PAGE : OVERVIEW_OFFLINE;
    if (store.get().doc?.name === WELCOME_NAME && !store.get().project) {
      showWelcome();
    }
  }
  editor.setBrowseHome({
    doc: () => {
      const app = store.get();
      return app.doc?.name === WELCOME_NAME && !app.project
        ? documentFromState(app.doc.finalState, { links: WELCOME_LINKS })
        : null;
    },
    choose: welcomeChoice,
  });
  corpusStatus.subscribe(applyCorpusStatus);
  // Brief wait at startup so that the first welcome page already knows; a page named by the
  // address does not depend on it.
  await startCorpusStatus(`${corpusBase()}0/a.meta`);
  applyCorpusStatus();

  const handoff = takeHandoff();
  if (handoff) {
    if (!(await fromHash())) {
      if (handoff.bytes) {
        show(Uint8Array.from(atob(handoff.bytes), (c) => c.charCodeAt(0)), handoff.name);
      } else {
        showWelcome();
      }
    }
    if (handoff.project) {
      editor.openProject(handoff.project);
    } else if (handoff.page) {
      editor.openJson(handoff.page, handoff.pageName);
    }
    // Bytes was a mode of its own once; its byte editing lives in View now.
    await editor.setMode(handoff.mode === 'bytes' ? 'view' : handoff.mode);
  } else if (!(await fromHash())) {
    showWelcome();
    // A first visit starts like a terminal: on the start page, answering keys.
    await editor.setMode('browse');
    editor.offerRestore();
  }
}

registerServiceWorker();
main().catch((e) => {
  console.error(e);
  const status = document.getElementById('status');
  if (status) {
    status.textContent = t('app.status.startupFailed', { message: e instanceof Error ? e.message : String(e) });
    status.classList.add('error');
  }
});
