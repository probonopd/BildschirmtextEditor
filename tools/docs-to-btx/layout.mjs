/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file From Markdown blocks to lines of colored cells, and from lines to pages.
 *
 * A "layout" is the printed form of one block: its lines, where a page break may fall
 * between them, and whether it must stay together with what follows (headings). The
 * paginator fills pages of BODY_ROWS rows with layouts, splitting long ones between lines
 * (never inside a table row) and starting a page of its own for every picture.
 */

import { toWords, wrapWords, longestWord, cellsOf, textOf } from './wrap.mjs';
import { COLORS, WIDTH, BODY_ROWS, BULLET, HAIRLINE, colorOfStyle } from './style.mjs';
import { LAYOUT } from '../../core/templates.js';

/** @typedef {import('./wrap.mjs').Cell} Cell */
/** @typedef {import('./wrap.mjs').Word} Word */
/** @typedef {import('./markdown.mjs').Run} Run */
/** @typedef {import('./markdown.mjs').Block} Block */

/**
 * One line of a page. A double height line (rows 2) takes the row below as well.
 *
 * @typedef {object} Item
 * @property {Cell[]} cells
 * @property {number} col 1-based first column
 * @property {1 | 2} rows
 * @property {number} [band] row background color (code blocks)
 */

/**
 * @typedef {object} Layout
 * @property {'layout'} kind
 * @property {Item[]} lines
 * @property {boolean[]} breakAfter whether a page may end after line i
 * @property {boolean} [keepNext] stay on the page of the following block (headings)
 * @property {Item[]} [repeat] lines put in front of a continuation page (table heads)
 * @property {number} [minTail] fewest lines allowed on the next page after a split
 */

/**
 * @typedef {object} Graphic
 * @property {'graphic'} kind
 * @property {string} alt
 * @property {string} src
 * @property {NativePicture} [native] show a CEPT example instead of converting the picture (pictures.mjs)
 *
 * @typedef {object} NativePicture
 * @property {import('../../docs/images/format/examples.mjs').Example} example
 * @property {number[]} group the inputs of the example this page shows
 * @property {boolean} page the example is a whole page of its own, without the frame
 */

/**
 * What the layout code needs to know about the site.
 *
 * @typedef {object} Context
 * @property {boolean} hyphenate
 * @property {(target: string) => string | null} resolveLink "05-attributes.md" to "*19835#", or null to drop
 * @property {(label: string) => number} footnoteNumber
 */

const LEFT = LAYOUT.left;
const SPACE = /** @type {import('../../core/types').Glyph} */ ({ set: 'primary', code: 0x20 });

/**
 * @param {number} n
 * @param {number} [fg]
 * @returns {Cell[]}
 */
const blanks = (n, fg = COLORS.text) => Array.from({ length: n }, () => ({ g: SPACE, fg }));

/**
 * Resolve links and footnote markers into plain runs.
 *
 * @param {Run[]} runs
 * @param {Context} ctx
 * @returns {Run[]}
 */
export function prepare(runs, ctx) {
  /** @type {Run[]} */
  const out = [];
  for (const run of runs) {
    if (run.style === 'link') {
      const ref = ctx.resolveLink(run.text);
      if (ref) {
        out.push({ text: ` ${ref}`, style: 'bold' });
      }
    } else if (run.style === 'ref') {
      out.push({ text: `[${ctx.footnoteNumber(run.text)}]`, style: 'ref' });
    } else {
      out.push(run);
    }
  }
  return out;
}

/**
 * @param {Run[]} runs
 * @param {Context} ctx
 * @param {(style: string) => number} [color]
 * @returns {Word[]}
 */
export function wordsOf(runs, ctx, color = colorOfStyle) {
  return toWords(prepare(runs, ctx), color);
}

/**
 * Wrapped text as lines; the first line starts with `prefix`, the others are indented by
 * as many cells.
 *
 * @param {Word[]} words
 * @param {Context} ctx
 * @param {{col?: number, width?: number, prefix?: Cell[]}} [opts]
 * @returns {Item[]}
 */
