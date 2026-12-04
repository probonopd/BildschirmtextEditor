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
import { exportPng, exportCept } from './export.js';
import { demoStream, DEMO_NAME } from './demo.js';

const HASH_KEY = 'sample';

async function main() {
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
    $('#byte-count').textContent = `${bytes.length} bytes, ${doc.tokens.length} tokens`;
    document.title = `${name} - Bildschirmtext Viewer`;
    store.set({ doc, step: doc.tokens.length, selCell: null, selToken: null, hoverCell: null, hoverToken: null, playing: false });
  }

  const page = createPageView($('#page'), store);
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
    if (select.value) {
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
    if (app.doc) {
      exportCept(app.doc.bytes, app.doc.name);
    }
  });

  // Keyboard: arrows step the decoder unless the focus is on a control that uses them.
  document.addEventListener('keydown', (e) => {
    const target = /** @type {HTMLElement} */ (e.target);
    if (e.ctrlKey || e.metaKey || e.altKey || target.closest('.page-stage, input, select, textarea')) {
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
    show(demoStream(), DEMO_NAME);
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
