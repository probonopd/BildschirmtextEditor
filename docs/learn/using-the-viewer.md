# Using the viewer

The viewer shows a BTX page the way a decoder of the time drew it, and lets you look inside: which bytes made which cell, and what the decoder was thinking at every step. Open `index.html` through any static web server (for example `python3 -m http.server` in the repository root); there is no build step.

## Loading a page

- **Sample menu**: fetches a page of the [bildschirmtext](https://github.com/bildschirmtext/bildschirmtext) corpus from GitHub, at the commit pinned in `tools/fetch-corpus.sh`. The pages are fetched, not bundled, because the rights to their content are unclear. The sample is kept in the URL (`#sample=hist/12/25800/a`), so a link opens the same page. Any corpus path works there, not only the menu entries.
- **Open > Open files / drag and drop**: a single `.cept` is read as a raw byte stream. Select the files of a server page set together (`.cept`, `.meta`, `.pal`, `.inc`, `a.glob`) and they are assembled the way the server sends them: hide cursor, clear screen, palette, include, second clear screen, parallel mode, page content.
- **Btx offerings** (last group of the sample menu): the Btx course (`*1983#`) and the history of Bildschirmtext (`*1977#`) are complete projects that ship as `samples/<name>/<name>.project.json.gz`. Choosing one downloads it (about 1 MB), switches to Browse mode at its start page and keeps `#offering=btx-docs` or `#offering=btx-history` in the URL. Type digits, `#` and `*page#` as on a terminal. On the welcome page the keys 4 (course) and 5 (history) open them directly. The single-file build embeds both, so they work from `file://` too.
- **Overview and directories (`*0#`)**: the corpus page `*0#` names Anbieter (1), Schlagwoerter (2) and Sachgebiete (3) but has no pages behind them. The editor adds them as generated pages: `*01#` providers (our offerings first, in a highlighted block "New on Btx": course `*1983#`, history `*1977#`, quiz `*1985#`), `*02#` keywords A-Z (page titles of the corpus and our chapter titles), `*03#` subjects. They follow the interface language, work in View and Browse mode (clicks, 1200 bit/s, `*#` back, `#sample=virt/dir/01a` in the address) and can be typed anywhere; from inside our own offerings typing `*0#` leaves for the overview and `*#` returns. The welcome page (key 7) and the first entry of the Btx offerings group open `*0#`. The data comes from `data/corpus-index.json` (made by `node tools/corpus-index.mjs` from the pinned corpus) and `data/corpus-topics.json` (folder to subject). Pages from the corpus are only offered while GitHub can be reached (a probe at startup and on the browser's online event); offline, the samples menu and the welcome entry disappear and the directories list only our offerings. Key 4 on `*0#` (not drawn on the corpus page, but named at the bottom of `*01#`, `*02#` and `*03#`) opens `*04#`, the archive of the 958 pages that github.com/bildschirmtext/reconstructed_pages recovered from tapes (by provider, by keyword, all pages by file name; the pages are fetched on demand and hidden offline too).
- **Clicking through the pages**: in View and Browse mode, page numbers (`*1234#`, `*#`), menu entries whose number is a link and "weiter mit #" are clickable (hand cursor) on every page. On a page of the corpus a click does what the keys do on a decoder: the page id is resolved like the server does (longest page-id prefix that is a directory below `data/`, the rest is the file name, sub-page `a` if none), the page is fetched and shown, and the address changes to `#sample=...`. `*#` goes back; a page that does not exist shows "Seite nicht vorhanden" (English UI: "Page ... does not exist"). The list of existing pages comes from one GitHub tree request for the pinned commit, kept in memory and in the session storage. Browse mode walks the corpus the same way from the shown page, with the terminal header and input line; the "Transmission" list in the top bar sets the line speed (300 to 33600 bit/s, 1200 bit/s being the Btx line) or "instant". Pages opened from a local file have no server behind them: clicks on page numbers say so.
- **Typing like on a decoder**: in View mode (also in full screen) a digit chooses a menu entry at once, `*` starts a page number that `#` ends (the typed number shows at the bottom of the page), `#` alone goes on and `*#` goes back; Backspace and Esc correct the input.
- **Language of the Btx pages**: the welcome page, the demo page and the Btx offerings follow the interface language (German if the browser is German, English otherwise). Where an English offering does not exist yet, the German one is used. `#offering=btx-docs` and `#offering=btx-history` are the same in both languages.
- Without a hash or file the viewer shows a small demo page that was written for this project and works offline.
- **Save > Picture (PNG)** saves the picture at 960 x 720 (4:3, the dots of a real display were not square), **Save > Byte stream (.cept)** saves the byte stream, including the parts that were assembled from palette and include.

## The panels

Beside the page, the right side is one **inspector** with four tabs: **Bytes**, **Explain**, **Cell** and **Decoder**. They share the room, so the page can be large; the arrow keys, Home and End move between the tabs, and the browser remembers the tab you chose separately for View and Edit (View starts with Bytes, Edit with Cell). Under the page, View has the stepper; Edit hides it. Browse shows the page and the keypad only.

### Page

The 40 x 24 screen, drawn by the same renderer the tests compare against a reference decoder. Toggles above it:

- **Grid** shows the cell boundaries. Characters sit on a 12 x 10 dot cell; double-height and double-size characters cover neighbor cells.
- **Reveal** shows concealed text. Concealed characters were how pages hid answers or prices until the user pressed a key.
- **Cursor** shows the cursor if the page switched it on (pages usually hide it).
- **Flash** animates flashing text. Normal flash is 1 Hz, fast flash cycles through three phases twice a second.
- **Display** (Anzeige) chooses how the page is drawn: **Sharp** shows the exact pixels, **RGB monitor**, **Television (SCART)**, **Television (composite)**, **Television (antenna)** and **Tube monitor** draw it like a screen of the time, and the slider next to it sets how strongly. The effects are a curved glass with rounded corners, one scanline per source row whose beam is wider for bright pixels, a shadow mask, glow, afterglow of the phosphor, slight flicker and noise, a frame around the glass and, depending on the preset, the signal path: RGB over SCART is sharp, composite smears the color to the right (the color has less bandwidth than the brightness), antenna adds noise, an echo and sync jitter. View and Browse start with Television (composite) unless you chose another look; the choice is remembered in the browser. Editing (Edit mode) always shows the exact pixels, and the selector is disabled there. Hover highlights and the grid are not drawn on a bent picture. With a system setting for reduced motion the flicker, noise, jitter and afterglow are switched off; without WebGL a simpler look (scanlines, glow, vignette, no curvature) is drawn.

What it teaches: the screen is a grid of cells, not an image. A glance at the grid shows why borders and boxes are built from mosaic characters and why a line of text wastes the cell of its attribute.

### Bytes

Every token of the stream on its own line: byte offset, hex bytes, mnemonic (colored by category: cursor, character sets, attributes, color, DRCS, reset ...), name, parameters and a one-line explanation. Every byte is shown, also of long units such as DRCS definitions (8 bytes per line, continuation lines with their offset). Consecutive printable characters are grouped into a text run. Click a token's hex to edit the bytes in place; the page follows at once (see [the editor](using-the-editor.md)). Small orange badges are decoder notes: unusual situations such as a character that was ignored or a feature the decoder does not support. A character shown in italic green went to a set other than the primary set (a mosaic, a downloaded character or a G2 character), so it is not the letter it looks like. The language switch in the header changes the explanations between English and German.

What it teaches: a page is a program. The same byte can be text, a mosaic, or a custom character depending on which sets were loaded before it.

### Two-way linking

- Hover a cell on the page: the tokens that wrote its glyph (strong highlight) and set its attributes (weak highlight) light up in the byte list, which scrolls to them.
- Hover or click a token: the cells it wrote light up on the page. Tokens that act on a whole row, such as a full-row attribute, highlight the row.
- Click a cell or a token to keep it selected (cyan); hovering shows a temporary highlight (amber) on top.

What it teaches: where an attribute really comes from. In serial mode an attribute set far to the left, even on an earlier row of a stream, may be the reason a cell is red.

### Explain

The long explanation of the selected token from the catalog (`data/codes.json`), the clauses of the standards that define it, the number of cells it changed, and its bytes taken apart: hex, binary, character, and the role of each byte (for example the row and column bytes of a cursor address are the number plus 0x40).

### Cell

The hovered or selected cell: enlarged glyph, character set and code, all attributes with color swatches (color map index and RGB, transparent is marked with a checkerboard), and for each attribute the token that set it. "Changes here" marks cells where a serial attribute starts.

### Stepper and decoder state

The slider and the buttons execute the stream token by token: first, previous, play or pause, next, last. Dimmed rows in the byte list have not run yet; the highlighted row is the token that ran last. Play runs as fast as the bytes came over the line, at 300, 1200 (the Btx line, the default), 2400, 9600 or 33600 bit/s; with a start and a stop bit a byte is ten bits, so 1200 bit/s are 120 bytes per second. The byte list follows along, the bytes of the unit on the line light up one by one, so a long unit such as a DRCS definition visibly takes its time, and the unit takes effect on the screen when its last byte is in. Keys when no field has focus: Left and Right step by one token (Shift: ten), Home and End jump, Space plays.

The decoder state panel shows what the decoder remembers at this step:

- cursor position and whether the cursor is visible,
- **serial or parallel attributes**, the most confusing switch of the format: serial attributes occupy a cell and last to the end of the row, parallel attributes are stored in every cell,
- the sets G0 to G3 and which of them are invoked into the left (GL) and right (GR) half of the code table, plus the serial mosaic mode,
- the invoked color table, the parallel attribute record, and the 32-entry color map with the transparent entry marked,
- the four color tables of eight entries each,
- downloaded character sets (DRCS) as thumbnails.

What it teaches: stepping a page that starts with a palette and DRCS download shows the colors appearing in the color map, the character sets filling up, and only then the text that uses them.

## Full screen

In Browse mode the **Full screen** button (or the key **F**) shows the page alone on the whole screen, 4:3 on black like a television, with the chosen display look. The keyboard keeps working as on a decoder (digits, `*`, `#`), clicks on page numbers still hit the right spot although the picture is curved, and **Esc**, **F** or **F11** leaves full screen. A short hint fades out after the switch.

## Keyboard

The page area takes focus; arrow keys move the selected cell there. Everywhere else the arrow keys step the decoder, except in fields that use them themselves (sliders, selects). All controls have text labels and a visible focus outline.

## The window, status bar and shortcuts

The editor behaves like a desktop program: the window itself does not scroll (on narrow screens below 900 px it does), the top bar and the **status bar** at the bottom stay in place and each column scrolls on its own. The status bar shows, in one line, the mode, the name of the page (in a project its page number), the row and column of the cell under the pointer in View (the text cursor in Edit), the size of the stream with the time it takes at the chosen line speed, the line speed in Browse, and the zoom of the page. Error messages appear at its right end in red and vanish after a few seconds or at the next click.

| Keys | Action |
|---|---|
| Ctrl+O | Open files |
| Ctrl+S | Save the page (`.btxpage.json`) |
| Ctrl+Shift+S | Save the byte stream (`.cept`) |
| Ctrl+N | New page |
| Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z | Undo and redo (View: byte edits; Edit: the page) |
| F11 or F | Full screen (Browse and View) |
| Ctrl+0 | Page zoom back to the size that fits |
| F1 | This documentation |

The shortcuts are named in the Open and Save menus. They do not apply while a text field has the focus, and digits, `*` and `#` always belong to the page. **Ctrl and the mouse wheel** over the page zoom the page alone (not the browser window). A **right click** on the page opens a small menu: Copy, Paste and Select all in Edit (with the pencil tool the right button draws; hold Shift for the menu), Explain cell and Save as PNG in View, Back `*#` in Browse. **Esc** closes it.

The page and the inspector are separated by a divider that can be dragged (or focused and moved with the arrow keys, Shift for bigger steps, Home and End for the limits; a double click resets). Panels fold and unfold with a click on their title. Both, the widths and which panels are open, are remembered in the browser separately for Browse, View and Edit.

## Install and offline use

On the hosted site the editor can be installed as an app (the install button of the browser's address bar, or "Install" in its menu) and then opens in a window of its own. A service worker (`sw.js`) keeps the program files and the bundled Btx offerings, so the editor also starts without a network. It always asks the network first, so updates show at once while online; pages of the online corpus are kept for at most a week and never make the editor believe it is online. The single-file build (`npm run standalone`) has no service worker and needs none.

Before each deploy run `npm run stamp`: it writes a version (a hash over all files the worker keeps) and the file list into `sw.js`, so browsers install the new worker and drop the old cache. `npm run icons` redraws the app icons from the Btx logo.

## For developers

The panels live in `ui/`, one module each, and share a tiny observable store (`ui/state.js`). A panel reads the state, subscribes, and updates itself; editing tools can be added as further modules that write to the store without touching the viewer. `?corpus=<url>` points the sample loader at another copy of the corpus, for example the local `.cache/corpus` fetched by `tools/fetch-corpus.sh`.

## Language / Sprache

The whole interface, including the explanations of the bytes in the right-hand pane, exists in English and German. The editor picks German if the first matching language of the browser (`navigator.languages`) is German, otherwise English. The **Language** selector in the toolbar overrides this and is remembered in the browser. Switching reloads the editor; the open page or project, the mode and a loaded byte stream are carried over. Texts that come from the code catalog (`data/codes.json`) are shown in the same language. A German short guide is in [de/README.md](de/README.md).