export function textLines(words, ctx, opts = {}) {
  const hang = opts.prefix?.length ?? 0;
  const lines = wrapWords(words, (opts.width ?? WIDTH) - hang, { hyphenate: ctx.hyphenate });
  return lines.map((cells, i) => ({
    cells: [...(i === 0 ? (opts.prefix ?? []) : blanks(hang)), ...cells],
    col: opts.col ?? LEFT,
    rows: 1,
  }));
}

/**
 * @param {Item[]} lines
 * @param {Partial<Layout>} [extra]
 * @returns {Layout}
 */
function layoutOf(lines, extra = {}) {
  return { kind: 'layout', lines, breakAfter: lines.map(() => true), ...extra };
}

/**
 * @param {Block} block
 * @param {Context} ctx
 * @returns {Layout | Graphic | null}
 */
export function layoutBlock(block, ctx) {
  switch (block.type) {
    case 'heading':
      return headingLayout(block.level, block.runs, ctx);
    case 'paragraph': {
      const words = wordsOf(block.runs, ctx);
      return words.length === 0 ? null : layoutOf(textLines(words, ctx), { minTail: 2 });
    }
    case 'quote': {
      const bar = cellsOf('| ', COLORS.rule);
      return layoutOf(textLines(wordsOf(block.runs, ctx), ctx, { prefix: bar }), { minTail: 2 });
    }
    case 'list':
      return listLayout(block, ctx);
    case 'table':
      return tableLayout(block, ctx);
    case 'code':
      return codeLayout(block.lines);
    case 'image':
      return { kind: 'graphic', alt: block.alt, src: block.src };
    case 'rule':
      return layoutOf([ruleItem(WIDTH)]);
    default:
      return null;
  }
}

/**
 * @param {number} width
 * @param {number} [col]
 * @returns {Item}
 */
function ruleItem(width, col = LEFT) {
  return { cells: Array.from({ length: width }, () => ({ g: HAIRLINE, fg: COLORS.rule })), col, rows: 1 };
}

/**
 * Section headings (level 2) are double height like the titles on real pages, deeper ones
 * single height in cyan or white.
 *
 * @param {number} level
 * @param {Run[]} runs
 * @param {Context} ctx
 * @returns {Layout}
 */
function headingLayout(level, runs, ctx) {
  const color = level <= 2 ? COLORS.heading : level === 3 ? COLORS.code : COLORS.text;
  const words = toWords(prepare(runs, ctx), () => color);
  const lines = wrapWords(words, WIDTH, { hyphenate: false });
  const rows = level <= 2 ? 2 : 1;
  return layoutOf(
    lines.map((cells) => ({ cells, col: LEFT, rows: /** @type {1 | 2} */ (rows) })),
    { keepNext: true },
  );
}

/**
 * @param {Extract<Block, {type: 'list'}>} block
 * @param {Context} ctx
 * @returns {Layout}
 */
function listLayout(block, ctx) {
  /** @type {Item[]} */
  const lines = [];
  /** @type {boolean[]} */
  const breakAfter = [];
  let number = 0;
  let lastLevel = 0;
  for (const item of block.items) {
    if (item.level !== lastLevel) {
      number = 0;
    }
    lastLevel = item.level;
    const indent = Math.min(item.level, 2) * 2;
    /** @type {Cell[]} */
    let marker;
    if (/\d/.test(item.marker)) {
      number++;
      marker = [...cellsOf(`${number}.`, COLORS.bullet), ...blanks(1)];
    } else {
      marker = [{ g: BULLET, fg: COLORS.bullet }, ...blanks(1)];
    }
    const made = textLines(wordsOf(item.runs, ctx), ctx, { prefix: [...blanks(indent), ...marker] });
    made.forEach((l, i) => {
      lines.push(l);
      breakAfter.push(i === made.length - 1);
    });
  }
  return layoutOf(lines, { breakAfter, minTail: 1 });
}

/**
 * Listings stay as they are on a black band; a line that is too wide is wrapped at its
 * gaps and the continuation indented, so no byte is cut.
 *
 * @param {string[]} source
 * @returns {Layout}
 */
