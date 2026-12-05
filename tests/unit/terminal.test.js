/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// Behavior of the terminal model, one test per rule of the format. Each test names the
// section of docs/cept-reference.md it checks.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decode } from '../../core/decode.js';

/** @param {string} hex */
function run(hex) {
  const bytes = hex.trim().split(/\s+/).map((h) => parseInt(h, 16));
  return decode(bytes).state;
}

/** @param {import('../../core/types').TerminalState} s @param {number} r */
function rowText(s, r) {
  return s.cells[r].map((c) => String.fromCharCode(c.glyph.code)).join('').trimEnd();
}

test('APA positions 1-based; text goes where the cursor is (3.1)', () => {
  const s = run('1f 43 45 41 42');
  assert.equal(rowText(s, 2), '    AB');
});

test('writing past the last column wraps to the next row (3.1)', () => {
  const s = run('1f 41 68 41 42');
  assert.equal(s.cells[0][39].glyph.code, 0x41);
  assert.equal(s.cells[1][0].glyph.code, 0x42);
});

test('RPT repeats the previous character (3.1)', () => {
  const s = run('41 12 43');
  assert.equal(rowText(s, 0), 'AAAA');
});

test('serial color control takes a cell and applies from that cell on (3.2.1)', () => {
  // serial mode is the default after power on
  const s = run('41 81 42 43');
  assert.equal(rowText(s, 0), 'A BC');
  assert.equal(s.cells[0][0].attr.fg, 7);
  assert.equal(s.cells[0][1].attr.fg, 1, 'the control cell itself is red (set-at)');
  assert.equal(s.cells[0][2].attr.fg, 1);
  assert.equal(s.cells[1][0].attr.fg, 7, 'serial attributes end with the row');
});

test('a later serial control left of existing text recolors it up to the next marker (3.2)', () => {
  const s = run('1f 41 45 82 41 42 1f 41 41 81');
  assert.equal(s.cells[0][1].attr.fg, 1);
  assert.equal(s.cells[0][4].attr.fg, 2, 'stops at the green marker');
  assert.equal(s.cells[0][5].attr.fg, 2);
});

test('parallel attributes do not take a cell and travel with the cursor (3.2)', () => {
  const s = run('1b 22 41 81 41 42 0d 0a 43');
  assert.equal(rowText(s, 0), 'AB');
  assert.equal(s.cells[0][0].attr.fg, 1);
  assert.equal(s.cells[1][0].attr.fg, 1, 'still red on the next row');
});

test('APA resets parallel attributes (3.1, Table 2)', () => {
  const s = run('1b 22 41 81 1f 42 41 41');
  assert.equal(s.cells[1][0].attr.fg, 7);
});

test('parallel double height grows upward, serial grows downward (3.3)', () => {
  const p = run('1b 22 41 1f 45 41 8d 41');
  assert.equal(p.cells[3][0].glyph.code, 0x41, 'origin is the row above the cursor');
  assert.equal(p.cells[3][0].attr.size, 'dh');
  const s = run('1f 45 41 8d 41');
  assert.equal(s.cells[4][1].glyph.code, 0x41, 'serial: written on the cursor row');
  assert.equal(s.cells[4][1].attr.size, 'dh');
});

test('double width advances the cursor by two (3.3)', () => {
  const s = run('1b 22 41 8e 41 42');
  assert.equal(s.cells[0][0].glyph.code, 0x41);
  assert.equal(s.cells[0][2].glyph.code, 0x42);
});

test('a G2 diacritic combines with the next letter in one cell (4.3)', () => {
  const s = run('c8 61 62');
  assert.equal(s.cells[0][0].glyph.code, 0x61);
  assert.equal(s.cells[0][0].glyph.diacritic, 0x48);
  assert.equal(s.cells[0][1].glyph.code, 0x62);
});

test('G2 4/0, the diaeresis with acute accent, is a diacritic too (3.4.2, as XCept)', () => {
  const s = run('19 40 61 41');
  assert.equal(s.cells[0][0].glyph.code, 0x61);
  assert.equal(s.cells[0][0].glyph.diacritic, 0x40);
  assert.equal(s.cells[0][1].glyph.code, 0x41);
});

