/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The characters popover: the glyphs of the character set chosen in the format bar,
 * drawn with the renderer's own bitmaps, to pick the glyph the stamp and rectangle tools
 * use. For the page's own (DRCS) characters it also is where they are made and edited: a
 * "+" tile creates one and every character has a pencil that opens the editor.
 */

import { el } from '../dom.js';
import { icon } from '../icons.js';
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

/**
 * @param {HTMLElement} root
 * @param {Session} session
 * @param {() => {catalog: import('../../core/catalog-types').Catalog}} context
 * @param {ReturnType<typeof import('./drcs-editor.js').createDrcsEditor>} drcs
 */
export function createCharPicker(root, session, context, drcs) {
  const ed = session.ed;

  /** @type {{glyph: Glyph, label: string}[]} */
  let items = [];
  const hint = el('p', { class: 'hint' });
  const canvas = /** @type {HTMLCanvasElement} */ (el('canvas', { class: 'picker-canvas', tabIndex: 0, role: 'listbox', 'aria-label': t('editor.picker.aria') }));
  const g2d = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
  const scroll = el('div', { class: 'picker-scroll' }, canvas);
  const drcsGrid = el('div', { class: 'picker-scroll char-grid', role: 'group', 'aria-label': t('editor.picker.drcsAria') });
  const current = el('div', { class: 'picker-current' });
  root.append(hint, scroll, drcsGrid, current);

  /** @returns {{glyph: Glyph, label: string}[]} */
  function buildItems() {
    const set = ed.get().charset;
    if (set === 'drcs') {
      /** @type {{glyph: Glyph, label: string}[]} */
      const out = [];
      for (const [key, drcsSet] of Object.entries(session.doc.drcs)) {
        for (const code of Object.keys(drcsSet.glyphs).map(Number).sort((a, b) => a - b)) {
          out.push({ glyph: { set: 'drcs', code, drcs: key }, label: `${key} ${hex2(code)}` });
        }
      }
      return out;
    }
    const first = set === 'supplementary' ? 0x21 : 0x20;
    /** @type {{glyph: Glyph, label: string}[]} */
    const out = [];
    for (let code = first; code <= 0x7e; code++) {
      out.push({ glyph: { set: /** @type {any} */ (set), code }, label: hex2(code) });
    }
    return out;
  }

  /**
   * Draw one glyph into image data, a tile of the picker.
   * @param {ImageData} img
   * @param {number} ox
   * @param {number} oy
   * @param {Glyph} glyph
   */
  function paintTile(img, ox, oy, glyph) {
    const doc = /** @type {any} */ (session.doc);
    const bmp = glyphBitmap(doc, glyph, false, DOTS_W, DOTS_H);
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
            const p = ((oy + y * SCALE + dy) * img.width + ox + x * SCALE + dx) * 4;
            img.data[p] = rgb[0]; img.data[p + 1] = rgb[1]; img.data[p + 2] = rgb[2];
          }
        }
      }
    }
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
    items.forEach((item, n) => paintTile(img, (n % COLUMNS) * TILE_W, Math.floor(n / COLUMNS) * TILE_H, item.glyph));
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
   * @param {Glyph} glyph
   * @returns {HTMLCanvasElement} the glyph as one tile
   */
  function tileCanvas(glyph) {
    const c = /** @type {HTMLCanvasElement} */ (el('canvas', { class: 'picker-canvas', width: DOTS_W * SCALE, height: DOTS_H * SCALE }));
    const ctx = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
    const img = ctx.createImageData(c.width, c.height);
    paintTile(img, 0, 0, glyph);
    for (let i = 3; i < img.data.length; i += 4) {
      img.data[i] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  /** The page's own characters as tiles, each with its pencil, and the "+" tile that makes a new one. */
  function drawDrcs() {
    items = buildItems();
    const chosen = ed.get().glyph;
    drcsGrid.replaceChildren();
    for (const item of items) {
      const g = item.glyph;
      const editLabel = t('editor.picker.editChar', { label: item.label });
      const pick = /** @type {HTMLButtonElement} */ (el('button', { class: 'char-tile', type: 'button', 'aria-pressed': String(sameGlyph(g, chosen)), title: `${describe(g)} ${t('editor.picker.drcsTileTip')}`, 'aria-label': describe(g) }, tileCanvas(g)));
      pick.addEventListener('click', () => choose(g));
      pick.addEventListener('dblclick', () => editChar(g));
      pick.addEventListener('keydown', (e) => {
        // Space and click choose; Enter edits, as the tooltip says.
        if (e.key === 'Enter') {
          e.preventDefault();
          editChar(g);
        }
      });
      const pencil = el('button', { class: 'btn small char-pencil', type: 'button', title: editLabel, 'aria-label': editLabel }, icon('edit'));
      pencil.addEventListener('click', () => editChar(g));
      drcsGrid.append(el('div', { class: 'char-cell' }, pick, pencil));
    }
    const add = el('button', { class: 'char-tile char-add', type: 'button', title: t('editor.picker.newTip'), 'aria-label': t('editor.picker.newTip') }, el('span', { text: t('editor.picker.new') }));
    add.addEventListener('click', () => drcs.create());
    drcsGrid.append(el('div', { class: 'char-cell' }, add));
    if (items.length === 0) {
      drcsGrid.append(el('p', { class: 'hint char-empty', text: t('editor.picker.drcsEmpty') }));
    }
  }

  /** @param {Glyph} g */
  function editChar(g) {
    choose(g);
    drcs.edit(g.drcs ?? '', g.code);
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

  /** @param {Glyph} chosen */
  function choose(chosen) {
    // A diacritic alone would combine with whatever is written next; standing on a space it
    // is the isolated mark (reference 4.3).
    const glyph = chosen.set === 'supplementary' && isDiacriticCode(chosen.code)
      ? /** @type {Glyph} */ ({ set: 'primary', code: 0x20, diacritic: chosen.code })
      : { ...chosen };
    ed.set({ glyph });
    if (ed.get().tool !== 'rect') {
      ed.set({ tool: 'stamp' });
    }
  }

  canvas.addEventListener('pointermove', (e) => {
    const it = itemAt(e);
    canvas.title = it ? describe(it.glyph) : '';
  });
  canvas.addEventListener('click', (e) => {
    const it = itemAt(e);
    if (it) {
      choose(it.glyph);
    }
  });

  function refresh() {
    const set = ed.get().charset;
    const custom = set === 'drcs';
    scroll.hidden = custom;
    drcsGrid.hidden = !custom;
    hint.textContent = `${t(`editor.picker.tab.${set}.tip`)} ${t('editor.picker.hint')}`;
    if (custom) {
      drawDrcs();
    } else {
      draw();
    }
    const g = ed.get().glyph;
    current.textContent = t('editor.picker.chosen', { text: g.diacritic ? t('editor.picker.isolated', { name: diacriticName(g.diacritic) }) : describe(g) });
  }

  /** @type {{glyph: Glyph | null, charset: string, rev: number}} */
  const last = { glyph: null, charset: '', rev: -1 };
  ed.subscribe((now) => {
    // The built-in sets do not depend on the document, so only the custom set follows its revisions.
    const changed = now.glyph !== last.glyph || now.charset !== last.charset || (now.charset === 'drcs' && now.rev !== last.rev);
    last.glyph = now.glyph;
    last.charset = now.charset;
    last.rev = now.rev;
    if (changed) {
      refresh();
    }
  });
  refresh();
}
