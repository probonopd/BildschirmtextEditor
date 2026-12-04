/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The decoder state at the current step: cursor, modes, character sets, colors, DRCS.
 * These are the hidden variables that make the same byte mean different things at
 * different times, which is what makes CEPT confusing to read.
 */

import { el, clear } from './dom.js';
import { viewState } from './model.js';
import { rgbCss, rgbHex, CHARSET_NAMES } from './format.js';
import { TRANSPARENT } from '../core/terminal.js';

/** @typedef {import('./model.js').AppState} AppState */
/** @typedef {ReturnType<typeof import('./state.js').createStore<AppState>>} Store */

/**
 * @param {number[]} rgb
 * @param {string} [title]
 */
function swatch(rgb, title) {
  const box = el('span', { class: 'swatch', title });
  box.style.background = rgbCss(/** @type {any} */ (rgb));
  return box;
}

/**
 * @param {HTMLElement} root
 * @param {Store} store
 */
export function createStatePanel(root, store) {
  /**
   * @param {string} label
   * @param {...(Node | string)} value
   */
  const row = (label, ...value) => el('div', { class: 'kv' }, el('span', { class: 'k', text: label }), el('span', { class: 'v' }, ...value));

  function refresh() {
    const app = store.get();
    clear(root);
    const s = viewState(app);
    if (!s) {
      root.append(el('p', { class: 'hint', text: 'No page loaded.' }));
      return;
    }
    const colorLabel = (/** @type {number} */ i) => (i === TRANSPARENT ? `${i} (transparent)` : String(i));
    const p = s.parallel;

    const g = s.g.map((set, i) => `G${i} = ${CHARSET_NAMES[set] ?? set}${set === 'drcs' && s.gDrcs[i] ? ` ${s.gDrcs[i]}` : ''}`);

    // Color map: 32 entries; 0-7 are the default colors, 8 is transparent, 16-31 usually come from a palette.
    const map = el('div', { class: 'cmap', role: 'img', 'aria-label': 'Color map, 32 entries' });
    s.colorMap.forEach((rgb, i) => {
      const cellEl = el('span', { class: `cm${i === TRANSPARENT ? ' transparent' : ''}`, title: `${i}: ${i === TRANSPARENT ? 'transparent' : rgbHex(rgb)}`, text: String(i) });
      if (i !== TRANSPARENT) {
        cellEl.style.background = rgbCss(rgb);
        const lum = 0.3 * rgb[0] + 0.59 * rgb[1] + 0.11 * rgb[2];
        cellEl.style.color = lum > 140 ? '#000' : '#fff';
      }
      map.append(cellEl);
    });

    const cluts = el('div', { class: 'cluts' });
    s.cluts.forEach((table, t) => {
      const line = el('div', { class: `clut${t === s.clut ? ' active' : ''}` }, el('span', { class: 'k', text: `CLUT ${t}${t === s.clut ? ' (invoked)' : ''}` }));
      for (const index of table) {
        const rgb = s.colorMap[index];
        const box = swatch(rgb, `entry ${index}`);
        if (index === TRANSPARENT) {
          box.classList.add('transparent');
          box.style.background = '';
        }
        line.append(box);
      }
      cluts.append(line);
    });

    const drcsKeys = Object.keys(s.drcs);
    const drcs = el('div', { class: 'drcs' });
    if (drcsKeys.length === 0) {
      drcs.append(el('p', { class: 'hint', text: 'No downloaded characters yet.' }));
    }
    for (const key of drcsKeys) {
      drcs.append(drcsThumb(s, key));
    }

    root.append(
      row('Cursor', `row ${s.cursor.row + 1}, col ${s.cursor.col + 1}`, s.cursor.visible ? '' : ' (hidden)'),
      row('Attributes', s.mode, s.mode === 'serial' ? ' (attributes take a cell and last to the row end)' : ' (attributes are stored in every cell)'),
      row('Serial mosaic (L set)', s.lset ? 'on' : 'off', s.hold ? ', hold mosaic' : ''),
      row('Invoked', `GL = G${s.gl}, GR = G${s.gr}`, s.singleShift ? `, single shift G${s.singleShift}` : ''),
      el('div', { class: 'kv' }, el('span', { class: 'k', text: 'Sets' }), el('span', { class: 'v' }, ...g.map((t) => el('div', { text: t })))),
      row('Color table', `CLUT ${s.clut}`),
      row('Screen background', swatchWithText(s, s.screenBg)),
      el('h4', { text: 'Parallel attribute record' }),
      el('div', { class: 'kv' }, el('span', { class: 'v' },
        `fg ${colorLabel(p.fg)}, bg ${colorLabel(p.bg)}, size ${p.size}, flash ${p.flash}`,
        p.conceal ? ', conceal' : '', p.lined ? ', lined' : '', p.invert ? ', invert' : '', p.box ? ', box' : '')),
      el('h4', { text: 'Color map (32 entries)' }),
      map,
      el('h4', { text: 'Color tables' }),
      cluts,
      el('h4', { text: 'DRCS sets' }),
      drcs);
  }

  /**
   * @param {import('../core/types').TerminalState} s
   * @param {number} index
   */
  function swatchWithText(s, index) {
    const rgb = s.colorMap[index];
    const box = swatch(rgb);
    if (index === TRANSPARENT) {
      box.classList.add('transparent');
      box.style.background = '';
    }
    return el('span', { class: 'swatch-wrap' }, box, el('span', { text: index === TRANSPARENT ? `${index} transparent` : `${index} ${rgbHex(rgb)}` }));
  }

  /**
   * @param {import('../core/types').TerminalState} s
   * @param {string} key
   */
  function drcsThumb(s, key) {
    const set = s.drcs[key];
    const codes = Object.keys(set.glyphs).map(Number).sort((a, b) => a - b);
    const scale = set.width <= 6 ? 4 : 2;
    const gap = 2;
    const perRow = Math.max(1, Math.floor(340 / (set.width * scale + gap)));
    const canvas = /** @type {HTMLCanvasElement} */ (el('canvas', { class: 'drcs-canvas' }));
    canvas.width = perRow * (set.width * scale + gap);
    canvas.height = Math.ceil(codes.length / perRow) * (set.height * scale + gap);
    const g = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
    codes.forEach((code, n) => {
      const glyph = set.glyphs[code];
      const ox = (n % perRow) * (set.width * scale + gap);
      const oy = Math.floor(n / perRow) * (set.height * scale + gap);
      const palette = glyph.bits === 2 ? s.dclut4 : glyph.bits === 4 ? s.dclut16 : null;
      for (let y = 0; y < glyph.height; y++) {
        for (let x = 0; x < glyph.width; x++) {
          const v = glyph.pixels[y]?.[x] ?? 0;
          if (glyph.bits === 1) {
            g.fillStyle = v ? '#e8e8e8' : '#222';
          } else {
            const index = palette ? palette[v] : v;
            g.fillStyle = index === TRANSPARENT ? '#222' : rgbCss(s.colorMap[index] ?? [0, 0, 0]);
          }
          g.fillRect(ox + x * scale, oy + y * scale, scale, scale);
        }
      }
    });
    return el('div', { class: 'drcs-set' },
      el('div', { class: 'k', text: `Set ${key}: ${codes.length} characters, ${set.width} x ${set.height}, ${set.bits} bit` }),
      canvas);
  }

  store.subscribe((app, prev) => {
    if (app.doc !== prev.doc || app.step !== prev.step) {
      refresh();
    }
  });
  refresh();
}
