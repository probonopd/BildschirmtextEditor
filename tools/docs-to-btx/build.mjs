/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Build a Btx project from a directory of Markdown chapters.
 *
 * Page numbering (base 1983 as an example, "c" = chapter, "s" = section):
 *
 *   1983a        Leitseite: the chapter menu
 *   1983c a      chapter menu: the sections of the chapter
 *   1983c s a..  the pages of one section, chained with '#'
 *   19830 a..    Inhaltsverzeichnis
 *   19830 k a    extra pages of the site (a picture, a map), k = 1, 2, ...
 *
 * Chapter and section numbers are zero padded to a common width where there are more
 * than nine, so every id is unique and the server finds it as <base>/<rest>.cept.
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { createProject, validateProject } from '../../core/project.js';
import { Sheet, LAYOUT } from '../../core/templates.js';
import { cloneDocument } from '../../core/document.js';
import { applyOp } from '../../core/edit.js';
import { encode } from '../../core/encoder.js';
import { importImage } from '../../core/imageimport.js';
import { unmappedChars, textToGlyphs } from '../../core/text.js';
import { decodePng } from '../lib/png.mjs';
import { parseChapter, plain } from './markdown.mjs';
import { layoutBlock, paginate, textLines } from './layout.mjs';
import { substitute, cellsOf, wrapWords, toWords } from './wrap.mjs';
import { COLORS, TEXTS, WIDTH, BODY_FIRST, BODY_LAST, shorten, colorOfStyle } from './style.mjs';

/** @typedef {import('../../core/types').Project} Project */
/** @typedef {import('../../core/types').PageDocument} PageDocument */
/** @typedef {import('./layout.mjs').Page} Page */
/** @typedef {import('./layout.mjs').Layout} Layout */
/** @typedef {import('./layout.mjs').Graphic} Graphic */
/** @typedef {import('./layout.mjs').Context} Context */
/** @typedef {import('./markdown.mjs').Chapter} Chapter */
/** @typedef {import('./markdown.mjs').Block} Block */

/**
 * @typedef {object} Extra a page of the site that is not a chapter
 * @property {string} title menu label and page title
 * @property {string} image PNG, path relative to the repository (or absolute)
 * @property {string} [caption]
 *
 * @typedef {object} SiteConfig
 * @property {string} name file name stem of the outputs
 * @property {string} title title bar of the Leitseite (up to 28 characters)
 * @property {string} [subtitle] cyan line of the Leitseite
 * @property {string} publisherName header line the server draws (up to 30 characters)
 * @property {number} publisherColor 0-7
 * @property {string} base provider number, digits
 * @property {string} input directory of the chapters
 * @property {string} out output directory
 * @property {string} contactSheet PNG with all pages
 * @property {'de' | 'en'} lang language of the navigation texts
 * @property {boolean} hyphenate hyphenate long words (German text)
 * @property {RegExp} [chapterFiles] which files are chapters; default NN-name.md
 * @property {Extra[]} [extras]
 */

const LEFT = LAYOUT.left;
const RIGHT = LAYOUT.right;
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

/**
 * @param {number} n
 * @param {number} width
 */
const pad = (n, width) => String(n).padStart(width, '0');

/**
 * What the converter found and did, for the person who runs it.
 *
 * @typedef {object} Report
 * @property {string[]} warnings
 * @property {Map<string, string[]>} unmapped character -> chapters where it was replaced
 * @property {{page: string, mode: string, bytes: number, error: number}[]} graphics
 */

/**
 * @param {SiteConfig} config
 * @param {string} root repository root, for relative paths
 * @returns {{project: Project, report: Report}}
 */
