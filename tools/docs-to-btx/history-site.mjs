/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The pages of "Die Geschichte von Bildschirmtext" that are not Markdown chapters:
 * the Leitseite with the logo, the chapter menu, the map with its legend, the
 * timeline graphic, the photos with their credits. The pictures themselves come from
 * docs/images/history/ (made by tools/history-graphics/), the logo is drawn in custom characters
 * (tools/history-graphics/btx-logo.mjs), the timeline here directly in mosaic cells.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { applyOp } from '../../core/edit.js';
import { textToGlyphs } from '../../core/text.js';
import { MosaicCanvas } from '../history-graphics/cells.mjs';
import { placeBtxIcon } from '../../core/btx-icon.js';
import { choiceKeys } from '../../core/project.js';
import { placeBtxLogo } from '../history-graphics/btx-logo.mjs';
import { createDocument } from '../../core/document.js';
import { MAP, cellOf } from '../history-graphics/projection.mjs';
import { toWords, wrapWords } from './wrap.mjs';
import { COLORS, WIDTH, BODY_FIRST, BODY_LAST, TITLE_MAX, shorten } from './style.mjs';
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
  { from: 1970, color: CYAN, years: '1970-76' },
  { from: 1977, color: MAGENTA, years: '1977-79' },
  { from: 1980, color: GREEN, years: '1980-83' },
  { from: 1983.67, color: YELLOW, years: '1983-92' },
  { from: 1993, color: RED, years: '1993-94' },
  { from: 1995, color: BLUE, years: '1995-01' },
];

/**
 * Btx participants in thousands, forecast against count, for the chart page. The forecasts
 * are the Post's plan of 1983 (150,000 for 1984, 1,000,000 for 1986) and the ministry's
 * 3.5 million for 1990 (chapter 5); the counts are those of chapters 5 and 9: end of 1984,
 * end of 1990, 1992 (Eric Danke) and the millionth participant in February 1996.
 */
export const CHART = {
  years: [1984, 1986, 1990, 1992, 1996],
  forecast: /** @type {(number | null)[]} */ ([150, 1000, 3500, null, null]),
  actual: /** @type {(number | null)[]} */ ([21, null, 260, 320, 1000]),
  /** Chart height in rows, and the width of a bar and of a group in cells. */
  rows: 9,
  barCols: 2,
  groupCols: 7,
};

/**
 * Height of a bar in mosaic pixels (3 per row): proportional to the value, but at least one
 * pixel so that a small count stays visible.
 *
 * @param {number} value
 * @param {number} max the value that fills the whole chart
 * @param {number} pixels the height of the chart in pixels
 */
export function barHeight(value, max, pixels) {
  return Math.max(1, Math.round((value / max) * pixels));
}

/**
 * Everything the history pages say themselves, per language; the file names are those of
 * docs/history (German) and docs/history/en. The name "Bildschirmtext" stays as it is.
 */
