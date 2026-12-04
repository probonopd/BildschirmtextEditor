# The documentation as Btx pages

The chapters of the guided tour are also available as a Bildschirmtext offering, so you can read
the explanation of the format the way a 1983 subscriber would have: on a 40 x 24 screen, in
colored text, with `*19835#` to jump to a chapter. The Markdown stays the source; the pages are
generated, and a test makes sure the generated files in `samples/btx-docs/` match the Markdown.

![All pages of the Btx-Lehrgang on one sheet](../images/btx-docs-overview.png)

## Regenerate

```
npm run docs:btx                          # every enabled site (takes about 15 seconds)
node tools/docs-to-btx.mjs --site btx-docs
```

Run it after you change a chapter in `docs/learn/format/` or an image it references, and commit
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
| `![alt](x.png)` | a "Grafik" page: the picture converted by `core/imageimport.js` |
| link to another chapter | the text followed by `*19835#`; other links are dropped |
| `[^n]` | `[n]` in cyan; the definitions go to the "Quellen" pages, URLs broken after `/`, `.`, `-`, `?`, `&`, `=` |

A picture is converted three ways (mosaic with adaptive colors and Atkinson dithering, 12 x 10 x 1
DRCS, 6 x 10 x 16 DRCS with merging) and the one with the best mix of error and size is kept; the
tool prints the choice per page. The caption is the alt text, at most three lines.

Characters Btx cannot show are replaced (arrows by `->`, curly quotes by plain ones, the rest as
in `core/text.js`) and listed when the tool runs.

The look follows the corpus pages of the Bundespost: dark blue page, brighter title bar with the
price (`0,00 DM`, prices were in Deutsche Mark), a hairline, white text, yellow headings and
keys, cyan secondary text, a blue hint bar with "Zurück: *#  Übersicht: 0  weiter mit #". The
frame comes from `core/templates.js`, the colors and texts from `tools/docs-to-btx/style.mjs`.
Navigation texts are German (`de`) or English (`en`) independent of the language of the content.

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

## Code

| File | Task |
|---|---|
| `tools/docs-to-btx.mjs` | command line |
| `tools/docs-to-btx/markdown.mjs` | the Markdown reader |
| `tools/docs-to-btx/wrap.mjs` | styled words, wrapping, German hyphenation |
| `tools/docs-to-btx/layout.mjs` | lists, tables, code to lines; pagination |
| `tools/docs-to-btx/build.mjs` | page numbers, menus, index, picture pages |
| `tools/docs-to-btx/output.mjs` | the files and the contact sheet |
| `tests/unit/docs-to-btx.test.js` | round trip of every page, links, up-to-date samples |
