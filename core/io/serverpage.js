/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * Errors with a stable code and parameters, so a user interface can show them in its own
 * language while the English message stays the fallback for tools and logs.
 */
export class ServerPageError extends Error {
  /**
   * @param {string} code
   * @param {Record<string, string>} params
   * @param {string} message English text
   */
  constructor(code, params, message) {
    super(message);
    this.code = code;
    this.params = params;
  }
}

/**
 * @file The byte stream a bildschirmtext server sends for one stored page.
 *
 * A page set stores .cept (page content), .meta (links, flags), .pal (palette), .inc (DRCS
 * and colors) and a.glob (provider defaults) apart. The server glues them together in a
 * fixed order (create_page and create_preamble in server/neu-ulm.py of the corpus, without
 * the publisher header and footer lines). This module does the gluing on already loaded
 * contents, so it runs in browsers and in Node alike; reading files is the caller's job.
 */

const HIDE_CURSOR = [0x14];
const SERIAL_LIMITED_MODE = [0x1f, 0x2f, 0x43];
const CLEAR_SCREEN = [0x0c];
const PARALLEL_MODE = [0x1b, 0x22, 0x41];
const CURSOR_HOME = [0x1f, 0x41, 0x41];

/**
 * @typedef {object} ServerMeta
 * @property {string} [include] name of the .inc (or .cept) to prepend
 * @property {string} [palette] name of the .pal
 * @property {boolean} [clear_screen]
 * @property {boolean} [cls2] clear the screen again after the include
 * @property {boolean} [parallel_mode]
 * @property {Record<string, string>} [links]
 * @property {number} [publisher_color]
 */

/**
 * @typedef {object} PaletteFile
 * @property {string[]} palette "#rrggbb" or "#rgb" entries
 * @property {number} [start_color] first color map entry, default 16
 */

/**
 * Parses the JSON of a .meta, .glob or .pal file.
 *
 * Some files of the historic corpus carry trailing commas, which the original (Python,
 * lenient) server accepted. Unless `strict` is set those are tolerated; anything else
 * broken throws a SyntaxError that names the problem, because guessing at a page's meaning
 * would show something the server never sent.
 *
 * @param {string} text
 * @param {{strict?: boolean}} [opts]
 * @returns {any}
 */
export function parseMeta(text, opts = {}) {
  try {
    return JSON.parse(text);
  } catch (e) {
    if (opts.strict) {
      throw e;
    }
    const message = e instanceof Error ? e.message : String(e);
    try {
      return JSON.parse(text.replace(/,(\s*[}\]])/g, '$1'));
    } catch {
      // SyntaxError callers (tools) rely on stays the type; the code allows translation.
      throw Object.assign(new SyntaxError(`Invalid server metadata: ${message}`), { code: 'serverpage.metadata', params: { message } });
    }
  }
}

/**
 * Packs a palette into the CLUT definition sequence (server/cept.py define_palette).
 * @param {string[]} palette "#rrggbb" or "#rgb" entries
 * @param {number} [startColor]
 * @returns {number[]}
 */
export function definePalette(palette, startColor = 16) {
  const out = [0x1f, 0x26, 0x20, 0x1f, 0x26, 0x30 + Math.floor(startColor / 10), 0x30 + (startColor % 10)];
  for (const hex of palette) {
    let r;
    let g;
    let b;
    if (hex.length === 7) {
      r = parseInt(hex.slice(1, 3), 16);
      g = parseInt(hex.slice(3, 5), 16);
      b = parseInt(hex.slice(5, 7), 16);
    } else if (hex.length === 4) {
      r = parseInt(hex[1], 16) << 4;
      g = parseInt(hex[2], 16) << 4;
      b = parseInt(hex[3], 16) << 4;
    } else {
      throw new ServerPageError('serverpage.paletteColor', { color: hex }, `incorrect palette color "${hex}"`);
    }
    /** @param {number} v @param {number} n */
    const bit = (v, n) => (v >> n) & 1;
    out.push(0x40 | bit(r, 7) << 5 | bit(g, 7) << 4 | bit(b, 7) << 3 | bit(r, 6) << 2 | bit(g, 6) << 1 | bit(b, 6));
    out.push(0x40 | bit(r, 5) << 5 | bit(g, 5) << 4 | bit(b, 5) << 3 | bit(r, 4) << 2 | bit(g, 4) << 1 | bit(b, 4));
  }
  return out;
}

/**
 * @template T
 * @param {T | string | undefined | null} v already parsed data or the JSON text
 * @returns {T | undefined}
 */
function asObject(v) {
  if (v === undefined || v === null) {
    return undefined;
  }
  return typeof v === 'string' ? parseMeta(v) : v;
}

/**
 * Assembles the stream for a page from the contents of its files.
 *
 * @param {object} parts
 * @param {ServerMeta | string} parts.meta the page's .meta
 * @param {ServerMeta | string} [parts.glob] a.glob of the directory; overrides the page's own meta, as in the server
 * @param {PaletteFile | string} [parts.pal] the .pal that meta.palette names
 * @param {Uint8Array} [parts.include] the .inc (or .cept) that meta.include names
 * @param {Uint8Array} parts.cept the page's own .cept
 * @param {PaletteFile | string} [parts.includePal] a palette that belongs to the include and is
 *   defined after the page palette; the corpus never uses one, so this is only for editors
 *   that keep it apart from the page palette
 * @returns {Uint8Array}
 */
export function assembleServerPage(parts) {
  const meta = { ...asObject(parts.meta) };
  Object.assign(meta, asObject(parts.glob));

  /** @type {number[]} */
  const out = [...HIDE_CURSOR];
  if (meta.clear_screen) {
    out.push(...SERIAL_LIMITED_MODE, ...CLEAR_SCREEN);
  }
  if (meta.palette) {
    const pal = /** @type {PaletteFile | undefined} */ (asObject(parts.pal));
    if (!pal) {
      throw new ServerPageError('serverpage.missingPalette', { name: String(meta.palette) }, `The page names the palette "${meta.palette}" but no .pal file was supplied`);
    }
    out.push(...definePalette(pal.palette, pal.start_color ?? 16));
  }
  const includePal = /** @type {PaletteFile | undefined} */ (asObject(parts.includePal));
  if (includePal) {
    out.push(...definePalette(includePal.palette, includePal.start_color ?? 16));
  }
  if (meta.include) {
    if (!parts.include) {
      throw new ServerPageError('serverpage.missingInclude', { name: String(meta.include) }, `The page includes "${meta.include}" but no .inc file was supplied`);
    }
    // the palette definition has to be terminated by a 0x1f
    if (parts.include[0] !== 0x1f) {
      out.push(...CURSOR_HOME);
    }
    for (const b of parts.include) {
      out.push(b);
    }
  }
  if (meta.cls2) {
    out.push(...SERIAL_LIMITED_MODE, ...CLEAR_SCREEN);
  }
  if (meta.parallel_mode) {
    out.push(...PARALLEL_MODE);
  }
  for (const b of parts.cept) {
    out.push(b);
  }
  return Uint8Array.from(out);
}
