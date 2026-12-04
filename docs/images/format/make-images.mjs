/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * Renders every example of examples.mjs to docs/images/format/<name>.png (and de/<name>.png for the examples with German text) with our own
 * decoder and renderer, so the pictures cannot disagree with the implementation.
 * Usage (also called by make-images.sh): node docs/images/format/make-images.mjs
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseHex, renderStream, placeSideBySide } from '../../../tools/render-example.mjs';
import { encodePng } from '../../../tools/lib/png.mjs';
import { EXAMPLES } from './examples.mjs';

const out = dirname(fileURLToPath(import.meta.url));
const GAP = 8;
const BACKGROUND = [0x30, 0x30, 0x30];

/**
 * @param {string} file
 * @param {import('./examples.mjs').Example} ex
 */
function render(file, ex) {
  const times = ex.times ?? [0];
  const pics = ex.hex.map((hex, n) => renderStream(parseHex(hex), {
    rows: ex.rows,
    cols: ex.cols,
    scale: ex.scale,
    grid: ex.grid === true,
    reveal: ex.reveal === true,
    time: times[Math.min(n, times.length - 1)],
  }));
  const pic = placeSideBySide(pics, GAP, BACKGROUND);
  writeFileSync(file, encodePng(pic.width, pic.height, pic.rgba));
}

mkdirSync(join(out, 'de'), { recursive: true });
for (const [name, ex] of Object.entries(EXAMPLES)) {
  render(join(out, `${name}.png`), ex);
  // Only a variant with its own bytes needs its own picture; the German Markdown uses the
  // English picture for all others.
  if (ex.de?.hex) {
    render(join(out, 'de', `${name}.png`), { ...ex, ...ex.de });
  }
}
