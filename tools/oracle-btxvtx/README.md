# BTX/VTX Manager as a visual cross-check

"BTX/VTX Manager v1.2 fuer MS-DOS" (Drews EDV+Btx GmbH, Heidelberg, readme dated 08.07.91)
is a real 1991 DOS decoder. `render.mjs` runs it unattended in DOSBox-X and screenshots a raw
CEPT page. It is a second, independent decoder for eyeballing, NOT a pixel oracle: it draws
in EGA 640x350 with its own font and its own status lines (page number bottom left,
"Offline" bottom right), so pixels never match XCept (`tools/oracle/`) or our renderer.
Use it to see how an unrelated period decoder interprets a page (layout, colors, mosaics).

## Sources (nothing is redistributed)

Item: https://archive.org/details/BTXVTXManagerV1FrMS-DOS

| File | sha256 |
| --- | --- |
| https://archive.org/download/BTXVTXManagerV1FrMS-DOS/disk1.img | b37d0c90c27bb7574e04870309df13663f9279672289b42fcef7ac79593ef2e3 |
| https://archive.org/download/BTXVTXManagerV1FrMS-DOS/disk2.img | 7f774a414abb22481a12c1438f7eb31184e26a579cee2938b4905e19a01a5ede |

The software is copyrighted and lives only in `.cache/oracle-btxvtx/` (git-ignored). Only
scripts, checksums and links are in the repository.

## Requirements

curl, sha256sum, mtools (`mcopy`), Xvfb, DOSBox-X (tested 2025.02.01), xdotool,
ImageMagick (`import`, `convert`, `compare`), Node 22. Uses X displays :80-:89 only.

## Steps

    tools/oracle-btxvtx/fetch.sh
    node tools/oracle-btxvtx/render.mjs samples/btx-quiz/cept/1985a.cept out.png

`fetch.sh` downloads both disks, verifies the checksums (fails on mismatch) and extracts
disk1 (BTX.EXE, BTX.FNT, BGI drivers, sample BILDER\*.CPT and MAKRO\*.MAC) to
`.cache/oracle-btxvtx/c`. A render takes about 5 s.

## How a page is loaded

BTX.EXE starts offline. The program's macro language has `^L("file")` (load a raw CEPT file
as a page), so `render.mjs` copies the page to `BILDER\P1.CPT` and writes
`MAKRO\T1.MAC` as `^L("BILDER\P1.CPT")^W(20000)` (wait keeps the page up); DOSBox-X
runs `btx.exe makro\t1.mac`. Screenshots of the DOSBox-X window are polled until fewer than
400 pixels change for 1.5 s, then the window (exactly 640x350 with `-nogui`, no crop needed)
is saved as PNG.

## Limits

- EGA only. Alt+5 (VGA mode) had no effect; per LIESMICH the Super-VGA mode first needs the
  VGA card type chosen in the Darstellung menu, which is not automated.
- Own font and status lines, 640x350 with the 480x240 page inside; no pixel comparison.
- The DOSBox-X mouse pointer shows at the top left of the screenshot.
- The sample pages are raw streams without a setup preamble; features the 1991 decoder
  lacks (DRCS sizes, some palette tricks) will render differently or not at all.
