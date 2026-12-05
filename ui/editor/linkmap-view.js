/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The large link map: a full-window dialog with every page of the project as a box
 * (page number, title, a small picture of the page) and every link as an arrow labeled with
 * its key, laid out from the start page downwards (core/linklayout.js). Zoom with the wheel
 * or the buttons, pan by dragging, click a page to edit it, hover or focus a page to see its
 * links. Broken links and pages the start page does not reach are marked, with the messages
 * of validateProject() next to the map.
 *
 * A big offering would be a heap of specks, so the map is folded: the sub-pages of one page
 * are one box with a page count, the deeper menu levels hang below a "+N" button. Only what is
 * open takes room; the buttons, the search and the keyboard open the rest.
 */

import { el } from '../dom.js';
import { t } from '../i18n.js';
import { issueText } from './core-text.js';
import { validateProject, linkGraph } from '../../core/project.js';
import { layoutLinkMap, NODE_W, NODE_H, SMALL_PROJECT } from '../../core/linklayout.js';
import { render, WIDTH, HEIGHT } from '../../core/render.js';

/** @typedef {import('../../core/types').Project} Project */
/** @typedef {import('../../core/linklayout.js').MapNode} MapNode */
/** @typedef {import('../../core/linklayout.js').MapEdge} MapEdge */

const NS = 'http://www.w3.org/2000/svg';
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 3;
/** Below this zoom the boxes show only the page number, in a size that stays readable. */
const COMPACT_BELOW = 0.5;
/** The map opens at least this large: the text of a box can be read. */
const READABLE_ZOOM = 0.7;
/** "Fit" never goes below this: a map that needs a smaller zoom is folded, not shrunk. */
const FIT_MIN_ZOOM = 0.6;
const SEARCH_RESULTS = 12;
const THUMB_W = NODE_W - 16;
const THUMB_H = Math.round(THUMB_W * HEIGHT / WIDTH);
/** More boxes than this get no pictures: rendering them all would stall the dialog. */
const MAX_THUMBS = 250;
const TITLE_CHARS = 22;
const DRAG_PIXELS = 4;

/**
 * @param {string} tag
 * @param {Record<string, string | number>} [attrs]
 * @param {...(Node | string)} children
 * @returns {SVGElement}
 */
function svg(tag, attrs = {}, ...children) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  node.append(...children);
  return /** @type {SVGElement} */ (node);
}

/** @param {number} n @param {number} lo @param {number} hi */
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/**
 * A page as a small picture, as a data URL.
 *
 * @param {import('../../core/types').PageDocument} doc
 * @param {HTMLCanvasElement} full scratch canvas of the size of the screen
 * @param {HTMLCanvasElement} small scratch canvas of the size of the picture
 * @returns {string}
 */
function thumbnail(doc, full, small) {
  const rgba = render(/** @type {any} */ (doc));
  const ctx = /** @type {CanvasRenderingContext2D} */ (full.getContext('2d'));
  ctx.putImageData(new ImageData(new Uint8ClampedArray(rgba), WIDTH, HEIGHT), 0, 0);
  const sctx = /** @type {CanvasRenderingContext2D} */ (small.getContext('2d'));
  sctx.imageSmoothingQuality = 'high';
  sctx.drawImage(full, 0, 0, small.width, small.height);
  return small.toDataURL('image/png');
}

