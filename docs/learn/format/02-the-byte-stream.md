# 2. The byte stream

[Previous: overview](01-overview.md) | [Next: cursor and positioning](03-cursor-and-positioning.md)

A page is a list of bytes. This chapter explains how the decoder cuts that list into
instructions. It is only about shape: which bytes belong together. What an instruction does
comes in the next chapters.

## The 8-bit code table

Btx uses an 8-bit code. The 256 byte values are split into four areas:

| Bytes | Name | Contents |
|---|---|---|
| `00`-`1F` | **C0** | Control functions: cursor movement, clear screen, shifts, `ESC`, `US` |
| `20`-`7F` | **GL** (graphics left) | `20` space, 94 graphic characters, `7F` DEL |
| `80`-`9F` | **C1** | Control functions for attributes: colors, size, flash, `CSI` |
| `A0`-`FF` | **GR** (graphics right) | 94 more graphic characters (`A1`-`FE`) |

The standard writes a byte as column/row: the high nibble is the column, the low nibble the row.
So `4/1` is `0x41`, the letter A, and `1/15` is `0x1F`. You will see this notation in the
standard; this guide uses hex.

Which characters appear in GL and GR depends on the character set that is currently invoked.
By default GL shows the "primary" set (nearly ASCII) and GR shows the "supplementary" set with
umlauts and accents. Chapter 4 explains how to change that.

## C0 controls

The C0 controls that Btx pages use:

| Hex | Name | Meaning |
|---|---|---|
| `08` `09` `0A` `0B` | APB APF APD APU | Move the cursor left, right, down, up |
| `0D` | APR | Cursor to column 1 of the same row |
| `1E` | APH | Cursor to row 1, column 1 |
| `0C` | CS | Clear screen |
| `18` | CAN | Blank from the cursor to the end of the row |
| `12` | RPT | Repeat the previous character; one parameter byte follows |
| `0E` `0F` | SO SI | Switch the left table to G1 or back to G0 |
| `19` `1D` | SS2 SS3 | The next character only comes from G2 or G3 |
| `11` `14` | CON COF | Cursor on, off |
| `1B` | ESC | Start of an escape sequence |
| `1F` | US | Unit separator; starts cursor addressing and all "units" |

All other C0 codes either do nothing on the screen or are protocol codes of the Btx network
(for example `13` is the `*` key and `1C` the `#` key, `1A` ends a page).

## C1 controls and the 7-bit forms

The C1 area `80`-`9F` holds the attribute controls: `81` means "red" in one mode and
"red foreground" in the other (chapter 5), `8D` is "double height", `9B` is `CSI`, the start of
a longer control sequence.

Phone lines and some terminals could not carry the 8th bit, so every C1 control can also be
written in 7 bits: **`ESC` followed by a byte in `40`-`5F`**. The rule is simple: add `40`
to the second byte, to get the 8-bit code.

| 8-bit | 7-bit | Meaning |
|---|---|---|
| `81` | `1B 41` | Red |
| `8D` | `1B 4D` | Double height |
| `9B` | `1B 5B` | CSI |

Both forms mean exactly the same. Our tokenizer converts the 7-bit forms to the 8-bit tokens and
remembers which form it saw, so an editor can write the stream back unchanged.

```
$ node tools/ceptdump.mjs sevenbit.cept        # bytes: 1f 41 41 1b 41 "Hi"
    0  1f 41 41    APA    US row col sets the cursor, both 1-based.
    3  1b 41        ANR    Text foreground red.
    5  text "Hi"
```

(`ceptdump` prints one line per instruction: offset, bytes, mnemonic, explanation. The listings in
this chapter have their columns shortened.)

## Escape sequences

A sequence that starts with `ESC` has this shape: `ESC`, then any number of "intermediate" bytes
in `20`-`2F`, then one "final" byte in `30`-`7E`. The ones you meet in Btx pages:

| Bytes | Mnemonic | Meaning |
|---|---|---|
| `1B 22 40` | | Following C1 controls are **serial** attributes |
| `1B 22 41` | | Following C1 controls are **parallel** attributes |
| `1B 28 40` | | Designate the primary set as G0 (`28` = G0, `29` = G1, `2A` = G2, `2B` = G3) |
| `1B 29 63` | | Designate mosaic set 2 as G1 |
| `1B 28 20 40` | | Designate custom characters (DRCS) as G0 |
| `1B 6E` / `1B 6F` | LS2 / LS3 | Lock G2 / G3 into the left table |
| `1B 7E` `1B 7D` `1B 7C` | LS1R LS2R LS3R | Lock G1, G2, G3 into the right table |
| `1B 23 21` + attribute | | Apply an attribute to the **whole row** |
| `1B 23 20` + attribute | | Apply an attribute to the **whole screen** |

`1B 22 41 ...` is not an `ESC Fe` C1 code even though it looks like one: the intermediate byte
`22` changes its meaning. The tokenizer checks for intermediates first.

Verified with the decoder:

```
 1b 22 41        PARALLEL ESC 22 41: attributes become parallel.
 1b 28 40        DESIG  Loads a G register with Primary set (G0).
 1b 29 63        DESIG  Loads a G register with Mosaic set 2 (G1).
 1b 6e           LS2    Invokes G2 into GL (ESC 6E).
 1b 7e           LS1R   Invokes G1 into GR (ESC 7E).
 1b 23 21 54     FULLROW ESC 23 21 Fe applies an attribute to the whole current row.
```

An `ESC` followed by a byte that cannot end a sequence is dropped and the offending byte is read
normally; real decoders do the same.

## Control sequences (CSI)

`CSI` (`9B`, or `1B 5B` in 7 bits) introduces a longer control. Its shape: digits and `;` as
parameters (`30`-`3F`), optional intermediates, one final byte in `40`-`7E`.

