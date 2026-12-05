/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { structureProject, previewStructure } from '../../core/autostructure.js';
import { createProject, addPage, validateProject, linkGraph } from '../../core/project.js';
import { textPages } from '../../core/templates.js';
import { encode } from '../../core/encoder.js';
import { glyphsToText } from '../../core/text.js';

/** @param {string[]} titles @param {string} [base] */
function projectWith(titles, base = '7777') {
  const p = createProject({ name: 'Test', base, publisherName: 'Stadtwerke' });
  titles.forEach((title, i) => {
    addPage(p, `${base}${i + 1}a`, { title, doc: textPages({ title, text: `Text ${title}` })[0] });
  });
  return p;
}

/** @param {import('../../core/types').Project} p @param {string} id */
const rows = (p, id) => p.pages[id].doc.cells.map((r) => glyphsToText(r.map((c) => c.glyph)).trimEnd());
const snapshot = (/** @type {any} */ p) => JSON.stringify(p);

test('Leitseite lists the pages by title with keys 1-9 and links to them', () => {
  const p = projectWith(['Nachrichten', 'Wetter', 'Sport']);
  const { changes } = structureProject(p, { index: false });
  const links = p.pages['7777a'].doc.meta.links;
  assert.deepEqual({ 1: links[1], 2: links[2], 3: links[3] }, { 1: '77771a', 2: '77772a', 3: '77773a' });
  const text = rows(p, '7777a').join('\n');
  assert.match(text, /1 +Nachrichten/);
  assert.match(text, /3 +Sport/);
  assert.ok(changes.some((c) => c.type === 'update' && c.page === '7777a'));
  assert.equal(p.pages['7777a'].auto?.role, 'start');
});

test('back key 0 and # follow-ups are added to every page', () => {
  const p = projectWith(['Eins', 'Zwei']);
  addPage(p, '77771b', { title: 'Eins 2/2', doc: textPages({ title: 'Eins', text: 'mehr' })[0] });
  addPage(p, '77771c', { title: 'Eins 3/3', doc: textPages({ title: 'Eins', text: 'noch mehr' })[0] });
  structureProject(p);
  assert.equal(p.pages['77771a'].doc.meta.links['#'], '77771b');
  assert.equal(p.pages['77771b'].doc.meta.links['#'], '77771c');
  assert.equal(p.pages['77771c'].doc.meta.links['#'], undefined);
  for (const id of Object.keys(p.pages)) {
    assert.equal(p.pages[id].doc.meta.links['0'], id === '7777a' ? undefined : '7777a', id);
  }
  // Follow-ups are not listed in the menu, only the first page of a text.
  assert.equal(Object.values(p.pages['7777a'].doc.meta.links).includes('77771b'), false);
});

test('backKey false adds no 0 links', () => {
  const p = projectWith(['Eins', 'Zwei']);
  structureProject(p, { backKey: false });
  assert.equal(p.pages['77771a'].doc.meta.links['0'], undefined);
});

test('more than 9 entries: a second menu page behind #', () => {
  const p = projectWith(Array.from({ length: 12 }, (_, i) => `Seite${String.fromCharCode(65 + i)}`));
  structureProject(p, { index: false });
  const a = p.pages['7777a'].doc.meta.links;
  const b = p.pages['7777b'].doc.meta.links;
  assert.equal(a['9'], '77779a');
  assert.equal(a['#'], '7777b');
  assert.equal(a['10'], undefined);
  assert.equal(b['1'], '777710a');
  assert.equal(b['3'], '777712a');
  assert.equal(b['0'], '7777a');
  assert.equal(b['#'], undefined);
  assert.deepEqual(validateProject(p).filter((i) => i.severity !== 'info'), []);
});

test('maxEntries limits the entries per menu page', () => {
  const p = projectWith(['A', 'B', 'C', 'D', 'E']);
  structureProject(p, { index: false, maxEntries: 2 });
  assert.equal(p.pages['7777a'].doc.meta.links['#'], '7777b');
  assert.equal(p.pages['7777b'].doc.meta.links['#'], '7777c');
  assert.equal(p.pages['7777c'].doc.meta.links['1'], '77775a');
});

