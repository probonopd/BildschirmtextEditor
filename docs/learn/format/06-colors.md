# 6. Colors

[Previous: attributes](05-attributes.md) | [Next: custom characters](07-drcs.md)

Color controls (`81` red, `94` blue background ...) do not contain colors. They contain a number
from 0 to 7, which is looked up twice: first in a **color table**, then in the **color map**. A
page can change both. This chapter explains the lookup and how to define new colors.

## The color map: 32 entries

The terminal has a **color map** with 32 entries. Every entry is an RGB color. The defaults:

| Entry | Default color |
|---|---|
| 0-7 | black, red, green, yellow, blue, magenta, cyan, white (full intensity) |
| 8 | **transparent** (looks like black in the table, but means "show the layer below") |
| 9-14 | the same six colors at half intensity |
| 15 | gray (half white) |
| 16-23 | black ... white again, full intensity |
| 24-31 | black ... white again, full intensity |

Entries 0 to 15 are fixed in Profile 1. **Entries 16 to 31 can be redefined** by a page. Their
defaults duplicate the first eight colors, so a page that does nothing sees the same eight
colors in all four places.

## Four tables of eight

Each color control picks one of 8 colors, as a number 0-7 from the **current color table**. There
are four tables, each with 8 entries:

| Table | Selected by | Default content |
|---|---|---|
| CT1 | `9B 30 40` | color map 0-7 |
| CT2 | `9B 31 40` | color map 8-15 |
| CT3 | `9B 32 40` | color map 16-23 |
| CT4 | `9B 33 40` | color map 24-31 |

(`CT1`-`CT4`: `CSI 0 @` ... `CSI 3 @`. The digit is the ASCII character `30`-`33`.)

So with the default tables:

| Control | CT1 | CT2 | CT3 | CT4 |
|---|---|---|---|---|
| `80` / `90` (0) | black | transparent | black | black |
| `81` / `91` (1) | red | half red | red | red |
| `87` / `97` (7) | white | gray | white | white |

![The four color tables as background colors, over a blue screen: tables 1, 3 and 4 look the same, table 2 has half-intensity colors and a transparent first entry](../../images/format/color-tables.png)

The picture shows the eight backgrounds `90`-`97` for each table, written over a blue full-screen
background. Tables 3 and 4 equal table 1 until the page redefines something. The first entry of
table 2 is transparent: the blue of the screen shows through, whereas the black of the other
rows is real black.

Rules worth knowing:

- Choosing a table is **locking**: it stays in force until the next `CT` or until CS (CS goes
  back to table 1).
- Choosing a table does **not** recolor what is already on the screen. The color is looked up
  when the attribute is set, and the cell stores the resolved color-map entry. Switching to
  CT3 after writing red text leaves the red text red.
- The reduced-intensity flash alternates an entry with the one 8 away in the map (chapter 5).
- `Transparent` as a foreground shows the layer below the glyph; as a character background it
  shows the screen or row background; as a full-screen background it shows video.

Plenty of pages use CT3 or CT4 with redefined entries as their private palette.

## Redefining colors: `US 26`

A color unit starts with `1F 26`. Without a header, the unit loads the color map with RGB values
using 4 bits per color component. The shape is:

```
1F 26 20                          header with all defaults (color map, 4 bits, RGB)
1F 26 <n1> <n2> <data bytes...>   load colors starting at entry number n1n2 (decimal digits)
```

The first entry is written as one or two decimal digits as ASCII, so entry 19 is `31 39`. Every
color takes **two data bytes** (2 bits for each of R, G, B per byte, most significant bits first):

| Byte | Bit 7 6 | 5 | 4 | 3 | 2 | 1 | 0 |
|---|---|---|---|---|---|---|---|
| first | `0 1` | R3 | G3 | B3 | R2 | G2 | B2 |
| second | `0 1` | R1 | G1 | B1 | R0 | G0 | B0 |

R3 is the most significant bit of the 4-bit red value, R0 the least. The `01` in the two high bits
makes every data byte a printable character from columns 4-7. Consecutive pairs fill consecutive
entries. The unit ends at the next `US`.

