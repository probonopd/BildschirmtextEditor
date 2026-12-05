/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Pure helpers of the CRT display: color conversion for the composite signal stage,
 * the chroma low-pass kernel, the barrel mapping, the tube layout and the preset table.
 *
 * Why separate: the shaders cannot be unit tested, but they mirror these functions, and
 * the pointer mapping (hotspots must still hit through the curved glass) runs in plain
 * JavaScript. The constants here and in crt-shaders.js must stay identical.
 */

/** The page as the tube sees it: 40 x 24 cells of 12 x 10 pixels shown on a 4:3 screen. */
export const TUBE_ASPECT = 4 / 3;

/**
 * Luma and color difference, the way a PAL set splits the composite signal.
 *
 * @param {number} r 0..1
 * @param {number} g 0..1
 * @param {number} b 0..1
 * @returns {[number, number, number]} y, u, v
 */
export function rgbToYuv(r, g, b) {
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  return [y, (b - y) * 0.492, (r - y) * 0.877];
}

/**
 * @param {number} y
 * @param {number} u
 * @param {number} v
 * @returns {[number, number, number]} r, g, b
 */
export function yuvToRgb(y, u, v) {
  const b = y + u / 0.492;
  const r = y + v / 0.877;
  const g = (y - 0.299 * r - 0.114 * b) / 0.587;
  return [r, g, b];
}

/**
 * Gaussian low-pass taps, normalized to sum 1. A set cannot carry as much bandwidth for the
 * color as for the brightness, which is why composite colors bleed to the right.
 *
 * @param {number} sigma in source pixels; 0 gives the identity kernel
 * @param {number} [radius] taps on each side of the center
 * @returns {number[]} 2 * radius + 1 weights
 */
export function lowPassKernel(sigma, radius = 4) {
  const w = [];
  let sum = 0;
  for (let i = -radius; i <= radius; i++) {
    const v = sigma <= 0 ? (i === 0 ? 1 : 0) : Math.exp(-(i * i) / (2 * sigma * sigma));
    w.push(v);
    sum += v;
  }
  return w.map((v) => v / sum);
}

/**
 * From a point on the glass to the point of the picture shown there. Both are in [-1, 1]
 * with y pointing down; k > 0 bulges the picture outward like a tube face does, the
 * corners of the picture then fall outside the glass.
 *
 * @param {number} px
 * @param {number} py
 * @param {number} k curvature
 * @returns {[number, number]}
 */
export function barrel(px, py, k) {
  return [px * (1 + k * py * py), py * (1 + k * px * px)];
}

/**
 * Inverse of barrel(), by fixed-point iteration (k is small, it converges in a few steps).
 *
 * @param {number} qx
 * @param {number} qy
 * @param {number} k
 * @returns {[number, number]}
 */
export function inverseBarrel(qx, qy, k) {
  let px = qx;
  let py = qy;
  for (let i = 0; i < 24; i++) {
    px = qx / (1 + k * py * py);
    py = qy / (1 + k * px * px);
  }
  return [px, py];
}

/**
 * @typedef {object} Rect
 * @property {number} x
 * @property {number} y
 * @property {number} w
 * @property {number} h
 */

/**
 * @typedef {object} TubeLayout
 * @property {Rect} scr the glass, always 4:3
 * @property {Rect} dev the glass plus the bezel around it
 */

/**
 * Fit a 4:3 glass with a bezel into a canvas, centered; the rest stays black.
 *
 * @param {number} width canvas pixels
 * @param {number} height canvas pixels
 * @param {number} bezel bezel width as a fraction of the glass height, 0 for none
 * @returns {TubeLayout}
 */
export function layoutTube(width, height, bezel) {
  const m = bezel;
  const devW = TUBE_ASPECT + 2 * m;
  const devH = 1 + 2 * m;
  const s = Math.min(width / devW, height / devH);
  const dev = { x: (width - devW * s) / 2, y: (height - devH * s) / 2, w: devW * s, h: devH * s };
  const scr = { x: dev.x + m * s, y: dev.y + m * s, w: TUBE_ASPECT * s, h: s };
  return { scr, dev };
}

