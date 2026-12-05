# Bildschirmtext (CEPT) Page Editor - Research and Plan

Status: research 2026-12-04. Items marked (U) are unverified.

## 1. Standards

- CEPT T/CD 06-01 (1981) -> ETS 300 072 (1990), 4 profiles:
  CEPT1 = BTX (Germany), CEPT2 = Teletel/Minitel, CEPT3 = Prestel, CEPT4 = Prestel Plus (Sweden).
- Free ETSI PDFs:
  - ETS 300 072 presentation layer: https://www.etsi.org/deliver/etsi_i_ets/300001_300099/300072/01_60/ets_300072e01p.pdf
  - Amendment A1: https://www.etsi.org/deliver/etsi_i_ets/300001_300099/300072/01_40_47/ets_300072e01p_a1o.pdf
  - ETS 300 073, "Videotex presentation layer data syntax; Geometric Display" (CEPT T/TE 06-02), November 1990: https://www.etsi.org/deliver/etsi_i_ets/300001_300099/300073/01_60/ets_300073e01p.pdf
  - ETS 300 074, "Videotex presentation layer data syntax; transparent data" (CEPT T/TE 06-03), November 1990;
    ETS 300 075, "Terminal Equipment (TE); Videotex processable data" (T/TE 06-04), November 1990;
    ETS 300 076, "Terminal Equipment (TE); Videotex; Terminal Facility Identifier (TFI)", third edition, December 1994
    (same URL scheme, see tools/fetch-specs.sh)
- ETS 300 072 = T/CD 06-01 as amended to Oct 1988 (236 scanned pages); no scan of 1981/1983 original found.
  The full bibliography is in the "Sources" section of cept-reference.md.
- ITU-T T.101 (1988) Annex C (Data Syntax II, corresponds to CEPT): https://www.itu.int/rec/T-REC-T.101-198811-S
- Bundespost/FTZ technical guidelines: not found online. pagetable.com/docs/btx/ blocks scripted access;
  books there (German): Jürgen Baums, "Das große Buch zu Btx" (DATA BECKER 1987); Klaus Peter Ziegler,
  "Bildschirmtext. Ihr Fernsehgerät wird zum Computer" (Otto Maier Verlag 1984); Martin Milwich and Albert Ruff,
  "Bildschirmtext erfolgreich einsetzen" (Kiehl Verlag 1986); Olaf Winkler, "Amiga & BTX. Bildschirmtext
  leichtgemacht" (Markt&Technik 1991). Full data in the history footnotes (docs/history/).
- Practical byte reference: https://github.com/bildschirmtext/bildschirmtext/blob/master/doc/CEPT-Codes%20f%C3%BCr%20BTX.md
- Books: https://www.pagetable.com/docs/btx/books/ ("Das grosse Buch zu BTX" etc.)

### Key facts (from community doc, verify against ETS 300 072)

- Screen 40x24 (or 40x20), cell 12x10 px, 480x240 px. Row 1 and 24 conventionally provider/price.
- Layers: video, screen bg, vector graphics, char bg, char fg.
- Charsets G0 (ASCII), G1 (mosaic), G2 (supplementary), G3 (smooth mosaic/line), 1 DRCS set (up to 94 chars).
  Designate ESC 28-2B + final; shifts 0E/0F, ESC 6E/6F/7E/7D/7C; single shift 19 (G2), 1D (G3).
- C0: 08-0B cursor, 0C CLS, 0D CR, 12 n repeat, 18 clear EOL, 1E home, 1F r c APA (r=41..58, c=41..68).
- C1 (80-9F): colors, blink, window, size (8C-8F), conceal, underline, CSI 9B, polarity, mosaic hold.
  Serial mode (ESC 22 40): attribute occupies a cell, lasts to EOL.
  Parallel mode (ESC 22 41): set at cursor, persists until changed.
