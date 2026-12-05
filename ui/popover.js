/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Floating panels that appear next to the button that opened them: the color table,
 * the characters, the problems, and the page list of a project (a drawer). The tools stay
 * out of the way until they are needed, so the page can use the whole window. Only one is
 * open at a time; Esc and a click elsewhere close it.
 */

import { el } from './dom.js';

/** Space kept free between a popover and the window edge. */
const MARGIN = 8;
/** Gap between the button and its popover. */
const GAP = 4;

/**
 * @typedef {{left: number, top: number, right: number, bottom: number}} Box
 */

/**
 * Where a popover goes: below its button, or above when there is more room there, and never
 * partly outside the window. A popover taller than the room gets a maximum height instead
 * (it scrolls).
 *
 * @param {Box} anchor the button
 * @param {{width: number, height: number}} size natural size of the popover
 * @param {{width: number, height: number}} win the window
 * @param {number} [bottomLimit] lowest edge a popover may reach, for a bar at the bottom of the window
 * @returns {{left: number, top: number, maxHeight: number}}
 */
export function placePopover(anchor, size, win, bottomLimit = win.height) {
  const below = bottomLimit - anchor.bottom - GAP - MARGIN;
  const above = anchor.top - GAP - MARGIN;
  const useBelow = size.height <= below || below >= above;
  const room = Math.max(0, useBelow ? below : above);
  const height = Math.min(size.height, room);
  const top = useBelow ? anchor.bottom + GAP : anchor.top - GAP - height;
  const left = Math.max(MARGIN, Math.min(anchor.left, win.width - size.width - MARGIN));
  return { left, top: Math.max(MARGIN, top), maxHeight: room };
}

/**
 * The drawer: a panel on the left edge that fills the height between the toolbar and the
 * bottom bar.
 *
 * @param {Box} anchor the button; the drawer starts below it
 * @param {number} bottomLimit
 * @returns {{left: number, top: number, maxHeight: number}}
 */
export function placeDrawer(anchor, bottomLimit) {
  const top = anchor.bottom + GAP;
  return { left: MARGIN, top, maxHeight: Math.max(0, bottomLimit - top - MARGIN) };
}

/** The popover that is open now; opening another one closes it. */
/** @type {{close: (refocus: boolean) => void} | null} */
let current = null;

/**
 * @typedef {object} PopoverOptions
 * @property {HTMLElement} [anchor] the button it belongs to, when it always opens at the same one
 * @property {string} label accessible name
 * @property {string} [className] extra class of the panel
 * @property {boolean} [drawer] a panel on the left edge instead of one next to the button
 * @property {() => void} [onOpen]
 * @property {() => void} [onClose]
 */

/**
 * @param {PopoverOptions} o
 * @returns {{body: HTMLElement, node: HTMLElement, open: (anchor?: HTMLElement) => void, close: (refocus?: boolean) => void, toggle: (anchor?: HTMLElement) => void, isOpen: () => boolean}}
 */
export function createPopover(o) {
  const body = el('div', { class: 'popover-body' });
  const node = el('div', { class: `popover${o.drawer ? ' popover-drawer' : ''}${o.className ? ` ${o.className}` : ''}`, role: 'dialog', 'aria-label': o.label, tabIndex: -1, hidden: true }, body);
  document.body.append(node);
  /** The button the panel is placed at.
   * @type {HTMLElement | null} */
  let shownAt = null;

  function place() {
    if (!shownAt) {
      return;
    }
    // The drawer starts below the whole toolbar, not below its button, so that no tool is covered.
    const box = (o.drawer ? shownAt.closest('.toolbar') ?? shownAt : shownAt).getBoundingClientRect();
    const bar = document.getElementById('statusbar');
    const bottom = bar ? bar.getBoundingClientRect().top : window.innerHeight;
    // Measured without a height limit, so that the natural height is known.
    node.style.maxHeight = '';
    const size = { width: node.offsetWidth, height: node.scrollHeight };
    const spot = o.drawer ? placeDrawer(box, bottom) : placePopover(box, size, { width: window.innerWidth, height: window.innerHeight }, bottom);
    node.style.left = `${spot.left}px`;
    node.style.top = `${spot.top}px`;
    node.style.maxHeight = `${spot.maxHeight}px`;
  }

  /** @param {Event} e */
  function outside(e) {
    const target = /** @type {Node} */ (e.target);
    // A dialog opened from the panel (the character editor) is part of it.
    if (node.contains(target) || shownAt?.contains(target) || (target instanceof Element && target.closest('dialog[open]'))) {
      return;
    }
    close(false);
  }

  /** @param {KeyboardEvent} e */
  function onKey(e) {
    // A control inside may have used Escape already (a closing color popover); a dialog owns it too.
    if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) {
      e.preventDefault();
      close(true);
    }
  }

  /** @param {HTMLElement} [anchor] */
  function open(anchor) {
    const at = anchor ?? o.anchor;
    if (!at) {
      throw new Error('A popover needs the button it opens at'); // i18n-ok programming error
    }
    if (current && current !== handle) {
      current.close(false);
    }
    if (shownAt && shownAt !== at) {
      shownAt.setAttribute('aria-expanded', 'false');
    }
    shownAt = at;
    node.hidden = false;
    place();
    current = handle;
    at.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', place);
    o.onOpen?.();
    // After the content had its say; it may hold something better to focus.
    if (!node.contains(document.activeElement)) {
      node.focus({ preventScroll: true });
    }
  }

  /** @param {boolean} [refocus] */
  function close(refocus = false) {
    if (node.hidden) {
      return;
    }
    node.hidden = true;
    shownAt?.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', place);
    if (current === handle) {
      current = null;
    }
    o.onClose?.();
    if (refocus) {
      shownAt?.focus();
    }
  }

  const handle = {
    body,
    node,
    open,
    close,
    /** @param {HTMLElement} [anchor] */
    toggle(anchor) {
      if (node.hidden) {
        open(anchor);
      } else {
        close(true);
      }
    },
    isOpen: () => !node.hidden,
  };
  return handle;
}
