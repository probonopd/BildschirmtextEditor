/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Saving and restoring documents: autosave to the browser's local storage, and
 * checking documents read from files, which are untrusted input.
 */

import { documentToJson, documentFromJson } from '../../core/document.js';
import { t } from '../i18n.js';

/** @typedef {import('../../core/types').PageDocument} PageDocument */
/** @typedef {import('./session.js').Session} Session */

const KEY = 'btx-editor:autosave:v1';
const AUTOSAVE_DELAY_MS = 800;

/**
 * Reject documents the editor cannot work with. A JSON file can contain anything, and a
 * wrong shape would otherwise fail later and far away from the cause.
 *
 * @param {unknown} value
 * @returns {PageDocument}
 */
export function checkDocument(value) {
  const bad = (/** @type {string} */ why) => new Error(t('editor.doc.notUsable', { why }));
  const d = /** @type {any} */ (value);
  if (!d || typeof d !== 'object') {
    throw bad(t('editor.doc.notObject'));
  }
  if (!Number.isInteger(d.rows) || !Number.isInteger(d.cols) || d.rows < 1 || d.cols < 1 || d.rows > 100 || d.cols > 100) {
    throw bad(t('editor.doc.noSize'));
  }
  if (!Array.isArray(d.cells) || d.cells.length !== d.rows) {
    throw bad(t('editor.doc.rowsMismatch'));
  }
  for (const row of d.cells) {
    if (!Array.isArray(row) || row.length !== d.cols || row.some((c) => !c || typeof c.glyph?.code !== 'number' || typeof c.attr !== 'object')) {
      throw bad(t('editor.doc.colsMismatch'));
    }
  }
  if (!Array.isArray(d.colorMap) || d.colorMap.length !== 32) {
    throw bad(t('editor.doc.colorMap'));
  }
  if (!Array.isArray(d.rowBg) || !Array.isArray(d.dclut4) || !Array.isArray(d.dclut16) || typeof d.drcs !== 'object' || !d.drcs || typeof d.meta !== 'object') {
    throw bad(t('editor.doc.fields'));
  }
  return /** @type {PageDocument} */ (d);
}

/**
 * @param {string} text contents of a .btxpage.json file
 * @returns {PageDocument}
 */
export function parseDocument(text) {
  return checkDocument(documentFromJson(text));
}

/**
 * @param {PageDocument} doc
 * @param {string} name
 * @returns {boolean} false when the browser refused (private window, quota)
 */
export function saveAutosave(doc, name) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ name, json: documentToJson(doc), savedAt: Date.now() }));
    return true;
  } catch {
    return false;
  }
}

/** @returns {{name: string, doc: PageDocument, savedAt: number} | null} */
export function loadAutosave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) {
      return null;
    }
    const data = JSON.parse(raw);
    return { name: String(data.name ?? t('editor.restoredName')), doc: parseDocument(data.json), savedAt: Number(data.savedAt) || 0 };
  } catch {
    return null;
  }
}

export function clearAutosave() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing stored, nothing to clear.
  }
}

/**
 * Save after the user has changed something and stopped for a moment. A page that was only
 * loaded is not saved, so opening a sample never replaces the page waiting for restore.
 *
 * @param {Session} session
 * @param {() => boolean} inProject projects are saved by their own controller
 */
export function createAutosave(session, inProject) {
  /** @type {ReturnType<typeof setTimeout> | null} */
  let timer = null;
  session.onChange(() => {
    if (!session.dirty || inProject()) {
      return;
    }
    if (timer) {
      clearTimeout(timer);
    }
    timer = setTimeout(() => {
      saveAutosave(session.doc, session.name);
    }, AUTOSAVE_DELAY_MS);
  });
}
