/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Draggable dividers between the columns, and the memory of the layout: column widths
 * and which panels are unfolded are kept per mode, because each mode shows different columns
 * and wants different room.
 */

import { el } from './dom.js';
import { t } from './i18n.js';
import { clampColumn, splitterKey, parseLayout, MIN_COLUMN, MIN_MIDDLE } from './layout-math.js';

const STORAGE_KEY = 'btx-editor:layout';
const GAP = 12;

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
 */
export function createLayoutMemory(main, store) {
  let layout = parseLayout(readStorage());
  /** @type {'browse' | 'view' | 'edit'} */
  let mode = store.get().mode;
  let restoring = false;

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

  const left = /** @type {HTMLElement} */ (main.querySelector('.col-left'));
  const edit = /** @type {HTMLElement} */ (main.querySelector('.col-edit'));
  const right = /** @type {HTMLElement} */ (main.querySelector('.col-right'));

  /**
   * One divider. `side` is the column whose width it sets; a divider left of the byte column
   * grows that column when dragged to the left.
   *
   * @param {'edit' | 'right'} side
   */
  function makeSplitter(side) {
    const column = side === 'edit' ? edit : right;
    const bar = el('div', {
      class: 'splitter', role: 'separator', tabIndex: 0, 'aria-orientation': 'vertical',
      'aria-label': t('app.splitter.label'), title: t('app.splitter.title'),
    });
    main.append(bar);
    const cssVar = side === 'edit' ? '--w-edit' : '--w-right';
    // How much of the row the other columns must keep: the middle one, and the edit column
    // when the right one is moved (and vice versa).
    const reserved = () => MIN_MIDDLE + 2 * GAP + (side === 'edit' ? (right.offsetParent ? MIN_COLUMN : 0) : (edit.offsetParent ? edit.offsetWidth : 0));

    /** @param {number} width */
    function setWidth(width) {
      const inner = main.clientWidth - 2 * parseFloat(getComputedStyle(main).paddingLeft);
      const value = clampColumn(width, inner, reserved());
      main.style.setProperty(cssVar, `${value}px`);
      bar.setAttribute('aria-valuenow', String(value));
      place();
      return value;
    }

    function place() {
      const box = column.getBoundingClientRect();
      const host = main.getBoundingClientRect();
      bar.hidden = box.width === 0;
      const edge = side === 'edit' ? box.right : box.left;
      bar.style.left = `${edge - host.left + main.scrollLeft - (side === 'edit' ? -GAP / 2 : GAP / 2) - 4}px`;
    }

    /** @param {PointerEvent} e */
    function onMove(e) {
      const host = main.getBoundingClientRect();
      const pad = parseFloat(getComputedStyle(main).paddingLeft);
      const width = side === 'edit' ? e.clientX - host.left - pad - GAP / 2 : host.right - pad - e.clientX - GAP / 2;
      remember({ [side]: setWidth(width) });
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
      main.style.removeProperty(cssVar);
      remember({}, [side]);
      place();
    });
    bar.addEventListener('keydown', (e) => {
      const move = splitterKey(e.key, e.shiftKey);
      if (move === null) {
        return;
      }
      e.preventDefault();
      const now = column.getBoundingClientRect().width;
      // The edit column grows to the right, the byte column to the left.
      const sign = side === 'edit' ? 1 : -1;
      const wanted = move === 'min' ? MIN_COLUMN : move === 'max' ? 4000 : now + sign * move;
      remember({ [side]: setWidth(wanted) });
    });
    return { place, setWidth, cssVar };
  }

  const splitters = { edit: makeSplitter('edit'), right: makeSplitter('right') };

  function placeAll() {
    splitters.edit.place();
    splitters.right.place();
  }

  /** Apply what was saved for the current mode: widths and unfolded panels. */
  function apply() {
    restoring = true;
    const saved = layout[mode] ?? {};
    for (const side of /** @type {const} */ (['edit', 'right'])) {
      if (saved[side]) {
        splitters[side].setWidth(saved[side]);
      } else {
        main.style.removeProperty(splitters[side].cssVar);
      }
    }
    for (const d of Array.from(main.querySelectorAll('details'))) {
      const key = panelKey(d);
      if (key && saved.open && key in saved.open) {
        /** @type {HTMLDetailsElement} */ (d).open = saved.open[key];
      }
    }
    restoring = false;
    placeAll();
  }

  /** @param {Element} d */
  function panelKey(d) {
    return d.querySelector('summary [data-i18n]')?.getAttribute('data-i18n') ?? null;
  }

  // The toggle event does not bubble; the capture phase on the grid still sees it.
  main.addEventListener('toggle', (e) => {
    const d = /** @type {HTMLDetailsElement} */ (e.target);
    const key = restoring || !(d instanceof HTMLDetailsElement) ? null : panelKey(d);
    if (key) {
      remember({ open: { ...layout[mode]?.open, [key]: d.open } });
    }
  }, true);

  store.subscribe((app, prev) => {
    if (app.mode !== prev.mode) {
      mode = app.mode;
      apply();
    }
  });
  new ResizeObserver(placeAll).observe(main);
  window.addEventListener('resize', placeAll);
  apply();
}
