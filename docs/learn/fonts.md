# Fonts: how Bildschirmtext draws characters

## 12x10 cells

A Bildschirmtext screen is 40 columns by 24 rows. Each character cell is 12 pixels wide and
10 pixels high, which gives the 480x240 pixel picture of the CEPT Profile 1 terminals.
Pixels are on or off per glyph; color is applied per cell from the attributes.

## The four stored sets

| Key | Standard name | Content |
|---|---|---|
| `primary` | G0 | ASCII-like letters, digits, punctuation |
| `mosaic2` | G1 | Block mosaics (2x3 "sextants") |
| `supplementary` | G2 | Special characters, accents and the non-spacing diacritics at 0x40-0x4F |
| `mosaic3` | G3 | Smooth mosaics and line drawing |

Each set has 96 glyphs for codes 0x20-0x7F. Surprise: XCept stores the G1 mosaics as bitmaps
too, so we do not need to generate them (we may still verify them later).

Diacritics in G2 are non-spacing: the terminal draws the mark, then the letter that follows,
into the same cell. In the contact sheet they appear as small marks at the top of cells.

## Where the font comes from

The bitmaps were extracted from the ROM of the Siemens/Commodore "Universal Btx Decoder"
cartridge for the Commodore 64 by the authors of XCept (University of Erlangen-Nuremberg,
1992/1993). We take them from https://github.com/bildschirmtext/btx_decoder, commit f18b5de,
file `third_party/xcept/rawfont.c`. License: 4-clause BSD, see `third_party/xcept/`.

## Bit layout

In `rawfont.c` a glyph is 24 bytes: 12 rows of 2 bytes. Each byte holds 6 pixels, bit 5 is the
leftmost; the first byte is the left half of the row, the second the right half. The last two
rows are always empty, so we keep 10 rows. In `core/glyphs-xcept.js` a glyph is 10 numbers,
one per row (top first), each a 12-bit integer where bit 11 is the leftmost pixel.

## Regenerating

    node tools/font/xcept-to-js.mjs      # writes core/glyphs-xcept.js
    node tools/font/contact-sheet.mjs    # writes docs/images/font-xcept.png

The code imports glyphs only through `core/glyphs.js`, so a better font can replace this one
later in a single place.

## Contact sheet

Rows in each block are the high nibble of the code (2-7); top to bottom: primary, mosaic2,
supplementary, mosaic3.

![All glyphs of the XCept font](../images/font-xcept.png)

This product includes software developed by the University of Erlangen-Nuremberg, Germany.
