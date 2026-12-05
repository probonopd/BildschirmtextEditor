/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// The pure parts of the desktop feel: shortcut table, splitter limits, status bar text.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shortcutFor, shortcutLabel, SHORTCUTS } from '../../ui/shortcuts.js';
import { clampColumn, splitterKey, parseLayout, clampZoom, zoomByWheel, defaultTab, tabForKey, INSPECTOR_TABS, MIN_COLUMN, ZOOM_MAX, ZOOM_MIN } from '../../ui/layout-math.js';
import { statusFields } from '../../ui/statusbar.js';
import { placeMenu } from '../../ui/context-menu.js';
import { setLang } from '../../ui/i18n.js';

/** @param {string} key @param {Partial<{ctrlKey: boolean, metaKey: boolean, altKey: boolean, shiftKey: boolean}>} [mods] */
const key = (key, mods = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...mods });
const view = { mode: /** @type {const} */ ('view'), inField: false };

test('Ctrl+O, Ctrl+S, Ctrl+Shift+S and Ctrl+N map to their actions in every mode', () => {
  for (const mode of /** @type {const} */ (['browse', 'view', 'edit'])) {
    const ctx = { mode, inField: false };
    assert.equal(shortcutFor(key('o', { ctrlKey: true }), ctx)?.id, 'open');
    assert.equal(shortcutFor(key('s', { ctrlKey: true }), ctx)?.id, 'save');
    assert.equal(shortcutFor(key('S', { ctrlKey: true, shiftKey: true }), ctx)?.id, 'saveBytes');
    assert.equal(shortcutFor(key('n', { metaKey: true }), ctx)?.id, 'new');
  }
});

test('typing on the page is never a shortcut: digits, star, hash, F and Backspace', () => {
  for (const mode of /** @type {const} */ (['browse', 'view', 'edit'])) {
    for (const k of ['0', '1', '9', '*', '#', 'f', 'F', 'Backspace', 'Escape', 'z']) {
      assert.equal(shortcutFor(key(k), { mode, inField: false }), null, `${mode} ${k}`);
    }
  }
});

test('a text field keeps its Ctrl combinations but F1 still opens the help', () => {
  assert.equal(shortcutFor(key('s', { ctrlKey: true }), { mode: 'edit', inField: true }), null);
  assert.equal(shortcutFor(key('z', { ctrlKey: true }), { mode: 'edit', inField: true }), null);
  assert.equal(shortcutFor(key('F1'), { mode: 'edit', inField: true })?.id, 'docs');
});

test('undo and redo apply to View and Edit only, and Ctrl+Shift+Z is redo', () => {
  assert.equal(shortcutFor(key('z', { ctrlKey: true }), view)?.id, 'undo');
  assert.equal(shortcutFor(key('y', { ctrlKey: true }), view)?.id, 'redo');
  assert.equal(shortcutFor(key('Z', { ctrlKey: true, shiftKey: true }), { mode: 'edit', inField: false })?.id, 'redo');
  assert.equal(shortcutFor(key('z', { ctrlKey: true }), { mode: 'browse', inField: false }), null);
});

test('F11 is full screen in Browse and View, and the browser keeps it in Edit', () => {
  assert.equal(shortcutFor(key('F11'), view)?.id, 'fullscreen');
  assert.equal(shortcutFor(key('F11'), { mode: 'browse', inField: false })?.id, 'fullscreen');
  assert.equal(shortcutFor(key('F11'), { mode: 'edit', inField: false }), null);
});

test('Alt combinations and unknown Ctrl keys are left to the browser', () => {
  assert.equal(shortcutFor(key('s', { ctrlKey: true, altKey: true }), view), null);
  assert.equal(shortcutFor(key('p', { ctrlKey: true }), view), null);
  assert.equal(shortcutFor(key('s', { shiftKey: true }), view), null);
});

test('the labels name the modifiers in the language given', () => {
  assert.equal(shortcutLabel('save', { ctrl: 'Strg', shift: 'Umschalt' }), 'Strg+S');
  assert.equal(shortcutLabel('saveBytes', { ctrl: 'Ctrl', shift: 'Shift' }), 'Ctrl+Shift+S');
  assert.equal(shortcutLabel('docs', { ctrl: 'Ctrl', shift: 'Shift' }), 'F1');
  assert.ok(SHORTCUTS.every((s) => s.key === s.key.toLowerCase()));
});

