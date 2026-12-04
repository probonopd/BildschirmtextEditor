# 4. Character sets

[Previous: cursor and positioning](03-cursor-and-positioning.md) | [Next: attributes](05-attributes.md)

A graphic byte says "draw glyph number N", but which glyph that is depends on the **character
set** that is in force. Pages use this to get letters, accents, block graphics and line drawing
out of the same few bytes.

## The four sets: G0 to G3

The terminal has four slots, **G0 to G3**, and each holds one 96-position table of glyphs. The
default contents:

| Slot | Set | Contents |
|---|---|---|
| G0 | Primary | Letters, digits, punctuation: nearly ASCII (see below) |
| G1 | Mosaic 2 | Block mosaics (2 x 3 "sextants"), smooth mosaics, a few extras |
| G2 | Supplementary | Accented letters' marks, symbols, fractions, `ß`, `Æ`, `ø` ... |
| G3 | Mosaic 3 | Line drawing, arrows, circles, and more smooth mosaics |

The primary set differs from ASCII at a few "national positions" that a country may replace:
`#`, `4/0` (`@`), `[ \ ] ^`, `` ` ``, `{ | }`, and position `2/4`, which is the general currency sign and not
`$`. The standard does not give German values for them; German pages write umlauts and `ß` with
characters from G2 instead (see below).

![The same byte 61 shown from G0, G1, G2 and G3](../../images/format/same-byte-four-sets.png)

The picture shows byte `61` four times: `a` from G0, a block mosaic from G1, `Æ` from G2 and a
smooth mosaic from G3. The bytes are `"a" 20 0E "a" 0F 20 1B 6E "a" 0F 20 1B 6F "a" 0F`.

## Designation: loading a slot

`ESC` + a slot byte + a set byte loads a slot:

| Slot byte | Slot | | Set byte | Set |
|---|---|---|---|---|
| `28` | G0 | | `40` | Primary |
| `29` | G1 | | `63` | Mosaic 2 |
| `2A` | G2 | | `62` | Supplementary |
| `2B` | G3 | | `64` | Mosaic 3 |

So `1B 28 63` puts the mosaic set into G0, and `1B 28 40` puts the primary set back. Any set can
go into any slot (16 combinations). A custom character set (DRCS, chapter 7) is designated with
an extra `20`: `1B 28 20 40` loads it into G0.

Normally you never designate anything: the defaults above are right for text and mosaics.

## Invocation: showing a slot

A slot must be **invoked** into one of two areas of the code table before its glyphs appear:

- **GL**, the left area (bytes `20`-`7F`), holds G0 by default.
- **GR**, the right area (bytes `A0`-`FF`), holds G2 by default.

Shifts change what is in them:

| Bytes | Name | Effect |
|---|---|---|
| `0F` | SI / LS0 | G0 into GL |
| `0E` | SO / LS1 | G1 into GL |
| `1B 6E` | LS2 | G2 into GL |
| `1B 6F` | LS3 | G3 into GL |
| `1B 7E` | LS1R | G1 into GR |
| `1B 7D` | LS2R | G2 into GR |
| `1B 7C` | LS3R | G3 into GR |
| `19` | SS2 | Only the next character comes from G2 |
| `1D` | SS3 | Only the next character comes from G3 |

The `LSn` shifts are **locking**: they stay until another shift. The **single shifts** SS2 and
SS3 affect one character only; they are handy for one accented letter in a line of text. There is
no way to put G0 into GR: GR can only hold G1, G2 or G3.

Examples, verified with the decoder:

| Bytes | Result |
|---|---|
| `0E "abc" 0F "d"` | Three mosaics, then a normal `d` |
| `1B 6F "ab" 0F` | Two G3 smooth mosaics; `0F` back to G0 |
| `1D 61 61` | A G3 mosaic, then a normal `a` |
| `19 53 63` | A G2 character (`©`), then a normal `c` |
| `1B 7E A1` | G1 into GR, then `A1` shows mosaic `21` |

### Why two ways?

In a 7-bit environment (a modem line that could not carry the 8th bit) only GL exists, and every
character from G2 needs SS2 or a locking shift. In the 8-bit environment that Btx used, G2 sits
in GR by default, so accented letters are single bytes in `A0`-`FF`. Our tokenizer accepts
both.

## Accents: diacritic composition

Most accents are not stored as finished letters. G2 holds **non-spacing marks** at positions
`41`-`4F`, and a mark combines with the **next** character into one cell. There are only two
things to remember:

1. The mark is sent first, then the letter.
2. The mark does not move the cursor; the letter does.

| Mark | G2 position | Mark | G2 position |
|---|---|---|---|
| grave | `41` | diaeresis (umlaut) | `48` |
| acute | `42` | ring | `4A` |
| circumflex | `43` | cedilla | `4B` |
| tilde | `44` | double acute | `4D` |
| macron | `45` | ogonek | `4E` |
| breve | `46` | caron | `4F` |
| dot above | `47` | | |

In 8-bit form the mark is a GR byte, which is `80` + the G2 position: the umlaut is `48` + `80` =
`C8`. In 7-bit form it is `19 48` (SS2, then the G2 position).

| Text | 8-bit | 7-bit |
|---|---|---|
| ä | `C8 61` | `19 48 61` |
| ö | `C8 6F` | `19 48 6F` |
| ü | `C8 75` | `19 48 75` |
| Ä Ö Ü | `C8 41` `C8 4F` `C8 55` | `19 48 41` ... |
| é | `C2 65` | `19 42 65` |
| ß | `FB` | `19 7B` |
| ç | `CB 63` | `19 4B 63` |

`ß` is not a combination: it is the single G2 character at position `7B`.

![Accented letters composed from a mark and a base letter](../../images/format/diacritics.png)

A mark followed by a space gives the bare accent. A mark followed by a character that is not from
the primary set (a mosaic, say) is dropped and the character is shown on its own. The standard asks
for at least the base letter when a combination is not available.

## Block mosaics: the sextant bit layout

G1 holds the **block mosaics**: every character is a cell cut into two columns and three rows,
six little blocks ("sextants"), each on or off. 2^6 = 64 combinations. Each sextant is one bit
of the byte:

```
     bit    byte value
   +----+----+  +------+------+
   | b1 | b2 |  | 0x01 | 0x02 |
   +----+----+  +------+------+
   | b3 | b4 |  | 0x04 | 0x08 |
   +----+----+  +------+------+
   | b5 | b7 |  | 0x10 | 0x40 |
   +----+----+  +------+------+
