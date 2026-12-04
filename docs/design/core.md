# Core design: bytes, screen and document

This document explains the hardest part of the editor and how the core is built to handle it.
Read [architecture.md](../architecture.md) first for the overall picture.

## What is hard

Drawing a BTX page is not the hard part. A decoder is a long but straightforward state
machine, and the spec ([cept-reference.md](../cept-reference.md)) says what each byte does.

The hard part is that this editor has to move freely in **both directions** between three
representations of the same page, and keep them consistent while the user edits:

```
   bytes  ----decode---->  screen  ----adopt---->  document
 (CEPT stream)          (what you see)          (what you edit)
   ^                                                  |
   +-------------------------encode-------------------+
```

1. **bytes**: the CEPT stream, as stored in `.cept` files and sent to a decoder.
2. **screen**: what a decoder shows after executing the bytes: 24 x 40 cells, each with a
   character and fully resolved attributes, plus the color table and custom characters.
3. **document**: what the user edits: the screen content plus things a screen does not have,
   such as links to other pages and metadata.

Each direction has its own trap:

- **decode** must match what real decoders did, including where the spec is vague and
  where decoders disagreed. The spec leaves gaps (see section 7.2 of the reference).
- **encode** must produce bytes that a 1980s decoder turns back into exactly the screen
  the user drew. The same screen can be produced by countless byte streams, and many
  streams are wrong in subtle ways: a serial attribute takes up a cell, a double-height
  character hides the cell below it, a color must be in the color table before it is used,
  only 94 custom characters fit into one set.
- **learning features** need to know, for every cell, which bytes made it look like this,
  and for every byte, why it is there. That link must survive editing and re-encoding.

If these three representations are built as separate pieces of code, they drift apart:
the encoder writes something the decoder reads differently, the byte view explains a code
in a way the renderer does not draw. The design below exists to make that impossible.

## Decisions

### 1. One terminal model, used by both decoder and encoder

There is exactly one implementation of "what does this token do to the terminal":
`core/terminal.js`. The decoder feeds it tokens from a byte stream. The encoder feeds it
the tokens it is about to emit and checks the effect before committing to them.

So the encoder does not need its own idea of decoder behavior. It asks the terminal.
When we fix or extend the terminal model, the encoder follows automatically.

### 2. Terminal state is plain data, the step function is separate

```js
const state = createState(options);   // plain object, no classes, no hidden fields
step(state, token, trace);           // mutates state, records what happened
const copy = cloneState(state);      // structuredClone, cheap (a few KB)
```

Plain data makes these features nearly free:

- **stepper**: keep a snapshot every N tokens; to show the state at token k, clone the
  nearest snapshot and step forward.
- **tests**: compare states with deep equality; store expected states as JSON.
- **encoder search**: clone the state, try a candidate token sequence, compare, discard.

### 3. The screen is the contract

A `Screen` holds every cell with its **resolved** attributes: no cell depends on what came
before it in the stream. Serial attributes, the "set at" rules, double size, conceal and
the current color table are all resolved by the decoder into each cell.

Two pages are "the same page" exactly when their screens are equal (`screenEquals`).
This one definition is used everywhere:

- the decoder's output is a screen;
- the document is built from a screen and turns back into one;
- the encoder's correctness is defined as `screenEquals(decode(encode(doc)), doc.screen)`;
- oracle tests compare screens (and their rendered pixels).

### 4. The round-trip invariant is enforced, not hoped for

The encoder ends every run by decoding its own output and comparing screens. On a
mismatch it throws, naming the first differing cell. It never returns bytes it has not
verified. Property tests generate random documents and corpus pages and check the
invariant on every run.

### 5. The encoder works in stages

1. **validate**: check the document against what the hardware can do (at most 32 colors
   in the color table, at most 94 custom characters per set, double-size characters must not
   cross the bottom row or overlap protected cells). Problems are reported to the user with
   an explanation, not silently "fixed".
2. **allocate**: assign color table entries and custom character codes.
3. **preamble**: emit format, reset, color definitions and custom characters.
4. **rows**: walk the screen and emit positioning, attribute changes and characters. For
   each cell it computes the cheapest token sequence that brings the simulated terminal into
   the required state, using the terminal itself to evaluate candidates.
5. **verify**: decode and compare (decision 4).

Every token the encoder emits carries an **intent**: a short machine-readable reason
(`{why: 'set-fg', row: 5, col: 3}`) that the byte view turns into a sentence. Pages
generated by the editor therefore explain themselves.

### 6. Every token knows where it came from, every cell knows what made it

- A token records its byte offset and length in the stream.
- The trace records, per token, the cells it wrote and the state fields it changed.
- The screen keeps a provenance map: for each cell, the index of the token that wrote its
  character and of the tokens that set its attributes.

That is all the byte view, the two-way highlighting and the stepper need.

### 7. Quirks are named options, never hidden

Where real decoders behaved differently from the spec or from each other, the terminal takes
a named option (for example `apaResetsParallelAttributes`, which XCept does). Each quirk:

- has a name and a comment saying which decoder does it and where that was observed;
- defaults to the spec behavior unless the spec is silent;
- is covered by a test that runs both settings.

Decoder profiles (`spec`, `xcept`, later `pc-online`) are just named sets of these options.
This keeps disagreements visible, which is itself something worth teaching.

### 8. Two editing levels

- **Visual editing**: the document is authoritative. Edits change cells; the bytes are
  regenerated by the encoder.
- **Stream editing**: the bytes are authoritative. The user edits tokens; the page is
  decoded again after every change.

Switching from stream to visual editing adopts the decoded screen as the document, which
means the next encode writes the bytes in the encoder's own way. The UI says so before it
happens. This is honest about a real property of the format: many byte streams, one screen.

## Layers of the core

| Layer | File | Knows about |
|---|---|---|
| Lexical | `tokenizer.js` | Byte syntax only: how long each control sequence is, where a block ends. No attributes, no character sets. |
| Semantic | `terminal.js` | What each token does: cursor, character sets, attributes, color table, custom characters. |
| Result | `screen.js` | Resolved cells, equality, provenance. |
| Pixels | `render.js` | Screen -> RGBA. Knows glyphs and colors, nothing about bytes. |
| Editing | `document.js`, `edit.js` | Cells plus links and metadata; edit operations with inverses. |
| Writing | `encoder.js` | Document -> verified bytes with intents. |
| Words | `catalog.js` | Names, explanations and spec references for every token kind. |

Each layer depends only on the layers above it in this table.

## Why the tokenizer is separate

Splitting bytes into tokens needs a little state of its own: after a custom-character or
color block, the stream stays in that block until the next `US` byte, and anything else in
between is ignored by decoders (XCept: "Any remaining data (errors) after all other VPDE's
has to be skipped"). Text output only resumes after a positioning command (`US row col`) or
a reset (`US 2/15 ...`).

Keeping this in a separate tokenizer means:

- the byte view can show a page that the terminal cannot understand, token by token;
- ignored bytes become visible tokens of kind `ignored`, with an explanation of why the
  decoder skips them, instead of silently vanishing;
- the terminal only ever sees well-formed tokens.

The tokenizer deliberately does not combine accents with letters or decide which character
set a byte belongs to. That depends on terminal state (which set is invoked where), so it is
the terminal's job.