function codeLayout(source) {
  /** @type {Item[]} */
  const lines = [];
  for (const raw of source) {
    const cells = cellsOf(raw.replace(/\t/g, '  '), COLORS.codeBlock);
    if (cells.length <= WIDTH) {
      lines.push({ cells, col: LEFT, rows: 1, band: COLORS.codeBand });
      continue;
    }
    // Words of the line in their own color; the gap between columns collapses.
    const words = toWords([{ text: raw.trim(), style: 'plain' }], () => COLORS.codeBlock);
    const wrapped = wrapWords(words, WIDTH - 2, { hyphenate: false });
    wrapped.forEach((c, i) => lines.push({ cells: [...(i === 0 ? [] : blanks(2)), ...c], col: LEFT, rows: 1, band: COLORS.codeBand }));
  }
  return layoutOf(lines, { minTail: 1 });
}

/**
 * @param {Extract<Block, {type: 'table'}>} table
 * @param {Context} ctx
 * @returns {Layout}
 */
function tableLayout({ header, rows }, ctx) {
  const n = header.length;
  const headWords = header.map((r) => toWords(prepare(r, ctx), () => COLORS.tableHead));
  const bodyWords = rows.map((row) => Array.from({ length: n }, (_, j) => (row[j] ? wordsOf(row[j], ctx) : [])));
  const all = [headWords, ...bodyWords];
  const maxW = Array.from({ length: n }, (_, j) => Math.max(...all.map((r) => r[j].reduce((s, w) => s + w.cells.length + 1, -1))));
  const minW = Array.from({ length: n }, (_, j) => Math.max(...all.map((r) => longestWord(r[j]))));

  const gap = maxW.reduce((a, b) => a + b, 0) + 2 * (n - 1) <= WIDTH ? 2 : 1;
  const minTotal = minW.reduce((a, b) => a + b, 0) + gap * (n - 1);
  if (minTotal > WIDTH) {
    return recordLayout(headWords, bodyWords, ctx);
  }

  // Widths: natural when everything fits; otherwise shrink one column at a time, always
  // the one whose narrowing adds the fewest lines to the table, until it fits.
  const room = WIDTH - gap * (n - 1);
  /** @param {number[]} w */
  const linesFor = (w) => all.reduce((sum, r) => sum + Math.max(...r.map((words, j) => wrapWords(words, w[j], { hyphenate: ctx.hyphenate }).length)), 0);
  const widths = maxW.slice();
  while (widths.reduce((a, b) => a + b, 0) > room) {
    let pick = -1;
    let pickLines = Infinity;
    for (let j = 0; j < n; j++) {
      if (widths[j] <= minW[j]) {
        continue;
      }
      widths[j]--;
      const lines = linesFor(widths);
      widths[j]++;
      if (lines < pickLines || (lines === pickLines && widths[j] > widths[pick])) {
        pick = j;
        pickLines = lines;
      }
    }
    widths[pick]--;
  }
  const total = widths.reduce((a, b) => a + b, 0) + gap * (n - 1);

  /**
   * @param {Word[][]} cellsOfRow
   * @returns {Item[]}
   */
  const rowLines = (cellsOfRow) => {
    const wrapped = cellsOfRow.map((words, j) => wrapWords(words, widths[j], { hyphenate: ctx.hyphenate }));
    const height = Math.max(...wrapped.map((w) => w.length));
    return Array.from({ length: height }, (_, i) => {
      /** @type {Cell[]} */
      const cells = [];
      wrapped.forEach((w, j) => {
        const piece = w[i] ?? [];
        cells.push(...piece, ...blanks(widths[j] - piece.length), ...(j < n - 1 ? blanks(gap) : []));
      });
      while (cells.length > 0 && cells[cells.length - 1].g === SPACE) {
        cells.pop();
      }
      return { cells, col: LEFT, rows: /** @type {1 | 2} */ (1) };
    });
  };

  const head = [...rowLines(headWords), ruleItem(total)];
  const bodies = bodyWords.map(rowLines);
  const loose = bodies.some((b) => b.length > 1);
  /** @type {Item[]} */
  const lines = [...head];
  /** @type {boolean[]} */
  const breakAfter = head.map(() => false);
  bodies.forEach((b, i) => {
    b.forEach((l, k) => {
      lines.push(l);
      breakAfter.push(k === b.length - 1);
    });
    if (loose && i < bodies.length - 1) {
      lines.push({ cells: [], col: LEFT, rows: 1 });
      breakAfter.push(false);
      breakAfter[breakAfter.length - 2] = true;
      breakAfter[breakAfter.length - 1] = true;
    }
  });
  // The head and the first row stay together: a page must not end on a table head.
  const firstBreak = breakAfter.findIndex((b, i) => b && i >= head.length);
  for (let i = 0; i < firstBreak; i++) {
    breakAfter[i] = false;
  }
  return layoutOf(lines, { breakAfter, repeat: head, minTail: 1 });
}

