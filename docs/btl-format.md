# BTL files: what is known

Status: 2026-12-09. This collects everything found about BTL files, the page libraries the
editor imports and exports (`core/io/btl.js`). Facts carry their source; inferences are marked
as such. No specification of the format has been found.

## Sources

| Source | What it gives |
|---|---|
| Hans Hübner, retrotex (code.netzhansa.com/hanshuebner/retrotex), `sk-layout.txt`, `sf-layout.txt`, `src/btl-page.lisp` | Field list of the 206-byte page header ("Seitenkopf", fields `SKO...`) and of input field descriptions (`SFB...`), with offsets, types and "m"/"o" marks; a reader for BTL files. Used with his permission. Where the field list came from is not stated. |
| retrotex history, `btl/ccc.btl` (commit 353cdda, 24 Nov 2024, removed two days later) | The only real BTL file known: the Chaos Computer Club's offering *655321#, file header dated 20 Feb 1987, 23:59:53. Now `samples/ccc-1987/ccc-1987.btl`. |
| "Das große Buch zu BTX" (pagetable.com/docs/btx/books/), pp. 376-377 | InfoTool screens and description (see below). |
| Datenschleuder 17-25 (ds.ccc.de) | The CCC's Btx entry *655321#, later *Chaos#; no word on how its pages were made or delivered. |
| retrotex's reader run with SBCL | Reads the 1987 file and the files our export writes. |

Searched without result (books on pagetable.com, Datenschleuder 17-25, web search in German and
English): any description of the byte format, "Seitenkopf", "InfoCept", "Handbetrieb",
"OW007", "Magnetband", "Datenträgeraustausch".

## InfoTeSys and InfoTool

The company:

- InfoTeSys Informations-Systeme GmbH, Kappeler Straße 154, Düsseldorf, with its own Btx
  offering *69769# ("Das große Buch zu BTX", address list). The book uses its closed user
  group (GBG) as the example of customer support through Btx: InfoTool users got manual
  supplements and news there after giving their subscriber number.