- Screen/row attributes: ESC 23 20 / ESC 23 21 ...
- Colors: 32 out of 4096; palettes 0/1 fixed, 2/3 redefinable via 1F 26 (4 bits per channel).
- DRCS: 1F 23 20 4p 4q (sizes 12x12 .. 6x5, 2/4/16 colors), compressed row bytes.
- Scroll regions (9B ... 55/56/60), protected lines (9B 31 50/51), service-break row (1F 2F 40 X / 1F 2F 4F),
  resets 1F 2F 41-44, geometric 1F 30/31, photographic 1F 34 (out of scope initially).
- Encoder must emit: format 1F 2D, reset, mode, designations, palette + DRCS before use,
  screen/row attrs, then per row APA + text + attributes. No reliance on state across pages.
- Storage in bildschirmtext server: .cept (stream) + .pal + .inc + .meta + a.glob.

## 2. Open source decoders (oracles)

| Project | Lang | License | Use |
|---|---|---|---|
| bildschirmtext/btx_decoder (XCept 2.1 core), `to_image/cept_to_image.c` | C | BSD w/ advertising clause | Pixel oracle: .cept -> image, headless. Do not copy code. |
| bildschirmtext/bildschirmtext (`neu-ulm.py`, `tools/decode_cept`, `data/`) | Python | MIT | Byte-level parse oracle, test corpus, live server for preview |
| bildschirmtext/reconstructed_pages | - | (U) | Second corpus (tape recoveries) |
| stblassitude/ceptjs | JS | unclear | Browser terminal (ETS 300 072); headless via Playwright possible (U) |
| FOSDEM 2025 BTX talk (JS + Common Lisp) | JS/Lisp | (U) | Repo not found yet |

Prestel/teletext tools (telstar, vidtex, edit.tf) do not handle CEPT1.

### 2.0 Reference decoder: probonopd/btx_decoder (chosen oracle)

- Fork == upstream bildschirmtext/btx_decoder master (f18b5de, 2024-01-01), no own commits.
- License: XCept 2.1, BSD-4-Clause (advertising clause). Use as separate process only; never link/copy into the editor.
- `layer6.c` (1826 lines) = CEPT interpreter; `xfont.c` renders into 480x240 RGB `memimage`;
  `screen[24][40]` per-cell model (chr, set, attrs, fg, bg) is accessible -> JSON dump possible.
- Implemented: serial/parallel attrs, G0-G3 + designation/shifts, mosaic + smooth mosaic, hold mosaic, RPT,
  double width/height/size, underline, polarity, conceal, row/screen bg, CLUT invoke, colors 16-31 via `1f 26`,
  DRCS 1/2/4 bit, scroll regions, protected rows, service break.
- Gaps: no blink (only logged), window/marked commented out, telesoftware stub,
  DRCS sizes 12x5/12x6/6x4 not parsed, defined colors max 0xF0 per channel, cursor XOR-drawn.
- Stock `to_image` is buggy (argv overflow, fixed 600x280 scaled PPM); gcc 14 needs
  `-Wno-implicit-function-declaration`; SDL frontend fails on gcc 14; `web/` is an unfinished Emscripten port.
- Own wrapper `tools/oracle/cept2ppm.c` (native 480x240 PPM + per-cell JSON) and
  `tools/oracle/mkstream.py` (page set -> full stream: parallel mode, palette from .pal, .inc, .cept).
  Prototype paths still point at scratch clones; to be wired into the build.
- Verified on 9 corpus pages, no crashes, renderings plausible (incl. DRCS photo, custom palette, double size).
- TODO wrapper: blink phase flag, force cursor off, PNG output, quiet logging.
- Second, visual-only cross-check: BTX/VTX Manager 1.2 (DOS, 1991) in DOSBox-X, see `tools/oracle-btxvtx/README.md`.
- Third cross-check: T-Online Decoder 1.2 (Windows 3.11, 1996) in DOSBox-X, see `tools/oracle-tonline/README.md`.

### 2.1 bildschirmtext/bildschirmtext (detail)

