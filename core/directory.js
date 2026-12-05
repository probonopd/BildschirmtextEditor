/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The three directories behind the keys of the Gesamtuebersicht (*0#): providers (1),
 * keywords (2) and subjects (3), generated as pages from data/corpus-index.json and
 * data/corpus-topics.json. The corpus has the keys on its page but no pages behind them.
 *
 * Page ids (no corpus folder starts this way, tests/unit/directory.test.js checks it):
 *   01a-01g   providers, nine per page     *01#
 *   02a       letter menu                  *02#
 *   02LLa..   keywords of letter LL (01-26), several pages with '#'
 *   03a       subject menu                 *03#
 *   03Na..    providers of subject N
 *   04a       menu of the archive of reconstructed pages (recovered from tapes)   *04#
 *   041a..    providers of the archive, 041Na the pages of provider N
 *   042a..    keywords (tags) of the archive, 042Na the pages with tag N
 *   043Na     all pages of the archive by file name, screen N
 *
 * Our own offerings come first on every top page, in a highlighted block ("Neu im Btx"), and
 * keep their own color wherever they appear. Pure: index and topics in, pages out.
 */

import { Sheet, LAYOUT } from './templates.js';
import { textToGlyphs } from './text.js';

/** @typedef {import('./types').PageDocument} PageDocument */
/** @typedef {import('./types').Glyph} Glyph */

/** @typedef {{id: string, label: string}} Entry */
/**
 * @typedef {object} CorpusIndex
 * @property {{repository: string, commit: string}} [corpus] which corpus commit the pages come from
 * @property {{folder: string, start: string, name: string, pages: number}[]} providers
 * @property {{id: string, folder: string, path: string, title: string | null}[]} pages
 * @property {{id: string, page: string, title: Record<string, string>, entries: Record<string, Entry[]>}[]} offerings
 * @property {{repository: string, commit: string, pages: TapePage[]}} [tapes] the pages recovered from tapes
 */
/**
 * @typedef {object} TapePage
 * @property {string} id file name without ".cept", e.g. "01a-0004"
 * @property {string} [title]
 * @property {string} [org]
 * @property {string} [pageno] the page number the page had in the system
 * @property {string} [desc]
 * @property {string[]} [tags]
 */
/**
 * @typedef {object} Topics
 * @property {{id: string, de: string, en: string}[]} topics
 * @property {{id: string, de: string, en: string}} fallback
 * @property {Record<string, string>} offerings offering id -> topic id
 * @property {Record<string, string>} folders provider folder -> topic id
 */
/**
 * @typedef {object} DirectoryPage
 * @property {PageDocument} doc
 * @property {string[]} targets page ids the page shows as *number#, for tests and link checks
 */

/** Ids of the three directory start pages and the keys that lead there on *0#. */
export const DIRECTORY_START = { providers: '01a', keywords: '02a', topics: '03a' };
/** The archive menu; *0# leads there with key 4, which the corpus page does not draw. */
export const ARCHIVE_START = '04a';
export const OVERVIEW_LINKS = { 1: DIRECTORY_START.providers, 2: DIRECTORY_START.keywords, 3: DIRECTORY_START.topics, 4: ARCHIVE_START };

/** Entries per page: single digits only, so that a click on a key needs no "#" (ui/page-links.js). */
const PER_PAGE = 9;
const BODY_ROWS = LAYOUT.lastBodyRow - LAYOUT.firstBodyRow + 1;
/** Order of our own offerings in the highlighted block. */
const OWN_ORDER = ['btx-docs', 'btx-history', 'btx-quiz'];
/** Yellow, the color of keys; the banner of our block is black on it. */
const YELLOW = 3;
const CYAN = 6;
const WHITE = 7;

/** @type {Record<'de' | 'en', Record<string, string>>} */
const TEXT = {
  de: {
    news: 'Neu im Btx',
    providers: 'Anbieter',
    providersSub: 'Ziffer oder *Nummer#',
    keywords: 'Schlagwörter',
    keywordsSub: 'Buchstabe: *Nummer#',
    topics: 'Sachgebiete',
    topicsSub: 'Ziffer wählen',
    archive: 'Archiv: rekonstruierte Seiten',
    archiveSub: 'Von Bändern gerettet',
    archiveOrgs: 'nach Anbieter',
    archiveTags: 'nach Schlagwort',
    archiveAll: 'alle Seiten',
    home: '*0# Übersicht',
    homeBack: '*# Zurück  *0# Übersicht',
    next: 'weiter mit #',
  },
  en: {
    news: 'New on Btx',
    providers: 'Providers',
    providersSub: 'Digit or *number#',
    keywords: 'Keywords',
    keywordsSub: 'Letter: *number#',
    topics: 'Subjects',
    topicsSub: 'Choose a digit',
    archive: 'Archive: reconstructed pages',
    archiveSub: 'Recovered from tapes',
    archiveOrgs: 'by provider',
    archiveTags: 'by keyword',
    archiveAll: 'all pages',
    home: '*0# Overview',
    homeBack: '*# Back  *0# Overview',
    next: 'Continue with #',
  },
};

/**
 * @param {string} s
 * @returns {string} lower case without accents, "ss" for the sharp s: what sorting and the letter index go by
 */
export function sortKey(s) {
  return s.normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss').toLowerCase();
}

/**
 * @param {string} a
 * @param {string} b
 * @returns {number}
 */
function byName(a, b) {
  const x = sortKey(a);
  const y = sortKey(b);
  return x < y ? -1 : x > y ? 1 : a < b ? -1 : a > b ? 1 : 0;
}

/**
 * @param {string} id page id
 * @returns {string} what the user types between * and #: the id without the sub-page letter "a"
 */
export function numberOf(id) {
  return id.endsWith('a') ? id.slice(0, -1) : id;
}

/**
 * Cut a label to a width in cells, with a trailing dot to show that it was cut.
 *
 * @param {string} label
 * @param {number} width
 * @returns {string}
 */
function fit(label, width) {
  let out = label;
  while (textToGlyphs(out).length > width && out.length > 1) {
    out = `${out.slice(0, -2).trimEnd()}.`;
  }
  return out;
}

/** @param {number} n */
const letterOf = (n) => String.fromCharCode(0x61 + n);

/**
 * One row of a list: an optional key, the label, dots, and the page number.
 *
 * @typedef {object} Row
 * @property {string} label
 * @property {string} id page the row leads to
 * @property {string} [key] menu key
 * @property {boolean} [own] one of our own offerings (highlighted)
 */

/**
 * @typedef {object} Context
 * @property {Sheet} sheet
 * @property {Record<string, string>} links
 * @property {string[]} targets
 */

/** @param {number} n @param {number} fg */
const dots = (n, fg) => ({ glyphs: Array.from({ length: n }, () => /** @type {Glyph} */ ({ set: 'primary', code: 0x2e })), fg });

/**
 * Draw rows (key, label, dots, *number#) from `first` on.
 *
 * @param {Context} ctx
 * @param {Row[]} rows
 * @param {number} first
 * @param {number} [spacing] 2 sets the rows double spaced, as short menus were
 * @returns {number} the row after the last
 */
function drawRows(ctx, rows, first, spacing = 1) {
  const { sheet } = ctx;
  let row = first;
  for (const r of rows) {
    const number = textToGlyphs(`*${numberOf(r.id)}#`);
    const keyWidth = r.key ? 2 : 0;
    // Cut labels instead of failing: a few provider names are longer than a row with a long page number allows.
    const label = textToGlyphs(fit(r.label, LAYOUT.right - LAYOUT.left + 1 - keyWidth - number.length - 2));
    if (r.key) {
      sheet.put(row, LAYOUT.left, textToGlyphs(r.key), r.own ? { fg: 0, bg: YELLOW } : { fg: sheet.theme.key });
      ctx.links[r.key] = r.id;
    }
    const col = LAYOUT.left + keyWidth;
    const leader = dots(LAYOUT.right - number.length + 1 - (col + label.length), sheet.theme.text);
    sheet.put(row, col, label, { fg: r.own ? CYAN : sheet.theme.text });
    sheet.put(row, col + label.length, leader.glyphs, { fg: leader.fg });
    sheet.put(row, LAYOUT.right - number.length + 1, number, { fg: r.own ? WHITE : sheet.theme.key });
    ctx.targets.push(r.id);
    row += spacing;
  }
  return row;
}

/**
 * The banner "Neu im Btx" with our offerings below it, keys 1 to n.
 *
 * @param {Context} ctx
 * @param {'de' | 'en'} lang
 * @param {Row[]} own
 * @param {number} first
 * @param {boolean} keys whether the rows have keys; a page that needs all nine digits for its own menu has none
 * @returns {number} the row after the block
 */
function drawBlock(ctx, lang, own, first, keys) {
  const blank = textToGlyphs(' ')[0];
  ctx.sheet.put(first, 2, Array.from({ length: LAYOUT.cols - 2 }, () => blank), { fg: 0, bg: YELLOW });
  ctx.sheet.put(first, LAYOUT.left, textToGlyphs(TEXT[lang].news), { fg: 0, bg: YELLOW });
  return drawRows(ctx, own.map((r, i) => ({ ...r, key: keys ? String(i + 1) : undefined })), first + 1);
}

/**
 * @typedef {object} Spec
 * @property {'de' | 'en'} lang
 * @property {string} title
 * @property {string} subtitle
 * @property {string} [counter]
 * @property {string} [next] page the '#' key leads to
 * @property {Row[]} [own] the block of our offerings above the body
 * @property {boolean} [ownKeys] the block's rows have the keys 1 to n
 * @property {boolean} [archive] the last body row names the archive (*04#)
 * @property {(ctx: Context, row: number) => void} body draws the page below the block
 */

/**
 * @param {Spec} spec
 * @returns {DirectoryPage}
 */
function page(spec) {
  const text = TEXT[spec.lang];
  const sheet = new Sheet({ subtitle: spec.subtitle }, spec.title);
  if (spec.counter) {
    const counter = textToGlyphs(spec.counter);
    sheet.put(LAYOUT.subtitleRow, LAYOUT.right - counter.length + 1, counter, { fg: sheet.theme.subtitle });
  }
  /** @type {Context} */
  const ctx = { sheet, links: {}, targets: [] };
  let row = LAYOUT.firstBodyRow;
  if (spec.own?.length) {
    row = drawBlock(ctx, spec.lang, spec.own, row, spec.ownKeys === true) + 1;
  }
  spec.body(ctx, row);
  if (spec.archive) {
    // The row under the lists: the corpus page *0# has no entry for the archive, so the directories lead there.
    drawRows(ctx, [{ label: text.archive, id: ARCHIVE_START }], LAYOUT.lastBodyRow);
  }
  if (spec.next) {
    ctx.links['#'] = spec.next;
    sheet.hints(text.home, text.next);
  } else {
    sheet.hints(text.homeBack);
  }
  return { doc: sheet.finish(ctx.links), targets: ctx.targets };
}

/**
 * Split rows over pages, the first one with room for `reserved` fewer rows.
 *
 * @template T
 * @param {T[]} items
 * @param {number} per
 * @param {number} [reserved]
 * @returns {T[][]}
 */
function paginate(items, per, reserved = 0) {
  const first = Math.max(1, per - reserved);
  /** @type {T[][]} */
  const chunks = [items.slice(0, first)];
  for (let i = first; i < items.length; i += per) {
    chunks.push(items.slice(i, i + per));
  }
  return chunks;
}

/**
 * @param {CorpusIndex} index
 * @param {'de' | 'en'} lang
 * @returns {(Row & {offering: string})[]} our offerings in the order of the highlighted block
 */
function ownRows(index, lang) {
  return [...index.offerings]
    .sort((a, b) => OWN_ORDER.indexOf(a.id) - OWN_ORDER.indexOf(b.id))
    .map((o) => ({ offering: o.id, id: `${o.page}a`, label: o.title[lang] ?? o.title.de, own: true }));
}

/**
 * @param {string} prefix id prefix, e.g. "01" or "0305"
 * @param {number} count
 * @returns {string[]} prefix + a, b, c ...
 */
const idsOf = (prefix, count) => Array.from({ length: count }, (_, i) => `${prefix}${letterOf(i)}`);

/**
 * Providers, alphabetical, our offerings first (key 1).
 *
 * @param {CorpusIndex} index
 * @param {'de' | 'en'} lang
 * @param {Map<string, DirectoryPage>} out
 * @param {boolean} archive whether the archive is offered
 */
function providerPages(index, lang, out, archive) {
  const text = TEXT[lang];
  const own = ownRows(index, lang);
  const corpus = index.providers
    .map((p) => ({ id: p.start, label: p.name }))
    .sort((a, b) => byName(a.label, b.label));
  const chunks = paginate(corpus, PER_PAGE, own.length);
  const ids = idsOf('01', chunks.length);
  chunks.forEach((chunk, i) => {
    out.set(ids[i], page({
      lang,
      title: text.providers,
      subtitle: text.providersSub,
      counter: chunks.length > 1 ? `${i + 1}/${chunks.length}` : undefined,
      next: ids[i + 1],
      own: i === 0 ? own : undefined,
      ownKeys: true,
      archive: i === 0 && archive,
      body: (ctx, row) => {
        const offset = i === 0 ? own.length : 0;
        drawRows(ctx, chunk.map((r, k) => ({ ...r, key: String(k + 1 + offset) })), row, i > 0 && chunk.length <= 7 ? 2 : 1);
      },
    }));
  });
}

/**
 * Keywords: a letter menu and the page titles and chapter titles behind each letter.
 *
 * @param {CorpusIndex} index
 * @param {'de' | 'en'} lang
 * @param {Map<string, DirectoryPage>} out
 * @param {boolean} archive whether the archive is offered
 */
function keywordPages(index, lang, out, archive) {
  const text = TEXT[lang];
  /** @type {Map<string, Row>} one row per label and provider folder */
  const seen = new Map();
  for (const p of index.pages) {
    // Follow-up sub-pages repeat the title of their first page.
    if (!p.id.endsWith('a') || !p.title || p.title.startsWith('*')) {
      continue;
    }
    seen.set(`${p.folder}\u0000${sortKey(p.title)}`, { label: p.title, id: p.id });
  }
  for (const o of index.offerings) {
    for (const e of o.entries[lang] ?? o.entries.de ?? []) {
      // Not deduplicated by label: "Einf\u00fchrung" is a section of several chapters, each with its own number.
      seen.set(`${o.id}\u0000${e.id}`, { label: e.label, id: e.id, own: true });
    }
  }
  /** @type {Row[][]} */
  const byLetter = Array.from({ length: 26 }, () => []);
  for (const row of seen.values()) {
    const first = sortKey(row.label)[0];
    if (first >= 'a' && first <= 'z') {
      byLetter[first.charCodeAt(0) - 97].push(row);
    }
  }
  // An entry needs room for its label next to a long page number; leave out those that would shrink to nothing.
  const room = (/** @type {Row} */ r) => LAYOUT.right - LAYOUT.left + 1 - numberOf(r.id).length - 4 >= 10;
  /** @type {string[]} the first page of every letter that has entries, in order */
  const starts = [];
  byLetter.forEach((rows, n) => {
    const kept = rows.filter(room).sort((a, b) => byName(a.label, b.label) || (a.id < b.id ? -1 : 1));
    byLetter[n] = kept;
    if (kept.length > 0) {
      starts.push(`02${String(n + 1).padStart(2, '0')}a`);
    }
  });
  byLetter.forEach((rows, n) => {
    if (rows.length === 0) {
      return;
    }
    const prefix = `02${String(n + 1).padStart(2, '0')}`;
    const chunks = paginate(rows, BODY_ROWS);
    const ids = idsOf(prefix, chunks.length);
    const after = starts[starts.indexOf(`${prefix}a`) + 1];
    chunks.forEach((chunk, i) => {
      out.set(ids[i], page({
        lang,
        title: `${text.keywords} ${letterOf(n).toUpperCase()}`,
        subtitle: text.keywordsSub,
        counter: chunks.length > 1 ? `${i + 1}/${chunks.length}` : undefined,
        // '#' walks on to the next letter after the last page of a letter.
        next: ids[i + 1] ?? after,
        body: (ctx, row) => {
          drawRows(ctx, chunk, row);
        },
      }));
    });
  });
  const own = ownRows(index, lang);
  out.set(DIRECTORY_START.keywords, page({
    lang,
    title: text.keywords,
    subtitle: text.keywordsSub,
    own,
    archive,
    body: (ctx, first) => {
      // Three columns of nine, "A ..*0201#" wide enough for a number of six digits.
      const perColumn = Math.ceil(26 / 3);
      for (let n = 0; n < 26; n++) {
        const col = LAYOUT.left + Math.floor(n / perColumn) * 12;
        const row = first + (n % perColumn);
        const letter = textToGlyphs(letterOf(n).toUpperCase());
        const id = `02${String(n + 1).padStart(2, '0')}a`;
        if (byLetter[n].length === 0) {
          ctx.sheet.put(row, col, letter, { fg: sheetDim(ctx.sheet) });
          continue;
        }
        const number = textToGlyphs(`*${numberOf(id)}#`);
        ctx.sheet.put(row, col, letter, { fg: WHITE });
        ctx.sheet.put(row, col + 2, number, { fg: ctx.sheet.theme.key });
        ctx.targets.push(id);
      }
    },
  }));
}

/** @param {Sheet} sheet */
const sheetDim = (sheet) => sheet.theme.bar;

/**
 * Subjects: a menu of topics and the providers of each, our offerings highlighted.
 *
 * @param {CorpusIndex} index
 * @param {Topics} topics
 * @param {'de' | 'en'} lang
 * @param {Map<string, DirectoryPage>} out
 * @param {boolean} archive whether the archive is offered
 */
function topicPages(index, topics, lang, out, archive) {
  const text = TEXT[lang];
  const all = [...topics.topics, topics.fallback];
  /** @type {Map<string, Row[]>} */
  const rows = new Map(all.map((t) => [t.id, []]));
  for (const o of ownRows(index, lang)) {
    rows.get(topics.offerings[o.offering] ?? topics.fallback.id)?.push(o);
  }
  const providers = index.providers.map((p) => ({ id: p.start, label: p.name, topic: topics.folders[p.folder] ?? topics.fallback.id }));
  for (const p of providers.sort((a, b) => byName(a.label, b.label))) {
    rows.get(p.topic)?.push({ id: p.id, label: p.label });
  }
  const used = all.filter((t) => (rows.get(t.id) ?? []).length > 0);
  if (used.length > PER_PAGE) {
    throw new RangeError(`The subject menu holds ${PER_PAGE} subjects, got ${used.length}.`); // i18n-ok
  }
  used.forEach((t, n) => {
    const chunks = paginate(rows.get(t.id) ?? [], PER_PAGE);
    const ids = idsOf(`03${n + 1}`, chunks.length);
    chunks.forEach((chunk, i) => {
      out.set(ids[i], page({
        lang,
        title: t[lang],
        subtitle: text.providersSub,
        counter: chunks.length > 1 ? `${i + 1}/${chunks.length}` : undefined,
        next: ids[i + 1],
        body: (ctx, row) => {
          drawRows(ctx, chunk.map((r, k) => ({ ...r, key: String(k + 1) })), row, chunk.length <= 7 ? 2 : 1);
        },
      }));
    });
  });
  out.set(DIRECTORY_START.topics, page({
    lang,
    title: text.topics,
    subtitle: text.topicsSub,
    own: ownRows(index, lang),
    archive,
    body: (ctx, row) => {
      drawRows(ctx, used.map((t, i) => ({ id: `03${i + 1}a`, label: t[lang], key: String(i + 1) })), row);
    },
  }));
}


/**
 * @param {TapePage} p
 * @returns {string} what the page is called in a list: its title, else its description, tags or provider
 */
function tapeLabel(p) {
  const what = p.title ?? p.desc ?? (p.tags?.length ? p.tags.join(', ') : (p.org ?? ''));
  return `${p.pageno ? `${p.pageno} ` : ''}${what}`.trim();
}

/**
 * Rows with keys 1 to 9 for archived pages: file name, then what the page is. The file name
 * cannot be typed after "*" (it has a hyphen), so the keys are the way in.
 *
 * @param {Context} ctx
 * @param {TapePage[]} pages
 * @param {number} first
 */
function drawTapeRows(ctx, pages, first) {
  const { sheet } = ctx;
  const nameWidth = Math.max(...pages.map((p) => p.id.length));
  pages.forEach((p, i) => {
    const key = String(i + 1);
    const row = first + i;
    sheet.put(row, LAYOUT.left, textToGlyphs(key), { fg: sheet.theme.key });
    sheet.put(row, LAYOUT.left + 2, textToGlyphs(p.id), { fg: WHITE });
    const col = LAYOUT.left + 3 + nameWidth;
    sheet.put(row, col, textToGlyphs(fit(tapeLabel(p), LAYOUT.right - col + 1)), { fg: sheet.theme.text });
    ctx.links[key] = p.id;
    ctx.targets.push(p.id);
  });
}

/**
 * The archive of pages recovered from tapes: a menu with providers, keywords and all pages.
 * Keywords here are the tags of the reconstruction project, not merged into *02#: they are
 * mostly English and describe pictures ("dog", "template"), which would clutter the letters.
 *
 * @param {TapePage[]} tapes
 * @param {'de' | 'en'} lang
 * @param {Map<string, DirectoryPage>} out
 */
function archivePages(tapes, lang, out) {
  const text = TEXT[lang];
  const byId = (/** @type {TapePage} */ a, /** @type {TapePage} */ b) => (a.id < b.id ? -1 : 1);

  /**
   * A list of groups (providers or keywords) and a page list behind each.
   *
   * @param {string} prefix "041" or "042"
   * @param {string} title
   * @param {Map<string, TapePage[]>} groups
   */
  const grouped = (prefix, title, groups) => {
    const names = [...groups.keys()].sort(byName);
    const rows = names.map((name, k) => ({ id: `${prefix}${k + 1}a`, label: `${name} (${groups.get(name)?.length})` }));
    const chunks = paginate(rows, PER_PAGE);
    const ids = idsOf(prefix, chunks.length);
    chunks.forEach((chunk, i) => {
      out.set(ids[i], page({
        lang,
        title,
        subtitle: text.archive,
        counter: chunks.length > 1 ? `${i + 1}/${chunks.length}` : undefined,
        next: ids[i + 1],
        body: (ctx, row) => {
          drawRows(ctx, chunk.map((r, k) => ({ ...r, key: String(k + 1) })), row);
        },
      }));
    });
    // The provider's name can be longer than a title line; the subtitle has room for it. In quotes, because a keyword like "1982" alone on a line would read as a page number.
    names.forEach((name, k) => listPages(`${prefix}${k + 1}`, title, fit(`"${name}"`, LAYOUT.right - LAYOUT.left + 1), [...(groups.get(name) ?? [])].sort(byId)));
  };

  /**
   * @param {string} prefix id of the first screen without its "a"
   * @param {string} title
   * @param {string} subtitle
   * @param {TapePage[]} pages
   */
  const listPages = (prefix, title, subtitle, pages) => {
    const chunks = paginate(pages, PER_PAGE);
    const ids = idsOf(prefix, chunks.length);
    chunks.forEach((chunk, i) => {
      out.set(ids[i], page({
        lang,
        title,
        subtitle,
        counter: chunks.length > 1 ? `${i + 1}/${chunks.length}` : undefined,
        next: ids[i + 1],
        body: (ctx, row) => {
          drawTapeRows(ctx, chunk, row);
        },
      }));
    });
  };

  /** @type {Map<string, TapePage[]>} */
  const orgs = new Map();
  /** @type {Map<string, TapePage[]>} */
  const tags = new Map();
  for (const p of tapes) {
    if (p.org) {
      orgs.set(p.org, [...(orgs.get(p.org) ?? []), p]);
    }
    for (const tag of p.tags ?? []) {
      tags.set(tag, [...(tags.get(tag) ?? []), p]);
    }
  }
  grouped('041', text.archiveOrgs, orgs);
  grouped('042', text.archiveTags, tags);

  // Every screen has its own number, so that '#' walks on and *043N# jumps to a screen.
  const all = [...tapes].sort(byId);
  const screens = paginate(all, PER_PAGE);
  screens.forEach((chunk, i) => {
    out.set(`043${i + 1}a`, page({
      lang,
      title: text.archiveAll,
      subtitle: text.archive,
      counter: `${i + 1}/${screens.length}`,
      next: i + 1 < screens.length ? `043${i + 2}a` : undefined,
      body: (ctx, row) => {
        drawTapeRows(ctx, chunk, row);
      },
    }));
  });

  out.set(ARCHIVE_START, page({
    lang,
    title: text.archive,
    subtitle: text.archiveSub,
    body: (ctx, row) => {
      drawRows(ctx, [
        { id: '041a', label: text.archiveOrgs, key: '1' },
        { id: '042a', label: text.archiveTags, key: '2' },
        { id: '0431a', label: text.archiveAll, key: '3' },
      ], row, 2);
    },
  }));
}

/**
 * @param {CorpusIndex} fullIndex data/corpus-index.json
 * @param {Topics} topics data/corpus-topics.json
 * @param {'de' | 'en'} lang
 * @param {{corpus?: boolean}} [options] corpus false leaves out everything that points into the
 *   external corpus (it cannot be reached); our own offerings are always listed
 * @returns {Map<string, DirectoryPage>} page id -> page
 */
export function buildDirectory(fullIndex, topics, lang, { corpus = true } = {}) {
  const index = corpus ? fullIndex : { ...fullIndex, providers: [], pages: [], tapes: undefined };
  // The archive is external as well (another repository on the same host).
  const archive = index.tapes !== undefined;
  /** @type {Map<string, DirectoryPage>} */
  const out = new Map();
  providerPages(index, lang, out, archive);
  keywordPages(index, lang, out, archive);
  topicPages(index, topics, lang, out, archive);
  if (index.tapes) {
    archivePages(index.tapes.pages, lang, out);
  }
  return out;
}
