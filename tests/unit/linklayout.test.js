/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { layoutLinkMap, NODE_W, NODE_H } from '../../core/linklayout.js';
import { createProject, addPage, linkGraph, projectFromJson } from '../../core/project.js';
import { structureProject } from '../../core/autostructure.js';
import { applyOp } from '../../core/edit.js';

/** @param {import('../../core/types').Project} p @param {string} id @param {Record<string, string>} links */
function setLinks(p, id, links) {
  applyOp(p.pages[id].doc, { type: 'meta', patch: { links } });
}

function sample() {
  const p = createProject({ name: 'T', base: '7777' });
  for (const id of ['77771a', '77771b', '77771c', '77772a', '77773a', '77779a']) {
    addPage(p, id, { title: id });
  }
  setLinks(p, '7777a', { 1: '77771', 2: '77772a', 3: '77773a', 4: '77778a' });
  setLinks(p, '77771a', { 0: '7777a' });
  setLinks(p, '77772a', { 1: '77771b' });
  return p;
}

/** @param {ReturnType<typeof layoutLinkMap>} l @param {string} id */
const node = (l, id) => /** @type {import('../../core/linklayout.js').MapNode} */ (l.nodes.find((n) => n.id === id));

test('start page on top, menu levels below, sub-pages side by side', () => {
  const p = sample();
  const l = layoutLinkMap(linkGraph(p), p.start);
  assert.equal(node(l, '7777a').y, 0);
  assert.ok(node(l, '77771a').y > node(l, '7777a').y);
  assert.equal(node(l, '77771a').y, node(l, '77772a').y);
  assert.equal(node(l, '77771b').y, node(l, '77771a').y);
  assert.ok(node(l, '77771b').x > node(l, '77771a').x + NODE_W);
  assert.ok(node(l, '77771c').x > node(l, '77771b').x + NODE_W);
  assert.ok(node(l, '77771a').x < node(l, '77772a').x);
  assert.ok(node(l, '77772a').x < node(l, '77773a').x);
});

test('no two boxes overlap', () => {
  const p = sample();
  const l = layoutLinkMap(linkGraph(p), p.start);
  for (const a of l.nodes) {
    for (const b of l.nodes) {
      if (a !== b) {
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        assert.ok(apart, `${a.id} overlaps ${b.id}`);
      }
    }
  }
});

test('a missing target gets a ghost box below the page that links to it', () => {
  const p = sample();
  const l = layoutLinkMap(linkGraph(p), p.start);
  const ghost = node(l, '77778a');
  assert.equal(ghost.kind, 'missing');
  assert.ok(ghost.y > node(l, '7777a').y);
  assert.equal(l.edges.find((e) => e.to === '77778a')?.broken, true);
});

test('pages the start page does not reach are placed in a lower band', () => {
  const p = sample();
  const l = layoutLinkMap(linkGraph(p), p.start);
  const lost = node(l, '77779a');
  assert.equal(lost.orphan, true);
  assert.ok(l.orphanY !== null && lost.y >= l.orphanY);
  assert.ok(lost.y > Math.max(...l.nodes.filter((n) => !n.orphan).map((n) => n.y)));
});

test('edges: tree, chain, back, and parallel keys merged', () => {
  const p = sample();
  setLinks(p, '77773a', { 1: '77772a', 2: '77772a' });
  const l = layoutLinkMap(linkGraph(p), p.start);
  const kind = (/** @type {string} */ f, /** @type {string} */ t) => l.edges.find((e) => e.from === f && e.to === t);
  assert.equal(kind('7777a', '77771a')?.kind, 'tree');
  assert.equal(kind('77771a', '77771b')?.kind, 'chain');
  assert.equal(kind('77771a', '7777a')?.kind, 'back');
  assert.deepEqual(kind('77773a', '77772a')?.keys, ['1', '2']);
  const chain = kind('77771a', '77771b');
  assert.ok(chain && chain.x2 > chain.x1 && chain.y1 === chain.y2);
});

