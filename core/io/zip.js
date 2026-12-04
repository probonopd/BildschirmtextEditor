/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file A minimal ZIP writer (and reader for what it writes), so that a whole exported
 * project can be downloaded as one file without a library.
 *
 * Files are stored, not compressed: pages are a few hundred bytes, so compression would
 * save nothing worth the code. File names are UTF-8 and every timestamp is 1980-01-01, so
 * the same project always gives the same bytes (diffable, testable).
 */

/** @typedef {import('../types').ServerFile} ServerFile */

/** DOS date for 1980-01-01, the earliest a ZIP can express. */
const DOS_DATE = (1 << 5) | 1;
const DOS_TIME = 0;
const FLAG_UTF8 = 0x0800;
/** Made by: Unix (3), spec 3.0, so that the permission bits below are honored by unzip. */
const VERSION_MADE_BY = (3 << 8) | 30;
const VERSION_NEEDED = 20;
const MODE_FILE = (0o100644 << 16) >>> 0;

/** @type {Uint32Array} */
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

/**
 * @param {Uint8Array} bytes
 * @returns {number} unsigned CRC-32 as used by ZIP and PNG
 */
export function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) {
    c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * @param {ServerFile[]} files
 * @returns {Uint8Array}
 */
export function zipStore(files) {
  if (files.length > 0xffff) {
    throw new Error('Too many files for a ZIP without ZIP64.');
  }
  const encoder = new TextEncoder();
  /** @type {Uint8Array[]} */
  const chunks = [];
  /** @type {Uint8Array[]} */
  const central = [];
  let offset = 0;

  for (const file of files) {
    const name = encoder.encode(file.path);
    const crc = crc32(file.bytes);
    const size = file.bytes.length;
    if (size > 0xffffffff || name.length > 0xffff) {
      throw new Error(`File ${file.path} is too large for a ZIP without ZIP64.`);
    }

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, VERSION_NEEDED, true);
    local.setUint16(6, FLAG_UTF8, true);
    local.setUint16(8, 0, true); // stored
    local.setUint16(10, DOS_TIME, true);
    local.setUint16(12, DOS_DATE, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, size, true);
    local.setUint32(22, size, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    chunks.push(new Uint8Array(local.buffer), name, file.bytes);

    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, VERSION_MADE_BY, true);
    entry.setUint16(6, VERSION_NEEDED, true);
    entry.setUint16(8, FLAG_UTF8, true);
    entry.setUint16(10, 0, true);
    entry.setUint16(12, DOS_TIME, true);
    entry.setUint16(14, DOS_DATE, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, size, true);
    entry.setUint32(24, size, true);
    entry.setUint16(28, name.length, true);
    entry.setUint16(30, 0, true); // extra
    entry.setUint16(32, 0, true); // comment
    entry.setUint16(34, 0, true); // disk
    entry.setUint16(36, 0, true); // internal attributes
    entry.setUint32(38, MODE_FILE, true);
    entry.setUint32(42, offset, true);
    central.push(new Uint8Array(entry.buffer), name);

    offset += 30 + name.length + size;
  }

  const centralSize = central.reduce((n, c) => n + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);

  const all = [...chunks, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(offset + centralSize + 22);
  let at = 0;
  for (const c of all) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

/**
 * Read a ZIP whose entries are stored (method 0), like those zipStore writes. Anything
 * else is refused: the importer should say so rather than guess at compressed data.
 *
 * @param {Uint8Array} zip
 * @returns {ServerFile[]}
 */
export function unzipStore(zip) {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  let end = zip.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) {
    end--;
  }
  if (end < 0) {
    throw new Error('Not a ZIP file (no end of central directory).');
  }
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const decoder = new TextDecoder('utf-8', { fatal: true });
  /** @type {ServerFile[]} */
  const files = [];
  for (let i = 0; i < count; i++) {
    if (view.getUint32(at, true) !== 0x02014b50) {
      throw new Error('Damaged ZIP: bad central directory entry.');
    }
    const method = view.getUint16(at + 10, true);
    const crc = view.getUint32(at + 16, true);
    const size = view.getUint32(at + 24, true);
    const nameLength = view.getUint16(at + 28, true);
    const extraLength = view.getUint16(at + 30, true);
    const commentLength = view.getUint16(at + 32, true);
    const localAt = view.getUint32(at + 42, true);
    const path = decoder.decode(zip.subarray(at + 46, at + 46 + nameLength));
    if (method !== 0) {
      throw new Error(`ZIP entry ${path} is compressed; only stored entries are supported.`);
    }
    const dataAt = localAt + 30 + view.getUint16(localAt + 26, true) + view.getUint16(localAt + 28, true);
    const bytes = zip.slice(dataAt, dataAt + size);
    if (crc32(bytes) !== crc) {
      throw new Error(`ZIP entry ${path} fails its checksum.`);
    }
    if (!path.endsWith('/')) {
      files.push({ path, bytes });
    }
    at += 46 + nameLength + extraLength + commentLength;
  }
  return files;
}
