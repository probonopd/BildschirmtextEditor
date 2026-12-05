/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The status bar at the bottom of the window: what the user is working on, where the
 * pointer or cursor is, how large the stream is and how long a line of the time needed for
 * it, plus the short error messages that used to sit in the top bar.
 */

import { el } from './dom.js';
import { t } from './i18n.js';
import { formatNumber, positionText } from './format.js';

/** An error stays this long unless something else happens first. */
const ERROR_MS = 8000;

/**
 * @typedef {object} StatusInput
 * @property {'browse' | 'view' | 'edit'} mode
 * @property {string} name page name, or empty
 * @property {string | null} pageId page of the open project, or null
 * @property {[number, number] | null} cursor the text cursor of Edit mode
 * @property {[number, number] | null} hover the cell under the pointer
 * @property {number | null} bytes size of the stream, null without a page
 * @property {number} bitRate line speed in bit/s; 0 for "at once" (Browse)
 * @property {number} zoom page view zoom, 1 is the fitted size
 * @property {{received: number, total: number, bytesPerSecond: number} | null} [transfer] the page on its way in Browse mode
 */

/**
 * The fields of the bar, in order; fields with nothing to say are left out.
 *
 * @param {StatusInput} s
 * @returns {{id: string, text: string}[]}
 */
export function statusFields(s) {
  /** @type {{id: string, text: string}[]} */
  const fields = [{ id: 'mode', text: t(`app.mode.${s.mode}`) }];
  // Browse keeps the name of the file that was loaded before; the page of the project is what is shown.
  const page = s.mode === 'browse' && s.pageId ? s.pageId : s.pageId && s.pageId !== s.name ? `${s.name} (${s.pageId})` : s.name || s.pageId || '';
  if (page) {
    fields.push({ id: 'page', text: page });
  }
  const at = s.mode === 'edit' ? s.cursor ?? s.hover : s.mode === 'view' ? s.hover : null;
  if (at) {
    fields.push({ id: 'position', text: positionText(at[0], at[1]) });
  }
  if (s.bytes !== null && s.mode !== 'browse') {
    const seconds = formatNumber((s.bytes * 10) / s.bitRate, 1);
    fields.push({ id: 'size', text: t('app.statusbar.size', { bytes: t('viewer.bytes', { count: s.bytes }), seconds, rate: s.bitRate }) });
  }
  if (s.mode === 'browse' && s.transfer) {
    const { received, total, bytesPerSecond } = s.transfer;
    fields.push({ id: 'transfer', text: t('app.statusbar.transfer', {
      percent: Math.floor((received / total) * 100), received, total, seconds: Math.ceil((total - received) / bytesPerSecond),
    }) });
  }
  if (s.mode === 'browse') {
    fields.push({ id: 'speed', text: s.bitRate === 0 ? t('app.statusbar.speedInstant') : t('app.statusbar.speed', { rate: s.bitRate }) });
  }
  if (Math.abs(s.zoom - 1) > 0.001) {
    fields.push({ id: 'zoom', text: t('app.statusbar.zoom', { percent: Math.round(s.zoom * 100) }) });
  }
  return fields;
}

/**
 * @param {HTMLElement} bar the footer; it holds the #status element for messages
 * @param {() => StatusInput} read the current input; called after every change
 * @returns {{refresh: () => void, message: (text: string, isError: boolean) => void}}
 */
export function createStatusBar(bar, read) {
  const fields = el('div', { class: 'statusbar-fields' });
  const message = /** @type {HTMLElement} */ (bar.querySelector('#status'));
  bar.prepend(fields);
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;

  let shown = '';
  function refresh() {
    const next = statusFields(read());
    // The pointer moves far more often than the text changes.
    const signature = next.map((f) => `${f.id}=${f.text}`).join('\n');
    if (signature === shown) {
      return;
    }
    shown = signature;
    fields.replaceChildren(...next.map((f) => el('span', { class: `statusbar-field sb-${f.id}`, text: f.text })));
  }

  return {
    refresh,
    /**
     * @param {string} text
     * @param {boolean} isError
     */
    message(text, isError) {
      clearTimeout(timer);
      message.textContent = isError ? text : '';
      message.classList.toggle('error', isError);
      if (isError) {
        timer = setTimeout(() => {
          message.textContent = '';
          message.classList.remove('error');
        }, ERROR_MS);
      }
    },
  };
}
