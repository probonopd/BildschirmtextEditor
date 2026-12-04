/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * Check that no file the site serves matches a URL rule of the ad and tracker blocking
 * lists that browsers ship (Brave Shields, uBlock Origin): EasyList and EasyPrivacy.
 *
 * Why: in December 2026 the published editor did not start in Brave because the module
 * ui/pageview.js matched the EasyPrivacy rule "/pageview.js"; one blocked module stops the
 * whole module graph, and the user only sees that main.js failed.
 *
 *   node tools/adblock-check.mjs [--fetch]
 *
 * --fetch downloads the lists into .cache/adblock/ first. Only path rules that apply to any
 * site are checked (host rules and rules limited to other domains cannot hit github.io).
 */

import { readFileSync, readdirSync, statSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const LIST_DIR = join(root, '.cache/adblock');
const LISTS = {
  easylist: 'https://easylist.to/easylist/easylist.txt',
  easyprivacy: 'https://easylist.to/easylist/easyprivacy.txt',
};
const SITE = 'https://probonopd.github.io/BildschirmtextEditor/';

/**
 * Convert Adblock Plus path rules to regular expressions.
 *
 * @returns {[string, RegExp][]}
 */
export function loadRules() {
  /** @type {[string, RegExp][]} */
  const rules = [];
  for (const name of Object.keys(LISTS)) {
    for (let line of readFileSync(join(LIST_DIR, `${name}.txt`), 'utf8').split('\n')) {
      line = line.trim();
      if (!line || line.startsWith('!') || line.startsWith('[') || line.startsWith('@@') || /#[@?$%]?#/.test(line)) {
        continue;
      }
      const [pattern, options = ''] = line.split('$');
      if (/domain=/.test(options) || pattern.startsWith('||') || pattern.length < 4) {
        continue;
      }
      if (pattern.startsWith('/') && pattern.endsWith('/') && pattern.length > 2) {
        continue; // regular expression rules are rare and site specific
      }
      let src = pattern.replace(/^\|/, '\u0001').replace(/\|$/, '\u0002');
      src = src.replace(/[.+?{}()[\]\\|]/g, '\\$&').replace(/\*/g, '.*').replace(/\^/g, '(?:[^\\w.%-]|$)');
      src = src.replace('\u0001', '^').replace('\u0002', '$');
      rules.push([line, new RegExp(src, 'i')]);
    }
  }
  return rules;
}

/**
 * Files the site serves, relative to the repository.
 *
 * @returns {string[]}
 */
export function siteFiles() {
  /** @type {string[]} */
  const files = ['index.html'];
  /** @param {string} dir */
  const walk = (dir) => {
    for (const name of readdirSync(join(root, dir))) {
      const path = `${dir}/${name}`;
      if (statSync(join(root, path)).isDirectory()) {
        walk(path);
      } else {
        files.push(path);
      }
    }
  };
  ['ui', 'core', 'data', 'samples'].forEach(walk);
  return files;
}

/**
 * @returns {{file: string, rule: string}[]}
 */
export function findBlocked() {
  const rules = loadRules();
  /** @type {{file: string, rule: string}[]} */
  const blocked = [];
  for (const file of siteFiles()) {
    const url = SITE + file;
    const hit = rules.find(([, re]) => re.test(url));
    if (hit) {
      blocked.push({ file, rule: hit[0] });
    }
  }
  return blocked;
}

async function main() {
  if (process.argv.includes('--fetch') || !existsSync(join(LIST_DIR, 'easyprivacy.txt'))) {
    mkdirSync(LIST_DIR, { recursive: true });
    for (const [name, url] of Object.entries(LISTS)) {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Could not download ${url}: ${response.status}`);
      }
      writeFileSync(join(LIST_DIR, `${name}.txt`), await response.text());
    }
  }
  const blocked = findBlocked();
  for (const b of blocked) {
    console.log(`${b.file}  blocked by  ${b.rule}`);
  }
  console.log(blocked.length === 0 ? 'No served file matches an ad blocking rule.' : `${blocked.length} file(s) would be blocked.`);
  process.exitCode = blocked.length > 0 ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
