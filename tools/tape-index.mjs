/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// The archive part of data/corpus-index.json: the pages that github.com/bildschirmtext/
// reconstructed_pages recovered from tapes (raw CEPT streams), with the descriptions that
// their meta.yml has for some of them. Read from the pinned clone (tools/fetch-corpus.sh).
//
// Why a parser of our own: meta.yml is a flat, regular structure (name: / key: value / tag
// lists / link maps) and a YAML library would be a dependency for forty lines, and a library
// with the default schema turns values like times into numbers; here they stay strings.

import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const FETCH_SCRIPT = join(root, 'tools/fetch-corpus.sh');
const FOLDER = join(root, '.cache/corpus/reconstructed_pages/good_decodes_first_pass');

/** The keys the directories use; the others (links, after, before, based-on ...) are about the tape, not about the page. */
const KEPT = ['title', 'org', 'pageno', 'desc'];

/** @returns {string} the commit tools/fetch-corpus.sh pins for the reconstructed pages */
export function tapeCommit() {
  const m = /fetch reconstructed_pages \S+ ([0-9a-f]{40})/.exec(readFileSync(FETCH_SCRIPT, 'utf8'));
  if (!m) {
    throw new Error('No reconstructed_pages pin in tools/fetch-corpus.sh'); // i18n-ok
  }
  return m[1];
}

/**
 * @param {string} value the text after "key:"
 * @returns {string} without the quotes of a quoted scalar
 */
function scalar(value) {
  const v = value.trim();
  const quote = v[0];
  if ((quote === '"' || quote === "'") && v.endsWith(quote) && v.length >= 2) {
    return v.slice(1, -1).replaceAll('\\"', '"');
  }
  return v;
}

/**
 * @param {string} text meta.yml
 * @returns {Map<string, Record<string, any>>} page name -> its kept keys; tags is a list, the rest strings
 */
export function parseTapeMeta(text) {
  /** @type {Map<string, Record<string, any>>} */
  const out = new Map();
  /** @type {Record<string, any> | null} */
  let entry = null;
  /** @type {string | null} the key whose indented lines (list items, map entries) are being read */
  let block = null;
  for (const [n, line] of text.split('\n').entries()) {
    if (line.trim() === '' || line.trim() === '---' || line.trimStart().startsWith('#')) {
      continue;
    }
    let m = /^([^\s:][^:]*):\s*$/.exec(line);
    if (m) {
      entry = {};
      out.set(scalar(m[1]), entry);
      block = null;
      continue;
    }
    if (!entry) {
      throw new SyntaxError(`meta.yml line ${n + 1}: outside an entry`); // i18n-ok
    }
    if ((m = /^ {2}([\w-]+):(.*)$/.exec(line))) {
      const value = m[2].trim();
      block = value === '' ? m[1] : null;
      if (value !== '' && KEPT.includes(m[1])) {
        entry[m[1]] = scalar(value);
      }
      if (block === 'tags') {
        entry.tags = [];
      }
    } else if (block === 'tags' && (m = /^ {4}- (.*)$/.exec(line))) {
      entry.tags.push(scalar(m[1]));
    } else if (block !== null && /^ {4}\S/.test(line)) {
      // Entries of a map (links): not kept.
    } else {
      throw new SyntaxError(`meta.yml line ${n + 1}: ${line}`); // i18n-ok
    }
  }
  return out;
}

/**
 * @returns {{repository: string, commit: string, pages: object[]}} the archive: one entry per .cept
 *   file, in name order, with the kept meta where there is some
 */
export function buildTapePart() {
  const names = readdirSync(join(FOLDER, 'cept'))
    .filter((f) => f.endsWith('.cept'))
    .map((f) => f.slice(0, -'.cept'.length))
    .sort();
  const meta = parseTapeMeta(readFileSync(join(FOLDER, 'meta.yml'), 'utf8'));
  const pages = names.map((id) => {
    const m = meta.get(id) ?? {};
    // Fixed key order keeps the output identical from run to run.
    return { id, ...Object.fromEntries([...KEPT, 'tags'].filter((k) => m[k] !== undefined && m[k]?.length !== 0).map((k) => [k, m[k]])) };
  });
  return { repository: 'bildschirmtext/reconstructed_pages', commit: tapeCommit(), pages };
}
