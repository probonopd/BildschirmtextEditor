/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// No real BTL file is known to survive, so the byte positions are checked against the field
// list of retrotex's sk-layout.txt directly (offsets written out here, not taken from
// core/io/btl.js), and everything else by exporting and importing again.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProject, addPage, choiceKeys, validateProject } from '../../core/project.js';
import { menuPage, textPage } from '../../core/templates.js';
import { createDocument } from '../../core/document.js';
import { applyOp } from '../../core/edit.js';
import { firstDifference } from '../../core/screen.js';
import { exportBtl, importBtl, encodePageNumber, decodePageNumber, btlPageProblem, BTL_CAPACITY } from '../../core/io/btl.js';

const RECORD = 0x800;
const HEADER = 0x4000;
const word = (/** @type {Uint8Array} */ b, /** @type {number} */ at) => b[at] | (b[at + 1] << 8);
const flag = (/** @type {Uint8Array} */ b, /** @type {number} */ at, /** @type {number} */ bit) => (b[at] & (0x80 >> bit)) !== 0;

function smallProject() {
  const project = createProject({ name: 'Stadtwerke', base: '7777', publisherName: 'Stadtwerke Ulm', publisherColor: 3 });
  const items = [
    { key: '1', label: 'Nachrichten', target: '77771a' },
    { key: '2', label: 'Mehr', target: '7777b' },
  ];
  project.pages['7777a'] = { title: 'Start', doc: menuPage({ title: 'Stadtwerke Ulm', items }) };
  addPage(project, '7777b', { title: 'Mehr' });
  addPage(project, '77771a', { title: 'Nachrichten' });
  project.pages['77771a'].doc = textPage({ title: 'Nachrichten', text: 'Heute in Ulm: alles ruhig.' });
  applyOp(project.pages['77771a'].doc, { type: 'meta', patch: { links: { 0: '7777a' } } });
  return project;
}

/**
 * @param {Uint8Array} file
 * @param {string} id
 */
function recordOf(file, id) {
  for (let at = HEADER; at < file.length; at += RECORD) {
    const r = file.subarray(at, at + RECORD);
    if (decodePageNumber(r, 1) === id) {
      return r;
    }
  }
  throw new Error(`no record ${id}`);
}

test('page numbers are BCD+: digit + 1 per nibble, the sheet letter in the ninth byte', () => {
  assert.deepEqual(encodePageNumber('77771b'), [0x88, 0x88, 0x20, 0, 0, 0, 0, 0, 2]);
  assert.equal(decodePageNumber(Uint8Array.from(encodePageNumber('1983507d')), 0), '1983507d');
  assert.equal(decodePageNumber(new Uint8Array(9), 0), null);
});

test('file: 16 KB header with the BCD date at 0x30, then one 2 KB record per page', () => {
  const file = exportBtl(smallProject(), { date: new Date(1988, 4, 17) });
  assert.equal((file.length - HEADER) % RECORD, 0);
  assert.deepEqual([...file.subarray(0x30, 0x33)], [0x88, 0x05, 0x17]);
  // Three pages and one decoder definition page for the telephone icon they share.
  assert.equal((file.length - HEADER) / RECORD, 4);
});

test('record fields sit where sk-layout.txt puts them', () => {
  const file = exportBtl(smallProject());
  const r = recordOf(file, '7777a');
  assert.equal(word(r, 18), 24, 'SKOANZBZ rows');
  assert.equal(r[80], 4, 'SKOSZEST digits of the provider number');
  assert.ok(flag(r, 34, 0), 'SKOISEIT information page');
  assert.ok(flag(r, 28, 0), 'SKOACODV build code present');
  assert.ok(flag(r, 28, 3), 'SKOAWMDA choices present');
  assert.ok(flag(r, 30, 7), 'SKOQSAM2 choices with sheet letter');
  assert.ok(flag(r, 27, 2), 'SKOVBLAT: sheet b follows');
  assert.ok(!flag(r, 27, 0), 'one-digit choices');
  assert.equal(r[135] >> 4, 3, 'SKOFAZE1 foreground = publisher color');
  // SKOHQPT1/SKOHQLE1: row 1 holds the publisher name.
  const name = r.subarray(word(r, 136), word(r, 136) + word(r, 138));
  assert.equal(new TextDecoder().decode(name), 'Stadtwerke Ulm');
  // SKOAMPTR/SKOAMLEN: index table for # 0 1-9, then 10-byte slots (region, BCD+ target).
  const am = r.subarray(word(r, 126), word(r, 126) + word(r, 128));
  assert.equal(am[0], 11);
  const slotOf = (/** @type {number} */ i) => am[2 + i];
  const target = (/** @type {number} */ slot) => decodePageNumber(am, 2 + am[0] + (slot - 1) * 10 + 1);
  assert.equal(target(slotOf(2)), '77771a', 'key 1');
  assert.equal(target(slotOf(3)), '7777b', 'key 2');
  assert.equal(target(slotOf(0)), '7777b', "'#' to the next sheet, written down");
  assert.ok(word(r, 154) >= 206 && word(r, 156) > 0, 'SKOACPTR/SKOACLEN behind the 206-byte header');
  assert.ok(word(r, 16) <= RECORD, 'SKOLANGE');
});

