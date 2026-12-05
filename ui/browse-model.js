/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file A Btx terminal for a project: keys typed as on a decoder, links followed as the
 * bildschirmtext server does. Pure logic, so it can be tested without a browser.
 *
 * Input rules (docs/learn/projects.md): digits choose a link of the page; "*" starts a page
 * number, "#" ends it; "*#" goes back; "*00#" shows the page again; "#" alone shows the
 * next page (the link "#", or the next sub-page letter).
 */

import { resolveTarget, nextSubPage } from '../core/project.js';
import { textToGlyphs, glyphsToText } from '../core/text.js';
import { applyOp } from '../core/edit.js';
import { cloneDocument } from '../core/document.js';
import { spaceGlyph, defaultAttributes } from '../core/terminal.js';

/**
 * Shown in the input row while nothing is typed, on pages that do not say themselves how to
 * go on: many recorded pages of the corpus (and sample pages) have no such line, and a reader
 * must never be left without a way back. The keys are the system's own, as in the books.
 */
const IDLE_HINT = '*# zurück  *0# Übersicht';

/**
 * @param {PageDocument} doc
 * @returns {string} the hint, or '' when the page's own last rows already name a key
 */
function idleHint(doc) {
  const own = [doc.rows - 2, doc.rows - 3].some((r) => r >= 0 && glyphsToText(doc.cells[r].map((c) => c.glyph)).includes('#'));
  return own ? '' : IDLE_HINT;
}

/** @typedef {import('../core/types').Project} Project */
/** @typedef {import('../core/types').PageDocument} PageDocument */

/**
 * @typedef {object} Browser
 * @property {Project} project
 * @property {string} id page being shown
 * @property {string[]} history pages to go back to
 * @property {string} input what has been typed since the last page change
 * @property {string} message note for row 24 ("Seite nicht vorhanden"), cleared by the next key
 */

/**
 * @param {Project} project
 * @param {string} [start]
 * @returns {Browser}
 */
export function createBrowser(project, start = project.start) {
  return { project, id: start, history: [], input: '', message: '' };
}

/**
 * @param {Browser} b
 * @param {string} target link target or typed page number
 */
function go(b, target) {
  const id = resolveTarget(target);
  if (b.project.pages[id]) {
    b.history.push(b.id);
    b.id = id;
    b.input = '';
    b.message = '';
  } else {
    b.message = `Seite ${id} nicht vorhanden`;
    b.input = '';
  }
}

/**
 * @param {Browser} b
 * @returns {Record<string, string>}
 */
function linksOf(b) {
  return b.project.pages[b.id].doc.meta.links;
}

/**
 * Press one key. Keys: "0"-"9", "*", "#", "Backspace", "Escape", and letters a-z after "*".
 *
 * @param {Browser} b modified in place
 * @param {string} key
 * @returns {Browser}
 */
export function pressKey(b, key) {
  b.message = '';
  const links = linksOf(b);
  if (/^[0-9]$/.test(key)) {
    b.input += key;
    if (!b.input.startsWith('*')) {
      const keys = Object.keys(links).filter((k) => k !== '#');
      const exact = keys.includes(b.input);
      const longer = keys.some((k) => k.length > b.input.length && k.startsWith(b.input));
      if (exact && !longer) {
        // "end_on_legal_string": the server follows the link as soon as nothing longer can follow.
        go(b, links[b.input]);
      } else if (!exact && !longer) {
        b.message = 'Eingabe nicht möglich';
        b.input = '';
      }
    }
  } else if (key === '*') {
    b.input = '*';
  } else if (/^[a-z]$/.test(key) && b.input.startsWith('*')) {
    b.input += key;
  } else if (key === 'Backspace') {
    b.input = b.input.slice(0, -1);
  } else if (key === 'Escape') {
    b.input = '';
  } else if (key === '#') {
    const typed = b.input;
    if (typed === '') {
      const next = '#' in links ? links['#'] : nextSubPage(b.id);
      if (next && b.project.pages[resolveTarget(next)]) {
        go(b, next);
      } else {
        b.message = 'Keine weitere Seite';
      }
    } else if (typed === '*') {
      const back = b.history.pop();
      b.input = '';
      if (back) {
        b.id = back;
      } else {
        b.message = 'Keine vorherige Seite';
      }
    } else if (typed.startsWith('*')) {
      if (typed === '*00') {
        b.input = '';
      } else {
        go(b, typed.slice(1));
      }
    } else if (typed in links) {
      go(b, links[typed]);
    } else {
      b.message = 'Eingabe nicht möglich';
      b.input = '';
    }
  }
  return b;
}

/**
 * The page as a terminal shows it: the provider's page in rows 2-23, the header line with
 * the publisher name and price in row 1, and the input line with the page number in row 24.
 * Rows 1 and 24 belong to the system, not to the page.
 *
 * @param {Browser} b
 * @returns {PageDocument}
 */
export function browseFrame(b) {
  const page = b.project.pages[b.id];
  const doc = cloneDocument(page.doc);
  const last = doc.rows - 1;
  /** @type {import('../core/types').EditOp[]} */
  const ops = [];
  /** @type {Extract<import('../core/types').EditOp, {type: 'cells'}>['changes']} */
  const changes = [];
  for (const row of [0, last]) {
    ops.push({ type: 'rowBg', row, color: null });
    for (let c = 0; c < doc.cols; c++) {
      changes.push({ row, col: c, glyph: spaceGlyph(), attr: defaultAttributes() });
    }
  }
  /**
   * @param {number} row
   * @param {number} col
   * @param {string} text
   * @param {number} fg
   */
  const put = (row, col, text, fg) => {
    textToGlyphs(text).forEach((glyph, i) => {
      if (col + i < doc.cols) {
        changes.push({ row, col: col + i, glyph, attr: { ...defaultAttributes(), fg } });
      }
    });
  };
  // A page that names its publisher (pages of the corpus do) overrides the project's.
  put(0, 1, (page.doc.meta.publisherName ?? b.project.publisher.name).slice(0, 30), page.doc.meta.publisherColor ?? b.project.publisher.color);
  // The price, right-aligned in the system's header row, written as in recorded sessions of
  // the time ("0,00 DM"); pages themselves do not repeat it.
  put(0, doc.cols - 8, '0,00 DM', 7);
  put(last, 1, b.message || (b.input === '' ? idleHint(page.doc) : b.input), b.message ? 1 : 7);
  put(last, doc.cols - b.id.length - 1, b.id, 6);
  ops.push({ type: 'cells', changes });
  for (const op of ops) {
    applyOp(doc, op);
  }
  return doc;
}
