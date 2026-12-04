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
import { t } from '../i18n.js';
import { importText, errorText } from './core-text.js';
import { render, WIDTH, HEIGHT } from '../../core/render.js';
import { importImage, previewImport, estimateBytes } from '../../core/imageimport.js';

/** @typedef {import('./session.js').Session} Session */

const MAX_SOURCE = 640;
const CALC_DELAY_MS = 200;

/** Mode ids as core/imageimport.js knows them; the labels come from the dictionary. */
const MODES = ['mosaic', '12x10x1', '12x10x4', '6x10x16'];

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
  const dialog = /** @type {HTMLDialogElement} */ (el('dialog', { class: 'import-dialog', 'aria-label': t('project.image.title') }));
  document.body.append(dialog);

  const mode = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': t('project.image.mode') }, ...MODES.map((v) => el('option', { value: v, text: t(`project.image.mode.${v}`) }))));
  const dither = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': t('project.image.dither') },
    el('option', { value: 'atkinson', text: t('project.image.dither.atkinson') }),
    el('option', { value: 'fs', text: t('project.image.dither.fs') }),
    el('option', { value: 'ordered', text: t('project.image.dither.ordered') }),
    el('option', { value: 'none', text: t('project.image.dither.none') })));
  const fit = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': t('project.image.fit') },
    el('option', { value: 'stretch', text: t('project.image.fit.stretch') }),
    el('option', { value: 'contain', text: t('project.image.fit.contain') }),
    el('option', { value: 'cover', text: t('project.image.fit.cover') })));
  const adaptive = /** @type {HTMLInputElement} */ (el('input', { type: 'checkbox' }));
  const overflow = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': t('project.image.overflow') },
    el('option', { value: 'report', text: t('project.image.overflow.report') }),
    el('option', { value: 'merge', text: t('project.image.overflow.merge') })));
  const area = el('span', { class: 'hint' });
  const before = /** @type {HTMLCanvasElement} */ (el('canvas', { class: 'import-canvas', width: WIDTH, height: HEIGHT }));
  const after = /** @type {HTMLCanvasElement} */ (el('canvas', { class: 'import-canvas', width: WIDTH, height: HEIGHT }));
  const stats = el('div', { class: 'import-stats', role: 'status' });
  const apply = /** @type {HTMLButtonElement} */ (el('button', { class: 'btn', type: 'button', text: t('project.image.apply') }));
  const picker = /** @type {HTMLInputElement} */ (el('input', { type: 'file', accept: 'image/*', 'aria-label': t('project.image.choose') }));
  const drop = el('div', { class: 'import-drop', text: t('project.image.drop') }, picker);

  dialog.append(
    el('div', { class: 'dialog-head' }, el('h3', { text: t('project.image.title') }), el('button', { class: 'btn small', type: 'button', text: t('project.image.close'), onclick: () => dialog.close() })),
    drop,
    el('div', { class: 'import-options' },
      el('label', {}, `${t('project.image.mode')} `, mode), el('label', {}, `${t('project.image.dither')} `, dither), el('label', {}, `${t('project.image.fit')} `, fit),
      el('label', { class: 'check', title: t('project.image.adaptive.title') }, adaptive, t('project.image.adaptive')),
      el('label', {}, `${t('project.image.overflow.label')} `, overflow), area),
    el('div', { class: 'import-previews' },
      el('figure', {}, el('figcaption', { text: t('project.image.before') }), before),
      el('figure', {}, el('figcaption', { text: t('project.image.after') }), after)),
    stats,
    el('div', { class: 'row-gap' }, apply, el('button', { class: 'btn', type: 'button', text: t('project.image.cancel'), onclick: () => dialog.close() })));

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
      return t('project.image.cost', { bytes: e.bytes, seconds: e.seconds.toFixed(1) });
    } catch {
      return t('project.image.cost.none');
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
    area.textContent = sel ? t('project.image.area.selection', { rows: sel.r1 - sel.r0 + 1, cols: sel.c1 - sel.c0 + 1 }) : t('project.image.area.page');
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
      stats.textContent = errorText(e);
      apply.disabled = true;
      return;
    }
    draw(before, doc);
    const preview = previewImport(doc, result);
    draw(after, preview);
    const s = result.stats;
    stats.replaceChildren(
      el('p', { text: importText(result.message) }),
      el('p', { class: 'hint', text: t('project.image.cost.line', { before: cost(doc), after: cost(preview) }) }),
      el('p', { class: 'hint', text: s.mode === 'mosaic' ? t('project.image.stats.mosaic', { colors: s.colors, error: s.error.toFixed(1) }) : `${t('project.image.stats.drcs', { characters: s.characters, needed: s.charactersNeeded, available: s.charactersAvailable, used: s.codesUsed, codes: s.codesAvailable, colors: s.colors, error: s.error.toFixed(1) })}${s.merged ? t('project.image.stats.merged', { merged: s.merged }) : ''}` }));
    apply.disabled = !result.ok;
  }

  function schedule() {
    if (timer) {
      clearTimeout(timer);
    }
    stats.textContent = t('project.image.calculating');
    timer = setTimeout(calculate, CALC_DELAY_MS);
  }

  /** @param {Blob} file */
  async function load(file) {
    try {
      image = await decodeImage(file);
      schedule();
    } catch {
      stats.textContent = t('project.image.unreadable');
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
      session.say(t('project.image.imported', { message: importText(result.message) }));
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
      stats.textContent = t('project.image.start');
      apply.disabled = true;
    }
  }

  return { open };
}
