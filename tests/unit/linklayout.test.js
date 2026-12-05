/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutLinkMap, NODE_W, NODE_H } from '../../core/linklayout.js';
import { createProject, addPage, linkGraph } from '../../core/project.js';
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