export function buildSite(config, root) {
  const texts = TEXTS[config.lang];
  /** @type {Report} */
  const report = { warnings: [], unmapped: new Map(), graphics: [] };
  const dir = resolve(root, config.input);
  const files = readdirSync(dir).filter((f) => (config.chapterFiles ?? /^\d.*\.md$/).test(f)).sort();
  if (files.length === 0) {
    throw new Error(`No chapters (NN-name.md) in ${config.input}.`);
  }
  const chapters = files.map((f) => parseChapter(readFileSync(join(dir, f), 'utf8'), f));
  const cd = String(chapters.length).length;
  const prefixOf = (/** @type {number} */ c) => `${config.base}${pad(c, cd)}`;
  const indexPrefix = `${config.base}${'0'.repeat(cd)}`;
  const home = `${config.base}a`;
  const price = texts.price;

  const project = createProject({ name: config.title, base: config.base, publisherName: config.publisherName, publisherColor: config.publisherColor });
  project.pages = {};
  project.start = home;

  /** @type {{prefix: string, number: number, title: string, short: string, sections: {title: string, first: string}[]}[]} */
  const toc = [];

  /** @param {string} id @param {string} title @param {PageDocument} doc */
  const add = (id, title, doc) => {
    project.pages[id] = { title: shorten(title, 60), doc };
  };

  chapters.forEach((chapter, ci) => {
    const number = ci + 1;
    const prefix = prefixOf(number);
    const short = chapterShort(chapter.title);
    /** @type {Context} */
    const ctx = {
      hyphenate: config.hyphenate,
      resolveLink: (target) => {
        const file = target.replace(/#.*$/, '').split('/').pop() ?? '';
        const at = files.indexOf(file);
        return at >= 0 ? `*${prefixOf(at + 1)}#` : null;
      },
      footnoteNumber: (label) => chapter.footnoteOrder.indexOf(label) + 1,
    };
    noteUnmapped(report, chapter);

    // Sections: the text before the first "##", then one per "##", then the sources.
    /** @type {{title: string, blocks: Block[], sources?: boolean}[]} */
    const sections = [];
    /** @type {{title: string, blocks: Block[]}} */
    let current = { title: texts.intro, blocks: [] };
    for (const block of chapter.blocks) {
      if (block.type === 'heading' && block.level === 2) {
        if (current.blocks.length > 0 || sections.length > 0) {
          sections.push(current);
        }
        current = { title: stripNumber(plain(block.runs)), blocks: [block] };
      } else {
        current.blocks.push(block);
      }
    }
    sections.push(current);
    // Labels of footnotes that are defined but never referenced still get a line.
    const labels = [...chapter.footnoteOrder, ...[...chapter.footnotes.keys()].filter((k) => !chapter.footnoteOrder.includes(k))];
    if (labels.length > 0) {
      sections.push({ title: texts.sources, blocks: [], sources: true });
    }
    const sd = String(sections.length).length;
    const sectionPrefix = (/** @type {number} */ s) => `${prefix}${pad(s, sd)}`;

    // Layout first: the number of pages of every section decides the counters and links.
    const laid = sections.map((section, si) => {
      /** @type {(Layout | Graphic)[]} */
      let layouts;
      if (section.sources) {
        layouts = [sourcesLayout(labels, chapter, ctx)];
      } else {
        layouts = section.blocks.map((b) => layoutBlock(b, ctx)).filter((l) => l !== null);
      }
      const pages = paginate(layouts);
      if (pages.length === 0) {
        pages.push({ lines: [] });
      }
      if (pages.length > 26) {
        throw new Error(`${chapter.file}: section "${section.title}" needs ${pages.length} pages; a section holds 26 (a-z).`);
      }
      return { section, pages, prefix: sectionPrefix(si + 1) };
    });

    toc.push({ prefix, number, title: chapter.title, short, sections: laid.map((l) => ({ title: l.section.title, first: `${l.prefix}a` })) });

    // Chapter menu.
    const menuItems = laid.map((l, si) => ({ key: String(si + 1), label: l.section.title, target: `${l.prefix}a` }));
    add(`${prefix}a`, `${short}`, menuPageOf(texts, short, `${texts.chapter} ${number}`, menuItems, { '0': home, '#': menuItems[0].target }, texts.home));

    // Where '#' leads after the last page of the chapter: the next chapter, or the Leitseite.
    const afterChapter = ci < chapters.length - 1 ? `${prefixOf(number + 1)}a` : home;

    laid.forEach((entry, si) => {
      const nextSection = si < laid.length - 1 ? `${laid[si + 1].prefix}a` : afterChapter;
      entry.pages.forEach((page, pi) => {
        const id = `${entry.prefix}${LETTERS[pi]}`;
        const next = pi < entry.pages.length - 1 ? `${entry.prefix}${LETTERS[pi + 1]}` : nextSection;
        const label = pi === 0 ? `${texts.chapter} ${number}` : shorten(entry.section.title, WIDTH - 8);
        const counter = entry.pages.length > 1 ? `${pi + 1}/${entry.pages.length}` : '';
        const links = { '0': home, '#': next };
        const title = `${short}: ${entry.section.title}${counter ? ` ${counter}` : ''}`;
        if (page.graphic) {
          const g = graphicPage(config, texts, dir, short, counter, page.graphic, links, id, report);
          add(id, title, g);
        } else {
          add(id, title, contentPage(texts, short, label, counter, page, links));
        }
      });
    });
  });

  // Extras: pictures such as a map or a timeline.
  const extras = (config.extras ?? []).map((extra, k) => ({ extra, id: `${indexPrefix}${k + 1}a` }));
  for (const { extra, id } of extras) {
    const links = { '0': home, '#': home };
    add(id, extra.title, graphicPage(config, texts, root, shorten(extra.title, 28), '', { kind: 'graphic', alt: extra.caption ?? extra.title, src: extra.image }, links, id, report));
  }

  // Leitseite: the chapters, the extras, the index.
  const items = [
    ...toc.map((c, i) => ({ key: String(i + 1), label: c.short, target: `${c.prefix}a` })),
    ...extras.map(({ extra, id }, k) => ({ key: String(toc.length + k + 1), label: extra.title, target: id })),
    { key: '0', label: texts.contents, target: `${indexPrefix}a` },
  ];
  /** @type {Record<string, string>} */
  const homeLinks = { '#': items[0].target };
  add(home, config.title, menuPageOf(texts, config.title, config.subtitle ?? '', items, homeLinks, null));

  // Inhaltsverzeichnis: every chapter and section with the number to type.
  /** @type {{label: string, number: string, head: boolean}[]} */
  const entries = [];
  for (const c of toc) {
    entries.push({ label: `${c.number}. ${c.short}`, number: c.prefix, head: true });
    for (const s of c.sections) {
      entries.push({ label: `  ${s.title}`, number: s.first.slice(0, -1), head: false });
    }
  }
  const perPage = BODY_LAST - BODY_FIRST + 1;
  const indexCount = Math.ceil(entries.length / perPage);
  for (let i = 0; i < indexCount; i++) {
    const id = `${indexPrefix}${LETTERS[i]}`;
    const next = i < indexCount - 1 ? `${indexPrefix}${LETTERS[i + 1]}` : home;
    add(id, `${texts.contents} ${i + 1}/${indexCount}`, indexPageOf(texts, texts.contents, entries.slice(i * perPage, (i + 1) * perPage), indexCount > 1 ? `${i + 1}/${indexCount}` : '', { '0': home, '#': next }));
  }

  project.name = config.title;
  const issues = validateProject(project).filter((i) => i.severity === 'error' || i.code === 'header-footer-used');
  if (issues.length > 0) {
    throw new Error(`The generated project is invalid:\n${issues.map((i) => i.message).join('\n')}`);
  }
  return { project, report };
}

/**
 * "5. Attributes" becomes "Attributes", "1. Overview: a page is a little program" becomes
 * "Overview"; the long form stays the page title in the project.
 *
 * @param {string} title
 * @returns {string}
 */
function chapterShort(title) {
  return shorten(stripNumber(title).split(/:\s/)[0], 28);
}

/** @param {string} t */
function stripNumber(t) {
  return t.replace(/^\d+\.\s+/, '');
}

/**
 * @param {Report} report
 * @param {Chapter} chapter
 */
function noteUnmapped(report, chapter) {
  /** @type {string[]} */
  const parts = [chapter.title];
  const walk = (/** @type {import('./markdown.mjs').Run[]} */ runs) => parts.push(plain(runs));
  for (const b of chapter.blocks) {
    if (b.type === 'code') {
      parts.push(b.lines.join('\n'));
    } else if (b.type === 'list') {
      b.items.forEach((i) => walk(i.runs));
    } else if (b.type === 'table') {
      [b.header, ...b.rows].forEach((r) => r.forEach(walk));
    } else if (b.type === 'heading' || b.type === 'paragraph' || b.type === 'quote') {
      walk(b.runs);
    }
  }
  chapter.footnotes.forEach(walk);
  for (const ch of unmappedChars(substitute(parts.join('\n')))) {
    const list = report.unmapped.get(ch) ?? [];
    list.push(chapter.file);
    report.unmapped.set(ch, list);
  }
}

/**
 * @param {string[]} labels
 * @param {Chapter} chapter
 * @param {Context} ctx
 * @returns {Layout}
 */
function sourcesLayout(labels, chapter, ctx) {
  /** @type {import('./layout.mjs').Item[]} */
  const lines = [];
  /** @type {boolean[]} */
  const breakAfter = [];
  labels.forEach((label, i) => {
    const runs = chapter.footnotes.get(label) ?? [{ text: `(${label}: no definition)`, style: /** @type {const} */ ('plain') }];
    const prefix = cellsOf(`[${i + 1}] `, COLORS.heading);
    const made = textLines(toWords(runs, colorOfStyle), { ...ctx, hyphenate: false }, { prefix });
    made.forEach((l, k) => {
      lines.push(l);
      breakAfter.push(k === made.length - 1);
    });
    if (i < labels.length - 1) {
      lines.push({ cells: [], col: LEFT, rows: 1 });
      breakAfter.push(true);
    }
  });
  return { kind: 'layout', lines, breakAfter, minTail: 1 };
}

/**
 * The frame of every page: title bar, hairline, subtitle row, price, hint bar.
 *
 * @param {import('./style.mjs').Texts} texts
 * @param {string} title
 * @param {string} label cyan text at the left of row 5
 * @param {string} counter "2/4" at the right of row 5, or ''
 * @param {{left?: string, right?: string}} hints
 * @returns {Sheet}
 */
function frame(texts, title, label, counter, hints) {
  const sheet = new Sheet({ logo: texts.price, subtitle: undefined }, title);
  if (label) {
    sheet.line(LAYOUT.subtitleRow, LEFT - 1, label, { fg: COLORS.code }, WIDTH - counter.length - 1);
  }
  if (counter) {
    sheet.put(LAYOUT.subtitleRow, RIGHT - counter.length + 1, textToGlyphs(counter), { fg: COLORS.text });
  }
  const left = textToGlyphs(hints.left ?? '');
  const right = textToGlyphs(hints.right ?? '');
  if (left.length + right.length + 1 > WIDTH) {
    throw new RangeError(`Hint texts "${hints.left}" and "${hints.right}" do not fit in one row.`);
  }
  sheet.put(LAYOUT.hintRow, LEFT, left, { fg: COLORS.hint });
  sheet.put(LAYOUT.hintRow, RIGHT - right.length + 1, right, { fg: COLORS.text });
  return sheet;
}

/**
 * Back, index and next hints in one row: "Zurück: *#  Übersicht: 0  weiter mit #".
 *
 * @param {import('./style.mjs').Texts} texts
 * @param {boolean} next
 */
function navHints(texts, next) {
  const left = `${texts.back} ${texts.index}`;
  return { left, right: next ? texts.next : '' };
}

/**
 * @param {import('./style.mjs').Texts} texts
 * @param {string} title
 * @param {string} label
 * @param {string} counter
 * @param {Page} page
 * @param {Record<string, string>} links
 * @returns {PageDocument}
 */
function contentPage(texts, title, label, counter, page, links) {
  const sheet = frame(texts, title, label, counter, navHints(texts, '#' in links));
  placeLines(sheet, page);
  return sheet.finish(links);
}

/**
 * @param {Sheet} sheet
 * @param {Page} page
 */
function placeLines(sheet, page) {
  for (const { row, item } of page.lines) {
    if (item.band !== undefined) {
      sheet.ops.push({ type: 'rowBg', row: row - 1, color: item.band });
    }
    // Consecutive cells of one color go in one call.
    let at = 0;
    while (at < item.cells.length) {
      let end = at;
      while (end < item.cells.length && item.cells[end].fg === item.cells[at].fg) {
        end++;
      }
      sheet.put(row, item.col + at, item.cells.slice(at, end).map((c) => c.g), { fg: item.cells[at].fg, ...(item.rows === 2 ? { size: /** @type {const} */ ('dh') } : {}) });
      at = end;
    }
  }
}

/**
 * A menu with the keys at the right behind a row of dots, as on the Bundespost pages.
 *
 * @param {import('./style.mjs').Texts} texts
 * @param {string} title
 * @param {string} subtitle
 * @param {{key: string, label: string, target: string}[]} items
 * @param {Record<string, string>} extraLinks
 * @param {string | null} homeLabel label of key 0 when it leads to the Leitseite
 * @returns {PageDocument}
 */
function menuPageOf(texts, title, subtitle, items, extraLinks, homeLabel) {
  const all = homeLabel ? [...items, { key: '0', label: homeLabel, target: extraLinks['0'] }] : items;
  if (all.length > 15) {
    throw new RangeError(`A menu holds 15 entries, got ${all.length}.`);
  }
  const sheet = frame(texts, title, subtitle, '', { left: texts.choose, right: texts.back });
  const spacing = all.length <= 7 ? 2 : 1;
  /** @type {Record<string, string>} */
  const links = { ...extraLinks };
  all.forEach((item, i) => {
    const row = BODY_FIRST + i * spacing;
    const key = textToGlyphs(item.key);
    const label = textToGlyphs(shorten(substitute(item.label), WIDTH - key.length - 2));
    const dots = WIDTH - label.length - key.length;
    sheet.put(row, LEFT, label, { fg: COLORS.text });
    sheet.put(row, LEFT + label.length, Array.from({ length: dots }, () => ({ set: /** @type {const} */ ('primary'), code: 0x2e })), { fg: COLORS.text });
    sheet.put(row, RIGHT - key.length + 1, key, { fg: COLORS.heading });
    if (item.key !== '0' || !homeLabel) {
      links[item.key] = item.target;
    }
  });
  return sheet.finish(links);
}

/**
 * @param {import('./style.mjs').Texts} texts
 * @param {string} title
 * @param {{label: string, number: string, head: boolean}[]} entries
 * @param {string} counter
 * @param {Record<string, string>} links
 * @returns {PageDocument}
 */
function indexPageOf(texts, title, entries, counter, links) {
  const sheet = frame(texts, title, texts.choosePage, counter, navHints(texts, true));
  entries.forEach((e, i) => {
    const row = BODY_FIRST + i;
    const number = textToGlyphs(e.number);
    const indent = e.label.startsWith('  ') ? 2 : 0;
    const label = textToGlyphs(shorten(substitute(e.label.trim()), WIDTH - number.length - 2 - indent));
    const dots = WIDTH - indent - label.length - number.length;
    sheet.put(row, LEFT + indent, label, { fg: e.head ? COLORS.heading : COLORS.text });
    sheet.put(row, LEFT + indent + label.length, Array.from({ length: dots }, () => ({ set: /** @type {const} */ ('primary'), code: 0x2e })), { fg: e.head ? COLORS.heading : COLORS.text });
    sheet.put(row, RIGHT - number.length + 1, number, { fg: COLORS.code });
  });
  return sheet.finish(links);
}

/** Rows of a picture page: the picture, then up to two caption lines. */
const PICTURE_FIRST = BODY_FIRST;
const PICTURE_ROWS = 10;
const CAPTION_LINES = 3;

/**
 * A picture page: the PNG converted to the best of three Btx techniques, with its caption.
 *
 * @param {SiteConfig} config
 * @param {import('./style.mjs').Texts} texts
 * @param {string} baseDir where a relative image path starts
 * @param {string} title
 * @param {string} counter
 * @param {Graphic} graphic
 * @param {Record<string, string>} links
 * @param {string} id
 * @param {Report} report
 * @returns {PageDocument}
 */
function graphicPage(config, texts, baseDir, title, counter, graphic, links, id, report) {
  const path = resolve(baseDir, graphic.src);
  const sheet = frame(texts, title, `${texts.graphic}`, counter, navHints(texts, true));
  let alt = graphic.alt;
  /** @type {import('./wrap.mjs').Cell[][]} */
  let caption;
  for (;;) {
    caption = wrapWords(toWords([{ text: alt, style: 'plain' }], () => COLORS.code), WIDTH, { hyphenate: config.hyphenate });
    if (caption.length <= CAPTION_LINES) {
      break;
    }
    // A caption that is too long ends in "..." at a word boundary instead of being cut.
    alt = shorten(alt, Math.min(alt.length - 1, WIDTH * CAPTION_LINES - 8));
    if (!report.warnings.some((w) => w.startsWith(`${id}: caption`))) {
      report.warnings.push(`${id}: caption of ${graphic.src} shortened to ${CAPTION_LINES} lines`);
    }
  }
  caption.forEach((cells, i) => {
    sheet.put(PICTURE_FIRST + PICTURE_ROWS + 1 + i, LEFT, cells.map((c) => c.g), { fg: COLORS.code });
  });
  const doc = sheet.finish(links);
  if (!existsSync(path)) {
    report.warnings.push(`${id}: image ${graphic.src} not found`);
    return doc;
  }
  const image = decodePng(new Uint8Array(readFileSync(path)));
  const aspect = image.width / image.height;
  let cols = 40;
  let rows = Math.round((cols * 8) / (aspect * 10));
  if (rows > PICTURE_ROWS) {
    rows = PICTURE_ROWS;
    cols = Math.floor((rows * 10 * aspect) / 8);
  }
  rows = Math.max(1, rows);
  cols = Math.max(1, Math.min(40, cols));
  const row = PICTURE_FIRST - 1 + Math.floor((PICTURE_ROWS - rows) / 2);
  const col = Math.floor((40 - cols) / 2);
  const best = bestImport(doc, image, { row, col, rows, cols });
  report.graphics.push({ page: id, mode: best.mode, bytes: best.bytes, error: best.error });
  for (const op of best.ops) {
    applyOp(doc, op);
  }
  return doc;
}

/**
 * Convert with each technique and keep the one with the best mix of picture quality and
 * transmission size (a byte took about 8 ms on a 1200 bit/s line).
 *
 * @param {PageDocument} doc
 * @param {{width: number, height: number, data: Uint8ClampedArray}} image
 * @param {{row: number, col: number, rows: number, cols: number}} rect
 * @returns {{mode: string, bytes: number, error: number, ops: import('../../core/types').EditOp[]}}
 */
function bestImport(doc, image, rect) {
  /** @type {import('../../core/imageimport.js').ImportOptions[]} */
  const candidates = [
    { mode: 'mosaic', adaptiveColors: true, dither: 'atkinson' },
    { mode: '12x10x1', adaptiveColors: true, dither: 'atkinson', onOverflow: 'merge' },
    { mode: '6x10x16', dither: 'atkinson', onOverflow: 'merge' },
  ];
  /** @type {{mode: string, bytes: number, error: number, ops: import('../../core/types').EditOp[], score: number} | null} */
  let best = null;
  for (const options of candidates) {
    let result;
    try {
      result = importImage(doc, image, { ...options, ...rect, fit: 'stretch' });
    } catch {
      continue;
    }
    if (!result.ok) {
      continue;
    }
    const trial = cloneDocument(doc);
    for (const op of result.ops) {
      applyOp(trial, op);
    }
    const { bytes, problems } = encode(trial);
    if (problems.some((p) => p.severity === 'error')) {
      continue;
    }
    const score = result.stats.error + bytes.length / 150;
    if (best === null || score < best.score) {
      best = { mode: /** @type {string} */ (options.mode), bytes: bytes.length, error: result.stats.error, ops: result.ops, score };
    }
  }
  if (best === null) {
    throw new Error('No import mode produced an encodable picture.');
  }
  return best;
}
