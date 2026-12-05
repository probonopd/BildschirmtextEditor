---
name: btx-period-pages
description: Make Bildschirmtext pages, offerings and Browse-mode transmission period-correct and fast at 1200 bit/s, and verify such changes (generator regeneration, clean-checkout tests, browser checks incl. the CRT display). Use when changing tools/docs-to-btx, ui/browse.js, core/encoder.js or the generated offerings in samples/.
---

# Period-correct Btx pages and transmission

## Ground truth first

- Before deciding "how did real Btx do it", look at the sources in the pinned corpus checkout
  `.cache/corpus/bildschirmtext/`:
  - `data/` - about 800 real pages (`.cept`, `.inc`, `.glob`, `.meta`, `.pal`). Scan them with a
    small Node script for byte patterns (for example `1B 23 21 5x` full-row vs `1B 23 20 5x`
    full-screen background) to see what was common, instead of guessing.
  - `server/neu-ulm.py` - how the server built the stream (`create_preamble`): the palette and
    the include (DRCS) were sent only when they differed from the previous page's
    (`last_filename_palette`, `last_filename_include`).
- The oracle decoder (`.cache/oracle`, `tools/compare.mjs`) decides decoder questions, not taste.

## Rules that keep pages authentic

- The terminal keeps DRCS, redefined colors, the screen background and full-row backgrounds
  across CS (0C). A page sent on top of the previous one must look like itself: `pageStream()`
  in `ui/browse.js` corrects leftovers, then sends only the definitions the decoder does not
  already hold.
- Rows 0 and 23 belong to the system (header with price, input line). Generated pages leave
  them empty, also without a row background; they then show the screen color, as on real pages.
  `core/project.js` reports anything in those rows as an issue.
- A background shared by most rows is set once as the screen color
  (`tools/docs-to-btx/backgrounds.mjs`); only differing rows get a full-row attribute.
  Each full-row background costs about 7 bytes (APA, color table, attribute).
- No modern things on Btx pages: no command lines, Node, npm, "Try it" sections
  (`period-filter.mjs`), no source-meta phrases in history prose, price only once per page,
  in the system header.

## Measure the 1200 bit/s wait

At 1200 bit/s a byte takes 1/120 s. Measure time to the first character instead of guessing:

```js
const bytes = pageStream(doc, prevState);           // ui/browse.js
const first = tokenize(bytes).find((t) => t.kind === 'char');
console.log((first.offset / 120).toFixed(2), 's');
```

Compare a first page (`prev = null`) with a following page (`prev` = decoded first page). The
invisible part before the first character should stay well under half a second between pages.

## Regenerate and verify

1. After changing the generator, rebuild every offering and the directory index:
   ```bash
   for s in btx-docs btx-docs-en btx-history btx-history-en btx-quiz btx-quiz-en; do node tools/docs-to-btx.mjs --site $s; done
   node tools/corpus-index.mjs
   ```
   The tests fail with "committed samples are up to date" when this was forgotten.
2. `npx tsc -p .` must print nothing; `npm test`, `node tools/i18n-lint.mjs` and
   `node tools/adblock-check.mjs` must be clean.
3. Commit, then check out that commit detached in the stable worktree
   `../BildschirmtextEditor-stable` and run tsc and `npm test` there: it catches files that
   exist only untracked in the working tree. Push only after that passes.

## Check in the browser

- Serve with `node tools/serve.mjs <port>` (no-cache). Open an offering with
  `#offering=btx-quiz`, switch modes with `document.getElementById('mode-browse').click()`.
- Test clicks on page links with every display preset, including the CRT ones
  ("Fernseher", "Röhrenmonitor"). The CRT view maps clicks through the bezel and curvature it
  draws with; the 2D fallback (no WebGL, as in headless browsers) draws without frame and
  curvature, so its `pointToPage` must use bezel 0 and curvature 0.
- Simulate offline by pointing the corpus at a dead address: `?corpus=http://localhost:9/`.
  The samples and the corpus parts of the directories must disappear; our offerings stay.
- Cursor: arrow by default, I-beam only where text can be typed, pointer over hotspots.
