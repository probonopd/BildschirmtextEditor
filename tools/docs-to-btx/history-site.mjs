/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The pages of "Die Geschichte von Bildschirmtext" that are not Markdown chapters:
 * the Leitseite in the style of the Bundespost start page, the chapter menu, the map with its legend, the
 * timeline graphic, the photos with their credits. The pictures themselves come from
 * docs/images/history/ (made by tools/history-graphics/), the logo is drawn in custom characters
 * (tools/history-graphics/btx-logo.mjs), the timeline here directly in mosaic cells.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { applyOp } from '../../core/edit.js';
import { textToGlyphs } from '../../core/text.js';
import { MosaicCanvas } from '../history-graphics/cells.mjs';
import { placeBtxLogo } from '../history-graphics/btx-logo.mjs';
import { createDocument } from '../../core/document.js';
import { MAP, cellOf } from '../history-graphics/projection.mjs';
import { toWords, wrapWords } from './wrap.mjs';
import { COLORS, WIDTH, BODY_FIRST, BODY_LAST, shorten } from './style.mjs';
import { LAYOUT } from '../../core/templates.js';

/** @typedef {import('./build.mjs').SiteApi} SiteApi */

const LEFT = LAYOUT.left;
const RIGHT = LAYOUT.right;
const BLUE = 4;
const RED = 1;
const GREEN = 2;
const YELLOW = 3;
const MAGENTA = 5;
const CYAN = 6;
const WHITE = 7;
const OPERATOR_ROW = 4;
const LOGO_BLUE = 16;
const MENU_FIRST_ROW = 15;
const HINT_ROW = LAYOUT.hintRow;

/**
 * @param {(row: number, col: number, glyphs: import('../../core/types').Glyph[], attr: Partial<import('../../core/types').Attributes>) => void} put
 * @param {number} row 1-based
 * @param {string} key
 * @param {string} label
 * @param {number} labelColor
 */
function menuLine(put, row, key, label, labelColor = COLORS.text) {
  const k = textToGlyphs(key);
  const l = textToGlyphs(label);
  const dots = WIDTH - l.length - k.length;
  put(row, LEFT, l, { fg: labelColor });
  put(row, LEFT + l.length, Array.from({ length: dots }, () => ({ set: /** @type {const} */ ('primary'), code: 0x2e })), { fg: COLORS.text });
  put(row, RIGHT - k.length + 1, k, { fg: COLORS.heading });
}

/** The number a user types to reach a page: the id without its trailing letter. */
const numberOf = (/** @type {string} */ id) => id.slice(0, -1);

/**
 * The timeline bar of 1970-2001: one colored segment per phase and ticks at milestones.
 *
 * @param {number} cols
 * @returns {{canvas: MosaicCanvas, x: (year: number) => number}}
 */
function timelineBar(cols) {
  const c = new MosaicCanvas(cols, 4);
  const first = 1970;
  const last = 2002;
  const x = (/** @type {number} */ year) => Math.round(((year - first) / (last - first)) * c.width);
  PHASES.forEach((p, i) => {
    const from = x(p.from);
    const to = i === PHASES.length - 1 ? c.width : x(PHASES[i + 1].from);
    c.rect(from, 4, to - from - 1, 7, p.color);
  });
  for (const year of [1977, 1983.67, 1984.88, 2001.99]) {
    c.rect(Math.min(c.width - 1, x(year)), 0, 1, 4, WHITE);
  }
  return { canvas: c, x };
}

/** Phases of the story; the dates are those of docs/history/zeitleiste.md. */
const PHASES = [
  { from: 1970, color: CYAN, years: '1970-76', text: 'Viewdata in England' },
  { from: 1977, color: MAGENTA, years: '1977-79', text: 'Vorstellung (IFA 1977)' },
  { from: 1980, color: GREEN, years: '1980-83', text: 'Feldversuche Berlin/Neuss' },
  { from: 1983.67, color: YELLOW, years: '1983-92', text: 'Btx in der Bundesrepublik' },
  { from: 1993, color: RED, years: '1993-94', text: 'Datex-J' },
  { from: 1995, color: BLUE, years: '1995-01', text: 'T-Online, Btx-Ende 2001' },
];

/**
 * Text lines with a title and wrapped paragraphs, as cells, for the credit pages.
 *
 * @param {string} text
 * @param {number} color
 * @param {boolean} hyphenate
 * @returns {import('./wrap.mjs').Cell[][]}
 */
