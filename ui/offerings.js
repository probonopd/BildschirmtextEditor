/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The generated Btx offerings that ship with the editor: complete projects (a start
 * page plus hundreds of linked pages) stored as gzipped project JSON, opened in Browse mode
 * so they can be used like a terminal of the time.
 *
 * Why gzip: the JSON of a project is several MB of repetitive cell data; gzip brings it to
 * well under 1 MB, which matters for the single-file build.
 */

import { t, getLang } from './i18n.js';
import { projectFromJson } from '../core/project.js';

/** @typedef {import('../core/types').Project} Project */

/**
 * An offering has one file per language; the id is language-neutral (it is what #offering=
 * names). The German file is the original and always exists; the English one may not exist
 * yet, then the German one is shown.
 *
 * @typedef {object} Offering
 * @property {string} id
 * @property {Record<'de' | 'en', string>} files
 * @property {string} page start page typed on a terminal
 */

/** @type {Offering[]} */
export const OFFERINGS = [
  {
    id: 'btx-docs',
    files: { de: 'samples/btx-docs/btx-docs.project.json.gz', en: 'samples/btx-docs-en/btx-docs-en.project.json.gz' },
    page: '*1983#',
  },
  {
    id: 'btx-history',
    files: { de: 'samples/btx-history/btx-history.project.json.gz', en: 'samples/btx-history-en/btx-history-en.project.json.gz' },
    page: '*1977#',
  },
  {
    id: 'btx-quiz',
    files: { de: 'samples/btx-quiz/btx-quiz.project.json.gz', en: 'samples/btx-quiz-en/btx-quiz-en.project.json.gz' },
    page: '*1985#',
  },
];

/**
 * The files to try for an interface language, best first: the offering in that language,
 * then in the other one. Btx pages follow the interface language where a translation exists.
 *
 * @param {Offering} offering
 * @param {string} lang "de" or "en"
 * @returns {string[]}
 */
export function offeringFiles(offering, lang) {
  return lang === 'de' ? [offering.files.de, offering.files.en] : [offering.files.en, offering.files.de];
}

/**
 * @param {string} id
 * @returns {boolean}
 */
export function isOffering(id) {
  return OFFERINGS.some((o) => o.id === id);
}

/** @param {{id: string, page: string}} offering */
export function offeringLabel(offering) {
  return t(`app.offering.${offering.id}`, { page: offering.page });
}

/**
 * @param {ArrayBuffer | Uint8Array} gz gzip data
 * @returns {Promise<string>} the decompressed UTF-8 text
 */
export async function gunzipText(gz) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error(t('app.error.noGzip'));
  }
  const stream = new Blob([gz]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).text();
}

/**
 * @param {ArrayBuffer | Uint8Array} gz gzipped project JSON
 * @returns {Promise<Project>}
 */
export async function projectFromGzip(gz) {
  return projectFromJson(await gunzipText(gz));
}

/**
 * Fetches and opens one offering. The path stays relative to the page, so it works from
 * any directory a copy of the editor is served from and from the single-file build.
 *
 * @param {string} id
 * @param {string} [lang] defaults to the interface language
 * @returns {Promise<Project>}
 */
export async function fetchOffering(id, lang = getLang()) {
  const offering = OFFERINGS.find((o) => o.id === id);
  if (!offering) {
    throw new Error(t('app.error.noOffering', { id }));
  }
  const files = offeringFiles(offering, lang);
  for (const [i, file] of files.entries()) {
    const last = i === files.length - 1;
    let response;
    try {
      response = await fetch(file);
    } catch {
      if (!last) {
        // The single-file build opened from file:// cannot fetch a variant it does not embed.
        continue;
      }
      throw new Error(t('app.error.offline', { url: file }));
    }
    if (response.status === 404 && !last) {
      // The translation does not exist yet; the other language is better than nothing.
      continue;
    }
    if (!response.ok) {
      throw new Error(`${file}: HTTP ${response.status}`); // i18n-ok
    }
    return projectFromGzip(await response.arrayBuffer());
  }
  throw new Error(t('app.error.noOffering', { id }));
}
