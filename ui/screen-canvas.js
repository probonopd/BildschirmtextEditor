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
import { computeHighlight, cellKey, originCell } from './highlight.js';
import { hotspotAt } from './page-links.js';
import { zoomByWheel } from './layout-math.js';
import { createCrtView } from './crt/crt-view.js';
import { effectivePreset } from './crt/display-choice.js';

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
 * @property {() => HTMLCanvasElement} picture the page as shown: the CRT picture when a TV or monitor look is on, else the plain canvas
 * @property {HTMLElement} stage the element that receives pointer and keyboard input
 * @property {(e: MouseEvent) => {fx: number, fy: number, row: number, col: number} | null} locate
 *   position in cells (fractional) and the cell under a mouse event, clamped to the page
 * @property {(fn: (g: CanvasRenderingContext2D, geo: OverlayGeometry) => void) => void} addOverlay
 *   draw on top of the page (selection, cursor, previews) after the highlights
 * @property {() => void} redrawOverlay
 * @property {() => void} toggleFullscreen the page alone on the whole screen, 4:3 on black
 * @property {() => boolean} isFullscreen
 * @property {(deltaY: number) => void} zoomWheel zoom the page view by one wheel notch; negative zooms in
 * @property {() => void} resetZoom back to the size that fits the window
 * @property {() => number} getZoom 1 is the size that fits the window
 * @property {(listener: () => void) => void} onZoom
 * @property {(e: MouseEvent) => [number, number] | null} cellAt origin cell under a mouse event, or null
 * @property {(cell: [number, number]) => void} selectCell make a cell the selected one, as a click does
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
  /** The display with the CRT look; created when first needed, because a canvas cannot change its context type. */
  /** @type {import('./crt/crt-view.js').CrtView | null} */
  let crt = null;
  let crtCanvas = /** @type {HTMLCanvasElement | null} */ (null);
  let crtActive = false;
  const hint = el('div', { class: 'fs-hint', text: t('display.fullscreen.hint') });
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

  /** Show the plain canvas or the CRT look, whichever the state asks for. Fullscreen always uses the CRT canvas, which fits the 4:3 screen into any window. */
  function applyDisplay() {
    const app = store.get();
    const preset = effectivePreset(app.mode, app.display);
    const strength = app.displayStrength / 100;
    const want = preset !== 'sharp' || document.fullscreenElement === stage;
    if (want && !crt) {
      crtCanvas = /** @type {HTMLCanvasElement} */ (el('canvas', { class: 'page-canvas page-crt' }));
      stage.insertBefore(crtCanvas, overlay);
      crt = createCrtView(crtCanvas, { preset, strength });
    }
    if (want && crt) {
      crt.setFrameless(document.fullscreenElement === stage);
      crt.setPreset(preset, strength);
    }
    if (want !== crtActive) {
      crtActive = want;
      dirty = true;
      canvas.style.display = want ? 'none' : '';
      if (crtCanvas) {
        crtCanvas.style.display = want ? '' : 'none';
      }
      // The overlay is flat; on the bent picture it would point at the wrong places.
      overlay.style.display = want ? 'none' : '';
    } else if (want) {
      dirty = true;
    }
  }

  function toggleFullscreen() {
    if (document.fullscreenElement === stage) {
      void document.exitFullscreen();
    } else {
      void stage.requestFullscreen();
    }
  }

  /** Show the way out of full screen again and let it fade. */
  function showHint() {
    hint.style.animation = 'none';
    void hint.offsetWidth;
    hint.style.animation = '';
  }
  let hintShown = 0;
  // Moving the mouse brings the hint back, so nobody is left in full screen without knowing
  // how to leave it; at most every few seconds, or it would never fade.
  stage.addEventListener('pointermove', () => {
    const now = performance.now();
    if (document.fullscreenElement === stage && now - hintShown > 4000) {
      hintShown = now;
      showHint();
    }
  });

  document.addEventListener('fullscreenchange', () => {
    const on = document.fullscreenElement === stage;
    if (on) {
      stage.append(hint);
      hintShown = performance.now();
      showHint();
      stage.focus();
    } else {
      hint.remove();
    }
    applyDisplay();
  });

  // The page view has a zoom of its own (Ctrl and mouse wheel), apart from the browser's.
  let zoom = 1;
  /** @type {(() => void)[]} */
  const zoomListeners = [];

  /** @param {number} value */
  function setZoom(value) {
    if (value !== zoom) {
      zoom = value;
      layout();
      zoomListeners.forEach((fn) => fn());
    }
  }

  function layout() {
    const pad = parseFloat(getComputedStyle(root).paddingLeft) + parseFloat(getComputedStyle(root).paddingRight);
    // The whole page should be visible without scrolling: below the canvas come the stepper
    // and the main area's padding, so the height left in the window limits the width too.
    let below = 0;
    for (let n = root.nextElementSibling; n; n = n.nextElementSibling) {
      below += n instanceof HTMLElement ? n.offsetHeight : 0;
    }
    const padY = parseFloat(getComputedStyle(root).paddingTop) + parseFloat(getComputedStyle(root).paddingBottom);
    // The status bar sits below the main area and takes room from the page as well.
    const main = root.closest('main');
    const outside = main ? Math.max(0, window.innerHeight - main.getBoundingClientRect().bottom) : 0;
    const heightLeft = window.innerHeight - root.getBoundingClientRect().top - padY - below - 20 - outside;
    const byHeight = Math.floor((heightLeft * 4) / 3);
    const fitted = Math.max(240, Math.min(MAX_WIDTH, Math.floor(root.clientWidth - pad), byHeight));
    const available = Math.round(fitted * zoom);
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

  /**
   * The flat overlay is hidden on the bent CRT picture, so in full screen in View mode the
   * hovered element is marked in the picture itself: brightened toward yellow with a frame.
   *
   * @param {Uint8ClampedArray} src
   * @param {import('../core/types').TerminalState} s
   * @param {import('./model.js').AppState} app
   * @returns {Uint8ClampedArray}
   */
  function markHover(src, s, app) {
    const vs = viewState(app);
    if (app.mode !== 'view' || document.fullscreenElement !== stage || !vs || !app.doc || !app.hoverCell) {
      return src;
    }
    const h = computeHighlight(app.doc, vs, app.hoverCell, app.hoverToken);
    if (h.cells.size === 0) {
      return src;
    }
    const out = new Uint8ClampedArray(src);
    const cw = WIDTH / s.cols;
    const ch = HEIGHT / s.rows;
    for (let r = 0; r < s.rows; r++) {
      for (let c = 0; c < s.cols; c++) {
        if (!h.cells.has(cellKey(r, c))) {
          continue;
        }
        const size = s.cells[r][c].attr.size;
        const w = cw * ((size === 'dw' || size === 'ds') && c < s.cols - 1 ? 2 : 1);
        const hh = ch * ((size === 'dh' || size === 'ds') && r < s.rows - 1 ? 2 : 1);
        const x0 = Math.round(c * cw);
        const y0 = Math.round(r * ch);
        const x1 = Math.round(c * cw + w);
        const y1 = Math.round(r * ch + hh);
        for (let y = y0; y < y1; y++) {
          for (let x = x0; x < x1; x++) {
            const i = (y * WIDTH + x) * 4;
            const edge = y === y0 || y === y1 - 1 || x === x0 || x === x1 - 1;
            const k = edge ? 1 : 0.45;
            out[i] = out[i] + (255 - out[i]) * k;
            out[i + 1] = out[i + 1] + (210 - out[i + 1]) * k;
            out[i + 2] = out[i + 2] * (1 - k);
          }
        }
      }
    }
    return out;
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
    if (crtActive && crt) {
      crt.setSource(markHover(rgba, s, app));
    }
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
    let x;
    let y;
    if (crtActive && crt) {
      // The picture is bent and letterboxed: ask the display which point of the page is there.
      const at = crt.pointToPage(e.clientX, e.clientY);
      if (!at) {
        return null;
      }
      x = at.u * s.cols;
      y = at.v * s.rows;
    } else {
      const box = stage.getBoundingClientRect();
      x = ((e.clientX - box.left) / box.width) * s.cols;
      y = ((e.clientY - box.top) / box.height) * s.rows;
    }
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
    return s ? originCell(s, cell) : cell;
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
    if (app.mode !== prev.mode || app.display !== prev.display || app.displayStrength !== prev.displayStrength) {
      applyDisplay();
    }
    if (stateChanged || app.reveal !== prev.reveal || app.cursor !== prev.cursor || app.flash !== prev.flash) {
      dirty = true;
    }
    if (crtActive && document.fullscreenElement === stage && (app.hoverCell !== prev.hoverCell || app.hoverToken !== prev.hoverToken)) {
      // markHover draws the hover into the picture.
      dirty = true;
    }
    drawOverlay();
  });

  // The panel changes height when a mode shows or hides the stepper; the window when resized.
  const observer = new ResizeObserver(layout);
  observer.observe(root);
  if (root.parentElement) {
    observer.observe(root.parentElement);
  }
  window.addEventListener('resize', layout);
  layout();
  applyDisplay();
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
    // With a TV or monitor look, saving and copying take the picture as it is seen.
    picture: () => (crtActive && crt ? crt.snapshot() : null) ?? canvas,
    stage,
    locate,
    addOverlay: (fn) => {
      overlays.push(fn);
    },
    redrawOverlay: drawOverlay,
    toggleFullscreen,
    isFullscreen: () => document.fullscreenElement === stage,
    zoomWheel: (deltaY) => setZoom(zoomByWheel(zoom, deltaY)),
    resetZoom: () => setZoom(1),
    getZoom: () => zoom,
    onZoom: (fn) => {
      zoomListeners.push(fn);
    },
    cellAt: (e) => {
      const cell = cellAt(e);
      return cell ? toOrigin(cell) : null;
    },
    selectCell,
  };
}
