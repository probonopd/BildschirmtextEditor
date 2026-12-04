# The documentation as Btx pages

The chapters of the guided tour are also available as a German Bildschirmtext offering (Btx was a
German service, so every page reads German), so you can read the explanation of the format the way
a 1983 subscriber would have: on a 40 x 24 screen, in
colored text, with `*19835#` to jump to a chapter. The source is the German translation in `docs/learn/format/de/` (the English chapters in `docs/learn/format/` are the English documentation; keep both in step). The Markdown stays the source; the pages are
generated, and a test makes sure the generated files in `samples/btx-docs/` match the Markdown.

![All pages of the Btx-Lehrgang on one sheet](../images/btx-docs-overview.png)

## Regenerate

```
npm run docs:btx                          # every enabled site (takes about 15 seconds)
node tools/docs-to-btx.mjs --site btx-docs
```

Run it after you change a chapter in `docs/learn/format/de/` or an image it references, and commit
the result. `npm test` regenerates everything in a temporary directory and compares the bytes,
so a forgotten regeneration fails CI. The run is deterministic: no dates, sorted file names.

## What you get

| File | Content |
|---|---|
| `samples/btx-docs/btx-docs.project.json.gz` | The project (`core/project.js`), gzip-compressed because it holds every cell of every page; `gunzip` it to open it in the editor |
| `samples/btx-docs/btx-docs.zip` | The data directory of the bildschirmtext server (`data/1983/...`), see [pages and the server](format/08-pages-and-the-server.md) |
| `samples/btx-docs/cept/<id>.cept` | One page as a plain CEPT stream |
| `samples/btx-docs/png/<id>.png` | One page rendered by our decoder |
| `docs/images/btx-docs-overview.png` | All pages on one sheet |

## Page numbers

The provider number is 1983, the year Bildschirmtext started.

| Page | Content |
|---|---|
| `1983a` | Leitseite: the chapter menu, keys 1-9, `0` = Inhaltsverzeichnis |
| `1983N a` | Menu of chapter N: one key per section, `0` back to the Leitseite |
| `1983N S a`... | Section S of chapter N; `#` goes on, the last page of a section leads to the next section, the last page of a chapter to the next chapter |
| `19830 a`... | Inhaltsverzeichnis: every chapter and section with the number to type |
| `19830 k a` | Extra pages of a site, such as a picture (k = 1, 2, ...) |

Chapters and sections are numbered with the same number of digits within one chapter (zero
padded), so every id is unique. Section 1 of a chapter is the text before its first `##`,
a chapter with footnotes gets a last section "Quellen" with the sources.

## How Markdown becomes a page

| Markdown | Btx |
|---|---|
| `# Title` | title bar in double height (the part before a colon, without the number) |
| `## Section` | a page of its own with the heading in double height, yellow |
| `###` | cyan line |
| paragraph | white text wrapped to 36 columns (rows 1 and 24 stay free for the server) |
| `**bold**`, `` `code` ``, `*em*` | yellow, cyan, green |
| list | mosaic bullet (G1, the middle third of a cell) and hanging indent |
| table | aligned columns; too wide: the narrowest wrapping that adds the fewest lines; still too wide: one `Heading: value` record per row; header yellow, hairline below, header repeated on the next page |
| fenced code | yellow text on a black band (row background) |
| `![alt](x.png)` | a "Grafik" page: the CEPT example behind the picture, or the picture converted by `core/imageimport.js`, or nothing (see Pictures) |
| link to another chapter | the text followed by `*19835#`; other links are dropped |
| `[^n]` | `[n]` in cyan; the definitions go to the "Quellen" pages, URLs broken after `/`, `.`, `-`, `?`, `&`, `=` |

## Pictures

The rule: what is not recognizable in CEPT is left out. The illustrations of the format chapters
are themselves renders of a few CEPT bytes (text, mosaic grids, layers), and converting a
picture of text to mosaics again destroys it. So each picture gets one of three outcomes, decided
in `tools/docs-to-btx/build.mjs` (`planPicture`) from the `pictures` policy of the site in
`tools/docs-to-btx/sites.mjs`:

