/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file A small Markdown reader for the documentation chapters.
 *
 * It understands exactly what the chapters use: headings, paragraphs, bullet and numbered
 * lists (nested by indentation), pipe tables, fenced code, images, block quotes, rules and
 * footnotes. Anything else is kept as paragraph text, so unknown syntax shows up on the
 * page instead of vanishing.
 */

/**
 * @typedef {'plain' | 'bold' | 'code' | 'em' | 'ref' | 'link'} Style
 * @typedef {{text: string, style: Style}} Run
 *
 * @typedef {{type: 'heading', level: number, runs: Run[]}
 *   | {type: 'paragraph', runs: Run[]}
 *   | {type: 'list', items: {level: number, marker: string, runs: Run[]}[]}
 *   | {type: 'table', header: Run[][], rows: Run[][][]}
 *   | {type: 'code', lines: string[]}
 *   | {type: 'image', alt: string, src: string}
 *   | {type: 'quote', runs: Run[]}
 *   | {type: 'rule'}} Block
 *
 * @typedef {object} Chapter
 * @property {string} file file name without directory
 * @property {string} title text of the first level-1 heading
 * @property {Block[]} blocks everything after it
 * @property {Map<string, Run[]>} footnotes definitions by label
 * @property {string[]} footnoteOrder labels in order of first reference
 */

/** The "Previous | Next" line at the top of a chapter; the Btx site has its own navigation. */
const NAV_LINE = /^\[(Previous|Next|Zurück|Weiter|Vorherige|Nächste)[^\]]*\]\([^)]*\)/i;

/**
 * @param {string} text
 * @param {string} file
 * @returns {Chapter}
 */
export function parseChapter(text, file) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  /** @type {Map<string, Run[]>} */
  const footnotes = new Map();
  /** @type {string[]} */
  const footnoteOrder = [];
  /** @type {Block[]} */
  const blocks = [];
  let title = file;
  /** @type {string[]} */
  let para = [];

  /** @param {string} s */
  const inline = (s) => parseInline(s, footnoteOrder);
  const flush = () => {
    if (para.length > 0) {
      const joined = para.join(' ').trim();
      para = [];
      if (joined === '' || NAV_LINE.test(joined) || /^<!--.*-->$/.test(joined)) {
        return;
      }
      const img = /^!\[([^\]]*)\]\(([^)\s]+)[^)]*\)$/.exec(joined);
      if (img) {
        blocks.push({ type: 'image', alt: img[1], src: img[2] });
      } else {
        blocks.push({ type: 'paragraph', runs: inline(joined) });
      }
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let m;
    if ((m = /^\[\^([^\]]+)\]:\s*(.*)$/.exec(line))) {
      flush();
      let body = m[2];
      while (i + 1 < lines.length && /^( {2,}|\t)\S/.test(lines[i + 1])) {
        body += ` ${lines[++i].trim()}`;
      }
      footnotes.set(m[1], parseInline(body, [], true));
    } else if (/^```/.test(line)) {
      flush();
      /** @type {string[]} */
      const code = [];
      while (i + 1 < lines.length && !/^```/.test(lines[i + 1])) {
        code.push(lines[++i]);
      }
      i++;
      blocks.push({ type: 'code', lines: code });
    } else if ((m = /^(#{1,6})\s+(.*?)\s*#*$/.exec(line))) {
      flush();
      if (m[1].length === 1 && title === file) {
        title = plain(inline(m[2]));
      } else {
        blocks.push({ type: 'heading', level: m[1].length, runs: inline(m[2]) });
      }
    } else if (/^\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\|?\s*:?-{2,}/.test(lines[i + 1])) {
      flush();
      const header = splitRow(line).map(inline);
      i++;
      /** @type {Run[][][]} */
      const rows = [];
      while (i + 1 < lines.length && /^\|.*\|\s*$/.test(lines[i + 1])) {
        rows.push(splitRow(lines[++i]).map(inline));
      }
      blocks.push({ type: 'table', header, rows });
    } else if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      flush();
      blocks.push({ type: 'rule' });
    } else if ((m = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(line))) {
      flush();
      /** @type {{level: number, marker: string, runs: Run[]}[]} */
      const items = [];
      let cur = m;
      for (;;) {
        let body = cur[3];
        while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1]) && !/^\s*([-*+]|\d+[.)])\s+/.test(lines[i + 1])) {
          body += ` ${lines[++i].trim()}`;
        }
        items.push({ level: Math.floor(cur[1].length / 2), marker: /\d/.test(cur[2]) ? cur[2] : '-', runs: inline(body) });
        const next = i + 1 < lines.length ? /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(lines[i + 1]) : null;
        if (!next) {
          break;
        }
        cur = next;
        i++;
      }
      blocks.push({ type: 'list', items });
    } else if (/^>\s?/.test(line)) {
      flush();
      let body = line.replace(/^>\s?/, '');
      while (i + 1 < lines.length && /^>\s?/.test(lines[i + 1])) {
        body += ` ${lines[++i].replace(/^>\s?/, '')}`;
      }
      blocks.push({ type: 'quote', runs: inline(body.trim()) });
    } else if (line.trim() === '') {
      flush();
    } else {
      para.push(line.trim());
    }
  }
  flush();
  return { file, title, blocks, footnotes, footnoteOrder };
}

