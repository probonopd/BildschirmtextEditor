/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Leave out what a 1980s Btx page could not have shown.
 *
 * The Markdown chapters are also documentation for today's readers and invite them to try
 * the examples with our Node.js tools. On the generated Btx pages such command lines and
 * "Try it" sections break the period look, so they are dropped there; the Markdown keeps them.
 */

/** @typedef {import('./markdown.mjs').Block} Block */
/** @typedef {import('./markdown.mjs').Run} Run */

/** Headings of sections that only make sense with today's tools. */
const MODERN_SECTION = /^(try it|ausprobieren)\b/i;

/** Text that names today's tools: command lines, script files, the Node.js runtime. */
const MODERN_TEXT = /\bnode\s+tools\/|\bnpm\s|\.mjs\b|\bNode(\.js)?\s*\d+\b|\bnode\s+--/;

/**
 * @param {Run[]} runs
 * @returns {string}
 */
function textOf(runs) {
  return runs.map((r) => r.text).join('');
}

/**
 * @param {Block} block
 * @returns {boolean} whether the block names today's tools
 */
function isModern(block) {
  switch (block.type) {
    case 'code':
      return block.lines.some((line) => MODERN_TEXT.test(line));
    case 'paragraph':
    case 'quote':
      return MODERN_TEXT.test(textOf(block.runs));
    default:
      return false;
  }
}

/**
 * Remove "Try it" sections (up to the next heading of the same or a higher level) and every
 * block or list item that names today's tools.
 *
 * @param {Block[]} blocks
 * @returns {Block[]}
 */
export function periodBlocks(blocks) {
  /** @type {Block[]} */
  const out = [];
  let skipLevel = 0;
  for (const block of blocks) {
    if (block.type === 'heading') {
      if (skipLevel && block.level <= skipLevel) {
        skipLevel = 0;
      }
      if (!skipLevel && MODERN_SECTION.test(textOf(block.runs).trim())) {
        skipLevel = block.level;
        continue;
      }
    }
    if (skipLevel || isModern(block)) {
      continue;
    }
    if (block.type === 'list') {
      const items = block.items.filter((item) => !MODERN_TEXT.test(textOf(item.runs)));
      if (items.length > 0) {
        out.push({ ...block, items });
      }
      continue;
    }
    out.push(block);
  }
  return out;
}
