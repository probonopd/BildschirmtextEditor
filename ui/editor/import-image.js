/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The "Import image" dialog: pick, drop or paste a picture, choose how it becomes
 * mosaics or custom characters, compare before and after, see what it costs on a 1200 bit/s
 * line, and apply it as one undoable step (core/imageimport.js).
 */

import { el } from '../dom.js';
import { render, WIDTH, HEIGHT } from '../../core/render.js';
import { importImage, previewImport, estimateBytes } from '../../core/imageimport.js';

/** @typedef {import('./session.js').Session} Session */

const MAX_SOURCE = 640;
const CALC_DELAY_MS = 200;

/** @type {[string, string][]} */
const MODES = [
  ['mosaic', 'Mosaic (2 x 3 blocks per cell, no limit)'],
  ['12x10x1', 'Custom characters 12 x 10, 2 colors'],
  ['12x10x4', 'Custom characters 12 x 10, 4 colors'],
  ['6x10x16', 'Custom characters 6 x 10, 16 colors'],
];

/** @param {Blob} file @returns {Promise<{width: number, height: number, data: Uint8ClampedArray}>} */
async function decodeImage(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SOURCE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const g = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d', { willReadFrequently: true }));
  g.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const img = g.getImageData(0, 0, canvas.width, canvas.height);
  return { width: img.width, height: img.height, data: img.data };
}

/**
 * @param {Session} session
 * @returns {{open: (file?: Blob) => void}}
 */