/**
 * @param {string} line
 * @returns {string[]}
 */
function splitRow(line) {
  const cells = line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/);
  return cells.map((c) => c.trim().replace(/\\\|/g, '|'));
}

/**
 * @param {Run[]} runs
 * @returns {string}
 */
export function plain(runs) {
  return runs.map((r) => r.text).join('');
}

/**
 * Inline markup to runs. Links become their text with the target kept in a run of style
 * 'link' that carries "target" in the text after a NUL, for the caller to resolve; image
 * syntax inside a line is dropped. Footnote references get the label in a 'ref' run and are
 * added to `order` on first use.
 *
 * @param {string} src
 * @param {string[]} order footnote labels in order of first reference
 * @param {boolean} [keepUrls] write "text (url)" for links, as in a list of sources
 * @returns {Run[]}
 */
export function parseInline(src, order, keepUrls = false) {
  /** @type {Run[]} */
  const runs = [];
  let plainText = '';
  const push = (/** @type {string} */ text, /** @type {Style} */ style) => {
    if (style === 'plain') {
      plainText += text;
      return;
    }
    if (plainText !== '') {
      runs.push({ text: plainText, style: 'plain' });
      plainText = '';
    }
    runs.push({ text, style });
  };
  let i = 0;
  while (i < src.length) {
    const rest = src.slice(i);
    let m;
    if (rest[0] === '\\' && rest.length > 1) {
      push(rest[1], 'plain');
      i += 2;
    } else if ((m = /^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/.exec(rest))) {
      push(m[2].trim(), 'code');
      i += m[0].length;
    } else if ((m = /^\*\*(\S(?:[\s\S]*?\S)?)\*\*/.exec(rest))) {
      for (const r of parseInline(m[1], order, keepUrls)) {
        push(r.text, r.style === 'plain' ? 'bold' : r.style);
      }
      i += m[0].length;
    } else if ((m = /^\*(\S(?:[^*]*?\S)?)\*(?!\*)/.exec(rest)) && (i === 0 || /[\s(]/.test(src[i - 1]))) {
      push(m[1], 'em');
      i += m[0].length;
    } else if ((m = /^\[\^([^\]]+)\]/.exec(rest))) {
      if (!order.includes(m[1])) {
        order.push(m[1]);
      }
      push(m[1], 'ref');
      i += m[0].length;
    } else if ((m = /^!\[[^\]]*\]\([^)]*\)/.exec(rest))) {
      i += m[0].length;
    } else if ((m = /^\[([^\]]*)\]\(([^)\s]*)[^)]*\)/.exec(rest))) {
      for (const r of parseInline(m[1], order, keepUrls)) {
        push(r.text, r.style);
      }
      if (keepUrls && /^https?:/.test(m[2])) {
        push(` (${m[2]})`, 'plain');
      } else if (/\.md(#.*)?$/.test(m[2])) {
        push(m[2], 'link');
      }
      i += m[0].length;
    } else {
      push(rest[0], 'plain');
      i++;
    }
  }
  push('', 'plain');
  if (plainText !== '') {
    runs.push({ text: plainText, style: 'plain' });
  }
  return runs;
}