| Bytes | Meaning |
|---|---|
| `9B 30 40` ... `9B 33 40` | Select color table 1 to 4 (CT1-CT4) |
| `9B 32 41` | Fast flash, phase 1 |
| `9B 31 50` | Protect this row |
| `9B 32 3B 32 30 55` | Create a scrolling area from row 2 to row 20 (parameters are decimal digits separated by `;`) |

The parameter `1` is the byte `31` (the ASCII digit), not the byte `01`.

```
 9b 31 40      CT2    Selects color table 2 (CSI 1 40).
 1b 5b 32 41   FF1    CSI 2 41: fast flash, phase 1.
 9b 32 41      FF1    CSI 2 41: fast flash, phase 1.
```

The 7-bit and 8-bit forms are equal again (second and third line).

## US: units

`US` (`1F`) is the unit separator. In ASCII it separates fields in data; here it starts every
"unit", the larger blocks of data of the format. The byte after `US` decides which unit follows:

| Bytes | Unit |
|---|---|
| `1F 40-7F` | **APA**: position the cursor (row, column). Text continues |
| `1F 23` | Define custom characters (DRCS), chapter 7 |
| `1F 26` | Define colors, chapter 6 |
| `1F 2D` | Define format (screen size, wraparound) |
| `1F 2E` | Timing control |
| `1F 2F` | Reset or service break |
| `1F 3F` | Transparent data |

A unit ends at the next `US`. That sentence is the whole framing rule of the format, and it has
a consequence that surprises people.

### The "ignored until the next US" rule

After a unit that is not text (DRCS, colors, format, reset ...) the decoder is no longer in the
text state. Whatever bytes come next, until the next `US`, are not text. A decoder that sees stray
bytes ignores them; it does not print them. Text resumes only with `US row col` (APA) or after
the reset unit `US 2F ...`.

```
1f 41 41 "A"  1f 2d 41 "ABC"  1f 41 42 "B"
```

The format unit `1F 2D 41` is followed by `ABC`, which is skipped, and then `1F 41 42` puts the
cursor in row 1, column 2 and `B` is printed. The tokenizer reports it like this:

```
    0  1f 41 41     APA    US row col sets the cursor, both 1-based.
    3  text "A"
    4  1f 2d 41     FORMAT US 2D sets the screen format and wraparound.
    7  41 42 43            A stray byte directly after a unit header, skipped.
   10  1f 41 42     APA    US row col sets the cursor, both 1-based.
   13  text "B"
```

The screen then shows `AB`. This also means that an editor must put an APA after every
non-text unit, or whatever follows would silently disappear. A real server does exactly that:
a page's `.inc` file ends with a DRCS unit, and the page body begins with `1F 41 41`
(chapter 8).

## How the tokenizer splits a stream

Our tokenizer ([core/tokenizer.js](../../../core/tokenizer.js)) reads the bytes from left to right and
produces tokens. Every byte belongs to exactly one token, so the token list always adds up to
the input. That is what lets the editor link bytes and cells.

| Token | Made from |
|---|---|
| `char` | One graphic byte (GL or GR) |
| `c0` | One C0 byte |
| `c1` | One C1 byte, or `ESC` + `40`-`5F` |
| `csi` | `CSI` parameters intermediates final |
| `designate` | `ESC 28`-`2B` ... final |
| `shift` | `ESC 6E 6F 7C 7D 7E` |
| `c1select` | `ESC 22 40` or `ESC 22 41` |
| `fullattr` | `ESC 23 20` or `ESC 23 21` plus an attribute byte |
| `repeat` | `RPT` and its parameter byte |
| `apa` | `US` row column |
| `reset`, `format`, `unit` | `US 2F`, `US 2D`, `US 23`, `US 26` ... |
| `ignored` | Bytes the decoder drops: truncated or malformed sequences, and stray bytes after a unit |

Walk through this example, which uses most of the kinds (`Gr` + u-umlaut + sharp s + `e`, then
a repeated dash):

```
1f 41 41  83 "Gr" c8 75 fb 65  0d 0a  87 12 45 "-"
```

```
    0  1f 41 41     APA    US row col sets the cursor, both 1-based.
    3  83           ANY    Text foreground yellow.
    4  text "Gr"
    6  c8                  A printable character from the invoked character set.
    7  text "u"
    8  fb                  A printable character from the invoked character set.
    9  text "e"
   10  0d           APR    Moves the cursor to column 1 of the same row.
   11  0a           APD    Moves the cursor one row down, same column.
   12  87           ANW    Text foreground white.
   13  12 45        RPT    Repeats the previous character 0-63 times.
   15  text "-"
```

Two details:

- `C8` is a graphic byte in GR: the G2 diaeresis. It does not take a cell by itself. It combines with the
  `75` (`u`) that follows into one cell, a u-umlaut (chapter 4). `FB` is the G2 sharp s. `ceptdump`
  shows bytes of the right half as "a printable character from the invoked set" and
  prints the following letter as a separate text run, but they are one character.
- `RPT` has one parameter byte from `40`-`7F`; its low six bits are the number of extra copies,
  so `12 45` means five more. It repeats the last character that was drawn, here the `e` of
  `Gre`, not the `-` that follows. The color control `87` took a cell but is not a character,
  so it does not count. The decoder draws `Gru#e` (the `#` stands for the sharp s) in row 1 and
  `eeeee-` in row 2, starting after the cell of the color control:

```
 Gru#e
 eeeee-
```

The last two rows are the output of `node tools/ceptdump.mjs --text` for this stream (it prints
characters outside ASCII as `#`).

## What comes next

The tokenizer knows nothing about meaning. The terminal, which the next chapters describe, takes
one token at a time and changes the screen.
