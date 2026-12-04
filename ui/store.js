/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file A tiny observable store. Every panel subscribes and decides itself what to redraw,
 * which keeps the panels independent of each other (editing tools can be added as further
 * subscribers without touching the viewer).
 */

/**
 * @template {object} T
 * @param {T} initial
 * @returns {{get: () => T, set: (patch: Partial<T>) => void, subscribe: (fn: (state: T, prev: T) => void) => () => void}}
 */
export function createStore(initial) {
  let state = initial;
  /** @type {Set<(state: T, prev: T) => void>} */
  const subscribers = new Set();
  return {
    get: () => state,
    /** @param {Partial<T>} patch */
    set(patch) {
      const prev = state;
      let changed = false;
      for (const key of Object.keys(patch)) {
        if (/** @type {any} */ (patch)[key] !== /** @type {any} */ (prev)[key]) {
          changed = true;
          break;
        }
      }
      if (!changed) {
        return;
      }
      state = { ...prev, ...patch };
      for (const fn of subscribers) {
        fn(state, prev);
      }
    },
    /** @param {(state: T, prev: T) => void} fn */
    subscribe(fn) {
      subscribers.add(fn);
      return () => subscribers.delete(fn);
    },
  };
}
