/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Whether the external pages (the bildschirmtext corpus on GitHub) can be reached.
 * Only then does the editor offer them: the sample menu, the welcome entry for samples and
 * the corpus part of the directories. Our own offerings ship with the editor and stay.
 *
 * Why probing: navigator.onLine only says that some network is connected, not that the host
 * answers (captive portals, firewalls, a train tunnel).
 */

/**
 * @param {typeof fetch} fetchFn
 * @param {string} url a small file of the corpus
 * @param {number} timeoutMs
 * @returns {Promise<boolean>} whether the file came back, within the time
 */
export async function probeReachable(fetchFn, url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchFn(url, { signal: controller.signal, cache: 'no-store' });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The reachability state: probed once, kept, probed again on request.
 *
 * @param {() => Promise<boolean>} probe
 */
export function createCorpusStatus(probe) {
  let online = false;
  /** @type {Promise<boolean>} */
  let ready = Promise.resolve(false);
  /** @type {Set<(online: boolean) => void>} */
  const listeners = new Set();

  /** @param {boolean} value */
  function set(value) {
    if (value !== online) {
      online = value;
      listeners.forEach((l) => l(online));
    }
  }

  return {
    /** Unknown counts as unreachable: nothing external is offered before the first probe succeeded. */
    get online() {
      return online;
    },
    /** Resolves when the first probe has finished. */
    get ready() {
      return ready;
    },
    /** @returns {Promise<boolean>} */
    refresh() {
      ready = probe().then((value) => {
        set(value);
        return value;
      });
      return ready;
    },
    /** For the browser's own "offline" event. */
    markOffline() {
      set(false);
    },
    /** @param {(online: boolean) => void} listener */
    subscribe(listener) {
      listeners.add(listener);
    },
  };
}

/** The one status of the page; main.js starts it with the corpus address. */
/** @type {() => Promise<boolean>} */
let probeFn = () => Promise.resolve(false);
export const corpusStatus = createCorpusStatus(() => probeFn());

/**
 * @param {() => Promise<boolean>} probe replaces the probe of the page status (tests use it)
 */
export function useProbe(probe) {
  probeFn = probe;
}

/**
 * Probe now and again whenever the browser reports that the network is back.
 *
 * @param {string} url
 * @param {number} [timeoutMs]
 * @returns {Promise<boolean>}
 */
export function startCorpusStatus(url, timeoutMs = 2500) {
  useProbe(() => probeReachable(fetch, url, timeoutMs));
  window.addEventListener('online', () => corpusStatus.refresh());
  window.addEventListener('offline', () => corpusStatus.markOffline());
  return corpusStatus.refresh();
}
