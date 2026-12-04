/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * Turn a directory of Markdown chapters into a Bildschirmtext site in the style of the
 * 1980s, repeatably: the Markdown stays the source, the pages are generated.
 *
 * Usage:
 *   node tools/docs-to-btx.mjs                 build every enabled site of tools/docs-to-btx/sites.mjs
 *   node tools/docs-to-btx.mjs --site <name>   build one configured site (btx-docs, btx-history)
 *   node tools/docs-to-btx.mjs --in <dir> --base <digits> --out <dir> [options]   an ad-hoc site
 *
 * Options for an ad-hoc site (a configured site can be changed the same way):
 *   --in <dir>           directory of NN-name.md chapters
 *   --base <digits>      provider number, e.g. 1983
 *   --out <dir>          output directory (project JSON, ZIP, .cept and PNG per page)
 *   --name <stem>        file name stem of the outputs, default the directory name
 *   --title <text>       title of the Leitseite (up to 28 characters)
 *   --subtitle <text>    line below it
 *   --publisher <text>   header line drawn by the server (up to 30 characters)
 *   --color <0-7>        color of that header line, default 7
 *   --lang <de|en>       language of the navigation hints, default de
 *   --hyphenate          hyphenate long words (for German text)
 *   --sheet <file>       contact sheet PNG, default <out>/overview.png
 *   --extra <png>[=title]  add a picture page (a map, a timeline); repeatable
 *
 * Without options the outputs of the configured sites go to samples/ and docs/images/.
 */

import { fileURLToPath } from 'node:url';
import { dirname, join, basename, resolve } from 'node:path';
import { buildSite } from './docs-to-btx/build.mjs';
import { writeSite } from './docs-to-btx/output.mjs';
import { sites } from './docs-to-btx/sites.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Build one site and write it.
 *
 * @param {import('./docs-to-btx/build.mjs').SiteConfig} config
 * @param {string} [outDir] absolute; default config.out
 * @param {string} [sheet] absolute; default config.contactSheet
 */
export function generate(config, outDir = resolve(ROOT, config.out), sheet = resolve(ROOT, config.contactSheet)) {
  const { project, report } = buildSite(config, ROOT);
  const stats = writeSite(config, project, { outDir, contactSheetPath: sheet });
  return { project, report, stats };
}

function main() {
  const args = process.argv.slice(2);
  /** @type {Record<string, string | true>} */
  const opt = {};
  /** @type {string[]} */
  const extras = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (!a.startsWith('--')) {
      throw new Error(`Unexpected argument ${a}`);
    }
    if (a === '--hyphenate') {
      opt[a] = true;
    } else if (a === '--extra') {
      extras.push(args[++i]);
    } else {
      opt[a] = args[++i];
    }
  }
  const known = sites(ROOT);
  /** @type {import('./docs-to-btx/build.mjs').SiteConfig[]} */
  let todo;
  if (opt['--in']) {
    const out = String(opt['--out'] ?? 'btx-site');
    todo = [{
      name: String(opt['--name'] ?? basename(String(opt['--in']))),
      title: String(opt['--title'] ?? 'Btx'),
      subtitle: opt['--subtitle'] ? String(opt['--subtitle']) : undefined,
      publisherName: String(opt['--publisher'] ?? opt['--title'] ?? 'Btx'),
      publisherColor: Number(opt['--color'] ?? 7),
      base: String(opt['--base'] ?? '1983'),
      input: String(opt['--in']),
      out,
      contactSheet: String(opt['--sheet'] ?? join(out, 'overview.png')),
      lang: opt['--lang'] === 'en' ? 'en' : 'de',
      hyphenate: opt['--hyphenate'] === true,
      extras: extras.map((e) => {
        const [image, title] = e.split('=');
        return { image, title: title ?? basename(image, '.png') };
      }),
    }];
  } else if (opt['--site']) {
    const found = known.find((s) => s.config.name === opt['--site']);
    if (!found) {
      throw new Error(`Unknown site ${opt['--site']}; configured: ${known.map((s) => s.config.name).join(', ')}`);
    }
    todo = [found.config];
  } else {
    todo = known.filter((s) => s.enabled).map((s) => s.config);
  }
  for (const config of todo) {
    const { project, report, stats } = generate(config);
    const pages = Object.keys(project.pages).length;
    console.log(`${config.name}: ${pages} pages, ${stats.cept} bytes of CEPT, ${stats.bytes} bytes written to ${config.out}`);
    for (const g of report.graphics) {
      console.log(`  graphic ${g.page} ${g.src}: ${g.mode}, ${g.bytes} bytes, error ${g.error.toFixed(1)}`);
    }
    for (const d of report.dropped) {
      console.log(`  dropped picture ${d.src}: ${d.reason}`);
    }
    for (const [ch, where] of report.unmapped) {
      console.log(`  replaced ${JSON.stringify(ch)} (U+${ch.codePointAt(0)?.toString(16).padStart(4, '0')}) in ${[...new Set(where)].join(', ')}`);
    }
    for (const w of report.warnings) {
      console.log(`  warning: ${w}`);
    }
  }
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  main();
}
