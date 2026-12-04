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

import { t } from './i18n.js';
import { projectFromJson } from '../core/project.js';

/** @typedef {import('../core/types').Project} Project */

/** @type {{id: string, file: string, page: string}[]} */
export const OFFERINGS = [
  { id: 'btx-docs', file: 'samples/btx-docs/btx-docs.project.json.gz', page: '*1983#' },
  { id: 'btx-history', file: 'samples/btx-history/btx-history.project.json.gz', page: '*1977#' },
];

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
 * @returns {Promise<Project>}
 */
export async function fetchOffering(id) {
  const offering = OFFERINGS.find((o) => o.id === id);
  if (!offering) {
    throw new Error(t('app.error.noOffering', { id }));
  }
  let response;
  try {
    response = await fetch(offering.file);
  } catch {
    throw new Error(t('app.error.offline', { url: offering.file }));
  }
  if (!response.ok) {
    throw new Error(`${offering.file}: HTTP ${response.status}`); // i18n-ok
  }
  return projectFromGzip(await response.arrayBuffer());
}
