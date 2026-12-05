/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Hierarchical layout of the link map: the Leitseite at the top, the menu levels below,
 * and the sub-pages a, b, c of one page side by side, linked by '#'. Pure geometry; the SVG
 * drawing is in ui/editor/linkmap-view.js.
 *
 * Every page gets one place: the page it was first reached from decides it (breadth first,
 * keys in order). All other links are drawn on top as curves ("cross" links, and "back"
 * links that lead up, such as the key 0 back to the Leitseite on every page).
 */

import { nextSubPage } from './project.js';

/** @typedef {import('./types').LinkGraph} LinkGraph */

export const NODE_W = 150;
export const NODE_H = 118;
/** Horizontal gap between boxes of different pages. */
export const GAP_X = 26;
/** Vertical gap between levels; room for the key labels of the arrows. */
export const GAP_Y = 70;
/** Gap between sub-pages of one page: room for the '#' arrow and its label. */
export const CHAIN_GAP = 56;

/**
 * @typedef {object} MapNode
 * @property {string} id
 * @property {string} title
 * @property {'page' | 'external' | 'missing'} kind missing: a link leads there, the page does not exist
 * @property {boolean} start
 * @property {boolean} reachable
 * @property {number} x left edge
 * @property {number} y top edge
 * @property {number} w
 * @property {number} h
 * @property {number} level 0 for the start page
 * @property {boolean} orphan not reached from the start page (placed in the lower band)
 */

/**
 * @typedef {object} MapEdge
 * @property {string} from
 * @property {string} to
 * @property {string[]} keys keys leading from `from` to `to`, in key order
 * @property {boolean} implicit only the '#' the server adds
 * @property {boolean} broken
 * @property {'tree' | 'chain' | 'cross' | 'back'} kind tree: first way to the page; chain: '#' to the next
 *   sub-page next to it; cross: another link; back: leads to a page above
 * @property {number} x1 start point
 * @property {number} y1
 * @property {number} x2 end point
 * @property {number} y2
 */

/**
 * @typedef {object} MapLayout
 * @property {MapNode[]} nodes
 * @property {MapEdge[]} edges
 * @property {number} width
 * @property {number} height
 * @property {number | null} orphanY top of the band of pages the start page does not reach, if any
 */

/** @typedef {Omit<MapEdge, 'kind' | 'x1' | 'y1' | 'x2' | 'y2'>} MergedEdge */

/** @param {string} key */
const keyOrder = (key) => (key === '#' ? 1000 : Number(key));

/**
 * @param {LinkGraph} graph
 * @param {string} start id of the start page
 * @returns {MapLayout}
 */
