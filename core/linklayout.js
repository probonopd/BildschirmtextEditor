/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Hierarchical layout of the link map: the Leitseite at the top, the menu levels below.
 * Pure geometry; the SVG drawing is in ui/editor/linkmap-view.js.
 *
 * A big offering (hundreds of pages) must stay readable, so the map is a tree that can be
 * folded:
 *  - the sub-pages a, b, c of one page, linked by '#', form a "chain" and are shown as ONE box
 *    with a page count until the chain is opened;
 *  - the children of a page are placed in rows that wrap (instead of one endless row), and the
 *    number of columns is chosen so that the whole tree comes out as close to the shape of
 *    the window as possible;
 *  - the deeper menu levels are folded into their parent ("+N pages") until opened.
 *
 * Every page gets one place: the page it was first reached from decides it (breadth first,
 * keys in order). All other links are drawn on top as curves ("cross" links, and "back"
 * links that lead up, such as the key 0 back to the Leitseite on every page); a link whose
 * end is folded away is not drawn.
 */

import { nextSubPage } from './project.js';

/** @typedef {import('./types').LinkGraph} LinkGraph */

export const NODE_W = 150;
export const NODE_H = 118;
/** Horizontal gap between boxes of different pages. */
export const GAP_X = 40;
/** Vertical gap between a page and its first row of children; room for the key labels. */
export const GAP_Y = 70;
/** Gap between the rows of children of one page. */
export const ROW_GAP = 64;
/** Gap between sub-pages of one open chain: room for the '#' arrow and its label. */
export const CHAIN_GAP = 56;
/** Gap between the rows of an open chain that wraps. */
export const CHAIN_ROW_GAP = 60;
/** Sub-pages of an open chain side by side before the chain wraps. */
export const CHAIN_COLS = 5;
/** Space left of the children for the line that connects the rows of children to their page. */
const TRUNK_PAD = 26;
/** Distance of the trunk from the children. */
const TRUNK_GAP = 14;
/** Distance of a row's horizontal connector above its boxes; the key labels sit in between. */
const BUS_DROP = 40;
/** The stack of cards behind a folded chain sticks out this far. */
const STACK = 10;
/** Projects up to this many pages open completely: there is nothing to fold. */
export const SMALL_PROJECT = 40;
/** The default view opens levels of the tree as long as the map fits the window at this zoom or more. */
const READABLE_FIT = 0.7;
/** A chain of at least this many pages is folded even in a small project. */
const LONG_CHAIN = 6;
/** Columns of children tried for the best fit. */
const MIN_COLS = 2;
const MAX_COLS = 8;
/** Columns of the first row of children: it holds whole subtrees side by side. */
const MAX_TOP_COLS = 16;
/** Space the view keeps free around the map when it is fitted. */
const FIT_MARGIN = 36;

/**
 * @typedef {object} MapNode
 * @property {string} id the page; a folded chain stands for its first page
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
 * @property {string[]} members the pages this box stands for: more than one for a folded chain
 * @property {'none' | 'folded' | 'open'} chain none: a single page; folded: the box of a whole
 *   chain; open: one sub-page of an opened chain
 * @property {string} group id of the first page of the chain, or the page itself
 * @property {number} chainPages number of pages of the chain (1 for none)
 * @property {boolean} hasKids menu entries lead below this page
 * @property {boolean} open the pages below are shown
 * @property {number} hidden pages folded away below this one (when not open)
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
 * @property {{x: number, y: number}[]} [points] corners of a right-angled route, tree and wrapped chain links
 * @property {{x: number, y: number}} [label] where the key label sits on such a route
 */

/**
 * @typedef {object} MapState
 * @property {Set<string>} open first pages of the groups whose children are shown
 * @property {Set<string>} chains first pages of the chains shown as separate sub-pages
 */

/**
 * @typedef {object} MapModel the structure behind the map, independent of what is folded
 * @property {Map<string, string>} headOf page -> first page of its chain
 * @property {Map<string, string>} parentOf group -> group it hangs below (the start group has none)
 * @property {string[]} expandable groups with children
 * @property {string[]} chainHeads groups of more than one page
 * @property {Map<string, string[]>} members group -> its pages
 * @property {(page: string) => string[]} ancestors groups above a page, nearest last
 */

