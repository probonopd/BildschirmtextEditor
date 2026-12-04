/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
// Minimal PNG encoder/decoder and PPM decoder for the Node tools; no dependencies on purpose.
import { deflateSync, inflateSync } from 'node:zlib';

/** @type {Uint32Array} */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    t[n] = c >>> 0;
  }
  return t;
})();

/**
 * @param {Uint8Array} bytes
 * @returns {number}
 */
function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) {
    c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * @param {string} type
 * @param {Uint8Array} data
 * @returns {Buffer}
 */
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  out.set(data, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

/**
 * Encodes 8-bit RGBA pixels as a PNG.
 * @param {number} width
 * @param {number} height
 * @param {Uint8Array | Uint8ClampedArray} rgba width*height*4 bytes
 * @returns {Uint8Array}
 */
export function encodePng(width, height, rgba) {
  if (rgba.length !== width * height * 4) {
    throw new Error(`encodePng: expected ${width * height * 4} bytes, got ${rgba.length}`);
  }
  const stride = width * 4;
  // Filter type 0 (none) per scanline: simple, and zlib handles the flat colors well.
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  return new Uint8Array(Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', new Uint8Array(0)),
  ]));
}

/**
 * Decodes a binary P6 PPM (maxval 255) to RGBA with opaque alpha.
 * @param {Uint8Array} bytes
 * @returns {{width: number, height: number, rgba: Uint8Array}}
 */
export function decodePpm(bytes) {
  let pos = 0;
  /** @returns {string} */
  const token = () => {
    for (;;) {
      while (pos < bytes.length && (bytes[pos] === 0x20 || bytes[pos] === 0x0a || bytes[pos] === 0x0d || bytes[pos] === 0x09)) {
        pos++;
      }
      if (bytes[pos] !== 0x23) {
        break;
      }
      while (pos < bytes.length && bytes[pos] !== 0x0a) {
        pos++;
      }
    }
    const start = pos;
    while (pos < bytes.length && bytes[pos] > 0x20) {
      pos++;
    }
    return String.fromCharCode(...bytes.subarray(start, pos));
  };
  if (token() !== 'P6') {
    throw new Error('decodePpm: not a P6 file');
  }
  const width = Number(token());
  const height = Number(token());
  if (token() !== '255') {
    throw new Error('decodePpm: only maxval 255 is supported');
  }
  pos++; // single whitespace byte before the pixel data
  const n = width * height;
  if (bytes.length - pos < n * 3) {
    throw new Error('decodePpm: truncated pixel data');
  }
  const rgba = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    rgba[i * 4] = bytes[pos + i * 3];
    rgba[i * 4 + 1] = bytes[pos + i * 3 + 1];
    rgba[i * 4 + 2] = bytes[pos + i * 3 + 2];
    rgba[i * 4 + 3] = 255;
  }
  return { width, height, rgba };
}

/**
 * Decodes a non-interlaced 8-bit RGB or RGBA PNG to RGBA.
 * @param {Uint8Array} bytes
 * @returns {{width: number, height: number, data: Uint8ClampedArray}}
 */
export function decodePng(bytes) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (sig.some((b, i) => bytes[i] !== b)) {
    throw new Error('decodePng: not a PNG file');
  }
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.length);
  let width = 0;
  let height = 0;
  let colorType = -1;
  /** @type {Buffer[]} */
  const idat = [];
  for (let pos = 8; pos + 8 <= buf.length;) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('latin1', pos + 4, pos + 8);
    const body = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      colorType = body[9];
      if (body[8] !== 8 || (colorType !== 2 && colorType !== 6) || body[12] !== 0) {
        throw new Error('decodePng: only non-interlaced 8-bit RGB and RGBA are supported');
      }
    } else if (type === 'IDAT') {
      idat.push(body);
    } else if (type === 'IEND') {
      break;
    }
    pos += 12 + len;
  }
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const raw = inflateSync(Buffer.concat(idat));
  if (raw.length < (stride + 1) * height) {
    throw new Error('decodePng: truncated image data');
  }
  const pix = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const cur = raw[y * (stride + 1) + 1 + x];
      const left = x >= bpp ? pix[y * stride + x - bpp] : 0;
      const up = y > 0 ? pix[(y - 1) * stride + x] : 0;
      const upLeft = y > 0 && x >= bpp ? pix[(y - 1) * stride + x - bpp] : 0;
      let v;
      if (filter === 0) {
        v = cur;
      } else if (filter === 1) {
        v = cur + left;
      } else if (filter === 2) {
        v = cur + up;
      } else if (filter === 3) {
        v = cur + ((left + up) >> 1);
      } else if (filter === 4) {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        v = cur + (pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft);
      } else {
        throw new Error(`decodePng: bad filter type ${filter}`);
      }
      pix[y * stride + x] = v & 0xff;
    }
  }
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = pix[i * bpp];
    data[i * 4 + 1] = pix[i * bpp + 1];
    data[i * 4 + 2] = pix[i * bpp + 2];
    data[i * 4 + 3] = bpp === 4 ? pix[i * bpp + 3] : 255;
  }
  return { width, height, data };
}