export function createImageImport(session) {
  const dialog = /** @type {HTMLDialogElement} */ (el('dialog', { class: 'import-dialog', 'aria-label': 'Import image' }));
  document.body.append(dialog);

  const mode = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': 'Mode' }, ...MODES.map(([v, l]) => el('option', { value: v, text: l }))));
  const dither = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': 'Dithering' },
    el('option', { value: 'atkinson', text: 'Atkinson (clean, high contrast)' }),
    el('option', { value: 'fs', text: 'Floyd-Steinberg (smooth)' }),
    el('option', { value: 'ordered', text: 'Ordered (pattern)' }),
    el('option', { value: 'none', text: 'None' })));
  const fit = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': 'Fit' },
    el('option', { value: 'stretch', text: 'Stretch to the area' }),
    el('option', { value: 'contain', text: 'Fit inside, keep proportions' }),
    el('option', { value: 'cover', text: 'Fill, crop the rest' })));
  const adaptive = /** @type {HTMLInputElement} */ (el('input', { type: 'checkbox' }));
  const overflow = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': 'Too many characters' },
    el('option', { value: 'report', text: 'report it and stop' }),
    el('option', { value: 'merge', text: 'merge similar characters' })));
  const area = el('span', { class: 'hint' });
  const before = /** @type {HTMLCanvasElement} */ (el('canvas', { class: 'import-canvas', width: WIDTH, height: HEIGHT }));
  const after = /** @type {HTMLCanvasElement} */ (el('canvas', { class: 'import-canvas', width: WIDTH, height: HEIGHT }));
  const stats = el('div', { class: 'import-stats', role: 'status' });
  const apply = /** @type {HTMLButtonElement} */ (el('button', { class: 'btn', type: 'button', text: 'Apply' }));
  const picker = /** @type {HTMLInputElement} */ (el('input', { type: 'file', accept: 'image/*', 'aria-label': 'Choose picture' }));
  const drop = el('div', { class: 'import-drop', text: 'Drop a picture here, paste one (Ctrl+V), or choose a file:' }, picker);

  dialog.append(
    el('div', { class: 'dialog-head' }, el('h3', { text: 'Import image' }), el('button', { class: 'btn small', type: 'button', text: 'Close', onclick: () => dialog.close() })),
    drop,
    el('div', { class: 'import-options' },
      el('label', {}, 'Mode ', mode), el('label', {}, 'Dithering ', dither), el('label', {}, 'Fit ', fit),
      el('label', { class: 'check', title: 'Mosaic and 2-color characters: define colors 16-31 from the picture and use them' }, adaptive, 'adaptive colors'),
      el('label', {}, 'If too many characters ', overflow), area),
    el('div', { class: 'import-previews' },
      el('figure', {}, el('figcaption', { text: 'Before' }), before),
      el('figure', {}, el('figcaption', { text: 'After' }), after)),
    stats,
    el('div', { class: 'row-gap' }, apply, el('button', { class: 'btn', type: 'button', text: 'Cancel', onclick: () => dialog.close() })));

  /** @type {Awaited<ReturnType<typeof decodeImage>> | null} */
  let image = null;
  /** @type {ReturnType<typeof importImage> | null} */
  let result = null;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let timer = null;

  /** @param {HTMLCanvasElement} canvas @param {import('../../core/types').PageDocument} doc */
  function draw(canvas, doc) {
    const rgba = render(/** @type {any} */ (doc));
    /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d')).putImageData(new ImageData(rgba, WIDTH, HEIGHT), 0, 0);
  }

  /** @param {import('../../core/types').PageDocument} doc */
  function cost(doc) {
    try {
      const e = estimateBytes(doc);
      return `${e.bytes} bytes, ${e.seconds.toFixed(1)} s at 1200 bit/s`;
    } catch {
      return 'cannot be encoded';
    }
  }

  function calculate() {
    timer = null;
    if (!image) {
      return;
    }
    const doc = session.doc;
    const sel = session.ed.get().selection;
    const target = sel ? { row: sel.r0, col: sel.c0, rows: sel.r1 - sel.r0 + 1, cols: sel.c1 - sel.c0 + 1 } : {};
    area.textContent = sel ? `Area: selection, ${target.rows} x ${target.cols} cells` : 'Area: the whole page';
    try {
      result = importImage(doc, image, {
        mode: /** @type {any} */ (mode.value),
        dither: /** @type {any} */ (dither.value),
        fit: /** @type {any} */ (fit.value),
        adaptiveColors: adaptive.checked,
        onOverflow: /** @type {any} */ (overflow.value),
        ...target,
      });
    } catch (e) {
      result = null;
      stats.textContent = e instanceof Error ? e.message : String(e);
      apply.disabled = true;
      return;
    }
    draw(before, doc);
    const preview = previewImport(doc, result);
    draw(after, preview);
    const s = result.stats;
    stats.replaceChildren(
      el('p', { text: result.message }),
      el('p', { class: 'hint', text: `Before: ${cost(doc)}. After: ${cost(preview)}.` }),
      el('p', { class: 'hint', text: s.mode === 'mosaic' ? `${s.colors} colors on the area, error ${s.error.toFixed(1)}` : `${s.characters} characters (${s.charactersNeeded} needed, ${s.charactersAvailable} fit), ${s.codesUsed} of ${s.codesAvailable} code positions, ${s.colors} colors, error ${s.error.toFixed(1)}${s.merged ? `, ${s.merged} merged` : ''}` }));
    apply.disabled = !result.ok;
  }

  function schedule() {
    if (timer) {
      clearTimeout(timer);
    }
    stats.textContent = 'Calculating...';
    timer = setTimeout(calculate, CALC_DELAY_MS);
  }

  /** @param {Blob} file */
  async function load(file) {
    try {
      image = await decodeImage(file);
      schedule();
    } catch {
      stats.textContent = 'This file is not a picture the browser can read.';
    }
  }

  for (const c of [mode, dither, fit, adaptive, overflow]) {
    c.addEventListener('change', schedule);
  }
  picker.addEventListener('change', () => {
    if (picker.files?.[0]) {
      load(picker.files[0]);
    }
  });
  dialog.addEventListener('dragover', (e) => e.preventDefault());
  dialog.addEventListener('drop', (e) => {
    const f = e.dataTransfer?.files[0];
    if (f?.type.startsWith('image/')) {
      e.preventDefault();
      e.stopPropagation();
      load(f);
    }
  });
  document.addEventListener('paste', (e) => {
    const f = Array.from(e.clipboardData?.files ?? []).find((x) => x.type.startsWith('image/'));
    if (f && (dialog.open || document.body.dataset.mode === 'edit')) {
      e.preventDefault();
      open(f);
    }
  });
  apply.addEventListener('click', () => {
    if (result?.ok) {
      // One undo step for the whole picture, including color and lookup table definitions.
      session.apply({ type: 'batch', ops: result.ops });
      session.say(`Imported picture: ${result.message}`);
      dialog.close();
    }
  });

  /** @param {Blob} [file] */
  function open(file) {
    if (!dialog.open) {
      dialog.showModal();
    }
    if (file) {
      load(file);
    } else if (image) {
      schedule();
    } else {
      stats.textContent = 'Choose a picture to start.';
      apply.disabled = true;
    }
  }

  return { open };
}
