# 8. Pages and the server

[Previous: custom characters](07-drcs.md) | [Next: real decoders](09-real-decoders.md)

A CEPT byte stream is only the language. Someone has to store pages, send them on request, and
know which page comes next. This chapter shows how the
[bildschirmtext](https://github.com/bildschirmtext/bildschirmtext) server project (a modern
open-source Btx server, MIT license) does that, because the editor reads and writes its file
layout.

![Page 0a of the bildschirmtext server: an overview menu](../../images/format/real-page.png)

The page above is page `0a` of that project. Everything on it, including the umlaut in the title, comes
out of the files described below.

## The files of a page

A page set is a folder of small files. Pages with the same prefix share a folder; the file
name is the rest of the page id.

| File | Content |
|---|---|
| `<page>.cept` | The page body as a raw CEPT byte stream. No palette, no custom characters |
| `<page>.meta` | JSON: links, publisher name and color, clear-screen flag, which include and palette to use |
| `<name>.pal` | JSON color palette: `{"palette": ["#ff8800", ...], "start_color": 16}` |
| `<name>.inc` | A CEPT "include": custom characters (DRCS) and screen colors that several pages share |
| `a.glob` | JSON for the whole folder. It overrides the keys of every `.meta` next to it |

A `.meta` of the example page (`data/0/a.meta`):

```json
{
  "include": "a",
  "clear_screen": true,
  "links": { "6": "10401131", "7": "78", "8": "8", "9": "9" },
  "publisher_color": 7
}
```

and its `a.glob`:

```json
{ "publisher_name": "!BTX" }
```

| `.meta` key | Meaning |
|---|---|
| `links` | What the user's input leads to: a key (`0`-`9` or `#`) and the page it opens |
| `include` | Name of an `.inc` (or `.cept`) with the custom characters this page needs |
| `palette` | Name of a `.pal` to define as colors 16 and up |
| `clear_screen` | Send a clear-screen first |
| `cls2` | Clear the screen again after the include (for pages that must not show it) |
| `parallel_mode` | Switch to parallel attributes before the body (default: serial) |
| `publisher_name`, `publisher_color` | Text and color of the header in row 1 |

(There are more keys for input forms; the editor ignores them.)

## Page ids and sub-pages

A page id is a string of digits that ends in letters, for example `104900a`. The server walks
from the longest prefix: the longest start of the id that is a folder under `data/` is the folder,
the rest is the file. So `104900a` is `data/1049/00a.cept` and `0a` is `data/0/a.cept`.

The **last letter** is the **sub-page**. Pages are numbered `a`, `b`, `c` ...; long content (an article)
is spread over `a`, `b`, `c`. Pressing `#` alone moves on to the next sub-page: `a` to `b`
and so on. `*#` goes back, and going back across page
numbers skips to the `a` page of the previous one.

## Links and navigation

A user types a page number between `*` and `#`: `*104900#`. A number that ends in a digit gets
the sub-page `a` appended. Input is handled in row 24, which is why that row is special.

| Input | What happens |
|---|---|
| a key from `links` such as `6` (the input ends as soon as the typed text is a complete key) | Open the page that `links` names |
| `#` alone | The link named `#`, or the next sub-page |
| `*#` | Back in the page history |
| `*<digits>#` | Go to that page number |
| `*09#` | Hard reload: send palette and include again |
| `*00#` | Send the same page again |

`*` is the control code `13` (INI) and `#` is `1C` (TER) on the wire; the decoder sends them when
the user presses the keys, they are not part of any page.

## Row 1 and row 24: header and footer

A page body is allowed to use rows 2 to 23. The server writes rows 1 and 24 itself from the
metadata: row 1 has the publisher name in the publisher color (and a price field), row 24 has
the page number on the right and the cursor for input on the left. The server sends this
header-and-footer block **before the body and once more after it**, and it protects the rows
(`CSI 1 P`) so that the user's input cannot overwrite them.

In the picture at the top, rows 1 and 24 are empty: the page itself uses rows 3 to 23 (a
double-height title in rows 3-4, the input hint in row 23), and the real header and footer
are added by the server. The assembled stream that the editor builds in `core/io/serverpage.js`
leaves them out, and so does the oracle comparison.

## How the server assembles a page

For every request the server builds this stream (`create_page` in `server/neu-ulm.py`):

| Step | Bytes | When |
|---|---|---|
| 1 | `14` (cursor off) | always |
| 2 | `1F 2F 43` and `0C` | `clear_screen` (serial limited mode, clear screen) |
| 3 | `1F 26 20 1F 26 31 36 ...` | if `palette` is set: the `.pal` as a color unit |
| 4 | the `.inc` file | if `include` is set |
| 5 | `1F 2F 43` and `0C` | if `cls2` |
| 6 | header and footer | if there is a publisher name |
| 7 | `1B 22 41` | if `parallel_mode` |
| 8 | the page's `.cept` | always |
| 9 | `1F 2F 43`, header and footer again, `1F 58 41 11 1A` | end of page |

The last bytes put the cursor on row 24, column 1, switch it on and end the page. In step 4
the include is prefixed with `1F 41 41` when it does not start with `US` itself, because a palette unit must be
closed by another `US` (the "ignored until the next US" rule of chapter 2).

The server only sends the palette and the include when they changed since the last page: the
terminal keeps downloaded characters and colors across pages. The editor's `decode()` therefore
accepts an initial terminal state, so a page can be shown on top of what an earlier page loaded.

A tiny page set, assembled by `assembleServerPage` (without header and footer):

| File | Content |
|---|---|
| `1a.meta` | `{"clear_screen": true, "include": "a", "palette": "a", "links": {"#": "1b"}}` |
| `a.pal` | `{"palette": ["#ff8800"], "start_color": 16}` |
| `a.inc` | `1F 23 20 28 20 40 47 41  1F 23 21 30 2C 47 78 20` (a custom character, one row) |
| `1a.cept` | `1F 41 41 "Hi"` |

```
14                       cursor off
1F 2F 43  0C             serial limited mode, clear screen
1F 26 20                 color unit header
1F 26 31 36 74 64        entry 16 := #ff8800 (top 4 bits per component: F, 8, 0)
1F 23 20 28 20 40 47 41  include: DRCS header
1F 23 21 30 2C 47 78 20  include: pattern data
1F 41 41 48 69           page: APA and "Hi"
```

The assembled stream for the real page `0a` is 142 bytes of preamble plus include (1 + 3 + 1 + the
137 bytes of `a.inc`) followed by the 331-byte body. Try it:

```
sh tools/fetch-corpus.sh
node tools/ceptdump.mjs --page .cache/corpus/bildschirmtext/data/0/a
```

## How the editor uses this

- **Import**: read `<page>.cept` and `.meta`; take palette and include as needed; decode
  the assembled stream, so the viewer shows what a terminal would show.
- **Export**: write the same files back from an edited page, with the links as JSON.
- The byte stream is always CEPT. Everything in this chapter is bookkeeping around it.
