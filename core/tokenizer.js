/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Splits a CEPT byte stream into tokens.
 *
 * This is the lexical layer: it knows how long each control sequence is and where a
 * block of data ends, but not what anything means. Meaning is the terminal's job
 * (see docs/design/core.md, "Why the tokenizer is separate").
 *
 * The stream is read in the 8-bit environment that Bildschirmtext used:
 *   0x00-0x1F  C0 control functions
 *   0x20-0x7F  GL, graphic characters (left half of the code table)
 *   0x80-0x9F  C1 control functions (attributes)
 *   0xA0-0xFF  GR, graphic characters (right half)
 * The 7-bit forms (ESC 0x40-0x5F for C1, ESC 0x5B for CSI) are accepted as well and
 * normalized, so the terminal sees one kind of token for both.
 *
 * Spec references: docs/cept-reference.md sections 1.2 (data structure), 2 (code
 * structure) and 3.9 (US-introduced units).
 */

/** @typedef {import('./types').Token} Token */

/** Unit Separator. Starts every positioning command and every non-text unit. */
export const US = 0x1f;
/** Escape. Starts character set designations, shifts and 7-bit control functions. */
export const ESC = 0x1b;
/** Repeat the last character. One parameter byte follows. */
export const RPT = 0x12;
/** Control Sequence Introducer, 8-bit form. */
export const CSI = 0x9b;

/**
 * The tokenizer has two modes, mirroring how decoders read the stream:
 *
 * - 'alpha': normal page content (characters and control functions).
 * - 'skip': we are past a non-text unit (custom characters, colors, format, ...).
 *   The spec says a unit ends at the next US. Decoders ignore anything else until then;
 *   XCept's comment puts it as "Any remaining data (errors) after all other VPDE's has to
 *   be skipped". Text output resumes only with US row col (APA) or US 0x2F (reset).
 *
 * @typedef {'alpha' | 'skip'} Mode
 */

/**
 * Split a byte stream into tokens.
 *
 * Every byte of the input belongs to exactly one token, so the concatenation of all
 * token byte ranges reproduces the input. The byte view relies on this.
 *
 * @param {Uint8Array | number[]} bytes
 * @returns {Token[]}
 */
export function tokenize(bytes) {
  /** @type {Token[]} */
  const tokens = [];
  /** @type {Mode} */
  let mode = 'alpha';
  let i = 0;
  const n = bytes.length;

  while (i < n) {
    const start = i;
    const b = bytes[i];

    if (mode === 'skip' && b !== US) {
      while (i < n && bytes[i] !== US) {
        i++;
      }
      tokens.push({ kind: 'ignored', reason: 'after-unit', offset: start, length: i - start });
      continue;
    }

    if (b === US) {
      const result = readUnit(bytes, i);
      tokens.push(result.token);
      i = result.next;
      mode = result.mode;
      continue;
    }

    if (b === ESC) {
      const token = readEsc(bytes, i);
      tokens.push(token);
      i += token.length;
      continue;
    }

    if (b === RPT) {
      if (i + 1 >= n) {
        tokens.push({ kind: 'ignored', reason: 'truncated', offset: start, length: 1 });
        i++;
        continue;
      }
      const p = bytes[i + 1];
      // The count is carried in the low 6 bits of a byte from columns 4-7, so it stays
      // printable on 7-bit lines.
      if (p < 0x40 || p > 0x7f) {
        tokens.push({ kind: 'ignored', reason: 'bad-parameter', offset: start, length: 1 });
        i++;
        continue;
      }
      tokens.push({ kind: 'repeat', count: p & 0x3f, offset: start, length: 2 });
      i += 2;
      continue;
    }

    if (b < 0x20) {
      tokens.push({ kind: 'c0', code: b, offset: start, length: 1 });
      i++;
      continue;
    }

    if (b === CSI) {
      const token = readCsi(bytes, i, i + 1, false);
      tokens.push(token);
      i += token.length;
      continue;
    }

    if (b >= 0x80 && b <= 0x9f) {
      tokens.push({ kind: 'c1', code: b, sevenBit: false, offset: start, length: 1 });
      i++;
      continue;
    }

    tokens.push({ kind: 'char', byte: b, offset: start, length: 1 });
    i++;
  }

  return tokens;
}