test('export and import give back the same pages, choices and provider', () => {
  const project = smallProject();
  const { project: back, warnings } = importBtl(exportBtl(project));
  assert.deepEqual(warnings, []);
  assert.equal(back.base, '7777');
  assert.deepEqual(back.publisher, { name: 'Stadtwerke Ulm', color: 3 });
  assert.equal(back.start, '7777a');
  for (const [id, page] of Object.entries(project.pages)) {
    assert.equal(firstDifference(page.doc, back.pages[id].doc), null, id);
  }
  assert.deepEqual(back.pages['7777a'].doc.meta.links, { 1: '77771a', 2: '7777b', '#': '7777b' });
});

/**
 * A page full of different custom characters.
 * @param {number} bits
 */
function drcsPage(bits) {
  const doc = createDocument();
  applyOp(doc, { type: 'drcsFormat', key: '1/40', width: 12, height: 10, bits });
  /** @type {any[]} */
  const changes = [];
  for (let code = 0x21; code <= 0x7e; code++) {
    const pixels = Array.from({ length: 10 }, (_, y) => Array.from({ length: 12 }, (_, x) => (x * 3 + y * 5 + code) % (1 << bits)));
    applyOp(doc, { type: 'drcsGlyph', key: '1/40', code, glyph: { width: 12, height: 10, bits, pixels } });
    const i = code - 0x21;
    changes.push({ row: 8 + Math.floor(i / 40), col: i % 40, glyph: { set: 'drcs', code, drcs: '1/40' }, attr: {} });
  }
  applyOp(doc, { type: 'cells', changes });
  return doc;
}

test('custom characters go into decoder definition pages, split between characters', () => {
  const project = smallProject();
  const doc = drcsPage(2);
  project.pages['77771a'].doc = doc;
  const file = exportBtl(project);
  const r = recordOf(file, '77771a');
  const refs = [95, 105, 115].map((at) => decodePageNumber(r, at)).filter(Boolean);
  assert.ok(refs.length >= 2, `split into ${refs.length} decoder pages`);
  assert.ok(refs.every((id) => /^777799\da$/.test(String(id))));
  const { project: back } = importBtl(file);
  assert.equal(firstDifference(doc, back.pages['77771a'].doc), null);
  assert.ok(!Object.keys(back.pages).some((id) => id.startsWith('777799')), 'decoder pages are not pages of the project');
});

test('more custom character data than three decoder definition pages hold is refused', () => {
  assert.match(String(btlPageProblem(drcsPage(4), { name: 'X', color: 7 }, '7777')), /needs \d decoder definition pages .* BTL allows 3/);
});

test('a page mixing 1-9 with 10-99 is refused, and the project warns about it', () => {
  const project = smallProject();
  applyOp(project.pages['7777a'].doc, { type: 'meta', patch: { links: { 1: '77771a', 10: '7777b' } } });
  assert.throws(() => exportBtl(project), /7777a mixes one-digit .* and two-digit choices/);
  assert.ok(validateProject(project).some((i) => i.code === 'mixed-choices' && i.page === '7777a'));
});

test('two-digit menus: choiceKeys numbers from 10 when more than nine entries', () => {
  assert.deepEqual(choiceKeys(3), ['1', '2', '3']);
  assert.deepEqual(choiceKeys(11).slice(0, 2), ['10', '11']);
  assert.equal(choiceKeys(11).at(-1), '20');
  const project = smallProject();
  const links = Object.fromEntries(choiceKeys(12).map((k) => [k, '77771a']));
  applyOp(project.pages['7777a'].doc, { type: 'meta', patch: { links } });
  const r = recordOf(exportBtl(project), '7777a');
  assert.ok(flag(r, 27, 0), 'SKOWM2ST two-digit choices');
  assert.deepEqual(Object.keys(importBtl(exportBtl(project)).project.pages['7777a'].doc.meta.links).sort(), [...choiceKeys(12), '#'].sort());
});

test('a page whose build code does not fit a record is named', () => {
  const doc = createDocument();
  /** @type {any[]} */
  const changes = [];
  for (let row = 1; row < 23; row++) {
    for (let col = 0; col < 40; col++) {
      changes.push({ row, col, glyph: { set: 'primary', code: 0x41 + ((row * 7 + col) % 26) }, attr: { fg: (row + col) % 8, bg: (row * col) % 8 } });
    }
  }
  applyOp(doc, { type: 'cells', changes });
  assert.match(String(btlPageProblem(doc, { name: 'X', color: 7 }, '7777')), new RegExp(`room for ${BTL_CAPACITY}`));
});

test('import refuses what is not a BTL file', () => {
  assert.throws(() => importBtl(new Uint8Array(1000)), /not a BTL file/);
});
