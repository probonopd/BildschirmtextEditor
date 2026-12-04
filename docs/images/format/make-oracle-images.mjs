/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * Pictures for docs/learn/format/09-real-decoders.md: our renderer on the left, the
 * reference decoder (XCept via tools/oracle) on the right, same bytes.
 *
 * Needs the oracle binary (tools/oracle/build.sh); without it nothing is written.
 * Usage: node docs/images/format/make-oracle-images.mjs
 */

import { writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseHex, renderStream } from '../../../tools/render-example.mjs';
import { renderWithOracle, ORACLE_BINARY } from '../../../tools/oracle/render.mjs';
import { encodePng } from '../../../tools/lib/png.mjs';

const out = dirname(fileURLToPath(import.meta.url));

/**
 * @param {string} name file name without extension
 * @param {string} hex stream, see tools/render-example.mjs for the syntax
 * @param {number} rows number of rows to show, from row 1
 * @param {number} cols number of columns to show, from column 1
 * @param {number} scale
 */
function sideBySide(name, hex, rows, cols, scale) {
  const bytes = parseHex(hex);
  const ours = renderStream(bytes, { rows: `1-${rows}`, cols: `1-${cols}`, scale, grid: false, reveal: false, time: 0 });
  const oracle = renderWithOracle(bytes);
  const w = ours.width;
  const h = ours.height;
  const gap = 8;
  const total = w * 2 + gap;
  const pic = new Uint8Array(total * h * 4);
  for (let i = 0; i < total * h; i++) {
    pic.set([48, 48, 48, 255], i * 4);
  }
  for (let y = 0; y < h; y++) {
    pic.set(ours.rgba.subarray(y * w * 4, (y + 1) * w * 4), y * total * 4);
    for (let x = 0; x < w; x++) {
      const si = (Math.floor(y / scale) * oracle.width + Math.floor(x / scale)) * 4;
      pic.set([oracle.rgba[si], oracle.rgba[si + 1], oracle.rgba[si + 2], 255], (y * total + w + gap + x) * 4);
    }
  }
  writeFileSync(join(out, `${name}.png`), encodePng(total, h, pic));
}

if (!existsSync(ORACLE_BINARY)) {
  console.error(`${ORACLE_BINARY} missing; run tools/oracle/build.sh first`);
  process.exit(1);
}

// Palette entry 19 is redefined after the first line was written in it.
sideBySide('xcept-baked-colors', '1b 22 41 0c 1f 41 41 9b 32 40 83 "Yellow text" 1f 26 20 1f 26 31 39 74 64 1f 43 41 9b 32 40 83 "after"', 4, 14, 4);

// SS3 then a character, then RPT: one decoder repeats the character, the other the raw byte.
sideBySide('xcept-repeat-shifted', '1f 41 41 1d 61 12 43', 1, 6, 6);

// Define color 16 as white (FFF): one decoder caps each component at F0.
sideBySide('xcept-color-cap', '1f 26 20 1f 26 31 36 7f 7f 1f 41 41 1b 22 41 9b 32 40 90 "  " 91 "  "', 1, 4, 6);

// Serial mode, then a CSI flash control: both decoders let it occupy a cell.
sideBySide('xcept-serial-csi-flash', '1b 22 40 1f 41 41 "ab" 9b 32 41 "cd"', 1, 8, 5);
