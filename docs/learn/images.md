# Pictures: how images got onto Bildschirmtext

A Btx page is text, so a picture has to be built from characters. Providers used two tricks,
and a third, the color map, decided how good the result could look.

## Trick 1: mosaics

The G1 set has 63 block characters, each divided into 2 x 3 blocks ("sextants"). A cell has one
foreground and one background color, so a cell can show two colors in any of 64 patterns.
A 40 x 24 page becomes a picture of 80 x 72 blocks.

- Costs nothing from any budget: the characters are in every terminal.
- Needs few bytes (one character plus color changes per cell).
- Coarse, and every cell is limited to two colors out of the 8 of color table 1
  (plus the 16 redefinable colors, see below).

## Trick 2: downloaded characters (DRCS)

A page can send its own character shapes before the content (Dynamically Redefinable
Character Set). Pictures are cut into cell-sized pieces and each piece becomes a character.
Formats the importer uses:

| Format | Dots | Colors per character | Code positions per character |
|---|---|---|---|
| `12x10x1` | 12 x 10 | 2 (cell foreground and background) | 1 |
| `12x10x4` | 12 x 10 | 4 (the 4-color lookup table `dclut4`, shared by the whole page) | 2 |
| `6x10x16` | 6 x 10 | 16 (colors 16-31, shared by the whole page) | 2 |

6-dot characters are stretched to the 12-dot cell, so each dot is twice as wide as high.

### The 94-code budget

Codes 0x21-0x7E are the only positions a character can have: 94 of them. A character whose
rows need 24 bits (12 dots at 2 bits, 6 dots at 4 bits) is stored in two positions, so a page
holds at most 94 one-bit characters but only 47 four-color or sixteen-color ones. This is the
two-positions rule: such a character at code `n` also occupies `n + 1`, and a character
defined at `n + 1` overwrites half of it. The importer therefore hands out `0x21, 0x23, 0x25...`.

A 40 x 24 page has 960 cells. A photograph never repeats a cell exactly, so a photograph
cannot be made of 47 characters. Pictures that fit are logos and drawings: large flat areas
(a plain area is no character at all, only a space with a background color) and few
distinct edges.

### The 16 redefinable colors

Color map entries 0-15 are fixed. Entries 16-31 can be redefined by the page, with 4 bits
(16 levels) per channel, so 4096 possible colors, 16 at a time. This is where a picture gets its
look: `6x10x16` picks the best 16 colors of the picture and defines them; `12x10x4` picks 4.

## Transmission time

Btx ran at 1200 bit/s toward the user. With start, data, parity and stop bit a byte takes 10 bits
on the line: bytes x 10 / 1200 seconds. An empty page is a second; a picture page took
seconds to tens of seconds to build up, which is why providers avoided large pictures. The
importer shows this cost for the result (`estimateBytes`).

## How the importer decides

1. The picture is resampled by area averaging to the dots of the target rectangle
   (`stretch`, `cover` or `contain`).
2. Colors:
   - Mosaic and `12x10x1`: each cell gets the foreground/background pair (from the 8 fixed
     colors, optionally the page's colors 16-31, or 16 colors chosen from the picture) with the
     smallest squared color error. A mixed cell must beat a plain one by a margin, so flat areas
     stay flat and cost no characters.
   - `12x10x4`: the best 4 colors of the picture (median cut, then k-means), or with the
     fixed option the best 4 of the 8 fixed colors.
   - `6x10x16`: the best 16 colors, all of colors 16-31.
3. Dithering is optional: `ordered` adds a fixed pattern, `fs` (Floyd-Steinberg) spreads each
   error to neighboring dots. It gives smoother ramps but makes cells unique, which costs
   characters. `atkinson` (Bill Atkinson's dithering from the 1984 Macintosh) passes on only
   six eighths of the error: highlights and shadows become clean areas, contrast stays high
   and there is less noise. With only two colors per cell this usually looks best and keeps
   more custom characters identical (shareable).
4. Custom characters are deduplicated. A cell of one color becomes a space with a background
   color. In `12x10x1` a shape and its inverse in swapped colors count as one character.
5. If more characters are needed than fit, the importer says how many were needed and how many
   are available and suggests a smaller area or the mosaic mode. It never drops characters
   silently. On request (`onOverflow: 'merge'`) it merges similar characters (k-means over the
   character dots) until the page fits and reports how many were merged.

## Example

Left the picture, right a mosaic with 16 colors chosen from the picture and Floyd-Steinberg
dithering: 864 bytes, about 7 seconds at 1200 bit/s.

![Picture and its mosaic version](../images/import-example.png)

The same picture as `6x10x16` with merged characters (47 characters, 94 code positions, about 12 seconds):
the colors are much better, the shapes blockier.

![Picture and its 16-color custom character version](../images/import-example-drcs.png)

Try it from the command line:

    node tools/import-image.mjs --demo --mode mosaic --adaptive --dither fs --compare --out out.png
