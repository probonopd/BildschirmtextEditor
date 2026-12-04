# Architecture

Goal: a browser-only BTX/CEPT editor, hosted on GitHub Pages, that also teaches how the
format works.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Platform | Web app only, static files | Runs everywhere, no install, hosted on GitHub Pages. A native app would need a second implementation; the data-driven test suite would let it check itself against the same expectations later. |
| Language | Plain JavaScript (ES modules) with JSDoc types; complex types in `.d.ts` files; checked by `tsc --checkJs --noEmit` | No build step: GitHub Pages serves the repository as is, and the browser runs exactly the source we write, which suits a learning tool. Same type safety as TypeScript. |
| WebAssembly | Not for the app itself | A page is 1-4 KB; decoding and rendering takes well under 1 ms in JavaScript. WASM would add a second language, a data bridge and unreadable code. Optional later: btx_decoder compiled to WASM as an in-app comparison view. |
| Server | None | Everything runs in the browser. Files are opened via file picker or drag and drop and saved as downloads. |
| Dependencies | None at runtime | Fewer moving parts; the page keeps working for decades. Dev-only: `typescript` (type checking), test runner. |

## Overview

```
 +---------------------------------------------------------------+
 | ui/  (browser only: DOM, canvas, events)                      |
 |  page view | tools | palette | DRCS editor | byte view |      |
 |  stepper | explain panel | link editor | import/export        |
 +-------------------------------+-------------------------------+
                                 | plain JS objects
 +-------------------------------v-------------------------------+
 | core/  (no DOM, runs in browser and Node.js)                  |
 |  tokenizer -> decoder -> trace -> screen -> render (RGBA)     |
 |  document <- edit ops (with inverse) -> encoder -> bytes      |
 |  catalog (codes, explanations, spec refs)  |  io (formats)    |
 +-------------------------------+-------------------------------+
                                 |
 +-------------------------------v-------------------------------+
 | tools/ (Node.js): cept2png, ceptdump, ceptlint                |
 | tests/ (Node.js): unit, corpus, oracle diff, round trip       |
 +---------------------------------------------------------------+
```

`core/` must never touch `window`, `document` or the DOM, so the same files run in Node.js for
tests and command-line tools.

## Core modules (`core/`)

| Module | Responsibility |
|---|---|
| `tokenizer.js` | Splits a byte stream into tokens (control function + parameters) with offset and length. No semantics. |
| `decoder.js` | CEPT terminal state machine: G0-G3 designation and shifts, serial/parallel attributes, CLUT, DRCS, format, scroll, protection, service break. |
| `trace.js` | Records per token: state before/after, cells written, attributes changed. Basis of every learning feature. |
| `screen.js` | Decoded result: 24x40 cells (char, charset, fg/bg index, size, flags), row/screen attributes, CLUT, DRCS glyphs, provenance map cell -> tokens. |
| `render.js` | Screen -> 480x240 RGBA for a blink phase and reveal flag. Glyph tables from `data/fonts/`. |
| `document.js` | Editable page: resolved cells, palette, DRCS set, links, metadata. |
| `edit.js` | Edit operations (put char, paint sextant, set attribute over a range, define color, DRCS pixel, copy/paste rectangle). Each returns its inverse, which gives undo/redo. |
| `encoder.js` | Document -> compact CEPT (parallel mode, APA, repeat, minimal attribute changes, palette/DRCS preamble). |
| `catalog.js` | Loads `data/codes.json`: mnemonic, bytes, parameters, short/long explanation (en/de), references to ETS 300 072 and the local `docs/cept-reference.md`. |
| `io/` | `.cept`; bildschirmtext server page sets (`.cept`, `.meta`, `.pal`, `.inc`, `a.glob`); historic dumps (strip remote echo); edit.tf URL import; PNG export; versioned, compressed URL hash. |
| `types.d.ts` | Token union, cell, screen, document, op types. |

## Two editing levels

1. **Visual editing** (default): the document is authoritative; the encoder regenerates the
   stream and the byte view follows live.
2. **Stream editing** (learning mode): the bytes are authoritative; editing tokens re-decodes
   the page on every change. Switching back converts the screen into a document, which
   normalizes the bytes; the UI says so.

## Learning features (all driven by `trace`)

- Byte view: tokens colored by category, with mnemonic and explanation.
- Two-way linking: hover a cell to highlight its tokens, hover a token to highlight its cells.
- Stepper: decode up to token N (re-decoding from the start is cheap) and show the decoder
  state at that point (active charsets, mode, colors, cursor).
- Explain panel: concept pages (serial vs. parallel attributes, charsets and shifts, CLUT, DRCS)
  with live examples from the current page.
- Lint: redundant or invalid sequences, decoder-dependent constructs.

## UI (`ui/`)

- Page canvas scaled with nearest-neighbor, grid overlay, zoom.
- Tools: text, mosaic sextant paint, fill, rectangle select/copy/paste, attribute brush.
- Panels: palette, DRCS editor, byte view, stepper/state, explain, links/metadata.
- Keyboard layout inspired by the BTX editing keyboard (dedicated color and charset keys).
- Files: open via `<input type=file>` and drag and drop, save as download; recent work in
  `localStorage` (convenience only).
- Sample pages loaded from `samples/` (a curated, license-cleared subset of the corpus).

## Data (`data/`)

- `codes.json`: control function catalog (single source for byte view and explanations).
- `fonts/`: 12x10 glyph bitmaps for G0, G2, G3 as text files; G1 mosaics are generated.
  Preferred source: the FOSDEM 2025 speaker's font captured from a real terminal (not yet
  published). Interim: XCept font in `third_party/xcept/` under its 4-clause BSD notice.
- `concepts/`: explanation pages (Markdown, rendered by a tiny bundled renderer).

## Testing

| Level | How |
|---|---|
| Types | `tsc --checkJs --noEmit` |
| Unit | Per control function: decode bytes, check screen and trace (Node.js built-in test runner). |
| Corpus | Every page of the bildschirmtext collection decodes without errors. |
| Oracle | `tools/cept2png` vs. btx_decoder wrapper (`tools/oracle`), pixel diff; known oracle gaps (blink, window mode) excluded. Disputed cases checked against the historic PC-Online decoder (v86-btx) and recorded as unit tests. |
| Round trip | decode -> document -> encode -> decode yields the same screen. |
| UI | Playwright against a local static server. |

Expected results are stored as data (input bytes, screen JSON, PNG), so any future second
implementation can be checked against the same files.

## Hosting

- GitHub Pages, deployed from the repository as is (no build workflow needed).
- `index.html` at the root loads `ui/main.js` as an ES module.
- GitHub Actions runs type checking and tests on every push; it does not build anything.
- `docs/specs/` (copyrighted ETSI/ITU PDFs and OCR) stays out of git.

## Repository layout

```
index.html
core/        decoder, renderer, encoder, document, catalog, io, types.d.ts
ui/          browser UI
data/        codes.json, fonts/, concepts/
samples/     example pages
third_party/ material under other licenses (XCept font)
tools/       cept2png, ceptdump, ceptlint, oracle/
tests/       unit/, corpus/, oracle/, roundtrip/, ui/
docs/        research, CEPT reference, architecture
```

## Order of work

1. Core: tokenizer, decoder, render, catalog; `cept2png`; tests against corpus and oracle.
2. Read-only viewer on GitHub Pages: page view, byte view, two-way linking, stepper.
3. Encoder, document, edit ops; round-trip tests.
4. Editing UI: text, mosaics, attributes, palette, DRCS, links; export.
5. Explain panel, lint, URL sharing, optional WASM comparison view.