/**
 * Read an ESC sequence starting at `start`.
 *
 * The general shape (ISO 2022) is ESC, any number of intermediate bytes 0x20-0x2F, one
 * final byte 0x30-0x7E. Classification afterwards is purely by fixed byte values, which is
 * still syntax: what a designation means for the screen is decided by the terminal.
 *
 * @param {Uint8Array | number[]} bytes
 * @param {number} start index of the ESC byte
 * @returns {Token}
 */
function readEsc(bytes, start) {
  let i = start + 1;
  /** @type {number[]} */
  const intermediates = [];
  while (i < bytes.length && bytes[i] >= 0x20 && bytes[i] <= 0x2f) {
    intermediates.push(bytes[i]);
    i++;
  }
  if (i >= bytes.length) {
    return { kind: 'ignored', reason: 'truncated', offset: start, length: i - start };
  }
  const final = bytes[i];
  if (final < 0x30 || final > 0x7e) {
    // Not a valid final byte. Decoders drop the ESC and read on, so only the bytes up to
    // here are consumed and the offending byte is tokenized normally.
    return { kind: 'ignored', reason: 'bad-parameter', offset: start, length: i - start };
  }
  const length = i + 1 - start;

  if (intermediates.length === 0) {
    if (final === 0x5b) {
      return readCsi(bytes, start, i + 1, true);
    }
    if (final >= 0x40 && final <= 0x5f) {
      // 7-bit form of a C1 control: ESC Fe stands for byte 0x80 + (Fe - 0x40).
      return { kind: 'c1', code: final + 0x40, sevenBit: true, offset: start, length };
    }
    if (final === 0x6e || final === 0x6f) {
      return { kind: 'shift', register: final === 0x6e ? 2 : 3, area: 'GL', offset: start, length };
    }
    if (final >= 0x7c && final <= 0x7e) {
      // LS3R = 0x7C, LS2R = 0x7D, LS1R = 0x7E
      return { kind: 'shift', register: 0x7f - final, area: 'GR', offset: start, length };
    }
    if (final >= 0x35 && final <= 0x3f) {
      return { kind: 'device', final, offset: start, length };
    }
  }

  const i0 = intermediates[0];

  if (intermediates.length === 1 && i0 === 0x22 && (final === 0x40 || final === 0x41)) {
    return { kind: 'c1select', mode: final === 0x40 ? 'serial' : 'parallel', offset: start, length };
  }

  if (intermediates.length === 2 && i0 === 0x23 && (intermediates[1] === 0x20 || intermediates[1] === 0x21)) {
    // The attribute byte is the parallel C1 function in its 7-bit column 4-5 form.
    if (final >= 0x40 && final <= 0x5f) {
      return {
        kind: 'fullattr',
        scope: intermediates[1] === 0x20 ? 'screen' : 'row',
        code: final + 0x40,
        offset: start,
        length,
      };
    }
  }

  if (i0 !== undefined && i0 >= 0x28 && i0 <= 0x2f) {
    const register = (i0 - 0x28) & 3;
    const repertory = i0 >= 0x2c ? 2 : 1;
    if (intermediates.length === 1 && repertory === 1) {
      return { kind: 'designate', register, set: setForFinal(final), final, offset: start, length };
    }
    if (intermediates.length === 2 && intermediates[1] === 0x20) {
      // Not registered with ISO, so a DRCS is designated with the extra 0x20 byte.
      return { kind: 'designate', register, set: 'drcs', repertory, final, offset: start, length };
    }
    if (intermediates.length === 2 && intermediates[1] === 0x21 && final === 0x40 && repertory === 1) {
      return { kind: 'designate', register, set: 'greek', final, offset: start, length };
    }
  }

  return { kind: 'esc', intermediates, final, offset: start, length };
}

/**
 * Final bytes of the registered sets that a designation can load (ETS 300 072 P1 3.4.3).
 *
 * @param {number} final
 * @returns {import('./types').DesignateToken['set']}
 */
function setForFinal(final) {
  switch (final) {
    case 0x40: return 'primary';
    case 0x62: return 'supplementary';
    case 0x63: return 'mosaic2';
    case 0x64: return 'mosaic3';
    default: return 'unknown';
  }
}

