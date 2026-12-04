/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * Find user-visible English string literals in ui/ that bypass t(): node tools/i18n-lint.mjs
 *
 * It is a line-based heuristic on purpose (no parser dependency): it flags literals that
 * contain a word of two or more letters when they are passed as text, title, placeholder,
 * aria-label, label, alt, textContent, to alert/say/showBanner/confirmDialog, to
 * `new Error(...)`, or as a plain string child of el(). A line that is meant to stay
 * untranslated (codes, mnemonics, hex) carries the comment `// i18n-ok`.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Strings that are technical names, not prose. */
const ALLOWED = new Set(['PNG', 'JSON', 'cept', 'DRCS', 'Bildschirmtext Editor']);

const STR = String.raw`(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|\x60((?:[^\x60\\]|\\.)*)\x60)`;
const PATTERNS = [
  new RegExp(String.raw`\b(?:text|title|placeholder|alt|label|textContent|innerText|ariaLabel)\s*[:=]\s*${STR}`),
  new RegExp(String.raw`'aria-label'\s*[:=]\s*${STR}`),
  new RegExp(String.raw`\b(?:alert|say|showBanner|confirmDialog|setStatus|notify)\(\s*${STR}`),
  new RegExp(String.raw`new Error\(\s*${STR}`),
  // A string child of el(tag, {...}, 'literal') or el(tag, null, 'literal').
  new RegExp(String.raw`\bel\(\s*'[a-z0-9]+'\s*,\s*(?:null|\{[^}]*\})\s*,\s*${STR}`),
  new RegExp(String.raw`\.append\(\s*${STR}`),
];

/** @param {string} dir @returns {string[]} */
function walk(dir) {
  /** @type {string[]} */
  const out = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (name !== 'i18n') {
        out.push(...walk(path));
      }
    } else if (name.endsWith('.js') && name !== 'i18n.js') {
      out.push(path);
    }
  }
  return out;
}

/** @param {string} s */
function isProse(s) {
  // A dictionary key stored for a later t() call is not prose.
  if (/^[a-z][A-Za-z0-9]*(\.[A-Za-z0-9${}_]+)+$/.test(s)) {
    return false;
  }
  // Template placeholders do not count as words.
  const bare = s.replace(/\$\{[^}]*\}/g, '');
  return /[A-Za-z]{2,}/.test(bare) && !ALLOWED.has(s.trim());
}

/** @returns {{file: string, line: number, text: string}[]} */
export function lintI18n() {
  /** @type {{file: string, line: number, text: string}[]} */
  const findings = [];
  for (const file of walk(join(root, 'ui'))) {
    const lines = readFileSync(file, 'utf8').split('\n');
    lines.forEach((line, i) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*') || line.includes('i18n-ok')) {
        return;
      }
      for (const re of PATTERNS) {
        const m = re.exec(line);
        const literal = m ? (m[1] ?? m[2] ?? m[3]) : undefined;
        if (literal !== undefined && isProse(literal)) {
          findings.push({ file: relative(root, file), line: i + 1, text: trimmed.slice(0, 120) });
          break;
        }
      }
    });
  }
  return findings;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const findings = lintI18n();
  for (const f of findings) {
    console.log(`${f.file}:${f.line}: ${f.text}`);
  }
  console.log(`${findings.length} untranslated literal(s)`);
  process.exit(findings.length ? 1 : 0);
}