const LANGS = {
  de: {
    files: { timeline: 'zeitleiste.md', people: 'personen.md', places: 'orte.md' },
    chapterLinks: /\s*(Kapitel-Links|Rückverweise auf Kapitel|Kapitel):[^\n]*$/gm,
    periods: /** @type {[number, string][]} */ ([[1980, 'Bis 1979'], [1990, '1980 bis 1989'], [2002, '1990 bis 2001'], [9999, 'Nach dem Ende']]),
    dateHead: 'Datum',
    date: (/** @type {string} */ d) => d.replace(/^(\d{4})-(\d\d)-(\d\d)/, '$3.$2.$1').replace(/^(\d{4})-(\d\d)/, '$2.$1'),
    placeHead: '| Ort ',
    placeTables: { places: '## Die Orte', roles: '| Ort | Bedeutung |', coords: '## Koordinaten', coordHead: '| Ort | Breite | Länge |' },
    degrees: { decimal: ',', south: 'S', west: 'W', north: 'N', east: 'O' },
    phases: ['Viewdata in England', 'Vorstellung (IFA 1977)', 'Feldversuche Berlin/Neuss', 'Btx in der Bundesrepublik', 'Datex-J', 'T-Online, Btx-Ende 2001'],
    chapters: 'Die Kapitel',
    chaptersSub: 'Die Geschichte in zehn Kapiteln',
    map: 'Landkarte der Orte',
    mapLabel: 'Orte der Geschichte',
    legend: 'Landkarte: Legende',
    legendSub: 'Taste = Kapitel dieses Ortes',
    legendNote: 'Ziffern wie auf der Karte.',
    timelineGraphic: 'Zeitleiste (Grafik)',
    timelineTable: 'Zeitleiste (Tabelle)',
    timelineTitle: 'Zeitleiste 1970-2001',
    timelineSub: 'Grafik',
    marks: ['Weiße Marken: 1977 IFA, 1983 Start,', '1984 Haspa-Hack, 2001 Ende'],
    people: 'Personen',
    places: 'Orte',
    pictures: 'Bilder',
    picturesSub: 'Fotos, als Btx-Grafik umgewandelt',
    credits: 'Bildnachweis',
    creditsSub: 'Fotos und Karte',
    picture: (/** @type {number} */ i, /** @type {number} */ n) => `Bild ${i} von ${n}`,
    photoBy: 'Foto:',
    converted: 'Umgewandelt, Nachweis:',
    license: 'Lizenz:',
    source: 'Quelle:',
    imageTitle: 'title',
    imageCaption: 'caption',
    creditsIntro: 'Die Bilder stehen unter Creative-Commons-Lizenzen. Sie wurden beschnitten und in Btx-Grafiken umgewandelt; diese Bearbeitung steht unter derselben Lizenz wie das Original.',
    mapData: 'Kartendaten: Natural Earth, gemeinfrei (naturalearthdata.com).',
    imageNo: (/** @type {number} */ i, /** @type {string} */ title) => `Bild ${i}: ${title}`,
    story: 'Die Geschichte von Bildschirmtext',
    hint: 'Weiter mit #  oder  *Seitennummer#',
    placeNames: /** @type {Record<string, string>} */ ({}),
    indexMenu: 'Die Kapitel (Menü)',
    indexMap: 'Landkarte der Orte',
    indexLegend: 'Karte: Legende',
    indexTimeline: 'Zeitleiste (Grafik)',
    chartTitle: 'Prognose und Wirklichkeit',
    chartSub: 'Btx-Teilnehmer in Tausend',
    chartForecast: 'Prognose',
    chartActual: 'Gezählt',
    chartNote: 'Prognose 1990: ab 1984 nur 3.000',
    chartSources: 'Quellen: Kapitel 5 und 9',
    chartMenu: 'Grafik: Prognose und Wirklichkeit',
    thousands: '.',
    indexChart: 'Prognose und Wirklichkeit (Grafik)',
  },
  en: {
    files: { timeline: 'timeline.md', people: 'people.md', places: 'places.md' },
    chapterLinks: /\s*(Chapter links|Back-references to chapters|Chapters):[^\n]*$/gm,
    periods: /** @type {[number, string][]} */ ([[1980, 'Until 1979'], [1990, '1980 to 1989'], [2002, '1990 to 2001'], [9999, 'After the end']]),
    dateHead: 'Date',
    date: (/** @type {string} */ d) => d,
    placeHead: '| Place ',
    placeTables: { places: '## The places', roles: '| Place | Significance |', coords: '## Coordinates', coordHead: '| Place | Latitude | Longitude |' },
    degrees: { decimal: '.', south: 'S', west: 'W', north: 'N', east: 'E' },
    phases: ['Viewdata in England', 'Presentation (IFA 1977)', 'Field trials Berlin/Neuss', 'Btx in West Germany', 'Datex-J', 'T-Online, Btx ends 2001'],
    chapters: 'The chapters',
    chaptersSub: 'The story in ten chapters',
    map: 'Map of places',
    mapLabel: 'Places of the story',
    legend: 'Map: legend',
    legendSub: 'Key = chapter of this place',
    legendNote: 'Digits as on the map.',
    timelineGraphic: 'Timeline (graphic)',
    timelineTable: 'Timeline (table)',
    timelineTitle: 'Timeline 1970-2001',
    timelineSub: 'Graphic',
    marks: ['White marks: 1977 IFA, 1983 launch,', '1984 Haspa hack, 2001 end'],
    people: 'People',
    places: 'Places',
    pictures: 'Pictures',
    picturesSub: 'Photos, converted to Btx graphics',
    credits: 'Picture credits',
    creditsSub: 'Photos and map',
    picture: (/** @type {number} */ i, /** @type {number} */ n) => `Picture ${i} of ${n}`,
    photoBy: 'Photo:',
    converted: 'Converted, credits:',
    license: 'License:',
    source: 'Source:',
    imageTitle: 'titleEn',
    imageCaption: 'captionEn',
    creditsIntro: 'The pictures are under Creative Commons licenses. They were cropped and converted to Btx graphics; this adaptation is under the same license as the original.',
    mapData: 'Map data: Natural Earth, public domain (naturalearthdata.com).',
    imageNo: (/** @type {number} */ i, /** @type {string} */ title) => `Picture ${i}: ${title}`,
    story: 'The story of Bildschirmtext',
    hint: 'Continue with #  or  *page number#',
    placeNames: /** @type {Record<string, string>} */ ({ Wien: 'Vienna' }),
    indexMenu: 'The chapters (menu)',
    indexMap: 'Map of places',
    indexLegend: 'Map: legend',
    indexTimeline: 'Timeline (graphic)',
    chartTitle: 'Forecast and Reality',
    chartSub: 'Btx users in thousands',
    chartForecast: 'Forecast',
    chartActual: 'Counted',
    chartNote: 'Forecast for 1990: 3,000 from 1984',
    chartSources: 'Sources: chapters 5 and 9',
    chartMenu: 'Graphic: Forecast and Reality',
    thousands: ',',
    indexChart: 'Forecast and Reality (graphic)',
  },
};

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
 * @param {keyof typeof LANGS} [lang]
 * @returns {string}
 */