test('Inhaltsverzeichnis lists the pages and is linked from the Leitseite', () => {
  const p = projectWith(['Nachrichten', 'Wetter']);
  structureProject(p);
  const indexId = p.pages['7777a'].doc.meta.links['3'];
  assert.equal(indexId, '77770a'.replace('77770a', indexId));
  const text = rows(p, indexId).join('\n');
  assert.match(text, /Nachrichten\.+77771a/);
  assert.match(text, /Wetter\.+77772a/);
  assert.equal(p.pages[indexId].auto?.role, 'index');
});

test('index page is chained when it has more than 15 entries', () => {
  const p = projectWith(Array.from({ length: 20 }, (_, i) => `Titel${i}`));
  structureProject(p);
  const indexId = Object.keys(p.pages).find((id) => p.pages[id].auto?.role === 'index');
  assert.ok(indexId);
  assert.equal(p.pages[/** @type {string} */ (indexId)].doc.meta.links['#'], `${/** @type {string} */ (indexId).slice(0, -1)}b`);
});

test('second run changes nothing', () => {
  for (const options of [{}, { renumber: true }, { index: false, backKey: false }]) {
    const titles = ['Kurs: Einleitung', 'Kurs: Ende', ...Array.from({ length: 11 }, (_, i) => `Thema ${String.fromCharCode(65 + i)}x`)];
    const p = projectWith(titles);
    structureProject(p, options);
    const before = snapshot(p);
    const { changes } = structureProject(p, options);
    assert.deepEqual(changes, [], JSON.stringify(options));
    assert.equal(snapshot(p), before);
  }
});

test('content of the pages is never overwritten', () => {
  const p = projectWith(['Nachrichten', 'Wetter']);
  const own = snapshot(p.pages['77771a'].doc.cells) + snapshot(p.pages['77772a'].doc.cells);
  structureProject(p, { renumber: true });
  assert.equal(snapshot(p.pages['77771a'].doc.cells) + snapshot(p.pages['77772a'].doc.cells), own);
});

test('a Leitseite with its own content is kept; the keys are linked', () => {
  const p = projectWith(['Nachrichten', 'Wetter']);
  p.pages['7777a'].doc = textPages({ title: 'Willkommen', text: 'Mein eigener Text' })[0];
  const own = snapshot(p.pages['7777a'].doc.cells);
  const { changes } = structureProject(p, { index: false });
  assert.equal(snapshot(p.pages['7777a'].doc.cells), own);
  assert.equal(p.pages['7777a'].doc.meta.links['1'], '77771a');
  assert.ok(changes.some((c) => c.type === 'note' && c.code === 'start-own-content'));
  assert.equal(p.pages['7777a'].auto, undefined);
});

test('a generated page the user edited is kept, not regenerated', () => {
  const p = projectWith(['Nachrichten']);
  structureProject(p, { index: false });
  p.pages['7777a'].doc.cells[10][5].glyph = { set: 'primary', code: 0x58 };
  addPage(p, '77772a', { title: 'Wetter' });
  const { changes } = structureProject(p, { index: false });
  assert.ok(changes.some((c) => c.type === 'keep' && c.page === '7777a'));
});

test('a changed page set updates the generated pages and removes stale ones', () => {
  const p = projectWith(Array.from({ length: 12 }, (_, i) => `Seite${String.fromCharCode(65 + i)}`));
  structureProject(p, { index: false });
  assert.ok(p.pages['7777b']);
  for (let n = 12; n > 6; n--) {
    delete p.pages[`7777${n}a`];
  }
  const { changes } = structureProject(p, { index: false });
  assert.equal(p.pages['7777b'], undefined);
  assert.ok(changes.some((c) => c.type === 'remove' && c.page === '7777b'));
  assert.equal(p.pages['7777a'].doc.meta.links['#'], undefined);
});

test('renumber gives the pages numbers below the base and rewrites links', () => {
  const p = createProject({ name: 'T', base: '7777' });
  addPage(p, '77779a', { title: 'Zebra', doc: textPages({ title: 'Zebra', text: 'z' })[0] });
  addPage(p, '77779b', { title: 'Zebra 2/2', doc: textPages({ title: 'Zebra', text: 'zz' })[0] });
  addPage(p, '77772a', { title: 'Affe', doc: textPages({ title: 'Affe', text: 'a' })[0] });
  structureProject(p, { renumber: true, index: false });
  assert.ok(p.pages['77771a'] && p.pages['77771b'] && p.pages['77772a']);
  assert.equal(p.pages['77771a'].title, 'Zebra');
  assert.equal(p.pages['77772a'].title, 'Affe');
  assert.equal(p.pages['77771a'].doc.meta.links['#'], '77771b');
  assert.equal(p.pages['7777a'].doc.meta.links['2'], '77772a');
});

