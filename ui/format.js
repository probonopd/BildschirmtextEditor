/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/** @file Text helpers shared by the panels. */

import { t, pick, getLang } from './i18n.js';
import { glyphsToText } from '../core/text.js';
import { drawnGlyph, isTextGlyph } from './text-run.js';

/** @typedef {import('../core/types').Token} Token */
/** @typedef {import('../core/types').Glyph} Glyph */
/** @typedef {import('../core/types').Rgb} Rgb */
/** @typedef {import('./model.js').Doc} Doc */
/** @typedef {import('../core/catalog.js').CatalogEntry} CatalogEntry */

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

/**
 * Read a color typed as #rgb or #rrggbb. Btx color definitions have 4 bits per channel, so
 * every channel snaps to the nearest of the 16 levels (multiples of 17) the page can hold.
 *
 * @param {string} text
 * @returns {Rgb | null} null when the text is not a hex color
 */
export function parseRgbHex(text) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text.trim());
  if (!m) {
    return null;
  }
  const digits = m[1].length === 3 ? [...m[1]].map((d) => d + d) : m[1].match(/../g) ?? [];
  return /** @type {Rgb} */ (digits.map((d) => Math.round(parseInt(d, 16) / 17) * 17));
}

/** Character set ids as the decoder reports them. */
export const CHARSET_IDS = ['primary', 'mosaic2', 'supplementary', 'mosaic3', 'drcs', 'greek', 'unknown'];

/** Catalog categories (core/catalog.js). */
export const CATEGORY_IDS = ['cursor', 'charset', 'attribute', 'color', 'format', 'reset', 'drcs', 'definition', 'device', 'protocol', 'text', 'other'];

/** Every note code core/terminal.js can put into a trace; the viewer needs a text for each. */
export const NOTE_CODES = [
  'service-break-ended', 'repeat-without-character', 'unknown-set', 'diacritic-dropped', 'double-height-top-row',
  'double-width-last-column', 'protected', 'not-a-full-attribute', 'bad-scroll-area', 'csi-no-effect',
  'no-service-break', 'unknown-reset', 'format-unsupported', 'unit-not-displayed', 'drcs-runlength-unsupported',
  'drcs-extended-header-unsupported', 'drcs-bad-byte', 'color-entry-fixed',
];

export const SIZE_IDS = ['normal', 'dh', 'dw', 'ds'];
export const FLASH_IDS = ['steady', 'normal', 'inverted', 'reduced', 'fast1', 'fast2', 'fast3'];

/**
 * The tables are built when the module loads: switching the language reloads the page, so
 * they never go stale.
 * @param {string[]} ids
 * @param {string} prefix
 * @returns {Record<string, string>}
 */
function names(ids, prefix) {
  return Object.fromEntries(ids.map((id) => [id, t(`${prefix}.${id}`)]));
}

export const CHARSET_NAMES = names(CHARSET_IDS, 'viewer.charset');
const GLYPH_SET_NAMES = names(CHARSET_IDS, 'viewer.glyphSet');
// "other" is stored as "rest": the key suffix .other is reserved for plural variants (ui/i18n.js).
export const CATEGORY_NAMES = Object.fromEntries(CATEGORY_IDS.map((id) => [id, t(`viewer.category.${id === 'other' ? 'rest' : id}`)]));

/** @param {string} text decoder note code (NOTE_CODES) */
export function noteText(text) {
  return t(`viewer.note.${text}`);
}

/** @param {string} size Size from core/types.d.ts */
export function sizeName(size) {
  return t(`viewer.size.${size}`);
}

/** @param {string} flash Flash from core/types.d.ts */
export function flashName(flash) {
  return t(`viewer.flash.${flash}`);
}

/** @param {string} mode 'serial' or 'parallel' */
export function modeName(mode) {
  return t(`viewer.mode.${mode}`);
}

/** @param {boolean} on */
export function onOff(on) {
  return t(on ? 'viewer.on' : 'viewer.off');
}

/**
 * Name of one of the eight default colors; later map entries are free definitions and have none.
 * @param {number} index color map index
 * @returns {string}
 */
export function colorName(index) {
  return index >= 0 && index < 8 ? t(`viewer.color.${index}`) : '';
}

/**
 * @param {number} value
 * @param {number} digits fraction digits
 * @returns {string} with the decimal separator of the language
 */
