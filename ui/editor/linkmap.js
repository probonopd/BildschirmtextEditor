/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The link map: pages as boxes, links as arrows, laid out in columns by the number of
 * keystrokes it takes to reach them from the start page.
 */

import { t } from '../i18n.js';

/** @typedef {import('../../core/types').LinkGraph} LinkGraph */

export const NODE_W = 60;
export const NODE_H = 22;
const GAP_X = 30;
const GAP_Y = 10;

/**
 * Column = distance from the start page along working links; pages nobody links to, and
 * pages outside the project, go to the last column.
 *
 * @param {LinkGraph} graph
 * @param {string} start
 * @returns {{nodes: (import('../../core/types').LinkNode & {x: number, y: number, depth: number})[], width: number, height: number}}
 */
export function layoutGraph(graph, start) {
  /** @type {Map<string, number>} */
  const depth = new Map([[start, 0]]);
  const queue = [start];
  while (queue.length > 0) {
    const at = /** @type {string} */ (queue.shift());
    for (const e of graph.edges) {
      if (e.from === at && !e.broken && !depth.has(e.to) && graph.nodes.some((n) => n.id === e.to && !n.external)) {
        depth.set(e.to, /** @type {number} */ (depth.get(at)) + 1);
        queue.push(e.to);
      }
    }
  }
  const last = Math.max(0, ...depth.values()) + 1;
  /** @type {Map<number, number>} */
  const rowsIn = new Map();
  const nodes = graph.nodes.map((n) => {
    const d = depth.get(n.id) ?? last;
    const row = rowsIn.get(d) ?? 0;
    rowsIn.set(d, row + 1);
    return { ...n, depth: d, x: d * (NODE_W + GAP_X), y: row * (NODE_H + GAP_Y) };
  });
  const columns = Math.max(...nodes.map((n) => n.depth), 0) + 1;
  const rows = Math.max(1, ...rowsIn.values());
  return { nodes, width: columns * NODE_W + (columns - 1) * GAP_X, height: rows * NODE_H + (rows - 1) * GAP_Y };
}

const NS = 'http://www.w3.org/2000/svg';

/**
 * @param {string} tag
 * @param {Record<string, string | number>} attrs
 * @returns {SVGElement}
 */
function svg(tag, attrs = {}) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return /** @type {SVGElement} */ (node);
}

/**
 * @param {LinkGraph} graph
 * @param {string} start
 * @param {string | null} current
 * @param {(id: string) => void} onSelect
 * @returns {SVGElement}
 */
export function drawLinkMap(graph, start, current, onSelect) {
  const layout = layoutGraph(graph, start);
  const pad = 6;
  const root = svg('svg', { class: 'linkmap', viewBox: `${-pad} ${-pad} ${layout.width + 2 * pad} ${layout.height + 2 * pad + 8}`, role: 'img', 'aria-label': t('project.linkmap.label') });
  const defs = svg('defs');
  for (const [id, cls] of [['arrow', 'edge'], ['arrow-bad', 'edge broken']]) {
    const m = svg('marker', { id, viewBox: '0 0 8 8', refX: 7, refY: 4, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' });
    m.append(svg('path', { d: 'M0,0 L8,4 L0,8 z', class: cls.includes('broken') ? 'arrow-fill broken' : 'arrow-fill' }));
    defs.append(m);
  }
  root.append(defs);
  const at = new Map(layout.nodes.map((n) => [n.id, n]));
  for (const e of graph.edges) {
    const a = at.get(e.from);
    const b = at.get(e.to);
    if (!a) {
      continue;
    }
    const title = svg('title');
    const note = e.broken ? t('project.linkmap.edge.missing') : e.implicit ? t('project.linkmap.edge.implicit') : '';
    title.textContent = [`${e.from} --${e.key}--> ${e.to}`, note ? `(${note})` : ''].filter(Boolean).join(' ');
    if (!b) {
      // A link to a page that does not exist: a short stub, so the break is visible.
      const g = svg('g', { class: 'edge broken' });
      g.append(svg('line', { x1: a.x + NODE_W, y1: a.y + NODE_H / 2, x2: a.x + NODE_W + 14, y2: a.y + NODE_H / 2, 'marker-end': 'url(#arrow-bad)' }), title);
      root.append(g);
      continue;
    }
    if (a === b) {
      continue;
    }
    const x1 = a.x + (b.x > a.x ? NODE_W : b.x < a.x ? 0 : NODE_W / 2);
    const x2 = b.x > a.x ? b.x : b.x < a.x ? b.x + NODE_W : b.x + NODE_W / 2;
    const y1 = a.y + NODE_H / 2 + (b.x === a.x ? (b.y > a.y ? NODE_H / 2 : -NODE_H / 2) : 0);
    const y2 = b.y + NODE_H / 2 + (b.x === a.x ? (b.y > a.y ? -NODE_H / 2 : NODE_H / 2) : 0);
    const g = svg('g', { class: `edge${e.implicit ? ' implicit' : ''}${e.broken ? ' broken' : ''}` });
    g.append(svg('line', { x1, y1, x2, y2, 'marker-end': 'url(#arrow)' }), title);
    root.append(g);
  }
  for (const n of layout.nodes) {
    const g = svg('g', { class: `node${n.id === current ? ' current' : ''}${n.start ? ' start' : ''}${!n.reachable ? ' unreachable' : ''}${n.external ? ' external' : ''}`, transform: `translate(${n.x},${n.y})`, tabindex: n.external ? -1 : 0, role: 'button' });
    g.append(svg('rect', { width: NODE_W, height: NODE_H, rx: 4 }));
    const label = svg('text', { x: NODE_W / 2, y: NODE_H / 2 + 3.5, 'text-anchor': 'middle' });
    label.textContent = n.id;
    const title = svg('title');
    const notes = [n.start ? t('project.linkmap.node.start') : '', n.external ? t('project.linkmap.node.external') : !n.reachable ? t('project.linkmap.node.unreachable') : ''].filter(Boolean);
    title.textContent = [`${n.id}: ${n.title}`, ...notes.map((x) => `(${x})`)].join(' ');
    g.append(label, title);
    if (!n.external) {
      g.addEventListener('click', () => onSelect(n.id));
      g.addEventListener('keydown', (ev) => {
        if (/** @type {KeyboardEvent} */ (ev).key === 'Enter') {
          onSelect(n.id);
        }
      });
    }
    root.append(g);
  }
  return root;
}
