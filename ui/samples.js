/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Sample pages, fetched from the bildschirmtext corpus on GitHub.
 *
 * Why fetch instead of bundling: the rights to the content of the historic pages are
 * unclear, so this repository does not redistribute them. The viewer only displays them,
 * straight from the project that collected them.
 */

import { t } from './i18n.js';
import { assembleServerPage, parseMeta } from '../core/io/serverpage.js';

// Keep in step with the bildschirmtext pin in tools/fetch-corpus.sh, so what the viewer
// shows is what the oracle tests compared against.
const CORPUS_COMMIT = 'f1dcc8dd6a8bd282a9a7e42b1c8f16de55a60e65';
const DEFAULT_BASE = `https://raw.githubusercontent.com/bildschirmtext/bildschirmtext/${CORPUS_COMMIT}/data/`;

/**
 * Where the corpus is fetched from. `?corpus=<url>` points a local checkout at
 * .cache/corpus for development and offline use.
 * @returns {string}
 */
function corpusBase() {
  const custom = new URLSearchParams(location.search).get('corpus');
  if (custom) {
    return custom.endsWith('/') ? custom : `${custom}/`;
  }
  return DEFAULT_BASE;
}

/** @type {{path: string, id: string}[]} */
export const SAMPLES = [
  { path: '0/a', id: 's0' },
  { path: 'hist/12/25800/a', id: 's1' },
  { path: '1049/0531a', id: 's2' },
  { path: '123/a', id: 's3' },
  { path: '1909/10a', id: 's4' },
  { path: '1909/111a', id: 's5' },
  { path: '65533/145b', id: 's6' },
  { path: '65533/11a', id: 's7' },
  { path: 'hist/10/57575/a', id: 's8' },
  { path: '19/01a', id: 's9' },
  { path: '400/17a', id: 's10' },
  { path: 'hist/10/201474/75a', id: 's11' },
];

/**
 * @param {string} path
 * @returns {boolean} true for paths that stay inside the corpus
 */
/** @param {{id: string}} sample */
export function sampleLabel(sample) {
  return `${t(`app.sample.${sample.id}.title`)} - ${t(`app.sample.${sample.id}.teaches`)}`;
}

/** @param {string} path */
export function isValidSamplePath(path) {
  return /^[A-Za-z0-9_\-/]+$/.test(path) && !path.includes('..') && !path.startsWith('/');
}

/**
 * @param {string} url
 * @param {boolean} optional treat 404 as absent
 * @returns {Promise<ArrayBuffer | null>}
 */
async function get(url, optional) {
  let response;
  try {
    response = await fetch(url);
  } catch (e) {
    throw new Error(t('app.error.offline', { url }));
  }
  if (response.status === 404 && optional) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`${url}: HTTP ${response.status}`); // i18n-ok
  }
  return response.arrayBuffer();
}

/** @param {ArrayBuffer} b */
const text = (b) => new TextDecoder().decode(b);

/**
 * Fetches the files of one page and assembles the stream the server would send.
 *
 * @param {string} path e.g. "hist/12/25800/a"
 * @returns {Promise<Uint8Array>}
 */
export async function fetchSample(path) {
  if (!isValidSamplePath(path)) {
    throw new Error(t('app.error.samplePath', { path }));
  }
  const base = corpusBase();
  const dir = path.includes('/') ? path.slice(0, path.lastIndexOf('/') + 1) : '';
  const meta = parseMeta(text(/** @type {ArrayBuffer} */ (await get(`${base}${path}.meta`, false))));
  const globBuffer = await get(`${base}${dir}a.glob`, true);
  const glob = globBuffer ? parseMeta(text(globBuffer)) : undefined;
  const effective = { ...meta, ...glob };

  const palBuffer = effective.palette ? await get(`${base}${dir}${effective.palette}.pal`, false) : null;
  let incBuffer = null;
  if (effective.include) {
    incBuffer = await get(`${base}${dir}${effective.include}.inc`, true);
    incBuffer ??= await get(`${base}${dir}${effective.include}.cept`, false);
  }
  const cept = /** @type {ArrayBuffer} */ (await get(`${base}${path}.cept`, false));
  return assembleServerPage({
    meta,
    glob,
    pal: palBuffer ? text(palBuffer) : undefined,
    include: incBuffer ? new Uint8Array(incBuffer) : undefined,
    cept: new Uint8Array(cept),
  });
}
