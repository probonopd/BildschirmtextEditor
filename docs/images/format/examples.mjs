/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The CEPT examples behind the pictures of docs/learn/format/*.md, as data. Two
 * consumers read it, so a picture and the page that shows the same example can never
 * differ: make-images.mjs renders every example to docs/images/format/<name>.png, and the
 * Btx version of the documentation (tools/docs-to-btx) puts the example itself on a Btx
 * page instead of a converted copy of the picture.
 *
 * Input text is the hex syntax of tools/render-example.mjs: hex bytes, and text in double
 * quotes for its ASCII bytes.
 */

/**
 * @typedef {object} Example
 * @property {string[]} hex one CEPT stream per input; several inputs are shown side by side
 * @property {number} scale zoom factor of the PNG; a decoder shows the example at scale 1
 * @property {string} [rows] crop, "a-b" (1-based); default the whole screen
 * @property {string} [cols] crop, "a-b"
 * @property {boolean} [grid] the PNG shows the 12 x 10 cell grid
 * @property {boolean} [reveal] the PNG shows concealed characters (the viewer's reveal key)
 * @property {number[]} [times] flash phase of each input in the PNG, in seconds
 * @property {string[]} [captions] caption per page when the inputs cannot share one Btx page
 * @property {string} [nativeCaption] caption of the Btx page instead of the picture's alt text, for a picture whose alt text describes more than a real decoder shows (the two flash phases)
 * @property {Partial<Pick<Example, 'hex' | 'rows' | 'cols' | 'captions' | 'nativeCaption'>>} [de] German variant: the fields given here replace the English ones. The Btx pages of the course are German, so any text a page shows is German there. A variant with its own `hex` is also rendered to de/<name>.png for the German Markdown
 */

const CLEAR = '1b 22 41 0c';

/** Block mosaics in code order 0x20-0x3f, 0x60-0x7e, then 0x5f (solid), 8 per row. */
function mosaicChart() {
  /** @type {number[]} */
  const codes = [];
  for (let c = 0x20; c <= 0x3f; c++) {
    codes.push(c);
  }
  for (let c = 0x60; c <= 0x7e; c++) {
    codes.push(c);
  }
  codes.push(0x5f);
  let s = '0e';
  codes.forEach((c, i) => {
    if (i % 8 === 0) {
      s += ` 1f ${(0x41 + i / 8).toString(16)} 41`;
    }
    s += ` ${c.toString(16)} 20`;
  });
  return s;
}

/** G1 columns 4-5, then G3 columns 4-7. */
function smoothMosaics() {
  let s = '0e';
  /** @param {number} n @param {number} from @param {number} to */
  const row = (n, from, to) => {
    s += ` 1f ${(0x40 + n).toString(16)} 41`;
    for (let c = from; c <= to; c++) {
      s += ` ${c.toString(16)}`;
    }
  };
  row(1, 0x40, 0x4f);
  row(2, 0x50, 0x5f);
  s += ' 0f 1b 6f';
  row(4, 0x40, 0x4f);
  row(5, 0x50, 0x5e);
  row(6, 0x60, 0x6d);
  row(7, 0x70, 0x7d);
  return s;
}

/** A smiley as one custom character at code 0x21: header, then the character. */
const SMILEY = '1f 23 20 28 20 40 47 41  1f 23 21 30 2c 47 78 48 44 52 52 21 54 4a 53 72 48 44 47 78 20';

/** Two color custom characters in one unit (the second lands on code 0x23). */
const QUAD = '1f 23 20 28 20 40 47 42  1f 23 21 30 2d 24 20 31 7f 40 29  30 2f 31 20';

const SWATCHES = '90 "  " 91 "  " 92 "  " 93 "  " 94 "  " 95 "  " 96 "  " 97 "  "';
const QUIZ = '1b 22 41 1f 41 41 "Quiz: 7 x 6 = " 98 "42" 9f 0d 0a "Press the reveal key"';
const QUIZ_DE = '1b 22 41 1f 41 41 "Quiz: 7 x 6 = " 98 "42" 9f 0d 0a "Taste Aufdecken"';
const FLASH = '1b 22 41 1f 41 41 88 "Flash" 0d 0a 89 "Steady"';
const FLASH_DE = '1b 22 41 1f 41 41 88 "Blinkt" 0d 0a 89 "Ruhig"';

