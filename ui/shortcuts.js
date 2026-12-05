/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The application shortcuts as one table, so the key handler, the menu entries and the
 * documentation cannot drift apart. Digits, "*" and "#" are not here: in Browse and View they
 * are typed on the page like on a decoder keyboard (ui/browse.js, ui/view-keys.js).
 */

/**
 * @typedef {'browse' | 'view' | 'edit'} Mode
 * @typedef {'open' | 'save' | 'saveBytes' | 'new' | 'undo' | 'redo' | 'docs' | 'fullscreen' | 'zoomReset'} ActionId
 */

/**
 * @typedef {object} Shortcut
 * @property {ActionId} id
 * @property {string} key lower-case event key
 * @property {boolean} ctrl Ctrl (Cmd on a Mac) must be held
 * @property {boolean} shift
 * @property {Mode[]} [modes] where it applies; all modes if absent
 * @property {boolean} [handledElsewhere] the editor and byte view already act on it; listed for the menus and the docs
 */

/** @type {Shortcut[]} */
export const SHORTCUTS = [
  { id: 'open', key: 'o', ctrl: true, shift: false },
  { id: 'save', key: 's', ctrl: true, shift: false },
  { id: 'saveBytes', key: 's', ctrl: true, shift: true },
  { id: 'new', key: 'n', ctrl: true, shift: false },
  { id: 'undo', key: 'z', ctrl: true, shift: false, modes: ['view', 'edit'], handledElsewhere: true },
  { id: 'redo', key: 'y', ctrl: true, shift: false, modes: ['view', 'edit'], handledElsewhere: true },
  { id: 'redo', key: 'z', ctrl: true, shift: true, modes: ['view', 'edit'], handledElsewhere: true },
  { id: 'docs', key: 'f1', ctrl: false, shift: false },
  // F11 is the browser's own full screen in Edit, where the page is not the only thing to see.
  { id: 'fullscreen', key: 'f11', ctrl: false, shift: false, modes: ['browse', 'view'] },
  { id: 'zoomReset', key: '0', ctrl: true, shift: false },
];

/**
 * @typedef {object} KeyLike
 * @property {string} key
 * @property {boolean} ctrlKey
 * @property {boolean} metaKey
 * @property {boolean} altKey
 * @property {boolean} shiftKey
 */

/**
 * Which application action a key press means.
 *
 * @param {KeyLike} e
 * @param {{mode: Mode, inField: boolean}} context inField: a text field has the focus and keeps its own keys
 * @returns {Shortcut | null} null when the key is not ours, including everything a field or the decoder typing owns
 */
export function shortcutFor(e, context) {
  if (e.altKey) {
    return null;
  }
  const ctrl = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();
  for (const s of SHORTCUTS) {
    if (s.key !== key || s.ctrl !== ctrl || (s.ctrl && s.shift !== e.shiftKey) || (s.modes && !s.modes.includes(context.mode))) {
      continue;
    }
    // F1 and F11 are no text; Ctrl combinations of a field (undo of typing, select all) stay with it.
    if (context.inField && s.ctrl) {
      return null;
    }
    return s;
  }
  return null;
}

/**
 * The shortcut of an action for a menu or tooltip, e.g. "Ctrl+Shift+S".
 *
 * @param {ActionId} id
 * @param {{ctrl: string, shift: string}} names how the keys are called in the language ("Ctrl", "Strg")
 * @returns {string} empty if the action has none
 */
export function shortcutLabel(id, names) {
  const s = SHORTCUTS.find((x) => x.id === id);
  if (!s) {
    return '';
  }
  return [s.ctrl ? names.ctrl : '', s.ctrl && s.shift ? names.shift : '', s.key.toUpperCase()].filter(Boolean).join('+');
}
