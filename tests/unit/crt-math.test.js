/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  rgbToYuv, yuvToRgb, lowPassKernel, barrel, inverseBarrel, layoutTube, canvasToPage,
  PRESETS, resolveParams, NEUTRAL, settleFrames, TUBE_ASPECT,
} from '../../ui/crt/crt-math.js';

/** @param {number[]} a @param {number[]} b */
function near(a, b, eps = 1e-9) {
  a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < eps, `${a} vs ${b}`));
}

test('YUV conversion round-trips and gray has no color difference', () => {
  for (const c of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.2, 0.7, 0.4], [1, 1, 1]]) {
    near(yuvToRgb(...rgbToYuv(c[0], c[1], c[2])), c);
  }
  const [y, u, v] = rgbToYuv(0.5, 0.5, 0.5);
  near([y, u, v], [0.5, 0, 0]);
});

test('low-pass kernel sums to 1, is symmetric and widens with sigma', () => {
  const k = lowPassKernel(1.3);
  assert.equal(k.length, 9);
  assert.ok(Math.abs(k.reduce((a, b) => a + b, 0) - 1) < 1e-12);
  near(k, [...k].reverse());
  assert.ok(lowPassKernel(2)[0] > lowPassKernel(1)[0]);
  near(lowPassKernel(0, 2), [0, 0, 1, 0, 0]);
});

test('barrel is the identity without curvature and inverseBarrel undoes it', () => {
  near(barrel(0.3, -0.7, 0), [0.3, -0.7]);
  const [qx, qy] = barrel(0.8, 0.6, 0.2);
  assert.ok(qx > 0.8 && qy > 0.6);
  near(inverseBarrel(qx, qy, 0.2), [0.8, 0.6], 1e-9);
});

test('layout keeps 4:3 and centers the glass with its bezel', () => {
  const l = layoutTube(1000, 600, 0.05);
  assert.ok(Math.abs(l.scr.w / l.scr.h - TUBE_ASPECT) < 1e-9);
  assert.ok(l.dev.w > l.scr.w && l.dev.h > l.scr.h);
  assert.ok(Math.abs((l.dev.x + l.dev.w / 2) - 500) < 1e-9);
  assert.ok(l.dev.x >= 0 && l.dev.y >= -1e-9 && l.dev.y + l.dev.h <= 600 + 1e-9);
  const plain = layoutTube(1200, 600, 0);
  near([plain.scr.x, plain.scr.w], [200, 800]);
});

test('pointer mapping: center is the page center, curved corners fall off the picture', () => {
  const l = layoutTube(800, 600, 0);
  const c = canvasToPage(400, 300, l, 0.2);
  near([c?.u ?? -1, c?.v ?? -1], [0.5, 0.5]);
  assert.equal(canvasToPage(1, 1, l, 0.2), null);
  assert.equal(canvasToPage(-5, 300, l, 0), null);
  // Without curvature the glass edge midpoint maps straight to the page edge.
  const e = canvasToPage(799, 300, l, 0);
  assert.ok(e && e.u > 0.99);
});

test('presets: plain one has no parameters, strength 0 is plain, strength scales amounts', () => {
  assert.equal(PRESETS[0].params, null);
  assert.equal(resolveParams('sharp', 1), null);
  assert.equal(resolveParams('tv-scart', 0), null);
  assert.equal(resolveParams('nope', 1), null);
  const full = resolveParams('tv-antenna', 1);
  const half = resolveParams('tv-antenna', 0.5);
  assert.ok(full && half);
  assert.equal(full.signal, 2);
  assert.equal(half.signal, 2);
  assert.ok(Math.abs(half.curvature - full.curvature / 2) < 1e-12);
  assert.equal(NEUTRAL.curvature, 0);
  const ids = PRESETS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const p of PRESETS) {
    assert.match(p.labelKey, /^display\.preset\./);
  }
});

test('phosphor settle time grows with the decay', () => {
  assert.equal(settleFrames(0), 0);
  assert.ok(settleFrames(0.8) > settleFrames(0.4));
  assert.ok(settleFrames(0.99) < 2000);
});
