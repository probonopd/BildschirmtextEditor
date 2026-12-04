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
import { createStore } from './state.js';
import { INITIAL_STATE, createDoc } from './model.js';
import { $, el } from './dom.js';
import { t, hasKey, getLang, setLang, initI18n, LANGUAGES } from './i18n.js';
import { createPageView } from './pageview.js';
import { createByteView } from './byteview.js';
import { createInspector } from './inspector.js';
import { createExplain } from './explain.js';
import { createStepper } from './stepper.js';
import { createStatePanel } from './statepanel.js';
import { loadFiles, wireFileInputs } from './files.js';
import { SAMPLES, fetchSample, isValidSamplePath, sampleLabel } from './samples.js';
import { exportPng, exportCept, exportPageJson } from './export.js';
import { createEditor } from './editor/index.js';
import { demoStream, DEMO_NAME } from './demo.js';
import { welcomeDocument } from './welcome.js';
import { encode } from '../core/encoder.js';

const HASH_KEY = 'sample';
const DEMO_OPTION = '__demo__';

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
  const catalog = await loadCatalog();
  const store = createStore({ ...INITIAL_STATE, lang: getLang() });
  const status = $('#status');

  /**
   * @param {string} message
   * @param {boolean} [isError]
   */
  function say(message, isError = false) {
    status.textContent = message;
    status.classList.toggle('error', isError);
  }

  /**
   * @param {Uint8Array} bytes
   * @param {string} name
   */
  function show(bytes, name) {
    const doc = createDoc(bytes, name, catalog);
    store.set({ doc, step: doc.tokens.length, selCell: null, selToken: null, hoverCell: null, hoverToken: null, playing: false });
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
  const editor = createEditor({ app: store, catalog, pageView: page, say });
  createByteView($('#bytes'), store);
  createInspector($('#inspector'), store);
  createExplain($('#explain'), store);
  const stepper = createStepper($('#stepper'), store);
  createStatePanel($('#state'), store);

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

  // Samples
  const select = /** @type {HTMLSelectElement} */ ($('#sample'));
  select.append(el('option', { value: DEMO_OPTION, text: t('app.demoOption') }));
  for (const s of SAMPLES) {
    select.append(el('option', { value: s.path, text: sampleLabel(s) }));
  }
  /** @param {string} path */
  async function loadSample(path) {
    say(t('app.status.loading', { path }));
    try {
      const bytes = await fetchSample(path);
      show(bytes, path);
      say('');
    } catch (e) {
      say(errorText(e), true);
    }
  }
  select.addEventListener('change', () => {
    if (select.value === DEMO_OPTION) {
      history.replaceState(null, '', location.pathname + location.search);
      show(demoStream(), DEMO_NAME);
    } else if (select.value) {
      location.hash = `${HASH_KEY}=${select.value}`;
    }
  });
  function fromHash() {
    const params = new URLSearchParams(location.hash.slice(1));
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
      if (json || zip) {
        const f = /** @type {File} */ (json ?? zip);
        if (zip && !json) {
          const warnings = editor.importZip(new Uint8Array(await f.arrayBuffer()));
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
      show(loaded.bytes, loaded.name);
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
    if (editor.projects.project) {
      data.project = editor.projects.json();
    } else if (editor.session.dirty) {
      data.page = editor.json();
      data.pageName = editor.session.name;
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
  $('#export-png').addEventListener('click', () => {
    const app = store.get();
    if (app.doc) {
      exportPng(page.canvas, app.doc.name);
    }
  });
  $('#export-cept').addEventListener('click', () => {
    const app = store.get();
    // In edit mode the file must hold the current document, not the last debounced encoding.
    const bytes = app.mode === 'edit' ? editor.bytes() : app.doc?.bytes;
    if (!bytes) {
      say(t('app.status.cannotEncode'), true);
      return;
    }
    exportCept(bytes, app.mode === 'edit' ? editor.session.name : app.doc?.name ?? 'page');
  });
  $('#save-json').addEventListener('click', () => exportPageJson(editor.json(), editor.session.name));
  $('#import-image').addEventListener('click', () => editor.importImage());
  $('#new-page').addEventListener('click', () => editor.newPage());

  // Modes
  /** @type {[string, 'view' | 'edit' | 'bytes' | 'browse'][]} */
  const modes = [['#mode-view', 'view'], ['#mode-edit', 'edit'], ['#mode-browse', 'browse'], ['#mode-bytes', 'bytes']];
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

  const handoff = takeHandoff();
  if (handoff) {
    if (!fromHash()) {
      if (handoff.bytes) {
        show(Uint8Array.from(atob(handoff.bytes), (c) => c.charCodeAt(0)), handoff.name);
      } else {
        show(encode(welcomeDocument()).bytes, 'welcome.cept');
      }
    }
    if (handoff.project) {
      editor.openProject(handoff.project);
    } else if (handoff.page) {
      editor.openJson(handoff.page, handoff.pageName);
    }
    await editor.setMode(handoff.mode);
  } else if (!fromHash()) {
    show(encode(welcomeDocument()).bytes, 'welcome.cept');
    editor.offerRestore();
  }
}

main().catch((e) => {
  console.error(e);
  const status = document.getElementById('status');
  if (status) {
    status.textContent = t('app.status.startupFailed', { message: e instanceof Error ? e.message : String(e) });
    status.classList.add('error');
  }
});
