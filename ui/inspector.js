/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The cell inspector: glyph, attributes and markers of the hovered or selected cell.
 */

import { el, clear } from './dom.js';
import { t } from './i18n.js';
import { viewState } from './model.js';
import { describeGlyph, rgbCss, rgbHex, colorName, sizeName, flashName, onOff, positionText } from './format.js';
import { colorOf, render } from '../core/render.js';
import { TRANSPARENT } from '../core/terminal.js';

/** @typedef {import('./model.js').AppState} AppState */
/** @typedef {ReturnType<typeof import('./state.js').createStore<AppState>>} Store */

/** The attributes of a cell in the order the inspector lists them; labels are viewer.attr.<id>. */
export const ATTRIBUTE_IDS = ['fg', 'bg', 'size', 'flash', 'conceal', 'lined', 'invert', 'box', 'marked', 'protected'];

/**
 * @param {string} key attribute id
 * @param {unknown} value
 * @returns {string}
 */
function attributeValue(key, value) {
  if (typeof value === 'boolean') {
    return onOff(value);
  }
  if (key === 'size') {
    return sizeName(String(value));
  }
  if (key === 'flash') {
    return flashName(String(value));
  }
  return String(value);
}

/**
 * @param {HTMLElement} root
 * @param {Store} store
 */
export function createInspector(root, store) {
  /**
   * @param {import('../core/types').TerminalState} s
   * @param {number} index
   * @param {boolean} [label]
   */
  function swatch(s, index, label = true) {
    const rgb = colorOf(s, index);
    const box = el('span', { class: `swatch${rgb ? '' : ' transparent'}`, title: rgb ? [colorName(index), rgbHex(rgb)].filter(Boolean).join(' ') : t('viewer.color.transparent') });
    if (rgb) {
      box.style.background = rgbCss(rgb);
    }
    return el('span', { class: 'swatch-wrap' }, box,
      label ? el('span', { text: index === TRANSPARENT ? `${index} ${t('viewer.color.transparent')}` : `${index} ${rgb ? [colorName(index), rgbHex(rgb)].filter(Boolean).join(' ') : ''}` }) : null);
  }

  /** @param {number | undefined} token */
  function tokenLink(token) {
    if (token === undefined || token < 0) {
      return el('span', { class: 'muted', text: t('viewer.inspector.default') });
    }
    return el('button', {
      class: 'link',
      text: t('viewer.inspector.token', { token }),
      title: t('viewer.inspector.showToken'),
      onclick: () => store.set({ selToken: token, selCell: null }),
    });
  }

  function refresh() {
    const app = store.get();
    clear(root);
    const s = viewState(app);
    const cell = app.hoverCell ?? app.selCell;
    if (!s || !cell || !s.cells[cell[0]]?.[cell[1]]) {
      root.append(el('p', { class: 'hint', text: t('viewer.inspector.empty') }));
      return;
    }
    const [r, c] = cell;
    const data = s.cells[r][c];
    const zoom = /** @type {HTMLCanvasElement} */ (el('canvas', { width: 72, height: 60, class: 'zoom', 'aria-label': t('viewer.inspector.zoomAria') }));
    // Rendered here instead of copied from the page canvas, which may lag one frame behind.
    const rgba = render(s, { reveal: app.reveal });
    {
      const g = /** @type {CanvasRenderingContext2D} */ (zoom.getContext('2d'));
      const cellH = 240 / s.rows;
      const tmp = document.createElement('canvas');
      tmp.width = 12;
      tmp.height = cellH;
      const tg = /** @type {CanvasRenderingContext2D} */ (tmp.getContext('2d'));
      const img = tg.createImageData(12, cellH);
      for (let y = 0; y < cellH; y++) {
        for (let x = 0; x < 12; x++) {
          const from = ((r * cellH + y) * 480 + c * 12 + x) * 4;
          img.data.set(rgba.subarray(from, from + 4), (y * 12 + x) * 4);
        }
      }
      tg.putImageData(img, 0, 0);
      g.imageSmoothingEnabled = false;
      g.drawImage(tmp, 0, 0, 72, 60);
    }

    const rows = ATTRIBUTE_IDS.map((key) => {
      const a = /** @type {Record<string, any>} */ (/** @type {unknown} */ (data.attr));
      const value = a[key];
      const shown = key === 'fg' || key === 'bg' ? swatch(s, value) : el('span', { text: attributeValue(key, value) });
      const marker = data.markers.includes(/** @type {any} */ (key));
      return el('tr', null,
        el('th', { text: t(`viewer.attr.${key}`) }),
        el('td', null, shown),
        el('td', null, marker ? el('span', { class: 'chip', text: t('viewer.inspector.changesHere') }) : null, tokenLink(/** @type {any} */ (data.attrTokens)[key])));
    });

    root.append(
      el('div', { class: 'cell-head' }, zoom,
        el('div', null,
          el('div', { class: 'cell-pos', text: positionText(r, c) }),
          el('div', { text: describeGlyph(data.glyph) }),
          el('div', null, `${t('viewer.inspector.writtenBy')} `, tokenLink(data.glyphToken >= 0 ? data.glyphToken : undefined)))),
      el('table', { class: 'attrs' }, ...rows));
  }

  store.subscribe((app, prev) => {
    if (app.doc !== prev.doc || app.step !== prev.step || app.hoverCell !== prev.hoverCell || app.selCell !== prev.selCell
      || app.reveal !== prev.reveal) {
      refresh();
    }
  });
  refresh();
}
