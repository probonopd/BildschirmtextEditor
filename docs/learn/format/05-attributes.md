# 5. Attributes

[Previous: character sets](04-character-sets.md) | [Next: colors](06-colors.md)

A cell holds a glyph and a set of **attributes**: how the glyph is drawn. The attributes of
Bildschirmtext:

| Attribute | Values | Default |
|---|---|---|
| Foreground color | one of 8 colors from the current color table | white |
| Background color | one of 8 colors, or transparent | transparent |
| Size | normal, double height, double width, double size | normal |
| Flash | steady, normal, inverted, reduced intensity, fast (3 phases), moving | steady |
| Conceal | off, on | off |
| Lining | off, on (underline, or "separated" mosaics) | off |
| Invert | off, on (swap foreground and background) | off |
| Box | off, on (video shows through) | off |

(Two more, "marked" and "protected", only matter for input fields and are not drawn.)

There are two ways to set them, and a page chooses one with `ESC 22 40` (serial) or `ESC 22 41`
(parallel). This is the part of the format that confuses most people, so we take it slowly.

## The same bytes mean different things

The C1 bytes `80`-`9F` have two meanings:

| Hex | Serial mode | Parallel mode |
|---|---|---|
| `80`-`87` | Text foreground color (ABK ANR ANG ANY ANB ANM ANC ANW) | Foreground color (BKF RDF GRF ...) |
| `88` `89` | FSH flash, STD steady | same |
| `8A` `8B` | EBX end box, SBX start box | same |
| `8C`-`8F` | NSZ normal, DBH double height, DBW double width, DBS double size | same |
| `90`-`97` | Mosaic foreground color (MBK MSR MSG ...), enters the L set | **Background** color (BKB RDB GRB ...) |
| `98` | CDY conceal | same |
| `99` `9A` | SPL stop lining, STL start lining | same |
| `9B` | CSI | same |
| `9C` | BBD black background | NPO normal polarity |
| `9D` | NBD background = current foreground | IPO inverse polarity |
| `9E` | HMS hold mosaic | TRB transparent background |
| `9F` | RMS release mosaic | STC stop conceal |

Serial and parallel use the same bytes for colors, flash, box, size, conceal and lining. They differ
in what the color bytes `90`-`97` do, in how `9C`-`9F` are used, and above all in **what the control
does to the screen**.

## Serial attributes: markers and cells

In serial mode an attribute control is part of the row's text, like in teletext. It does three things:

1. It **occupies one cell**: the cursor moves on by one, and the cell shows a space.
2. It sets a **marker** in that cell for its attribute class (foreground color, size, flash ...).
3. The new value applies **from that cell to the right**, until the next marker of the same
   class on that row, or the end of the row.

The standard says the vacated position is generally displayed as a space. The visible result is
the gap you know from teletext. The new value applies in the control's own cell ("set-at"): a
background control changes the background of the very cell it occupies.

![Serial and parallel: the same bytes, different results](../../images/format/serial-vs-parallel.png)

Left: serial. Right: parallel. The bytes were `81 "Red" 82 "Green" 0D 0A 83 "Yellow"`, preceded
by `ESC 22 41` on the right. In serial mode each of the three controls took a cell, so `Red` starts in
column 2, and `Yellow` starts in column 2 of row 2 as well.

### Propagation

Controls reach as far right as they can. This is where serial gets interesting:

![A serial attribute runs to the next marker or the end of the row](../../images/format/serial-propagation.png)

Both rows are `ABCDEFGHIJKL` first. Then in the top row a red control is written over column 3 and
a green control over column 6. Red runs from column 3 to column 5; green from column 6 to the
end. In the bottom row the second marker is a white control (`87`) instead: white is the default,
but as a marker it still stops red.

```
1f 41 43 81    red at column 3          1f 42 43 81    red at column 3
1f 41 46 82    green at column 6        1f 42 46 87    white at column 6
```

Notes:

- Writing a letter over a control cell does not remove the marker. The attribute stays.
- Markers are per row. A new row starts with the defaults; serial attributes never continue to
  the next row.
- Each attribute class has its own markers. A size marker does not stop a color.
- To end an attribute, write its opposite (`87` to go back to white, `89` for steady, `8C` for
  normal size, `99` stop lining). The opposite occupies a cell too.
