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
import { createStore } from './state.js';
import { INITIAL_STATE, createDoc } from './model.js';
import { $, el } from './dom.js';
import { createPageView } from './pageview.js';
import { createByteView } from './byteview.js';
import { createInspector } from './inspector.js';
import { createExplain } from './explain.js';
import { createStepper } from './stepper.js';
import { createStatePanel } from './statepanel.js';
import { loadFiles, wireFileInputs } from './files.js';
import { SAMPLES, fetchSample, isValidSamplePath } from './samples.js';
import { exportPng, exportCept, exportPageJson } from './export.js';
import { createEditor } from './editor/index.js';
import { demoStream, DEMO_NAME } from './demo.js';
import { welcomeDocument } from './welcome.js';
import { encode } from '../core/encoder.js';

const HASH_KEY = 'sample';
const DEMO_OPTION = '__demo__';

async function main() {
  // The notice for browsers that blocked this module watches for this flag (index.html).
  /** @type {any} */ (window).__btxStarted = true;
  const catalog = await loadCatalog();
  const store = createStore({ ...INITIAL_STATE });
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
      $('#byte-count').textContent = `${n} bytes, ${app.doc.tokens.length} tokens, ${((n * 10) / 1200).toFixed(1)} s at 1200 bit/s`;
      document.title = `${app.doc.name} - Bildschirmtext Editor`;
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
    ['grid', 'Grid', 'Show the 40 x 24 cell grid'],
    ['reveal', 'Reveal', 'Show concealed text'],
    ['cursor', 'Cursor', 'Show the cursor if the page switched it on'],
    ['flash', 'Flash', 'Animate flashing text'],
  ];
  for (const [key, label, title] of defs) {
    const b = el('button', { class: 'btn toggle', type: 'button', text: label, title, 'aria-pressed': String(store.get()[key]) });
    b.addEventListener('click', () => store.set({ [key]: !store.get()[key] }));
    store.subscribe((app) => b.setAttribute('aria-pressed', String(app[key])));
    toggles.append(b);
  }

  // Samples
  const select = /** @type {HTMLSelectElement} */ ($('#sample'));
  select.append(el('option', { value: DEMO_OPTION, text: 'Demo page (offline) - every byte is traceable' }));
  for (const s of SAMPLES) {
    select.append(el('option', { value: s.path, text: `${s.title} - ${s.teaches}` }));
  }
  /** @param {string} path */
  async function loadSample(path) {
    say(`Loading ${path} ...`);
    try {
      const bytes = await fetchSample(path);
      show(bytes, path);
      say('');
    } catch (e) {
      say(e instanceof Error ? e.message : String(e), true);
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
          say(warnings.length > 0 ? `Imported ${f.name} with warnings: ${warnings.join(' ')}` : `Imported ${f.name}`);
        } else {
          const text = await f.text();
          if (JSON.parse(text)?.format === 'btx-project') {
            editor.openProject(text);
          } else {
            editor.openJson(text, f.name);
          }
          say(`Opened ${f.name}`);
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
      say(e instanceof Error ? e.message : String(e), true);
    }
  }
  wireFileInputs(/** @type {HTMLInputElement} */ ($('#file')), document.body, openFiles);

  // Language and export
  const lang = /** @type {HTMLSelectElement} */ ($('#lang'));
  lang.addEventListener('change', () => store.set({ lang: lang.value === 'de' ? 'de' : 'en' }));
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
      say('The page cannot be encoded yet; see the Problems panel.', true);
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

  if (!fromHash()) {
    show(encode(welcomeDocument()).bytes, 'welcome.cept');
    editor.offerRestore();
  }
}

main().catch((e) => {
  console.error(e);
  const status = document.getElementById('status');
  if (status) {
    status.textContent = `Startup failed: ${e instanceof Error ? e.message : e}`;
    status.classList.add('error');
  }
});
