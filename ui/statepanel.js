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
import { t } from './i18n.js';
import { rgbCss, rgbHex, CHARSET_NAMES, colorName, flashName, sizeName, modeName, onOff } from './format.js';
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
      root.append(el('p', { class: 'hint', text: t('viewer.state.empty') }));
      return;
    }
    const colorLabel = (/** @type {number} */ i) => (i === TRANSPARENT ? `${i} (${t('viewer.color.transparent')})` : String(i));
    const p = s.parallel;

    const g = s.g.map((set, i) => `G${i} = ${CHARSET_NAMES[set] ?? set}${set === 'drcs' && s.gDrcs[i] ? ` ${s.gDrcs[i]}` : ''}`);

    // Color map: 32 entries; 0-7 are the default colors, 8 is transparent, 16-31 usually come from a palette.
    const map = el('div', { class: 'cmap', role: 'img', 'aria-label': t('viewer.state.colorMapAria') });
    s.colorMap.forEach((rgb, i) => {
      const cellEl = el('span', { class: `cm${i === TRANSPARENT ? ' transparent' : ''}`, title: `${i}: ${i === TRANSPARENT ? t('viewer.color.transparent') : rgbHex(rgb)}`, text: String(i) });
      if (i !== TRANSPARENT) {
        cellEl.style.background = rgbCss(rgb);
        const lum = 0.3 * rgb[0] + 0.59 * rgb[1] + 0.11 * rgb[2];
        cellEl.style.color = lum > 140 ? '#000' : '#fff';
      }
      map.append(cellEl);
    });

    const cluts = el('div', { class: 'cluts' });
    s.cluts.forEach((table, n) => {
      const line = el('div', { class: `clut${n === s.clut ? ' active' : ''}` }, el('span', { class: 'k', text: `CLUT ${n}${n === s.clut ? ` (${t('viewer.state.invoked')})` : ''}` })); // i18n-ok table name
      for (const index of table) {
        const rgb = s.colorMap[index];
        const box = swatch(rgb, t('viewer.state.entry', { index }));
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
      drcs.append(el('p', { class: 'hint', text: t('viewer.state.noDrcs') }));
    }
    for (const key of drcsKeys) {
      drcs.append(drcsThumb(s, key));
    }

    root.append(
      row(t('viewer.state.cursor'), t('viewer.position.cell', { row: s.cursor.row + 1, col: s.cursor.col + 1 }), s.cursor.visible ? '' : ` (${t('viewer.state.hidden')})`),
      row(t('viewer.state.attributes'), modeName(s.mode), ` (${t(s.mode === 'serial' ? 'viewer.state.serialNote' : 'viewer.state.parallelNote')})`),
      row(t('viewer.state.lset'), onOff(s.lset), s.hold ? `, ${t('viewer.state.hold')}` : ''),
      row(t('viewer.state.invokedSets'), `GL = G${s.gl}, GR = G${s.gr}`, s.singleShift ? `, ${t('viewer.state.singleShift', { register: s.singleShift })}` : ''),
      el('div', { class: 'kv' }, el('span', { class: 'k', text: t('viewer.state.sets') }), el('span', { class: 'v' }, ...g.map((line) => el('div', { text: line })))),
      row(t('viewer.state.colorTable'), `CLUT ${s.clut}`),
      row(t('viewer.state.screenBg'), swatchWithText(s, s.screenBg)),
      el('h4', { text: t('viewer.state.parallelRecord') }),
      el('div', { class: 'kv' }, el('span', { class: 'v' },
        t('viewer.state.recordMain', { fg: colorLabel(p.fg), bg: colorLabel(p.bg), size: sizeName(p.size), flash: flashName(p.flash) }),
        p.conceal ? `, ${t('viewer.attr.conceal')}` : '', p.lined ? `, ${t('viewer.attr.lined')}` : '', p.invert ? `, ${t('viewer.attr.invert')}` : '', p.box ? `, ${t('viewer.attr.box')}` : '')),
      el('h4', { text: t('viewer.state.colorMap') }),
      map,
      el('h4', { text: t('viewer.state.colorTables') }),
      cluts,
      el('h4', { text: t('viewer.state.drcsSets') }),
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
    return el('span', { class: 'swatch-wrap' }, box, el('span', { text: index === TRANSPARENT ? `${index} ${t('viewer.color.transparent')}` : `${index} ${[colorName(index), rgbHex(rgb)].filter(Boolean).join(' ')}` }));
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
      el('div', { class: 'k', text: t('viewer.state.drcsSet', { key, characters: t('viewer.characters', { count: codes.length }), width: set.width, height: set.height, bits: set.bits }) }),
      canvas);
  }

  store.subscribe((app, prev) => {
    if (app.doc !== prev.doc || app.step !== prev.step) {
      refresh();
    }
  });
  refresh();
}
