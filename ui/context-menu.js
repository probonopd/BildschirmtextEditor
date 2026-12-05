/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The small menu on a right click on the page: what the browser would offer there is
 * of no use, so the page gets entries for what can be done with it in the current mode.
 */

import { el } from './dom.js';

/**
 * @typedef {object} MenuItem
 * @property {string} label
 * @property {string} [hint] shortcut shown at the right
 * @property {boolean} [disabled]
 * @property {() => void} run
 */

/**
 * Where a menu of this size opens so that it stays inside the window.
 *
 * @param {number} x
 * @param {number} y
 * @param {number} width
 * @param {number} height
 * @param {number} winW
 * @param {number} winH
 * @returns {{left: number, top: number}}
 */
export function placeMenu(x, y, width, height, winW, winH) {
  return {
    left: Math.max(0, Math.min(x, winW - width - 4)),
    top: Math.max(0, Math.min(y, winH - height - 4)),
  };
}

/** @returns {{open: (x: number, y: number, items: MenuItem[]) => void, close: () => void, isOpen: () => boolean}} */
export function createContextMenu() {
  const menu = el('div', { class: 'context-menu', role: 'menu', hidden: true });
  document.body.append(menu);

  function close() {
    if (!menu.hidden) {
      menu.hidden = true;
      menu.replaceChildren();
    }
  }

  /** @param {KeyboardEvent} e */
  function onKey(e) {
    const entries = /** @type {HTMLElement[]} */ (Array.from(menu.querySelectorAll('button:not(:disabled)')));
    const at = entries.indexOf(/** @type {HTMLElement} */ (document.activeElement));
    if (e.key === 'Escape') {
      close();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const step = e.key === 'ArrowDown' ? 1 : -1;
      entries[(at + step + entries.length) % entries.length]?.focus();
    } else {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  }

  menu.addEventListener('keydown', onKey);
  // Capture phase, so a click elsewhere closes the menu even where the click is handled and stopped.
  document.addEventListener('pointerdown', (e) => {
    if (!menu.contains(/** @type {Node} */ (e.target))) {
      close();
    }
  }, true);
  window.addEventListener('blur', close);
  window.addEventListener('resize', close);

  return {
    close,
    isOpen: () => !menu.hidden,
    open(x, y, items) {
      menu.replaceChildren(...items.map((item) => {
        const button = el('button', { class: 'context-item', type: 'button', role: 'menuitem', disabled: item.disabled === true },
          el('span', { text: item.label }), item.hint ? el('span', { class: 'context-hint', text: item.hint }) : null);
        button.addEventListener('click', () => {
          close();
          item.run();
        });
        return button;
      }));
      menu.hidden = false;
      const at = placeMenu(x, y, menu.offsetWidth, menu.offsetHeight, window.innerWidth, window.innerHeight);
      menu.style.left = `${at.left}px`;
      menu.style.top = `${at.top}px`;
      /** @type {HTMLElement | null} */ (menu.querySelector('button:not(:disabled)'))?.focus();
    },
  };
}
