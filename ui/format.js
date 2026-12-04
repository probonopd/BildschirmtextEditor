/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/** @file Text helpers shared by the panels. */

/** @typedef {import('../core/types').Token} Token */
/** @typedef {import('../core/types').Glyph} Glyph */
/** @typedef {import('../core/types').Rgb} Rgb */

/** @param {number} n */
export function hex2(n) {
  return n.toString(16).toUpperCase().padStart(2, '0');
}

/**
 * @param {ArrayLike<number>} bytes
 * @param {number} [max]
 */
export function hexBytes(bytes, max = Infinity) {
  const parts = [];
  for (let i = 0; i < bytes.length && i < max; i++) {
    parts.push(hex2(bytes[i]));
  }
  return parts.join(' ') + (bytes.length > max ? ' ...' : '');
}

/** @param {Rgb} rgb */
export function rgbCss(rgb) {
  return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}

/** @param {Rgb} rgb */
export function rgbHex(rgb) {
  return '#' + rgb.map((v) => hex2(v)).join('').toLowerCase();
}

/** @type {Record<string, string>} */
export const CHARSET_NAMES = {
  primary: 'Primary set (G0)',
  mosaic2: 'Mosaic set 2 (block mosaics)',
  supplementary: 'Supplementary set (G2)',
  mosaic3: 'Mosaic set 3 (G3)',
  drcs: 'DRCS (downloaded)',
  greek: 'Greek',
  unknown: 'Unknown set',
};

/** @type {Record<string, string>} */
export const CATEGORY_NAMES = {
  cursor: 'Cursor',
  charset: 'Character sets',
  attribute: 'Attributes',
  color: 'Color',
  format: 'Format',
  reset: 'Reset',
  drcs: 'DRCS',
  definition: 'Definition',
  device: 'Device',
  protocol: 'Protocol',
  text: 'Text',
  other: 'Other',
};

/**
 * @param {Glyph} g
 * @returns {string}
 */
export function describeGlyph(g) {
  let text = `${CHARSET_NAMES[g.set] ?? g.set}, code 0x${hex2(g.code)}`;
  if (g.set === 'primary' && g.code >= 0x20 && g.code < 0x7f) {
    text += ` "${String.fromCharCode(g.code)}"`;
  }
  if (g.diacritic) {
    text += ` + diacritic 0x${hex2(g.diacritic)}`;
  }
  if (g.drcs) {
    text += ` (set ${g.drcs})`;
  }
  return text;
}

/**
 * Parameters worth showing next to a token's name.
 * @param {Token} t
 * @returns {string}
 */
export function detail(t) {
  switch (t.kind) {
    case 'apa': return `row ${t.row}, col ${t.col}`;
    case 'repeat': return `x ${t.count}`;
    case 'csi': return t.params.map((p) => (p === null ? '' : String(p))).join(';');
    case 'designate': return `G${t.register} = ${t.set}`;
    case 'shift': return `G${t.register} into ${t.area}`;
    case 'c1select': return t.mode;
    case 'fullattr': return t.scope;
    case 'reset': return t.row ? `row ${t.row}` : '';
    case 'unit': return `${t.payload.length} byte${t.payload.length === 1 ? '' : 's'}`;
    case 'format': return t.columns ? `${t.columns} x ${t.rows}` : '';
    default: return '';
  }
}

/**
 * Names the role of each byte of a token, for the explain panel.
 * @param {Token} t
 * @returns {string[]} one label per byte
 */
export function byteRoles(t) {
  /** @type {string[]} */
  const roles = [];
  const n = t.length;
  switch (t.kind) {
    case 'char':
      roles.push(t.byte >= 0xa0 ? 'graphic byte (GR)' : 'graphic byte (GL)');
      break;
    case 'c0':
      roles.push('C0 control');
      break;
    case 'repeat':
      roles.push('RPT', `count ${t.count} (byte - 0x40)`);
      break;
    case 'c1':
      roles.push(...(t.sevenBit ? ['ESC (7-bit form)', 'C1 code (0x40-0x5F = 0x80-0x9F)'] : ['C1 control (8-bit form)']));
      break;
    case 'csi':
      roles.push(...(t.sevenBit ? ['ESC', 'CSI ('] : ['CSI (8-bit form)']));
      for (const p of t.paramBytes) {
        roles.push(p === 0x3b ? 'parameter separator' : 'parameter digit');
      }
      for (let i = 0; i < t.intermediates.length; i++) {
        roles.push('intermediate');
      }
      roles.push('final byte: the function');
      break;
    case 'apa':
      roles.push('US', `row ${t.row} (byte - 0x40)`, `column ${t.col} (byte - 0x40)`);
      break;
    case 'unit':
      roles.push('US', 'unit type (VPCE)');
      break;
    case 'reset':
      roles.push('US', '0x2F: reset', 'operation');
      if (t.row !== undefined) {
        roles.push(`row ${t.row}`);
      }
      break;
    case 'format':
      roles.push('US', '0x2D: define FORMAT');
      break;
    case 'designate':
      roles.push('ESC', 'register / set selector');
      break;
    case 'shift':
    case 'c1select':
    case 'fullattr':
    case 'device':
    case 'esc':
      roles.push('ESC');
      break;
    default:
      break;
  }
  while (roles.length < n) {
    roles.push(t.kind === 'unit' ? 'unit data' : 'parameter / final');
  }
  return roles.slice(0, n);
}
