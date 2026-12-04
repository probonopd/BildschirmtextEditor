/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * Renders every example of examples.mjs to docs/images/format/<name>.png with our own
 * decoder and renderer, so the pictures cannot disagree with the implementation.
 * Usage (also called by make-images.sh): node docs/images/format/make-images.mjs
 */

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseHex, renderStream, placeSideBySide } from '../../../tools/render-example.mjs';
import { encodePng } from '../../../tools/lib/png.mjs';
import { EXAMPLES } from './examples.mjs';

const out = dirname(fileURLToPath(import.meta.url));
const GAP = 8;
const BACKGROUND = [0x30, 0x30, 0x30];

for (const [name, ex] of Object.entries(EXAMPLES)) {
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
  writeFileSync(join(out, `${name}.png`), encodePng(pic.width, pic.height, pic.rgba));
}
