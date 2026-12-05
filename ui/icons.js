/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The few icons of the top bar, drawn here as SVG so that the editor needs no icon
 * font or image files and works offline and from the single-file build alike.
 *
 * They are drawn on a 16 x 16 grid with currentColor, so they follow the button's text color
 * (dark on light buttons, white on the pressed ones).
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Path data per icon; each element is [tag, attributes]. */
const ICONS = /** @type {const} */ ({
  view: [
    ['path', { d: 'M1 8s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5z', fill: 'none', 'stroke-width': '1.3' }],
    ['circle', { cx: '8', cy: '8', r: '2.2', fill: 'currentColor', stroke: 'none' }],
  ],
  edit: [
    ['path', { d: 'M2 14l1-4 8-8 3 3-8 8-4 1zM9.5 3.5l3 3', fill: 'none', 'stroke-width': '1.3' }],
  ],
  browse: [
    ['rect', { x: '1.5', y: '2', width: '13', height: '9', rx: '1', fill: 'none', 'stroke-width': '1.3' }],
    ['path', { d: 'M5 14h6M8 11v3', fill: 'none', 'stroke-width': '1.3' }],
  ],
  bytes: [
    ['path', { d: 'M5 2.5C3 2.5 3.5 6 2 8c1.5 2 1 5.5 3 5.5M11 2.5c2 0 1.5 3.5 3 5.5-1.5 2-1 5.5-3 5.5', fill: 'none', 'stroke-width': '1.3' }],
  ],
  fullscreen: [
    ['path', { d: 'M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4', fill: 'none', 'stroke-width': '1.5' }],
  ],
  modem: [
    ['rect', { x: '1.5', y: '8', width: '13', height: '5', rx: '1', fill: 'none', 'stroke-width': '1.3' }],
    ['circle', { cx: '4.5', cy: '10.5', r: '1', fill: 'currentColor', stroke: 'none' }],
    ['path', { d: 'M6 5.5a3 3 0 0 1 4 0M4.5 3.5a5.5 5.5 0 0 1 7 0', fill: 'none', 'stroke-width': '1.2' }],
  ],
});

/** @typedef {keyof typeof ICONS} IconName */

/**
 * @param {IconName} name
 * @returns {SVGSVGElement} a 16 x 16 icon, hidden from screen readers (the button's text names it)
 */
export function icon(name) {
  const svg = /** @type {SVGSVGElement} */ (document.createElementNS(SVG_NS, 'svg'));
  svg.setAttribute('class', 'icon');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('stroke', 'currentColor');
  for (const [tag, attrs] of ICONS[name]) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, v);
    }
    svg.append(node);
  }
  return svg;
}

/**
 * Put icons in front of the mode buttons' labels.
 *
 * @param {ParentNode} root
 */
export function decorateModes(root) {
  for (const name of /** @type {const} */ (['view', 'edit', 'browse', 'bytes'])) {
    root.querySelector(`#mode-${name}`)?.prepend(icon(name));
  }
}
