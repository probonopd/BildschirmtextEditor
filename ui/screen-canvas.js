/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The page canvas: renders the terminal state, animates flashing, draws the grid and
 * the highlights, and turns mouse and keyboard input into cell hover and selection.
 */

import { render, WIDTH, HEIGHT } from '../core/render.js';
import { el } from './dom.js';
import { t } from './i18n.js';
import { viewState, displayState } from './model.js';
import { computeHighlight, cellKey } from './highlight.js';
import { hotspotAt } from './page-links.js';

/** @typedef {import('./model.js').AppState} AppState */
/** @typedef {ReturnType<typeof import('./store.js').createStore<AppState>>} Store */

/**
 * @typedef {object} OverlayGeometry
 * @property {number} cw cell width in CSS pixels
 * @property {number} ch cell height in CSS pixels
 * @property {number} rows
 * @property {number} cols
 */

/**
 * @typedef {object} PageView
 * @property {() => Uint8ClampedArray | null} getRgba
 * @property {HTMLCanvasElement} canvas
 * @property {HTMLElement} stage the element that receives pointer and keyboard input
 * @property {(e: MouseEvent) => {fx: number, fy: number, row: number, col: number} | null} locate
 *   position in cells (fractional) and the cell under a mouse event, clamped to the page
 * @property {(fn: (g: CanvasRenderingContext2D, geo: OverlayGeometry) => void) => void} addOverlay
 *   draw on top of the page (selection, cursor, previews) after the highlights
 * @property {() => void} redrawOverlay
 */

const MAX_WIDTH = 960;
// The flash clock ticks in sixths of a second: the fast flash has three phases per 0.5 s.
const FLASH_TICKS_PER_SECOND = 6;

/**
 * @param {HTMLElement} root panel body the page view fills
 * @param {Store} store
 * @returns {PageView}
 */
