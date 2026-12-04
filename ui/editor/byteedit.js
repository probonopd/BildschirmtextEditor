/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Pure helpers for editing bytes in the byte view: hex input, splicing bytes into a
 * stream and mapping tokens to byte ranges. No DOM, so they are tested on their own.
 */

/** Bytes per line when a token's hex is shown or edited. */
export const BYTES_PER_LINE = 8;

/**
 * Parse hex typed by the user. Bytes may be separated by white space or commas, or not at all
 * ("1F2F42"). A lone digit is an error: "F" could be 0F or F0, and guessing would hide typos.
 *
 * @param {string} text
 * @returns {{bytes: Uint8Array, error: null | {code: 'chars' | 'odd', text: string}}}
 */
export function parseHexInput(text) {
  const words = text.split(/[\s,]+/).filter(Boolean);
  /** @type {number[]} */
  const bytes = [];
  for (const word of words) {
    if (!/^[0-9a-fA-F]+$/.test(word)) {
      return { bytes: new Uint8Array(), error: { code: 'chars', text: word } };
    }
    if (word.length % 2 !== 0) {
      return { bytes: new Uint8Array(), error: { code: 'odd', text: word } };
    }
    for (let i = 0; i < word.length; i += 2) {
      bytes.push(parseInt(word.slice(i, i + 2), 16));
    }
  }
  return { bytes: Uint8Array.from(bytes), error: null };
}

/**
 * A copy of `bytes` with `remove` bytes at `offset` replaced by `insert`.
 *
 * @param {Uint8Array} bytes
 * @param {number} offset
 * @param {number} remove
 * @param {Uint8Array} insert
 * @returns {Uint8Array}
 */
export function spliceBytes(bytes, offset, remove, insert) {
  if (!Number.isInteger(offset) || !Number.isInteger(remove) || offset < 0 || remove < 0 || offset + remove > bytes.length) {
    throw new RangeError(`byte range ${offset}+${remove} is outside the stream of ${bytes.length} bytes`);
  }
  const out = new Uint8Array(bytes.length - remove + insert.length);
  out.set(bytes.subarray(0, offset), 0);
  out.set(insert, offset);
  out.set(bytes.subarray(offset + remove), offset + insert.length);
  return out;
}

/**
 * The bytes of the tokens from..to-1 (a single token, or a text run).
 *
 * @param {{offset: number, length: number}[]} tokens
 * @param {number} from first token
 * @param {number} [to] exclusive; default from + 1
 * @returns {{offset: number, length: number}}
 */
export function tokenRange(tokens, from, to = from + 1) {
  if (from < 0 || to > tokens.length || to <= from) {
    throw new RangeError(`tokens ${from}..${to} are outside the stream of ${tokens.length} tokens`);
  }
  const first = tokens[from];
  const last = tokens[to - 1];
  return { offset: first.offset, length: last.offset + last.length - first.offset };
}

/**
 * The token that contains a byte offset, or -1. Used to select the edited token again
 * after the stream was decoded anew.
 *
 * @param {{offset: number, length: number}[]} tokens in stream order
 * @param {number} offset
 * @returns {number}
 */
export function tokenIndexAt(tokens, offset) {
  let lo = 0;
  let hi = tokens.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const tok = tokens[mid];
    if (offset < tok.offset) {
      hi = mid - 1;
    } else if (offset >= tok.offset + tok.length) {
      lo = mid + 1;
    } else {
      return mid;
    }
  }
  return -1;
}

/**
 * Split bytes into display lines.
 *
 * @param {Uint8Array} bytes
 * @param {number} [perLine]
 * @returns {{offset: number, bytes: Uint8Array}[]} offset is relative to the first byte
 */
export function splitLines(bytes, perLine = BYTES_PER_LINE) {
  /** @type {{offset: number, bytes: Uint8Array}[]} */
  const lines = [];
  for (let i = 0; i < bytes.length; i += perLine) {
    lines.push({ offset: i, bytes: bytes.subarray(i, i + perLine) });
  }
  return lines;
}

/**
 * Hex text for the editor: all bytes, one display line per `perLine` bytes.
 *
 * @param {Uint8Array} bytes
 * @param {number} [perLine]
 * @returns {string}
 */
export function hexText(bytes, perLine = BYTES_PER_LINE) {
  return splitLines(bytes, perLine)
    .map((line) => Array.from(line.bytes, (b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' '))
    .join('\n');
}
