/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/** @file Downloads: the current picture as PNG and the byte stream as .cept. */

/**
 * @param {Blob} blob
 * @param {string} filename
 */
function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** @param {string} name */
function baseName(name) {
  return name.replace(/[^A-Za-z0-9_.-]+/g, '_').replace(/\.(cept|meta|json)$/, '').replace(/\.btxpage$/, '') || 'page';
}

/**
 * The page as a PNG. The plain page is saved at 4:3 (960 x 720): the dots of the real display
 * were not square, so the native 480 x 240 bitmap would look squashed.
 *
 * @param {HTMLCanvasElement} source
 * @returns {Promise<Blob>}
 */
function pagePng(source) {
  // A CRT picture already has the screen's proportions and its own scaling; only the plain
  // 480 x 240 bitmap needs stretching.
  if (source.width !== 480 || source.height !== 240) {
    return new Promise((resolve, reject) => {
      source.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG encoding failed'))), 'image/png'); // i18n-ok internal, callers show their own message
    });
  }
  const out = document.createElement('canvas');
  out.width = 960;
  out.height = 720;
  const g = /** @type {CanvasRenderingContext2D} */ (out.getContext('2d'));
  g.imageSmoothingEnabled = false;
  g.drawImage(source, 0, 0, 960, 720);
  return new Promise((resolve, reject) => {
    out.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG encoding failed'))), 'image/png'); // i18n-ok internal, callers show their own message
  });
}

/**
 * @param {HTMLCanvasElement} source
 * @param {string} name
 */
export async function exportPng(source, name) {
  download(await pagePng(source), `${baseName(name)}.png`);
}

/**
 * Puts the page picture on the clipboard, to paste it into a document or chat.
 *
 * @param {HTMLCanvasElement} source
 * @returns {Promise<void>}
 */
export async function copyPng(source) {
  // ClipboardItem takes the promise itself, so Safari keeps the user gesture while the PNG
  // is encoded.
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': pagePng(source) })]);
}

/**
 * @param {Uint8Array} bytes
 * @param {string} name
 */
export function exportCept(bytes, name) {
  download(new Blob([/** @type {BlobPart} */ (bytes)], { type: 'application/octet-stream' }), `${baseName(name)}.cept`);
}

/**
 * @param {string} text
 * @param {string} name
 */
export function exportPageJson(text, name) {
  download(new Blob([text], { type: 'application/json' }), `${baseName(name)}.btxpage.json`);
}

/**
 * @param {Uint8Array | string} data
 * @param {string} filename
 * @param {string} type media type
 */
export function exportFile(data, filename, type) {
  download(new Blob([/** @type {BlobPart} */ (data)], { type }), filename);
}