function wrapped(text, color, hyphenate) {
  return wrapWords(toWords([{ text, style: 'plain' }], () => color), WIDTH, { hyphenate });
}

/**
 * Rewrites the tables that are too wide for 40 characters: the timeline becomes dated list
 * lines, the places two small tables.
 *
 * @param {string} file
 * @param {string} markdown
 * @returns {string}
 */
export function transformHistory(file, markdown) {
  if (!['zeitleiste.md', 'orte.md', 'personen.md'].includes(file)) {
    return markdown;
  }
  // The introduction is one italic paragraph; the converter does not read links inside it.
  let text = markdown.replace(/^\*([^*\n]+)\*$/gm, '$1');
  // The back references to the chapters are in the chapter menu already.
  text = text.replace(/\s*(Kapitel-Links|Rückverweise auf Kapitel|Kapitel):[^\n]*$/gm, '');
  if (file === 'zeitleiste.md') {
    // A table of five columns is hopeless on 40 characters; a list of dated lines reads well,
    // in sections by period so the menu can jump there.
    /** @type {[number, string][]} */
    const periods = [[1980, 'Bis 1979'], [1990, '1980 bis 1989'], [2002, '1990 bis 2001'], [9999, 'Nach dem Ende']];
    const out = [];
    let period = -1;
    for (const line of text.split('\n')) {
      const cells = line.startsWith('|') ? line.split('|').slice(1, -1).map((c) => c.trim()) : [];
      if (cells.length !== 5) {
        out.push(line);
        continue;
      }
      if (cells[0] === 'Datum' || /^-+$/.test(cells[0])) {
        continue;
      }
      const at = periods.findIndex(([end]) => Number(cells[0].slice(0, 4)) < end);
      if (at !== period) {
        period = at;
        out.push(`## ${periods[at][1]}`, '');
      }
      const date = cells[0].replace(/^(\d{4})-(\d\d)-(\d\d)/, '$3.$2.$1').replace(/^(\d{4})-(\d\d)/, '$2.$1');
      out.push(`- **${date}** ${cells[1]}${cells[4]}`);
    }
    text = out.join('\n');
  } else if (file === 'orte.md') {
    // Seven columns become two small tables: what the place was, and where it is.
    const rows = text.split('\n').filter((l) => l.startsWith('|') && !l.startsWith('| Ort ') && !l.startsWith('|---')).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
    const deg = (/** @type {string} */ v, /** @type {string} */ pos, /** @type {string} */ neg) => `${Math.abs(Number(v)).toFixed(2).replace('.', ',')} ${Number(v) < 0 ? neg : pos}`;
    const roles = ['| Ort | Bedeutung |', '|---|---|', ...rows.map((r) => `| ${r[0]} | ${r[5]} |`)];
    const coords = ['| Ort | Breite | Länge |', '|---|---|---|', ...rows.map((r) => `| ${r[0].replace(/ \(.*\)$/, '')} | ${deg(r[2], 'N', 'S')} | ${deg(r[3], 'O', 'W')} |`)];
    const out = [];
    let tableDone = false;
    for (const line of text.split('\n')) {
      if (line.startsWith('|')) {
        if (!tableDone) {
          out.push('## Die Orte', '', ...roles, '', '## Koordinaten', '', ...coords);
          tableDone = true;
        }
      } else {
        out.push(line);
      }
    }
    text = out.join('\n');
  }
  return text;
}

/**
 * @param {string} root repository root
 * @returns {{appendix: string[], transform: (file: string, markdown: string) => string, extend: (api: SiteApi) => void, homePage: (api: SiteApi) => import('../../core/types').PageDocument}}
 */
