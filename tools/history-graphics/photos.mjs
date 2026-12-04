/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Fetch the freely licensed photos listed in images.json from Wikimedia Commons and
 * cut them to the picture format of a Btx page (320 x 200, 1.6 : 1) in
 * docs/images/history/photo-<id>.png. Those PNGs are committed (they are derived works,
 * credited in docs/images/history/README.md and on the Bildnachweis pages); the downloads
 * stay in .cache/ and are not needed to build the site.
 *
 * Safety: the license that Commons reports now must still be the one in images.json, and
 * the downloaded thumbnail must match its SHA-256, otherwise the run fails. Only the
 * licenses in "allowedLicenses" are accepted. "--pin" writes the hashes of new downloads
 * into images.json. Needs ImageMagick (`magick`) to decode the JPEGs.
 *
 *   node tools/history-graphics/photos.mjs [--pin]
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const CONFIG = join(ROOT, 'tools/history-graphics/images.json');
const CACHE = join(ROOT, '.cache/history');
const OUT = join(ROOT, 'docs/images/history');
const UA = { 'User-Agent': 'BtxEditorHistory/1.0 (https://github.com/probonopd; admin@puredarwin.org)' };

/**
 * @param {string} url
 * @returns {Promise<any>}
 */
async function getJson(url) {
  const res = await fetch(url, { headers: UA });
  if (!res.ok) {
    throw new Error(`${res.status} ${url}`);
  }
  return res.json();
}

async function main() {
  const pin = process.argv.includes('--pin');
  const config = JSON.parse(readFileSync(CONFIG, 'utf8'));
  mkdirSync(CACHE, { recursive: true });
  for (const img of config.images) {
    const title = `File:${img.file}`;
    const api = `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=extmetadata%7Curl&iiurlwidth=${config.thumbWidth}&titles=${encodeURIComponent(title)}`;
    const page = Object.values((await getJson(api)).query.pages)[0];
    const info = page.imageinfo?.[0];
    if (!info) {
      throw new Error(`${title} not found on Commons`);
    }
    const license = info.extmetadata.LicenseShortName.value;
    if (license !== img.license || !config.allowedLicenses.includes(license)) {
      throw new Error(`${img.id}: Commons says "${license}", images.json says "${img.license}"; check the file page before using it.`);
    }
    const jpg = join(CACHE, `${img.id}.jpg`);
    if (!existsSync(jpg)) {
      const res = await fetch(info.thumburl, { headers: UA });
      if (!res.ok) {
        throw new Error(`${res.status} ${info.thumburl}`);
      }
      writeFileSync(jpg, Buffer.from(await res.arrayBuffer()));
    }
    const sum = createHash('sha256').update(readFileSync(jpg)).digest('hex');
    if (img.sha256 === '' && pin) {
      img.sha256 = sum;
    } else if (sum !== img.sha256) {
      throw new Error(`${img.id}: download has SHA-256 ${sum}, images.json has "${img.sha256}"; run with --pin after checking the picture.`);
    }
    img.pageUrl = `https://commons.wikimedia.org/wiki/${encodeURIComponent(title.replaceAll(' ', '_'))}`;
    // Cut to 1.6 : 1, stretch the contrast a little: period monitors had no subtle grays.
    execFileSync('magick', [jpg, '-auto-orient', '-resize', '320x200^', '-gravity', img.gravity, '-extent', '320x200', '-contrast-stretch', '1%x1%', '-strip', join(OUT, `photo-${img.id}.png`)]);
    console.log(`photo-${img.id}.png (${license})`);
  }
  if (pin) {
    writeFileSync(CONFIG, `${JSON.stringify(config, null, 2)}\n`);
  }
}

await main();