test('SS2 shows one character from G2 (2.5)', () => {
  const s = run('19 23 41');
  assert.equal(s.cells[0][0].glyph.set, 'supplementary');
  assert.equal(s.cells[0][1].glyph.set, 'primary');
});

test('serial mosaic color enters the L set until the end of the row (2.5, 4.5)', () => {
  const s = run('91 21 41 0d 0a 21');
  assert.deepEqual(s.cells[0][1].glyph, { set: 'mosaic2', code: 0x21 });
  assert.deepEqual(s.cells[0][2].glyph, { set: 'primary', code: 0x41 }, 'columns 4-5 of L are capitals');
  assert.deepEqual(s.cells[1][0].glyph, { set: 'primary', code: 0x21 }, 'new row: back to G0');
});

test('CS clears the screen but keeps the full-screen background (6.2)', () => {
  const s = run('1b 23 20 54 41 0c');
  assert.equal(s.cells[0][0].glyph.code, 0x20);
  assert.equal(s.screenBg, 4);
});

test('CAN blanks to the end of the row (3.1)', () => {
  const s = run('41 42 43 08 08 18');
  assert.equal(rowText(s, 0), 'A');
});

test('a format unit of the same size keeps the screen (3.9.1, observed in real decoders)', () => {
  const s = run('41 1f 2d 1f 41 42 42');
  assert.equal(rowText(s, 0), 'AB');
});

test('data after a non-text unit is ignored until the next US (1.2)', () => {
  const s = run('1f 26 20 41 42 1f 41 41 43');
  assert.equal(rowText(s, 0), 'C');
});

test('color definition sets entries 16-31 with 4 bits per channel (3.9.7)', () => {
  // entry 19 := R=F, G=D, B=0, the example from the community documentation
  const s = run('1f 26 20 1f 26 31 39 76 66');
  assert.deepEqual(s.colorMap[19], [255, 221, 0]);
});

test('color definitions of entries 0-15 are ignored in Profile 1 (5.2)', () => {
  const s = run('1f 26 20 1f 26 31 7f 7f');
  assert.deepEqual(s.colorMap[1], [255, 0, 0]);
});

test('DRCS: a 12x10 one-bit character from D bytes and S commands (3.9.6)', () => {
  // header: delete set, 12x10, 1 bit; pattern at 0x21: row of ones, then fill with zeros
  const s = run('1f 23 20 28 20 40 47 41 1f 23 21 30 2d 20');
  const g = s.drcs['1/40'].glyphs[0x21];
  assert.deepEqual(g.pixels[0], new Array(12).fill(1));
  assert.deepEqual(g.pixels[1], new Array(12).fill(0));
});

test('DRCS with 24-bit rows take two code positions (observed in real decoders)', () => {
  // 12x10, 4 colors: two planes per character; the second character lands on 0x23
  const s = run('1f 23 20 28 20 40 47 42 1f 23 21 30 2d 20 31 20 30 2c 2d 20 31 20');
  assert.ok(s.drcs['1/40'].glyphs[0x21]);
  assert.ok(s.drcs['1/40'].glyphs[0x23]);
  assert.equal(s.drcs['1/40'].glyphs[0x22], undefined);
});

test('service break writes to its row and returns at the next US (3.9.2)', () => {
  const s = run('1f 41 41 41 1f 2f 40 58 42 1f 2f 4f 43');
  assert.equal(s.cells[23][0].glyph.code, 0x42);
  assert.equal(rowText(s, 0), 'AC', 'cursor restored after the break');
});

test('full row background goes to the row, not to the cells (3.2)', () => {
  const s = run('1f 43 41 1b 23 21 51');
  assert.equal(s.rowBg[2], 1);
  assert.equal(s.cells[2][0].attr.bg, 8);
});

test('DEL with the mosaic set invoked is a solid block (3.1)', () => {
  const s = run('0e 7f');
  assert.deepEqual(s.cells[0][0].glyph, { set: 'mosaic2', code: 0x5f });
});