- `CAN` removes the markers to the right of the cursor, so you can wipe out a row's attributes.

### Background in serial mode

Serial has no "background color 3" control. It has two: `9C` makes the background the first entry
of the current color table (black in table 1; chapter 6) and `9D` makes the
background the same as the **current foreground color**. To get a yellow background with blue text
you write the yellow foreground, `9D` (background becomes yellow), and then the blue foreground:
`83 9D 84`, three cells.

### Mosaics and the gap

In a mosaic picture the gaps from serial controls are a problem. **Hold mosaic** (`9E`) is the
cure: from then on the cell of a serial control shows the last mosaic that was drawn, not a space.
`9F` releases it. The held mosaic is forgotten at the end of the row.

## Parallel attributes: a record that travels with the cursor

In parallel mode the controls take **no cell**. The terminal keeps one **current attribute
record** next to the cursor. A control changes that record; nothing is drawn and the cursor does
not move. Every character written then copies the whole record into its cell.

Things to know:

- The record travels with the cursor, also to the next row. In parallel mode, `81 "A" 0D 0A "B"`
  gives a red A and a red B.
- **APA, APH and CS reset the record** to the defaults (white on transparent, normal size, steady ...).
  APR and APD do not.
- Spaces count as characters, so a parallel background color fills the cells you write spaces into.
- If you switch to serial mode and back, the parallel record is kept, but ignored while serial is
  in force.
- Parallel changes affect only characters written afterwards. Older cells are not touched.

Real pages use both. A page the server sends is in serial mode, unless its metadata asks for
parallel mode (chapter 8). Most pictures in this guide use parallel mode because it has no gaps.

### Mixing the two

A character written in parallel mode puts its own complete record in the cell and a marker for
every attribute class. A serial control that comes later therefore stops at such a cell. If
you write `ABCDEF` in parallel mode and then a serial green control at column 3, only column 3
turns green: columns 4 to 6 have their own markers. (A serial control reaches the end of the row
only through cells that have no marker.)

## Full-row and full-screen attributes

Two escape sequences set an attribute for a whole row or the whole screen at once:

| Bytes | Scope |
|---|---|
| `ESC 23 21 Fe` | The row the cursor is in |
| `ESC 23 20 Fe` | The whole screen |

`Fe` is the 7-bit form of the parallel code: take the C1 byte and subtract `40`. A red
background (`91`) becomes `51`, blue (`94`) becomes `54`, red foreground (`81`) becomes `41`.

| Bytes | Effect |
|---|---|
| `1B 23 20 54` | Whole screen: blue background |
| `1B 23 21 52` | Current row: green background |
| `1B 23 21 41` | Current row: every cell turns red foreground |

Backgrounds go to a separate background layer, the full-row or full-screen background of
chapter 1. They show only where the **character background is transparent** (the default). A
red `91` character background in a green row stays red, as in the picture of chapter 1.
Other attributes (foreground, flash, lining, normal size, invert, conceal ...) overwrite the cells.

A full-row attribute also **removes the markers** of that attribute class in the row. A full-screen
attribute overwrites the cells but keeps the markers, so a serial marker still stops where it was.
Profile 1 requires only a full-screen background color; do not depend on more.

The layers picture of [chapter 1](01-overview.md) was made with `1B 23 20 54` (screen blue) and
`1B 23 21 52` (row green), plus a `90` black character background in row 2.

## Size

| Attribute | Cells the character covers |
|---|---|
| Normal | the cursor cell |
| Double height | the cursor cell and one cell of the next row |
| Double width | the cursor cell and the next cell to the right |
| Double size | both of the above (2 x 2 cells) |

![Double height: parallel grows up, serial grows down](../../images/format/double-height.png)

Both pictures were written at row 3. **In parallel mode a double-height character grows upward**:
the text occupies rows 2 and 3, and the cell it is anchored in (its "origin") is the upper one in row 2.
**In serial mode it grows downward**: rows 3 and 4, with the origin in row 3. The serial picture
is shifted one column to the right: the control took column 1.

```
1b 22 41  1f 43 41 8d "Parallel"        rows 2-3, starting at column 1
          1f 43 41 8d "Serial"          serial: rows 3-4, text from column 2
```

(the second line is a serial stream: no `ESC 22 41`, so `8D` is a control and takes a cell.)

More rules:

