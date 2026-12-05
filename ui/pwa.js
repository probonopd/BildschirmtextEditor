/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Makes the editor installable and usable offline by registering the service worker
 * (sw.js at the root). Not in the single-file build, which has nothing to cache and runs from
 * a file, and not on plain http hosts other than localhost, where browsers refuse workers.
 */

export function registerServiceWorker() {
  const standalone = /** @type {any} */ (window).__btxStandalone === true;
  if (standalone || !('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol)) {
    return;
  }
  // After the page has loaded, so installing the worker does not compete with starting up.
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((error) => {
      console.error('Service worker registration failed:', error); // i18n-ok log message
    });
  });
}