/**
 * Which point of the page is under a point of the canvas, so clicks and hovers land on the
 * right hotspot although the picture is bent.
 *
 * @param {number} x canvas pixels from the left
 * @param {number} y canvas pixels from the top
 * @param {TubeLayout} layout
 * @param {number} k curvature
 * @returns {{u: number, v: number} | null} 0..1 across the page, null off the picture
 */
export function canvasToPage(x, y, layout, k) {
  const { scr } = layout;
  const px = ((x - scr.x) / scr.w) * 2 - 1;
  const py = ((y - scr.y) / scr.h) * 2 - 1;
  if (Math.abs(px) > 1 || Math.abs(py) > 1) {
    return null;
  }
  const [qx, qy] = barrel(px, py, k);
  if (Math.abs(qx) > 1 || Math.abs(qy) > 1) {
    return null;
  }
  return { u: qx * 0.5 + 0.5, v: qy * 0.5 + 0.5 };
}

/**
 * @typedef {object} CrtParams
 * @property {number} signal 0 RGB, 1 composite, 2 antenna
 * @property {number} chromaSigma color low-pass in source pixels
 * @property {number} lumaSigma brightness low-pass in source pixels
 * @property {number} ghost strength of the delayed echo (antenna)
 * @property {number} jitter horizontal sync jitter in source pixels
 * @property {number} persistence phosphor decay per 60 Hz frame, 0 off
 * @property {number} curvature barrel k
 * @property {number} corner rounded corner radius in picture units (picture is 2 wide)
 * @property {number} aberration chromatic aberration toward the edges
 * @property {number} scanlines 0 none, 1 full beam profile
 * @property {number} beamMin beam sigma in rows for dark pixels
 * @property {number} beamMax beam sigma in rows for bright pixels
 * @property {number} mask 0 none, 1 aperture grille, 2 shadow mask
 * @property {number} maskStrength
 * @property {number} bloom
 * @property {number} noise
 * @property {number} flicker
 * @property {number} vignette
 * @property {number} bezel bezel width as a fraction of the glass height
 * @property {number} gloss
 * @property {number} brightness
 */

/** What every effect is at strength 0: the page as it is. */
/** @type {CrtParams} */
export const NEUTRAL = {
  signal: 0, chromaSigma: 0, lumaSigma: 0, ghost: 0, jitter: 0, persistence: 0,
  curvature: 0, corner: 0, aberration: 0, scanlines: 0, beamMin: 0.3, beamMax: 0.45,
  mask: 0, maskStrength: 0, bloom: 0, noise: 0, flicker: 0, vignette: 0, bezel: 0,
  gloss: 0, brightness: 1,
};

/**
 * @typedef {object} CrtPreset
 * @property {string} id
 * @property {string} labelKey i18n key under display.preset.*
 * @property {CrtParams | null} params null for the plain, exact picture
 */

