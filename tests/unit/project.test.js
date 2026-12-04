/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createProject, addPage, removePage, renamePage, validateProject, linkGraph,
  projectToJson, projectFromJson, resolveTarget, nextSubPage,
} from '../../core/project.js';
import { applyOp } from '../../core/edit.js';

/** @param {import('../../core/types').Project} p @param {string} id @param {Record<string, string>} links */
function setLinks(p, id, links) {
  applyOp(p.pages[id].doc, { type: 'meta', patch: { links } });
}

/** A small provider: start -> 1a -> 1b (implicit #), start -> 2a, and a lonely page. */
function sample() {
  const p = createProject({ name: 'Test', base: '7777', publisherColor: 3 });
  addPage(p, '77771a', { title: 'Eins' });
  addPage(p, '77771b', { title: 'Eins weiter' });
  addPage(p, '77772a', { title: 'Zwei' });
  addPage(p, '77779a', { title: 'Allein' });
  setLinks(p, '7777a', { 1: '77771', 2: '77772a' });
  setLinks(p, '77771a', { 0: '7777a' });
  return p;
}

/** @param {import('../../core/types').ProjectIssue[]} issues @param {string} code */
const codes = (issues, code) => issues.filter((i) => i.code === code);

test('createProject makes a Leitseite and checks the base', () => {
  const p = createProject({ name: 'Ulm', base: '7777' });
  assert.equal(p.format, 'btx-project');
  assert.equal(p.start, '7777a');
  assert.deepEqual(Object.keys(p.pages), ['7777a']);
  assert.equal(p.publisher.name, 'Ulm');
  assert.equal(p.publisher.color, 7);
  assert.throws(() => createProject({ name: 'x', base: '77a' }), /digits/);
});

test('target resolution follows the server: digits get an a', () => {
  assert.equal(resolveTarget('77771'), '77771a');
  assert.equal(resolveTarget('77771b'), '77771b');
  assert.equal(nextSubPage('7777a'), '7777b');
  assert.equal(nextSubPage('7777z'), null);
});

test('addPage insists on ids below the base', () => {
  const p = createProject({ name: 'T', base: '7777' });
  assert.throws(() => addPage(p, '8888a'), /start with/);
  assert.throws(() => addPage(p, '77771'), /not a page id/);
  assert.throws(() => addPage(p, '7777a'), /already exists/);
  addPage(p, '77771a');
  assert.equal(p.pages['77771a'].title, '77771a');
});

test('removePage removes pages and the links to them, and says which', () => {
  const p = sample();
  const { removedLinks } = removePage(p, '77771a');
  assert.deepEqual(removedLinks, [{ page: '7777a', key: '1', target: '77771' }]);
  assert.equal(p.pages['77771a'], undefined);
  assert.deepEqual(p.pages['7777a'].doc.meta.links, { 2: '77772a' });
  assert.equal(codes(validateProject(p), 'broken-link').length, 0);
  assert.throws(() => removePage(p, '7777a'), /start page/);
  assert.throws(() => removePage(p, '77770a'), /No page/);
});

test('renamePage updates links and the start page, and keeps the order', () => {
  const p = sample();
  assert.equal(renamePage(p, '77771a', '77775a'), 1);
  assert.deepEqual(Object.keys(p.pages), ['7777a', '77775a', '77771b', '77772a', '77779a']);
  assert.equal(p.pages['7777a'].doc.meta.links[1], '77775a');
  assert.equal(codes(validateProject(p), 'broken-link').length, 0);
  assert.equal(renamePage(p, '7777a', '77770a'), 1);
  assert.equal(p.start, '77770a');
  assert.equal(p.pages['77775a'].doc.meta.links[0], '77770a');
  assert.throws(() => renamePage(p, '77775a', '77772a'), /already exists/);
  assert.throws(() => renamePage(p, '77775a', '1234a'), /start with/);
});

test('validateProject reports broken links, strangers and unreachable pages', () => {
  const p = sample();
  setLinks(p, '77772a', { 5: '77778a', 6: '4711', 77: '7777a', 123: '7777a' });
  p.pages['6666a'] = { title: 'Fremd', doc: p.pages['77779a'].doc };
  const issues = validateProject(p);
  assert.equal(codes(issues, 'broken-link').length, 1);
  assert.match(codes(issues, 'broken-link')[0].message, /77778a/);
  assert.equal(codes(issues, 'external-link').length, 1);
  assert.equal(codes(issues, 'outside-base')[0].page, '6666a');
  assert.deepEqual(codes(issues, 'unreachable').map((i) => i.page).sort(), ['6666a', '77779a']);
  assert.equal(codes(issues, 'link-key')[0].key, '123');
});

test('the follow-up page of a sub-page counts as reachable and a missing # is flagged', () => {
  const p = sample();
  const issues = validateProject(p);
  assert.ok(!codes(issues, 'unreachable').some((i) => i.page === '77771b'));
  assert.equal(codes(issues, 'missing-next-link')[0].page, '77771a');
  setLinks(p, '77771a', { '#': '77771b', 0: '7777a' });
  assert.equal(codes(validateProject(p), 'missing-next-link').length, 0);
});

test('page content in rows 1 and 24 is flagged, other rows are fine', () => {
  const p = sample();
  const doc = p.pages['77771a'].doc;
  applyOp(doc, { type: 'cells', changes: [{ row: 4, col: 3, glyph: { set: 'primary', code: 0x41 } }] });
  assert.equal(codes(validateProject(p), 'header-footer-used').length, 0);
  applyOp(doc, { type: 'cells', changes: [{ row: 0, col: 3, glyph: { set: 'primary', code: 0x41 } }] });
  applyOp(doc, { type: 'rowBg', row: 23, color: 4 });
  const issues = codes(validateProject(p), 'header-footer-used');
  assert.deepEqual(issues.map((i) => i.page), ['77771a', '77771a']);
  assert.match(issues[0].message, /row 1\b/);
  assert.match(issues[1].message, /row 24\b/);
});

test('a missing start page and a long publisher name are reported', () => {
  const p = sample();
  p.start = '7777x';
  p.publisher.name = 'x'.repeat(31);
  const issues = validateProject(p);
  assert.equal(codes(issues, 'no-start').length, 1);
  assert.equal(codes(issues, 'publisher-name-long').length, 1);
});

test('linkGraph lists pages, explicit, implicit and external edges, reachability', () => {
  const p = sample();
  setLinks(p, '77772a', { 4: '4711' });
  const g = linkGraph(p);
  const edge = (/** @type {string} */ from, /** @type {string} */ to) => g.edges.find((e) => e.from === from && e.to === to);
  assert.equal(edge('7777a', '77771a')?.key, '1');
  assert.equal(edge('7777a', '77771a')?.implicit, false);
  assert.equal(edge('77771a', '77771b')?.implicit, true);
  assert.equal(edge('77772a', '4711a')?.broken, false);
  const node = (/** @type {string} */ id) => g.nodes.find((n) => n.id === id);
  assert.equal(node('7777a')?.start, true);
  assert.equal(node('77779a')?.reachable, false);
  assert.equal(node('77771b')?.reachable, true);
  assert.equal(node('4711a')?.external, true);
});

test('JSON round trip and refusal of other files', () => {
  const p = sample();
  const back = projectFromJson(projectToJson(p));
  assert.deepEqual(back, p);
  assert.throws(() => projectFromJson('{"format":"btx-page","version":1}'), /project file/);
  assert.throws(() => projectFromJson(JSON.stringify({ ...p, pages: { '7777a': { title: 'x', doc: { rows: 24, cells: [] } } } })), /damaged/);
});
