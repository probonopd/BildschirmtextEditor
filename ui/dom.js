/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * Minimal element builder; the app has no framework on purpose.
 *
 * @param {string} tag
 * @param {Record<string, any> | null} [props] "class", "text", "on<event>" handlers, "data-*" and
 *   "aria-*" attributes; everything else is set as a DOM property
 * @param {...(Node | string | null | undefined)} children
 * @returns {HTMLElement}
 */
export function el(tag, props, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) {
      continue;
    }
    if (key === 'class') {
      node.className = value;
    } else if (key === 'text') {
      node.textContent = value;
    } else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2), value);
    } else if (key.startsWith('data-') || key.startsWith('aria-') || key === 'role' || key === 'list') {
      node.setAttribute(key, value === true ? 'true' : String(value));
    } else {
      /** @type {any} */ (node)[key] = value;
    }
  }
  for (const child of children) {
    if (child !== null && child !== undefined) {
      node.append(child);
    }
  }
  return node;
}

/** @param {Node} node */
export function clear(node) {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

/**
 * @param {string} selector
 * @param {ParentNode} [root]
 * @returns {HTMLElement}
 */
export function $(selector, root = document) {
  const node = root.querySelector(selector);
  if (!node) {
    throw new Error(`Missing element ${selector}`); // i18n-ok programmer error
  }
  return /** @type {HTMLElement} */ (node);
}
