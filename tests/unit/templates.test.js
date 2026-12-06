/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { menuPage, textPage, textPages, indexPage, projectIndex, TEXT_LINES } from '../../core/templates.js';
import { createProject, addPage } from '../../core/project.js';
import { encode } from '../../core/encoder.js';
import { decode } from '../../core/decode.js';
import { firstDifference, isBlank } from '../../core/screen.js';
import { glyphsToText } from '../../core/text.js';

/** @param {import('../../core/types').PageDocument} doc @param {number} row 1-based */
const rowText = (doc, row) => glyphsToText(doc.cells[row - 1].map((c) => c.glyph)).trimEnd();

/** The contract: the page encodes, and what a terminal shows is what the document says. */
/** @param {import('../../core/types').PageDocument} doc */
function roundtrips(doc) {
  const { bytes, problems } = encode(doc);
  assert.deepEqual(problems, []);
  assert.equal(firstDifference(doc, decode(bytes).state), null);
  for (const row of [0, 23]) {
    assert.ok(doc.cells[row].every((c) => isBlank(c.glyph)), `row ${row + 1} must stay free for the server`);
    assert.equal(doc.rowBg[row], null);
  }
}

const items = [
  { key: '1', label: 'Nachrichten', target: '77771a' },
  { key: '2', label: 'Veranstaltungen', target: '77772a' },
  { key: '3', label: 'Öffnungszeiten & Grüße', target: '77773a' },
];

