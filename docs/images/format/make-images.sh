#!/bin/sh
#
# Copyright (c) 2026 Simon Peter
#
# SPDX-License-Identifier: BSD-2-Clause
#
# Regenerates the pictures used by docs/learn/format/*.md. Every picture is a CEPT byte
# stream run through our own decoder and renderer, so the pictures cannot disagree with
# the implementation. Run from anywhere: sh docs/images/format/make-images.sh
set -e
root=$(cd "$(dirname "$0")/../../.." && pwd)
out="$root/docs/images/format"
r() { node "$root/tools/render-example.mjs" "$@"; }

# 01 overview ---------------------------------------------------------------------------
# A small page in parallel mode: blue title rows, yellow double-height title, a staircase
# of block mosaics (G1 via SO), colored cell backgrounds.
r --out "$out/overview.png" --scale 2 --hex '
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
'

# 01 layers: transparent / black / row background over a blue full-screen background
r --out "$out/layers.png" --scale 3 --rows 1-6 --cols 1-34 --hex '
1b 22 41 0c 1b 23 20 54
1f 41 41 87 "Transparent: screen shows through"
1f 42 41 90 87 "Black character background"
1f 44 41 1b 23 21 52
1f 45 41 1b 23 21 52
1f 44 41 87 "Row background (green)"
1f 45 41 87 "In a green row, " 91 "red cells"
'

# 03 cursor: APA, APD/APR/APB/APU walking around, wrap at the right edge
r --out "$out/cursor-moves.png" --scale 4 --rows 1-5 --cols 1-12 --grid --hex '
1f 41 41 "A" 0a "B" 0a "C" 0a 0a "E" 0b 0b 08 08 "x"
'

# 04 one byte, four sets: 0x61 in G0, G1 (SO), G2 (LS2), G3 (LS3)
r --out "$out/same-byte-four-sets.png" --scale 4 --rows 1-1 --cols 1-12 --grid --hex '
1f 41 41 "a" 20 0e "a" 0f 20 1b 6e "a" 0f 20 1b 6f "a" 0f
'

# 04 sextant bits: the six single-sextant codes
r --out "$out/mosaic-bits.png" --scale 6 --rows 1-1 --cols 1-11 --grid --hex '
1b 23 20 54 1f 41 41 0e 21 20 22 20 24 20 28 20 30 20 60 0f
'