/** @type {CrtPreset[]} */
export const PRESETS = [
  { id: 'sharp', labelKey: 'display.preset.sharp', params: null },
  {
    id: 'rgb-monitor', labelKey: 'display.preset.rgbMonitor',
    params: {
      ...NEUTRAL, curvature: 0.017, corner: 0.035, aberration: 0.002, scanlines: 0.75,
      beamMin: 0.26, beamMax: 0.42, mask: 1, maskStrength: 0.3, bloom: 0.25, noise: 0.008,
      vignette: 0.25, gloss: 0.03, brightness: 1.06,
    },
  },
  {
    id: 'tv-scart', labelKey: 'display.preset.tvScart',
    params: {
      ...NEUTRAL, persistence: 0.35, curvature: 0.023, corner: 0.06, aberration: 0.003,
      scanlines: 0.8, beamMin: 0.27, beamMax: 0.44, mask: 2, maskStrength: 0.35, bloom: 0.4,
      noise: 0.015, flicker: 0.012, vignette: 0.35, bezel: 0.045, gloss: 0.07, brightness: 1.1,
    },
  },
  {
    id: 'tv-composite', labelKey: 'display.preset.tvComposite',
    params: {
      ...NEUTRAL, signal: 1, chromaSigma: 1.3, lumaSigma: 0.45, persistence: 0.4,
      curvature: 0.027, corner: 0.06, aberration: 0.004, scanlines: 0.8, beamMin: 0.27,
      beamMax: 0.45, mask: 2, maskStrength: 0.35, bloom: 0.45, noise: 0.025, flicker: 0.015,
      jitter: 0.12, vignette: 0.38, bezel: 0.045, gloss: 0.07, brightness: 1.1,
    },
  },
  {
    id: 'tv-antenna', labelKey: 'display.preset.tvAntenna',
    params: {
      ...NEUTRAL, signal: 2, chromaSigma: 1.7, lumaSigma: 0.6, ghost: 0.2, persistence: 0.45,
      curvature: 0.03, corner: 0.065, aberration: 0.005, scanlines: 0.75, beamMin: 0.28,
      beamMax: 0.46, mask: 2, maskStrength: 0.35, bloom: 0.5, noise: 0.1, flicker: 0.03,
      jitter: 0.45, vignette: 0.42, bezel: 0.05, gloss: 0.08, brightness: 1.12,
    },
  },
  {
    id: 'tube-monitor', labelKey: 'display.preset.tubeMonitor',
    params: {
      ...NEUTRAL, signal: 1, chromaSigma: 0.8, lumaSigma: 0.35, persistence: 0.7,
      curvature: 0.053, corner: 0.09, aberration: 0.007, scanlines: 0.9, beamMin: 0.24,
      beamMax: 0.42, mask: 1, maskStrength: 0.2, bloom: 0.85, noise: 0.04, flicker: 0.05,
      jitter: 0.25, vignette: 0.6, bezel: 0.07, gloss: 0.18, brightness: 1.15,
    },
  },
];

/** The preset used when nothing else was chosen: a television on the composite input, the
 * way most people saw Btx at home. */
export const DEFAULT_PRESET = 'tv-composite';

/**
 * @param {string} id
 * @returns {CrtPreset | undefined}
 */
export function findPreset(id) {
  return PRESETS.find((p) => p.id === id);
}

/** Parameters that are switches, not amounts: they are taken from the preset as they are. */
const DISCRETE = new Set(['signal', 'mask']);

/**
 * The parameters of a preset at a given strength: every amount is blended from NEUTRAL, the
 * switches (signal type, mask type) stay. Strength 0 and the plain preset give null.
 *
 * @param {string} presetId
 * @param {number} strength 0..1
 * @returns {CrtParams | null}
 */
export function resolveParams(presetId, strength) {
  const preset = findPreset(presetId);
  const s = Math.max(0, Math.min(1, strength));
  if (!preset || !preset.params || s === 0) {
    return null;
  }
  /** @type {Record<string, number>} */
  const out = {};
  const target = /** @type {Record<string, number>} */ (/** @type {unknown} */ (preset.params));
  const base = /** @type {Record<string, number>} */ (/** @type {unknown} */ (NEUTRAL));
  for (const key of Object.keys(target)) {
    out[key] = DISCRETE.has(key) ? target[key] : base[key] + (target[key] - base[key]) * s;
  }
  // The beam widths are not effects that fade out; keep them in a sensible range.
  out.beamMin = target.beamMin;
  out.beamMax = target.beamMax;
  return /** @type {CrtParams} */ (/** @type {unknown} */ (out));
}

/**
 * Frames the phosphor needs until the last picture has faded below one level of 8 bits.
 *
 * @param {number} decay per 60 Hz frame
 * @returns {number}
 */
export function settleFrames(decay) {
  if (decay <= 0) {
    return 0;
  }
  return Math.ceil(Math.log(1 / 255) / Math.log(Math.min(decay, 0.99))) + 2;
}