/**
 * Read a control sequence: parameters 0x30-0x3F, intermediates 0x20-0x2F, one final byte
 * 0x40-0x7E.
 *
 * @param {Uint8Array | number[]} bytes
 * @param {number} start index of the CSI byte (or of ESC for the 7-bit form)
 * @param {number} from index of the first byte after the introducer
 * @param {boolean} sevenBit
 * @returns {Token}
 */
function readCsi(bytes, start, from, sevenBit) {
  let i = from;
  /** @type {number[]} */
  const paramBytes = [];
  /** @type {number[]} */
  const intermediates = [];
  while (i < bytes.length && bytes[i] >= 0x30 && bytes[i] <= 0x3f) {
    paramBytes.push(bytes[i]);
    i++;
  }
  while (i < bytes.length && bytes[i] >= 0x20 && bytes[i] <= 0x2f) {
    intermediates.push(bytes[i]);
    i++;
  }
  if (i >= bytes.length) {
    return { kind: 'ignored', reason: 'truncated', offset: start, length: i - start };
  }
  const final = bytes[i];
  if (final < 0x40 || final > 0x7e) {
    return { kind: 'ignored', reason: 'bad-parameter', offset: start, length: i - start };
  }
  return {
    kind: 'csi',
    paramBytes,
    params: parseParams(paramBytes),
    intermediates,
    final,
    sevenBit,
    offset: start,
    length: i + 1 - start,
  };
}

/**
 * CSI parameters are decimal digits 0x30-0x39 separated by ';' (0x3B).
 *
 * @param {number[]} paramBytes
 * @returns {(number | null)[]}
 */
function parseParams(paramBytes) {
  if (paramBytes.length === 0) {
    return [];
  }
  /** @type {(number | null)[]} */
  const params = [];
  let current = '';
  for (const p of paramBytes) {
    if (p === 0x3b) {
      params.push(current === '' ? null : Number(current));
      current = '';
    } else if (p >= 0x30 && p <= 0x39) {
      current += String.fromCharCode(p);
    } else {
      // 0x3A, 0x3C-0x3F are private parameter bytes, not used by CEPT.
      current += '?';
    }
  }
  params.push(current === '' ? null : (/^\d+$/.test(current) ? Number(current) : null));
  return params;
}

/**
 * Read a unit introduced by US.
 *
 * @param {Uint8Array | number[]} bytes
 * @param {number} start index of the US byte
 * @returns {{token: Token, next: number, mode: Mode}}
 */
function readUnit(bytes, start) {
  const n = bytes.length;
  if (start + 1 >= n) {
    return { token: { kind: 'ignored', reason: 'truncated', offset: start, length: 1 }, next: start + 1, mode: 'alpha' };
  }
  const y = bytes[start + 1];

  if (y >= 0x40 && y <= 0x7f) {
    // Active Position Addressing: US row col, both in the low 6 bits of a column 4-7 byte.
    if (start + 2 >= n) {
      return { token: { kind: 'ignored', reason: 'truncated', offset: start, length: 2 }, next: start + 2, mode: 'alpha' };
    }
    const x = bytes[start + 2];
    if (x < 0x40 || x > 0x7f) {
      return { token: { kind: 'ignored', reason: 'bad-parameter', offset: start, length: 2 }, next: start + 2, mode: 'alpha' };
    }
    return {
      token: { kind: 'apa', row: y & 0x3f, col: x & 0x3f, offset: start, length: 3 },
      next: start + 3,
      mode: 'alpha',
    };
  }

  if (y === 0x2f) {
    return readReset(bytes, start);
  }

  if (y === 0x2d) {
    return readFormat(bytes, start);
  }

  if (y === 0x3f) {
    return readTransparent(bytes, start);
  }

  if (y >= 0x20 && y <= 0x3e) {
    // Custom characters, colors, timing, TFI, geometric, photographic: the payload runs to
    // the next US. Its inner structure is interpreted by the terminal.
    let i = start + 2;
    while (i < n && bytes[i] !== US) {
      i++;
    }
    return {
      token: { kind: 'unit', vpce: y, payload: Array.from(bytes.slice(start + 2, i)), offset: start, length: i - start },
      next: i,
      mode: 'skip',
    };
  }

  // US followed by a control byte (0x00-0x1F) or a C1/GR byte is meaningless. Treat the US
  // alone as bad and let the following byte be read normally.
  return { token: { kind: 'ignored', reason: 'bad-parameter', offset: start, length: 1 }, next: start + 1, mode: 'alpha' };
}

