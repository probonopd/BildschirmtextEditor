/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Opening local files: a raw .cept stream, or the files of a server page set that
 * were selected or dropped together.
 */

import { t } from './i18n.js';
import { assembleServerPage, parseMeta } from '../core/io/serverpage.js';

/**
 * @typedef {object} LoadedPage
 * @property {string} name
 * @property {Uint8Array} bytes
 * @property {string} [note] what was assembled, for the status line
 * @property {Record<string, string>} [links] the links of the page, when its .meta was among the files
 */

/**
 * @param {File} file
 * @returns {Promise<Uint8Array>}
 */
async function readBytes(file) {
  return new Uint8Array(await file.arrayBuffer());
}

/**
 * @param {string} name
 * @returns {string}
 */
function extension(name) {
  const i = name.lastIndexOf('.');
  return i < 0 ? '' : name.slice(i + 1).toLowerCase();
}

/**
 * Turns the selected files into a byte stream. One file without a .meta is taken as raw
 * CEPT; with a .meta the server files around it are assembled the way the server does.
 *
 * @param {File[]} files
 * @returns {Promise<LoadedPage>}
 */
export async function loadFiles(files) {
  if (files.length === 0) {
    throw new Error(t('app.error.noFile'));
  }
  const metas = files.filter((f) => extension(f.name) === 'meta');
  if (metas.length === 0) {
    const raw = files.find((f) => extension(f.name) === 'cept') ?? files[0];
    return { name: raw.name, bytes: await readBytes(raw) };
  }

  // With several .meta files, take the first whose .cept was selected too.
  const stem = (/** @type {File} */ f) => f.name.replace(/\.[^.]*$/, '');
  const byName = new Map(files.map((f) => [f.name, f]));
  const metaFile = metas.find((m) => byName.has(`${stem(m)}.cept`)) ?? metas[0];
  const ceptFile = byName.get(`${stem(metaFile)}.cept`);
  if (!ceptFile) {
    throw new Error(t('app.error.needCept', { meta: metaFile.name, cept: `${stem(metaFile)}.cept` }));
  }
  const meta = parseMeta(await metaFile.text());
  const globFile = files.find((f) => extension(f.name) === 'glob');
  const glob = globFile ? parseMeta(await globFile.text()) : undefined;
  const effective = { ...meta, ...glob };

  const palFile = effective.palette ? byName.get(`${effective.palette}.pal`) : undefined;
  if (effective.palette && !palFile) {
    throw new Error(t('app.error.needPal', { name: `${effective.palette}.pal` }));
  }
  const incFile = effective.include ? (byName.get(`${effective.include}.inc`) ?? byName.get(`${effective.include}.cept`)) : undefined;
  if (effective.include && !incFile) {
    throw new Error(t('app.error.needInc', { name: `${effective.include}.inc` }));
  }
  const bytes = assembleServerPage({
    meta,
    glob,
    pal: palFile ? await palFile.text() : undefined,
    include: incFile ? await readBytes(incFile) : undefined,
    cept: await readBytes(ceptFile),
  });
  return {
    name: stem(ceptFile),
    bytes,
    links: effective.links,
    note: t('app.note.assembled', { files: [metaFile, globFile, palFile, incFile, ceptFile].filter(Boolean).map((f) => f?.name).join(', ') }),
  };
}

/**
 * Wires the file input and drag and drop.
 *
 * @param {HTMLInputElement} input
 * @param {HTMLElement} dropTarget
 * @param {(files: File[]) => void} onFiles
 */
export function wireFileInputs(input, dropTarget, onFiles) {
  input.addEventListener('change', () => {
    if (input.files?.length) {
      onFiles(Array.from(input.files));
    }
    // allows opening the same file again after editing it
    input.value = '';
  });
  dropTarget.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropTarget.classList.add('dragging');
  });
  dropTarget.addEventListener('dragleave', (e) => {
    if (e.target === dropTarget) {
      dropTarget.classList.remove('dragging');
    }
  });
  dropTarget.addEventListener('drop', (e) => {
    e.preventDefault();
    dropTarget.classList.remove('dragging');
    const files = e.dataTransfer ? Array.from(e.dataTransfer.files) : [];
    if (files.length) {
      onFiles(files);
    }
  });
}