export function layoutLinkMap(graph, start) {
  // ---- merge parallel links ----------------------------------------------------------
  /** @type {Map<string, MergedEdge>} */
  const merged = new Map();
  for (const e of graph.edges) {
    const id = `${e.from}\n${e.to}`;
    const m = merged.get(id);
    if (m) {
      m.keys.push(e.key);
      m.implicit = m.implicit && e.implicit;
      m.broken = m.broken || e.broken;
    } else {
      merged.set(id, { from: e.from, to: e.to, keys: [e.key], implicit: e.implicit, broken: e.broken });
    }
  }
  for (const m of merged.values()) {
    m.keys.sort((a, b) => keyOrder(a) - keyOrder(b));
  }

  // ---- nodes: the pages, the targets of broken links as ghosts ------------------------
  /** @type {Map<string, MapNode>} */
  const nodes = new Map();
  for (const n of graph.nodes) {
    nodes.set(n.id, { id: n.id, title: n.title, kind: n.external ? 'external' : 'page', start: n.start, reachable: n.reachable, x: 0, y: 0, w: NODE_W, h: NODE_H, level: 0, orphan: false });
  }
  for (const m of merged.values()) {
    if (m.broken && !nodes.has(m.to)) {
      nodes.set(m.to, { id: m.to, title: m.to, kind: 'missing', start: false, reachable: false, x: 0, y: 0, w: NODE_W, h: NODE_H, level: 0, orphan: false });
    }
  }

  /** @type {Map<string, MergedEdge[]>} */
  const out = new Map();
  for (const m of merged.values()) {
    out.set(m.from, [...(out.get(m.from) ?? []), m]);
  }
  for (const list of out.values()) {
    list.sort((a, b) => keyOrder(a.keys[0]) - keyOrder(b.keys[0]));
  }
  /** '#' to the next sub-page of the same page: laid out beside it instead of below. */
  const chainNext = new Map();
  for (const m of merged.values()) {
    if (m.keys.includes('#') && m.to === nextSubPage(m.from) && nodes.get(m.to)?.kind === 'page') {
      chainNext.set(m.from, m.to);
    }
  }

  // ---- spanning forest, breadth first ----------------------------------------------------
  /** @type {Map<string, string>} child -> parent, for children below a page */
  const below = new Map();
  /** @type {Map<string, string>} next sub-page -> page */
  const beside = new Map();
  /** @type {Map<string, string[]>} */
  const children = new Map();
  const seen = new Set();
  /** @type {string[][]} one list of ids per tree, in drawing order: first the start page's */
  const roots = [];

  /** @param {string} root */
  const grow = (root) => {
    seen.add(root);
    roots.push([root]);
    let layer = [root];
    let level = 0;
    while (layer.length > 0) {
      for (let i = 0; i < layer.length; i++) {
        const next = chainNext.get(layer[i]);
        if (next && !seen.has(next)) {
          seen.add(next);
          beside.set(next, layer[i]);
          layer.push(next);
        }
      }
      /** @type {string[]} */
      const nextLayer = [];
      for (const id of layer) {
        /** @type {MapNode} */ (nodes.get(id)).level = level;
        for (const m of out.get(id) ?? []) {
          if (!seen.has(m.to) && nodes.has(m.to) && chainNext.get(id) !== m.to) {
            seen.add(m.to);
            below.set(m.to, id);
            children.set(id, [...(children.get(id) ?? []), m.to]);
            nextLayer.push(m.to);
          }
        }
      }
      layer = nextLayer;
      level++;
    }
  };

  const hasStart = nodes.get(start)?.kind === 'page';
  if (hasStart) {
    grow(start);
  }
  const mainTrees = roots.length;
  // Pages the start page does not reach: begin with those nobody else links to.
  const incoming = new Set(graph.edges.map((e) => e.to));
  const orphans = [...nodes.values()].filter((n) => n.kind === 'page' && !seen.has(n.id));
  for (const n of orphans.filter((o) => !incoming.has(o.id))) {
    if (!seen.has(n.id)) {
      grow(n.id);
    }
  }
  for (const n of orphans) {
    if (!seen.has(n.id)) {
      grow(n.id);
    }
  }

  // ---- positions -------------------------------------------------------------------------
  /** @type {Map<string, number>} width of the space of a page: its children side by side, at least one box */
  const slotWidth = new Map();

  /**
   * The chain a page starts, in order.
   * @param {string} id
   */
  const chainOf = (id) => {
    const members = [id];
    for (let n = chainNext.get(id); n && beside.get(n) === members[members.length - 1]; n = chainNext.get(n)) {
      members.push(n);
    }
    return members;
  };

  /**
   * Width of the subtree of a page and its follow-up pages.
   * @param {string} id first page of a chain
   * @returns {number}
   */
  const widthOf = (id) => {
    const members = chainOf(id);
    let total = 0;
    for (const m of members) {
      const kids = children.get(m) ?? [];
      const kidsW = kids.reduce((sum, k) => sum + widthOf(k), 0) + Math.max(0, kids.length - 1) * GAP_X;
      const slot = Math.max(NODE_W, kidsW);
      slotWidth.set(m, slot);
      total += slot;
    }
    return total + (members.length - 1) * CHAIN_GAP;
  };

  /**
   * @param {string} id first page of a chain
   * @param {number} x0 left edge of the space of the chain
   * @param {number} top
   */
  const place = (id, x0, top) => {
    let x = x0;
    for (const m of chainOf(id)) {
      const slot = /** @type {number} */ (slotWidth.get(m));
      const node = /** @type {MapNode} */ (nodes.get(m));
      node.x = x + (slot - NODE_W) / 2;
      node.y = top;
      const kids = children.get(m) ?? [];
      const kidsW = kids.reduce((sum, k) => sum + /** @type {number} */ (widthCache.get(k)), 0) + Math.max(0, kids.length - 1) * GAP_X;
      let cx = x + (slot - kidsW) / 2;
      for (const k of kids) {
        place(k, cx, top + NODE_H + GAP_Y);
        cx += /** @type {number} */ (widthCache.get(k)) + GAP_X;
      }
      x += slot + CHAIN_GAP;
    }
  };
  /** @type {Map<string, number>} */
  const widthCache = new Map();
  /** @param {string} id */
  const measure = (id) => {
    widthCache.set(id, widthOf(id));
    for (const m of chainOf(id)) {
      for (const k of children.get(m) ?? []) {
        measure(k);
      }
    }
  };

  let width = 0;
  let height = 0;
  /** @type {number | null} */
  let orphanY = null;
  let x = 0;
  roots.forEach(([root], i) => {
    measure(root);
    const treeW = /** @type {number} */ (widthCache.get(root));
    const treeH = depthOf(root) * (NODE_H + GAP_Y) - GAP_Y;
    if (i === mainTrees) {
      // Pages the start page does not reach go into a band of their own below.
      orphanY = height > 0 ? height + GAP_Y * 1.5 : 0;
      x = 0;
    }
    const top = i >= mainTrees ? /** @type {number} */ (orphanY) : 0;
    place(root, x, top);
    for (const id of subtree(root)) {
      /** @type {MapNode} */ (nodes.get(id)).orphan = i >= mainTrees;
    }
    x += treeW + GAP_X * 2;
    width = Math.max(width, x - GAP_X * 2);
    height = Math.max(height, top + treeH);
  });

  /**
   * Number of levels of the tree below a page (a page alone is 1).
   * @param {string} id
   * @returns {number}
   */
  function depthOf(id) {
    let deepest = 0;
    for (const m of chainOf(id)) {
      for (const k of children.get(m) ?? []) {
        deepest = Math.max(deepest, depthOf(k));
      }
    }
    return 1 + deepest;
  }

  /**
   * @param {string} id
   * @returns {string[]}
   */
  function subtree(id) {
    /** @type {string[]} */
    const all = [];
    for (const m of chainOf(id)) {
      all.push(m);
      for (const k of children.get(m) ?? []) {
        all.push(...subtree(k));
      }
    }
    return all;
  }

  // ---- edges -----------------------------------------------------------------------------
  /** @type {MapEdge[]} */
  const edges = [];
  for (const m of merged.values()) {
    const a = nodes.get(m.from);
    const b = nodes.get(m.to);
    if (!a || !b || a === b) {
      continue;
    }
    /** @type {MapEdge['kind']} */
    let kind = 'cross';
    if (beside.get(m.to) === m.from && m.keys.includes('#')) {
      kind = 'chain';
    } else if (below.get(m.to) === m.from) {
      kind = 'tree';
    } else if (b.y + b.h <= a.y && b.y < a.y) {
      kind = 'back';
    }
    /** @type {{x1: number, y1: number, x2: number, y2: number}} */
    let p;
    if (kind === 'chain' || (a.y === b.y && b.x !== a.x)) {
      const right = b.x > a.x;
      p = { x1: right ? a.x + a.w : a.x, y1: a.y + a.h / 2, x2: right ? b.x : b.x + b.w, y2: b.y + b.h / 2 };
    } else if (kind === 'back') {
      p = { x1: a.x + a.w / 2, y1: a.y, x2: b.x + b.w / 2, y2: b.y + b.h };
    } else {
      p = { x1: a.x + a.w / 2, y1: a.y + a.h, x2: b.x + b.w / 2, y2: b.y };
    }
    edges.push({ ...m, kind, ...p });
  }

  return { nodes: [...nodes.values()], edges, width, height, orphanY };
}