/** @type {Record<string, Example>} keyed by the file name without ".png" */
export const EXAMPLES = {
  // 01 overview: parallel mode, blue title rows, yellow double-height title, a staircase of
  // block mosaics (G1 via SO), colored cell backgrounds.
  'overview': {
    scale: 2,
    hex: [`
1b 22 41 0c
1f 42 41 1b 23 21 54  1f 43 41 1b 23 21 54
1f 43 41 83 8d "Bildschirmtext"
1f 46 41 87 "A page is a stream of bytes," 0d 0a "not a picture."
1f 48 41 86 "Text, " 82 "color, " 85 "mosaics, " 81 "custom characters."
1f 4b 41 91 "      " 92 "      " 93 "      " 94 "      " 95 "      " 96 "      "
1f 4e 43 0e 83 5f
1f 4f 42 82 5f 5f
1f 50 41 81 5f 5f 5f 0f
1f 53 41 87 "40 x 24 cells of 12 x 10 dots"
`],
    de: { hex: [`
1b 22 41 0c
1f 42 41 1b 23 21 54  1f 43 41 1b 23 21 54
1f 43 41 83 8d "Bildschirmtext"
1f 46 41 87 "Eine Seite ist ein Strom" 0d 0a "von Bytes, kein Bild."
1f 48 41 86 "Text, " 82 "Farbe, " 85 "Mosaike, " 81 "DRCS."
1f 4b 41 91 "      " 92 "      " 93 "      " 94 "      " 95 "      " 96 "      "
1f 4e 43 0e 83 5f
1f 4f 42 82 5f 5f
1f 50 41 81 5f 5f 5f 0f
1f 53 41 87 "40 x 24 Zellen zu 12 x 10 Punkten"
`] },
  },
  // 01 layers: transparent / black / row background over a blue full-screen background
  'layers': {
    scale: 3, rows: '1-6', cols: '1-34',
    hex: [`
1b 22 41 0c 1b 23 20 54
1f 41 41 87 "Transparent: screen shows through"
1f 42 41 90 87 "Black character background"
1f 44 41 1b 23 21 52
1f 45 41 1b 23 21 52
1f 44 41 87 "Row background (green)"
1f 45 41 87 "In a green row, " 91 "red cells"
`],
    de: { hex: [`
1b 22 41 0c 1b 23 20 54
1f 41 41 87 "Transparent: Bild scheint durch"
1f 42 41 90 87 "Schwarzer Zeichenhintergrund"
1f 44 41 1b 23 21 52
1f 45 41 1b 23 21 52
1f 44 41 87 "Zeilenhintergrund (gr" c8 75 "n)"
1f 45 41 87 "In gr" c8 75 "ner Zeile: " 91 "rote Zellen"
`] },
  },
  // 03 cursor: APA, APD/APR/APB/APU walking around, wrap at the right edge
  'cursor-moves': {
    scale: 4, rows: '1-5', cols: '1-12', grid: true,
    hex: ['1f 41 41 "A" 0a "B" 0a "C" 0a 0a "E" 0b 0b 08 08 "x"'],
  },
  // 04 one byte, four sets: 0x61 in G0, G1 (SO), G2 (LS2), G3 (LS3)
  'same-byte-four-sets': {
    scale: 4, rows: '1-1', cols: '1-12', grid: true,
    hex: ['1f 41 41 "a" 20 0e "a" 0f 20 1b 6e "a" 0f 20 1b 6f "a" 0f'],
  },
  // 04 sextant bits: the six single-sextant codes
  'mosaic-bits': {
    scale: 6, rows: '1-1', cols: '1-11', grid: true,
    hex: ['1b 23 20 54 1f 41 41 0e 21 20 22 20 24 20 28 20 30 20 60 0f'],
  },
  // 04 all 64 block mosaics
  'mosaic-chart': { scale: 4, rows: '1-8', cols: '1-16', grid: true, hex: [mosaicChart()] },
  // 04 smooth mosaics: G1 columns 4-5, then G3 columns 4-7
  'smooth-mosaics': { scale: 4, rows: '1-7', cols: '1-16', grid: true, hex: [smoothMosaics()] },
  // 04 diacritics: non-spacing marks from G2 combine with the next letter into one cell
  'diacritics': {
    scale: 4, rows: '1-2', cols: '1-16', grid: true,
    hex: [`
1f 41 41 c8 61 20 c8 6f 20 c8 75 20 c2 65 20 c1 61 20 c3 75 20 c4 6e
1f 42 41 19 48 41 20 19 48 4f 20 19 48 55 20 19 42 45 20 cb 63 20 cd 6f 20 fb
`],
  },
  // 05 serial vs parallel: the same bytes, once with serial controls (each takes a cell) and
  // once in parallel mode (the controls take no cell)
  'serial-vs-parallel': {
    scale: 4, rows: '1-2', cols: '1-14', grid: true,
    hex: ['1f 41 41 81 "Red" 82 "Green" 0d 0a 83 "Yellow"', '1b 22 41 1f 41 41 81 "Red" 82 "Green" 0d 0a 83 "Yellow"'],
    de: { hex: ['1f 41 41 81 "Rot" 84 "Blau" 0d 0a 83 "Gelb"', '1b 22 41 1f 41 41 81 "Rot" 84 "Blau" 0d 0a 83 "Gelb"'] },
  },
  // 05 propagation of a serial attribute to the next marker (same class) or the end of the row
  'serial-propagation': {
    scale: 4, rows: '1-2', cols: '1-12', grid: true,
    hex: [`
1f 41 41 "ABCDEFGHIJKL"
1f 42 41 "ABCDEFGHIJKL"
1f 41 43 81 1f 41 46 82
1f 42 43 81 1f 42 46 87
`],
  },
  // 05 double height: parallel grows UP from the cursor row, serial grows DOWN
  'double-height': {
    scale: 3, rows: '1-5', cols: '1-12', grid: true,
    hex: ['1b 22 41 1f 43 41 8d "Parallel"', '1f 43 41 8d "Serial"'],
    de: { hex: ['1b 22 41 1f 43 41 8d "Parallel"', '1f 43 41 8d "Seriell"'] },
  },
  // 05 flash: normal flash (parallel FSH 88) in its on and off phase
  'flash': {
    scale: 3, rows: '1-3', cols: '1-12', grid: true, times: [0, 0.75],
    hex: [FLASH, FLASH],
    nativeCaption: 'Normal flash: a decoder alternates on and off phase, Steady stays on',
    de: { hex: [FLASH_DE, FLASH_DE], nativeCaption: 'Blinken: ein Decoder wechselt zwischen Hell- und Dunkelphase, Ruhig bleibt an' },
  },
  // 05 conceal: hidden, and revealed by the viewer's reveal key
  'conceal': { scale: 3, rows: '1-3', cols: '1-20', grid: true, hex: [QUIZ], de: { hex: [QUIZ_DE] } },
  'conceal-revealed': { scale: 3, rows: '1-3', cols: '1-20', grid: true, reveal: true, hex: [QUIZ], de: { hex: [QUIZ_DE] } },
  // 05 lining: underline on text, separated form on mosaics
  'lining': {
    scale: 4, rows: '1-2', cols: '1-18', grid: true,
    hex: [`
1b 22 41 1f 41 41 9a "Lined text" 99 " plain"
1f 42 41 0e 5f 5f 7e 7e 20 9a 5f 5f 7e 7e 99 0f
`],
    de: { hex: [`
1b 22 41 1f 41 41 9a "Mit Strich" 99 " ohne"
1f 42 41 0e 5f 5f 7e 7e 20 9a 5f 5f 7e 7e 99 0f
`] },
  },
  // 05 invert: parallel INV (9D) swaps foreground and background, NORM (9C) ends it
  'invert': {
    scale: 3, rows: '1-2', cols: '1-22', grid: true,
    hex: [`
1b 22 41 1f 41 41 "Normal " 9d "Inverted" 9c " normal"
1f 42 41 83 "Yellow " 9d "inverted yellow" 9c
`],
    de: { hex: [`
1b 22 41 1f 41 41 "Normal " 9d "Invers" 9c " normal"
1f 42 41 83 "Gelb " 9d "invers gelb" 9c
`] },
  },
  // 06 the four color tables over a blue full-screen background; entry 0 of table 2 is
  // "transparent" (color map entry 8), so the blue shows through there
  'color-tables': {
    scale: 2, rows: '1-4', cols: '1-17',
    hex: [`
1b 22 41 0c 1b 23 20 54
1f 41 41 9b 30 40 ${SWATCHES}
1f 42 41 9b 31 40 ${SWATCHES}
1f 43 41 9b 32 40 ${SWATCHES}
1f 44 41 9b 33 40 ${SWATCHES}
`],
  },
  // 06 redefining color map entry 19 (table 3, entry 3) from yellow to orange: before | after
  'color-redefine': {
    scale: 2, rows: '1-1', cols: '1-17',
    hex: [
      `1b 22 41 0c 1f 41 41 9b 32 40 ${SWATCHES}`,
      `1b 22 41 0c 1f 26 20 1f 26 31 39 74 64
1f 41 41 9b 32 40 ${SWATCHES}`,
    ],
    captions: ['Table 3 before: entry 3 is yellow', 'Table 3 after redefining entry 19: orange'],
    de: { captions: ['Tafel 3 vorher: Eintrag 3 ist gelb', 'Tafel 3 nachher: Eintrag 19 ist orange'] },
  },
  // 07 DRCS smiley: header, one character at code 0x21, designated into G0 and used in text
  'drcs-smiley': {
    scale: 6, rows: '1-1', cols: '1-12', grid: true,
    hex: [`${CLEAR} ${SMILEY}
1f 41 41 "Hi " 1b 28 20 40 21 1b 28 40 " there"`],
    de: { hex: [`${CLEAR} ${SMILEY}
1f 41 41 "Hallo " 1b 28 20 40 21 1b 28 40 " da"`] },
  },
  'drcs-smiley-big': {
    scale: 20, rows: '1-1', cols: '1-1',
    hex: [`${CLEAR} ${SMILEY}
1f 41 41 1b 28 20 40 21`],
  },
  // 07 color DRCS, 12 x 10 dots with 2 bits per dot, shown at codes 0x21 0x22 0x23. Left:
  // default DCLUT. Right: after redefining color map entry 19 to orange and pointing DCLUT
  // entry 1 at it.
  'drcs-color': {
    scale: 8, rows: '1-1', cols: '1-4', grid: true,
    hex: [
      `${CLEAR} ${QUAD}
1f 41 41 1b 28 20 40 21 22 23`,
      `${CLEAR} ${QUAD}
1f 26 20 1f 26 31 39 74 64
1f 26 20 22 20 35 40 1f 26 31 53
1f 41 41 1b 28 20 40 21 22 23`,
    ],
    captions: ['Color character with the default DCLUT', 'Same character, DCLUT entry 1 -> color 19 (orange)'],
    de: { captions: ['Farbiges Zeichen mit der Standard-DCLUT', 'Dasselbe Zeichen, DCLUT-Eintrag 1 -> Farbe 19 (orange)'] },
  },
};

/**
 * The examples with the fields of their German variant applied; the Btx pages of the course
 * use these.
 *
 * @returns {Record<string, Example>}
 */
export function germanExamples() {
  return Object.fromEntries(Object.entries(EXAMPLES).map(([name, ex]) => [name, { ...ex, ...ex.de }]));
}