- MIT (README only, no LICENSE file). Python server ~4.5k lines, last commit 2025-02-15.
- Page lookup: longest id prefix = dir under `data/`, rest = file, e.g. `data/1049/00a.{meta,cept}`; last letter = sub-page.
- Files:
  - `.meta` JSON: `links` (key `#`/`0`-`9` -> page id), `clear_screen`, `publisher_color`, `publisher_name`,
    `include`, `palette`, `set_cursor`, rare: `inputs`, `fields`, `parallel_mode`, `autoplay`, `price`.
    Example: `{"include":"a","clear_screen":true,"links":{"6":"10401131","8":"8"},"publisher_color":7}`
  - `.cept` raw stream, no DRCS or palette.
  - `.pal` JSON: `{"palette":["#c0c0c0",...],"start_color":16}` (4 bits/channel kept).
  - `.inc` raw CEPT: DRCS (`1f 23 ...`) + screen colors.
  - `a.glob` per-publisher JSON, overrides `.meta`.
- Assembly: cursor off, CLS, palette/inc only if changed, header/footer rows 1+24 (generated),
  optional parallel mode, payload, end `1f 58 41 11 1a`.
- Corpus: 654 pages (650 .cept, 79 .inc, 54 .pal, 71 .glob) + 840 historic whole-page dumps
  (Amiga, PC online, MacBTX...; C64 dumps are not CEPT-conformant: 8x8 DRCS).
- `server/cept.py`: encoder helpers (Unicode -> G0/G2 incl. umlauts `19 48 xx`, repeat `12`,
  ASCII-art -> G1 mosaic, APA, modes, palette `1f 26`, service break). Good encoder reference.
- `tools/decode_cept.c`: text tokenizer (hex + comment); token-boundary oracle only, no rendering.
- No decoder/renderer in repo; connect via `socat TCP-LISTEN:20000,fork exec:"python3 neu-ulm.py"`
  or `--modem` + pty for emulators (DOSBox, VICE). Guest login user 0/1.
- Quirks noted in code: some decoders need trailing `1f` after palette definition;
  double-height text must not go into the last two rows; strip remote-echo prefix from dumps.

### 2.2 Casandro/teletext-to-cept, Casandro/edit.tf_to_cept

- BSD-3-Clause, C, ~490 lines each, 2019, copy-pasted mapping (no shared lib).
- teletext-to-cept: DVB TS -> 42-byte packets -> CEPT. edit.tf_to_cept: edit.tf/zxnet URL hash
  (base64 -> 7-bit cells, 25x40) + simple link file -> `.cept` + `.meta` for the server.
- Mapping: serial mode, APA per row, teletext 00-07 -> 80-87, 10-17 -> 90-97, 18 -> 98, 1c-1f -> 9c-9f,
  0c/0d -> 8c/8d, German national chars -> G2.
- Weaknesses: mosaics passed through untranslated (no G1 shift `0e`, wrong bit layout),
  separated/contiguous graphics and boxes ignored, repeat-count off-by-one (U).
- Use: edit.tf hash format reference and an import path idea; not an oracle.
  Our editor should offer edit.tf import with a correct mosaic mapping.

### 2.2a GitHub sweep (2026-12-04)

No second open CEPT1 decoder with working blink, no permissive 12x10 BTX font, no existing BTX
page editor, FOSDEM 2025 repo not found. Useful finds:

| Repo | License | Use |
|---|---|---|
| sarnau/btx-re | none stated | Commented RE of Commodore BTX Decoder II ROM; docs `btx-decoder-ii-architecture.md`, `6801-6502-protocol.md`, `file-formats.md`; chargen region; Amiga page corpus. Best behavioral reference besides the spec. |
| stblassitude/v86-btx | none stated | Real PC-Online BTX decoder in FreeDOS under v86 in the browser + websocket bridge. Only independent historic decoder; visual oracle incl. blink and DRCS. Decoder binary license U. |
| probonopd/XCept | BSD-4 (Erlangen, advertising clause) | Original XCept 2.1 (1993) incl. `rawfont.c`; ancestor of btx_decoder. Comparison only, font not usable for us. |
| detlefgerhardt/BTX-server | MIT | Server fork; `cm/drcs.py` DRCS test vectors (2/4/16 colors), `cept.py`, `image.py` (image -> CEPT, U). |
| detlefgerhardt/BTX-decoder-for-Windows | XCept notice | C# port of btx_decoder; blink still effectively steady, color bugs admitted. Not an oracle. |
| norbertkehrer/btxserver | none stated | Node server, ~100 raw Amiga-session pages in `pages/amiga/`. Corpus. |
| bildschirmtext/btl_recovery, tape_recovery, v23_tape_recovery | MIT (some) | Tape recovery; output corpus in reconstructed_pages and archive.org `bildschirmtext_tapes`. `btl_recovery` likely relates to the "BTL" upload format from the FOSDEM talk (U). |
| Casandro/btx_decoder, Casandro/bildschirmtext | none | Recent forks, diffs unread (U). |
| Casandro/viewdata_decoder | BSD-2 | Prestel decoder; serial attribute contrast. |
| opless/RetroText | MIT | 8x9 teletext font incl. mosaics; reference only. |
| Zigazou/Minitel-Canvas, miedit; peterkvt80/wxted | CC0 / various | Minitel and teletext editor UX references. |