/** @param {string} text @param {number} max */
const shorten = (text, max) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}...` : text);

/**
 * Point on the curve of an arrow, where its label sits.
 *
 * @param {MapEdge} e
 * @param {number} u 0 to 1
 * @returns {{x: number, y: number}}
 */
function pointOn(e, u) {
  const [c1, c2] = controls(e);
  const m = 1 - u;
  return {
    x: m * m * m * e.x1 + 3 * m * m * u * c1.x + 3 * m * u * u * c2.x + u * u * u * e.x2,
    y: m * m * m * e.y1 + 3 * m * m * u * c1.y + 3 * m * u * u * c2.y + u * u * u * e.y2,
  };
}

/**
 * @param {MapEdge} e
 * @returns {[{x: number, y: number}, {x: number, y: number}]}
 */
function controls(e) {
  const dx = e.x2 - e.x1;
  const dy = e.y2 - e.y1;
  if (e.kind === 'chain') {
    return [{ x: e.x1 + dx / 3, y: e.y1 }, { x: e.x1 + (2 * dx) / 3, y: e.y2 }];
  }
  if (e.kind === 'back') {
    // Leave the page upwards and come in from below, bulging to the side so the curve does
    // not run through the boxes in between.
    const side = e.x1 <= e.x2 ? -1 : 1;
    const bulge = 50 + Math.abs(dx) * 0.15;
    return [{ x: e.x1 + side * bulge, y: e.y1 - 60 }, { x: e.x2 + side * bulge, y: e.y2 + 60 }];
  }
  if (Math.abs(dy) < 1) {
    return [{ x: e.x1 + dx * 0.25, y: e.y1 - 70 }, { x: e.x2 - dx * 0.25, y: e.y2 - 70 }];
  }
  return [{ x: e.x1, y: e.y1 + dy * 0.5 }, { x: e.x2, y: e.y2 - dy * 0.5 }];
}

/** @param {MapEdge} e */
function pathOf(e) {
  if (e.points) {
    return e.points.map((q, i) => `${i === 0 ? 'M' : 'L'}${q.x},${q.y}`).join(' ');
  }
  const [c1, c2] = controls(e);
  return `M${e.x1},${e.y1} C${c1.x},${c1.y} ${c2.x},${c2.y} ${e.x2},${e.y2}`;
}

/** "a-e" for the sub-pages of a chain. @param {string[]} members */
const chainRange = (members) => `${members[0].slice(-1)}-${members[members.length - 1].slice(-1)}`;

/** The title of a chain without the "2/5" that numbers its sub-pages. @param {string} title */
const stripPart = (title) => title.replace(/\s+\d+\/\d+$/, '');

/** Text for a search: no case, no accents. @param {string} text */
const fold = (text) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Open the large link map. Resolves when it is closed.
 *
 * @param {object} args
 * @param {Project} args.project
 * @param {string | null} args.current page being edited, shown highlighted
 * @param {(id: string) => void} args.onSelect called when the user picks a page; the map closes first
 * @returns {Promise<void>}
 */
export function openLinkMap({ project, current, onSelect }) {
  return new Promise((resolve) => {
    const graph = linkGraph(project);
    const issues = validateProject(project);
    /** @type {Map<string, import('../../core/types').ProjectIssue[]>} */
    const issuesOf = new Map();
    for (const i of issues) {
      if (i.page) {
        issuesOf.set(i.page, [...(issuesOf.get(i.page) ?? []), i]);
      }
    }

    const dialog = /** @type {HTMLDialogElement} */ (el('dialog', { class: 'linkmap-dialog', 'aria-label': t('project.linkmap.big.title') }));
    const stage = el('div', { class: 'lm-stage' });
    const root = svg('svg', { class: 'lm', role: 'group', 'aria-label': t('project.linkmap.label') });
    root.append(svg('defs', {},
      ...[['lm-arrow', 'arrow'], ['lm-arrow-bad', 'arrow broken'], ['lm-arrow-hl', 'arrow hl']].map(([id, cls]) =>
        svg('marker', { id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 9, markerHeight: 9, markerUnits: 'userSpaceOnUse', orient: 'auto' },
          svg('path', { d: 'M0,0 L10,5 L0,10 z', class: cls })))));
    const viewport = svg('g', { class: 'lm-viewport' });
    root.append(viewport);
    stage.append(root);
    const size = () => ({ w: stage.clientWidth || 800, h: stage.clientHeight || 500 });

    // ---- the layout, redone whenever something is opened or folded -----------------------------
    /** @type {import('../../core/linklayout.js').MapLayout} */
    let layout = layoutLinkMap(graph, project.start, { view: size(), reveal: current ? [current] : [] });
    /** @type {Map<string, SVGElement>} */
    let edgeEls = new Map();
    /** @type {Map<string, SVGElement>} */
    let nodeEls = new Map();
    /** @type {Map<string, MapNode>} */
    let byId = new Map();
    /** @type {Map<string, Set<string>>} */
    let linked = new Map();
    /** @type {Map<string, string>} page id -> picture */
    const thumbs = new Map();
    let generation = 0;
    let closed = false;
    /** @type {string | null} */
    let found = null;
    root.classList.toggle('many', layout.pages > SMALL_PROJECT);

    /** @param {string} id */
    const nodeIdOf = (id) => layout.nodeOf.get(id) ?? null;

    let drawing = false;
    function draw() {
      generation++;
      // Taking the boxes out fires blur events on the focused one; keep its place for the new boxes.
      const focused = /** @type {Element | null} */ (viewport.querySelector('.node:focus'))?.getAttribute('data-id') ?? null;
      drawing = true;
      viewport.replaceChildren();
      drawing = false;
      edgeEls = new Map();
      nodeEls = new Map();
      byId = new Map(layout.nodes.map((n) => [n.id, n]));
      linked = new Map(layout.nodes.map((n) => [n.id, new Set()]));
      for (const e of layout.edges) {
        linked.get(e.from)?.add(e.to);
        linked.get(e.to)?.add(e.from);
      }
      if (layout.orphanY !== null) {
        viewport.append(svg('text', { class: 'lm-band', x: 0, y: layout.orphanY - 18 }, t('project.linkmap.band.unreachable')));
        viewport.append(svg('line', { class: 'lm-band-line', x1: 0, y1: layout.orphanY - 34, x2: Math.max(layout.width, 600), y2: layout.orphanY - 34 }));
      }
      const edgeLayer = svg('g', { class: 'lm-edges' });
      const nodeLayer = svg('g', { class: 'lm-nodes' });
      viewport.append(edgeLayer, nodeLayer);

      layout.edges.forEach((e, i) => {
        const note = e.broken ? t('project.linkmap.edge.missing') : e.implicit ? t('project.linkmap.edge.implicit') : '';
        const marker = e.broken ? 'lm-arrow-bad' : 'lm-arrow';
        const label = e.keys.join(', ');
        const at = e.label ?? pointOn(e, e.kind === 'chain' ? 0.5 : 0.62);
        const w = label.length * 7.5 + 10;
        const g = svg('g', { class: `edge ${e.kind}${e.implicit ? ' implicit' : ''}${e.broken ? ' broken' : ''}`, 'data-from': e.from, 'data-to': e.to },
          svg('path', { d: pathOf(e), 'marker-end': `url(#${marker})`, 'data-marker': marker }),
          svg('rect', { class: 'lm-key-bg', x: at.x - w / 2, y: at.y - 9, width: w, height: 18, rx: 9 }),
          svg('text', { class: 'lm-key', x: at.x, y: at.y + 4.5, 'text-anchor': 'middle' }, label),
          svg('title', {}, `${e.from} --${label}--> ${e.to}${note ? ` (${note})` : ''}`));
        edgeEls.set(String(i), g);
        edgeLayer.append(g);
      });

      for (const n of layout.nodes) {
        const g = nodeBox(n);
        nodeEls.set(n.id, g);
        nodeLayer.append(g);
      }
      for (const [id, g] of nodeEls) {
        g.addEventListener('mouseenter', () => highlight(id));
        g.addEventListener('mouseleave', () => highlight(null));
        g.addEventListener('focus', () => {
          highlight(id);
          reveal(id);
        });
        g.addEventListener('blur', () => highlight(null));
        if (byId.get(id)?.kind !== 'external') {
          g.addEventListener('click', () => {
            if (!dragged) {
              choose(id);
            }
          });
        }
      }
      if (found && nodeEls.has(found)) {
        nodeEls.get(found)?.classList.add('found');
      }
      queuePictures();
      applyFolded();
      if (focused && nodeEls.has(focused)) {
        nodeEls.get(focused)?.focus({ preventScroll: true });
      }
    }

    /**
     * A small round button on a box. It takes the click itself, so the page does not open.
     *
     * @param {string} cls
     * @param {number} cx
     * @param {number} cy
     * @param {number} w
     * @param {string} text
     * @param {string} tip
     * @param {() => void} run
     */
    function pill(cls, cx, cy, w, text, tip, run) {
      const g = svg('g', { class: `pill ${cls}`, role: 'button', 'aria-label': tip },
        svg('rect', { x: cx - w / 2, y: cy - 11, width: w, height: 22, rx: 11 }),
        svg('text', { x: cx, y: cy + 5, 'text-anchor': 'middle' }, text),
        svg('title', {}, tip));
      g.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (!dragged) {
          run();
        }
      });
      g.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      return g;
    }

    /** @param {MapNode} n */
    function nodeBox(n) {
      const messages = n.members.flatMap((m) => issuesOf.get(m) ?? []).filter((i) => i.severity !== 'info');
      const hasError = messages.some((i) => i.severity === 'error') || n.kind === 'missing';
      const tags = [n.start ? t('project.linkmap.node.start') : '', n.kind === 'external' ? t('project.linkmap.node.external') : n.kind === 'missing' ? t('project.linkmap.node.missing') : n.orphan ? t('project.linkmap.node.unreachable') : ''].filter(Boolean);
      const isCurrent = current !== null && (n.id === current || n.members.includes(current));
      const cls = ['node', n.kind, isCurrent ? 'current' : '', n.start ? 'start' : '', n.orphan ? 'unreachable' : '', n.chain === 'folded' ? 'stack' : '', hasError ? 'bad' : messages.length > 0 ? 'warn' : ''].filter(Boolean).join(' ');
      const g = svg('g', { class: cls, transform: `translate(${n.x},${n.y})`, 'data-id': n.id });
      if (n.chain === 'folded') {
        g.append(svg('rect', { class: 'box behind', x: 10, y: 10, width: n.w, height: n.h, rx: 9 }), svg('rect', { class: 'box behind', x: 5, y: 5, width: n.w, height: n.h, rx: 9 }));
      }
      g.append(svg('rect', { class: 'box', width: n.w, height: n.h, rx: 9 }));
      if (n.kind === 'page') {
        g.append(svg('rect', { class: 'thumb-bg', x: 8, y: 8, width: THUMB_W, height: THUMB_H }));
        const img = svg('image', { class: 'thumb', x: 8, y: 8, width: THUMB_W, height: THUMB_H, 'data-id': n.id });
        const known = thumbs.get(n.id);
        if (known) {
          img.setAttribute('href', known);
        }
        g.append(img);
      } else {
        g.append(svg('text', { class: 'ghost', x: n.w / 2, y: 8 + THUMB_H / 2 + 14, 'text-anchor': 'middle' }, n.kind === 'missing' ? '?' : '>>'));
      }
      const title = n.chain === 'folded' ? stripPart(n.title) : n.title;
      g.append(svg('text', { class: 'nid', x: 10, y: 8 + THUMB_H + 20 }, n.id));
      if (n.kind === 'page') {
        g.append(svg('text', { class: 'ttl', x: 10, y: 8 + THUMB_H + 38 }, shorten(title, TITLE_CHARS)));
      }
      if (tags.length > 0) {
        g.append(svg('text', { class: 'tag', x: n.w - 8, y: 8 + THUMB_H + 20, 'text-anchor': 'end' }, tags.join(', ')));
      }
      if (messages.length > 0 || n.kind === 'missing') {
        g.append(svg('circle', { class: 'flag', cx: n.w - 4, cy: 4, r: 11 }), svg('text', { class: 'flag-t', x: n.w - 4, y: 9, 'text-anchor': 'middle' }, '!'));
      }
      const range = chainRange(layout.model.members.get(n.group) ?? n.members);
      if (n.chain === 'folded') {
        g.append(pill('chain', n.w / 2, 8 + THUMB_H - 2, 112, t('project.linkmap.chain.pages', { range, n: n.chainPages }), t('project.linkmap.chain.open.title', { n: n.chainPages }), () => toggleChain(n)));
      } else if (n.chain === 'open' && n.id === n.group) {
        g.append(pill('chain', n.w - 30, 8 + THUMB_H - 2, 52, range, t('project.linkmap.chain.close.title', { n: n.chainPages }), () => toggleChain(n)));
      }
      if (n.hasKids) {
        const label = n.open ? '-' : t('project.linkmap.kids.more', { n: n.hidden });
        const tip = n.open ? t('project.linkmap.kids.close.title') : t('project.linkmap.kids.open.title', { n: n.hidden });
        g.append(pill(n.open ? 'kids open' : 'kids', n.w / 2, n.h + 10, n.open ? 24 : Math.max(44, label.length * 9 + 16), label, tip, () => toggleKids(n)));
      }
      const tip = [`${n.id}: ${title}`, ...(n.chain === 'folded' ? [t('project.linkmap.chain.pages', { range, n: n.chainPages })] : []), ...tags.map((x) => `(${x})`), ...messages.map((i) => `- ${issueText(i)}`)];
      g.append(svg('title', {}, tip.join('\n')));
      if (n.kind !== 'external') {
        g.setAttribute('tabindex', '0');
        g.setAttribute('role', 'button');
        g.setAttribute('aria-label', [t('project.linkmap.node.label', { id: n.id, title }), ...(n.chain === 'folded' ? [t('project.linkmap.chain.pages', { range, n: n.chainPages })] : []), ...tags, ...messages.map((i) => issueText(i))].join('. '));
      }
      return g;
    }

    // ---- highlighting ------------------------------------------------------------------
    /** @param {string | null} id */
    function highlight(id) {
      if (drawing) {
        return;
      }
      root.classList.toggle('hovering', id !== null);
      layout.edges.forEach((e, i) => {
        const g = /** @type {SVGElement} */ (edgeEls.get(String(i)));
        const on = id !== null && (e.from === id || e.to === id);
        g.classList.toggle('hl', on);
        const path = /** @type {SVGElement} */ (g.querySelector('path'));
        path.setAttribute('marker-end', `url(#${on && !e.broken ? 'lm-arrow-hl' : path.getAttribute('data-marker')})`);
      });
      for (const [nid, g] of nodeEls) {
        g.classList.toggle('hl', nid === id || (id !== null && linked.get(id)?.has(nid) === true));
      }
    }

    // ---- folding -----------------------------------------------------------------------------
    /**
     * Lay out again after something was opened or folded; the box that was acted on stays where
     * it is on the screen, so the map does not jump under the pointer.
     *
     * @param {string | null} anchorId
     */
    function relayout(anchorId) {
      const before = anchorId ? byId.get(anchorId) : undefined;
      const screenX = before ? before.x * k + tx : 0;
      const screenY = before ? before.y * k + ty : 0;
      layout = layoutLinkMap(graph, project.start, { view: size(), state: layout.state });
      draw();
      const after = anchorId ? byId.get(anchorId) : undefined;
      if (before && after) {
        tx = screenX - after.x * k;
        ty = screenY - after.y * k;
        userMoved = true;
      }
      apply();
    }
    /** @param {MapNode} n */
    function toggleKids(n) {
      if (!layout.state.open.delete(n.group)) {
        layout.state.open.add(n.group);
      }
      relayout(n.id);
    }
    /** @param {MapNode} n */
    function toggleChain(n) {
      if (!layout.state.chains.delete(n.group)) {
        layout.state.chains.add(n.group);
      }
      relayout(n.group);
    }
    function foldedPages() {
      return layout.nodes.reduce((sum, n) => sum + n.hidden, 0);
    }
    function applyFolded() {
      const n = foldedPages();
      foldedHint.textContent = n > 0 ? t('project.linkmap.folded', { n }) : '';
    }
    function openAll() {
      layout.state.open = new Set(layout.model.expandable);
      relayout(null);
      fit();
    }
    function closeAll() {
      const first = layout.model.headOf.get(project.start);
      layout.state.open = new Set(first ? [first] : []);
      relayout(null);
      fit();
    }
    /**
     * Show a page: open what is above it and center it.
     * @param {string} id
     */
    function goTo(id) {
      found = null;
      layout = layoutLinkMap(graph, project.start, { view: size(), state: layout.state, reveal: [id] });
      draw();
      const nid = nodeIdOf(id);
      if (nid) {
        found = nid;
        nodeEls.get(nid)?.classList.add('found');
        focusPage(nid);
        setTimeout(() => {
          nodeEls.get(nid)?.classList.remove('found');
          if (found === nid) {
            found = null;
          }
        }, 4000);
      }
    }

    // ---- zoom and pan ------------------------------------------------------------------
    let k = 1;
    let tx = 0;
    let ty = 0;
    let userMoved = false;
    /** The way the map was last fitted, so a resize of the window fits it the same way. */
    let fitOpening = true;

    function apply() {
      viewport.setAttribute('transform', `translate(${tx},${ty}) scale(${k})`);
      root.style.setProperty('--inv', String(1 / k));
      root.classList.toggle('compact', k < COMPACT_BELOW);
      zoomLabel.textContent = `${Math.round(k * 100)} %`;
    }
    /** @param {number} nk @param {number} cx @param {number} cy zoom around this point of the stage */
    function zoomAt(nk, cx, cy) {
      nk = clamp(nk, MIN_ZOOM, MAX_ZOOM);
      tx = cx - ((cx - tx) / k) * nk;
      ty = cy - ((cy - ty) / k) * nk;
      k = nk;
      userMoved = true;
      apply();
    }
    /**
     * Fit what is open, but never below a zoom where the text can be read; if it does not fit
     * then, start at the page being edited (or the start page) and let the user pan.
     * @param {boolean} [initial] opening: also never zoom out below the readable size, never in beyond 100 %
     */
    function fit(initial = false) {
      fitOpening = initial;
      const { w, h } = size();
      const margin = 36;
      const mapW = Math.max(layout.width, NODE_W);
      const mapH = Math.max(layout.height, NODE_H);
      const whole = Math.min((w - 2 * margin) / mapW, (h - 2 * margin) / mapH, 1);
      k = clamp(whole, initial ? READABLE_ZOOM : FIT_MIN_ZOOM, MAX_ZOOM);
      if (whole >= k - 1e-6) {
        tx = (w - mapW * k) / 2;
        ty = Math.max(margin, (h - mapH * k) / 2);
      } else {
        const focus = byId.get(nodeIdOf(current ?? '') ?? '') ?? byId.get(nodeIdOf(project.start) ?? '');
        const onStart = !current || focus === byId.get(nodeIdOf(project.start) ?? '');
        const cx = focus ? focus.x + focus.w / 2 : mapW / 2;
        tx = w / 2 - cx * k;
        ty = onStart || !focus ? margin : h / 2 - (focus.y + focus.h / 2) * k;
      }
      userMoved = false;
      apply();
    }
    /** Pan so that a page is inside the view, without changing the zoom. @param {string} id */
    function reveal(id) {
      const n = byId.get(id);
      if (!n) {
        return;
      }
      const { w, h } = size();
      const pad = 24;
      const left = n.x * k + tx;
      const top = n.y * k + ty;
      if (left < pad) {
        tx += pad - left;
      } else if (left + n.w * k > w - pad) {
        tx -= left + n.w * k - (w - pad);
      }
      if (top < pad) {
        ty += pad - top;
      } else if (top + n.h * k > h - pad) {
        ty -= top + n.h * k - (h - pad);
      }
      apply();
    }
    /** Center a page and zoom to a size where its text can be read. @param {string} id */
    function focusPage(id) {
      const n = byId.get(nodeIdOf(id) ?? '') ?? byId.get(id);
      if (!n) {
        return;
      }
      const { w, h } = size();
      k = clamp(Math.max(k, 0.8), MIN_ZOOM, MAX_ZOOM);
      tx = w / 2 - (n.x + n.w / 2) * k;
      ty = h / 2 - (n.y + n.h / 2) * k;
      userMoved = true;
      apply();
      nodeEls.get(n.id)?.focus({ preventScroll: true });
    }

    stage.addEventListener('wheel', (ev) => {
      ev.preventDefault();
      const r = stage.getBoundingClientRect();
      const speed = ev.ctrlKey ? 0.01 : 0.0018;
      zoomAt(k * Math.exp(-ev.deltaY * speed), ev.clientX - r.left, ev.clientY - r.top);
    }, { passive: false });

    let dragged = false;
    stage.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0) {
        return;
      }
      const startX = ev.clientX;
      const startY = ev.clientY;
      const [ox, oy] = [tx, ty];
      dragged = false;
      const move = (/** @type {PointerEvent} */ m) => {
        if (!dragged && Math.hypot(m.clientX - startX, m.clientY - startY) < DRAG_PIXELS) {
          return;
        }
        dragged = true;
        userMoved = true;
        stage.classList.add('panning');
        tx = ox + m.clientX - startX;
        ty = oy + m.clientY - startY;
        apply();
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        stage.classList.remove('panning');
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });

    // ---- choosing a page -----------------------------------------------------------------
    /** @param {string} id */
    function choose(id) {
      dialog.close();
      onSelect(id);
    }
    /** Nearest page in a direction, for the arrow keys on a focused page. @param {string} from @param {string} dir */
    function neighbor(from, dir) {
      const a = byId.get(from);
      if (!a) {
        return null;
      }
      const [dx, dy] = dir === 'ArrowRight' ? [1, 0] : dir === 'ArrowLeft' ? [-1, 0] : dir === 'ArrowDown' ? [0, 1] : [0, -1];
      let best = null;
      let bestScore = Infinity;
      for (const n of layout.nodes) {
        if (n === a || n.kind === 'external') {
          continue;
        }
        const vx = n.x + n.w / 2 - (a.x + a.w / 2);
        const vy = n.y + n.h / 2 - (a.y + a.h / 2);
        const along = vx * dx + vy * dy;
        if (along <= 1) {
          continue;
        }
        const across = Math.abs(vx * dy - vy * dx);
        // Prefer pages straight ahead over nearer ones off to the side.
        const score = along + across * 2.5;
        if (score < bestScore) {
          best = n;
          bestScore = score;
        }
      }
      return best;
    }
    stage.addEventListener('keydown', (ev) => {
      const { w, h } = size();
      const onNode = /** @type {Element} */ (ev.target).closest?.('.node');
      const id = onNode?.getAttribute('data-id') ?? null;
      const step = 80;
      const node = id ? byId.get(id) : undefined;
      if ((ev.key === 'Enter' || ev.key === ' ') && id) {
        ev.preventDefault();
        choose(id);
      } else if (ev.key.startsWith('Arrow')) {
        ev.preventDefault();
        const target = id ? neighbor(id, ev.key) : null;
        if (id && target) {
          nodeEls.get(target.id)?.focus({ preventScroll: true });
        } else if (!id) {
          [tx, ty] = [tx + (ev.key === 'ArrowLeft' ? step : ev.key === 'ArrowRight' ? -step : 0), ty + (ev.key === 'ArrowUp' ? step : ev.key === 'ArrowDown' ? -step : 0)];
          userMoved = true;
          apply();
        }
      } else if ((ev.key === 't' || ev.key === 'T') && node) {
        ev.preventDefault();
        const refocus = node.id;
        if (node.hasKids && ev.key === 't') {
          toggleKids(node);
        } else if (node.chainPages > 1) {
          toggleChain(node);
        }
        nodeEls.get(refocus)?.focus({ preventScroll: true });
      } else if (ev.key === '+' || ev.key === '=') {
        zoomAt(k * 1.25, w / 2, h / 2);
      } else if (ev.key === '-') {
        zoomAt(k / 1.25, w / 2, h / 2);
      } else if (ev.key === '0') {
        fit();
      } else if (ev.key === '1') {
        zoomAt(1, w / 2, h / 2);
      } else if (ev.key === 'Home') {
        focusPage(project.start);
      }
    });

    // ---- chrome ----------------------------------------------------------------------------
    const zoomLabel = el('span', { class: 'lm-zoom', 'aria-live': 'polite' });
    const foldedHint = el('span', { class: 'hint lm-folded' });
    const centerOf = () => ({ w: size().w / 2, h: size().h / 2 });
    const button = (/** @type {string} */ text, /** @type {string} */ title, /** @type {() => void} */ run) =>
      el('button', { class: 'btn small', type: 'button', text, title, 'aria-label': title, onclick: run });
    const backToggle = /** @type {HTMLInputElement} */ (el('input', { type: 'checkbox', id: 'lm-back' }));
    backToggle.addEventListener('change', () => root.classList.toggle('show-back', backToggle.checked));

    // Search: a page by number or title; picking one opens what is above it.
    const searchBox = /** @type {HTMLInputElement} */ (el('input', { class: 'lm-search', type: 'search', placeholder: t('project.linkmap.search.placeholder'), 'aria-label': t('project.linkmap.search.label'), autocomplete: 'off' }));
    const results = el('ul', { class: 'lm-results', role: 'listbox' });
    results.hidden = true;
    /** @type {string[]} */
    let matches = [];
    function search() {
      const q = fold(searchBox.value.trim());
      results.replaceChildren();
      matches = [];
      if (q) {
        const ids = Object.keys(project.pages);
        const byNumber = ids.filter((id) => id.startsWith(q));
        const byText = ids.filter((id) => !id.startsWith(q) && (id.includes(q) || fold(project.pages[id].title).includes(q)));
        // One hit per chain of sub-pages: the first that matches.
        const chains = new Set();
        matches = [...byNumber, ...byText].filter((id) => {
          const head = layout.model.headOf.get(id) ?? id;
          return chains.has(head) ? false : (chains.add(head), true);
        }).slice(0, SEARCH_RESULTS);
      }
      for (const id of matches) {
        results.append(el('li', { role: 'option' },
          el('button', { class: 'link', type: 'button', onclick: () => pick(id) },
            el('span', { class: 'rid', text: id }), el('span', { text: project.pages[id].title }))));
      }
      if (q && matches.length === 0) {
        results.append(el('li', { class: 'none', text: t('project.linkmap.search.none') }));
      }
      results.hidden = !q;
    }
    /** @param {string} id */
    function pick(id) {
      results.hidden = true;
      goTo(id);
    }
    searchBox.addEventListener('input', search);
    searchBox.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Enter' && matches.length > 0) {
        ev.preventDefault();
        pick(matches[0]);
      } else if (ev.key === 'Escape' && !results.hidden) {
        ev.preventDefault();
        ev.stopPropagation();
        results.hidden = true;
      }
    });

    const side = el('aside', { class: 'lm-side', 'aria-label': t('project.linkmap.problems') });
    const errors = issues.filter((i) => i.severity === 'error').length;
    side.append(el('h3', { text: issues.length === 0 ? t('project.problems.summary.none') : t('project.problems.summary', { errors, others: issues.length - errors }) }));
    if (issues.length === 0) {
      side.append(el('p', { class: 'hint', text: t('project.problems.none') }));
    }
    const list = el('ul', { class: 'problems' });
    for (const i of issues) {
      const page = i.page && project.pages[i.page] ? i.page : null;
      list.append(el('li', { class: `problem ${i.severity === 'info' ? 'warning' : i.severity}` },
        el('span', { class: 'sev', text: t(`project.sev.${i.severity}`) }),
        el('span', { text: issueText(i) }),
        page ? el('button', { class: 'link', type: 'button', text: page, title: t('project.linkmap.show'), onclick: () => goTo(page) }) : null));
    }
    side.append(list);
    side.append(el('h3', { text: t('project.linkmap.legend') }), el('ul', { class: 'lm-legend' },
      el('li', { class: 'lg-start', text: t('project.linkmap.legend.start') }),
      el('li', { class: 'lg-tree', text: t('project.linkmap.legend.tree') }),
      el('li', { class: 'lg-chain', text: t('project.linkmap.legend.chain') }),
      el('li', { class: 'lg-fold', text: t('project.linkmap.legend.fold') }),
      el('li', { class: 'lg-implicit', text: t('project.linkmap.legend.implicit') }),
      el('li', { class: 'lg-bad', text: t('project.linkmap.legend.broken') }),
      el('li', { class: 'lg-lost', text: t('project.linkmap.legend.unreachable') })),
    el('p', { class: 'hint', text: t('project.linkmap.keys') }));

    dialog.append(
      el('div', { class: 'lm-head' },
        el('h2', { text: t('project.linkmap.big.title') }),
        el('span', { class: 'hint', text: t('project.linkmap.count', { pages: layout.pages, links: graph.edges.length }) }),
        foldedHint,
        el('div', { class: 'lm-tools' },
          el('div', { class: 'lm-searchwrap' }, searchBox, results),
          button(t('project.linkmap.openAll'), t('project.linkmap.openAll.title'), openAll),
          button(t('project.linkmap.closeAll'), t('project.linkmap.closeAll.title'), closeAll),
          button('-', t('project.linkmap.zoomOut'), () => zoomAt(k / 1.25, centerOf().w, centerOf().h)),
          zoomLabel,
          button('+', t('project.linkmap.zoomIn'), () => zoomAt(k * 1.25, centerOf().w, centerOf().h)),
          button(t('project.linkmap.fit'), t('project.linkmap.fit.title'), () => fit()),
          button('100 %', t('project.linkmap.actual'), () => zoomAt(1, centerOf().w, centerOf().h)),
          current && project.pages[current] ? button(t('project.linkmap.current'), t('project.linkmap.current.title'), () => goTo(/** @type {string} */ (current))) : null,
          el('label', { class: 'lm-check', for: 'lm-back' }, backToggle, el('span', { text: t('project.linkmap.showBack') })),
          el('button', { class: 'btn small', type: 'button', text: t('project.linkmap.close'), onclick: () => dialog.close() }))),
      el('div', { class: 'lm-body' }, stage, side));

    dialog.addEventListener('close', () => {
      observer.disconnect();
      closed = true;
      dialog.remove();
      resolve();
    });
    document.body.append(dialog);
    dialog.showModal();
    // Fitting changes the size of nothing the observer watches, but the hint line above the map
    // can appear or vanish with a layout: do it after the browser has finished this round.
    const observer = new ResizeObserver(() => {
      requestAnimationFrame(() => {
        if (!userMoved && !closed) {
          fit(fitOpening);
        }
      });
    });
    observer.observe(stage);
    // The first layout was made before the dialog had a size; make it again for the real one.
    layout = layoutLinkMap(graph, project.start, { view: size(), state: layout.state, reveal: current ? [current] : [] });
    draw();
    fit(true);

    // Pictures last, a few per turn, so the map is usable at once; only for boxes that show.
    function queuePictures() {
      if (layout.nodes.length > MAX_THUMBS) {
        return;
      }
      const mine = generation;
      const full = document.createElement('canvas');
      full.width = WIDTH;
      full.height = HEIGHT;
      const small = document.createElement('canvas');
      small.width = THUMB_W * 2;
      small.height = THUMB_H * 2;
      const todo = layout.nodes.filter((n) => n.kind === 'page' && !thumbs.has(n.id));
      const batch = () => {
        for (let i = 0; i < 6 && todo.length > 0 && !closed && mine === generation; i++) {
          const n = /** @type {MapNode} */ (todo.shift());
          const page = project.pages[n.id];
          if (page) {
            const url = thumbnail(page.doc, full, small);
            thumbs.set(n.id, url);
            nodeEls.get(n.id)?.querySelector('image')?.setAttribute('href', url);
          }
        }
        if (todo.length > 0 && !closed && mine === generation) {
          setTimeout(batch, 0);
        }
      };
      setTimeout(batch, 0);
    }

    // Keyboard focus starts on the page being edited, or the start page.
    const first = nodeIdOf(current && project.pages[current] ? current : project.start);
    if (first && nodeEls.has(first)) {
      nodeEls.get(first)?.focus({ preventScroll: true });
    } else {
      stage.tabIndex = 0;
      stage.focus();
    }
  });
}