### Worked example: entry 19 becomes orange

Orange as 4-bit components: R = 15 (`1111`), G = 8 (`1000`), B = 0 (`0000`).

| | R3 G3 B3 R2 G2 B2 | R1 G1 B1 R0 G0 B0 |
|---|---|---|
| bits | `1 1 0 1 0 0` | `1 0 0 1 0 0` |
| byte | `01 110100` = `74` | `01 100100` = `64` |

```
1F 26 20                header
1F 26 31 39 74 64       entry 19 := (15, 8, 0)
```

The decoder expands each 4-bit value to 8 bits: 15 becomes 255 and 8 becomes 136, so entry 19 is
`(255, 136, 0)`. Entry 19 is table 3, number 3: the yellow slot of CT3. After the definition,
`9B 32 40 93` selects CT3 and a yellow-slot background, which now shows orange.

![Table 3 before and after redefining entry 19 to orange](../../images/format/color-redefine.png)

Left: CT3 with defaults. Right: the same bytes after the two lines above; only the fourth swatch
changed.

The same example from the cheat sheet of the community document: entry 19 := R=F, G=D, B=0 is
`1F 26 20 1F 26 31 39 76 66`, which gives (255, 221, 0).

### A whole palette

A server palette file (`.pal`, chapter 8) is a list of up to 16 colors starting at entry 16.
It becomes `1F 26 20`, `1F 26 31 36` (entry 16), then 32 data bytes: 16 colors x 2 bytes.
Colors are 8-bit in the file; only the top 4 bits of each component are sent.

### What the decoder rejects

- Entries 0-15 cannot be redefined. A definition that starts there is ignored (the decoder
  records the note `color-entry-fixed` in its trace).
- `1F 26 21` resets the color map, all tables and the DCLUTs to their defaults.
- A reset (`US 2F ...`) and CS do **not** reset colors; only `1F 26 21` does.

Real CLUT hardware changes the colors the moment you redefine them: every cell that used entry 19
is recolored at once. This decoder behaves the same. Chapter 9 shows a decoder that does not.

## DCLUTs: colors for custom characters

A custom character with more than one bit per dot (chapter 7) does not carry colors; each dot
carries a small number (0-3 for 2 bits, 0-15 for 4 bits). A **DCLUT** ("DRCS color lookup table")
turns that number into a color-map entry.

| Dots | Entries | Default DCLUT |
|---|---|---|
| 2 bits | 4 | color map 0, 1, 2, 3 (black, red, green, yellow) |
| 4 bits | 16 | color map 16-31 (the redefinable half) |

You change it with a color unit that has a different header:

```
1F 26 20 22 20 35 40        header: target = DCLUT (22 20), 5 bits per entry (35), entries are
                            color-map numbers (40)
1F 26 31 53                 DCLUT entry 1 := color map entry 19
```

The data byte `53` is `01 0 T1 T0 F2 F1 F0` with `0x40` set, so the low 5 bits are the
map entry: `53` -> `10011` = 19. The bytes in the header, in order:

| Bytes | Meaning |
|---|---|
| `1F 26 20` | Color header |
| `22` | Target: `20` color map, `21` CLUT, `22` DCLUT |
| `20` | Table number 0 |
| `35` | 5 bits per entry (the ASCII digit) |
| `40` | The data are color-map numbers (`41` would mean RGB data) |

A header stays valid until the next one. After a DCLUT header, a following RGB color unit
needs a fresh `1F 26 20` header first, or the bytes are interpreted as table entries.

The custom-character chapter uses this to recolor a character without sending it again.

## Try it

```
node tools/render-example.mjs --out /tmp/pal.png --scale 2 --rows 1-1 --cols 1-17 \
  --hex '1b 22 41 0c 1f 41 41 9b 32 40 90 "  " 91 "  " 92 "  " 93 "  " 94 "  " 95 "  " 96 "  " 97 "  "' \
  --hex '1b 22 41 0c 1f 26 20 1f 26 31 39 74 64 1f 41 41 9b 32 40 90 "  " 91 "  " 92 "  " 93 "  " 94 "  " 95 "  " 96 "  " 97 "  "'
```