1. **Native example.** If the picture is listed in `docs/images/format/examples.mjs` (the same
   file renders the PNGs, `make-images.mjs`), the Btx page shows the example itself: the bytes
   are decoded with `core/decode.js` and the cropped cells (the picture's `rows` and `cols`) are
   copied 1:1 into the picture area, with the custom characters, color map entries and DCLUTs
   they need. The picture band gets the background rows of the example. `scale` is ignored (a
   decoder shows the example at its native size), the grid is not drawn, and a flash example is
   live. Side-by-side inputs share a page while their colors, DCLUTs and custom characters agree
   and they fit in 40 columns (`serial-vs-parallel`); otherwise each input gets its own page
   with its own caption (`color-redefine`, `drcs-color`). An example taller than the picture
   area (`overview`) is the page itself, without the frame. If an example contains text, its German variant (`de` in the example, see
   `germanExamples()`) is used on the Btx pages; `make-images.mjs` renders those variants to
   `docs/images/format/de/` for the German Markdown. If an example clashes with the
   frame (it redefines a color the page uses) the picture goes to rule 2.
2. **Reviewed conversion.** Any other picture (an oracle comparison, a photo, a diagram) is
   converted only when its entry in `verdicts` says `keep: true`. Each entry has a one-line
   reason; someone looked at the resulting page. A conversion is tried three ways (mosaic with
   adaptive colors and Atkinson dithering, 12 x 10 x 1 DRCS, 6 x 10 x 16 DRCS with merging) and
   the one with the best mix of error and size is kept; the tool prints the choice per page.
   The caption is the alt text, at most three lines.
3. **Left out.** An entry with `keep: false` drops the page (the tool prints each dropped
   picture with its reason). A picture without an entry is converted once and kept only when the
   error is at most `maxError` (2); it still gets a warning until someone reviews it and adds a
   verdict, so unreviewed garbage never appears.

`tests/unit/docs-to-btx.test.js` checks that every picture of the chapters has an example or a
verdict, that every converted page is on the allowlist, and that each native page is pixel for
pixel the example. Pages with native examples also look the same in the XCept reference decoder
(`node tools/oracle/render.mjs`).

Characters Btx cannot show are replaced (arrows by `->`, curly quotes by plain ones, the rest as
in `core/text.js`) and listed when the tool runs.

The look follows the corpus pages of the Bundespost: dark blue page, brighter title bar with the
price (`0,00 DM`, prices were in Deutsche Mark), a hairline, white text, yellow headings and
keys, cyan secondary text, a blue hint bar with "Zurück: *#  Übersicht: 0  weiter mit #". The
frame comes from `core/templates.js`, the colors and texts from `tools/docs-to-btx/style.mjs`.
Navigation texts are German (`de`) or English (`en`) independent of the language of the content.

## The English course

`btx-docs-en` is the same offering in English for everyone whose interface language is not German
(Btx pages follow the language of the UI). It is generated from the English chapters in
`docs/learn/format/` with the English example texts (`EXAMPLES` in `docs/images/format/examples.mjs`,
no `de` variant), base number 1983 as well, hints in period style ("Back: *#  Index: 0  Continue with #",
"Your choice"), output in `samples/btx-docs-en/` (same artifacts, named `btx-docs-en.*`) and the
sheet `docs/images/btx-docs-en-overview.png`. `npm run docs:btx` builds it too, the tests check
it like the German one. The English history is translated in `docs/history/en/`; its site
`btx-history-en` is configured in `sites.mjs` but switched off until the history builder
is finished.

## Other sites

`tools/docs-to-btx/sites.mjs` lists the configured sites: this one (`btx-docs`, base 1983) and
`btx-history` (base 1977, the year of the Funkausstellung presentation, from `docs/history/`),
which is switched on as soon as `docs/history/README.md` exists. German text is hyphenated
(`hyphenate: true`). Any other directory of `NN-name.md` chapters works from the command line:

```
node tools/docs-to-btx.mjs --in docs/other --base 1984 --out samples/other \
  --title "Mein Btx" --publisher "Mein Btx" --lang de --hyphenate \
  --extra docs/images/map.png=Landkarte
```

`--extra picture.png=Title` adds a picture page (a map, a timeline) to the Leitseite menu; in
`sites.mjs` the same is the `extras` list.

## The history site

`btx-history` ("Die Geschichte von Bildschirmtext", base 1977, the year of the Funkausstellung
presentation) is built from `docs/history/` and has more than the generic pipeline gives:

| Page | Content |
|---|---|
| `1977a` | Leitseite: title graphic (a television and "Btx" in mosaic cells), menu 1-7, `0` = Inhaltsverzeichnis |
| `19770011a`... | Die Kapitel (menu), Landkarte, Legende, Zeitleiste (Grafik), Bilder, five photo pages, Bildnachweis (4 pages) |
| `197701`-`197710` | The ten chapters, each with its Quellen pages |
| `197711`-`197713` | Personen, Orte (two small tables: role and coordinates), Zeitleiste (dated list lines in four periods) |

* The map is a picture (`docs/images/history/map.png`, Natural Earth data) converted by
  `core/imageimport.js` without dithering; the numbers 1-12 of the places are text cells in
  white on red over it, at the position `tools/history-graphics/projection.mjs` computes. The
  keys 1-12 on the map and on the legend page jump to the chapter of the place.
* The timeline graphic and the title are drawn as mosaic cells (`tools/history-graphics/cells.mjs`).
* The photos are converted like all pictures (best of three techniques), each with caption,
  author and license on the page and a Bildnachweis with license address and source, as the CC BY-SA
  licenses require; the conversion is named as a modification.
* `personen.md`, `orte.md` and `zeitleiste.md` are appended as chapters 11-13 (`appendix`); their
  tables that are too wide for 40 columns are rewritten by `transform` in `history-site.mjs`.
* A section of more than 26 pages (long source lists) is split, as a page id has one letter.

The source pictures are committed, so building and the tests need no network. To change the map
or the photos see `docs/images/history/README.md`; `npm run history:graphics` fetches the data
(Natural Earth, Wikimedia Commons; needs ImageMagick) and verifies license and SHA-256 first.
`SiteConfig` has the hooks that make this possible: `appendix`, `transform`, `chapterTitle`,
`extend` (more pages) and `homePage` (own Leitseite).

## Code

| File | Task |
|---|---|
| `tools/docs-to-btx.mjs` | command line |
| `tools/docs-to-btx/markdown.mjs` | the Markdown reader |
| `tools/docs-to-btx/wrap.mjs` | styled words, wrapping, German hyphenation |
| `tools/docs-to-btx/layout.mjs` | lists, tables, code to lines; pagination |
| `tools/docs-to-btx/build.mjs` | page numbers, menus, index, picture pages |
| `tools/docs-to-btx/pictures.mjs` | CEPT examples copied onto picture pages |
| `docs/images/format/examples.mjs` | the CEPT examples behind the pictures (PNGs and Btx pages) |
| `tools/docs-to-btx/output.mjs` | the files and the contact sheet |
| `tools/docs-to-btx/history-site.mjs` | Leitseite, map, timeline, photos and credits of the history site |
| `tools/history-graphics/` | map renderer, photo fetcher, mosaic canvas, places and image list |
| `tests/unit/docs-to-btx.test.js` | round trip of every page, links, up-to-date samples |
