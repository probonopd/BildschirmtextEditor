/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The cell inspector: glyph, attributes and markers of the hovered or selected cell.
 */

import { el, clear } from './dom.js';
import { viewState } from './model.js';
import { describeGlyph, rgbCss, rgbHex } from './format.js';
import { colorOf, render } from '../core/render.js';
import { TRANSPARENT } from '../core/terminal.js';

/** @typedef {import('./model.js').AppState} AppState */
/** @typedef {ReturnType<typeof import('./state.js').createStore<AppState>>} Store */

const ATTRIBUTE_LABELS = /** @type {Record<string, string>} */ ({
  fg: 'Foreground',
  bg: 'Background',
  size: 'Size',
  flash: 'Flash',
  conceal: 'Conceal',
  lined: 'Lined / separated',
  invert: 'Invert',
  box: 'Window (box)',
  marked: 'Marked',
  protected: 'Protected',
});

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
    const box = el('span', { class: `swatch${rgb ? '' : ' transparent'}`, title: rgb ? rgbHex(rgb) : 'transparent' });
    if (rgb) {
      box.style.background = rgbCss(rgb);
    }
    return el('span', { class: 'swatch-wrap' }, box,
      label ? el('span', { text: index === TRANSPARENT ? `${index} transparent` : `${index} ${rgb ? rgbHex(rgb) : ''}` }) : null);
  }

  /** @param {number | undefined} token */
  function tokenLink(token) {
    if (token === undefined || token < 0) {
      return el('span', { class: 'muted', text: 'default' });
    }
    return el('button', {
      class: 'link',
      text: `token ${token}`,
      title: 'Show this token',
      onclick: () => store.set({ selToken: token, selCell: null }),
    });
  }

  function refresh() {
    const app = store.get();
    clear(root);
    const s = viewState(app);
    const cell = app.hoverCell ?? app.selCell;
    if (!s || !cell || !s.cells[cell[0]]?.[cell[1]]) {
      root.append(el('p', { class: 'hint', text: 'Hover or click a cell on the page to see its character, colors and attributes, and the bytes that made them.' }));
      return;
    }
    const [r, c] = cell;
    const data = s.cells[r][c];
    const zoom = /** @type {HTMLCanvasElement} */ (el('canvas', { width: 72, height: 60, class: 'zoom', 'aria-label': 'Enlarged cell' }));
    // Rendered here instead of copied from the page canvas, which may lag one frame behind.
    const rgba = render(s, { reveal: app.reveal });
    {
      const g = /** @type {CanvasRenderingContext2D} */ (zoom.getContext('2d'));
      const cellH = 240 / s.rows;
      const tmp = document.createElement('canvas');
      tmp.width = 12;
      tmp.height = cellH;
      const t = /** @type {CanvasRenderingContext2D} */ (tmp.getContext('2d'));
      const img = t.createImageData(12, cellH);
      for (let y = 0; y < cellH; y++) {
        for (let x = 0; x < 12; x++) {
          const from = ((r * cellH + y) * 480 + c * 12 + x) * 4;
          img.data.set(rgba.subarray(from, from + 4), (y * 12 + x) * 4);
        }
      }
      t.putImageData(img, 0, 0);
      g.imageSmoothingEnabled = false;
      g.drawImage(tmp, 0, 0, 72, 60);
    }

    const rows = Object.entries(ATTRIBUTE_LABELS).map(([key, label]) => {
      const a = /** @type {Record<string, any>} */ (/** @type {unknown} */ (data.attr));
      const value = a[key];
      const shown = key === 'fg' || key === 'bg' ? swatch(s, value) : el('span', { text: typeof value === 'boolean' ? (value ? 'on' : 'off') : String(value) });
      const marker = data.markers.includes(/** @type {any} */ (key));
      return el('tr', null,
        el('th', { text: label }),
        el('td', null, shown),
        el('td', null, marker ? el('span', { class: 'chip', text: 'changes here' }) : null, tokenLink(/** @type {any} */ (data.attrTokens)[key])));
    });

    root.append(
      el('div', { class: 'cell-head' }, zoom,
        el('div', null,
          el('div', { class: 'cell-pos', text: `Row ${r + 1}, column ${c + 1}` }),
          el('div', { text: describeGlyph(data.glyph) }),
          el('div', null, 'Written by ', tokenLink(data.glyphToken >= 0 ? data.glyphToken : undefined)))),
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
