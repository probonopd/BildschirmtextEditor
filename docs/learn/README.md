# Learning Bildschirmtext

Guides for people who want to understand how a Bildschirmtext page works. Start with the
guided tour; the other documents are references and companions.

## Guided tour: how a Bildschirmtext page works

The chapters are also available in German: [Btx-Lehrgang](format/de/README.md). The Btx offering `*1983#` is generated from the German version.

| Chapter | Summary |
|---|---|
| [1. Overview](format/01-overview.md) | What Btx was, the decoder as a small machine, the 40 x 24 grid of 12 x 10 dots, layers, CEPT Profile 1 |
| [2. The byte stream](format/02-the-byte-stream.md) | The 8-bit code table, 7-bit forms, ESC, CSI, US units and how the tokenizer cuts a stream |
| [3. Cursor and positioning](format/03-cursor-and-positioning.md) | APA and the relative moves, wraparound, CS, CAN, RPT |
| [4. Character sets](format/04-character-sets.md) | G0-G3, designation and shifts, accents, block and smooth mosaics, the L set, DEL |
| [5. Attributes](format/05-attributes.md) | Serial markers against the parallel record, full-row attributes, size, flash, conceal, lining, invert, box |
| [6. Colors](format/06-colors.md) | The 32-entry color map, four color tables, redefining entries 16-31, DCLUTs |
| [7. Custom characters](format/07-drcs.md) | DRCS: header, direct coding byte by byte, two code positions, color planes |
| [8. Pages and the server](format/08-pages-and-the-server.md) | The `.cept` `.meta` `.pal` `.inc` `a.glob` files, header and footer rows, links, sub-pages |
| [9. Real decoders](format/09-real-decoders.md) | Where XCept and our decoder differ from the standard and from each other |

## Companions

| Document | Summary |
|---|---|
| [Using the viewer](using-the-viewer.md) | How to open, step through and inspect pages in the editor |
| [Control codes](control-codes.md) | Every control function the editor knows, by category |
| [Fonts](fonts.md) | How glyphs are stored and where the XCept font comes from |
| [Pictures](images.md) | How images got onto Bildschirmtext: mosaics, custom characters and the color map |
| [Using the editor](using-the-editor.md) | The editing tools and what each one teaches about the format |
| [Kurzanleitung (deutsch)](de/README.md) | Die Oberfläche auf Deutsch |
| [Projects](projects.md) | A provider's offering of linked pages, modeled as a project |
| [The documentation as Btx pages](btx-docs.md) | How these chapters are converted into a 1983-style Btx site, and how to regenerate it |
| [The history of Bildschirmtext](../history/en/README.md) | People, places and machines from Prestel to 2001 (German original: [Geschichte](../history/README.md)) |

## Reference

| Document | Summary |
|---|---|
| [CEPT reference](../cept-reference.md) | The byte-level spec digest: tables, rules, discrepancies; the chapters cite it by section number |
| [Core design](../design/core.md) | How the tokenizer, terminal and renderer are built, and why |

## Tools used in the chapters

| Tool | Use |
|---|---|
| `node tools/render-example.mjs --out pic.png --hex '1f 41 41 "Hi"'` | Render bytes (or a `.cept` file) to a PNG |
| `node tools/ceptdump.mjs file.cept --text` | List every instruction with its explanation, and print the screen text |
| `sh docs/images/format/make-images.sh` | Regenerate all pictures of the tour |
