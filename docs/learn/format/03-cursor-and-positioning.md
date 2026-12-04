# 3. Cursor and positioning

[Previous: the byte stream](02-the-byte-stream.md) | [Next: character sets](04-character-sets.md)

The terminal has one cursor, called the **active position**. Every character is drawn at the
cursor, and then the cursor moves. Everything on this page is about where the cursor is and how
it moves.

## Absolute positioning: APA

`US row column` ("Active Position Addressing", APA) puts the cursor anywhere. Both numbers are
sent as `40` + number, so they are printable characters and count from 1:

| Bytes | Position |
|---|---|
| `1F 41 41` | Row 1, column 1 (top left) |
| `1F 58 41` | Row 24, column 1 (`58` = `40` + 24) |
| `1F 41 68` | Row 1, column 40 (`68` = `40` + 40) |
| `1F 4A 45` | Row 10, column 5 |

Values past the screen are clamped to the last row or column. Every page starts with an APA, and
well-behaved pages use one at the start of every group of text.

An APA also resets the parallel attributes (chapter 5) and ends serial mosaic mode (chapter 4).

## Relative movement

| Hex | Name | Moves the cursor |
|---|---|---|
| `08` | APB | one column left |
| `09` | APF | one column right |
| `0A` | APD | one row down |
| `0B` | APU | one row up |
| `0D` | APR | to column 1 of the same row |
| `1E` | APH | to row 1, column 1 ("home") |

A letter written by hand moves the cursor like APF, a space too. Every serial attribute control
also occupies one cell and moves the cursor (chapter 5).

![A, B and C written with line feeds, then the cursor moves back and writes x](../../images/format/cursor-moves.png)

The picture comes from `1F 41 41 "A" 0A "B" 0A "C" 0A 0A "E" 0B 0B 08 08 "x"`:

| Bytes | Cursor afterwards (row, column) |
|---|---|
| `1F 41 41` | 1, 1 |
| `"A"` | draws at 1, 1; cursor 1, 2 |
| `0A` `"B"` | cursor 2, 2; draws B at 2, 2; cursor 2, 3 |
| `0A` `"C"` | cursor 3, 3; draws C; cursor 3, 4 |
| `0A 0A` `"E"` | cursor 5, 4; draws E; cursor 5, 5 |
| `0B 0B` | 3, 5 |
| `08 08` | 3, 3 |
| `"x"` | draws x at 3, 3 and replaces the C |

Note that there is no "line feed moves to column 1". APD only changes the row. A typical way to
start the next line is `0D 0A` (APR then APD), the same two bytes as a text file on a PC.

## Wraparound

The screen has no edge in the cursor's mind. The cursor wraps around:

| Movement | What happens at the edge |
|---|---|
| APF, or a character, at column 40 | Column 1 of the next row |
| APF, or a character, at row 24, column 40 | Row 1, column 1 |
| APB at column 1 | Column 40 of the previous row |
| APB at row 1, column 1 | Row 24, column 40 |
| APD on row 24 | Row 1, same column |
| APU on row 1 | Row 24, same column |

Try it. 40 characters fill row 1; the 41st lands on row 2, column 1:

```
1f 41 41 "0123456789012345678901234567890123456789" "next"
```

Row 24 followed by APD wraps to the top:

```
1f 58 41 "bottom" 0a "x"
```

puts `bottom` on row 24 and `x` on row 1, column 7. This is a classic source of surprises: text
that runs off the bottom of the screen draws over the header.

A page can also define a **scrolling area** (`CSI top ; bottom U`). Inside it, the cursor leaving
the last row scrolls the area instead of wrapping. We skip that here; see section 3.7 of the
[CEPT reference](../../cept-reference.md).

The **format** unit can switch wraparound off (`US 2D ... 71`), but the standard does not say
what should happen at the edge then; this decoder keeps wrapping.

Big characters count double: a double-width character moves the cursor two columns
(chapter 5).

## Clearing

**CS** (`0C`, "Clear Screen") fills the whole screen with spaces, puts the cursor at row 1, column 1 and resets the parallel
attributes, color table 1 and any scrolling area. It does not touch the full-screen background, the downloaded characters
or the colors you redefined.

**CAN** (`18`, "Cancel") blanks the screen from the cursor to the end of the row. The cursor does not move. CAN also removes serial
attribute markers to the right of the cursor, so the attribute that holds at the cursor now holds
up to the end of the row. Pages use CAN to clean up a row they are about to overwrite:

```
1f 41 41 "ABCDEFGH"  1f 41 43 81  1f 41 46 82  1f 41 44 18
```

writes `ABCDEFGH`, then a red control at column 3 and a green control at column 6, then positions
at column 4 and cancels. Afterwards cells 4 to 8 are spaces and the whole rest of the row is red;
the green control is gone.

## Repeating: RPT

`RPT` (`12`) followed by a count byte repeats the previous character. The count is the low six
bits of a byte in `40`-`7F`, so `41` means one extra copy and `7F` means 63 copies:

| Bytes | Result |
|---|---|
| `"-" 12 41` | `--` (the dash and one more) |
| `"-" 12 4F` | 16 dashes (`4F` = 15 extra copies) |
| `"-" 12 40` | zero extra copies, just the one dash |

It repeats the whole last character, including a space or a mosaic; a letter with an accent mark
(chapter 4) is repeated as the combined character. Control codes
other than characters are not counted: a serial color control between the character and the RPT
does not change what is repeated.

RPT made pages short. Fifteen spaces cost three bytes (`20 12 4E`) instead of fifteen.

(Chapter 9 has a case where a real decoder repeats the wrong thing.)

## Try it

```
node tools/render-example.mjs --out /tmp/cursor.png --rows 1-5 --cols 1-12 --grid --scale 4 \
  --hex '1f 41 41 "A" 0a "B" 0a "C" 0a 0a "E" 0b 0b 08 08 "x"'
```

Use `--grid` to see the cells. The byte view of the editor shows the cursor after every token.