test('renumber uses fixed width with more than 9 top-level pages', () => {
  const p = projectWith(Array.from({ length: 11 }, (_, i) => `Seite${String.fromCharCode(65 + i)}`));
  structureProject(p, { renumber: true });
  assert.ok(p.pages['777701a']);
  assert.ok(p.pages['777711a']);
  assert.deepEqual(validateProject(p).filter((i) => i.severity !== 'info'), []);
});

test('pages that share a title prefix get a group menu', () => {
  const p = projectWith(['Kurs: Einleitung', 'Kurs: Ende', 'Wetter']);
  structureProject(p, { index: false });
  const entries = p.pages['7777a'].doc.meta.links;
  assert.equal(Object.keys(entries).filter((k) => /^[1-9]$/.test(k)).length, 2);
  const groupId = entries['1'];
  assert.equal(p.pages[groupId].auto?.role, 'group');
  assert.equal(p.pages[groupId].title, 'Kurs');
  assert.equal(p.pages[groupId].doc.meta.links['1'], '77771a');
  assert.match(rows(p, groupId).join('\n'), /Einleitung/);
  assert.equal(p.pages[groupId].doc.meta.links['0'], '7777a');
  assert.equal(entries['2'], '77773a');
});

test('groups chosen by the user, and renumbering below the group', () => {
  const p = projectWith(['Alpha', 'Beta', 'Gamma']);
  structureProject(p, { renumber: true, index: false, groups: [{ title: 'Griechisch', pages: ['77771a', '77773a'] }] });
  const groupId = p.pages['7777a'].doc.meta.links['1'];
  assert.equal(groupId, '77771a');
  assert.equal(p.pages[groupId].title, 'Griechisch');
  assert.equal(p.pages[groupId].doc.meta.links['1'], '777711a');
  assert.equal(p.pages['777711a'].title, 'Alpha');
  assert.equal(p.pages['777712a'].title, 'Gamma');
  assert.equal(p.pages['77772a'].title, 'Beta');
  assert.equal(p.pages['7777a'].doc.meta.links['2'], '77772a');
});

test('pages that a user menu links to are not listed again', () => {
  const p = projectWith(['Menue', 'Kind']);
  p.pages['77771a'].doc.meta.links = { 1: '77772a' };
  structureProject(p, { index: false });
  const links = p.pages['7777a'].doc.meta.links;
  assert.equal(links['1'], '77771a');
  assert.equal(links['2'], undefined);
});

test('every page is reachable afterwards, and the result is valid', () => {
  const p = projectWith(['A eins', 'B zwei', 'C drei']);
  addPage(p, '77779a', { title: 'Verirrt' });
  structureProject(p, { menuTitle: 'Willkommen', menuSubtitle: 'Alles auf einen Blick' });
  assert.equal(linkGraph(p).nodes.every((n) => n.reachable), true);
  assert.deepEqual(validateProject(p).filter((i) => i.severity !== 'info'), []);
  for (const page of Object.values(p.pages)) {
    assert.deepEqual(encode(page.doc).problems.filter((x) => x.severity === 'error'), []);
  }
  assert.match(rows(p, '7777a').join('\n'), /Alles auf einen Blick/);
});

test('long titles are shortened instead of failing', () => {
  const p = projectWith(['x']);
  p.pages['77771a'].title = 'Ein sehr langer Titel, der niemals in eine Zeile des Bildschirms passt';
  p.publisher.name = 'Ein ebenso sehr langer Anbietername mit Zusatz';
  assert.doesNotThrow(() => structureProject(p));
});

test('previewStructure does not change the project', () => {
  const p = projectWith(['Nachrichten', 'Wetter']);
  const before = snapshot(p);
  const changes = previewStructure(p, { renumber: true });
  assert.ok(changes.length > 0);
  assert.equal(snapshot(p), before);
});

test('a taken id fails hard', () => {
  const p = projectWith(['A', 'B']);
  addPage(p, '7777b', { title: 'Mein Eigenes', doc: textPages({ title: 'Eigen', text: 'x' })[0] });
  assert.throws(() => structureProject(p, { maxEntries: 2 }), /content of its own/);
});
