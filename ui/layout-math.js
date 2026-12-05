/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The arithmetic of the window layout, kept free of the DOM so it can be tested: how far
 * the splitter may move, what its arrow keys do, how the saved layout is read back, which tab
 * of the inspector a mode starts with, and the limits of the page zoom.
 */

/** Narrowest a side column may get; below this its panels stop being usable. */
export const MIN_COLUMN = 220;
/** Space the page column keeps whatever the inspector does, so the page stays visible. */
export const MIN_MIDDLE = 360;
export const KEY_STEP = 16;
export const KEY_STEP_BIG = 64;

export const ZOOM_MIN = 0.4;
export const ZOOM_MAX = 2.5;

/**
 * @param {number} width wanted width of the column
 * @param {number} available width of the area the column shares with the others
 * @param {number} reserved width the other columns must keep, with the gaps
 * @returns {number} the width, within MIN_COLUMN and what is left for it
 */
export function clampColumn(width, available, reserved) {
  const max = Math.max(MIN_COLUMN, available - reserved);
  return Math.round(Math.min(max, Math.max(MIN_COLUMN, width)));
}

/**
 * @param {string} key
 * @param {boolean} shift
 * @returns {number | 'min' | 'max' | null} change of the column width in px (positive: wider), or
 *   a limit; null for keys that do not move a splitter
 */
export function splitterKey(key, shift) {
  const step = shift ? KEY_STEP_BIG : KEY_STEP;
  switch (key) {
    case 'ArrowRight': return step;
    case 'ArrowLeft': return -step;
    case 'Home': return 'min';
    case 'End': return 'max';
    default: return null;
  }
}

/** The tabs of the inspector on the right, in the order they are shown. */
export const INSPECTOR_TABS = /** @type {const} */ (['bytes', 'explain', 'cell', 'decoder']);

/** @typedef {typeof INSPECTOR_TABS[number]} InspectorTab */

/**
 * @param {unknown} id
 * @returns {id is InspectorTab}
 */
export function isInspectorTab(id) {
  return INSPECTOR_TABS.includes(/** @type {any} */ (id));
}

/**
 * The tab a mode shows until the user picks another: the bytes explain what View shows, while
 * editing is about the cell under the cursor.
 *
 * @param {'browse' | 'view' | 'edit'} mode
 * @returns {InspectorTab}
 */
export function defaultTab(mode) {
  return mode === 'edit' ? 'cell' : 'bytes';
}

/**
 * The tab a key on the tab strip moves to (arrow keys wrap around, Home and End go to the ends).
 *
 * @param {InspectorTab} current
 * @param {string} key
 * @returns {InspectorTab | null} null for keys that do not move the choice
 */
export function tabForKey(current, key) {
  const at = INSPECTOR_TABS.indexOf(current);
  const n = INSPECTOR_TABS.length;
  switch (key) {
    case 'ArrowRight': return INSPECTOR_TABS[(at + 1) % n];
    case 'ArrowLeft': return INSPECTOR_TABS[(at + n - 1) % n];
    case 'Home': return INSPECTOR_TABS[0];
    case 'End': return INSPECTOR_TABS[n - 1];
    default: return null;
  }
}

/**
 * @typedef {object} ModeLayout
 * @property {number} [right] width of the inspector column in px
 * @property {InspectorTab} [tab] the tab of the inspector
 * @property {Record<string, boolean>} [open] panels by key: unfolded or not
 */

/**
 * Read the saved layout; whatever is not what we wrote is dropped rather than trusted.
 *
 * @param {string | null} raw
 * @returns {Record<string, ModeLayout>}
 */
export function parseLayout(raw) {
  /** @type {Record<string, ModeLayout>} */
  const out = {};
  let data;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    return out;
  }
  if (!data || typeof data !== 'object') {
    return out;
  }
  for (const mode of ['browse', 'view', 'edit']) {
    const m = data[mode];
    if (!m || typeof m !== 'object') {
      continue;
    }
    /** @type {ModeLayout} */
    const layout = {};
    if (typeof m.right === 'number' && Number.isFinite(m.right) && m.right >= MIN_COLUMN && m.right <= 4000) {
      layout.right = Math.round(m.right);
    }
    if (isInspectorTab(m.tab)) {
      layout.tab = m.tab;
    }
    out[mode] = layout;
  }
  return out;
}

/**
 * @param {number} zoom
 * @returns {number}
 */
export function clampZoom(zoom) {
  return Math.round(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom)) * 100) / 100;
}

/**
 * One notch of the mouse wheel changes the zoom by a tenth, up or down.
 *
 * @param {number} zoom
 * @param {number} deltaY wheel delta; negative zooms in
 * @returns {number}
 */
export function zoomByWheel(zoom, deltaY) {
  if (deltaY === 0) {
    return zoom;
  }
  return clampZoom(zoom + (deltaY < 0 ? 0.1 : -0.1));
}
