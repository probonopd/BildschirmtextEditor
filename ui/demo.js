/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file A small page written for this project (in German like all Btx pages, with texts that need no
 * accented characters, because the bytes are written by hand here). It is shown when nothing else is loaded, so
 * the viewer is useful offline and without any third-party content.
 */

import { pageText } from './i18n.js';

const ESC = 0x1b;
const US = 0x1f;

/**
 * @param {string} s
 * @returns {number[]}
 */
const text = (s) => Array.from(s, (ch) => ch.charCodeAt(0));
/** 7-bit form of a C1 attribute code (0x80-0x9F). @param {number} c */
const c1 = (c) => [ESC, c - 0x40];
/** Active position, 1-based. @param {number} row @param {number} col */
const at = (row, col) => [US, 0x40 + row, 0x40 + col];

/** Serial attribute codes. */
const COLOR = { red: 0x81, green: 0x82, yellow: 0x83, blue: 0x84, magenta: 0x85, cyan: 0x86, white: 0x87 };

export const DEMO_NAME = 'demo.cept';

/** @returns {Uint8Array} */
export function demoStream() {
  return Uint8Array.from([
    0x14, 0x0c,
    ...at(1, 1), ...c1(COLOR.yellow), ...c1(0x8d), ...text('Bildschirmtext'),
    ...at(3, 1), ...c1(COLOR.white), ...text(pageText('viewer.demo.traceable')),
    ...at(5, 1), ...c1(COLOR.cyan), ...text(pageText('viewer.demo.hover')), ...c1(COLOR.green), ...text(pageText('viewer.demo.which')),
    ...at(7, 1), ...c1(COLOR.red), ...c1(0x88), ...text(pageText('viewer.demo.flashing')), ...c1(0x89), ...c1(COLOR.white), ...text(pageText('viewer.demo.steady')),
    // the attribute cell itself is double wide and hides the next cell, hence the extra space
    ...at(9, 1), ...c1(COLOR.magenta), ...c1(0x8f), ...text(pageText('viewer.demo.big')),
    ...at(12, 1), ...c1(COLOR.white), ...text(pageText('viewer.demo.concealed')), ...c1(COLOR.yellow), ...c1(0x98), ...text(pageText('viewer.demo.secret')),
    ...at(14, 1), ...c1(COLOR.cyan), ...text(pageText('viewer.demo.step')),
    ...at(16, 1), ...c1(COLOR.white), ...text(pageText('viewer.demo.open1')),
    ...at(17, 1), ...text(pageText('viewer.demo.open2')),
  ]);
}
