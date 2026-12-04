# 9. Real decoders

[Previous: pages and the server](08-pages-and-the-server.md) | [Index](../README.md)

A standard describes what should happen. Hardware and software decoders do what their authors
made them do. This chapter collects the places where decoders differ from the text of the
standard and from each other. We found them by rendering pages twice, once with our renderer
and once with **XCept**, a decoder written at the University of Erlangen-Nuremberg in 1992/93
(we use the version in [btx_decoder](https://github.com/bildschirmtext/btx_decoder) as a
reference, "the oracle"), and looking at every pixel that differs.

The last full run (`node tools/compare.mjs`, needs `tools/fetch-corpus.sh` and
`tools/oracle/build.sh`) compared 612 pages of the corpus: **513 are identical**, 8 were skipped
(they need the server's CM generator, or have broken metadata). Almost every difference in the
rest comes from one of the points below.

The rule of this project: where the standard is clear, follow it; where it is silent, follow
what the decoders that Btx pages were tested on do.

| # | Topic | Standard | XCept | Our decoder |
|---|---|---|---|---|
| 1 | Format unit and the screen | "no assumption" about contents | keeps the screen | keeps the screen (unless the size changes) |
| 2 | DRCS with 24 bits per row | not stated | two code positions | two code positions |
| 3 | CSI flash controls in serial mode | silent | take a cell | take a cell |
| 4 | Redefining a color later | a look-up table in the display hardware | colors fixed when the cell is drawn | live, like hardware |
| 5 | RPT after a single shift | repeat the character | repeats the raw byte | repeats the character |
| 6 | Defined colors | 4 bits per component | capped at `F0` | full range |
| 7 | Flashing | flashes | never flashes | flashes (renderer takes a time) |
| 8 | APA and parallel attributes | resets them | resets them | resets them |

## 1. The format unit does not clear the screen

`US 2D` ("Define FORMAT") sets the screen size and wraparound. The standard says that after a
format change "no assumption can be made" about what is on the screen. A strict decoder
might clear it, a lazy one might leave it. Pages (nine of the corpus pages contain the
unit, sometimes in the middle of a page) rely on the screen **staying**.

```
1F 41 41 "A"  1F 2D 41  1F 42 41 "B"
```

Both decoders show `A` and `B`. We rebuild the screen only if the number of rows actually changes
(24 to 20 or back). The format unit is also a non-text unit: the bytes right after it
(`41` and an optional `70` or `71`) belong to it, and everything else up to the next `US` is skipped
(chapter 2).

## 2. DRCS with 24-bit rows take two codes

Covered in [chapter 7](07-drcs.md): a 12 x 10 character with 2 bits per dot, or a 6 x 10
character with 4 bits, needs 24 bits per row and occupies **two** character slots, so
consecutive definitions land on every second code. XCept does it (`drcs_step`), and
corpus pages address such characters with every second code, so we do the same.
The encoder in this repository warns if a page defines a character on the code that the
previous one has taken.

## 3. Serial CSI flash controls occupy a cell

In serial mode every attribute control takes a cell. For C1 controls the standard says so
explicitly. The flash states that need a parameter (fast flash, inverted flash,
reduced intensity, `CSI n A`) are written with `CSI`, and the text does not say whether they
take a cell as well.

Both decoders say yes. Rendering the same bytes:

```
ESC 22 40  1F 41 41 "ab"  9B 32 41  "cd"
```

![ours | XCept: both leave a gap after ab](../../images/format/xcept-serial-csi-flash.png)

Left: our renderer; right: XCept. A page that does not want the gap must step back with
`APB` (`08`) behind the control. None of the corpus pages uses these controls at all, so this
is a trap for pages that people write today, not one found in historic pages.

The oracle program we wrapped starts in **parallel** mode, where there is no cell at all; to
compare serial behavior the test stream must begin with `ESC 22 40`. Real pages normally select
the mode themselves: with `US 2F 41` or `US 2F 43` at the start of the body, or through the
server's `clear_screen` and `parallel_mode` flags (chapter 8).

## 4. Redefining colors after drawing

The first of the real differences in color.

```
CT3, yellow text (color map entry 19) .... then ... 1F 26 20 1F 26 31 39 74 64 (entry 19 := orange)
```

![ours | XCept: the line written before the redefinition](../../images/format/xcept-baked-colors.png)

Real hardware has a color look-up table: the cell stores "color 19", and the display
hardware turns 19 into RGB on every frame. Redefine 19 and **every** cell that uses it changes
at once.

XCept turns the color into RGB **when it draws the character**, so cells drawn before the
redefinition keep their old color (right picture, first line). The text drawn after it (second line) is
orange in both.

We store the color map entry in the cell and look it up when rendering, like the hardware.
A page that defines its palette first and draws second looks the same everywhere; a page
that redefines a color after using it looks different in XCept.

## 5. RPT after a single shift

```
1D 61 12 43
```

SS3 shows byte `61` from G3 (a smooth mosaic), and `RPT 3` should repeat what was just drawn.

![ours | XCept: four mosaics against one mosaic and three letters](../../images/format/xcept-repeat-shifted.png)

We repeat the **character** (four smooth mosaics). XCept repeats the raw byte `61` using the
*current* GL set, so the first character is the mosaic and the three repeats are letters `a`.
The standard says to repeat the preceding graphic character. A page that wants to be
safe on XCept writes the character again instead of using RPT after a single shift.

## 6. XCept caps defined colors at F0

A color component of 4 bits is expanded to 8 bits. The full value 15 should become 255. XCept
produces `F0` (240).

![ours | XCept: white is white, and light gray](../../images/format/xcept-color-cap.png)

Both pictures are the same two swatches: color 16, redefined to white (the 4-bit value `F` in all
components), and color 17, which stays red. Left is white. On the right the white is light gray
(240, 240, 240): XCept's expansion of the 4-bit value never reaches 255. It is a flaw of that
decoder, not a feature of the format. Our compare tool therefore uses a tolerance of 16
per channel.

## 7. XCept does not flash

All flash modes (`88`, the CSI modes, increment and decrement flash) are parsed and ignored:
text always shows. Our renderer takes a time parameter: with time 0 everything is "on" (this is
what the comparison uses), otherwise the phases of the flash modes (chapter 5) apply. The
Windows port of XCept has the same gap. We therefore have no second decoder with which to check our
flash timing; the phases are derived from the standard.

## 8. APA resets the parallel attributes

In parallel mode the attribute record travels with the cursor, and **APA, APH and CS reset
it** (the standard lists them in its table of resets, and XCept does the same). The effect
surprises people who write a colored word, position the cursor, and expect the color to continue:

```
ESC 22 41  1F 41 41 81 "A"  1F 41 42 "B"
```

`A` is red; `B` is white, because the APA before it reset the record. The new color must be sent
again after every APA. (In serial mode there is no record and no reset: markers live in
the cells.)

## What to do about it

For page authors and for the editor's encoder, the table gives the safe style:

- Select the attribute mode explicitly at the start of a page.
- Define colors before you use them.
- Do not use RPT after SS2 or SS3.
- Put an `APB` after serial CSI flash controls that should not leave a gap.
- Do not assume a format unit clears the screen.
- Send an APA and its attributes together.

## Try it

Compare one page. With the corpus fetched and the oracle built:

```
node tools/compare.mjs --out /tmp/cmp .cache/corpus/bildschirmtext/data/0/a
```

writes a side-by-side picture (ours | oracle | difference) for every page that differs. The
pictures of this chapter are regenerated with
`node docs/images/format/make-oracle-images.mjs`.
