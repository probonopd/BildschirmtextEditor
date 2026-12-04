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
  return name.replace(/[^A-Za-z0-9_.-]+/g, '_').replace(/\.(cept|meta)$/, '') || 'page';
}

/**
 * Saves the page at 4:3 (960 x 720): the dots of the real display were not square, so the
 * native 480 x 240 bitmap would look squashed.
 *
 * @param {HTMLCanvasElement} source
 * @param {string} name
 */
export function exportPng(source, name) {
  const out = document.createElement('canvas');
  out.width = 960;
  out.height = 720;
  const g = /** @type {CanvasRenderingContext2D} */ (out.getContext('2d'));
  g.imageSmoothingEnabled = false;
  g.drawImage(source, 0, 0, 960, 720);
  out.toBlob((blob) => {
    if (blob) {
      download(blob, `${baseName(name)}.png`);
    }
  }, 'image/png');
}

/**
 * @param {Uint8Array} bytes
 * @param {string} name
 */
export function exportCept(bytes, name) {
  download(new Blob([/** @type {BlobPart} */ (bytes)], { type: 'application/octet-stream' }), `${baseName(name)}.cept`);
}