Font: FOSDEM speaker's captured font is assumed open source (user decision 2026-12-04) but is not
published; speaker likely Hans Hübner (U), whose GitHub and code.netzhansa.com hold only an
`xcept` mirror and a 2024 `bildschirmtext` fork, no font. Interim: XCept `rawfont.c`
(from the Siemens/Commodore Universal Btx Decoder ROM V3.3) under `third_party/`.

### 2.3 FOSDEM 2025 talk "Bildschirmtext: re-enacting ... using JavaScript and Common Lisp"

Transcript: https://video.fosdem.org/2025/ub4136/fosdem-2025-4783-bildschirmtext-reeenacting-an-ancient-communication-system-using-javascript-and-common-lisp.vtt
(speaker "Hans", surname not in transcript; repo not named in transcript, U).

- Browser-based decoder in JavaScript ("a good subset of the standard", incl. DRCS); no performance
  optimization needed, plain JS drawing is fast enough. Server in Common Lisp over WebSocket.
- Font captured from a real 1980s BTX terminal via HDMI scan converter, sliced into per-glyph images
  -> faithful glyph shapes; worth reusing if licensed.
- Keyboard: SVG generated by XSLT from an XML description of the BTX *editing keyboard*
  (provider keyboard with dedicated keys for colors and character sets, plus a cheat sheet of
  mosaic characters per key). UI inspiration for our editor's palette/attribute controls.
- Page corpus: CCC pages from 1987, recovered from Victor Sirius floppies.
- Found the Bundespost specification of the upload file format providers used to send pages to the
  central system ("BTL" format per transcript, name U); parsed field definitions straight from the spec.
  Relevant for a historic-accurate export format.
- Pages are assembled from components (DRCS loaded once via referenced pages), same idea as `.inc`.
- External computers attached via Datex-P (X.25) with hand-over pages; paid pages billed via phone bill.

## 3. Existing editors (inspiration)

| Name | System | Tech | License |
|---|---|---|---|
| edit.tf | Teletext/viewdata | Browser JS/canvas, no backend | GPLv3 |
| QTeletextMaker | Teletext L1-3.5 | C++/Qt6 | GPLv3 |
| MiEdit | Minitel (CEPT2) | Browser ES6/canvas | (check) |
| wxTED | Teletext | wxWidgets | (U) |
| WBTX | BTX (Windows) | native, "simple editing" | proprietary |

No historic BTX editor with source found.

Ideas to copy: page in URL hash; Esc command mode for control codes; reference image overlay;
reserved-row markings; WYSIWYG vs show-codes views; palette + DRCS editors; invalid sequences flagged red;
separable viewer; sextant mosaic paint mode; undo/redo.

Pitfalls: serial attributes taking cells (insert/delete semantics); double-height consistency;
URL size limits with DRCS/palette (versioned, compressed format); file:// restrictions.

## 4. Plan

### Technology: superseded by docs/architecture.md (web only, JS + JSDoc, GitHub Pages)

- Precedent (edit.tf, MiEdit), runs everywhere incl. Linux/BSD, zero install, URL sharing.
- Core is a pure TS library (no DOM): decoder, screen model, renderer to RGBA buffer, encoder.
  Runs in Node for headless tests and CLI (`cept2png`, `cept-dump`).