/**
 * @typedef {object} MapLayout
 * @property {MapNode[]} nodes the boxes that show
 * @property {MapEdge[]} edges
 * @property {number} width
 * @property {number} height
 * @property {number | null} orphanY top of the band of pages the start page does not reach, if any
 * @property {MapState} state what is open now (the default, if none was given)
 * @property {Map<string, string>} nodeOf page -> the box that shows it, or the nearest box above it
 *   when it is folded away
 * @property {MapModel} model
 * @property {number} pages pages in the project (without ghosts and outside pages)
 * @property {number} cols columns of children chosen for the best fit
 */

/**
 * @typedef {object} LayoutOptions
 * @property {Partial<MapState>} [state] what is open; the default opens the first levels
 * @property {string[]} [reveal] pages that must show: their ancestors are opened
 * @property {{w: number, h: number}} [view] size of the window the map should fit; 1600 x 900 if absent
 * @property {number} [cols] fixed number of columns of children instead of the best fit
 */

/** @typedef {Omit<MapEdge, 'kind' | 'x1' | 'y1' | 'x2' | 'y2'>} MergedEdge */

/**
 * @typedef {object} Block the space of a group and everything shown below it
 * @property {string} head
 * @property {boolean} expanded the chain is open
 * @property {number} chainCols
 * @property {number} selfW
 * @property {number} selfH
 * @property {Block[]} kids
 * @property {Row[]} rows
 * @property {number} rowsW
 * @property {number} area width of the part right of the trunk
 * @property {number} pad
 * @property {number} w
 * @property {number} h
 */

/**
 * @typedef {object} Row
 * @property {Block[]} items
 * @property {number} w
 * @property {number} h
 */

/** @param {string} key */
const keyOrder = (key) => (key === '#' ? 1000 : Number(key));

/**
 * Split blocks into as few rows as fit the width, then spread them evenly over these rows.
 *
 * @param {Block[]} blocks
 * @param {number} maxW
 * @returns {Row[]}
 */
function splitRows(blocks, maxW) {
  /** @param {number} limit */
  const greedy = (limit) => {
    /** @type {Row[]} */
    const rows = [];
    for (const b of blocks) {
      const row = rows[rows.length - 1];
      if (row && row.w + GAP_X + b.w <= limit) {
        row.items.push(b);
        row.w += GAP_X + b.w;
        row.h = Math.max(row.h, b.h);
      } else {
        rows.push({ items: [b], w: b.w, h: b.h });
      }
    }
    return rows;
  };
  if (blocks.length === 0) {
    return [];
  }
  const count = greedy(maxW).length;
  const total = blocks.reduce((s, b) => s + b.w, 0) + (blocks.length - 1) * GAP_X;
  const widest = Math.max(...blocks.map((b) => b.w));
  // The least width that still needs no more rows: rows of equal length look better than a
  // full row and a stub.
  for (let limit = Math.max(widest, Math.ceil(total / count)); limit < maxW; limit += 8) {
    const rows = greedy(limit);
    if (rows.length <= count) {
      return rows;
    }
  }
  return greedy(maxW);
}

/**
 * @param {LinkGraph} graph
 * @param {string} start id of the start page
 * @param {LayoutOptions} [options]
 * @returns {MapLayout}
 */
