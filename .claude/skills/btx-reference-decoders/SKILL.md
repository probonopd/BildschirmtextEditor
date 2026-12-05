---
name: btx-reference-decoders
description: Check how real decoders render a CEPT page - XCept (pixel oracle), T-Online Decoder 1.2 under Windows 3.11 and BTX/VTX-Manager 1.2 under DOS in DOSBox-X - and decide rendering questions. Use when a rendering detail of core/ or ui/ is in doubt, when a page "looks wrong", or when comparing our output with period decoders.
---

# Reference decoders for rendering questions

## The decoders

| Decoder | Harness | Time/page | Use |
| --- | --- | --- | --- |
| XCept (1995) | `tools/compare.mjs`, `tools/oracle/` | fast | pixel oracle for the whole corpus |
| T-Online Decoder 1.2 (FUN/Drews 1996), Win 3.11 | `tools/oracle-tonline/` | ~95 s | visual check, VGA 16 colors, 504x360 |
| BTX/VTX-Manager 1.2 DOS (Drews 1991) | `tools/oracle-btxvtx/` | ~5 s | visual check, EGA 640x350, own font |

Setup, sources (archive.org / discmaster links, sha256) and limits are in each harness's
README.md. Never commit or link the vintage software itself; Windows 3.11 is user-supplied
(~/Downloads), never linked. Everything installed lives in git-ignored `.cache/`.

## Policy: who is right

- Spec (ETS 300 072) over XCept, but ONLY where the spec is unambiguous. Where the spec is
  silent or vague, do NOT change our rendering, even if the period decoders disagree with
  XCept; report the finding instead.
- The two period decoders may share Drews lineage: their agreement is not two independent
  votes.
- Known open case: double height in the TOP row. Ours and XCept draw it double and cover
  row 2; both period decoders draw it normal height and keep row 2. The spec only says double
  height/size "cannot be used on adjacent rows" (an author rule), so we keep our behavior.
  In the middle of the page all four decoders agree (row below is hidden).

## Workflow for a question

1. Write minimal test pages (raw .cept, few bytes) that isolate the feature, e.g. one page
   per variant; keep them in the scratchpad, not in samples/.
2. Render with all decoders: our PNG via the app or tools, XCept via tools/compare.mjs,
   then btxvtx (fast) first, T-Online only when needed (slow).
3. Put results side by side (ImageMagick `montage`) and look at them.
4. Decide by the policy above; record the evidence in the report or commit message.

## Pitfalls

- A page sent over the fake line must end with `1F 58 41 11 1A` (cursor to row 24, cursor on,
  DCT), like the Neu-Ulm server; without DCT the T-Online decoder waits forever.
- The T-Online decoder dials `ATX4DP01910`, not plain `ATD`; it hangs up by DTR, which the
  emulated line does not pass, so a redial while online counts as a hang-up.
- The modem must listen before DOSBox-X starts (its client connects once).
- Kill helpers by PID (`ps -eo pid,args | awk ...`), never `pkill -f <script>`: the pattern
  matches the calling shell and kills it.
- DOSBox-X: set `quit warning=false` and SIGKILL by PID (SIGTERM opens a Tk dialog); mouse
  clicks do not reach Windows, drive it with `xdotool key --window`; screenshot the window id,
  not the root window.
- The T-Online configuration wizard runs at every start; the harness drives it each time.
