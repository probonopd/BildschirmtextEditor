# 7. Custom characters (DRCS)

[Previous: colors](06-colors.md) | [Next: pages and the server](08-pages-and-the-server.md)

The four character sets are fixed. When a page needs a company logo, a Gothic font, a map
symbol or a small picture, it **downloads its own glyphs** into the terminal and then writes
them like text. The standard calls this DRCS, "dynamically redefinable character set". Btx pages
used it for logos, fonts and photo-like pictures made of many small colored tiles.

A DRCS is a set of up to 94 glyphs, with codes `21`-`7E`. Using it takes three steps:

1. A **header** unit describes the glyphs: size and number of colors.
2. One or more **pattern** units send the dots.
3. An escape sequence **designates** the DRCS into G0, G1, G2 or G3, and the page writes the
   codes.

![A downloaded smiley used inside a line of text](../../images/format/drcs-smiley.png)

The fourth cell of this row is a custom glyph (code `21`); everything else is normal text. The
page is listed below. Zoomed into the glyph:

![The smiley, 12 x 10 dots](../../images/format/drcs-smiley-big.png)

## Step 1: the header

```
1F 23 20 28 20 40 47 41
```

| Bytes | Field | Meaning |
|---|---|---|
| `1F 23` | | DRCS unit |
| `20` | | This is a header (a pattern unit has the first character code here) |
| `28` | ICS | "Identification of the character set": first repertory, **delete** the existing set first |
| `20 40` | ICS | The set is not registered with ISO; its private name is `40` |
| `47` | SDC | Dot matrix: `4/7` = 12 x 10 dots |
| `41` | SDC | 1 bit per dot (`41` = 1, `42` = 2, `43` = 3, `44` = 4 bits) |

The first ICS byte is `20` plus a flag: `20` / `21` keep the old set (first / second repertory),
`28` / `29` delete it first. The private name (`40`-`7E`) identifies the set when you designate it.
The remaining bytes of the header, "SCM" (coding method) and "SSA", are optional: the default is **direct
coding**, which is the only method Profile 1 needs. Our decoder implements only direct coding.

The matrix sizes `4/p` of the shorthand:

| p | Size | p | Size | p | Size | p | Size |
|---|---|---|---|---|---|---|---|
| `40` | 16 x 24 | `44` | 12 x 24 | `48` | 8 x 12 | `4C` | 6 x 5 |
| `41` | 16 x 20 | `45` | 12 x 20 | `49` | 8 x 10 | `4D` | 4 x 10 |
| `42` | 16 x 12 | `46` | 12 x 12 | `4A` | 6 x 12 | `4E` | 4 x 5 |
| `43` | 16 x 10 | `47` | **12 x 10** | `4B` | 6 x 10 | `4F` | 6 x 6 |

Profile 1 asks terminals for 12 x 10, 12 x 12, 6 x 10, 6 x 12, 6 x 5 and 6 x 6, with 1, 2 or 4
bits per dot. A matrix other than the cell size is stretched to the cell. The header stays in
force for all following pattern units until the next header.

## Step 2: pattern data

```
1F 23 21 30 2C 47 78 48 44 52 52 21 54 4A 53 72 48 44 47 78 20
```

`1F 23` again, then **`21`: the code of the first character** that this unit defines. After that
come the dots.

The dots of a character are sent **six at a time**, row by row from the top left corner. Each
byte from `40` to `7F` carries six dots in its low six bits; the most significant of them is the
leftmost dot, and 1 is a lit dot. A row 12 dots wide needs two bytes. A row does not have to start at a byte
boundary: for a 4-dot-wide character the second row starts in the middle of a byte.

Bytes in column 2 and 3 are **commands**:

| Byte | Name | Action |
|---|---|---|
| `30` | B1 | Start a new character (its first bit plane) |
| `31`-`33` | B2-B4 | Start the next bit plane (colors; see below) |
| `20` | Sf | Fill the rest of the character with 0 |
| `2F` | Ss | Fill the rest of the character with 1 |
| `21`-`2A` | R1-R10 | Repeat the last complete row 1 to 10 times |
| `2C` | S0 | A complete row of 0s |
| `2D` | S1 | A complete row of 1s |
| `2E` | Sr | Fill the rest of the character with the last complete row |

The smiley, byte by byte. A bit is `X` if lit:

| Bytes | Meaning | Rows made |
|---|---|---|
| `30` | B1: new character | |
| `2C` | S0: a row of zeros | row 0: `............` |
| `47 78` | `000111 111000` | row 1: `...XXXXXX...` |
| `48 44` | `001000 000100` | row 2: `..X......X..` |
| `52 52` | `010010 010010` | row 3: `.X..X..X..X.` |
| `21` | R1: repeat the last row once | row 4: `.X..X..X..X.` |
| `54 4A` | `010100 001010` | row 5: `.X.X....X.X.` |
| `53 72` | `010011 110010` | row 6: `.X..XXXX..X.` |
| `48 44` | | row 7: `..X......X..` |
| `47 78` | | row 8: `...XXXXXX...` |
| `20` | Sf: fill the rest with 0 | row 9: `............` |

Dot byte `47` is `0x40 | 000111`, so the dots `000111` are the low six bits. Ten rows of two
bytes would be 20 bytes; with S0, R1 and Sf the character takes 17 data bytes plus the `30`.

Several characters can follow in the same unit: each `30` begins the next one and its code
is the previous code plus one (but see "Two code positions" below).

## Step 3: designate and write

```
1B 28 20 40        G0 := the DRCS named 40
21                 draws the smiley
1B 28 40           G0 := the primary set again
```