export function layoutLinkMap(graph, start, options = {}) {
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
  /** @param {string} id @param {string} title @param {MapNode['kind']} kind @param {boolean} startPage @param {boolean} reachable */
  const baseNode = (id, title, kind, startPage, reachable) => ({
    id, title, kind, start: startPage, reachable, x: 0, y: 0, w: NODE_W, h: NODE_H, level: 0, orphan: false,
    members: [id], chain: /** @type {MapNode['chain']} */ ('none'), group: id, chainPages: 1, hasKids: false, open: false, hidden: 0,
  });
  for (const n of graph.nodes) {
    nodes.set(n.id, baseNode(n.id, n.title, n.external ? 'external' : 'page', n.start, n.reachable));
  }
  for (const m of merged.values()) {
    if (m.broken && !nodes.has(m.to)) {
      nodes.set(m.to, baseNode(m.to, m.to, 'missing', false, false));
    }
  }
  const pageCount = [...nodes.values()].filter((n) => n.kind === 'page').length;

  /** @type {Map<string, MergedEdge[]>} */
  const out = new Map();
  for (const m of merged.values()) {
    out.set(m.from, [...(out.get(m.from) ?? []), m]);
  }
  for (const list of out.values()) {
    list.sort((a, b) => keyOrder(a.keys[0]) - keyOrder(b.keys[0]));
  }
  /** '#' to the next sub-page of the same page: the two belong to one chain. */
  const chainNext = new Map();
  for (const m of merged.values()) {
    if (m.keys.includes('#') && m.to === nextSubPage(m.from) && nodes.get(m.to)?.kind === 'page') {
      chainNext.set(m.from, m.to);
    }
  }

  // ---- groups: a chain of sub-pages is one group ------------------------------------------
  /** @type {Map<string, string[]>} */
  const members = new Map();
  /** @type {Map<string, string>} */
  const headOf = new Map();
  const followers = new Set(chainNext.values());
  for (const n of nodes.values()) {
    if (followers.has(n.id)) {
      continue;
    }
    const list = [n.id];
    for (let next = chainNext.get(n.id); next; next = chainNext.get(next)) {
      list.push(next);
    }
    members.set(n.id, list);
    for (const id of list) {
      headOf.set(id, n.id);
    }
  }

  // ---- spanning forest over the groups, breadth first --------------------------------------
  /** @type {Map<string, string>} */
  const parentOf = new Map();
  /** @type {Map<string, string[]>} */
  const kids = new Map();
  /** @type {Map<string, MergedEdge>} the link a group was first reached by */
  const treeEdge = new Map();
  const seen = new Set();
  /** @type {string[]} */
  const roots = [];

  /** @param {string} root */
  const grow = (root) => {
    seen.add(root);
    roots.push(root);
    let layer = [root];
    while (layer.length > 0) {
      /** @type {string[]} */
      const nextLayer = [];
      for (const g of layer) {
        for (const member of members.get(g) ?? []) {
          for (const m of out.get(member) ?? []) {
            const target = headOf.get(m.to);
            if (target === undefined || seen.has(target) || chainNext.get(member) === m.to) {
              continue;
            }
            seen.add(target);
            parentOf.set(target, g);
            treeEdge.set(target, m);
            kids.set(g, [...(kids.get(g) ?? []), target]);
            nextLayer.push(target);
          }
        }
      }
      layer = nextLayer;
    }
  };

  const startHead = nodes.get(start)?.kind === 'page' ? headOf.get(start) : undefined;
  if (startHead !== undefined) {
    grow(startHead);
  }
  const mainTrees = roots.length;
  // Pages the start page does not reach: begin with those nobody else links to.
  const incoming = new Set(graph.edges.map((e) => e.to));
  const orphans = [...members.keys()].filter((h) => nodes.get(h)?.kind === 'page' && !seen.has(h));
  for (const h of orphans.filter((o) => !(members.get(o) ?? []).some((m) => incoming.has(m)))) {
    if (!seen.has(h)) {
      grow(h);
    }
  }
  for (const h of orphans) {
    if (!seen.has(h)) {
      grow(h);
    }
  }

  /** @type {Map<string, number>} */
  const pagesBelow = new Map();
  /** Pages of all groups below a group. @param {string} g @returns {number} */
  const countBelow = (g) => {
    let n = pagesBelow.get(g);
    if (n === undefined) {
      n = 0;
      for (const k of kids.get(g) ?? []) {
        n += (nodes.get(k)?.kind === 'page' ? (members.get(k) ?? []).length : 0) + countBelow(k);
      }
      pagesBelow.set(g, n);
    }
    return n;
  };

  /** @type {MapModel} */
  const model = {
    headOf,
    parentOf,
    members,
    expandable: [...kids.keys()],
    chainHeads: [...members.entries()].filter(([, l]) => l.length > 1).map(([h]) => h),
    ancestors(page) {
      /** @type {string[]} */
      const list = [];
      for (let g = parentOf.get(headOf.get(page) ?? ''); g !== undefined; g = parentOf.get(g)) {
        list.unshift(g);
      }
      return list;
    },
  };

  // ---- what is open --------------------------------------------------------------------------
  const small = pageCount <= SMALL_PROJECT;
  /** @type {MapState} */
  const state = {
    open: new Set(options.state?.open ?? (small ? model.expandable : [])),
    chains: new Set(options.state?.chains ?? model.chainHeads.filter((h) => small && (members.get(h) ?? []).length < LONG_CHAIN)),
  };

  // ---- measuring and placing ---------------------------------------------------------------
  const view = options.view ?? { w: 1600, h: 900 };

  /**
   * @param {string} head
   * @param {number} level 0 for the start page
   * @param {number[]} widths widest row of children of the start page, of every other page
   * @returns {Block}
   */
  function measure(head, level, widths) {
    const list = members.get(head) ?? [head];
    const expanded = state.chains.has(head) && list.length > 1;
    let chainCols = 1;
    let selfW = NODE_W;
    let selfH = NODE_H;
    if (expanded) {
      chainCols = Math.min(list.length, CHAIN_COLS);
      selfW = chainCols * NODE_W + (chainCols - 1) * CHAIN_GAP;
      selfH = Math.ceil(list.length / chainCols) * NODE_H + (Math.ceil(list.length / chainCols) - 1) * CHAIN_ROW_GAP;
    } else if (list.length > 1) {
      selfW += STACK;
      selfH += STACK;
    }
    const shown = state.open.has(head) ? kids.get(head) ?? [] : [];
    const kidBlocks = shown.map((k) => measure(k, level + 1, widths));
    const rows = splitRows(kidBlocks, widths[Math.min(level, 1)]);
    const rowsW = rows.reduce((w, r) => Math.max(w, r.w), 0);
    const area = Math.max(selfW, rowsW);
    const pad = kidBlocks.length > 0 ? TRUNK_PAD : 0;
    const below = rows.length > 0 ? GAP_Y + rows.reduce((s, r) => s + r.h, 0) + (rows.length - 1) * ROW_GAP : 0;
    return { head, expanded, chainCols, selfW, selfH, kids: kidBlocks, rows, rowsW, area, pad, w: pad + area, h: selfH + below };
  }

  /**
   * @param {number} cols columns of children below a page
   * @param {number} topCols columns of children of the start page: these rows hold whole subtrees
   */
  function compose(cols, topCols) {
    const widths = [topCols, cols].map((c) => c * (NODE_W + GAP_X) - GAP_X);
    /** @type {Map<string, MapNode>} */
    const placed = new Map();
    /** @type {Map<string, MapNode[]>} */
    const groupNodes = new Map();
    /** @type {Map<string, {x: number, y: number}[]>} */
    const routes = new Map();
    /** @type {Map<string, {x: number, y: number}>} */
    const labels = new Map();
    /** @type {Map<string, MapNode>} the box a tree link starts at, by the group it leads to */
    const anchors = new Map();

    /**
     * @param {Block} b
     * @param {number} left
     * @param {number} top
     * @param {number} level
     * @param {boolean} orphan
     * @returns {MapNode} the first box of the group
     */
    function place(b, left, top, level, orphan) {
      const list = members.get(b.head) ?? [b.head];
      const selfLeft = left + b.pad + (b.area - b.selfW) / 2;
      const base = /** @type {MapNode} */ (nodes.get(b.head));
      const shownKids = b.kids.length > 0;
      const allKids = kids.get(b.head) ?? [];
      /** @type {MapNode[]} */
      const boxes = [];
      if (b.expanded) {
        list.forEach((id, i) => {
          const src = /** @type {MapNode} */ (nodes.get(id));
          boxes.push({
            ...src, members: [id], chain: 'open', group: b.head, chainPages: list.length, level, orphan,
            x: selfLeft + (i % b.chainCols) * (NODE_W + CHAIN_GAP),
            y: top + Math.floor(i / b.chainCols) * (NODE_H + CHAIN_ROW_GAP),
          });
        });
      } else {
        boxes.push({ ...base, members: list, chain: list.length > 1 ? 'folded' : 'none', group: b.head, chainPages: list.length, level, orphan, x: selfLeft, y: top });
      }
      for (const box of boxes) {
        placed.set(box.id, box);
      }
      groupNodes.set(b.head, boxes);

      // The lines to the children start at the sub-page that owns the link when the chain is
      // one row, else at the last one, which is at the bottom.
      const last = boxes[boxes.length - 1];
      /** @param {string} child */
      const anchorOf = (child) => {
        if (boxes.length === 1 || b.chainCols < list.length) {
          return last;
        }
        const from = treeEdge.get(child)?.from;
        return boxes.find((x) => x.id === from) ?? last;
      };
      last.hasKids = allKids.length > 0;
      last.open = shownKids;
      last.hidden = shownKids ? 0 : countBelow(b.head);

      const rowsLeft = left + b.pad + (b.area - b.rowsW) / 2;
      const trunkX = rowsLeft - TRUNK_GAP;
      let rowTop = top + b.selfH + GAP_Y;
      let busFirst = 0;
      b.rows.forEach((row, r) => {
        let x = rowsLeft;
        const bus = rowTop - BUS_DROP;
        if (r === 0) {
          busFirst = bus;
        }
        for (const item of row.items) {
          const head = place(item, x, rowTop, level + 1, orphan);
          const from = anchorOf(item.head);
          const ax = from.x + from.w / 2;
          const ay = from.y + from.h;
          const cx = head.x + head.w / 2;
          /** @type {{x: number, y: number}[]} */
          const pts = r === 0
            ? [{ x: ax, y: ay }, { x: ax, y: bus }, { x: cx, y: bus }, { x: cx, y: head.y }]
            : [{ x: ax, y: ay }, { x: ax, y: busFirst }, { x: trunkX, y: busFirst }, { x: trunkX, y: bus }, { x: cx, y: bus }, { x: cx, y: head.y }];
          routes.set(item.head, pts);
          anchors.set(item.head, from);
          labels.set(item.head, { x: cx, y: head.y - BUS_DROP / 2 });
          x += item.w + GAP_X;
        }
        rowTop += row.h + ROW_GAP;
      });
      return boxes[0];
    }

    let width = 0;
    let height = 0;
    /** @type {number | null} */
    let orphanY = null;
    if (mainTrees > 0) {
      const b = measure(roots[0], 0, widths);
      place(b, 0, 0, 0, false);
      width = b.w;
      height = b.h;
    }
    const lost = roots.slice(mainTrees).map((r) => measure(r, 1, widths));
    if (lost.length > 0) {
      // Pages the start page does not reach go into a band of their own below.
      orphanY = height > 0 ? height + GAP_Y * 1.5 : 0;
      let y = orphanY;
      for (const row of splitRows(lost, widths[0])) {
        let x = 0;
        for (const item of row.items) {
          place(item, x, y, 0, true);
          x += item.w + GAP_X;
        }
        width = Math.max(width, row.w);
        y += row.h + ROW_GAP;
      }
      height = y - ROW_GAP;
    }
    return { placed, groupNodes, routes, labels, anchors, width, height, orphanY };
  }

  // The number of columns decides the shape; take the one that lets the whole map show as large
  // as possible in the window (above 1 too: that is the shape closest to the window's). On a tie
  // the wider one: it is closest to a plain row of children.
  /** @param {{width: number, height: number}} c */
  const fitOf = (c) => Math.min((view.w - 2 * FIT_MARGIN) / Math.max(c.width, 1), (view.h - 2 * FIT_MARGIN) / Math.max(c.height, 1));
  function bestComposition() {
    let cols = options.cols ?? MAX_COLS;
    let best = compose(cols, Math.max(cols, MAX_TOP_COLS));
    let bestFit = fitOf(best);
    if (options.cols === undefined) {
      for (let top = MAX_TOP_COLS; top >= MIN_COLS; top--) {
        for (let c = MAX_COLS; c >= MIN_COLS; c--) {
          const candidate = compose(c, Math.max(c, top));
          const fit = fitOf(candidate);
          if (fit > bestFit * 1.02) {
            best = candidate;
            bestFit = fit;
            cols = c;
          }
        }
      }
    }
    return { best, cols, fit: bestFit };
  }

  if (options.state?.open === undefined && !small && mainTrees > 0) {
    // The first levels, as many as still fit the window at a size where the text can be read.
    const layers = [[roots[0]]];
    for (let next = (kids.get(roots[0]) ?? []); next.length > 0; next = next.flatMap((g) => kids.get(g) ?? [])) {
      layers.push(next);
    }
    /** @type {string[]} */
    let chosen = [];
    for (let level = 1; level < layers.length; level++) {
      chosen = layers.slice(0, level).flat().filter((g) => kids.has(g));
      state.open = new Set(chosen);
      if (level > 1 && bestComposition().fit < READABLE_FIT) {
        chosen = layers.slice(0, level - 1).flat().filter((g) => kids.has(g));
        break;
      }
    }
    state.open = new Set(chosen);
  }
  for (const page of options.reveal ?? []) {
    const head = headOf.get(page);
    for (const g of model.ancestors(page)) {
      state.open.add(g);
    }
    if (head !== undefined && head !== page && (members.get(head) ?? []).length > 1) {
      state.chains.add(head);
    }
  }
  const { best, cols } = bestComposition();
  const { placed, groupNodes, routes, labels, anchors, width, height, orphanY } = best;

  // ---- which box shows which page --------------------------------------------------------------
  /** @type {Map<string, string>} */
  const nodeOf = new Map();
  for (const [head, list] of members) {
    /** @type {string | undefined} */
    let g = head;
    while (g !== undefined && !groupNodes.has(g)) {
      g = parentOf.get(g);
    }
    const boxes = g === undefined ? undefined : groupNodes.get(g);
    if (!boxes) {
      continue;
    }
    for (const id of list) {
      // A folded-away page is shown by the box of the page above it that has the toggle.
      nodeOf.set(id, g !== head ? boxes[boxes.length - 1].id : placed.has(id) ? id : boxes[0].id);
    }
  }

  // ---- edges -----------------------------------------------------------------------------
  /** @type {Map<string, MapEdge>} */
  const edges = new Map();
  /** @param {MapEdge} e */
  const addEdge = (e) => {
    const id = `${e.from}\n${e.to}`;
    const old = edges.get(id);
    if (old) {
      old.keys = [...new Set([...old.keys, ...e.keys])].sort((a, b) => keyOrder(a) - keyOrder(b));
      old.implicit = old.implicit && e.implicit;
      old.broken = old.broken || e.broken;
    } else {
      edges.set(id, e);
    }
  };
  /** The box a link is drawn at, if the page shows. @param {string} page */
  const boxOf = (page) => {
    const head = headOf.get(page);
    const id = nodeOf.get(page);
    return head !== undefined && groupNodes.has(head) && id !== undefined ? placed.get(id) : undefined;
  };

  // Tree links first, so that a parallel link is merged into them.
  for (const [child, route] of routes) {
    const m = treeEdge.get(child);
    const from = anchors.get(child);
    const head = groupNodes.get(child)?.[0];
    if (!m || !from || !head) {
      continue;
    }
    addEdge({
      ...m, from: from.id, to: head.id, kind: 'tree',
      x1: route[0].x, y1: route[0].y, x2: route[route.length - 1].x, y2: route[route.length - 1].y,
      points: route, label: labels.get(child),
    });
  }
  for (const m of merged.values()) {
    const a = boxOf(m.from);
    const b = boxOf(m.to);
    if (!a || !b || a === b) {
      continue;
    }
    if (edges.has(`${a.id}\n${b.id}`)) {
      addEdge({ ...m, from: a.id, to: b.id, kind: 'cross', x1: 0, y1: 0, x2: 0, y2: 0 });
      continue;
    }
    /** @type {MapEdge['kind']} */
    let kind = 'cross';
    if (a.chain === 'open' && b.chain === 'open' && a.group === b.group && chainNext.get(m.from) === m.to && m.keys.includes('#')) {
      kind = 'chain';
    } else if (b.y + b.h <= a.y && b.y < a.y) {
      kind = 'back';
    }
    /** @type {{x1: number, y1: number, x2: number, y2: number, points?: {x: number, y: number}[], label?: {x: number, y: number}}} */
    let p;
    if (kind === 'chain' && a.y !== b.y) {
      // The chain wraps: down to the gap between the rows, along it, down again.
      const mid = a.y + a.h + CHAIN_ROW_GAP / 2;
      const pts = [{ x: a.x + a.w / 2, y: a.y + a.h }, { x: a.x + a.w / 2, y: mid }, { x: b.x + b.w / 2, y: mid }, { x: b.x + b.w / 2, y: b.y }];
      p = { x1: pts[0].x, y1: pts[0].y, x2: pts[3].x, y2: pts[3].y, points: pts, label: { x: (pts[1].x + pts[2].x) / 2, y: mid } };
    } else if (kind === 'chain' || (a.y === b.y && b.x !== a.x)) {
      const right = b.x > a.x;
      p = { x1: right ? a.x + a.w : a.x, y1: a.y + a.h / 2, x2: right ? b.x : b.x + b.w, y2: b.y + b.h / 2 };
    } else if (kind === 'back') {
      p = { x1: a.x + a.w / 2, y1: a.y, x2: b.x + b.w / 2, y2: b.y + b.h };
    } else {
      p = { x1: a.x + a.w / 2, y1: a.y + a.h, x2: b.x + b.w / 2, y2: b.y };
    }
    addEdge({ ...m, from: a.id, to: b.id, kind, ...p });
  }

  return { nodes: [...placed.values()], edges: [...edges.values()], width, height, orphanY, state, nodeOf, model, pages: pageCount, cols };
}
