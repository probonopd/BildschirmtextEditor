/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The draggable divider between the page and the inspector, and the memory of the
 * layout: the inspector's width and its tab are kept per mode, because each mode wants
 * different room.
 */

import { el } from './dom.js';
import { t } from './i18n.js';
import { clampColumn, splitterKey, parseLayout, defaultTab, MIN_COLUMN, MIN_MIDDLE } from './layout-math.js';
import { createInspectorTabs } from './inspector-tabs.js';

const STORAGE_KEY = 'btx-editor:layout';
const GAP = 12;
const CSS_VAR = '--w-right';

/** @returns {string | null} */
function readStorage() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** @param {string} value */
function writeStorage(value) {
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // Storage blocked: the layout simply is not remembered.
  }
}

/**
 * @param {HTMLElement} main the grid of the columns
 * @param {ReturnType<typeof import('./store.js').createStore<import('./model.js').AppState>>} store
 * @returns {{selectTab: (id: import('./layout-math.js').InspectorTab) => void}}
 */
export function createLayoutMemory(main, store) {
  let layout = parseLayout(readStorage());
  /** @type {'browse' | 'view' | 'edit'} */
  let mode = store.get().mode;

  function save() {
    writeStorage(JSON.stringify(layout));
  }

  /**
   * @param {Partial<import('./layout-math.js').ModeLayout>} patch
   * @param {string[]} [drop] names to forget
   */
  function remember(patch, drop = []) {
    const next = { ...layout[mode], ...patch };
    for (const name of drop) {
      delete (/** @type {any} */ (next))[name];
    }
    layout = { ...layout, [mode]: next };
    save();
  }

  const right = /** @type {HTMLElement} */ (main.querySelector('.col-right'));
  const tabs = createInspectorTabs(/** @type {HTMLElement} */ (main.querySelector('.tab-strip')), (tab) => remember({ tab }));

  /** The divider; it sets the width of the inspector, so dragging it left widens that. */
  const bar = el('div', {
    class: 'splitter', role: 'separator', tabIndex: 0, 'aria-orientation': 'vertical',
    'aria-label': t('app.splitter.label'), title: t('app.splitter.title'),
  });
  main.append(bar);

  /** @param {number} width */
  function setWidth(width) {
    const inner = main.clientWidth - 2 * parseFloat(getComputedStyle(main).paddingLeft);
    const value = clampColumn(width, inner, MIN_MIDDLE + 2 * GAP);
    main.style.setProperty(CSS_VAR, `${value}px`);
    bar.setAttribute('aria-valuenow', String(value));
    place();
    return value;
  }

  function place() {
    const box = right.getBoundingClientRect();
    const host = main.getBoundingClientRect();
    bar.hidden = box.width === 0;
    bar.style.left = `${box.left - host.left + main.scrollLeft - GAP / 2 - 4}px`;
  }

  /** @param {PointerEvent} e */
  function onMove(e) {
    const host = main.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(main).paddingLeft);
    remember({ right: setWidth(host.right - pad - e.clientX - GAP / 2) });
  }

  bar.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    bar.setPointerCapture(e.pointerId);
    bar.classList.add('active');
    document.body.classList.add('resizing');
    bar.addEventListener('pointermove', onMove);
  });
  const end = () => {
    bar.classList.remove('active');
    document.body.classList.remove('resizing');
    bar.removeEventListener('pointermove', onMove);
  };
  bar.addEventListener('pointerup', end);
  bar.addEventListener('pointercancel', end);
  bar.addEventListener('dblclick', () => {
    main.style.removeProperty(CSS_VAR);
    remember({}, ['right']);
    place();
  });
  bar.addEventListener('keydown', (e) => {
    const move = splitterKey(e.key, e.shiftKey);
    if (move === null) {
      return;
    }
    e.preventDefault();
    const now = right.getBoundingClientRect().width;
    // The inspector grows to the left, so the arrow that moves the divider right makes it narrower.
    const wanted = move === 'min' ? MIN_COLUMN : move === 'max' ? 4000 : now - move;
    remember({ right: setWidth(wanted) });
  });

  /** Apply what was saved for the current mode: the width and the tab. */
  function apply() {
    const saved = layout[mode] ?? {};
    if (saved.right) {
      setWidth(saved.right);
    } else {
      main.style.removeProperty(CSS_VAR);
    }
    tabs.select(saved.tab ?? defaultTab(mode), false);
    place();
  }

  store.subscribe((app, prev) => {
    if (app.mode !== prev.mode) {
      mode = app.mode;
      apply();
    }
  });
  new ResizeObserver(place).observe(main);
  window.addEventListener('resize', place);
  apply();
  return { selectTab: (tab) => tabs.select(tab) };
}
