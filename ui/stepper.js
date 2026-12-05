/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The stepper: scrub the decoder through the token list, like a debugger.
 */

import { el } from './dom.js';
import { t } from './i18n.js';

/** @typedef {import('./model.js').AppState} AppState */
/** @typedef {ReturnType<typeof import('./store.js').createStore<AppState>>} Store */

/** playDelay value for playing at the speed of the line instead of a fixed time per unit. */
export const REALTIME = 0;
/** 1200 bit/s with a start and a stop bit around each byte. */
const BYTES_PER_SECOND = 1200 / 10;
/**
 * Fired on document while playing in real time, with the number of bytes that have arrived
 * (null when playing ends), so that the byte list can show a long unit filling up byte by
 * byte. An event rather than store state: it changes every frame, and the store's other
 * listeners only care about whole units.
 */
export const ARRIVED_EVENT = 'btx-arrived';

/** @param {number | null} bytes */
function announce(bytes) {
  document.dispatchEvent(new CustomEvent(ARRIVED_EVENT, { detail: bytes }));
}

/**
 * @param {HTMLElement} root
 * @param {Store} store
 */
export function createStepper(root, store) {
  const slider = /** @type {HTMLInputElement} */ (el('input', {
    type: 'range', min: 0, max: 0, value: 0, step: 1, class: 'step-slider', id: 'step-slider',
    'aria-label': t('viewer.stepper.executed'),
  }));
  const label = el('output', { class: 'step-label', for: 'step-slider', 'aria-live': 'off' });
  const speed = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': t('viewer.stepper.speed'), class: 'speed' },
    el('option', { value: String(REALTIME), text: t('viewer.stepper.realtime'), title: t('viewer.stepper.realtime.title'), selected: true }),
    el('option', { value: '250', text: t('viewer.stepper.slow') }),
    el('option', { value: '60', text: t('viewer.stepper.normal') }),
    el('option', { value: '12', text: t('viewer.stepper.fast') })));

  /** @param {string} text @param {string} title @param {() => void} fn */
  const button = (text, title, fn) => el('button', { class: 'btn', text, title, 'aria-label': title, onclick: fn, type: 'button' });
  const total = () => store.get().doc?.tokens.length ?? 0;
  /** @param {number} k */
  const go = (k) => store.set({ step: Math.max(0, Math.min(total(), k)) });

  const play = el('button', {
    class: 'btn play', type: 'button', text: t('viewer.stepper.play'), title: t('viewer.stepper.playPause'), 'aria-label': t('viewer.stepper.play'),
    onclick: () => togglePlay(),
  });

  /** @type {number | undefined} */
  let timer;
  /** @type {number | undefined} */
  let frame;
  function stop() {
    if (timer !== undefined) {
      clearInterval(timer);
      timer = undefined;
    }
    if (frame !== undefined) {
      cancelAnimationFrame(frame);
      frame = undefined;
      announce(null);
    }
  }

  /**
   * Play as the bytes arrived on the line: 1200 bit/s are 120 bytes per second, and a unit
   * takes effect once its last byte is in.
   */
  function playRealtime() {
    const doc = store.get().doc;
    if (!doc) {
      return;
    }
    const tokens = doc.tokens;
    const from = store.get().step;
    const startByte = from > 0 ? tokens[from - 1].offset + tokens[from - 1].length : 0;
    const t0 = performance.now();
    const tick = (/** @type {number} */ now) => {
      const cur = store.get();
      if (!cur.playing || cur.doc !== doc) {
        return;
      }
      const arrived = startByte + ((now - t0) / 1000) * BYTES_PER_SECOND;
      announce(Math.floor(arrived));
      let k = cur.step;
      while (k < tokens.length && tokens[k].offset + tokens[k].length <= arrived) {
        k++;
      }
      if (k !== cur.step) {
        store.set({ step: k });
      }
      if (k >= tokens.length) {
        frame = undefined;
        announce(null);
        store.set({ playing: false });
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }
  function togglePlay() {
    const app = store.get();
    if (app.playing) {
      store.set({ playing: false });
      return;
    }
    if (!app.doc) {
      return;
    }
    // Playing from the end starts over; otherwise the button would do nothing.
    store.set({ playing: true, step: app.step >= total() ? 0 : app.step });
  }

  slider.addEventListener('input', () => {
    store.set({ playing: false });
    go(Number(slider.value));
  });
  speed.addEventListener('change', () => store.set({ playDelay: Number(speed.value) }));

  root.append(
    button('|<', t('viewer.stepper.first'), () => go(0)),
    button('<', t('viewer.stepper.previous'), () => go(store.get().step - 1)),
    play,
    button('>', t('viewer.stepper.next'), () => go(store.get().step + 1)),
    button('>|', t('viewer.stepper.last'), () => go(total())),
    slider, label, speed);

  store.subscribe((app, prev) => {
    const n = app.doc?.tokens.length ?? 0;
    slider.max = String(n);
    slider.value = String(app.step);
    slider.disabled = !app.doc;
    const tok = app.step > 0 ? app.doc?.tokens[app.step - 1] : undefined;
    label.textContent = app.doc ? `${app.step} / ${n}` : '';
    label.title = tok ? t('viewer.stepper.progress', { tokens: t('viewer.tokens', { count: app.step }), bytes: t('viewer.bytes', { count: tok.offset + tok.length }) }) : '';
    play.textContent = t(app.playing ? 'viewer.stepper.pause' : 'viewer.stepper.play');
    play.setAttribute('aria-label', t(app.playing ? 'viewer.stepper.pause' : 'viewer.stepper.play'));
    if (app.playing !== prev.playing || app.playDelay !== prev.playDelay) {
      stop();
      if (app.playing && app.playDelay === REALTIME) {
        playRealtime();
      } else if (app.playing) {
        timer = window.setInterval(() => {
          const cur = store.get();
          if (cur.step >= total()) {
            store.set({ playing: false });
          } else {
            store.set({ step: cur.step + 1 });
          }
        }, app.playDelay);
      }
    }
  });

  return { togglePlay, go };
}