- Build: Vite, tests: Vitest. Single-file build for offline use.

### Architecture

1. `core/decoder` - CEPT stream -> terminal state machine -> screen model
   (per cell: char + charset, fg/bg CLUT index, size, blink, conceal, underline, polarity; row/screen attrs; CLUT; DRCS).
2. `core/render` - screen model -> 480x240 RGBA (blink phase param).
3. `core/document` - editable model: cells with resolved (parallel-style) attributes + palettes + DRCS + meta.
   Avoids serial-attribute confusion in editing.
4. `core/encoder` - document -> compact CEPT (parallel mode, APA, repeat 12, minimal attr changes);
   optional serial-mode output where needed.
5. `ui` - grid canvas, tools (text, sextant/smooth mosaic paint, fill, rect select/copy/paste, attribute brush),
   palette editor, DRCS editor, annotated hex view, reference overlay, undo/redo, zoom, blink/conceal toggles.
6. I/O - .cept import/export, bildschirmtext server set (.cept/.pal/.inc/.meta incl. links editor),
   edit.tf URL import (correct mosaic mapping), PNG, URL hash, local storage.

### Testing

- Unit tests per control code (TDD).
- Corpus: bildschirmtext `data/` + reconstructed_pages.
- Oracle 1: render via btx_decoder `cept_to_image` vs our renderer, pixel diff.
- Oracle 2: `decode_cept` parse vs our decoder trace.
- Round trip: decode -> encode -> decode must yield identical screen model.
- Live check: load exported pages into neu-ulm.py server + decoder.

### Phases

1. Spec digest from ETS 300 072 into test cases; build oracles; collect corpus.
2. Decoder + renderer (text, mosaics, colors, sizes), oracle diff green on corpus.
3. Palettes, DRCS, row/screen attrs, serial mode.
4. Encoder + round trip.
5. Editor UI MVP: text, mosaic paint, colors, attributes, import/export.
6. Palette/DRCS editors, hex view, URL sharing, server export, polish.

## 5. Public servers and external computers (research 2026-12-04)

(U) = unverified.

| Server | Access | Third-party pages | Status |
|---|---|---|---|
| bildschirmtext/bildschirmtext ("Neu-Ulm") | stdin/stdout; `socat TCP-LISTEN:20000,reuseaddr,fork 'exec:python neu-ulm.py'`; `--modem`; RS232 | via `data/<provider>/` in the repo (PR; no documented process, mailing list lists.hanse.de/mailman/listinfo/btx) | active (2025) |
| CCC BTX service | TCP 195.201.94.166:20000 (2019), dial-in via eventphone at events | pages requested from Casandro as edit.tf/teletext URLs; start `*3603#` | 2019 info, current host (U) |
| Modem tooling | asterisk-modem-box, esp32_dbt03, rpi-dbt03 | - | active |
| FOSDEM 2025 reenactment (JS + Common Lisp) | no public server or repo found | - | talk only |
| MiniPavi (Minitel, for comparison) | TCP 516, WebSocket 8182/8181, phone | anyone hosts an HTTP service the gateway calls | active |

Not found: btx.pm, bildschirmtext.de, a Telekom-Museum or btx-museum server.

External computers:
- Neu-Ulm has no external-computer API. Dynamic pages are Python classes selected by page-number prefix in
  `create_page()` (Login, Historic 71/78, User 7, Messaging 8, MediaWiki 55/35/45, Image 666, RSS 6502),
  each returning `(meta, cept_bytes)`; static files are the fallback.
- MiniPavi's HTTP callback per user interaction is the modern equivalent of a Rechnerverbund.
- No EHKP 4/5/6 specification scan or emulation found; only Computerwoche articles and the Datex-P
  handbook (osmocom.org, datex-p-teil3.pdf, teil6.pdf).

Consequences for the editor: export the server data layout as ZIP with contribution instructions;
optionally a small reference "external computer" adapter (Python module mimicking the `*_UI` classes,
or an HTTP callback in MiniPavi style), clearly labeled as our own convention, not EHKP.
