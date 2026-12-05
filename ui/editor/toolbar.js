/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The edit toolbar: tools, clipboard buttons, the formatting bar, undo and redo, and the
 * button of the page list drawer while a project is open.
 */

import { el } from '../dom.js';
import { TOOL_INFO } from './tools.js';
import { createFormatBar } from './formatbar.js';
import { createToolOptions } from './tool-options.js';
import { t } from '../i18n.js';

/** @typedef {import('./session.js').Session} Session */

/** Shortcut text shown in tooltips. The platform's own modifier key name is not guessed. */
const MOD = t('editor.toolbar.mod');

/**
 * @param {HTMLElement} root
 * @param {Session} session
 * @param {ReturnType<typeof import('./tools.js').createTools>} tools
 * @param {import('./formatbar.js').BarPanels & {togglePages: (anchor: HTMLElement) => void}} panels
 * @returns {{pagesButton: HTMLButtonElement}}
 */
export function createToolbar(root, session, tools, panels) {
  const ed = session.ed;

  /** @type {Map<string, HTMLButtonElement>} */
  const toolButtons = new Map();
  const group = el('div', { class: 'tool-group', role: 'toolbar', 'aria-label': t('editor.toolbar.tools') });
  TOOL_INFO.forEach((tool, i) => {
    const b = /** @type {HTMLButtonElement} */ (el('button', { class: 'btn tool', type: 'button', text: tool.label, title: t('editor.toolbar.toolTitle', { label: tool.label, key: tool.key, n: i + 1, tip: tool.tip }), 'aria-pressed': 'false' }));
    b.addEventListener('click', () => tools.selectTool(tool.id));
    toolButtons.set(tool.id, b);
    group.append(b);
  });

  const undo = /** @type {HTMLButtonElement} */ (el('button', { class: 'btn', type: 'button', text: t('editor.toolbar.undo'), title: t('editor.toolbar.undoTitle', { mod: MOD }), onclick: () => session.undo() }));
  const redo = /** @type {HTMLButtonElement} */ (el('button', { class: 'btn', type: 'button', text: t('editor.toolbar.redo'), title: t('editor.toolbar.redoTitle', { mod: MOD }), onclick: () => session.redo() }));
  const clip = el('div', { class: 'tool-group' },
    el('button', { class: 'btn', type: 'button', text: t('editor.toolbar.copy'), title: t('editor.toolbar.copyTitle', { mod: MOD }), onclick: () => tools.select.copy() }),
    el('button', { class: 'btn', type: 'button', text: t('editor.toolbar.cut'), title: t('editor.toolbar.cutTitle', { mod: MOD }), onclick: () => tools.select.cut() }),
    el('button', { class: 'btn', type: 'button', text: t('editor.toolbar.paste'), title: t('editor.toolbar.pasteTitle', { mod: MOD }), onclick: () => tools.select.paste() }),
    el('button', { class: 'btn', type: 'button', text: t('editor.toolbar.copyText'), title: t('editor.toolbar.copyTextTitle'), onclick: () => tools.select.copyText() }));
  const message = el('span', { class: 'tool-message', role: 'status', 'aria-live': 'polite' });

  // Undo and redo sit at the right end of the formatting row, where the room is.
  const formatBar = createFormatBar(session, panels);
  formatBar.append(message, el('div', { class: 'tool-group' }, undo, redo));
  // Only a project has a list of pages; the button appears with it (ui/editor/index.js).
  const pagesButton = /** @type {HTMLButtonElement} */ (el('button', { class: 'btn', type: 'button', hidden: true, text: t('app.panel.pages'), title: t('editor.toolbar.pagesTitle'), 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }));
  pagesButton.addEventListener('click', () => panels.togglePages(pagesButton));
  root.append(pagesButton, group,
    clip,
    createToolOptions(session),
    formatBar);

  function refresh() {
    const e = ed.get();
    for (const [id, b] of toolButtons) {
      b.setAttribute('aria-pressed', String(e.tool === id));
    }
    undo.disabled = !e.canUndo;
    redo.disabled = !e.canRedo;
    message.textContent = e.message;
  }
  ed.subscribe(refresh);
  refresh();
  return { pagesButton };
}