test('an automatically structured project of 30 pages lays out without overlap', () => {
  const p = createProject({ name: 'T', base: '7777' });
  for (let i = 1; i <= 30; i++) {
    addPage(p, `7777${i}a`, { title: `Titel ${i}` });
  }
  addPage(p, '77771b', { title: 'Titel 1 2/2' });
  structureProject(p, { renumber: true });
  const l = layoutLinkMap(linkGraph(p), p.start);
  assert.equal(l.nodes.length, Object.keys(p.pages).length);
  assert.equal(l.nodes.every((n) => !n.orphan), true);
  for (let i = 0; i < l.nodes.length; i++) {
    for (let j = i + 1; j < l.nodes.length; j++) {
      const a = l.nodes[i];
      const b = l.nodes[j];
      assert.ok(a.x + NODE_W <= b.x || b.x + NODE_W <= a.x || a.y + NODE_H <= b.y || b.y + NODE_H <= a.y, `${a.id} ${b.id}`);
    }
  }
});

test('a project without a start page still lays out', () => {
  const p = sample();
  delete p.pages[p.start];
  const l = layoutLinkMap(linkGraph(p), p.start);
  assert.ok(l.nodes.length > 0);
});

// ---- big offerings: the generated course and history -------------------------------------------

/** @param {string} name */
function sampleProject(name) {
  const file = new URL(`../../samples/${name}/${name}.project.json.gz`, import.meta.url);
  return projectFromJson(zlib.gunzipSync(fs.readFileSync(file)).toString());
}

const VIEW = { w: 1600, h: 900 };
/** The zoom at which a layout fits the view, with the margin the view keeps. @param {ReturnType<typeof layoutLinkMap>} l */
const fitZoom = (l) => Math.min(1, (VIEW.w - 72) / l.width, (VIEW.h - 72) / l.height);