export function transformHistory(file, markdown, lang = 'de') {
  const L = LANGS[lang];
  if (!Object.values(L.files).includes(file)) {
    return markdown;
  }
  // The introduction is one italic paragraph; the converter does not read links inside it.
  let text = markdown.replace(/^\*([^*\n]+)\*$/gm, '$1');
  // The back references to the chapters are in the chapter menu already.
  text = text.replace(L.chapterLinks, '');
  if (file === L.files.timeline) {
    // A table of five columns is hopeless on 40 characters; a list of dated lines reads well,
    // in sections by period so the menu can jump there.
    const periods = L.periods;
    const out = [];
    let period = -1;
    for (const line of text.split('\n')) {
      const cells = line.startsWith('|') ? line.split('|').slice(1, -1).map((c) => c.trim()) : [];
      if (cells.length !== 5) {
        out.push(line);
        continue;
      }
      if (cells[0] === L.dateHead || /^-+$/.test(cells[0])) {
        continue;
      }
      const at = periods.findIndex(([end]) => Number(cells[0].slice(0, 4)) < end);
      if (at !== period) {
        period = at;
        out.push(`## ${periods[at][1]}`, '');
      }
      const date = L.date(cells[0]);
      out.push(`- **${date}** ${cells[1]}${cells[4]}`);
    }
    text = out.join('\n');
  } else if (file === L.files.places) {
    // Seven columns become two small tables: what the place was, and where it is.
    const rows = text.split('\n').filter((l) => l.startsWith('|') && !l.startsWith(L.placeHead) && !l.startsWith('|---')).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
    const deg = (/** @type {string} */ v, /** @type {string} */ pos, /** @type {string} */ neg) => `${Math.abs(Number(v)).toFixed(2).replace('.', L.degrees.decimal)} ${Number(v) < 0 ? neg : pos}`;
    const roles = [L.placeTables.roles, '|---|---|', ...rows.map((r) => `| ${r[0]} | ${r[5]} |`)];
    const coords = [L.placeTables.coordHead, '|---|---|---|', ...rows.map((r) => `| ${r[0].replace(/ \(.*\)$/, '')} | ${deg(r[2], L.degrees.north, L.degrees.south)} | ${deg(r[3], L.degrees.east, L.degrees.west)} |`)];
    const out = [];
    let tableDone = false;
    for (const line of text.split('\n')) {
      if (line.startsWith('|')) {
        if (!tableDone) {
          out.push(L.placeTables.places, '', ...roles, '', L.placeTables.coords, '', ...coords);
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
 * @param {keyof typeof LANGS} [lang]
 * @returns {{appendix: string[], transform: (file: string, markdown: string) => string, extend: (api: SiteApi) => void, homePage: (api: SiteApi) => import('../../core/types').PageDocument}}
 */
export function historySite(root, lang = 'de') {
  const L = LANGS[lang];
  const hyphenate = lang === 'de';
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
    api.add(ids.chapters, L.chapters, api.menuPageOf(texts, L.chapters, L.chaptersSub,
      chapters.map((c, i) => ({ key: choiceKeys(chapters.length)[i], label: c.short, target: `${c.prefix}a` })),
      { '0': home, '#': `${chapters[0].prefix}a` }, texts.home));

    // Map: the converted picture, the numbers of the places as text over it.
    // The places are numbered on the map in their order; with more than nine they are
    // two-digit choices, as one page cannot have both kinds.
    const placeKeys = choiceKeys(places.length);
    const placeKey = (/** @type {{n: number}} */ p) => placeKeys[p.n - 1];
    const placeLinks = Object.fromEntries(places.map((p) => [placeKey(p), chapterId(p.chapter)]));
    const mapDoc = api.graphicPage(api.config, texts, root, L.map, '',
      { kind: 'graphic', alt: '', src: 'docs/images/history/map.png' }, links({ '#': ids.legend, ...placeLinks }), ids.map, api.report, {
        rows: MAP.rows, cols: MAP.cols, captionLines: 0, label: L.mapLabel, modes: ['mosaic', '12x10x1', '6x10x16'], dither: 'none',
        overlay: (doc, rect) => {
          /** @type {Set<string>} */
          const used = new Set();
          /** @type {Extract<import('../../core/types').EditOp, {type: 'cells'}>['changes']} */
          const changes = [];
          for (const p of places) {
            const at = cellOf(p.lat, p.lon);
            textToGlyphs(placeKey(p)).forEach((glyph, i) => {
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
    api.add(ids.map, L.map, mapDoc);

    // Legend: number, place, the chapter and its page number.
    const legend = api.frame(texts, L.legend, L.legendSub, '', api.navHints(texts, false));
    places.forEach((p, i) => {
      const row = BODY_FIRST + i;
      const page = textToGlyphs(`*${toc[p.chapter - 1].prefix}#`);
      legend.put(row, LEFT, textToGlyphs(placeKey(p).padStart(2)), { fg: COLORS.heading });
      legend.put(row, LEFT + 3, textToGlyphs(L.placeNames[p.name] ?? p.name), { fg: COLORS.text });
      legend.put(row, RIGHT - page.length + 1, page, { fg: COLORS.code });
    });
    legend.line(BODY_FIRST + places.length + 1, LEFT, L.legendNote, { fg: COLORS.code }, WIDTH);
    api.add(ids.legend, L.legend, legend.finish(links({ ...placeLinks })));

    // Timeline.
    const tl = api.frame(texts, L.timelineTitle, L.timelineSub, '', api.navHints(texts, false));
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
      tl.line(row, LEFT + 11, L.phases[i], { fg: COLORS.text }, WIDTH - 11);
    });
    tl.line(BODY_FIRST + 13, LEFT, L.marks[0], { fg: COLORS.code }, WIDTH);
    tl.line(BODY_FIRST + 14, LEFT, L.marks[1], { fg: COLORS.code }, WIDTH);
    api.add(ids.timeline, L.timelineTitle, tl.finish(links({})));

    // Photos.
    const photoKeys = choiceKeys(config.images.length + 1);
    const photoItems = config.images.map((/** @type {any} */ img, /** @type {number} */ i) => ({ key: photoKeys[i], label: img[L.imageTitle] ?? img.title, target: photoIds[i] }));
    api.add(ids.photos, L.pictures, api.menuPageOf(texts, L.pictures, L.picturesSub,
      [...photoItems, { key: photoKeys[photoItems.length], label: L.credits, target: creditIds[0] }],
      { '0': home, '#': photoIds[0] }, texts.home));
    config.images.forEach((/** @type {any} */ img, /** @type {number} */ i) => {
      const next = i < photoIds.length - 1 ? photoIds[i + 1] : creditIds[0];
      const credit = `${L.photoBy} ${img.author}, ${img.license}`;
      const title = img[L.imageTitle] ?? img.title;
      const doc = api.graphicPage(api.config, texts, root, shorten(title, TITLE_MAX), '',
        { kind: 'graphic', alt: img[L.imageCaption] ?? img.caption, src: `docs/images/history/photo-${img.id}.png` }, links({ '#': next, [photoKeys[i]]: photoIds[i] }), photoIds[i], api.report, {
          first: 7, rows: 11, cols: 22, captionLines: 2, label: L.picture(i + 1, config.images.length),
          lines: [
            { row: 21, col: LEFT, text: credit, fg: COLORS.text },
            { row: 22, col: LEFT, text: `${L.converted} *${numberOf(creditIds[0])}#`, fg: COLORS.hint },
          ],
        });
      api.add(photoIds[i], title, doc);
    });

    // Credits: author, license with its address, source, and the note on the conversion.
    /** @type {import('./wrap.mjs').Cell[][][]} */
    const blocks = [];
    blocks.push([
      ...wrapped(L.creditsIntro, COLORS.text, hyphenate),
    ]);
    blocks.push(wrapped(L.mapData, COLORS.text, hyphenate));
    config.images.forEach((/** @type {any} */ img, /** @type {number} */ i) => {
      blocks.push([
        ...wrapped(L.imageNo(i + 1, img[L.imageTitle] ?? img.title), COLORS.heading, false),
        ...wrapped(`${L.photoBy} ${img.author}`, COLORS.text, false),
        ...wrapped(`${L.license} ${img.license}`, COLORS.text, false),
        ...wrapped(img.licenseUrl.replace(/^https?:\/\//, ''), COLORS.code, false),
        ...wrapped(`${L.source} ${img.source}`, COLORS.text, false),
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
      const sheet = api.frame(texts, L.credits, L.creditsSub, pages.length > 1 ? `${i + 1}/${pages.length}` : '', api.navHints(texts, i < pages.length - 1));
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
      api.add(creditIds[i], `${L.credits} ${i + 1}/${pages.length}`, sheet.finish(links(i < pages.length - 1 ? { '#': creditIds[i + 1] } : {})));
    });

    // Chart: forecast against count, two bars per year, drawn in mosaic cells.
    ids.chart = api.nextExtraId();
    const chart = api.frame(texts, L.chartTitle, L.chartSub, '', api.navHints(texts, false));
    const bars = new MosaicCanvas(CHART.groupCols * CHART.years.length - (CHART.groupCols - 2 * CHART.barCols), CHART.rows);
    const top = Math.max(...CHART.forecast.filter((v) => v !== null), ...CHART.actual.filter((v) => v !== null));
    const pixels = CHART.rows * 3;
    const number = (/** @type {number | null} */ v) => (v === null ? '-' : String(v).replace(/\B(?=(\d{3})+$)/g, L.thousands));
    const swatch = (/** @type {number} */ col, /** @type {number} */ color, /** @type {string} */ label) => {
      chart.put(BODY_FIRST, col, [{ set: 'mosaic2', code: 0x5f }, { set: 'mosaic2', code: 0x5f }], { fg: color });
      chart.line(BODY_FIRST, col + 3, label, { fg: COLORS.text }, label.length);
    };
    swatch(LEFT, RED, L.chartForecast);
    swatch(LEFT + 3 + L.chartForecast.length + 2, GREEN, L.chartActual);
    CHART.years.forEach((year, g) => {
      const col = LEFT + g * CHART.groupCols;
      /** @type {[(number | null)[], number, number][]} */
      const series = [[CHART.forecast, RED, 0], [CHART.actual, GREEN, 1]];
      for (const [values, color, k] of series) {
        const v = values[g];
        if (v !== null) {
          const h = barHeight(v, top, pixels);
          bars.rect((g * CHART.groupCols + k * CHART.barCols) * 2, pixels - h, CHART.barCols * 2, h, color);
        }
      }
      chart.line(BODY_FIRST + CHART.rows + 1, col, String(year), { fg: COLORS.heading }, 4);
      chart.line(BODY_FIRST + CHART.rows + 2, col, number(CHART.forecast[g]), { fg: RED }, CHART.groupCols);
      chart.line(BODY_FIRST + CHART.rows + 3, col, number(CHART.actual[g]), { fg: GREEN }, CHART.groupCols);
    });
    chart.changes.push(...bars.cells(BODY_FIRST, LEFT - 1));
    chart.line(BODY_FIRST + CHART.rows + 4, LEFT, L.chartNote, { fg: COLORS.code }, WIDTH);
    chart.line(BODY_FIRST + CHART.rows + 5, LEFT, L.chartSources, { fg: COLORS.code }, WIDTH);
    api.add(ids.chart, L.chartTitle, chart.finish(links({})));
    // The chart hangs off the menus of the chapters that give its numbers.
    for (const n of [5, 9]) {
      const c = toc[n - 1];
      const keys = choiceKeys(c.sections.length + 1);
      const items = [...c.sections.map((sec, i) => ({ key: keys[i], label: sec.title, target: sec.first })), { key: keys[c.sections.length], label: L.chartMenu, target: ids.chart }];
      api.add(`${c.prefix}a`, c.short, api.menuPageOf(texts, c.short, `${texts.chapter} ${c.number}`, items, { '0': home, '#': items[0].target }, texts.home));
    }

    // The Inhaltsverzeichnis lists the extras behind the chapters.
    for (const [key, label] of /** @type {[string, string][]} */ ([['chapters', L.indexMenu], ['map', L.indexMap], ['legend', L.indexLegend], ['timeline', L.indexTimeline], ['photos', L.pictures]])) {
      api.indexEntries.push({ label, number: numberOf(ids[key]), head: true });
    }
    api.indexEntries.push({ label: L.credits, number: numberOf(creditIds[0]), head: true });
    api.indexEntries.push({ label: L.indexChart, number: numberOf(ids.chart), head: true });
  }

  /** @param {SiteApi} api */
  function homePage(api) {
    const { toc, texts } = api;
    // Title bar, the Btx logo and the menu.
    const doc = createDocument();
    /** @type {import('../../core/types').EditOp[]} */
    const ops = [];
    for (let r = 2; r <= 23; r++) {
      ops.push({ type: 'rowBg', row: r - 1, color: 12 });
    }
    // Title bar as on page *1909# of the RetroText offering: icon, blank, title in double height.
    for (const r of [2, 3, HINT_ROW]) {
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
    placeBtxIcon(doc, { row: 2, col: 2 });
    put(2, 6, 'Bildschirmtext', { fg: WHITE, size: 'dh' });
    placeBtxLogo(doc, { row: 5, col: 14 });
    put(13, LEFT, L.story, { fg: CYAN });
    put(HINT_ROW, LEFT, L.hint, { fg: YELLOW });
    const byFile = (/** @type {string} */ f) => toc.find((c) => c.file === f);
    const items = [
      ['1', L.chapters, ids.chapters],
      ['2', L.map, ids.map],
      ['3', L.timelineGraphic, ids.timeline],
      ['4', L.timelineTable, `${byFile(L.files.timeline)?.prefix}a`],
      ['5', L.people, `${byFile(L.files.people)?.prefix}a`],
      ['6', L.places, `${byFile(L.files.places)?.prefix}a`],
      ['7', L.pictures, ids.photos],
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

  return { appendix: [L.files.people, L.files.places, L.files.timeline], transform: (/** @type {string} */ file, /** @type {string} */ markdown) => transformHistory(file, markdown, lang), extend, homePage };
}
