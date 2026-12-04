/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * Print a CEPT stream token by token with names and explanations.
 *
 * Usage:
 *   node tools/ceptdump.mjs <file.cept>            raw stream
 *   node tools/ceptdump.mjs --page <corpus page>   full stream as the server would send it
 *   options: --long (long explanations), --de (German), --text (also print the screen text)
 *
 * Consecutive characters are printed as one text run to keep the output readable.
 */

import { readFileSync } from 'node:fs';
import { decode } from '../core/decode.js';
import { loadCatalog, lookup } from '../core/catalog.js';
import { buildStream } from './oracle/mkstream.mjs';

/** @param {number[] | Uint8Array} bytes */
function hex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(' ');
}

async function main() {
  const args = process.argv.slice(2);
  const long = args.includes('--long');
  const lang = args.includes('--de') ? 'de' : 'en';
  const showText = args.includes('--text');
  const pageIndex = args.indexOf('--page');
  const bytes = pageIndex >= 0
    ? buildStream(args[pageIndex + 1])
    : new Uint8Array(readFileSync(args.find((a) => !a.startsWith('--')) ?? '/dev/stdin'));

  const catalog = await loadCatalog();
  const { tokens, traces, state } = decode(bytes);

  // Replay the mode per token, because the meaning of C1 codes depends on it.
  let mode = /** @type {'serial' | 'parallel'} */ ('serial');
  let run = '';
  let runStart = -1;
  const flush = () => {
    if (run) {
      console.log(`${String(runStart).padStart(5)}  text "${run}"`);
      run = '';
    }
  };

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.kind === 'char' && t.byte >= 0x20 && t.byte < 0x7f) {
      if (!run) {
        runStart = t.offset;
      }
      run += String.fromCharCode(t.byte);
      continue;
    }
    flush();
    const entry = lookup(catalog, t, mode);
    const raw = hex(Array.from(bytes.subarray(t.offset, t.offset + Math.min(t.length, 12)))) + (t.length > 12 ? ' ...' : '');
    const text = long ? entry.long[lang] : entry.short[lang];
    const notes = traces[i]?.notes.length ? `  [${traces[i].notes.join(', ')}]` : '';
    console.log(`${String(t.offset).padStart(5)}  ${raw.padEnd(40)} ${entry.mnemonic.padEnd(6)} ${text}${notes}`);
    if (t.kind === 'c1select') {
      mode = t.mode;
    } else if (t.kind === 'reset' && t.op >= 0x41 && t.op <= 0x44) {
      mode = t.op === 0x41 || t.op === 0x43 ? 'serial' : 'parallel';
    }
  }
  flush();

  if (showText) {
    console.log('');
    for (const row of state.cells) {
      console.log(row.map((c) => (c.glyph.set === 'primary' && c.glyph.code < 0x7f ? String.fromCharCode(c.glyph.code) : '#')).join(''));
    }
  }
}

main();