export function formatNumber(value, digits) {
  return value.toLocaleString(getLang(), { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/**
 * "N bytes, M tokens, s at 1200 bit/s" for the header of the byte view.
 * @param {number} bytes
 * @param {number} tokens
 */
export function byteSummary(bytes, tokens) {
  // 10 bits per byte: start, 8 data, stop bit on the 1200 baud downlink.
  return t('viewer.summary', { bytes: t('viewer.bytes', { count: bytes }), tokens: t('viewer.tokens', { count: tokens }), seconds: formatNumber((bytes * 10) / 1200, 1) });
}

/** @param {number} row 0-based @param {number} [col] 0-based */
export function positionText(row, col) {
  return col === undefined ? t('viewer.position.row', { row: row + 1 }) : t('viewer.position.cell', { row: row + 1, col: col + 1 });
}

/**
 * A glyph that is no text, in a few words: the set and the code, e.g. "Mosaic 0x35".
 *
 * @param {Glyph} g
 * @returns {string}
 */
export function glyphLabel(g) {
  return t('viewer.glyph.label', { set: GLYPH_SET_NAMES[g.set] ?? g.set, code: hex2(g.code) });
}

/**
 * @param {Glyph} g
 * @returns {string}
 */
export function describeGlyph(g) {
  let text = t('viewer.glyph.code', { set: CHARSET_NAMES[g.set] ?? g.set, code: hex2(g.code) });
  if (isTextGlyph(g)) {
    text += ` "${glyphsToText([g])}"`;
  }
  if (g.diacritic) {
    text += t('viewer.glyph.diacritic', { code: hex2(g.diacritic) });
  }
  if (g.drcs) {
    text += t('viewer.glyph.drcsSet', { set: g.drcs });
  }
  return text;
}

/**
 * The name of a token's catalog entry, corrected where the entry cannot know: a designation
 * names the register it loads, and a graphic character that is not from the primary set is
 * named after what it drew, not after the byte's primary meaning (0x7F is not DEL after a shift).
 *
 * @param {CatalogEntry} entry
 * @param {Token} tok
 * @param {Doc} [doc]
 * @param {number} [index]
 * @returns {string}
 */
export function entryName(entry, tok, doc, index) {
  const name = pick(entry.name);
  if (tok.kind === 'designate') {
    return name.replace(/\(G[0-3]\)/, `(G${tok.register})`);
  }
  if (tok.kind === 'char' && doc && index !== undefined) {
    const g = drawnGlyph(doc, index);
    if (g && g.set !== 'primary') {
      return glyphLabel(g);
    }
  }
  return name;
}

/**
 * What the repeat token at `index` repeats: the glyph the token before it that drew a cell
 * left there.
 *
 * @param {Doc} doc
 * @param {number} index
 * @returns {string} '' when nothing is known
 */
function repeatedWhat(doc, index) {
  for (let k = index - 1; k >= 0; k--) {
    if (doc.tokens[k].kind !== 'repeat' && (doc.traces[k]?.cells.length ?? 0) > 0) {
      const g = drawnGlyph(doc, k);
      if (!g) {
        return '';
      }
      return isTextGlyph(g) ? `"${glyphsToText([g])}"` : glyphLabel(g);
    }
  }
  return '';
}

/**
 * Parameters worth showing next to a token's name.
 * @param {Token} tok
 * @param {Doc} [doc] with `index`, lets a repeat name what it repeats
 * @param {number} [index]
 * @returns {string}
 */
export function detail(tok, doc, index) {
  switch (tok.kind) {
    case 'apa': return t('viewer.detail.apa', { row: tok.row, col: tok.col });
    case 'repeat': {
      const what = doc && index !== undefined ? repeatedWhat(doc, index) : '';
      return what ? t('viewer.detail.repeatOf', { count: tok.count, what }) : t('viewer.detail.repeat', { count: tok.count });
    }
    case 'csi': return tok.params.map((p) => (p === null ? '' : String(p))).join(';');
    case 'designate': return `G${tok.register} = ${tok.set}`;
    case 'shift': return t('viewer.detail.shift', { register: tok.register, area: tok.area });
    case 'c1select': return modeName(tok.mode);
    case 'fullattr': return t(`viewer.scope.${tok.scope}`);
    case 'reset': return tok.row ? t('viewer.detail.resetRow', { row: tok.row }) : '';
    case 'unit': return t('viewer.bytes', { count: tok.payload.length });
    case 'format': return tok.columns ? `${tok.columns} x ${tok.rows}` : '';
    default: return '';
  }
}

/**
 * Names the role of each byte of a token, for the explain panel.
 * @param {Token} tok
 * @returns {string[]} one label per byte
 */
export function byteRoles(tok) {
  /** @type {string[]} */
  const roles = [];
  const n = tok.length;
  switch (tok.kind) {
    case 'char':
      roles.push(t(tok.byte >= 0xa0 ? 'viewer.role.graphicGr' : 'viewer.role.graphicGl'));
      break;
    case 'c0':
      roles.push(t('viewer.role.c0'));
      break;
    case 'repeat':
      roles.push('RPT', t('viewer.role.repeatCount', { count: tok.count }));
      break;
    case 'c1':
      roles.push(...(tok.sevenBit ? [t('viewer.role.escSevenBit'), t('viewer.role.c1Code')] : [t('viewer.role.c1EightBit')]));
      break;
    case 'csi':
      roles.push(...(tok.sevenBit ? ['ESC', 'CSI'] : [t('viewer.role.csiEightBit')]));
      for (const p of tok.paramBytes) {
        roles.push(t(p === 0x3b ? 'viewer.role.paramSeparator' : 'viewer.role.paramDigit'));
      }
      for (let i = 0; i < tok.intermediates.length; i++) {
        roles.push(t('viewer.role.intermediate'));
      }
      roles.push(t('viewer.role.finalFunction'));
      break;
    case 'apa':
      roles.push('US', t('viewer.role.apaRow', { row: tok.row }), t('viewer.role.apaCol', { col: tok.col }));
      break;
    case 'unit':
      roles.push('US', t('viewer.role.unitType'));
      break;
    case 'reset':
      roles.push('US', t('viewer.role.resetMarker'), t('viewer.role.operation'));
      if (tok.row !== undefined) {
        roles.push(t('viewer.detail.resetRow', { row: tok.row }));
      }
      break;
    case 'format':
      roles.push('US', t('viewer.role.formatMarker'));
      break;
    case 'designate':
      roles.push('ESC', t('viewer.role.designateSelector'));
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
    roles.push(t(tok.kind === 'unit' ? 'viewer.role.unitData' : 'viewer.role.paramFinal'));
  }
  return roles.slice(0, n);
}