export function historySite(root) {
  const config = JSON.parse(readFileSync(join(root, 'tools/history-graphics/images.json'), 'utf8'));
  /** @type {{n: number, name: string, lat: number, lon: number, chapter: number}[]} */
  const places = JSON.parse(readFileSync(join(root, 'tools/history-graphics/places.json'), 'utf8'));
  /** @type {Record<string, string>} */
  const ids = {};

  /** @param {SiteApi} api */
  function extend(api) {
    const { texts, home, toc } = api;
    const chapters = toc.filter((c) => /^\d\d-/.test(c.file));
    const chapterId = (/** @type {number} */ n) => `${toc[n - 1].prefix}a`;
    const links = (/** @type {Record<string, string>} */ l) => ({ '0': home, ...l });

    // Chapter menu.
    ids.chapters = api.nextExtraId();
    ids.map = api.nextExtraId();
    ids.legend = api.nextExtraId();
    ids.timeline = api.nextExtraId();
    ids.photos = api.nextExtraId();
    const photoIds = config.images.map((/** @type {any} */ _img) => api.nextExtraId());
    // The number of credit pages is known only after the layout; the others follow the first.
    const creditIds = [api.nextExtraId()];
    api.add(ids.chapters, 'Die Kapitel', api.menuPageOf(texts, 'Die Kapitel', 'Die Geschichte in zehn Kapiteln',
      chapters.map((c) => ({ key: String(c.number), label: c.short, target: `${c.prefix}a` })),
      { '0': home, '#': `${chapters[0].prefix}a` }, texts.home));

    // Map: the converted picture, the numbers of the places as text over it.
    const placeLinks = Object.fromEntries(places.map((p) => [String(p.n), chapterId(p.chapter)]));
    const mapDoc = api.graphicPage(api.config, texts, root, 'Landkarte der Orte', '',
      { kind: 'graphic', alt: '', src: 'docs/images/history/map.png' }, links({ '#': ids.legend, ...placeLinks }), ids.map, api.report, {
        rows: MAP.rows, cols: MAP.cols, captionLines: 0, label: 'Orte der Geschichte', modes: ['mosaic', '12x10x1', '6x10x16'], dither: 'none',
        overlay: (doc, rect) => {
          /** @type {Set<string>} */
          const used = new Set();
          /** @type {Extract<import('../../core/types').EditOp, {type: 'cells'}>['changes']} */
          const changes = [];
          for (const p of places) {
            const at = cellOf(p.lat, p.lon);
            textToGlyphs(String(p.n)).forEach((glyph, i) => {
              const key = `${at.row}/${at.col + i}`;
              if (used.has(key)) {
                throw new Error(`The label of ${p.name} lands on another label at ${key}.`);
              }
              used.add(key);
              changes.push({ row: rect.row + at.row, col: rect.col + at.col + i, glyph, attr: { fg: WHITE, bg: RED, size: 'normal' } });
            });
          }
          applyOp(doc, { type: 'cells', changes });
        },
      });
    api.add(ids.map, 'Landkarte der Orte', mapDoc);

    // Legend: number, place, the chapter and its page number.
    const legend = api.frame(texts, 'Landkarte: Legende', 'Taste = Kapitel dieses Ortes', '', api.navHints(texts, true));
    places.forEach((p, i) => {
      const row = BODY_FIRST + i;
      const page = textToGlyphs(`*${toc[p.chapter - 1].prefix}#`);
      legend.put(row, LEFT, textToGlyphs(String(p.n).padStart(2)), { fg: COLORS.heading });
      legend.put(row, LEFT + 3, textToGlyphs(p.name), { fg: COLORS.text });
      legend.put(row, RIGHT - page.length + 1, page, { fg: COLORS.code });
    });
    legend.line(BODY_FIRST + places.length + 1, LEFT, 'Ziffern wie auf der Karte.', { fg: COLORS.code }, WIDTH);
    api.add(ids.legend, 'Landkarte: Legende', legend.finish(links({ '#': home, ...placeLinks })));

    // Timeline.
    const tl = api.frame(texts, 'Zeitleiste 1970-2001', 'Grafik', '', api.navHints(texts, true));
    const { canvas, x } = timelineBar(36);
    tl.changes.push(...canvas.cells(BODY_FIRST - 1, LEFT - 1).map((c) => ({ ...c, row: c.row, col: c.col })));
    for (const [year, align] of /** @type {[number, number][]} */ ([[1970, 0], [1977, 2], [1983, 2], [1993, 2], [2001, 4]])) {
      const col = Math.max(0, Math.min(36 - 4, Math.round(x(year) / 2) - align));
      tl.put(BODY_FIRST + 4, LEFT + col, textToGlyphs(String(year)), { fg: COLORS.heading });
    }
    PHASES.forEach((p, i) => {
      const row = BODY_FIRST + 6 + i;
      tl.put(row, LEFT, [{ set: 'mosaic2', code: 0x5f }, { set: 'mosaic2', code: 0x5f }], { fg: p.color });
      tl.line(row, LEFT + 3, p.years, { fg: COLORS.heading }, 7);
      tl.line(row, LEFT + 11, p.text, { fg: COLORS.text }, WIDTH - 11);
    });
    tl.line(BODY_FIRST + 13, LEFT, 'Weiße Marken: 1977 IFA, 1983 Start,', { fg: COLORS.code }, WIDTH);
    tl.line(BODY_FIRST + 14, LEFT, '1984 Haspa-Hack, 2001 Ende', { fg: COLORS.code }, WIDTH);
    api.add(ids.timeline, 'Zeitleiste 1970-2001', tl.finish(links({ '#': home })));

    // Photos.
    const photoItems = config.images.map((/** @type {any} */ img, /** @type {number} */ i) => ({ key: String(i + 1), label: img.title, target: photoIds[i] }));
    api.add(ids.photos, 'Bilder', api.menuPageOf(texts, 'Bilder', 'Fotos, als Btx-Grafik umgewandelt',
      [...photoItems, { key: String(photoItems.length + 1), label: 'Bildnachweis', target: creditIds[0] }],
      { '0': home, '#': photoIds[0] }, texts.home));
    config.images.forEach((/** @type {any} */ img, /** @type {number} */ i) => {
      const next = i < photoIds.length - 1 ? photoIds[i + 1] : creditIds[0];
      const credit = `Foto: ${img.author}, ${img.license}`;
      const doc = api.graphicPage(api.config, texts, root, shorten(img.title, 28), '',
        { kind: 'graphic', alt: img.caption, src: `docs/images/history/photo-${img.id}.png` }, links({ '#': next, [String(i + 1)]: photoIds[i] }), photoIds[i], api.report, {
          first: 7, rows: 11, cols: 22, captionLines: 2, label: `Bild ${i + 1} von ${config.images.length}`,
          lines: [
            { row: 21, col: LEFT, text: credit, fg: COLORS.text },
            { row: 22, col: LEFT, text: `Umgewandelt, Nachweis: *${numberOf(creditIds[0])}#`, fg: COLORS.hint },
          ],
        });
      api.add(photoIds[i], img.title, doc);
    });

    // Credits: author, license with its address, source, and the note on the conversion.
    /** @type {import('./wrap.mjs').Cell[][][]} */
    const blocks = [];
    blocks.push([
      ...wrapped('Die Bilder stehen unter Creative-Commons-Lizenzen. Sie wurden beschnitten und in Btx-Grafiken umgewandelt; diese Bearbeitung steht unter derselben Lizenz wie das Original.', COLORS.text, true),
    ]);
    blocks.push(wrapped('Kartendaten: Natural Earth, gemeinfrei (naturalearthdata.com).', COLORS.text, true));
    config.images.forEach((/** @type {any} */ img, /** @type {number} */ i) => {
      blocks.push([
        ...wrapped(`Bild ${i + 1}: ${img.title}`, COLORS.heading, false),
        ...wrapped(`Foto: ${img.author}`, COLORS.text, false),
        ...wrapped(`Lizenz: ${img.license}`, COLORS.text, false),
        ...wrapped(img.licenseUrl.replace(/^https?:\/\//, ''), COLORS.code, false),
        ...wrapped(`Quelle: ${img.source}`, COLORS.text, false),
        ...wrapped(img.pageUrl.replace(/^https?:\/\//, '').replace(/%[0-9A-F]{2}/g, (/** @type {string} */ m) => decodeURIComponent(m)), COLORS.code, false),
      ]);
    });
    // One continuous list, a blank row between the blocks; a block may continue on the next page.
    /** @type {import('./wrap.mjs').Cell[][]} */
    const flow = [];
    for (const b of blocks) {
      if (flow.length > 0) {
        flow.push([]);
      }
      flow.push(...b);
    }
    const perPage = BODY_LAST - BODY_FIRST + 1;
    /** @type {import('./wrap.mjs').Cell[][][]} */
    const pages = [];
    for (let i = 0; i < flow.length; i += perPage) {
      pages.push(flow.slice(i, i + perPage));
    }
    while (creditIds.length < pages.length) {
      creditIds.push(api.nextExtraId());
    }
    pages.forEach((lines, i) => {
      const sheet = api.frame(texts, 'Bildnachweis', 'Fotos und Karte', pages.length > 1 ? `${i + 1}/${pages.length}` : '', api.navHints(texts, true));
      lines.forEach((cells, r) => {
        let at = 0;
        while (at < cells.length) {
          let end = at;
          while (end < cells.length && cells[end].fg === cells[at].fg) {
            end++;
          }
          sheet.put(BODY_FIRST + r, LEFT + at, cells.slice(at, end).map((c) => c.g), { fg: cells[at].fg });
          at = end;
        }
      });
      api.add(creditIds[i], `Bildnachweis ${i + 1}/${pages.length}`, sheet.finish(links({ '#': i < pages.length - 1 ? creditIds[i + 1] : home })));
    });

    // The Inhaltsverzeichnis lists the extras behind the chapters.
    for (const [key, label] of /** @type {[string, string][]} */ ([['chapters', 'Die Kapitel (Menü)'], ['map', 'Landkarte der Orte'], ['legend', 'Karte: Legende'], ['timeline', 'Zeitleiste (Grafik)'], ['photos', 'Bilder']])) {
      api.indexEntries.push({ label, number: numberOf(ids[key]), head: true });
    }
    api.indexEntries.push({ label: 'Bildnachweis', number: numberOf(creditIds[0]), head: true });
  }

  /** @param {SiteApi} api */
  function homePage(api) {
    const { toc, texts } = api;
    // The layout of the Bundespost start page: logo and name, the operator bar, the date.
    const doc = createDocument();
    /** @type {import('../../core/types').EditOp[]} */
    const ops = [];
    for (let r = 2; r <= 23; r++) {
      ops.push({ type: 'rowBg', row: r - 1, color: 12 });
    }
    for (const r of [OPERATOR_ROW, HINT_ROW]) {
      ops.push({ type: 'rowBg', row: r - 1, color: BLUE });
    }
    applyOp(doc, { type: 'batch', ops });
    /** @type {Extract<import('../../core/types').EditOp, {type: 'cells'}>['changes']} */
    const changes = [];
    /** @type {(row: number, col: number, glyphs: import('../../core/types').Glyph[], attr: Partial<import('../../core/types').Attributes>) => void} */
    const putGlyphs = (row, col, glyphs, attr) => {
      glyphs.forEach((glyph, i) => changes.push({ row: row - 1, col: col - 1 + i, glyph, attr: { bg: 8, ...attr } }));
    };
    const put = (/** @type {number} */ row, /** @type {number} */ col, /** @type {string} */ text, /** @type {Partial<import('../../core/types').Attributes>} */ attr) => putGlyphs(row, col, textToGlyphs(text), attr);
    // The blue of the logo field is the one of the original logo.
    applyOp(doc, { type: 'color', index: LOGO_BLUE, rgb: [17, 68, 136] });
    placeBtxLogo(doc, { size: 'small', row: 2, col: 2, bg: LOGO_BLUE });
    put(2, 7, 'Bildschirmtext', { fg: WHITE, size: 'dh' });
    put(OPERATOR_ROW, LEFT, 'Deutsche Bundespost', { fg: WHITE });
    put(5, LEFT, '01.09.1983 10:00', { fg: YELLOW });
    placeBtxLogo(doc, { size: 'large', row: 7, col: 14, bg: LOGO_BLUE });
    put(14, LEFT, 'Die Geschichte von Bildschirmtext', { fg: CYAN });
    put(HINT_ROW, LEFT, 'Weiter mit #  oder  *Seitennummer#', { fg: YELLOW });
    const byFile = (/** @type {string} */ f) => toc.find((c) => c.file === f);
    const items = [
      ['1', 'Die Kapitel', ids.chapters],
      ['2', 'Landkarte der Orte', ids.map],
      ['3', 'Zeitleiste (Grafik)', ids.timeline],
      ['4', 'Zeitleiste (Tabelle)', `${byFile('zeitleiste.md')?.prefix}a`],
      ['5', 'Personen', `${byFile('personen.md')?.prefix}a`],
      ['6', 'Orte', `${byFile('orte.md')?.prefix}a`],
      ['7', 'Bilder', ids.photos],
      ['0', texts.contents, `${api.indexPrefix}a`],
    ];
    /** @type {Record<string, string>} */
    const links = { '#': ids.chapters };
    items.forEach(([key, label, target], i) => {
      menuLine(putGlyphs, MENU_FIRST_ROW + i, key, label);
      links[key] = target;
    });
    applyOp(doc, { type: 'batch', ops: [{ type: 'cells', changes }, { type: 'meta', patch: { links } }] });
    return doc;
  }

  return { appendix: ['personen.md', 'orte.md', 'zeitleiste.md'], transform: transformHistory, extend, homePage };
}
