/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The edit toolbar: tools, undo and redo, clipboard buttons.
 */

import { el } from '../dom.js';
import { TOOL_INFO } from './tools.js';

/** @typedef {import('./session.js').Session} Session */

/** Shortcut text shown in tooltips. The platform's own modifier key name is not guessed. */
const MOD = 'Ctrl';

/**
 * @param {HTMLElement} root
 * @param {Session} session
 * @param {ReturnType<typeof import('./tools.js').createTools>} tools
 * @param {() => void} openDrcs
 */
export function createToolbar(root, session, tools, openDrcs) {
  const ed = session.ed;

  /** @type {Map<string, HTMLButtonElement>} */
  const toolButtons = new Map();
  const group = el('div', { class: 'tool-group', role: 'toolbar', 'aria-label': 'Tools' });
  TOOL_INFO.forEach((t, i) => {
    const b = /** @type {HTMLButtonElement} */ (el('button', { class: 'btn tool', type: 'button', text: t.label, title: `${t.label} (${t.key}, Alt+${i + 1}): ${t.tip}`, 'aria-pressed': 'false' }));
    b.addEventListener('click', () => tools.selectTool(t.id));
    toolButtons.set(t.id, b);
    group.append(b);
  });

  const undo = /** @type {HTMLButtonElement} */ (el('button', { class: 'btn', type: 'button', text: 'Undo', title: `Undo (${MOD}+Z)`, onclick: () => session.undo() }));
  const redo = /** @type {HTMLButtonElement} */ (el('button', { class: 'btn', type: 'button', text: 'Redo', title: `Redo (${MOD}+Shift+Z or ${MOD}+Y)`, onclick: () => session.redo() }));
  const clip = el('div', { class: 'tool-group' },
    el('button', { class: 'btn', type: 'button', text: 'Copy', title: `Copy the selection (${MOD}+C) into the editor's clipboard`, onclick: () => tools.select.copy() }),
    el('button', { class: 'btn', type: 'button', text: 'Cut', title: `Cut the selection (${MOD}+X)`, onclick: () => tools.select.cut() }),
    el('button', { class: 'btn', type: 'button', text: 'Paste', title: `Paste at the text cursor or the selection (${MOD}+V)`, onclick: () => tools.select.paste() }),
    el('button', { class: 'btn', type: 'button', text: 'Copy text', title: 'Copy the selection as plain text for other programs (mosaics and custom characters become spaces)', onclick: () => tools.select.copyText() }));
  const message = el('span', { class: 'tool-message', role: 'status', 'aria-live': 'polite' });

  root.append(group,
    el('div', { class: 'tool-group' }, undo, redo),
    clip,
    el('button', { class: 'btn', type: 'button', text: 'Custom characters...', title: 'Define your own characters (DRCS) and use them like text', onclick: openDrcs }),
    message);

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
}