/**
 * A table too wide for the screen: every row becomes a small record, "Heading: value".
 *
 * @param {Word[][]} headWords
 * @param {Word[][][]} bodyWords
 * @param {Context} ctx
 * @returns {Layout}
 */
function recordLayout(headWords, bodyWords, ctx) {
  /** @type {Item[]} */
  const lines = [];
  /** @type {boolean[]} */
  const breakAfter = [];
  bodyWords.forEach((row, r) => {
    row.forEach((words, j) => {
      const label = cellsOf(`${headWords[j].map((w) => textOf(w.cells)).join(' ')}: `, COLORS.code);
      const made = textLines(words, ctx, { prefix: label.length < WIDTH / 2 ? label : cellsOf('', 0) });
      made.forEach((l, i) => {
        lines.push(l);
        breakAfter.push(j === row.length - 1 && i === made.length - 1);
      });
    });
    if (r < bodyWords.length - 1) {
      lines.push({ cells: [], col: LEFT, rows: 1 });
      breakAfter.push(true);
    }
  });
  return layoutOf(lines, { breakAfter, minTail: 1 });
}

/**
 * @typedef {object} Page
 * @property {{row: number, item: Item}[]} lines row is 1-based
 * @property {Graphic} [graphic]
 */

/**
 * Fill pages with layouts.
 *
 * @param {(Layout | Graphic)[]} layouts
 * @returns {Page[]}
 */
export function paginate(layouts) {
  /** @type {Page[]} */
  const pages = [];
  /** @type {Page} */
  let cur = { lines: [] };
  let used = 0;
  const newPage = () => {
    if (cur.lines.length > 0) {
      pages.push(cur);
    }
    cur = { lines: [] };
    used = 0;
  };
  /** @param {Item[]} items */
  const height = (items) => items.reduce((s, i) => s + i.rows, 0);

  layouts.forEach((layout, b) => {
    if (layout.kind === 'graphic') {
      newPage();
      pages.push({ lines: [], graphic: layout });
      return;
    }
    let start = 0;
    let first = true;
    const total = layout.lines.length;
    while (start < total) {
      const gap = used > 0 && first ? 1 : 0;
      const pre = !first && layout.repeat && used === 0 ? height(layout.repeat) : 0;
      const remaining = BODY_ROWS - used - gap - pre;
      let rows = 0;
      let fit = 0;
      while (start + fit < total && rows + layout.lines[start + fit].rows <= remaining) {
        rows += layout.lines[start + fit].rows;
        fit++;
      }
      let k = fit;
      const minTail = layout.minTail ?? 1;
      while (k > 0 && start + k < total && (!layout.breakAfter[start + k - 1] || total - start - k < minTail)) {
        k--;
      }
      // Do not strand a heading: it needs room for the start of what follows.
      if (k === total - start && layout.keepNext && first && used > 0) {
        const next = layouts[b + 1];
        const need = next && next.kind === 'layout' ? height(next.lines.slice(0, 2)) + 1 : 0;
        if (remaining - rows < need) {
          k = 0;
        }
      }
      if (k === 0 && used > 0) {
        newPage();
        continue;
      }
      if (k === 0) {
        // Nothing fits an empty page under the rules; take what fits.
        k = Math.max(1, fit);
      }
      const chunk = layout.lines.slice(start, start + k);
      let row = BODY_ROWSTART() + used + gap;
      if (pre > 0 && layout.repeat) {
        for (const r of layout.repeat) {
          cur.lines.push({ row, item: r });
          row += r.rows;
          used += r.rows;
        }
      }
      for (const item of chunk) {
        cur.lines.push({ row, item });
        row += item.rows;
      }
      used += gap + height(chunk);
      start += k;
      first = false;
      if (start < total) {
        newPage();
      }
    }
  });
  newPage();
  return pages;
}

/** @returns {number} first body row */
function BODY_ROWSTART() {
  return LAYOUT.firstBodyRow + 1;
}
