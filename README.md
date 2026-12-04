# Bildschirmtext Editor

An editor for Bildschirmtext (BTX) pages that also explains how BTX works.

Bildschirmtext was the videotex service of the Deutsche Bundespost, from 1983 until 2001.
A BTX page is not an image. It is a stream of bytes in the CEPT videotex format
(CEPT Recommendation T/CD 06-01, later ETSI ETS 300 072, "Profile 1"). A decoder in the
TV set or home computer executed that stream like a small program, drawing characters, block
graphics, colors and custom characters onto a 40x24 grid.

This project is for computer history fans who want to understand that format and
recreate BTX pages, not only look at them.

## Goals

- **View** historic and new BTX pages exactly as a decoder of the time would draw them.
- **Edit** pages: text, mosaic (block) graphics, colors, palettes, double-size characters,
  custom characters (DRCS), and the links between pages.
- **Explain** the format as you go:
  - Every cell on the screen can be traced back to the bytes that produced it, and every
    byte to the cell it affects.
  - Control codes are shown with their name, their meaning and a reference to the standard.
  - The decoder can be stepped byte by byte, like a debugger, so you can watch the page being built.
  - Concepts that confused people even in the 1980s (serial vs. parallel attributes,
    character set switching, palettes, DRCS) get a visual explanation in the context of the
    page you are working on.
- **Recreate** BTX: export pages in the file layout used by the
  [bildschirmtext](https://github.com/bildschirmtext/bildschirmtext) server project, so they
  can be served to real decoders and emulators again.

## Non-goals

- Not a BTX server or network emulation (use the bildschirmtext project for that).
- Geometric (vector) graphics, photographic mode and telesoftware are out of scope for now.

## Planned features

| Area | Features |
|---|---|
| Display | Accurate 480x240 rendering, blink phases, conceal/reveal, zoom, grid overlay |
| Editing | Text with German umlauts, mosaic painting with sextant pixels, smooth mosaic, attribute brushes, rectangle copy and paste, undo/redo |
| Colors | Palette editor for the 32-color table (4096 possible colors) |
| DRCS | Pixel editor for custom characters in all sizes and color depths |
| Learning | Annotated byte view, two-way linking between cells and bytes, step-by-step decoding, explanations of each control code |
| Pages | Link editor (`*page#` navigation), provider metadata |
| Import | `.cept` streams, bildschirmtext server page sets, historic page dumps, edit.tf teletext pages |
| Export | `.cept`, server page sets (`.cept`, `.meta`, `.pal`, `.inc`, `a.glob`), PNG, shareable URL |

## File formats

The bildschirmtext server stores a page in several files:

| Suffix | Content |
|---|---|
| `.cept` | Raw page content as a CEPT byte stream (without palettes and DRCS) |
| `.meta` | JSON metadata: links, provider name and color, clear-screen flag |
| `.pal` | JSON color palette |
| `.inc` | CEPT include with DRCS character sets and screen colors |
| `a.glob` | JSON provider-wide metadata, overrides `.meta` |

## Viewer

Serve the repository with any static web server (`python3 -m http.server`) and open `index.html`. See [using the viewer](docs/learn/using-the-viewer.md).

## Status

Research phase. Nothing usable yet.

- [docs/research.md](docs/research.md): standards, existing decoders and editors, and the plan.
- [tools/oracle/](tools/oracle/): wrapper around the XCept-based
  [btx_decoder](https://github.com/probonopd/btx_decoder), used as a reference decoder for testing.

## References

- ETSI ETS 300 072, Videotex presentation layer data syntax (CEPT T/CD 06-01 as amended to 1988)
- ITU-T T.101 Annex C, Data Syntax II
- [CEPT-Codes für BTX](https://github.com/bildschirmtext/bildschirmtext/blob/master/doc/CEPT-Codes%20f%C3%BCr%20BTX.md)
- [bildschirmtext](https://github.com/bildschirmtext/bildschirmtext): server and historic page collection
- [btx_decoder](https://github.com/bildschirmtext/btx_decoder): decoder based on XCept 2.1

## License

Our own code: BSD-2-Clause (see [LICENSE](LICENSE)). Chosen so that the most existing
material can be combined with it: MIT, BSD-2/3-Clause and CC0 material can be included as is.
Material derived from XCept / btx_decoder (4-clause BSD with advertising clause) can be included
under `third_party/` with its original notice; this is why the project is not GPL, since the
advertising clause is incompatible with the GPL. GPL-licensed editors (edit.tf, QTeletextMaker)
serve as inspiration only. Repositories without a license are used as references only.