- February 1984: at the Online '84 fair in Berlin, Computerwoche calls InfoTeSys the most
  noticeable Btx exhibitor, with Btx processing on microcomputers and a CEPT version of InfoTool
  (https://www.computerwoche.de/a/btx-akzeptanz-abfallprodukt-des-pc-einsatzes,1172854).
- September 1985: FTZ approval numbers for Infotool 1 and 3, for 46 microcomputers and 8
  decoders; Infotool 2 not yet approved; Infotool 3 approved with Blaupunkt and RAFI
  decoders, not with Loewe
  (https://computerwoche.de/a/ftz-nummern-fuer-btx-infotool-1-und-3,1170884).
- January 1987: G&K Bildschirmtext GmbH (Immenstaad) sells "Resytool", a Btx reservation
  system built on Infotool, for 3,800 DM plus VAT
  (https://www.computerwoche.de/article/2798700/btx-reservierungssystem-auf-infotool-grundlage.html).
- November 1987: the Norwegian Btx and Videotex consultancy Return AS takes 25% of InfoTeSys;
  it had sold the German software in Scandinavia for two years
  (https://www.computerwoche.de/a/an-dem-duesseldorfer-softwarehaus-infotesys-gmbh-hat-sich-die-norwegische-btx-und-videotex-consulting-firma-return-as-mit-25-prozent-beteiligt-das-skandinavische-unternehmen-vertreibt-bereits-seit-zwei-jahren-die-deutschen-softwareprodukte,1162320).
- Earlier address: Glashüttenstraße 57, Düsseldorf 12 (Computerwoche, 27 Sep 1985,
  https://www.computerwoche.de/article/2846926/ftz-nummern-fuer-btx-infotool-1-und-3.html);
  the book's Kappeler Straße 154 is later.
- Commercial register (northdata.de, compiled automatically from public notices):
  - InfoTeSys Informations-Systeme GmbH, Amtsgericht Düsseldorf HRB 17652, capital 400,000 DM,
    object: development, manufacture and sale of hardware and software for data processing,
    consulting, maintenance. Notices from 2003 to 2012 (annual accounts 2006-2011, address
    changes), liquidation 24 Nov 2014, deleted 13 Jan 2015. A word/figurative trademark
    "Info Tool" is listed under its name.
    (https://www.northdata.de/InfoTeSys%20Informations-Systeme%20GmbH,%20D%C3%BCsseldorf/HRB%2017652)
  - Related: InfoTeSys Computer Consulting GmbH, Düsseldorf, HRB 19296, registered in the
    1980s and deleted around 1991, later also listed as U.N.P. Software GmbH (HRB 55694); and
    Infotesys Computer Consulting Luxembourg Sàrl (RCS B40697), deleted. How they relate to
    InfoTeSys Informations-Systeme is not stated.
- 2000-2007: a former employee's web page (Wayback copy,
  http://web.archive.org/web/20260216200638/https://www.symmank.de/ueber_mich.htm) says that
  InfoTeSys GmbH, Düsseldorf took over a project of Telesoft GmbH (Starnberg) in 2000: the Btx
  decoders VipZka and WinTool for the banking software SFIRM and for DATEV, with their support,
  and that he supported them there until at least 2007. So InfoTeSys stayed in the Btx/T-Online
  decoder business into the 2000s, then wound down (liquidation 2014).

The software ("Das große Buch zu BTX", pp. 376-377 and the FTZ approval list):

- InfoTool/Btx-1 for subscribers, version 1.1 in the book, FTZ number 07146D. Four parts:
  online dialog (function keys as on a Btx keyboard; F4 searches a built-in keyword index and
  calls the page), message service (timed dialing, circular letters), administration, and
  offline functions (a one-user in-house simulation of Btx pages from a library). Pages can be
  copied out of the system singly, by entered number, as an ascending a-page sequence or as a
  `#` sequence, into a "Bibliothek", in Btx format (with DRCS, optionally compressed) or PC
  format; telesoftware made with the provider version can be loaded; a CEPT color printer can
  be driven through the decoder. It runs on almost any PC, with an external decoder over a
  serial port or with a decoder card.
- InfoTool/Btx-3, the provider version, described as widespread. Another provider's page in
  the book says its programs were uploaded "mit Infotool-BTX3".
- The FTZ list in the book has 15 approvals for INFOTOOL in three variants marked (K), (F) and
  (E): 07145D-07153D, A505089U-A505096U and A505112U. What the letters mean is not explained.
- Files on its screens: `C:\INFOTOOL\BTL\BAUMS.BTL` (library), `INFOTOOL.BTM` (in-house
  mailbox), `A:\INFOTOOL.KAT` (keyword index), `INFOTOOL.TLN` (subscriber list); licence
  numbers of the form `ITS10377 - 861201` (`ITS`, a number, apparently a date 1 Dec 1986).
- The book compares Blaupunkt's "Profi-Btx-Tool" to InfoTool.

So BTL is InfoTool's library file. The 1987 file starts with `ITS30674`, an InfoTool licence
number of the same form, and holds the string `InfoCept03`; "InfoCept" is not documented
anywhere searched (the CEPT version of InfoTool shown in 1984 is a possible match, unconfirmed).

Not found: founders and managing directors, the exact founding year (before February 1984),
InfoTool's own prices, reviews in c't, CHIP, PC Magazin, Funkschau, mc, 64'er or the Datenschleuder, any
description of the BTL, BTM, KAT or TLN formats, and any surviving copy of the software
(discmaster.textfiles.com by file name and content, archive.org, Google Books searched).

## Was BTL an official format of the Bundespost?

Not shown either way. What the evidence says:

- The file as a whole (16 KB header with licence number, page index, 2 KB slots) is InfoTool's
  container. Nothing found says the Bundespost defined or accepted it.
- The records inside look like the center's own page records: the field names (`SKOSNRBP`,
  `SKOAMPTR`, ...), "interne Verwendung" and "spätere Realisierung" for unused fields, and the
  "m"/"o" (mandatory/optional) marks read like an interface specification of the Bundespost for
  page data. Inference, not documented.
- The Bundespost did publish such specifications: "Bildschirmtext Bulk-Updating" (FTZ
  Darmstadt, 1989, 113 pp.) and the "Bildschirmtext-Rechnerverbund Protokoll-Handbuch" (FTZ,
  1989), both only in libraries ([wanted documents](wanted-documents.md), items 6 and 7).
  Bulk-Updating is the most likely official description of these records; whether InfoTool
  wrote them as the center expected them is unknown until it is read.

## File structure (from the 1987 file)

- Length: 16 KB header plus one 2 KB slot per record (255 records, 538,624 bytes).
- Header:
  - `0x00` "ITS30674" (licence number), `0x0e` bytes `ff 01`.
  - `0x10` "InfoCept03", `0x1e` bytes `ff 01 47 00`.
  - `0x2c` two words, 203 and 9 (meaning unknown).
  - `0x30` date and time, BCD: `87 02 20 23 59 53`.
  - `0x80` a directory, one 16-byte entry per record in record order: bytes 0-9 as in the page
    header (area code, page number, sheet), a length-like byte at 11 (4 for 655321..., 2 for
    0a), and two words at 12 and 14 that look like links between entries (an index tree or
    list; not decoded).
  - After the directory (from `0x107c`): leftovers of earlier memory contents, repeated four
    times: the provider name, a Btx subscriber number with the word "Testkennung", and the
    prompts of a message page ("Teilnehmernummer", "Mitbenutzersuffix", "Betreff,Anrede",
    "Absender,Leitstelle", "Beenden # oder DCT"). Probably uninitialized buffers written to
    disk; not used by readers.
- Records: the 206-byte page header, then the variable areas, each found through an
  offset/length pair counted from the start of the record.

## Page header fields used

Offsets from `sk-layout.txt`; "1987" is what the real file holds.

| Offset | Field | Meaning | 1987 file |
|---|---|---|---|
| 0 | SKOBERKZ | area code (BCD) | always 0 |
| 1-9 | SKOSNRBP | page number, BCD+ (digit + 1 per nibble, 0 ends), byte 9 sheet letter (a = 1) | |
| 16 | SKOLANGE | length of the record's content | end of the last area, rounded up to even |
| 18 | SKOANZBZ | screen rows | 24 |
| 26-31 | SKOSTATI | flags, bit 0 = most significant | see below |
| 34 | SKOTYPSB | page type: information 0x80, dialog 0x40, message 0x20 | 239 / 13 / 3 of 255 records |
| 68 | SKOEBETR | price in Pfennig | 0, except 999 on 655321000a |
| 80 | SKOSZEST | digits of the start page number | always 0 |
| 83 | SKOSNRMT | mother page of "combined" pages | always empty |
| 95, 105, 115 | SKOSDRQ1-3 | page numbers whose decoder definitions are sent first | |
| 126/128 | SKOAMPTR/LEN | choices | |
| 135 | SKOFAZE1 | row 1 colors, foreground/background nibbles | always 0x78 |
| 136/138, 142/144 | SKOHQPT1/LE1, SKOHQPT4/LE4 | rows 1 and 24 | 34 bytes each: provider name padded with spaces; spaces |
| 146/148 | SKODRPTR/LEN | decoder definitions (colors, DRCS, any CEPT) | |
| 154/156 | SKOACPTR/LEN | build code (the page's CEPT) | |
| 182/184 | SKOBVPTR/LEN | keyword entries | 13 bytes on some pages |

Flags seen in the 1987 file:

- 27 bit 3 (SKOCSEIT, "Kz für Combinedseite"): set on every sheet after a.
- 27 bit 7 (SKODRCSV): set on pages that have their own decoder definitions area.
- 28 bit 0 (SKOACODV, build code present) and bit 3 (SKOAWMDA, choices present): set on most
  pages, but missing on some later sheets that do have build code and choices. Readers must go
  by the areas, not by these flags.
- 28 bits 6, 7 (keyword area present, include keywords): on pages with keyword entries.
- 30 bit 1: not named in the field list; set on every page.
- 30 bit 3 (SKOFSBGH, "Hintergrund halten"): set on sheet a pages, not on later sheets.
  retrotex treats it as "reset and clear the screen first". The later sheets of the 1987 file
  redraw the whole screen, so they show the same with or without it.
- Not used: SKOVBLAT/SKOLBLAT (chained sheet follows / last sheet), SKOQSAM2 (choices with
  sheet letter), SKOWM2ST (two-digit choices).

## Choices

An area of: number of keys (11 for `#`, `0`, `1`-`9`), number of slots, one index byte per
key (slot number, 0 = none), then the slots. In the 1987 file a slot is 8 bytes of target
digits (BCD+); the target is sheet a. The field list also allows 10-byte slots (region and
full page number with sheet, SKOQSAM2) and two-digit choices `10`-`99` (SKOWM2ST); the 1987
file uses neither. Sheets without a `#` choice go on to the next sheet, as the center did.

## Decoder definitions

Every page of the 1987 file names 655321000a in SKOSDRQ1, many sub-pages also 655321a. These
are ordinary pages whose decoder definitions area holds CEPT that sets colors, custom
characters and attributes, and also writes row 24: on 655321000a the cursor goes to row 24,
then "ULMER LEITZENTRALE HANDBETRIEB" is written, then, concealed, "OW007". 201 of 239 pages
show this line; others overwrite row 24 with their own text ("SPENDEN MIT 99", "VOLKSZÄHLUNG
'87", "WAHL 99 VERBOTEN !"). Whether the line imitates a real system message of the center at
Ulm is not known; the string appears nowhere else that was searched.

Some named pages are not in the file (655321901a, for example): it held an update, not the
whole offering, and the center already had the rest.

## Contents of the 1987 file

255 records: 239 pages of provider 655321, and 0a, 1a, 3a, 4a, 5a, 99a, 65532a, 655322a,
655329a and two pages 008870... The short numbers look like pages relative to the provider
(0a is titled "Nullseite"), but nothing confirms it. Some choices lead to pages the file does
not contain.

The reference corpus (Neu-Ulm server data) has CCC pages under 655321 too, from another
source: no decoder definitions (so no row 24 line and no redefined colors), 71 of the pages
in the file missing, a different version of 655321000a, and identical text on 81 of the 168
pages both have.

## How the editor uses it

- Import (`importBtl`): the provider number is the longest digit prefix that 80% of the pages
  share; pages of other numbers are left out with a warning. Each page is decoded from its
  named decoder definitions (missing ones are reported), its own decoder definitions and its
  build code. Dialog and message pages come in as pictures. Titles are the page numbers.
- Export (`exportBtl`): writes records the way the 1987 file has them (areas in its order,
  rows 1 and 24, 8-byte slots, flags as listed above, date and time in the header). It leaves
  the header's licence number, software name and directory out; retrotex's reader does not need
  them. Colors and custom characters go into decoder definition records of their own
  (`<base>99<n>a`). Export refuses a page whose record would exceed 2 KB, more than three
  decoder definition records, or a mix of one- and two-digit choices.
- Tests (`tests/unit/btl.test.js`): field offsets against `sk-layout.txt`, the 1987 file, and
  the round trip of the 1987 file through export with identical pictures and choices.

## Open questions

- Is the record layout the Bundespost's (Bulk-Updating, 1989)? Reading that document would
  settle it, and the meaning of the unnamed flag and of SKOFSBGH.
- The header directory and the words at `0x2c`.
- What "InfoCept03" is.
- What "ULMER LEITZENTRALE HANDBETRIEB" / "OW007" refer to.