/**
 * US 0x2F op [row]: resets and service break (ETS 300 072 Part 8).
 * After a reset the stream continues as page content.
 *
 * @param {Uint8Array | number[]} bytes
 * @param {number} start
 * @returns {{token: Token, next: number, mode: Mode}}
 */
function readReset(bytes, start) {
  const n = bytes.length;
  if (start + 2 >= n) {
    return { token: { kind: 'ignored', reason: 'truncated', offset: start, length: n - start }, next: n, mode: 'alpha' };
  }
  const op = bytes[start + 2];
  if (op === 0x40 || op === 0x45) {
    if (start + 3 >= n) {
      return { token: { kind: 'ignored', reason: 'truncated', offset: start, length: n - start }, next: n, mode: 'alpha' };
    }
    const r = bytes[start + 3];
    if (r < 0x40 || r > 0x7f) {
      return { token: { kind: 'ignored', reason: 'bad-parameter', offset: start, length: 3 }, next: start + 3, mode: 'alpha' };
    }
    return { token: { kind: 'reset', op, row: r & 0x3f, offset: start, length: 4 }, next: start + 4, mode: 'alpha' };
  }
  if (op >= 0x40 && op <= 0x4f) {
    return { token: { kind: 'reset', op, offset: start, length: 3 }, next: start + 3, mode: 'alpha' };
  }
  return { token: { kind: 'ignored', reason: 'bad-parameter', offset: start, length: 2 }, next: start + 2, mode: 'alpha' };
}

/**
 * US 0x2D [Y] [VC]: Define FORMAT (ETS 300 072 Part 6).
 *
 * Y = 0x41..0x4E selects a format, 0x4F introduces an explicit size as two decimal numbers
 * each ended by ';'. VC = 0x70 / 0x71 switches wraparound on / off.
 * Format is a non-text unit: what follows until the next US is skipped.
 *
 * @param {Uint8Array | number[]} bytes
 * @param {number} start
 * @returns {{token: Token, next: number, mode: Mode}}
 */
function readFormat(bytes, start) {
  const n = bytes.length;
  let i = start + 2;
  /** @type {import('./types').FormatToken} */
  const token = { kind: 'format', offset: start, length: 0 };
  if (i < n && bytes[i] >= 0x41 && bytes[i] <= 0x4f) {
    token.y = bytes[i];
    i++;
    if (token.y === 0x4f) {
      /** @type {number[]} */
      const numbers = [];
      for (let k = 0; k < 2; k++) {
        let digits = '';
        while (i < n && bytes[i] >= 0x30 && bytes[i] <= 0x39) {
          digits += String.fromCharCode(bytes[i]);
          i++;
        }
        if (i < n && bytes[i] === 0x3b) {
          i++;
        }
        numbers.push(digits === '' ? 0 : Number(digits));
      }
      token.columns = numbers[0];
      token.rows = numbers[1];
    }
  }
  if (i < n && (bytes[i] === 0x70 || bytes[i] === 0x71)) {
    token.wrap = bytes[i] === 0x70;
    i++;
  }
  token.length = i - start;
  return { token, next: i, mode: 'skip' };
}

/**
 * US 0x3F N data: transparent data (ETS 300 074). A natural US inside the data is sent
 * twice, so the unit only ends at a single US (or after N bytes when N is 1-254).
 *
 * @param {Uint8Array | number[]} bytes
 * @param {number} start
 * @returns {{token: Token, next: number, mode: Mode}}
 */
function readTransparent(bytes, start) {
  const n = bytes.length;
  let i = start + 2;
  /** @type {number[]} */
  const payload = [];
  const count = i < n ? bytes[i] : 0;
  if (i < n) {
    payload.push(count);
    i++;
  }
  let data = 0;
  while (i < n) {
    if (count > 0 && count < 255 && data >= count) {
      break;
    }
    if (bytes[i] === US) {
      if (i + 1 < n && bytes[i + 1] === US) {
        payload.push(US);
        i += 2;
        data++;
        continue;
      }
      break;
    }
    payload.push(bytes[i]);
    i++;
    data++;
  }
  return { token: { kind: 'unit', vpce: 0x3f, payload, offset: start, length: i - start }, next: i, mode: 'skip' };
}
