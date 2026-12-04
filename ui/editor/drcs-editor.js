/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The editor for custom characters (DRCS, "dynamically redefinable character set"):
 * the page defines its own glyphs and then writes them like text. Shows the code budget
 * and why some characters use two codes.
 */

import { el, clear } from '../dom.js';
import { rgbCss } from '../format.js';
import { linePixels } from './pixels.js';
import {
  DRCS_SIZES, DRCS_DEPTHS, DRCS_CODE_COUNT, drcsStep, blankDrcsGlyph, codeBudget, nextFreeCode, transformGlyph, cloneGlyph,
} from './drcsmodel.js';

/** @typedef {import('./session.js').Session} Session */
/** @typedef {import('../../core/types').DrcsGlyph} DrcsGlyph */

/** Offered set keys: repertory 1 or 2, final byte 0x40 or 0x41 (reference 3.9.6). */
const DEFAULT_KEYS = ['1/40', '1/41', '2/40', '2/41'];

/**
 * @param {Session} session
 * @returns {{open: () => void}}
 */
export function createDrcsEditor(session) {
  const ed = session.ed;
  const dialog = /** @type {HTMLDialogElement} */ (el('dialog', { class: 'drcs-dialog', 'aria-label': 'Custom character editor' }));
  document.body.append(dialog);

  let code = 0x21;
  let color = 1;

  const keySelect = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': 'Character set', title: 'The custom character set (a downloaded repertory and its final byte)' }));
  const sizeSelect = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': 'Dot matrix' }));
  for (const s of DRCS_SIZES) {
    sizeSelect.append(el('option', { value: `${s.width}x${s.height}`, text: s.label }));
  }
  const depthSelect = /** @type {HTMLSelectElement} */ (el('select', { 'aria-label': 'Colors' }));
  for (const d of DRCS_DEPTHS) {
    depthSelect.append(el('option', { value: String(d.bits), text: `${d.colors} colors` }));
  }
  const codes = el('div', { class: 'drcs-codes' });
  const grid = /** @type {HTMLCanvasElement} */ (el('canvas', { class: 'drcs-grid', title: 'Left button paints, right button or Alt erases' }));
  const colors = el('div', { class: 'drcs-colors' });
  const budget = el('p', { class: 'hint' });
  const explain = el('p', { class: 'hint' });
  const g2d = /** @type {CanvasRenderingContext2D} */ (grid.getContext('2d'));

  /** @param {string} key */
  function setOf(key) {
    return session.doc.drcs[key];
  }

  /** The format that new characters of the current set get. @returns {{width: number, height: number, bits: number}} */
  function chosenFormat() {
    const [width, height] = sizeSelect.value.split('x').map(Number);
    return { width, height, bits: Number(depthSelect.value) };
  }

  function applyFormat() {
    const key = ed.get().drcsKey;
    const f = chosenFormat();
    const set = setOf(key);
    if (!set || set.width !== f.width || set.height !== f.height || set.bits !== f.bits) {
      session.apply({ type: 'drcsFormat', key, ...f });
    }
  }

  /** @returns {DrcsGlyph | null} */
  function currentGlyph() {
    return setOf(ed.get().drcsKey)?.glyphs[code] ?? null;
  }

  /**
   * Display color of a pixel value.
   * @param {number} bits
   * @param {number} v
   */
  function colorOfValue(bits, v) {
    const doc = session.doc;
    if (bits === 1) {
      return v ? '#f2f2f2' : '#1b1f2a';
    }
    const index = bits === 2 ? doc.dclut4[v] : doc.dclut16[v];
    return index === 8 ? '#1b1f2a' : rgbCss(doc.colorMap[index] ?? [0, 0, 0]);
  }

  function newCharacter() {
    applyFormat();
    const key = ed.get().drcsKey;
    const f = chosenFormat();
    const set = setOf(key);
    const free = nextFreeCode(set, drcsStep(f.width, f.height, f.bits));
    if (free === null) {
      session.say('No free code position left in this set.');
      return;
    }
    code = free;
    session.apply({ type: 'drcsGlyph', key, code, glyph: blankDrcsGlyph(f.width, f.height, f.bits) });
  }

  /** @param {DrcsGlyph} g */
  function put(g) {
    session.live({ type: 'drcsGlyph', key: ed.get().drcsKey, code, glyph: g });
  }

  /** @param {Parameters<typeof transformGlyph>[1]} how */
  function transform(how) {
    const g = currentGlyph();
    if (g) {
      session.apply({ type: 'drcsGlyph', key: ed.get().drcsKey, code, glyph: transformGlyph(g, how) });
    }
  }

  // ---- painting ---------------------------------------------------------------------
  let painting = false;
  /** @type {[number, number] | null} */
  let lastDot = null;
  /** @param {PointerEvent} e */
  function paintAt(e) {
    const g = currentGlyph();
    if (!g) {
      return;
    }
    const box = grid.getBoundingClientRect();
    const x = Math.max(0, Math.min(g.width - 1, Math.floor(((e.clientX - box.left) / box.width) * g.width)));
    const y = Math.max(0, Math.min(g.height - 1, Math.floor(((e.clientY - box.top) / box.height) * g.height)));
    const value = e.buttons === 2 || e.altKey ? 0 : color;
    // Interpolate so that a fast drag leaves no gaps between pointer events.
    const dots = lastDot ? linePixels(lastDot[0], lastDot[1], x, y) : [[x, y]];
    lastDot = [x, y];
    const next = cloneGlyph(g);
    let changed = false;
    for (const [dx, dy] of dots) {
      if (next.pixels[dy][dx] !== value) {
        next.pixels[dy][dx] = value;
        changed = true;
      }
    }
    if (changed) {
      put(next);
    }
  }
  grid.addEventListener('contextmenu', (e) => e.preventDefault());
  grid.addEventListener('pointerdown', (e) => {
    painting = true;
    grid.setPointerCapture(e.pointerId);
    paintAt(e);
  });
  grid.addEventListener('pointermove', (e) => {
    if (painting) {
      paintAt(e);
    }
  });
  const stop = () => {
    painting = false;
    lastDot = null;
    session.commit();
  };
  grid.addEventListener('pointerup', stop);
  grid.addEventListener('pointercancel', stop);

  // ---- layout -----------------------------------------------------------------------
  const tools = el('div', { class: 'drcs-tools' },
    ...[['Clear', 'clear'], ['Invert', 'invert'], ['Mirror H', 'mirror-h'], ['Mirror V', 'mirror-v'], ['←', 'left'], ['→', 'right'], ['↑', 'up'], ['↓', 'down']].map(([label, how]) => {
      const b = el('button', { class: 'btn small', type: 'button', text: label, title: how === 'invert' ? 'Swap painted and empty dots (all colors reversed)' : `${label} (shifting wraps around)` });
      b.addEventListener('click', () => transform(/** @type {any} */ (how)));
      return b;
    }));
  const remove = el('button', { class: 'btn small', type: 'button', text: 'Delete character', onclick: () => {
    session.apply({ type: 'drcsGlyph', key: ed.get().drcsKey, code, glyph: null });
  } });
  const useIt = el('button', { class: 'btn', type: 'button', text: 'Use with stamp tool', title: 'Chooses this character for the stamp tool and closes the editor', onclick: () => {
    ed.set({ glyph: { set: 'drcs', code, drcs: ed.get().drcsKey }, tool: 'stamp' });
    dialog.close();
  } });

  const body = el('div', { class: 'drcs-body' },
    el('div', { class: 'drcs-left' },
      el('div', { class: 'row-gap' }, el('label', {}, 'Set ', keySelect)),
      el('div', { class: 'row-gap' }, el('label', {}, 'Dots ', sizeSelect), el('label', {}, 'Colors ', depthSelect)),
      el('p', { class: 'hint', text: 'New characters use this format; existing characters keep the one they were drawn with.' }),
      codes,
      el('div', { class: 'row-gap' }, el('button', { class: 'btn small', type: 'button', text: 'New character', onclick: newCharacter }), remove),
      budget, explain),
    el('div', { class: 'drcs-right' }, grid, colors, tools, el('div', { class: 'row-gap' }, useIt)));
  dialog.append(
    el('div', { class: 'dialog-head' }, el('h3', { text: 'Custom characters' }), el('button', { class: 'btn small', type: 'button', text: 'Close', onclick: () => dialog.close() })),
    body);

  keySelect.addEventListener('change', () => {
    ed.set({ drcsKey: keySelect.value });
    const set = setOf(keySelect.value);
    code = Number(Object.keys(set?.glyphs ?? {})[0] ?? 0x21);
    syncFormatControls();
    refresh();
  });
  sizeSelect.addEventListener('change', applyFormat);
  depthSelect.addEventListener('change', applyFormat);

  function syncFormatControls() {
    const set = setOf(ed.get().drcsKey);
    if (set) {
      sizeSelect.value = `${set.width}x${set.height}`;
      depthSelect.value = String(set.bits);
    }
  }

  function refresh() {
    if (!dialog.open) {
      return;
    }
    const key = ed.get().drcsKey;
    const keys = [...new Set([...DEFAULT_KEYS, ...Object.keys(session.doc.drcs)])].sort();
    clear(keySelect);
    for (const k of keys) {
      keySelect.append(el('option', { value: k, text: `${k}${session.doc.drcs[k] ? '' : ' (empty)'}` }));
    }
    keySelect.value = key;

    const set = setOf(key);
    const glyph = set?.glyphs[code] ?? null;
    clear(codes);
    if (set) {
      for (const c of Object.keys(set.glyphs).map(Number).sort((a, b) => a - b)) {
        const b = el('button', { class: 'btn small seg', type: 'button', text: c.toString(16).toUpperCase(), 'aria-pressed': String(c === code) });
        b.addEventListener('click', () => {
          code = c;
          refresh();
        });
        codes.append(b);
      }
    }
    if (!set || Object.keys(set.glyphs).length === 0) {
      codes.append(el('span', { class: 'hint', text: 'No characters yet: press "New character".' }));
    }

    // Budget and the reason for double codes.
    const used = set ? codeBudget(set).count : 0;
    budget.textContent = `${used} of ${DRCS_CODE_COUNT} code positions (21 to 7E) used in set ${key}.`;
    if (glyph) {
      const step = drcsStep(glyph.width, glyph.height, glyph.bits);
      explain.textContent = step === 2
        ? `This character has ${glyph.width} x ${glyph.bits} = 24 bits per row and is ${glyph.height} dots tall: real decoders store such a character in two code positions (${code.toString(16).toUpperCase()} and ${(code + 1).toString(16).toUpperCase()}), so ${(code + 1).toString(16).toUpperCase()} cannot hold another character.`
        : `This character takes one code position (${glyph.width} x ${glyph.bits} = ${glyph.width * glyph.bits} bits per row).`;
    } else {
      explain.textContent = '';
    }

    // Pixel grid.
    grid.hidden = !glyph;
    if (glyph) {
      const zoom = Math.floor(240 / glyph.width);
      grid.width = glyph.width * zoom;
      grid.height = glyph.height * zoom;
      for (let y = 0; y < glyph.height; y++) {
        for (let x = 0; x < glyph.width; x++) {
          g2d.fillStyle = colorOfValue(glyph.bits, glyph.pixels[y][x]);
          g2d.fillRect(x * zoom, y * zoom, zoom, zoom);
        }
      }
      g2d.strokeStyle = 'rgba(128,128,128,0.5)';
      g2d.lineWidth = 1;
      g2d.beginPath();
      for (let x = 0; x <= glyph.width; x++) {
        g2d.moveTo(x * zoom + 0.5, 0);
        g2d.lineTo(x * zoom + 0.5, grid.height);
      }
      for (let y = 0; y <= glyph.height; y++) {
        g2d.moveTo(0, y * zoom + 0.5);
        g2d.lineTo(grid.width, y * zoom + 0.5);
      }
      g2d.stroke();
    }

    // Color choice with the color each index maps to.
    clear(colors);
    if (glyph) {
      const n = 1 << glyph.bits;
      if (color >= n) {
        color = 1;
      }
      for (let v = 0; v < n; v++) {
        const index = glyph.bits === 1 ? null : glyph.bits === 2 ? session.doc.dclut4[v] : session.doc.dclut16[v];
        const sw = el('button', { class: 'pal-sw', type: 'button', 'aria-pressed': String(v === color),
          title: glyph.bits === 1 ? (v ? 'Dot on: shown in the foreground color of the cell' : 'Dot off: shows the background of the cell')
            : `Dot value ${v} shows color map entry ${index} (${glyph.bits === 2 ? 'lookup table dclut4' : 'colors 16-31 via dclut16'})` });
        sw.style.background = colorOfValue(glyph.bits, v);
        sw.addEventListener('click', () => {
          color = v;
          refresh();
        });
        colors.append(sw);
      }
    }
    useIt.toggleAttribute('disabled', !glyph);
    remove.toggleAttribute('disabled', !glyph);
  }

  ed.subscribe((now, prev) => {
    if (now.rev !== prev.rev || now.drcsKey !== prev.drcsKey) {
      refresh();
    }
  });

  return {
    open() {
      const key = ed.get().drcsKey;
      const set = setOf(key);
      code = Number(Object.keys(set?.glyphs ?? {}).sort((a, b) => Number(a) - Number(b))[0] ?? 0x21);
      syncFormatControls();
      dialog.showModal();
      refresh();
    },
  };
}