`ESC` `28` + slot, then `20` and the private name. Slot bytes are `28` for G0, `29` G1, `2A`
G2, `2B` G3; a second repertory uses `2C`-`2F`. Slot and name together form a key; if the page
named the set `40` in the header, designate `... 20 40`.

While the DRCS sits in G0, ordinary letters are gone, so the page designates the primary set
again afterwards. The alternative is to put the DRCS into G3 (`1B 2B 20 40`) and fetch single
characters with SS3 (`1D 21`).

The picture at the top comes from:

```
1B 22 41 0C
1F 23 20 28 20 40 47 41  1F 23 21 30 2C 47 78 48 44 52 52 21 54 4A 53 72 48 44 47 78 20
1F 41 41 "Hi " 1B 28 20 40 21 1B 28 40 " there"
```

A real server keeps the first two lines in a `.inc` file and the page body starts with `1F 41 41`
(chapter 8).

All attributes apply to a one-bit DRCS: foreground and background color, flash, size, lining
(an underline). A custom character is just a glyph.

## Two code positions for big characters

The simple rule "next character, next code" has one exception. A character with **24 bits per
row** (a 12 x 10 matrix with 2 bits per dot, or a 6 x 10 matrix with 4 bits per dot) uses **two
code positions**. A terminal's DRCS memory was dimensioned for 12 x 10 dots at one bit per
character slot, and a character twice that size takes two of them. The consequence is that the
next character defined in the same unit gets the code **two higher**, and a page must display
the characters with every second code.

In our decoder, in XCept, and on the corpus pages that use it, the rule is the same:

| Matrix | Bits per dot | Bits per row | Codes per character |
|---|---|---|---|
| 12 x 10 | 1 | 12 | 1 |
| 12 x 10 | 2 | **24** | **2** |
| 6 x 10 | 4 | **24** | **2** |
| 6 x 10 | 1 | 6 | 1 |

The picture below defines two 4-color characters in one unit starting at `21`; the second one is
at `23`. Code `22` is empty.

## Color characters: bit planes

A character with 2 or 4 bits per dot is sent as several **bit planes**, one block of dots per
bit. `30` (B1) starts the plane with the **lowest** bit of every dot's number, `31` (B2) the next,
`32` and `33` the highest ones. The dot's number is then the sum, and the number is looked up in the
**DCLUT** (chapter 6) to get a color: 4-color default = black, red, green, yellow.

A character that has four quadrants of different colors, 12 x 10 dots, 2 bits per dot:

```
1F 23 20 28 20 40 47 42                  header: 12 x 10, 2 bits (42)
1F 23 21                                 first code 21
 30 2D 24 20                             plane 1 (low bit): S1, R4, Sf
 31 7F 40 29                             plane 2 (high bit): 111111 000000, R9
```

| Bytes | Plane | Meaning |
|---|---|---|
| `30` | low bit | New character, first plane |
| `2D` | | Row 0: all ones |
| `24` | | R4: repeat it 4 times, so rows 0-4 are all ones |
| `20` | | Sf: rows 5-9 are zeros |
| `31` | high bit | Second plane |
| `7F 40` | | Row 0: left half 1, right half 0 (`111111` `000000`) |
| `29` | | R9: the same row 9 more times, so all 10 rows |

Per dot (high bit, low bit) the numbers are: top left `11` = 3 (yellow), top right `01` = 1 (red),
bottom left `10` = 2 (green), bottom right `00` = 0 (black).

A second character in the same unit is `30 2F 31 20` here: plane 1 is all ones (Ss), plane 2 is
all zeros, so every dot is 1: a solid red tile. Because this is the 24-bits-per-row case, it lands on
code `23`.

![Left: default colors. Right: DCLUT entry 1 now points at color map entry 19, which was redefined to orange](../../images/format/drcs-color.png)

The page of the left picture: `1B 22 41 0C`, the header and the unit above, then `1F 41 41 1B 28 20 40 21 22 23`.
Cell 1 is the quadrant tile, cell 2 (code `22`) is empty and cell 3 (code `23`) is the red tile.
For the right picture, before the page text:

```
1F 26 20 1F 26 31 39 74 64             color map entry 19 := orange (chapter 6)
1F 26 20 22 20 35 40 1F 26 31 53       DCLUT entry 1 := color map entry 19
```

Both red areas are now orange, and the other colors have not changed.

### Sharing planes

If planes are equal, their data is sent once with all their plane commands in front: `30 31 <block>`
makes plane 1 and plane 2 the same block. For a 16-color character, `30 31 32 <block> 33 20` means
that planes 1 to 3 share the block and plane 4 is all zeros (`20`, "fill with 0").

## Limits

- Profile 1 asks for one set of 94 characters. Our decoder keeps several, keyed by the private name.
- Run-length coding (`SCM 51`) is defined by the standard but not needed in Profile 1; we do not
  implement it.
- Characters can be defined at any time and as often as you like; an existing code is replaced.
- 16-color characters use the 16 entries 16-31 of the color map unless a DCLUT says otherwise.

## Try it

```
node tools/render-example.mjs --out /tmp/smiley.png --scale 20 --rows 1-1 --cols 1-1 --hex '
1b 22 41 0c 1f 23 20 28 20 40 47 41
1f 23 21 30 2c 47 78 48 44 52 52 21 54 4a 53 72 48 44 47 78 20
1f 41 41 1b 28 20 40 21'
```

Change a byte, render again. The row bytes `47 78` are the top of the face: try `4F 7C` for a wider one.
