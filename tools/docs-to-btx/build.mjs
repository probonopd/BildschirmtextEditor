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
import { join, dirname, resolve, basename } from 'node:path';
import { createProject, validateProject, choiceKeys } from '../../core/project.js';
import { Sheet, LAYOUT } from '../../core/templates.js';
import { cloneDocument } from '../../core/document.js';
import { applyOp } from '../../core/edit.js';
import { TRANSPARENT } from '../../core/terminal.js';
import { encode } from '../../core/encoder.js';
import { importImage } from '../../core/imageimport.js';
import { decode } from '../../core/decode.js';
import { documentFromState } from '../../core/document.js';
import { unmappedChars, textToGlyphs } from '../../core/text.js';
import { decodePng } from '../lib/png.mjs';
import { exampleParts, groupParts, placeParts } from './pictures.mjs';
import { parseChapter, plain } from './markdown.mjs';
import { periodBlocks } from './period-filter.mjs';
import { layoutBlock, paginate, textLines } from './layout.mjs';
import { substitute, cellsOf, wrapWords, toWords } from './wrap.mjs';
import { COLORS, TEXTS, WIDTH, BODY_FIRST, BODY_LAST, TITLE_MAX, shorten, fitLabel, colorOfStyle } from './style.mjs';
import { compactBackgrounds } from './backgrounds.mjs';
import { btlPageProblem, exportBtl } from '../../core/io/btl.js';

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
 * @property {string} title title bar of the Leitseite (up to TITLE_MAX characters)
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
 * @property {string[]} [appendix] more Markdown files (names in `input`) that become chapters after the numbered ones
 * @property {(title: string) => string} [chapterTitle] the short chapter title for menus and title bars; default the part before the colon without the number
 * @property {(file: string, markdown: string) => string} [transform] rewrite a chapter's Markdown before it is read (a table that is too wide for 40 columns)
 * @property {(api: SiteApi) => void} [extend] adds site specific pages (maps, photos, a timeline) after the chapters
 * @property {(api: SiteApi) => PageDocument} [homePage] builds the Leitseite instead of the generic chapter menu
 * @property {Extra[]} [extras]
 * @property {string} [questions] the quiz Markdown file in `input` (sites built by quiz-site.mjs)
 * @property {(config: SiteConfig, root: string) => {project: Project, report: Report}} [build] builds the whole project instead of the chapter pipeline (a site that is not made of chapters)
 * @property {PicturePolicy} [pictures] which pictures of the Markdown get a page; without it every picture is converted
 */

/**
 * Which pictures of the Markdown chapters appear as Btx pages. A picture that is a CEPT
 * example (`examples`) is shown as that example. Any other is converted only if its entry in
 * `verdicts` says so (a person looked at the result); one without an entry is converted and
 * kept only if the conversion error stays at or below `maxError`, so that an unreviewed
 * picture never appears as unrecognizable mosaics.
 *
 * @typedef {object} PicturePolicy
 * @property {Record<string, import('../../docs/images/format/examples.mjs').Example>} examples by file name without ".png"
 * @property {Record<string, {keep: boolean, reason: string}>} verdicts by file name, with a one-line reason
 * @property {number} maxError conversion error (importImage stats) above which an unreviewed picture is dropped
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
 * What a site hook gets: the pages built so far and the helpers to build more in the same style.
 *
 * @typedef {object} SiteApi
 * @property {SiteConfig} config
 * @property {string} root
 * @property {import('./style.mjs').Texts} texts
 * @property {Project} project
 * @property {Report} report
 * @property {string} home id of the Leitseite
 * @property {string} indexPrefix prefix of the Inhaltsverzeichnis and of extra pages
 * @property {(number: number) => string} prefixOf prefix of chapter n (1-based)
 * @property {{prefix: string, number: number, title: string, short: string, file: string, sections: {title: string, first: string}[]}[]} toc
 * @property {() => string} nextExtraId a fresh page id for an extra page
 * @property {(id: string, title: string, doc: PageDocument) => void} add
 * @property {{label: string, number: string, head: boolean}[]} indexEntries lines the Inhaltsverzeichnis gets after the chapters
 * @property {typeof frame} frame
 * @property {typeof menuPageOf} menuPageOf
 * @property {typeof navHints} navHints
 * @property {typeof graphicPage} graphicPage
 */

