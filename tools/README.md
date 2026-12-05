# Tools

Node 22 and a C compiler are needed; everything works on Linux and the BSDs. Downloads go to
`.cache/` (git-ignored) at pinned commits.

## Setup

```sh
sh tools/fetch-specs.sh        # reference PDFs into docs/specs/ (copyrighted, not in git)
sh tools/fetch-corpus.sh       # bildschirmtext + reconstructed_pages into .cache/corpus/
sh tools/oracle/build.sh       # btx_decoder + our wrapper into .cache/oracle/cept2ppm
```

All three are idempotent.

## Render a corpus page with the oracle

```sh
node tools/oracle/render.mjs .cache/corpus/bildschirmtext/data/0/a out.png [cells.json]
```

## What is what

| Tool | Purpose |
|---|---|
| `fetch-specs.sh` | Downloads and OCRs the CEPT/ETSI/ITU reference documents. |
| `fetch-corpus.sh` | Shallow-clones the page corpora at pinned commits. |
| `oracle/build.sh` | Builds the reference decoder (third-party code with `-w`, our wrapper with `-Wall -Werror`). |
| `oracle/cept2ppm.c` | Wrapper: stream in, native 480x240 PPM out, optional JSON cell dump; `-q` silences the decoder. |
| `oracle/mkstream.mjs` | `buildStream(page)`: the stream the server sends for a page (hide cursor, clear, palette, include, parallel mode, page). `.cm` pages throw `UnsupportedPageError` (CLI exit code 3). Publisher header/footer are not added. |
| `oracle/render.mjs` | `renderWithOracle(bytes, {cells})` and a PNG command line. |
| `oracle-tonline/` | Second historic decoder: T-Online Decoder 1.2 under Windows 3.11 in DOSBox-X (`render.mjs page.cept out.png`, ~100 s per page). See its README. |
| `lib/png.mjs` | `encodePng`, `decodePpm`; no dependencies. |

Tests: `node --test "tests/**/*.test.js"` (Node 22 does not take a directory) (the oracle smoke test skips itself when oracle or corpus is missing).
