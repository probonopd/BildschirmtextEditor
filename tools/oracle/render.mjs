/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
// Renders a CEPT byte stream with the reference decoder (.cache/oracle/cept2ppm, built by
// tools/oracle/build.sh). Usage:
//   node tools/oracle/render.mjs <stream.cept | corpus-page-without-extension> out.png [cells.json]
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePpm, encodePng } from '../lib/png.mjs';
import { buildStream } from './mkstream.mjs';

export const ORACLE_BINARY = join(dirname(fileURLToPath(import.meta.url)), '../../.cache/oracle/cept2ppm');

/**
 * @typedef {{y: number, x: number, chr: number, set: number, attr: number, real: number, fg: number, bg: number}} OracleCell
 */

/**
 * @param {Uint8Array} bytes CEPT stream
 * @param {{cells?: boolean}} [options] cells: also return the decoder's 24x40 cell table
 * @returns {{width: number, height: number, rgba: Uint8Array, cells?: OracleCell[]}}
 */
export function renderWithOracle(bytes, options = {}) {
  if (!existsSync(ORACLE_BINARY)) {
    throw new Error(`${ORACLE_BINARY} missing; run tools/oracle/build.sh`);
  }
  const dir = mkdtempSync(join(tmpdir(), 'btx-oracle-'));
  try {
    const input = join(dir, 'in.cept');
    const ppm = join(dir, 'out.ppm');
    const json = join(dir, 'cells.json');
    writeFileSync(input, bytes);
    execFileSync(ORACLE_BINARY, ['-q', ...(options.cells ? ['-j', json] : []), input, ppm]);
    const image = decodePpm(readFileSync(ppm));
    return options.cells ? { ...image, cells: JSON.parse(readFileSync(json, 'utf8')) } : image;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [input, output, cellsOut] = process.argv.slice(2);
  if (!input || !output) {
    console.error('usage: node tools/oracle/render.mjs <stream.cept | page-path> out.png [cells.json]');
    process.exit(2);
  }
  // a path with a .meta next to it is a corpus page; anything else is a raw stream
  const bytes = existsSync(input + '.meta') ? buildStream(input) : new Uint8Array(readFileSync(input));
  const r = renderWithOracle(bytes, { cells: Boolean(cellsOut) });
  writeFileSync(output, encodePng(r.width, r.height, r.rgba));
  if (cellsOut) {
    writeFileSync(cellsOut, JSON.stringify(r.cells));
  }
}