export function createPageView(root, store) {
  const canvas = /** @type {HTMLCanvasElement} */ (el('canvas', { width: WIDTH, height: HEIGHT, class: 'page-canvas' }));
  const overlay = /** @type {HTMLCanvasElement} */ (el('canvas', { class: 'page-overlay' }));
  const stage = el('div', {
    class: 'page-stage',
    tabIndex: 0,
    role: 'application',
    'aria-label': t('viewer.page.aria'),
  }, canvas, overlay);
  root.append(stage);
  const ctx2d = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
  const octx = /** @type {CanvasRenderingContext2D} */ (overlay.getContext('2d'));

  /** @type {((g: CanvasRenderingContext2D, geo: OverlayGeometry) => void)[]} */
  const overlays = [];
  /** @type {Uint8ClampedArray | null} */
  let rgba = null;
  let dirty = true;
  let lastTick = -1;
  let hasFlash = false;
  let cssWidth = 0;

  function layout() {
    const pad = parseFloat(getComputedStyle(root).paddingLeft) + parseFloat(getComputedStyle(root).paddingRight);
    const available = Math.max(240, Math.min(MAX_WIDTH, Math.floor(root.clientWidth - pad)));
    cssWidth = available;
    const cssHeight = Math.round((available * 3) / 4);
    stage.style.width = `${available}px`;
    stage.style.height = `${cssHeight}px`;
    const dpr = window.devicePixelRatio || 1;
    overlay.width = Math.round(available * dpr);
    overlay.height = Math.round(cssHeight * dpr);
    drawOverlay();
  }

  /**
   * Cell rectangle in CSS pixels; enlarged characters cover their neighbors.
   * @param {import('../core/types').TerminalState} s
   * @param {number} r
   * @param {number} c
   */
  function cellRect(s, r, c) {
    const w = cssWidth / s.cols;
    const h = ((cssWidth * 3) / 4) / s.rows;
    const size = s.cells[r][c].attr.size;
    const sx = (size === 'dw' || size === 'ds') && c < s.cols - 1 ? 2 : 1;
    const sy = (size === 'dh' || size === 'ds') && r < s.rows - 1 ? 2 : 1;
    return { x: c * w, y: r * h, w: w * sx, h: h * sy };
  }

  function drawOverlay() {
    const app = store.get();
    const s = displayState(app);
    const vs = viewState(app);
    octx.setTransform(1, 0, 0, 1, 0, 0);
    octx.clearRect(0, 0, overlay.width, overlay.height);
    if (!s) {
      return;
    }
    const dpr = overlay.width / cssWidth;
    octx.scale(dpr, dpr);
    const cw = cssWidth / s.cols;
    const ch = ((cssWidth * 3) / 4) / s.rows;

    if (app.grid) {
      octx.strokeStyle = 'rgba(128,128,128,0.55)';
      octx.lineWidth = 1;
      octx.beginPath();
      for (let c = 0; c <= s.cols; c++) {
        octx.moveTo(Math.round(c * cw) + 0.5, 0);
        octx.lineTo(Math.round(c * cw) + 0.5, ch * s.rows);
      }
      for (let r = 0; r <= s.rows; r++) {
        octx.moveTo(0, Math.round(r * ch) + 0.5);
        octx.lineTo(cssWidth, Math.round(r * ch) + 0.5);
      }
      octx.stroke();
    }

    /**
     * @param {import('./highlight.js').Highlight} h
     * @param {string} fill
     * @param {string} stroke
     */
    const paint = (h, fill, stroke) => {
      octx.fillStyle = fill;
      octx.strokeStyle = stroke;
      octx.lineWidth = 2;
      for (let r = 0; r < s.rows; r++) {
        for (let c = 0; c < s.cols; c++) {
          if (h.cells.has(cellKey(r, c))) {
            const q = cellRect(s, r, c);
            octx.fillRect(q.x, q.y, q.w, q.h);
            octx.strokeRect(q.x + 1, q.y + 1, q.w - 2, q.h - 2);
          }
        }
      }
    };
    // The links between cells and bytes always come from the decoded stream, in edit mode
    // too: the encoder's output decodes to the very page that is being edited.
    if (vs && app.doc) {
      paint(computeHighlight(app.doc, vs, app.selCell, app.selToken), 'rgba(80,200,255,0.25)', '#50c8ff');
      paint(computeHighlight(app.doc, vs, app.hoverCell, app.hoverToken), 'rgba(255,200,50,0.3)', '#ffc832');
    }
    for (const hook of overlays) {
      octx.save();
      hook(octx, { cw, ch, rows: s.rows, cols: s.cols });
      octx.restore();
    }
  }

  /** @param {number} timeSeconds */
  function draw(timeSeconds) {
    const app = store.get();
    const s = displayState(app);
    if (!s) {
      ctx2d.clearRect(0, 0, WIDTH, HEIGHT);
      rgba = null;
      return;
    }
    rgba = render(s, { time: timeSeconds, reveal: app.reveal, cursor: app.cursor });
    ctx2d.putImageData(new ImageData(rgba, WIDTH, HEIGHT), 0, 0);
  }

  function refreshFlashFlag() {
    const s = displayState(store.get());
    hasFlash = !!s && s.cells.some((row) => row.some((cell) => cell.attr.flash !== 'steady'));
  }

  /** @param {number} now */
  function frame(now) {
    const app = store.get();
    const tick = app.flash && hasFlash ? Math.floor((now / 1000) * FLASH_TICKS_PER_SECOND) : 0;
    if (dirty || tick !== lastTick) {
      dirty = false;
      lastTick = tick;
      draw(app.flash && hasFlash ? (tick + 0.5) / FLASH_TICKS_PER_SECOND : 0);
    }
    requestAnimationFrame(frame);
  }

  /** @param {MouseEvent} e */
  function cellAt(e) {
    const s = displayState(store.get());
    if (!s) {
      return null;
    }
    const box = stage.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * s.cols;
    const y = ((e.clientY - box.top) / box.height) * s.rows;
    if (x < 0 || y < 0 || x >= s.cols || y >= s.rows) {
      return null;
    }
    return /** @type {[number, number]} */ ([Math.floor(y), Math.floor(x)]);
  }

  /**
   * An enlarged character covers its neighbors; clicking one of them means the origin.
   * @param {[number, number]} cell
   * @returns {[number, number]}
   */
  function toOrigin(cell) {
    const s = displayState(store.get());
    if (!s) {
      return cell;
    }
    let [r, c] = cell;
    for (const [dr, dc] of [[0, 0], [0, -1], [-1, 0], [-1, -1]]) {
      const rr = r + dr;
      const cc = c + dc;
      if (rr < 0 || cc < 0) {
        continue;
      }
      const size = s.cells[rr][cc].attr.size;
      const wide = size === 'dw' || size === 'ds';
      const tall = size === 'dh' || size === 'ds';
      if ((dc === 0 || wide) && (dr === 0 || tall)) {
        r = rr;
        c = cc;
        break;
      }
    }
    return [r, c];
  }

  /**
   * The clickable spot under the mouse, in the modes where the page is read rather than
   * edited.
   *
   * @param {MouseEvent} e
   */
  function hotspotUnder(e) {
    const app = store.get();
    if (app.mode !== 'browse' && app.mode !== 'view') {
      return null;
    }
    const cell = cellAt(e);
    return cell ? hotspotAt(app.hotspots, cell[0], cell[1]) : null;
  }

  stage.addEventListener('pointermove', (e) => {
    const cell = cellAt(e);
    store.set({ hoverCell: cell ? toOrigin(cell) : null });
    stage.style.cursor = hotspotUnder(e) ? 'pointer' : '';
  });
  stage.addEventListener('pointerleave', () => store.set({ hoverCell: null }));
  stage.addEventListener('click', (e) => {
    const spot = hotspotUnder(e);
    if (spot) {
      // Browse mode and the project view type the keys (ui/browse.js, ui/editor/project.js).
      document.dispatchEvent(new CustomEvent('btx-hotspot', { detail: { keys: spot.keys, mode: store.get().mode } }));
      return;
    }
    if (store.get().mode !== 'view') {
      // In the editing modes the tools own the mouse (ui/editor/tools.js).
      return;
    }
    const cell = cellAt(e);
    if (!cell) {
      return;
    }
    selectCell(toOrigin(cell));
  });

  /** @param {[number, number]} cell */
  function selectCell(cell) {
    const s = viewState(store.get());
    const token = s ? s.cells[cell[0]][cell[1]].glyphToken : -1;
    store.set({ selCell: cell, selToken: token >= 0 ? token : null });
  }

  stage.addEventListener('keydown', (e) => {
    const s = viewState(store.get());
    if (!s || store.get().mode !== 'view') {
      return;
    }
    const moves = /** @type {Record<string, [number, number]>} */ ({
      ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
    });
    const move = moves[e.key];
    if (!move) {
      return;
    }
    e.preventDefault();
    const [r, c] = store.get().selCell ?? [0, 0];
    selectCell([
      Math.max(0, Math.min(s.rows - 1, r + move[0])),
      Math.max(0, Math.min(s.cols - 1, c + move[1])),
    ]);
  });

  store.subscribe((app, prev) => {
    const stateChanged = app.doc !== prev.doc || app.step !== prev.step || app.pageRev !== prev.pageRev || app.mode !== prev.mode || app.page !== prev.page;
    if (stateChanged) {
      refreshFlashFlag();
    }
    if (stateChanged || app.reveal !== prev.reveal || app.cursor !== prev.cursor || app.flash !== prev.flash) {
      dirty = true;
    }
    drawOverlay();
  });

  new ResizeObserver(layout).observe(root);
  layout();
  requestAnimationFrame(frame);

  /** @param {MouseEvent} e */
  function locate(e) {
    const s = displayState(store.get());
    if (!s) {
      return null;
    }
    const box = stage.getBoundingClientRect();
    const fx = Math.max(0, Math.min(s.cols - 1e-6, ((e.clientX - box.left) / box.width) * s.cols));
    const fy = Math.max(0, Math.min(s.rows - 1e-6, ((e.clientY - box.top) / box.height) * s.rows));
    return { fx, fy, row: Math.floor(fy), col: Math.floor(fx) };
  }

  return {
    getRgba: () => rgba,
    canvas,
    stage,
    locate,
    addOverlay: (fn) => {
      overlays.push(fn);
    },
    redrawOverlay: drawOverlay,
  };
}
