/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Render the map of the places of the Btx history to docs/images/history/map.png.
 *
 * Data: Natural Earth, "Admin 0 - Countries", scale 1:50m, public domain (no permission
 * needed, no attribution required; credited anyway). Fetched once into .cache/ (not git),
 * pinned to a release tag and checked against a SHA-256 so a changed file fails loudly.
 *
 *   https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/geojson/ne_50m_admin_0_countries.geojson
 *   https://www.naturalearthdata.com/about/terms-of-use/
 *
 * The picture is flat and blocky on purpose: sea blue, Germany yellow, the neighbors
 * green, dark borders, so that it survives the conversion to 40 x 15 Btx cells. The
 * numbers of the places are not drawn here; the page builder writes them as text cells
 * over the converted map (see tools/docs-to-btx/history-site.mjs).
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePng } from '../lib/png.mjs';
import { MAP, project } from './projection.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
export const NE_URL = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_50m_admin_0_countries.geojson';
export const NE_SHA256 = '3e458fc036ad0a66411f2c1e6cac49c5d7bfb81cb1123bc513b22511a2b7fdeb';
const CACHE = join(ROOT, '.cache/history/ne_50m_admin_0_countries.geojson');

const SEA = [0, 0, 170];
const LAND = [0, 150, 0];
const GERMANY = [255, 255, 0];
const BORDER = [0, 0, 0];

/** @returns {Promise<any>} */
async function loadCountries() {
  if (!existsSync(CACHE)) {
    mkdirSync(dirname(CACHE), { recursive: true });
    const res = await fetch(NE_URL);
    if (!res.ok) {
      throw new Error(`Natural Earth download failed: ${res.status} ${NE_URL}`);
    }
    writeFileSync(CACHE, Buffer.from(await res.arrayBuffer()));
  }
  const bytes = readFileSync(CACHE);
  const sum = createHash('sha256').update(bytes).digest('hex');
  if (sum !== NE_SHA256) {
    throw new Error(`${CACHE} has SHA-256 ${sum}, expected ${NE_SHA256}; delete it and fetch again or update the pin deliberately.`);
  }
  return JSON.parse(bytes.toString('utf8'));
}

/**
 * Even-odd scanline fill of rings (arrays of [lon, lat]).
 *
 * @param {Uint8Array} px
 * @param {number[][][]} rings
 * @param {number[]} color
 */
function fill(px, rings, color) {
  const pts = rings.map((r) => r.map(([lon, lat]) => project(lat, lon)));
  for (let y = 0; y < MAP.height; y++) {
    const yy = y + 0.5;
    /** @type {number[]} */
    const xs = [];
    for (const ring of pts) {
      for (let i = 0; i < ring.length - 1; i++) {
        const a = ring[i];
        const b = ring[i + 1];
        if ((a.y <= yy && b.y > yy) || (b.y <= yy && a.y > yy)) {
          xs.push(a.x + ((yy - a.y) / (b.y - a.y)) * (b.x - a.x));
        }
      }
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const from = Math.max(0, Math.round(xs[k]));
      const to = Math.min(MAP.width, Math.round(xs[k + 1]));
      for (let x = from; x < to; x++) {
        px.set([...color, 255], (y * MAP.width + x) * 4);
      }
    }
  }
}

/**
 * A line of about `w` pixels, by stamping squares along it.
 *
 * @param {Uint8Array} px
 * @param {{x: number, y: number}[]} line
 * @param {number[]} color
 * @param {number} w
 */
function stroke(px, line, color, w) {
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i];
    const b = line[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y)));
    for (let s = 0; s <= n; s++) {
      const x = Math.round(a.x + ((b.x - a.x) * s) / n);
      const y = Math.round(a.y + ((b.y - a.y) * s) / n);
      for (let dy = 0; dy < w; dy++) {
        for (let dx = 0; dx < w; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < MAP.width && yy < MAP.height) {
            px.set([...color, 255], (yy * MAP.width + xx) * 4);
          }
        }
      }
    }
  }
}

/** @returns {Promise<Uint8Array>} PNG bytes */
export async function renderMap() {
  const data = await loadCountries();
  const px = new Uint8Array(MAP.width * MAP.height * 4);
  for (let i = 0; i < MAP.width * MAP.height; i++) {
    px.set([...SEA, 255], i * 4);
  }
  /** @type {{iso: string, polys: number[][][][]}[]} */
  const countries = [];
  for (const f of data.features) {
    const g = f.geometry;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    // Only what can touch the picture, so the run stays fast.
    const near = polys.filter((/** @type {number[][][]} */ p) => p[0].some(([lon, lat]) => lon > MAP.lon0 - 2 && lon < MAP.lon1 + 2 && lat > MAP.lat0 - 2 && lat < MAP.lat1 + 2));
    if (near.length > 0) {
      countries.push({ iso: f.properties.ADM0_A3, polys: near });
    }
  }
  countries.sort((a, b) => (a.iso < b.iso ? -1 : 1));
  for (const c of countries) {
    for (const poly of c.polys) {
      fill(px, poly, c.iso === 'DEU' ? GERMANY : LAND);
    }
  }
  for (const c of countries) {
    for (const poly of c.polys) {
      for (const ring of poly) {
        stroke(px, ring.map(([lon, lat]) => project(lat, lon)), BORDER, 3);
      }
    }
  }
  return encodePng(MAP.width, MAP.height, px);
}

/** @param {string} out */
export async function writeMap(out) {
  writeFileSync(out, await renderMap());
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  await writeMap(join(ROOT, 'docs/images/history/map.png'));
  console.log('docs/images/history/map.png');
}
