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
import { EXAMPLES, germanExamples } from '../../docs/images/format/examples.mjs';

/** @typedef {import('./build.mjs').SiteConfig} SiteConfig */

/**
 * Verdicts for the pictures of docs/learn/format/de that are not CEPT examples (those are shown
 * as the example itself, see tools/docs-to-btx/pictures.mjs). Each was looked at on its
 * Btx page; a picture that is not listed is converted and dropped when the conversion
 * error is above `maxError` (2; the pictures below that were all recognizable, those above
 * were not). Reason per picture in one line.
 *
 * @type {Record<string, {keep: boolean, reason: string}>}
 */
const FORMAT_PICTURES = {
  'xcept-serial-csi-flash.png': { keep: true, reason: 'two lines of "ab cd", clearly readable in text DRCS' },
  'xcept-color-cap.png': { keep: true, reason: 'flat color areas (white, light gray, red) survive the conversion' },
  'xcept-repeat-shifted.png': { keep: false, reason: 'the four mosaics and the three letters of the picture turn into white blocks' },
  'xcept-baked-colors.png': { keep: false, reason: 'small yellow text on black turns into brown specks' },
  'real-page.png': { keep: false, reason: 'a page full of small text turns into blurred bars' },
};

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
        subtitle: 'Wie eine Btx-Seite funktioniert',
        publisherName: 'Btx-Lehrgang',
        publisherColor: 7,
        base: '1983',
        // Btx was a German service, so the offering is the German translation of the chapters.
        input: 'docs/learn/format/de',
        out: 'samples/btx-docs',
        contactSheet: 'docs/images/btx-docs-overview.png',
        lang: 'de',
        hyphenate: true,
        pictures: { examples: germanExamples(), verdicts: FORMAT_PICTURES, maxError: 2 },
      },
      enabled: true,
    },
    {
      // The same course in English, for browsers that are not German.
      config: {
        name: 'btx-docs-en',
        title: 'Btx Course',
        subtitle: 'How a Btx page works',
        publisherName: 'Btx Course',
        publisherColor: 7,
        base: '1983',
        input: 'docs/learn/format',
        out: 'samples/btx-docs-en',
        contactSheet: 'docs/images/btx-docs-en-overview.png',
        lang: 'en',
        hyphenate: false,
        pictures: { examples: EXAMPLES, verdicts: FORMAT_PICTURES, maxError: 2 },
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
    {
      // The English history. NOT built yet: the lead switches it on after the logo work in
      // history-site.mjs is finished. historySite() still carries German texts and the German
      // file names (zeitleiste.md, personen.md, orte.md, "Bis 1979"); they have to learn the
      // English ones (docs/history/en/timeline.md, people.md, places.md) first.
      config: {
        name: 'btx-history-en',
        title: 'Btx History',
        subtitle: 'From Prestel to 2001',
        publisherName: 'Btx History',
        publisherColor: 7,
        base: '1977',
        input: 'docs/history/en',
        out: 'samples/btx-history-en',
        contactSheet: 'docs/images/btx-history-en-overview.png',
        lang: 'en',
        hyphenate: false,
        chapterTitle: (title) => title.replace(/^Chapter \d+:\s*/, '').split(': ')[0].replace(/ \(.*\)$/, ''),
        ...historySite(root),
      },
      enabled: false,
    },
  ];
}