/**
 * What the converter found and did, for the person who runs it.
 *
 * @typedef {object} Report
 * @property {string[]} warnings
 * @property {Map<string, string[]>} unmapped character -> chapters where it was replaced
 * @property {{page: string, src: string, mode: string, bytes: number, error: number, regions?: import('./pictures.mjs').Placement[]}[]} graphics
 * @property {{src: string, reason: string}[]} dropped pictures that got no page
 */

/**
 * @param {SiteConfig} config
 * @param {string} root repository root, for relative paths
 * @returns {{project: Project, report: Report}}
 */
export function buildSite(config, root) {
  const built = config.build ? config.build(config, root) : buildChapters(config, root);
  for (const page of Object.values(built.project.pages)) {
    compactBackgrounds(page.doc);
  }
  return built;
}

/**
 * @param {SiteConfig} config
 * @param {string} root
 * @returns {{project: Project, report: Report}}
 */
function buildChapters(config, root) {
  const texts = TEXTS[config.lang];
  /** @type {Report} */
  const report = { warnings: [], unmapped: new Map(), graphics: [], dropped: [] };
  const dir = resolve(root, config.input);
  const files = [...readdirSync(dir).filter((f) => (config.chapterFiles ?? /^\d.*\.md$/).test(f)).sort(), ...(config.appendix ?? [])];
  if (files.length === 0) {
    throw new Error(`No chapters (NN-name.md) in ${config.input}.`);
  }
  const chapters = files.map((f) => parseChapter(config.transform ? config.transform(f, readFileSync(join(dir, f), 'utf8')) : readFileSync(join(dir, f), 'utf8'), f))
    // Command lines of today's tools do not belong on a 1980s Btx page (period-filter.mjs).
    .map((c) => ({ ...c, blocks: periodBlocks(c.blocks) }));
  const cd = String(chapters.length).length;
  const prefixOf = (/** @type {number} */ c) => `${config.base}${pad(c, cd)}`;
  const indexPrefix = `${config.base}${'0'.repeat(cd)}`;
  const home = `${config.base}a`;

  const project = createProject({ name: config.title, base: config.base, publisherName: config.publisherName, publisherColor: config.publisherColor });
  project.pages = {};
  project.start = home;

  /** @type {{prefix: string, number: number, title: string, short: string, file: string, sections: {title: string, first: string}[]}[]} */
  const toc = [];

  /** @param {string} id @param {string} title @param {PageDocument} doc */
  const add = (id, title, doc) => {
    project.pages[id] = { title: shorten(title, 60), doc };
  };

  chapters.forEach((chapter, ci) => {
    const number = ci + 1;
    const prefix = prefixOf(number);
    const short = config.chapterTitle ? shorten(config.chapterTitle(chapter.title), TITLE_MAX) : chapterShort(chapter.title);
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
    // A "## Quellen" heading of the Markdown has no text of its own (the footnotes are
    // collected on the Quellen pages), so it would only be an empty page.
    for (let i = sections.length - 1; i >= 0; i--) {
      if (sections[i].title === texts.sources && sections[i].blocks.length === 1) {
        sections.splice(i, 1);
      }
    }
    // Labels of footnotes that are defined but never referenced still get a line.
    const labels = [...chapter.footnoteOrder, ...[...chapter.footnotes.keys()].filter((k) => !chapter.footnoteOrder.includes(k))];
    if (labels.length > 0) {
      sections.push({ title: texts.sources, blocks: [], sources: true });
    }
    // Layout first: the number of pages of every section decides the counters and links.
    // A section of more than 26 pages (a long list of sources or a table) is split, as a-z are all a page id has.
    /** @type {{section: {title: string, blocks: Block[], sources?: boolean}, pages: Page[]}[]} */
    const pieces = [];
    for (const section of sections) {
      /** @type {(Layout | Graphic)[]} */
      let layouts;
      if (section.sources) {
        layouts = [sourcesLayout(labels, chapter, ctx)];
      } else {
        layouts = section.blocks.map((b) => layoutBlock(b, ctx)).filter((l) => l !== null)
          .flatMap((l) => /** @type {(Layout | Graphic)[]} */ (l.kind === 'graphic' ? planPicture(config, texts, dir, l, report) : [l]));
      }
      const pages = paginate(layouts);
      if (pages.length === 0) {
        pages.push({ lines: [] });
      }
      const parts = Math.ceil(pages.length / 24);
      for (let k = 0; k < parts; k++) {
        pieces.push({ section: parts > 1 ? { ...section, title: `${section.title} ${k + 1}` } : section, pages: pages.slice(k * 24, (k + 1) * 24) });
      }
    }
    const sd = String(pieces.length).length;
    const sectionPrefix = (/** @type {number} */ s) => `${prefix}${pad(s, sd)}`;
    const laid = pieces.map((piece, si) => ({ ...piece, prefix: sectionPrefix(si + 1) }));

    toc.push({ prefix, number, title: chapter.title, short, file: chapter.file, sections: laid.map((l) => ({ title: l.section.title, first: `${l.prefix}a` })) });

    // Chapter menu.
    const menuKeys = choiceKeys(laid.length);
    const menuItems = laid.map((l, si) => ({ key: menuKeys[si], label: l.section.title, target: `${l.prefix}a` }));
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
        const links = chainLinks(home, next);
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

  let extraCount = 0;
  /** @type {SiteApi} */
  const api = {
    config, root, texts, project, report, home, indexPrefix, prefixOf, toc, add,
    nextExtraId: () => `${indexPrefix}${++extraCount}a`,
    indexEntries: [], frame, menuPageOf, navHints, graphicPage,
  };
  // Extras: pictures such as a map or a timeline.
  const extras = (config.extras ?? []).map((extra, k) => ({ extra, id: `${indexPrefix}${k + 1}a` }));
  for (const { extra, id } of extras) {
    const links = { '0': home };
    extraCount++;
    add(id, extra.title, graphicPage(config, texts, root, shorten(extra.title, TITLE_MAX), '', { kind: 'graphic', alt: extra.caption ?? extra.title, src: extra.image }, links, id, report));
  }
  config.extend?.(api);

  // Leitseite: the chapters, the extras, the index.
  const leitKeys = choiceKeys(toc.length + extras.length);
  const items = [
    ...toc.map((c, i) => ({ key: leitKeys[i], label: c.short, target: `${c.prefix}a` })),
    ...extras.map(({ extra, id }, k) => ({ key: leitKeys[toc.length + k], label: extra.title, target: id })),
    { key: '0', label: texts.contents, target: `${indexPrefix}a` },
  ];
  /** @type {Record<string, string>} */
  const homeLinks = { '#': items[0].target };
  add(home, config.title, config.homePage ? config.homePage(api) : menuPageOf(texts, config.title, config.subtitle ?? '', items, homeLinks, null));

  // Inhaltsverzeichnis: every chapter and section with the number to type.
  /** @type {{label: string, number: string, head: boolean}[]} */
  const entries = [];
  for (const c of toc) {
    entries.push({ label: `${c.number}. ${c.short}`, number: c.prefix, head: true });
    for (const s of c.sections) {
      entries.push({ label: `  ${s.title}`, number: s.first.slice(0, -1), head: false });
    }
  }
  entries.push(...api.indexEntries);
  const perPage = BODY_LAST - BODY_FIRST + 1;
  const indexCount = Math.ceil(entries.length / perPage);
  for (let i = 0; i < indexCount; i++) {
    const id = `${indexPrefix}${LETTERS[i]}`;
    const next = i < indexCount - 1 ? `${indexPrefix}${LETTERS[i + 1]}` : home;
    add(id, `${texts.contents} ${i + 1}/${indexCount}`, indexPageOf(texts, texts.contents, entries.slice(i * perPage, (i + 1) * perPage), indexCount > 1 ? `${i + 1}/${indexCount}` : '', chainLinks(home, next)));
  }

  project.name = config.title;
  const issues = validateProject(project).filter((i) => i.severity === 'error' || i.code === 'header-footer-used');
  if (issues.length > 0) {
    throw new Error(`The generated project is invalid:\n${issues.map((i) => i.message).join('\n')}`);
  }
  // Our offerings must be pages the center could have taken: the export throws if not.
  exportBtl(project);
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
  return shorten(stripNumber(title).split(/:\s/)[0], TITLE_MAX);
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
 * The frame of every page: title bar, hairline, subtitle row, hint bar.
 *
 * @param {import('./style.mjs').Texts} texts
 * @param {string} title
 * @param {string} label cyan text at the left of row 5
 * @param {string} counter "2/4" at the right of row 5, or ''
 * @param {{left?: string, right?: string}} hints
 * @returns {Sheet}
 */
export function frame(texts, title, label, counter, hints) {
  // No price in the page: the Btx system wrote it once, at the right of its header row 1,
  // next to the provider's name (as in recorded sessions of the time), and Browse mode does
  // the same.
  const sheet = new Sheet({ subtitle: undefined }, title);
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
 * The links of a page in a chain: 0 to the Leitseite, # to the next page. At the end of a
 * chain there is no next page; # then leads nowhere, as on Btx, and the page does not
 * promise "weiter mit #" (the Leitseite is reached with 0).
 *
 * @param {string} home
 * @param {string} next
 * @returns {Record<string, string>}
 */
export function chainLinks(home, next) {
  return next === home ? { '0': home } : { '0': home, '#': next };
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
 * A menu with the keys at the right behind a row of dots,.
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
    const label = textToGlyphs(fitLabel(substitute(item.label), WIDTH - key.length - 2));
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
export function indexPageOf(texts, title, entries, counter, links) {
  const sheet = frame(texts, title, texts.choosePage, counter, navHints(texts, '#' in links));
  entries.forEach((e, i) => {
    const row = BODY_FIRST + i;
    const number = textToGlyphs(e.number);
    const indent = e.label.startsWith('  ') ? 2 : 0;
    const label = textToGlyphs(fitLabel(substitute(e.label.trim()), WIDTH - number.length - 2 - indent));
    const dots = WIDTH - indent - label.length - number.length;
    sheet.put(row, LEFT + indent, label, { fg: e.head ? COLORS.heading : COLORS.text });
    sheet.put(row, LEFT + indent + label.length, Array.from({ length: dots }, () => ({ set: /** @type {const} */ ('primary'), code: 0x2e })), { fg: e.head ? COLORS.heading : COLORS.text });
    sheet.put(row, RIGHT - number.length + 1, number, { fg: COLORS.code });
  });
  return sheet.finish(links);
}

/** Rows of a picture page: the picture, then up to three caption lines. */
const PICTURE_FIRST = BODY_FIRST;
const PICTURE_ROWS = 10;
const CAPTION_LINES = 3;

/**
 * @typedef {object} PictureOptions
 * @property {number} [first] first row of the picture, 1-based; default the first body row
 * @property {number} [rows] height of the picture in rows; default 10
 * @property {number} [cols] width in columns; default from the aspect ratio of the PNG
 * @property {number} [captionLines] default 3
 * @property {string} [label] cyan text at the left of row 5; default "Grafik"
 * @property {string[]} [modes] import modes to try; default all three
 * @property {'none' | 'atkinson'} [dither] default 'atkinson'; flat drawings (maps) look better without
 * @property {{row: number, col: number, text: string, fg: number}[]} [lines] more text, 1-based
 * @property {(doc: PageDocument, rect: {row: number, col: number, rows: number, cols: number}) => void} [overlay] drawn after the picture
 */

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
 * @param {PictureOptions} [opts]
 * @returns {PageDocument}
 */
function graphicPage(config, texts, baseDir, title, counter, graphic, links, id, report, opts = {}) {
  const path = resolve(baseDir, graphic.src);
  const pictureRows = opts.rows ?? PICTURE_ROWS;
  const captionLines = opts.captionLines ?? CAPTION_LINES;
  if (graphic.native?.page) {
    return wholePage(texts, graphic.native, links, id, report, graphic.src);
  }
  const sheet = frame(texts, title, opts.label ?? texts.graphic, counter, navHints(texts, '#' in links));
  for (const l of opts.lines ?? []) {
    sheet.line(l.row, l.col, l.text, { fg: l.fg }, RIGHT - l.col + 1);
  }
  let alt = graphic.alt;
  /** @type {import('./wrap.mjs').Cell[][]} */
  let caption;
  for (;;) {
    caption = captionLines === 0 ? [] : wrapWords(toWords([{ text: alt, style: 'plain' }], () => COLORS.code), WIDTH, { hyphenate: config.hyphenate });
    if (caption.length <= captionLines) {
      break;
    }
    // A caption that is too long ends in "..." at a word boundary instead of being cut.
    alt = shorten(alt, Math.min(alt.length - 1, WIDTH * captionLines - 8));
    if (!report.warnings.some((w) => w.startsWith(`${id}: caption`))) {
      report.warnings.push(`${id}: caption of ${graphic.src} shortened to ${captionLines} lines`);
    }
  }
  caption.forEach((cells, i) => {
    sheet.put((opts.first ?? PICTURE_FIRST) + pictureRows + 1 + i, LEFT, cells.map((c) => c.g), { fg: COLORS.code });
  });
  const doc = sheet.finish(links);
  if (graphic.native) {
    const parts = exampleParts(graphic.native.example);
    const placed = placeParts(doc, parts, graphic.native.group, { first: opts.first ?? PICTURE_FIRST, rows: pictureRows });
    if (!placed.ok) {
      throw new Error(`${id}: the example ${graphic.src} does not fit: ${placed.reason}`);
    }
    report.graphics.push({ page: id, src: graphic.src, mode: 'native', bytes: encode(doc).bytes.length, error: 0, regions: placed.regions });
    return doc;
  }
  if (!existsSync(path)) {
    report.warnings.push(`${id}: image ${graphic.src} not found`);
    return doc;
  }
  const image = decodePng(new Uint8Array(readFileSync(path)));
  const aspect = image.width / image.height;
  let cols = opts.cols ?? 40;
  let rows = Math.round((cols * 8) / (aspect * 10));
  if (opts.cols === undefined && rows > pictureRows) {
    rows = pictureRows;
    cols = Math.floor((rows * 10 * aspect) / 8);
  } else if (opts.cols !== undefined) {
    rows = pictureRows;
  }
  rows = Math.max(1, rows);
  cols = Math.max(1, Math.min(40, cols));
  const row = (opts.first ?? PICTURE_FIRST) - 1 + Math.floor((pictureRows - rows) / 2);
  const col = Math.floor((40 - cols) / 2);
  const rect = { row, col, rows, cols };
  // Every page must fit one record of a BTL file, the format pages went to the center in;
  // a technique that does not fit is not chosen (core/io/btl.js).
  const fits = (/** @type {PageDocument} */ trial) => {
    const page = cloneDocument(trial);
    opts.overlay?.(page, rect);
    return btlPageProblem(page, { name: config.publisherName, color: config.publisherColor }, config.base) === null;
  };
  const best = bestImport(doc, image, rect, fits, opts.modes, opts.dither);
  report.graphics.push({ page: id, src: graphic.src, mode: best.mode, bytes: best.bytes, error: best.error });
  for (const op of best.ops) {
    applyOp(doc, op);
  }
  opts.overlay?.(doc, rect);
  return doc;
}

/**
 * Convert with each technique and keep the one with the best mix of picture quality and
 * transmission size (a byte took about 8 ms on a 1200 bit/s line).
 *
 * @param {PageDocument} doc
 * @param {{width: number, height: number, data: Uint8ClampedArray}} image
 * @param {{row: number, col: number, rows: number, cols: number}} rect
 * @param {(trial: PageDocument) => boolean} fits whether the converted page may be used
 * @param {string[]} [modes] restrict to these modes
 * @param {'none' | 'atkinson'} [dither]
 * @returns {{mode: string, bytes: number, error: number, ops: import('../../core/types').EditOp[]}}
 */
function bestImport(doc, image, rect, fits, modes, dither) {
  /** @type {import('../../core/imageimport.js').ImportOptions[]} */
  const candidates = [
    { mode: 'mosaic', adaptiveColors: true, dither: 'atkinson' },
    { mode: '12x10x1', adaptiveColors: true, dither: 'atkinson', onOverflow: 'merge' },
    { mode: '6x10x16', dither: 'atkinson', onOverflow: 'merge' },
  ];
  /** @type {{mode: string, bytes: number, error: number, ops: import('../../core/types').EditOp[], score: number} | null} */
  let best = null;
  for (const options of candidates) {
    if (modes && !modes.includes(/** @type {string} */ (options.mode))) {
      continue;
    }
    let result;
    try {
      result = importImage(doc, image, { ...options, ...(dither ? { dither } : {}), ...rect, fit: 'stretch' });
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
    if (problems.some((p) => p.severity === 'error') || !fits(trial)) {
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

/**
 * The page of an example that needs the whole screen (a sample page): it is the page, with
 * the navigation hints in the hint row as on every other page, so that the reader always
 * sees how to go on or back.
 *
 * @param {import('./style.mjs').Texts} texts
 * @param {import('./layout.mjs').NativePicture} native
 * @param {Record<string, string>} links
 * @param {string} id
 * @param {Report} report
 * @param {string} src
 * @returns {PageDocument}
 */
function wholePage(texts, native, links, id, report, src) {
  const part = exampleParts(native.example)[native.group[0]];
  const doc = documentFromState(/** @type {any} */ (part.doc), { links });
  // Sheet rows and columns count from 1, the document's from 0.
  const hintRow = LAYOUT.hintRow - 1;
  if (doc.cells[hintRow].some((c) => c.glyph.set !== 'primary' || c.glyph.code !== 0x20) || doc.rowBg[hintRow] != null) {
    throw new Error(`${id}: the example ${src} uses row ${LAYOUT.hintRow}, where the navigation hints belong.`);
  }
  const hints = navHints(texts, '#' in links);
  const left = textToGlyphs(hints.left);
  const right = textToGlyphs(hints.right);
  const put = (/** @type {number} */ col, /** @type {import('../../core/types').Glyph[]} */ glyphs, /** @type {number} */ fg) => {
    applyOp(doc, { type: 'cells', changes: glyphs.map((glyph, i) => ({ row: hintRow, col: col - 1 + i, glyph, attr: { fg, bg: TRANSPARENT } })) });
  };
  put(LEFT, left, COLORS.hint);
  put(RIGHT - right.length + 1, right, COLORS.text);
  report.graphics.push({ page: id, src, mode: 'native', bytes: encode(doc).bytes.length, error: 0 });
  return doc;
}

/**
 * Decide what a picture of the Markdown becomes: pages that show its CEPT example, the
 * picture itself (converted), or nothing. The rules are in PicturePolicy.
 *
 * @param {SiteConfig} config
 * @param {import('./style.mjs').Texts} texts
 * @param {string} dir directory of the chapters
 * @param {Graphic} graphic
 * @param {Report} report
 * @returns {Graphic[]}
 */
function planPicture(config, texts, dir, graphic, report) {
  const policy = config.pictures;
  if (!policy) {
    return [graphic];
  }
  const name = basename(graphic.src);
  const example = policy.examples[name.replace(/\.png$/, '')];
  if (example) {
    const parts = exampleParts(example);
    if (parts.length === 1 && parts[0].r1 - parts[0].r0 > PICTURE_ROWS) {
      return [{ ...graphic, native: { example, group: [0], page: true } }];
    }
    const groups = groupParts(parts);
    const fit = groups.map((group) => placeParts(frame(texts, '', '', '', navHints(texts, true)).finish({}), parts, group, { first: PICTURE_FIRST, rows: PICTURE_ROWS }));
    const failed = fit.find((f) => !f.ok);
    if (!failed) {
      return groups.map((group, k) => ({ ...graphic, alt: groups.length > 1 ? (example.captions?.[k] ?? graphic.alt) : (example.nativeCaption ?? graphic.alt), native: { example, group, page: false } }));
    }
    report.warnings.push(`${name}: the example does not fit a picture page (${failed.ok ? '' : failed.reason}); converting the picture instead`);
  }
  const verdict = policy.verdicts[name];
  if (verdict) {
    if (verdict.keep) {
      return [graphic];
    }
    report.dropped.push({ src: name, reason: verdict.reason });
    return [];
  }
  // Unreviewed: convert once to see how it turns out.
  const scratch = /** @type {Report} */ ({ warnings: [], unmapped: new Map(), graphics: [], dropped: [] });
  graphicPage(config, texts, dir, '', '', graphic, {}, 'trial', scratch);
  const error = scratch.graphics[0]?.error ?? Infinity;
  if (error > policy.maxError) {
    report.dropped.push({ src: name, reason: `not reviewed, conversion error ${error.toFixed(1)} is above ${policy.maxError}` });
    return [];
  }
  report.warnings.push(`${name}: not reviewed, kept with conversion error ${error.toFixed(1)}; look at it and add it to the pictures verdicts`);
  return [graphic];
}
