# 1. Overview: a page is a little program

This is the first chapter of a guided tour through the CEPT videotex format, the language in
which every German Bildschirmtext (Btx) page was written. You do not need to know anything
about videotex yet. You do need Node 22 if you want to try the examples; every picture and every
byte string in these chapters was produced by the code in this repository.

| Chapter | Topic |
|---|---|
| **1. Overview** | What Btx was, and how a decoder thinks |
| [2. The byte stream](02-the-byte-stream.md) | Code table, escape sequences, how a stream is cut into tokens |
| [3. Cursor and positioning](03-cursor-and-positioning.md) | Where the next character lands |
| [4. Character sets](04-character-sets.md) | G0-G3, shifts, accents, mosaics |
| [5. Attributes](05-attributes.md) | Serial and parallel attributes, size, flash, lining |
| [6. Colors](06-colors.md) | The 32-entry color map and how to redefine it |
| [7. Custom characters](07-drcs.md) | DRCS: downloadable fonts and color tiles |
| [8. Pages and the server](08-pages-and-the-server.md) | How a page is stored and sent |
| [9. Real decoders](09-real-decoders.md) | Where hardware and software disagree |

## What Bildschirmtext was

Bildschirmtext was the videotex service of the Deutsche Bundespost. It ran from 1983 until 2001.
A subscriber connected a decoder to a telephone line and a TV set (later a PC) and fetched
pages from a central computer: news, train timetables, bank transfers, mail order. Users typed
a page number between `*` and `#`, and the page appeared.

The pictures looked like this:

![A sample page: a title, colored text, a color bar and a little mosaic staircase](../../images/format/overview.png)

This is not a screenshot of a bitmap that was sent over the line. A 480x240 bitmap at 1200 baud
would have taken minutes. What was sent is a stream of a few hundred bytes. The first lines of the page
above are these bytes (the quoted parts are plain text):

```
1b 22 41 0c                          parallel attributes, clear screen
1f 42 41 1b 23 21 54                 row 2: whole row blue
1f 43 41 83 8d "Bildschirmtext"      row 3: yellow, double height, text
```

The decoder in the TV set read the bytes one by one and obeyed them, like a tiny interpreter.

## The decoder is a small machine

Think of the decoder as a machine with a handful of registers and a memory:

- **A grid of 40 columns by 24 rows.** Every cell holds one character.
- **A cursor**, called the "active position". Characters go where the cursor is, and the cursor
  moves one cell to the right after each one.
- **Attributes**: color, size, flash and a few more, per cell.
- **Character sets**: tables that say which picture belongs to which byte.
- **A color map** of 32 colors and some tables that point into it.
- **Memory for custom characters**, which a page can download.

A page is a sequence of instructions for this machine: move the cursor here, switch to red, draw
this text, switch to the mosaic table, define a new letter. Nothing else exists. There is no
"draw a line" and no "load an image" in the part of the language that Btx used.

This is why the editor in this project can show you, for every cell on the screen, which bytes
produced it: the decoder simply has to remember which instruction wrote what.

## The grid: 40 x 24 cells of 12 x 10 dots

Each cell is 12 dots wide and 10 dots high. 40 x 12 = 480 and 24 x 10 = 240, so the whole picture
is 480 x 240 dots. On a real TV the dots were not square (the picture is 4:3), but the format
itself only knows dots.

Rows and columns are counted from 1 in the format: row 1 is the top, column 1 is the left.
Row 1 and row 24 are special on a real service: the header (provider name) and the footer (page
number and input line). Chapter 8 shows how the server builds them.

A second format, 40 x 20 cells of 12 x 12 dots, also existed. We mostly ignore it here.

## Layers

What you see at a given dot is the result of stacking up to four layers. From the top:

1. **Character foreground**: the dots of the glyph.
2. **Character background**: the rest of the cell.
3. **Full-screen or full-row background**: one color for the whole screen or for one row.
4. **Video**: the TV picture or whatever the decoder shows when nothing else does.

The color map has one special entry, number 8, called **transparent**. If the character
background is transparent, the layer below shows through. The default character background is
transparent, and the default full-screen background is black, so by default you get white text on
black.

![Transparent shows the layer below; black is a real color](../../images/format/layers.png)

The picture shows a blue full-screen background. Row 1 has transparent character backgrounds, so
blue shows around the letters. Row 2 sets the character background to black, which is a real
color and hides the blue. Rows 4 and 5 have a green full-row background; in row 5 a few cells
have a red character background on top of that.

## Why "CEPT Profile 1"?

The format was defined by CEPT, the European organization of postal and telecommunications
administrations, as recommendation T/CD 06-01. Later it became ETSI ETS 300 072, and ITU-T put
the same text into T.101 Annex C. It is a big toolbox: it also has vector graphics, photographic
images and a way to download software.

Terminals could not all implement everything, so the standard defines **profiles**: named subsets.
The German Bildschirmtext used **Profile 1** ("first horizon"):

- 8-bit codes (the control codes of the "C1" area exist as single bytes).
- Both serial and parallel attribute modes.
- All four character sets, accents, block and smooth mosaics.
- Custom characters (DRCS) and a redefinable color map.
- No vector graphics, no photographic mode.

The editor in this repository implements this subset. It is described byte by byte in
[the CEPT reference](../../cept-reference.md), which the chapters cite by section number.

## Try it

Render the tiny example page of this chapter:

```
node tools/render-example.mjs --out /tmp/hello.png --scale 2 --hex '
  1b 22 41 0c  1f 42 41 83 8d "Bildschirmtext"'
```

and dump what the decoder did with it, token by token:

```
node tools/ceptdump.mjs --text my-page.cept
```

`render-example.mjs` takes a hex string (text in double quotes is taken as ASCII) or a `.cept`
file; `--rows 1-5 --cols 1-20` crops, `--scale 4` zooms and `--grid` draws the cell grid.
The viewer shows the same thing interactively, see [using the viewer](../using-the-viewer.md).
Chapter 2 starts reading the bytes.