for (const name of ['btx-docs', 'btx-history']) {
  test(`${name}: the default view is a compact map that fits at a readable zoom`, () => {
    const p = sampleProject(name);
    const l = layoutLinkMap(linkGraph(p), p.start, { view: VIEW });
    assert.ok(l.nodes.length < 70, `${l.nodes.length} boxes`);
    assert.ok(l.nodes.some((n) => n.start && n.y === 0));
    assert.ok(l.width / l.height <= 4, `aspect ${l.width / l.height}`);
    assert.ok(fitZoom(l) >= 0.5, `fits at ${fitZoom(l)}`);
    // The menu level below the Leitseite shows; deeper levels are folded behind a count.
    assert.ok(l.nodes.filter((n) => n.level === 1).length >= 5);
    assert.ok(l.nodes.some((n) => n.hasKids && !n.open && n.hidden > 0));
    assert.equal(l.nodes.every((n) => n.x >= 0 && n.y >= 0), true);
  });

  test(`${name}: opening everything keeps boxes apart and a wide, not endless, shape`, () => {
    const p = sampleProject(name);
    const first = layoutLinkMap(linkGraph(p), p.start, { view: VIEW });
    const l = layoutLinkMap(linkGraph(p), p.start, { view: VIEW, state: { open: new Set(first.model.expandable) } });
    assert.ok(l.nodes.length > first.nodes.length);
    assert.ok(l.width / l.height <= 4);
    assert.ok(l.width < 4000, `width ${l.width}`);
    for (let i = 0; i < l.nodes.length; i++) {
      for (let j = i + 1; j < l.nodes.length; j++) {
        const a = l.nodes[i];
        const b = l.nodes[j];
        assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${a.id} overlaps ${b.id}`);
      }
    }
  });
}

test('the sub-pages of the course are one box with a page count', () => {
  const p = sampleProject('btx-docs');
  const g = linkGraph(p);
  const first = layoutLinkMap(g, p.start, { view: VIEW });
  const all = layoutLinkMap(g, p.start, { view: VIEW, state: { open: new Set(first.model.expandable) } });
  const intro = all.nodes.find((n) => n.id === '198311a');
  assert.ok(intro);
  assert.equal(intro.chain, 'folded');
  assert.deepEqual(intro.members, ['198311a', '198311b', '198311c']);
  assert.equal(intro.chainPages, 3);
  assert.equal(all.nodes.some((n) => n.id === '198311b'), false);
  assert.equal(all.nodeOf.get('198311b'), '198311a');
  // Fewer boxes than pages: every page of a chain is inside one box.
  assert.ok(all.nodes.length < all.pages / 2);
  assert.equal(all.nodes.reduce((s, n) => s + n.members.length, 0), all.pages);
});

test('opening a chain shows its sub-pages side by side with the # arrows', () => {
  const p = sampleProject('btx-docs');
  const g = linkGraph(p);
  const first = layoutLinkMap(g, p.start, { view: VIEW });
  const l = layoutLinkMap(g, p.start, {
    view: VIEW,
    state: { open: new Set(first.model.expandable), chains: new Set(['198311a']) },
  });
  const [a, b, c] = ['198311a', '198311b', '198311c'].map((id) => node(l, id));
  assert.equal(a.chain, 'open');
  assert.equal(a.y, b.y);
  assert.ok(b.x > a.x + NODE_W && c.x > b.x + NODE_W);
  assert.ok(l.edges.some((e) => e.kind === 'chain' && e.from === '198311a' && e.to === '198311b'));
});

test('a long chain wraps instead of running far to the right', () => {
  const p = sampleProject('btx-history');
  const g = linkGraph(p);
  const first = layoutLinkMap(g, p.start, { view: VIEW });
  const longest = [...first.model.members.entries()].sort((x, y) => y[1].length - x[1].length)[0];
  assert.ok(longest[1].length >= 20);
  const l = layoutLinkMap(g, p.start, {
    view: VIEW,
    reveal: [longest[0]],
    state: { open: new Set(first.model.expandable), chains: new Set([longest[0]]) },
  });
  const xs = longest[1].map((id) => node(l, id).x);
  assert.ok(Math.max(...xs) - Math.min(...xs) < 6 * (NODE_W + 80));
  assert.ok(new Set(longest[1].map((id) => node(l, id).y)).size > 1);
});

test('revealing a page opens what is above it', () => {
  const p = sampleProject('btx-docs');
  const g = linkGraph(p);
  const first = layoutLinkMap(g, p.start, { view: VIEW });
  assert.equal(first.nodeOf.get('198312c'), first.nodeOf.get('198312a'));
  const deep = first.model.ancestors('198312c');
  assert.ok(deep.length >= 1);
  assert.equal(first.nodes.some((n) => n.id === '198312a'), false);
  const l = layoutLinkMap(g, p.start, { view: VIEW, reveal: ['198312c'] });
  assert.ok(l.nodes.some((n) => n.members.includes('198312c')));
  assert.equal(l.nodeOf.get('198312c'), l.nodes.find((n) => n.members.includes('198312c'))?.id);
});

test('small projects show everything, with their sub-pages side by side', () => {
  const p = sample();
  const l = layoutLinkMap(linkGraph(p), p.start);
  assert.equal(l.nodes.filter((n) => n.kind === 'page').length, Object.keys(p.pages).length);
  assert.equal(l.nodes.every((n) => n.chain !== 'folded'), true);
  assert.equal(l.nodes.some((n) => n.hasKids && !n.open), false);
});

test('folded links are not drawn and links to folded pages end at the box above', () => {
  const p = sampleProject('btx-docs');
  const l = layoutLinkMap(linkGraph(p), p.start, { view: VIEW });
  const ids = new Set(l.nodes.map((n) => n.id));
  assert.equal(l.edges.every((e) => ids.has(e.from) && ids.has(e.to)), true);
  assert.equal(l.nodeOf.size > l.nodes.length, true);
});
