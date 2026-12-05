/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The character picker: every glyph of the sets a page can use, drawn with the
 * renderer's own bitmaps, to pick the glyph the stamp and rectangle tools use.
 */

import { el } from '../dom.js';
import { glyphBitmap } from '../../core/render.js';
import { lookup } from '../../core/catalog.js';
import { hex2 } from '../format.js';
import { t, pick } from '../i18n.js';
import { diacriticName, charsetName, isDiacriticCode, charForGlyph } from './charmap.js';

/** @typedef {import('./session.js').Session} Session */
/** @typedef {import('../../core/types').Glyph} Glyph */

const SCALE = 3;
const DOTS_W = 12;
const DOTS_H = 10;
const GAP = 2;
const TILE_W = DOTS_W * SCALE + GAP;
const TILE_H = DOTS_H * SCALE + GAP;
const COLUMNS = 8;
const TILE_BG = [27, 31, 42];
const TILE_FG = [242, 242, 242];

const TAB_IDS = ['primary', 'supplementary', 'mosaic2', 'mosaic3', 'drcs'];

/**
 * @param {HTMLElement} root
 * @param {Session} session
 * @param {() => {catalog: import('../../core/catalog-types').Catalog}} context
 */
export function createCharPicker(root, session, context) {
  const ed = session.ed;
  let tab = 'primary';

  /** @type {{glyph: Glyph, label: string}[]} */
  let items = [];
  const canvas = /** @type {HTMLCanvasElement} */ (el('canvas', { class: 'picker-canvas', tabIndex: 0, role: 'listbox', 'aria-label': t('editor.picker.aria') }));
  const g2d = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
  const current = el('div', { class: 'picker-current' });
  const tabsEl = el('div', { class: 'seg-row' });
  /** @type {Record<string, HTMLButtonElement>} */
  const tabButtons = {};
  for (const id of TAB_IDS) {
    const b = /** @type {HTMLButtonElement} */ (el('button', { class: 'btn small seg', type: 'button', text: t(`editor.picker.tab.${id}`), title: t(`editor.picker.tab.${id}.tip`), 'aria-pressed': 'false' }));
    b.addEventListener('click', () => {
      tab = id;
      refresh();
    });
    tabButtons[id] = b;
    tabsEl.append(b);
  }
  root.append(tabsEl, el('div', { class: 'picker-scroll' }, canvas), current);

  /** @returns {{glyph: Glyph, label: string}[]} */
  function buildItems() {
    if (tab === 'drcs') {
      /** @type {{glyph: Glyph, label: string}[]} */
      const out = [];
      for (const [key, set] of Object.entries(session.doc.drcs)) {
        for (const code of Object.keys(set.glyphs).map(Number).sort((a, b) => a - b)) {
          out.push({ glyph: { set: 'drcs', code, drcs: key }, label: `${key} ${hex2(code)}` });
        }
      }
      return out;
    }
    const first = tab === 'supplementary' ? 0x21 : 0x20;
    /** @type {{glyph: Glyph, label: string}[]} */
    const out = [];
    for (let code = first; code <= 0x7e; code++) {
      out.push({ glyph: { set: /** @type {any} */ (tab), code }, label: hex2(code) });
    }
    return out;
  }

  function draw() {
    items = buildItems();
    const rows = Math.max(1, Math.ceil(items.length / COLUMNS));
    canvas.width = COLUMNS * TILE_W;
    canvas.height = rows * TILE_H;
    const img = g2d.createImageData(canvas.width, canvas.height);
    for (let i = 0; i < img.data.length; i += 4) {
      img.data[i] = 12; img.data[i + 1] = 14; img.data[i + 2] = 20; img.data[i + 3] = 255;
    }
    const doc = /** @type {any} */ (session.doc);
    items.forEach((item, n) => {
      const ox = (n % COLUMNS) * TILE_W;
      const oy = Math.floor(n / COLUMNS) * TILE_H;
      const bmp = glyphBitmap(doc, item.glyph, false, DOTS_W, DOTS_H);
      for (let y = 0; y < DOTS_H; y++) {
        for (let x = 0; x < DOTS_W; x++) {
          const v = bmp.pixel(x, y);
          let rgb = v ? TILE_FG : TILE_BG;
          if (bmp.colors) {
            const index = bmp.colors[v] ?? 0;
            rgb = index === 8 ? TILE_BG : doc.colorMap[index] ?? TILE_BG;
          }
          for (let dy = 0; dy < SCALE; dy++) {
            for (let dx = 0; dx < SCALE; dx++) {
              const p = ((oy + y * SCALE + dy) * canvas.width + ox + x * SCALE + dx) * 4;
              img.data[p] = rgb[0]; img.data[p + 1] = rgb[1]; img.data[p + 2] = rgb[2];
            }
          }
        }
      }
    });
    g2d.putImageData(img, 0, 0);
    // Frame of the chosen glyph.
    const chosen = ed.get().glyph;
    const idx = items.findIndex((it) => sameGlyph(it.glyph, chosen));
    if (idx >= 0) {
      g2d.strokeStyle = '#ffb000';
      g2d.lineWidth = 2;
      g2d.strokeRect((idx % COLUMNS) * TILE_W + 1, Math.floor(idx / COLUMNS) * TILE_H + 1, TILE_W - 2, TILE_H - 2);
    }
  }

  /**
   * @param {Glyph} a
   * @param {Glyph} b
   */
  function sameGlyph(a, b) {
    return a.set === b.set && a.code === b.code && (a.drcs ?? '') === (b.drcs ?? '') && !a.diacritic && !b.diacritic;
  }

  /** @param {Glyph} g */
  function describe(g) {
    const { catalog } = context();
    const name = g.set === 'drcs'
      ? t('editor.picker.drcsName', { set: g.drcs ?? '', code: hex2(g.code) })
      : t('editor.picker.setName', { charset: charsetName(g.set), code: hex2(g.code), hi: g.code >> 4, lo: g.code & 15 });
    const ch = charForGlyph(g);
    const dia = g.set === 'supplementary' && isDiacriticCode(g.code) ? ` ${t('editor.picker.nonSpacing', { name: diacriticName(g.code) })}` : '';
    const text = ch.trim() && g.set !== 'drcs' ? ` ${t('editor.picker.text', { ch })}` : '';
    const entry = lookup(catalog, { kind: 'char', byte: g.code, offset: 0, length: 1 }, 'serial');
    return `${name}.${text}${dia} ${pick(entry.short)}`;
  }

  /** @param {MouseEvent} e */
  function itemAt(e) {
    const box = canvas.getBoundingClientRect();
    const x = Math.floor(((e.clientX - box.left) / box.width) * COLUMNS);
    const y = Math.floor(((e.clientY - box.top) / box.height) * (canvas.height / TILE_H));
    return items[y * COLUMNS + x] ?? null;
  }

  canvas.addEventListener('pointermove', (e) => {
    const it = itemAt(e);
    canvas.title = it ? describe(it.glyph) : '';
  });
  canvas.addEventListener('click', (e) => {
    const it = itemAt(e);
    if (!it) {
      return;
    }
    // A diacritic alone would combine with whatever is written next; standing on a space it
    // is the isolated mark (reference 4.3).
    const glyph = it.glyph.set === 'supplementary' && isDiacriticCode(it.glyph.code)
      ? /** @type {Glyph} */ ({ set: 'primary', code: 0x20, diacritic: it.glyph.code })
      : { ...it.glyph };
    ed.set({ glyph });
    if (ed.get().tool !== 'rect') {
      ed.set({ tool: 'stamp' });
    }
  });

  function refresh() {
    for (const id of TAB_IDS) {
      tabButtons[id].setAttribute('aria-pressed', String(id === tab));
    }
    draw();
    const g = ed.get().glyph;
    current.textContent = t('editor.picker.chosen', { text: g.diacritic ? t('editor.picker.isolated', { name: diacriticName(g.diacritic) }) : describe(g) });
  }

  /** @type {{glyph: Glyph | null, rev: number}} */
  const last = { glyph: null, rev: -1 };
  ed.subscribe((now) => {
    if (now.glyph !== last.glyph || now.rev !== last.rev) {
      if (now.glyph !== last.glyph && TAB_IDS.includes(now.glyph.set)) {
        // The formatting bar and the eyedropper change the set without using this panel.
        tab = now.glyph.set;
      }
      last.glyph = now.glyph;
      last.rev = now.rev;
      refresh();
    }
  });
  refresh();
}