# 04 all 64 block mosaics, 8 per row, in code order 0x20-0x3f, 0x60-0x7e, then 0x5f (solid)
chart=$(node -e '
const codes = [];
for (let c = 0x20; c <= 0x3f; c++) codes.push(c);
for (let c = 0x60; c <= 0x7e; c++) codes.push(c);
codes.push(0x5f);
let s = "0e";
codes.forEach((c, i) => {
  if (i % 8 === 0) { s += " 1f " + (0x41 + i / 8).toString(16) + " 41"; }
  s += " " + c.toString(16) + " 20";
});
console.log(s);
')
r --out "$out/mosaic-chart.png" --scale 4 --rows 1-8 --cols 1-16 --grid --hex "$chart"

# 04 smooth mosaics: G1 columns 4-5, then G3 columns 4-7 (line drawing and more smooth mosaics)
smooth=$(node -e '
let s = "0e";
const row = (n, from, to) => {
  s += " 1f " + (0x40 + n).toString(16) + " 41";
  for (let c = from; c <= to; c++) { s += " " + c.toString(16); }
};
row(1, 0x40, 0x4f); row(2, 0x50, 0x5f);
s += " 0f 1b 6f";
row(4, 0x40, 0x4f); row(5, 0x50, 0x5e); row(6, 0x60, 0x6d); row(7, 0x70, 0x7d);
console.log(s);
')
r --out "$out/smooth-mosaics.png" --scale 4 --rows 1-7 --cols 1-16 --grid --hex "$smooth"

# 04 diacritics: non-spacing marks from G2 combine with the next letter into one cell
r --out "$out/diacritics.png" --scale 4 --rows 1-2 --cols 1-16 --grid --hex '
1f 41 41 c8 61 20 c8 6f 20 c8 75 20 c2 65 20 c1 61 20 c3 75 20 c4 6e
1f 42 41 19 48 41 20 19 48 4f 20 19 48 55 20 19 42 45 20 cb 63 20 cd 6f 20 fb
'

# 05 serial vs parallel: the same bytes, once with serial controls (each takes a cell)
# and once in parallel mode (the controls take no cell)
r --out "$out/serial-vs-parallel.png" --scale 4 --rows 1-2 --cols 1-14 --grid \
  --hex '1f 41 41 81 "Red" 82 "Green" 0d 0a 83 "Yellow"' \
  --hex '1b 22 41 1f 41 41 81 "Red" 82 "Green" 0d 0a 83 "Yellow"'

# 05 propagation of a serial attribute to the next marker (same class) or the end of the row
r --out "$out/serial-propagation.png" --scale 4 --rows 1-2 --cols 1-12 --grid --hex '
1f 41 41 "ABCDEFGHIJKL"
1f 42 41 "ABCDEFGHIJKL"
1f 41 43 81 1f 41 46 82
1f 42 43 81 1f 42 46 87
'

# 05 double height: parallel grows UP from the cursor row, serial grows DOWN
r --out "$out/double-height.png" --scale 3 --rows 1-5 --cols 1-12 --grid \
  --hex '1b 22 41 1f 43 41 8d "Parallel"' \
  --hex '1f 43 41 8d "Serial"'

# 05 flash: normal flash (parallel FSH 88) in its on and off phase; fast flash phase 1 and 2
r --out "$out/flash.png" --scale 3 --rows 1-3 --cols 1-12 --grid --time 0 --time 0.75 \
  --hex '1b 22 41 1f 41 41 88 "Flash" 0d 0a 89 "Steady"' \
  --hex '1b 22 41 1f 41 41 88 "Flash" 0d 0a 89 "Steady"'

# 05 conceal: hidden, and revealed by the viewer's reveal key
r --out "$out/conceal.png" --scale 3 --rows 1-3 --cols 1-18 --grid \
  --hex '1b 22 41 1f 41 41 "Quiz: 7 x 6 = " 98 "42" 9f 0d 0a "Press the reveal key"'
r --out "$out/conceal-revealed.png" --scale 3 --rows 1-3 --cols 1-18 --grid --reveal \
  --hex '1b 22 41 1f 41 41 "Quiz: 7 x 6 = " 98 "42" 9f 0d 0a "Press the reveal key"'

# 05 lining: underline on text, separated form on mosaics
r --out "$out/lining.png" --scale 4 --rows 1-2 --cols 1-18 --grid --hex '
1b 22 41 1f 41 41 9a "Lined text" 99 " plain"
1f 42 41 0e 5f 5f 7e 7e 20 9a 5f 5f 7e 7e 99 0f
'

# 05 invert: parallel INV (9D) swaps foreground and background, NORM (9C) ends it
r --out "$out/invert.png" --scale 3 --rows 1-2 --cols 1-22 --grid --hex '
1b 22 41 1f 41 41 "Normal " 9d "Inverted" 9c " normal"
1f 42 41 83 "Yellow " 9d "inverted yellow" 9c
'

# 06 the four color tables over a blue full-screen background; entry 0 of table 2 is
# "transparent" (color map entry 8), so the blue shows through there
r --out "$out/color-tables.png" --scale 2 --rows 1-4 --cols 1-17 --hex '
1b 22 41 0c 1b 23 20 54
1f 41 41 9b 30 40 90 "  " 91 "  " 92 "  " 93 "  " 94 "  " 95 "  " 96 "  " 97 "  "
1f 42 41 9b 31 40 90 "  " 91 "  " 92 "  " 93 "  " 94 "  " 95 "  " 96 "  " 97 "  "
1f 43 41 9b 32 40 90 "  " 91 "  " 92 "  " 93 "  " 94 "  " 95 "  " 96 "  " 97 "  "
1f 44 41 9b 33 40 90 "  " 91 "  " 92 "  " 93 "  " 94 "  " 95 "  " 96 "  " 97 "  "
'

# 06 redefining color map entry 19 (table 3, entry 3) from yellow to orange: before | after
r --out "$out/color-redefine.png" --scale 2 --rows 1-1 --cols 1-17 --hex '
1b 22 41 0c 1f 41 41 9b 32 40 90 "  " 91 "  " 92 "  " 93 "  " 94 "  " 95 "  " 96 "  " 97 "  "
' --hex '
1b 22 41 0c 1f 26 20 1f 26 31 39 74 64
1f 41 41 9b 32 40 90 "  " 91 "  " 92 "  " 93 "  " 94 "  " 95 "  " 96 "  " 97 "  "
'

# 07 DRCS smiley: header, one character at code 0x21, designated into G0 and used in text
smiley='1f 23 20 28 20 40 47 41  1f 23 21 30 2c 47 78 48 44 52 52 21 54 4a 53 72 48 44 47 78 20'
r --out "$out/drcs-smiley.png" --scale 6 --rows 1-1 --cols 1-12 --grid --hex "
1b 22 41 0c $smiley
1f 41 41 \"Hi \" 1b 28 20 40 21 1b 28 40 \" there\"
"
r --out "$out/drcs-smiley-big.png" --scale 20 --rows 1-1 --cols 1-1 --hex "
1b 22 41 0c $smiley
1f 41 41 1b 28 20 40 21
"

# 07 color DRCS, 12 x 10 dots with 2 bits per dot: two characters in one unit (the second one
# lands on code 0x23, because a 24-bit-per-row character uses two code positions) shown at
# codes 0x21 0x22 0x23. Left: default DCLUT. Right: after redefining color map entry 19 to
# orange and pointing DCLUT entry 1 at it.
quad='1f 23 20 28 20 40 47 42  1f 23 21 30 2d 24 20 31 7f 40 29  30 2f 31 20'
r --out "$out/drcs-color.png" --scale 8 --rows 1-1 --cols 1-4 --grid --hex "
1b 22 41 0c $quad
1f 41 41 1b 28 20 40 21 22 23
" --hex "
1b 22 41 0c $quad
1f 26 20 1f 26 31 39 74 64
1f 26 20 22 20 35 40 1f 26 31 53
1f 41 41 1b 28 20 40 21 22 23
"

# 08 a real page of the bildschirmtext server project: page "0a" with its include (a custom
# character), clear-screen flag and publisher. Needs tools/fetch-corpus.sh; skipped without it.
corpus="$root/.cache/corpus/bildschirmtext/data"
if [ -d "$corpus/0" ]; then
  tmp=$(mktemp)
  node "$root/tools/oracle/mkstream.mjs" "$corpus/0/a" > "$tmp"
  r --out "$out/real-page.png" --scale 2 "$tmp"
  rm -f "$tmp"
fi
