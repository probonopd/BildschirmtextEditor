/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The tab strip of the inspector on the right: Bytes, Explain, Cell and Decoder state
 * share one panel instead of each taking room of its own, so the page can be large.
 */

import { INSPECTOR_TABS, tabForKey } from './layout-math.js';

/**
 * @param {HTMLElement} strip the element with role "tablist" holding one button per tab (data-tab)
 * @param {(id: import('./layout-math.js').InspectorTab) => void} onSelect called when the user picks a tab
 * @returns {{select: (id: import('./layout-math.js').InspectorTab, notify?: boolean) => void, current: () => import('./layout-math.js').InspectorTab}}
 */
export function createInspectorTabs(strip, onSelect) {
  const host = /** @type {HTMLElement} */ (strip.parentElement);
  /** @type {Map<string, HTMLElement>} */
  const tabs = new Map();
  /** @type {Map<string, HTMLElement>} */
  const panels = new Map();
  for (const id of INSPECTOR_TABS) {
    tabs.set(id, /** @type {HTMLElement} */ (strip.querySelector(`[data-tab="${id}"]`)));
    panels.set(id, /** @type {HTMLElement} */ (host.querySelector(`[role="tabpanel"][data-tab="${id}"]`)));
  }
  /** @type {import('./layout-math.js').InspectorTab} */
  let shown = INSPECTOR_TABS[0];

  /**
   * @param {import('./layout-math.js').InspectorTab} id
   * @param {boolean} [notify] false when the choice is restored, not made
   */
  function select(id, notify = true) {
    shown = id;
    for (const [name, tab] of tabs) {
      const on = name === id;
      tab.setAttribute('aria-selected', String(on));
      // Only the chosen tab is in the tab order; the arrow keys move between them.
      tab.tabIndex = on ? 0 : -1;
      /** @type {HTMLElement} */ (panels.get(name)).hidden = !on;
    }
    if (notify) {
      onSelect(id);
    }
  }

  for (const [id, tab] of tabs) {
    tab.addEventListener('click', () => select(/** @type {any} */ (id)));
  }
  strip.addEventListener('keydown', (e) => {
    const next = tabForKey(shown, e.key);
    if (next) {
      e.preventDefault();
      select(next);
      tabs.get(next)?.focus();
    }
  });
  select(shown, false);
  return { select, current: () => shown };
}
