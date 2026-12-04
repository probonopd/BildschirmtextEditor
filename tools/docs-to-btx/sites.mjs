/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The sites the repository generates from its Markdown. Adding a site is adding an
 * entry here; `npm run docs:btx` builds every enabled one.
 */

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { historySite } from './history-site.mjs';

/** @typedef {import('./build.mjs').SiteConfig} SiteConfig */

/**
 * @param {string} root repository root
 * @returns {{config: SiteConfig, enabled: boolean}[]}
 */
export function sites(root) {
  return [
    {
      // 1983: the year Bildschirmtext went live.
      config: {
        name: 'btx-docs',
        title: 'Btx-Lehrgang',
        subtitle: 'Das CEPT-Format',
        publisherName: 'Btx-Lehrgang',
        publisherColor: 7,
        base: '1983',
        input: 'docs/learn/format',
        out: 'samples/btx-docs',
        contactSheet: 'docs/images/btx-docs-overview.png',
        lang: 'de',
        hyphenate: false,
      },
      enabled: true,
    },
    {
      // 1977: the Btx presentation at the Internationale Funkausstellung. Switched on as
      // soon as the German history chapters exist.
      config: {
        name: 'btx-history',
        title: 'Btx-Geschichte',
        subtitle: 'Vom Prestel-Vorbild bis 2001',
        publisherName: 'Btx-Geschichte',
        publisherColor: 7,
        base: '1977',
        input: 'docs/history',
        out: 'samples/btx-history',
        contactSheet: 'docs/images/btx-history-overview.png',
        lang: 'de',
        hyphenate: true,
        chapterTitle: (title) => title.replace(/^Kapitel \d+:\s*/, '').split(': ')[0].replace(/ in Berlin.*$/, '').replace(/ \(.*\)$/, ''),
        ...historySite(root),
      },
      enabled: existsSync(join(root, 'docs/history/README.md')),
    },
  ];
}
