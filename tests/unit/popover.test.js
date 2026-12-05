/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placePopover, placeDrawer } from '../../ui/popover.js';
import { countProblems } from '../../ui/editor/problems.js';

const WIN = { width: 1280, height: 800 };
/** @param {number} left @param {number} top @param {number} w @param {number} h */
const box = (left, top, w = 80, h = 28) => ({ left, top, right: left + w, bottom: top + h });

test('a popover opens below its button, left-aligned with it', () => {
  const spot = placePopover(box(100, 100), { width: 360, height: 300 }, WIN);
  assert.equal(spot.left, 100);
  assert.equal(spot.top, 100 + 28 + 4);
});

test('a popover near the right edge is moved left so that it stays in the window', () => {
  const spot = placePopover(box(1200, 100), { width: 360, height: 200 }, WIN);
  assert.equal(spot.left, 1280 - 360 - 8);
});

test('where there is more room above the button, the popover opens above it', () => {
  const spot = placePopover(box(100, 700), { width: 300, height: 200 }, WIN);
  assert.equal(spot.top, 700 - 4 - 200);
});

test('a popover taller than the room gets a maximum height and stays on screen', () => {
  const spot = placePopover(box(100, 60), { width: 340, height: 2000 }, WIN, 774);
  assert.ok(spot.top >= 8);
  assert.ok(spot.top + spot.maxHeight <= 774);
  assert.ok(spot.maxHeight > 400);
});

test('the bottom bar limits how far a popover reaches', () => {
  const spot = placePopover(box(100, 100), { width: 300, height: 700 }, WIN, 500);
  assert.ok(spot.top + spot.maxHeight <= 500);
});

test('the drawer starts below the toolbar and fills the height down to the bottom bar', () => {
  const spot = placeDrawer(box(14, 90), 774);
  assert.equal(spot.left, 8);
  assert.equal(spot.top, 90 + 28 + 4);
  assert.equal(spot.maxHeight, 774 - spot.top - 8);
});

test('problems are counted as errors and warnings', () => {
  const problems = /** @type {any[]} */ ([{ severity: 'error' }, { severity: 'warning' }, { severity: 'warning' }]);
  assert.deepEqual(countProblems(problems), { count: 3, errors: 1, warnings: 2 });
  assert.deepEqual(countProblems([]), { count: 0, errors: 0, warnings: 0 });
});
