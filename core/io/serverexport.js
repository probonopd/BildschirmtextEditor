/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Export a project as the data directory of the bildschirmtext server.
 *
 * The server (server/neu-ulm.py in the corpus) finds a page by the longest directory name
 * under data/ that is a prefix of the page id; the rest of the id is the file name. For
 * the provider 7777 the page 77771b is data/7777/1b.*. Per page it reads
 *
 *   <rest>.cept  the page itself
 *   <rest>.meta  JSON: links (key -> page id), clear_screen, include, palette
 *   <name>.pal   JSON: palette ("#rrggbb" list) and start_color; named by meta.palette
 *   <name>.inc   custom characters (DRCS) sent before the page; named by meta.include
 *   a.glob       JSON merged over every .meta of the directory (publisher_name and
 *                publisher_color, which switch the header and footer lines on)
 *
 * The server writes the header into row 1 and the footer into row 24, and sends the clear
 * screen, palette and include before the page. The page content therefore comes from
 * encode().parts.content and always clears the screen first: the encoder writes only the
 * cells that differ from a blank screen, so it cannot draw over a previous page.
 *
 * The editor-only keys "title" and "notes" in .meta are ignored by the server and let the
 * importer restore page names.
 */

import { encode } from '../encoder.js';
import { defaultColorMap } from '../terminal.js';
import { validateProject, nextSubPage } from '../project.js';

/** @typedef {import('../types').Project} Project */
/** @typedef {import('../types').PageDocument} PageDocument */
/** @typedef {import('../types').ServerFile} ServerFile */

const encoder = new TextEncoder();

/**
 * @param {unknown} value
 * @returns {Uint8Array}
 */
function jsonBytes(value) {
  return encoder.encode(`${JSON.stringify(value, null, 2)}\n`);
}

/**
 * Colors 16-31 as "#rrggbb". A Btx palette entry has 4 bits per channel, so an entry is
 * written as the nibble repeated (0xA -> 0xAA); the server keeps the top nibble again.
 *
 * @param {{colorMap: import('../types').Rgb[]}} doc
 * @returns {string[]}
 */
function paletteOf(doc) {
  return doc.colorMap.slice(16, 32).map((rgb) =>
    `#${rgb.map((v) => {
      const nibble = Math.max(0, Math.min(15, Math.round(v / 17)));
      return (nibble * 17).toString(16).padStart(2, '0');
    }).join('')}`);
}

const DEFAULT_PALETTE = paletteOf({ colorMap: defaultColorMap() });

/**
 * @param {PageDocument} doc
 * @returns {boolean} whether any cell, row or the screen uses a color of entries 16-31
 */
function usesRedefinableColors(doc) {
  const high = (/** @type {number | null} */ c) => c !== null && c >= 16 && c <= 31;
  return high(doc.screenBg) || doc.rowBg.some(high) || doc.cells.some((row) => row.some((c) => high(c.attr.fg) || high(c.attr.bg)));
}

/**
 * @param {Uint8Array[]} parts
 * @returns {Uint8Array}
 */
function concat(parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

/**
 * The files of the project, sorted by path. Throws if the project has errors
 * (validateProject) or a page that cannot be encoded: a half-working export would only
 * show up later as a page the server cannot serve.
 *
 * @param {Project} project
 * @returns {ServerFile[]}
 */
export function exportProject(project) {
  const errors = validateProject(project).filter((i) => i.severity === 'error');
  if (errors.length > 0) {
    throw new Error(`The project cannot be exported: ${errors.map((e) => e.message).join(' ')}`);
  }

  const dir = `data/${project.base}/`;
  /** @type {ServerFile[]} */
  const files = [];
  /** @type {Map<string, string>} content key -> shared file name */
  const palettes = new Map();
  /** @type {Map<string, string>} */
  const includes = new Map();

  const ids = Object.keys(project.pages).sort();
  const palettePages = new Set(ids.filter((id) => paletteOf(project.pages[id].doc).join() !== DEFAULT_PALETTE.join()));

  for (const id of ids) {
    const { title, doc } = project.pages[id];
    const rest = id.slice(project.base.length);
    const { parts } = encode(doc);

    /** @type {Record<string, unknown>} */
    const meta = { title };
    if (doc.meta.notes) {
      meta.notes = doc.meta.notes;
    }
    meta.clear_screen = doc.meta.clearScreen !== false;

    // A page that uses colors 16-31 without defining them would show whatever the previous
    // page left there, so in a project with custom palettes it gets the default one.
    const palette = paletteOf(doc);
    if (palettePages.has(id) || (palettePages.size > 0 && usesRedefinableColors(doc))) {
      const content = JSON.stringify({ palette, start_color: 16 });
      if (!palettes.has(content)) {
        const name = `p${palettes.size + 1}`;
        palettes.set(content, name);
        files.push({ path: `${dir}${name}.pal`, bytes: jsonBytes({ palette, start_color: 16 }) });
      }
      meta.palette = palettes.get(content);
    }

    // The lookup table for 4-color custom characters is not part of the .pal format, so it
    // travels in the .inc, in front of the characters.
    const dclutOnly = encode({ ...doc, colorMap: defaultColorMap() }).parts.colors;
    const inc = concat([dclutOnly, parts.drcs]);
    if (inc.length > 0) {
      const key = Array.from(inc).join(',');
      if (!includes.has(key)) {
        const name = `i${includes.size + 1}`;
        includes.set(key, name);
        files.push({ path: `${dir}${name}.inc`, bytes: inc });
      }
      meta.include = includes.get(key);
    }

    // With no '#' link the server would send the next sub-page anyway; writing it down
    // keeps the project and the data directory saying the same thing.
    const links = { ...doc.meta.links };
    const next = nextSubPage(id);
    if (next && project.pages[next] && !('#' in links)) {
      links['#'] = next;
    }
    meta.links = links;

    files.push({ path: `${dir}${rest}.meta`, bytes: jsonBytes(meta) });
    files.push({ path: `${dir}${rest}.cept`, bytes: parts.content });
  }

  files.push({
    path: `${dir}a.glob`,
    bytes: jsonBytes({ publisher_name: project.publisher.name, publisher_color: project.publisher.color }),
  });
  return files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}