- The big character is drawn with the attributes of its origin cell.
- **Parallel** double height is inactive on the **top** row (the character would have no cell
  above). The decoder draws it at normal size. **Serial** double height is inactive on the
  **bottom** row.
- A double-width or double-size character moves the cursor by **two** columns when written.
  It is inactive in the last column.
- Another size control replaces the earlier one. Serial controls in Profile 1 are only `8C` (normal) and `8D` (double
  height). Double width and double size are parallel only.
- The cells under the big character are not available. Whatever you wrote there before is hidden.

## Flash

| Bytes | Name | Behavior |
|---|---|---|
| `88` | FSH | Flash: foreground visible for half the time, about 1 Hz |
| `89` | STD | Steady, stops any flash |
| `9B 30 41` | IVF | Inverted flash: on when FSH is off |
| `9B 31 41` | RIF | Reduced-intensity flash: alternate foreground with the matching color of the "other" color table |
| `9B 32 41` `9B 33 41` `9B 34 41` | FF1 FF2 FF3 | Fast flash (about 2 Hz), visible for one third, phases 1, 2, 3 |
| `9B 35 41` `9B 36 41` | ICF DCF | Phase advances (or goes back) with each character: the flashing seems to run along the text |

![Normal flash: on phase on the left, off phase on the right](../../images/format/flash.png)

Both pictures are the same stream: `ESC 22 41`, `88 "Flash" 0D 0A 89 "Steady"`. On the left
the flashing word is in its visible phase; on the right (0.75 seconds into the animation) it is
not. The steady word is always there. A renderer calls for the phase with a time stamp; with time
0 everything is "on".

Reduced intensity flash swaps to the same entry of the paired color table: color map entry `n`
alternates with entry `n` xor 8 (red and half-red).

In serial mode the `9B ... 41` controls **occupy a cell** just like `88`. The standard is not
explicit about the CSI forms, but real decoders (and ours) treat them like the C1 ones. Authors
therefore put an `APB` (`08`) behind them if they do not want a gap. Chapter 9 covers this.

## Conceal and reveal

![Concealed text: the answer is not drawn](../../images/format/conceal.png)

![The same page after the user pressed the reveal key](../../images/format/conceal-revealed.png)

`98` (CDY) hides characters: they are drawn as spaces. The user can reveal them with a key on the
decoder. Quiz pages used this. To end it: parallel `9F` (STC), or serial `9B 42`. A page
that uses `98` in parallel mode keeps concealing until it writes `9F`, because the record
travels with the cursor.

In both images the bytes are `ESC 22 41`, `1F 41 41`, `"Quiz: 7 x 6 = "`, `98 "42" 9F`, `0D 0A "Press the reveal key"`.

## Lining

![Underlined text and separated mosaics](../../images/format/lining.png)

`9A` (STL) starts lining and `99` (SPL) stops it. On text, lining is an **underline** on the last
dot row of the cell. On **mosaics** (and line drawing characters) it selects the **separated**
form: each block has a gap on its left and bottom edges, so blocks look like single tiles.
The picture shows the same mosaic bytes first contiguous and then lined (separated).

The standard does not say how wide the gap is. We use one dot.

## Invert

![Inverted text](../../images/format/invert.png)

Parallel `9D` (IPO) swaps foreground and background; `9C` (NPO) returns to normal. With the
default white on transparent, inverting gives a white cell with the letters cut out, through which
the layer below shows (see the first line of the picture; the second line is yellow). Invert
also reverses the flash clock. It exists only in parallel mode and as a full-row attribute.

## Box

`8B` (SBX) starts a boxed area and `8A` (EBX) ends it. A boxed cell does not show the
full-screen or full-row background; where its own background is transparent it lets the
**video** through. This is how a page could open a window onto the TV picture. Without a video
source our renderer shows black.

## Try it

```
node tools/render-example.mjs --out /tmp/attr.png --scale 4 --rows 1-2 --cols 1-14 --grid \
  --hex '1f 41 41 81 "Red" 82 "Green" 0d 0a 83 "Yellow"' \
  --hex '1b 22 41 1f 41 41 81 "Red" 82 "Green" 0d 0a 83 "Yellow"'
```

`node tools/ceptdump.mjs file.cept` prints serial controls as `ANR`, `ANG`, ... and parallel ones
as `RDF`, `GRF`, ...; the editor's explain panel does the same for each cell.