```

Start from `20` (the empty mosaic) and add the values of the sextants that should be lit. Bit 6
(`0x20`) is always set in a mosaic code. The bottom-right sextant uses bit 7 (`0x40`), which puts
its patterns in columns 6 and 7 of the table instead of 2 and 3:

| Bytes | Sextants lit |
|---|---|
| `21` | top left |
| `22` | top right |
| `24` | middle left |
| `28` | middle right |
| `30` | bottom left |
| `60` | bottom right |

![The six single-sextant mosaics 21 22 24 28 30 60](../../images/format/mosaic-bits.png)

The picture is `0E 21 20 22 20 24 20 28 20 30 20 60`: the six characters from the table, with
a space between them. Combinations just add up: `23` is both top sextants (a bar at the top),
`35` = `20` + `01` + `04` + `10` is the whole left column, `6A` = `20` + `02` + `08` + `40` is the
whole right column.

All 64 patterns, in code order: `20`-`3F` (first 32, bottom right off), `60`-`7E` (31 patterns,
bottom right on), and the solid block `5F`. The last pattern, all six lit, would be `7F`, but
`7F` is DEL, so the solid block lives at `5F`:

![All 64 block mosaics, 8 per row](../../images/format/mosaic-chart.png)

The picture has 8 patterns per row, each followed by an empty cell. Reading order: row 1 is
`20`-`27`, row 2 `28`-`2F`, row 3 `30`-`37`, row 4 `38`-`3F`, row 5 `60`-`67`, row 6 `68`-`6F`,
row 7 `70`-`77`, row 8 `78`-`7E` and the solid block `5F`.

A mosaic is just a glyph in a cell: its color is the foreground color of the cell, the cell
background shows through the off sextants.

## The L set: mosaics without designation

Serial mosaics have a shortcut. The serial colors `90`-`97` ("mosaic black" to "mosaic white")
set the foreground color and also **invoke the L set**. In it, columns 2, 3, 6, 7 are the
same 63 block mosaics and columns 4 and 5 are the capital letters of G0. So you get capitals and
block graphics together, without touching any G register:

```
1f 41 41 92 "A" 61 35 7f 87 "A" 61
```

The first cell is the control itself (a space; the foreground is green from there on). `A` stays a
letter, `61` and `35` are mosaics, `7F` is a solid block (as it is with G1 invoked), `87` ("alpha white")
leaves the L set again, and then `A` and `61` are an ordinary letter and an ordinary `a`.

The L set ends at the end of the row, with a serial foreground color `80`-`87`, when parallel
mode is invoked, and when you put any G set into GL (SI, SO, LS2, LS3). Lower-case letters
are not available in it, since columns 6 and 7 are mosaics.

## Smooth mosaics

The block mosaics are rectangles. The standard also has **smooth mosaics**: triangles and
diagonal cuts that let you draw slanted lines and rounded shapes.

![Smooth mosaics: G1 columns 4 and 5 (rows 1 and 2), G3 columns 4 to 7 (rows 4 to 7)](../../images/format/smooth-mosaics.png)

- **G1 `40`-`5F`** (rows 1 and 2 of the picture). 28 smooth mosaic shapes, a thin vertical bar on the left (`4E`)
  and one on the right (`5E`), a dot pattern (`4F`), and `5F`, the solid block.
- **G3** (rows 4 to 7 of the picture; it is the default G3, invoked with `1B 6F`):
  - `40`-`5E`: line drawing, arrows, a small and a large filled circle (`4D`, `4E`) and a ring (`4F`).
  - `60`-`7D`: 28 smooth mosaics that are the **complements** of the G1 ones: foreground and
    background swapped. With them a diagonal edge between two colors needs no change of the cell
    background.

All other G3 positions are reserved. The standard gives drawings but no dot patterns for these
glyphs, so every decoder draws its own; the shapes in the picture are those of the XCept font
(see [fonts.md](../fonts.md)).

## DEL

`7F` (DEL) is a control, not a graphic, but it takes a cell and moves the cursor like a space.
RPT can repeat it.

- In the primary set it shows a "delete" box, a filled rectangle a little smaller than the cell.
- In mosaic mode the standard has it blot out the cell with the foreground color: a solid block.
  Our decoder does this both in the L set and with G1 invoked (for example by `0E`).

That is why `7F` is not a mosaic pattern: the cell with all six sextants lit is `5F`.

## Try it

```
node tools/render-example.mjs --out /tmp/sets.png --scale 4 --rows 1-1 --cols 1-12 --grid \
  --hex '1f 41 41 "a" 20 0e "a" 0f 20 1b 6e "a" 0f 20 1b 6f "a" 0f'
```

`node tools/ceptdump.mjs` shows `DESIG`, `LS2`, `SO` and so on as separate lines; look for them.
Chapter 5 adds attributes to the glyphs.
