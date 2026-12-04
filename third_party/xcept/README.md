# XCept font data

`rawfont.c` is copied verbatim from the XCept BTX decoder:
https://github.com/bildschirmtext/btx_decoder, commit f18b5de.

What it is: the glyph bitmaps of the Siemens/Commodore "Universal Btx Decoder" cartridge
for the Commodore 64 (software V3.3, Commodore article no. 606491), extracted from its ROM
by Arno Augustin and Frank Hoering (University of Erlangen-Nuremberg, 1992/1993).
Four sets of 96 glyphs, 12x12 pixels each (the last two rows are always empty).

How we use it: `tools/font/xcept-to-js.mjs` parses this file and generates
`core/glyphs-xcept.js`, which the renderer uses to draw characters. The generated data is
derived from this font and carries the same license.

License: 4-clause BSD, see `LICENSE`. Advertising clause (condition 3): all advertising
materials mentioning features or use of this software must display:

> This product includes software developed by the University of Erlangen-Nuremberg, Germany.
