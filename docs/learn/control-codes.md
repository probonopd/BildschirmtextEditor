# Control codes

Overview of every control function the editor knows, grouped by category. The texts come from `data/codes.json`; the byte-level details are in [cept-reference.md](../cept-reference.md).

## 7-bit and 8-bit forms

CEPT streams come in two flavors. In the 8-bit form the C1 controls are single bytes 0x80-0x9F (for example 0x9B is CSI). In the 7-bit form the same function is sent as ESC plus a byte 0x40-0x5F (0x9B becomes ESC 5B). Both mean exactly the same; the editor normalizes them and remembers which form was used (see [section 2.3](../cept-reference.md#23-c1-supplementary-control-sets-ac-p1-33-tables-6-and-7-pdf-pp-87-88-verified-on-image-ets-p1-33-331-332-pp77-79-identical-7-bit--esc-fe-fe-4015-8-bit-8015)).

## Serial and parallel C1 sets

Two C1 sets exist and exactly one is invoked at a time (ESC 22 40 serial, ESC 22 41 parallel). The same byte therefore has two meanings: 0x81 is "alpha red" in serial mode and "red foreground" in parallel mode. Serial attributes occupy a cell and act from there to the end of the row. Parallel attributes take no cell and apply to the characters written next. Btx pages mostly use serial mode. The catalog keeps one entry per mode (`c1:serial:XX`, `c1:parallel:XX`).

## Cursor

See [reference section 3.1](../cept-reference.md).

| Key | Mnemonic | Name | Summary |
|---|---|---|---|
| `c0:08` | APB | Active position back | Moves the cursor one column to the left. |
| `c0:09` | APF | Active position forward | Moves the cursor one column to the right. |
| `c0:0A` | APD | Active position down | Moves the cursor one row down, same column. |
| `c0:0B` | APU | Active position up | Moves the cursor one row up, same column. |
| `c0:0D` | APR | Active position return | Moves the cursor to column 1 of the same row. |
| `c0:1E` | APH | Active position home | Moves the cursor to row 1, column 1. |
| `apa` | APA | Active position addressing | US row col sets the cursor, both 1-based. |

## Charset

See [reference section 2.4](../cept-reference.md).

| Key | Mnemonic | Name | Summary |
|---|---|---|---|
| `c0:0E` | SO | Shift out (LS1) | Invokes the G1 set into the left area (GL). |
| `c0:0F` | SI | Shift in (LS0) | Invokes the G0 set into the left area (GL). |
| `c0:19` | SS2 | Single shift 2 | Takes the next character from the G2 set. |
| `c0:1D` | SS3 | Single shift 3 | Takes the next character from the G3 set. |
| `designate:primary` | DESIG | Designate Primary set (G0) | Loads a G register with Primary set (G0). |
| `designate:mosaic2` | DESIG | Designate Mosaic set 2 (G1) | Loads a G register with Mosaic set 2 (G1). |
| `designate:supplementary` | DESIG | Designate Supplementary set (G2) | Loads a G register with Supplementary set (G2). |
| `designate:mosaic3` | DESIG | Designate Mosaic set 3 (G3) | Loads a G register with Mosaic set 3 (G3). |
| `designate:drcs` | DESIG | Designate Custom characters (DRCS) | Loads a G register with Custom characters (DRCS). |
| `designate:greek` | DESIG | Designate Greek set | Loads a G register with Greek set. |
| `designate:unknown` | DESIG | Designate Unknown set | Loads a G register with Unknown set. |
| `shift:2:GL` | LS2 | Locking shift LS2 | Invokes G2 into GL (ESC 6E). |
| `shift:3:GL` | LS3 | Locking shift LS3 | Invokes G3 into GL (ESC 6F). |
| `shift:1:GR` | LS1R | Locking shift LS1R | Invokes G1 into GR (ESC 7E). |
| `shift:2:GR` | LS2R | Locking shift LS2R | Invokes G2 into GR (ESC 7D). |
| `shift:3:GR` | LS3R | Locking shift LS3R | Invokes G3 into GR (ESC 7C). |

## Attribute

See [reference section 3.2](../cept-reference.md).

| Key | Mnemonic | Name | Summary |
|---|---|---|---|
| `c1:serial:88` | FSH | Flash | Starts normal flashing. |
| `c1:serial:89` | STD | Steady | Stops any flashing. |
| `c1:serial:8A` | EBX | End box | Ends a boxed (windowed) area. |
| `c1:serial:8B` | SBX | Start box | Starts a boxed (windowed) area. |
| `c1:serial:8C` | NSZ | Normal size | Returns to normal character size. |
| `c1:serial:8D` | DBH | Double height | Characters twice as tall. |
| `c1:serial:8E` | DBW | Double width | Characters twice as wide. |
| `c1:serial:8F` | DBS | Double size | Characters twice as wide and tall. |
| `c1:serial:98` | CDY | Conceal display | Hides characters until the user reveals them. |
| `c1:serial:99` | SPL | Stop lining | Ends underlining. |
| `c1:serial:9A` | STL | Start lining | Starts underlining. |
| `c1:serial:9E` | HMS | Hold mosaic | Control cells show the last mosaic character. |
| `c1:serial:9F` | RMS | Release mosaic | Ends hold mosaic. |
| `csi:41` | FLASH | Flash mode | CSI n 41 selects an extended flash mode. |
| `csi:0:41` | IVF | Inverted flash | CSI 0 41: inverted flash. |
| `csi:1:41` | RIF | Reduced intensity flash | CSI 1 41: reduced intensity flash. |
| `csi:2:41` | FF1 | Fast flash, phase 1 | CSI 2 41: fast flash, phase 1. |
| `csi:3:41` | FF2 | Fast flash, phase 2 | CSI 3 41: fast flash, phase 2. |
| `csi:4:41` | FF3 | Fast flash, phase 3 | CSI 4 41: fast flash, phase 3. |
| `csi:5:41` | ICF | Increment flash | CSI 5 41: increment flash. |
| `csi:6:41` | DCF | Decrement flash | CSI 6 41: decrement flash. |
| `csi:42` | STC | Stop conceal (serial) | Serial stop conceal, no parameter. |
| `csi:50` | PMS | Protect start | Protect start for screen, row or position. |
| `csi:0:50` | PMS | Protect start, screen | Protect start for whole screen. |
| `csi:1:50` | PMS | Protect start, row | Protect start for one row (the current row). |
| `csi:2:50` | PMS | Protect start, position | Protect start for the position (serial or parallel, depending on the invoked C1 set). |
| `csi:51` | PMC | Protect cancel | Protect cancel for screen, row or position. |
| `csi:0:51` | PMC | Protect cancel, screen | Protect cancel for whole screen. |
| `csi:1:51` | PMC | Protect cancel, row | Protect cancel for one row (the current row). |
| `csi:2:51` | PMC | Protect cancel, position | Protect cancel for the position (serial or parallel, depending on the invoked C1 set). |
| `csi:53` | MMS | Marked start | Marked start for screen, row or position. |
| `csi:0:53` | MMS | Marked start, screen | Marked start for whole screen. |
| `csi:1:53` | MMS | Marked start, row | Marked start for one row (the current row). |
| `csi:2:53` | MMS | Marked start, position | Marked start for the position (serial or parallel, depending on the invoked C1 set). |
| `csi:54` | MMT | Marked stop | Marked stop for screen, row or position. |
| `csi:0:54` | MMT | Marked stop, screen | Marked stop for whole screen. |
| `csi:1:54` | MMT | Marked stop, row | Marked stop for one row (the current row). |
| `csi:2:54` | MMT | Marked stop, position | Marked stop for the position (serial or parallel, depending on the invoked C1 set). |
| `csi:52` | PMI | Protected idle | Stops the application of protection (parameter 2 only). |
| `csi:2:52` | PMI | Protected idle | CSI 2 52. |
| `c1select:serial` | SERIAL | Invoke serial C1 set | ESC 22 40: attributes become serial. |
| `c1select:parallel` | PARALLEL | Invoke parallel C1 set | ESC 22 41: attributes become parallel. |
| `fullattr:screen` | FULLSCR | Full-screen attribute | ESC 23 20 Fe applies an attribute to the whole screen. |
| `fullattr:row` | FULLROW | Full-row attribute | ESC 23 21 Fe applies an attribute to the whole current row. |

## Color

See [reference section 3.4](../cept-reference.md).

| Key | Mnemonic | Name | Summary |
|---|---|---|---|
| `c1:serial:80` | ABK | Alpha black | Text foreground black. |
| `c1:serial:90` | MBK | Mosaic black | Mosaic foreground black. |
| `c1:serial:81` | ANR | Alpha red | Text foreground red. |
| `c1:serial:91` | MSR | Mosaic red | Mosaic foreground red. |
| `c1:serial:82` | ANG | Alpha green | Text foreground green. |
| `c1:serial:92` | MSG | Mosaic green | Mosaic foreground green. |
| `c1:serial:83` | ANY | Alpha yellow | Text foreground yellow. |
| `c1:serial:93` | MSY | Mosaic yellow | Mosaic foreground yellow. |
| `c1:serial:84` | ANB | Alpha blue | Text foreground blue. |
| `c1:serial:94` | MSB | Mosaic blue | Mosaic foreground blue. |
| `c1:serial:85` | ANM | Alpha magenta | Text foreground magenta. |
| `c1:serial:95` | MSM | Mosaic magenta | Mosaic foreground magenta. |
| `c1:serial:86` | ANC | Alpha cyan | Text foreground cyan. |
| `c1:serial:96` | MSC | Mosaic cyan | Mosaic foreground cyan. |
| `c1:serial:87` | ANW | Alpha white | Text foreground white. |
| `c1:serial:97` | MSW | Mosaic white | Mosaic foreground white. |
| `c1:serial:9C` | BBD | Black background | Background becomes black. |
| `c1:serial:9D` | NBD | New background | Background takes the current foreground color. |
| `csi:40` | CT | Select color table | CSI n 40 selects color table n. |
| `csi:0:40` | CT1 | Color table 1 | Selects color table 1 (CSI 0 40). |
| `csi:1:40` | CT2 | Color table 2 | Selects color table 2 (CSI 1 40). |
| `csi:2:40` | CT3 | Color table 3 | Selects color table 3 (CSI 2 40). |
| `csi:3:40` | CT4 | Color table 4 | Selects color table 4 (CSI 3 40). |
| `unit:26` | COLOR | Define colors | US 26 loads the color map or color tables. |

## Format

See [reference section 3.1](../cept-reference.md).

| Key | Mnemonic | Name | Summary |
|---|---|---|---|
| `c0:18` | CAN | Cancel | Blanks the row from the cursor to its end. |
| `repeat` | RPT | Repeat | Repeats the previous character 0-63 times. |
| `csi:55` | CSA | Create scroll area | Defines a scroll area between two rows. |
| `csi:56` | DSA | Delete scroll area | Removes all or part of a scroll area. |
| `csi:60` | SCROLL | Scroll control | CSI n 60 scrolls or switches implicit scrolling. |
| `csi:0:60` | SCU | Scroll up | CSI 0 60: scroll up. |
| `csi:1:60` | SCD | Scroll down | CSI 1 60: scroll down. |
| `csi:2:60` | AIS | Activate implicit scrolling | CSI 2 60: activate implicit scrolling. |
| `csi:3:60` | DIS | Deactivate implicit scrolling | CSI 3 60: deactivate implicit scrolling. |
| `format` | FORMAT | Define format | US 2D sets the screen format and wraparound. |

## Reset

See [reference section 3.9.2](../cept-reference.md).

| Key | Mnemonic | Name | Summary |
|---|---|---|---|
| `c0:0C` | CS | Clear screen | Clears the screen and homes the cursor. |
| `reset:40` | RESET 40 | Service break (serial) | Service break (serial): US 2F 40. |
| `reset:41` | RESET 41 | General display reset (serial) | General display reset (serial): US 2F 41. |
| `reset:42` | RESET 42 | General display reset (parallel) | General display reset (parallel): US 2F 42. |
| `reset:43` | RESET 43 | Reset sets (serial) | Reset sets (serial): US 2F 43. |
| `reset:44` | RESET 44 | Reset sets (parallel) | Reset sets (parallel): US 2F 44. |
| `reset:45` | RESET 45 | Service break (parallel) | Service break (parallel): US 2F 45. |
| `reset:4F` | RESET 4F | Return from service break | Return from service break: US 2F 4F. |

## Drcs

See [reference section 3.9.6](../cept-reference.md).

| Key | Mnemonic | Name | Summary |
|---|---|---|---|
| `unit:23` | DRCS | Define custom characters | US 23 loads dynamically redefinable characters. |

## Device

See [reference section 3.8](../cept-reference.md).

| Key | Mnemonic | Name | Summary |
|---|---|---|---|
| `c0:11` | CON | Cursor on | Makes the cursor visible. |
| `c0:14` | COF | Cursor off | Hides the cursor. |
| `device:35` | RDW | Recording wait | Recording wait (ESC 35). |
| `device:36` | RDS | Recording start | Recording start (ESC 36). |
| `device:37` | RDT | Recording stop | Recording stop (ESC 37). |
| `device:38` | HCW | Hard copy wait | Hard copy wait (ESC 38). |
| `device:39` | HCS | Hard copy start | Hard copy start (ESC 39). |
| `device:3A` | HCT | Hard copy stop | Hard copy stop (ESC 3A). |
| `device:3B` | EBU | Empty buffer | Empty buffer (ESC 3B). |
| `device:3C` | DDO | Display device on | Display device on (ESC 3C). |
| `device:3D` | DDF | Display device off | Display device off (ESC 3D). |
| `device:3E` | ADO | Auxiliary device on | Auxiliary device on (ESC 3E). |
| `device:3F` | ADF | Auxiliary device off | Auxiliary device off (ESC 3F). |
| `unit:20` | TFI | Terminal facility identifier | US 20 asks the terminal about its capabilities. |
| `unit:21` | TFI | Terminal facility query | US 21 ends a "can you execute this" query. |

## Protocol

See [reference section 7.1](../cept-reference.md).

| Key | Mnemonic | Name | Summary |
|---|---|---|---|
| `c0:13` | INI | Initiator (*) | Btx key "*", starts a page request. |
| `c0:1C` | TER | Terminator (#) | Btx key "#", ends a page request. |
| `c0:1A` | DCT | Protocol character 1A (DCT) | Reserved protocol position 0x1A; the name DCT is not confirmed by the reference. |
| `c0:01` | PRT | Protocol character 01 | Reserved protocol position, ignored for display. |
| `c0:02` | PRT | Protocol character 02 | Reserved protocol position, ignored for display. |
| `c0:03` | PRT | Protocol character 03 | Reserved protocol position, ignored for display. |
| `c0:04` | PRT | Protocol character 04 | Reserved protocol position, ignored for display. |
| `c0:05` | PRT | Protocol character 05 | Reserved protocol position, ignored for display. |
| `c0:06` | PRT | Protocol character 06 | Reserved protocol position, ignored for display. |
| `c0:07` | PRT | Protocol character 07 | Reserved protocol position, ignored for display. |
| `c0:10` | PRT | Protocol character 10 | Reserved protocol position, ignored for display. |
| `c0:15` | PRT | Protocol character 15 | Reserved protocol position, ignored for display. |
| `c0:16` | PRT | Protocol character 16 | Reserved protocol position, ignored for display. |
| `c0:17` | PRT | Protocol character 17 | Reserved protocol position, ignored for display. |
| `csi:72` | AUTOPAGE | Auto page request, no clear | Mupid extension: CSI 2 x 72 sends a key to the host without clearing. |
| `csi:73` | AUTOPAGE | Auto page request | Mupid extension: CSI 2 x 73 sends a key to the host. |
| `csi:74` | WAIT | Wait (Mupid) | Mupid extension: CSI t 74 waits t/10 seconds. |
| `csi:75` | WAITKEY | Wait for key (Mupid) | Mupid extension: CSI 75 pauses until a key is pressed. |
| `unit:2E` | WAIT | Timing control | US 2E 21 digits 3B waits in tenths of a second. |
| `unit:3F` | TRANS | Transparent data | US 3F carries raw data bytes. |
| `unit:3D` | KEYDEF | Unassigned / Mupid key definition | US 3D: unassigned; Mupid key definition. |

## Text

See [reference section 4.1](../cept-reference.md).

| Key | Mnemonic | Name | Summary |
|---|---|---|---|
| `char` |  | Graphic character | A printable character from the invoked character set. |
| `char:20` | SP | Space | Writes a blank cell and advances. |
| `char:7F` | DEL | Delete | Writes a solid block in mosaic mode or the delete glyph in text mode. |

## Other

See [reference section 3.7](../cept-reference.md).

| Key | Mnemonic | Name | Summary |
|---|---|---|---|
| `c0:00` | NUL | Null | No operation, ignored by the decoder. |
| `c0:1B` | ESC | Escape | Starts an escape sequence. |
| `c0:1F` | US | Unit separator / APA | Introduces cursor addressing or a unit; see APA and the unit entries. |
| `c1:serial:9B` | CSI | Control sequence introducer | Introduces a CSI sequence with parameters and a final byte. |
| `esc` | ESC | Unknown escape sequence | A complete ESC sequence the editor does not recognize. |
| `unit:30` | GEO | Reserved or geometric unit | US 30: reserved (geometric in older versions). |
| `unit:31` | GEO3D | Geometric 3D | US 31: geometric 3D unit. |
| `unit:32` | GEO2D | Geometric 2D | US 32: geometric 2D unit. |
| `unit:34` | PHOTO | Photographic pixel data | US 34: photographic pixel data. |
| `unit:35` | PHOTO | Photographic table data | US 35: photographic table data. |
| `unit:3B` | SOUND | Sound | US 3B: sound unit. |
| `unit:3C` | PRIV | Private use | US 3C: private use. |
| `unit:3E` | SOFT | Telesoftware | US 3E: telesoftware (Part 9 not specified). |
| `unit` | UNIT | Unknown unit | A US unit with an unlisted type byte. |
| `ignored:after-unit` |  | Ignored after unit | A stray byte directly after a unit header, skipped. |
| `ignored:truncated` |  | Ignored, truncated | The stream ends in the middle of a sequence. |
| `ignored:bad-parameter` |  | Ignored, bad parameter | A parameter byte is out of range, so the sequence is skipped. |

The parallel C1 entries (`c1:parallel:XX`) are not repeated above; they follow the same hex codes with the meanings from the parallel set in the reference table.
