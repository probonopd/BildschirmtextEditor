/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Which display look applies: the user's choice, the default of the mode, and what
 * is remembered in the browser.
 */

import { DEFAULT_BROWSE_PRESET, findPreset } from './crt-math.js';

const KEY = 'btx.display';

/**
 * Editing needs the exact pixels, so the editing modes always show the plain picture. In
 * Browse the page should look like a terminal of the time unless the user chose otherwise.
 *
 * @param {string} mode
 * @param {string | null} choice the user's preset, null if none was chosen
 * @returns {string} preset id
 */
export function effectivePreset(mode, choice) {
  if (mode === 'edit' || mode === 'bytes') {
    return 'sharp';
  }
  if (choice && findPreset(choice)) {
    return choice;
  }
  return mode === 'browse' ? DEFAULT_BROWSE_PRESET : 'sharp';
}

/** @returns {{preset: string | null, strength: number}} */
export function loadDisplayChoice() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    const strength = Number(raw?.strength);
    return {
      preset: typeof raw?.preset === 'string' && findPreset(raw.preset) ? raw.preset : null,
      strength: Number.isFinite(strength) ? Math.max(0, Math.min(100, Math.round(strength))) : 100,
    };
  } catch {
    return { preset: null, strength: 100 };
  }
}

/**
 * @param {string | null} preset
 * @param {number} strength 0..100
 */
export function saveDisplayChoice(preset, strength) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ preset, strength }));
  } catch {
    // Without storage the choice simply does not survive a reload.
  }
}