test('a splitter stays between the minimum width and what the other columns leave', () => {
  assert.equal(clampColumn(50, 1200, 600), MIN_COLUMN);
  assert.equal(clampColumn(400, 1200, 600), 400);
  assert.equal(clampColumn(900, 1200, 600), 600);
  // A window too small for both limits keeps the minimum rather than a negative width.
  assert.equal(clampColumn(500, 300, 600), MIN_COLUMN);
  assert.equal(clampColumn(333.6, 1200, 600), 334);
});

test('splitter keys: arrows step, Shift steps further, Home and End go to the limits', () => {
  assert.equal(splitterKey('ArrowRight', false), 16);
  assert.equal(splitterKey('ArrowLeft', true), -64);
  assert.equal(splitterKey('Home', false), 'min');
  assert.equal(splitterKey('End', false), 'max');
  assert.equal(splitterKey('a', false), null);
});

test('a saved layout is read back per mode and anything odd is dropped', () => {
  const saved = JSON.stringify({ edit: { edit: 310, right: 500, tab: 'explain', open: { 'app.panel.colors': false } }, view: { right: 10, tab: 'nonsense' }, junk: 1, browse: 5 });
  assert.deepEqual(parseLayout(saved), { edit: { right: 500, tab: 'explain' }, view: {} });
  assert.deepEqual(parseLayout('not json'), {});
  assert.deepEqual(parseLayout(null), {});
});

test('the page zoom moves by tenths within its limits', () => {
  assert.equal(zoomByWheel(1, -100), 1.1);
  assert.equal(zoomByWheel(1, 100), 0.9);
  assert.equal(zoomByWheel(1, 0), 1);
  assert.equal(zoomByWheel(ZOOM_MAX, -1), ZOOM_MAX);
  assert.equal(clampZoom(0.01), ZOOM_MIN);
  assert.equal(zoomByWheel(1.1 + 0.1 + 0.1, -1), 1.4);
});

test('the status bar shows the fields that belong to the mode', () => {
  setLang('en');
  const base = { name: 'a.cept', pageId: null, cursor: null, hover: null, bytes: 120, bitRate: 1200, zoom: 1 };
  const ids = (/** @type {any} */ s) => statusFields({ ...base, ...s }).map((f) => f.id);
  assert.deepEqual(ids({ mode: 'view' }), ['mode', 'page', 'size']);
  assert.deepEqual(ids({ mode: 'view', hover: [2, 3] }), ['mode', 'page', 'position', 'size']);
  assert.deepEqual(ids({ mode: 'edit', cursor: [0, 0] }), ['mode', 'page', 'position', 'size']);
  assert.deepEqual(ids({ mode: 'browse', bitRate: 2400, pageId: '20a' }), ['mode', 'page', 'speed']);
  assert.ok(ids({ mode: 'view', zoom: 1.2 }).includes('zoom'));
  const size = statusFields({ ...base, mode: 'view' }).find((f) => f.id === 'size');
  // 120 bytes * 10 bits at 1200 bit/s
  assert.match(size?.text ?? '', /120 bytes, 1\.0 s at 1200 bit\/s/);
  assert.match(statusFields({ ...base, mode: 'edit', cursor: [4, 6] }).find((f) => f.id === 'position')?.text ?? '', /Row 5, column 7/);
});

test('a context menu opens inside the window', () => {
  assert.deepEqual(placeMenu(10, 20, 200, 100, 1280, 800), { left: 10, top: 20 });
  assert.deepEqual(placeMenu(1270, 790, 200, 100, 1280, 800), { left: 1076, top: 696 });
});

test('each mode starts with its own inspector tab and the arrow keys walk through all of them', () => {
  assert.equal(defaultTab('view'), 'bytes');
  assert.equal(defaultTab('edit'), 'cell');
  assert.deepEqual(INSPECTOR_TABS, ['bytes', 'explain', 'cell', 'decoder']);
  assert.equal(tabForKey('bytes', 'ArrowRight'), 'explain');
  assert.equal(tabForKey('decoder', 'ArrowRight'), 'bytes');
  assert.equal(tabForKey('bytes', 'ArrowLeft'), 'decoder');
  assert.equal(tabForKey('cell', 'Home'), 'bytes');
  assert.equal(tabForKey('cell', 'End'), 'decoder');
  assert.equal(tabForKey('cell', 'a'), null);
});
