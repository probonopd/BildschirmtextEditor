/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { effectivePreset, loadDisplayChoice, saveDisplayChoice } from '../../ui/crt/display-choice.js';

test('editing modes always show the exact pixels, whatever was chosen', () => {
  assert.equal(effectivePreset('edit', 'tv-antenna'), 'sharp');
  assert.equal(effectivePreset('bytes', 'tv-scart'), 'sharp');
});

test('defaults: a television on the composite input in View and Browse, the choice wins in both', () => {
  assert.equal(effectivePreset('view', null), 'tv-composite');
  assert.equal(effectivePreset('browse', null), 'tv-composite');
  assert.equal(effectivePreset('view', 'rgb-monitor'), 'rgb-monitor');
  assert.equal(effectivePreset('browse', 'sharp'), 'sharp');
  assert.equal(effectivePreset('browse', 'no-such-preset'), 'tv-composite');
});

test('without browser storage the choice falls back and saving does not throw', () => {
  assert.deepEqual(loadDisplayChoice(), { preset: null, strength: 100 });
  saveDisplayChoice('tv-scart', 50);
});