test('menuPage: title bar, numbered choices, hints, links', () => {
  const doc = menuPage({ title: 'Stadtwerke Ulm', subtitle: 'Willkommen', logo: '*7777#', items });
  roundtrips(doc);
  // Telephone icon in the two rows of the title bar, aligned with the subtitle, a blank, then
  // the title in white double height.
  assert.equal(doc.cells[2][0].glyph.set, 'primary');
  assert.equal(doc.cells[2][1].glyph.set, 'drcs');
  assert.equal(doc.cells[3][3].glyph.set, 'drcs');
  assert.equal(rowText(doc, 3).slice(4).startsWith(' Stadtwerke Ulm'), true);
  assert.equal(doc.cells[2][5].attr.size, 'dh');
  assert.equal(doc.cells[2][5].attr.fg, 7);
  assert.equal(Object.keys(doc.drcs['1/40'].glyphs).length <= 6, true);
  assert.equal(rowText(doc, 5), ' Willkommen');
  assert.equal(rowText(doc, 8), '  1  Nachrichten');
  assert.equal(rowText(doc, 10), '  2  Veranstaltungen');
  assert.match(rowText(doc, 23), /^ {2}Ihre Wahl +Zurück: \*#$/);
  assert.deepEqual(doc.meta.links, { 1: '77771a', 2: '77772a', 3: '77773a' });
  assert.match(rowText(doc, 3), /\*7777#$/);
});

test('menuPage: many items are single spaced, leaders put keys at the right', () => {
  const many = Array.from({ length: 12 }, (_, i) => ({ key: String(i + 1), label: `Punkt ${i + 1}`, target: `7777${i + 1}a` }));
  const doc = menuPage({ title: 'Viele', items: many, leaders: true });
  roundtrips(doc);
  assert.equal(rowText(doc, 7).startsWith('  Punkt 1....'), true);
  assert.equal(rowText(doc, 18).endsWith('12'), true);
});

test('menuPage: custom palette colors are written and survive', () => {
  const doc = menuPage({ title: 'Farbig', items, palette: ['#102060', '#3050d0'] });
  roundtrips(doc);
  assert.deepEqual(doc.colorMap[16], [0x11, 0x22, 0x66].map((v) => v));
  assert.equal(doc.rowBg[3], 17);
  const { parts } = encode(doc);
  assert.ok(parts.colors.length > 0);
});

test('menuPage refuses what does not fit', () => {
  assert.throws(() => menuPage({ title: 'x', items: [] }), RangeError);
  assert.throws(() => menuPage({ title: 'x', items: [{ key: 'x', label: 'a', target: 'b' }] }), /0-99/);
  assert.throws(() => menuPage({ title: 'x', items: [items[0], items[0]] }), /twice/);
  assert.throws(() => menuPage({ title: 'x'.repeat(40), items }), /columns/);
  assert.throws(() => menuPage({ title: 'x', items: [{ key: '1', label: 'y'.repeat(40), target: 'a' }] }), RangeError);
  assert.throws(() => menuPage({ title: 'x', items, palette: ['red'] }), /palette/);
});

test('textPage: wrapped umlaut text, hint and # link', () => {
  const doc = textPage({
    title: 'Öffnungszeiten',
    text: 'Unsere Kundencenter sind für Sie da: Montag bis Freitag von 8 bis 18 Uhr, größere Anliegen nach Vereinbarung.\n\nPreis: 3,50 DM',
    next: '77774a',
  });
  roundtrips(doc);
  assert.match(rowText(doc, 7), /^ {2}Unsere Kundencenter sind für Sie da:/);
  assert.ok(Array.from({ length: TEXT_LINES }, (_, r) => rowText(doc, 7 + r)).some((t) => /Preis: 3,50 DM/.test(t)));
  assert.match(rowText(doc, 23), /weiter mit #$/);
  assert.deepEqual(doc.meta.links, { '#': '77774a' });
  assert.equal(Object.keys(textPage({ title: 'a', text: 'b' }).meta.links).length, 0);
});

test('textPage refuses text that needs more than a page; textPages splits it', () => {
  const long = Array.from({ length: 60 }, (_, i) => `Absatz ${i + 1} mit etwas Text.`).join('\n');
  assert.throws(() => textPage({ title: 'Lang', text: long }), /textPages/);
  const docs = textPages({ title: 'Lang', text: long, ids: ['77771a', '77771b', '77771c', '77771d', '77771e'], next: '7777a' });
  assert.ok(docs.length >= 4);
  docs.forEach((d, i) => {
    roundtrips(d);
    assert.equal(rowText(d, 5).trim(), `${i + 1}/${docs.length}`);
    assert.equal(d.meta.links['#'], i < docs.length - 1 ? ['77771a', '77771b', '77771c', '77771d', '77771e'][i + 1] : '7777a');
  });
  const all = docs.flatMap((d) => Array.from({ length: TEXT_LINES }, (_, r) => rowText(d, 7 + r))).join(' ');
  for (let i = 1; i <= 60; i++) {
    assert.ok(all.includes(`Absatz ${i} mit`), `paragraph ${i} lost`);
  }
  assert.equal(textPages({ title: 'Kurz', text: 'ein Satz' }).length, 1);
});

test('indexPage: label, dots, page number', () => {
  const doc = indexPage({ entries: [{ number: '7777a', label: 'Leitseite' }, { number: '77771b', label: 'Größte Plätze' }], next: '7777b' });
  roundtrips(doc);
  assert.equal(rowText(doc, 3).trim(), 'Inhaltsverzeichnis');
  assert.match(rowText(doc, 7), /^ {2}Leitseite\.+7777a$/);
  assert.match(rowText(doc, 8), /^ {2}Größte Plätze\.+77771b$/);
  assert.equal(doc.meta.links['#'], '7777b');
  assert.throws(() => indexPage({ entries: [{ number: '7777a', label: 'x'.repeat(34) }] }), /too long/);
  assert.throws(() => indexPage({ entries: [] }), RangeError);
});

test('projectIndex lists a project and pages through many entries', () => {
  const p = createProject({ name: 'T', base: '7777' });
  for (let i = 1; i <= 20; i++) {
    addPage(p, `7777${i}a`, { title: `Seite ${i}` });
  }
  const docs = projectIndex(p, { exclude: ['7777a'], ids: ['77779aa'.slice(0, 6), '77778a'], next: '7777a' });
  assert.equal(docs.length, 2);
  docs.forEach(roundtrips);
  assert.match(rowText(docs[0], 7), /^ {2}Seite 1\.+77771a$/);
  assert.equal(docs[0].meta.links['#'], '77778a');
  assert.equal(docs[1].meta.links['#'], '7777a');
  assert.equal(rowText(docs[1], 5).trim().endsWith('2/2'), true);
});
