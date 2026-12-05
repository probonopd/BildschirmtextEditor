# Oracle: T-Online Decoder 1.2 (Windows 3.11 in DOSBox-X)

A second reference decoder next to XCept (`tools/oracle/`): the T-Online Decoder 1.2 (FUN
Kommunikationssysteme / Drews, 1996), a real decoder of the time, written independently of
XCept. It runs in Windows 3.11 (German) inside DOSBox-X on a private headless X display, gets
a CEPT page over an emulated serial line from a fake modem + Btx center, and the page area is
cropped from a screenshot. Visual cross-check only (VGA 16 colors, scaled page area).

## Requirements

- Packages: `dosbox-x` (tested 2025.02.01), `xvfb`, `xdotool`, `imagemagick` (`import`),
  `p7zip-full` (`7z`), `curl`, Node 22.
- **Windows 3.11 (German) is not included and not linked: supply it yourself**, as an
  archive (.7z/.zip) or an extracted folder containing the flat setup files with `SETUP.EXE`
  (tested with an archive named "Microsoft Windows 3.11 [German].7z", sha256 starting
  `08fe7513aeebd33cd0c6`).
- The decoder is downloaded by `fetch-decoder.sh` (below).

## Steps

```sh
sh tools/oracle-tonline/fetch-decoder.sh                 # 110 files into .cache/oracle-tonline/decoder
sh tools/oracle-tonline/install-windows.sh ~/Downloads/"Microsoft Windows 3.11 [German].7z"
node tools/oracle-tonline/render.mjs samples/btx-quiz/cept/1985a.cept out.png [--keep] [--full]
```

`install-windows.sh` runs the unattended Windows setup (`setup /h:` with an `AUTO.SHH` it
writes) in headless DOSBox-X (a few minutes), checks that `C:\WINDOWS\WIN.COM` exists, copies the
decoder to `C:\TONLINE` and MOVES `CTL3DV2.DLL COMPOBJ.DLL OLE2*.DLL STORAGE.DLL TYPELIB.DLL
STDOLE.TLB MFCOLEUI.DLL` to `C:\WINDOWS\SYSTEM` (otherwise the decoder stops with "CTL3DV2.DLL
not correctly installed"). Everything lands in `.cache/oracle-tonline/` (git-ignored).

## Decoder download

`decoder.sha256` lists the 110 files with sha256; `fetch-decoder.sh` verifies each and fails
on a mismatch. Source: CD "PC Journal 1/1999", directory `T-ONLINE/DECODER.Z`, served per file
by `https://discmaster.textfiles.com/file/21706/PCJ0199CD2.iso/T-ONLINE/DECODER.Z/<NAME>`
(its "download all" link returns an error page). archive.org was searched (2026-12) and has no
item with this CD or decoder, so discmaster is the only source; if an archive.org item
appears, change `BASE` in the script.

## Legal note

The decoder and Windows are proprietary. Nothing of them is redistributed: the repository
holds scripts, docs and checksums only; downloads and the installed tree stay in `.cache/`.

## How the fake line works

DOSBox-X maps COM2 to a TCP client (`serial2=nullmodem server:127.0.0.1 port:<free port>
transparent:1`). `fake-modem.mjs <page.cept> <port> [log]` is that server. It answers every AT
command with OK; on a dial (`ATX4DP01910`) it sends `CONNECT 2400`, then after 1.5 s the page
bytes followed by `1F 58 41 11 1A` (cursor to row 24, cursor on, DCT; like the Neu-Ulm server,
the decoder accepts the page only after DCT). `+++` returns to command mode; a new dial while
online counts as a redial (the decoder hangs up by DTR, which the emulated line does not
pass). The modem must listen BEFORE DOSBox-X starts: its client connects once and never
retries. Log lines: `listening`, `AT command`, `page sent`.

## render.mjs

Picks a free display in :70-:79 (stale locks of killed servers are ignored) and a free port,
writes a per-run conf into `.cache/oracle-tonline/run-<pid>/`, starts Xvfb, the modem and
DOSBox-X, waits for Windows, then drives the decoder by keyboard: configuration wizard
(Tab, Return = manual, Return = modem, alt+t, Return, wait for the first AT command, 12 s,
Return, Return, shift+Tab Return = test connection), F4 (if asked for access data: space =
guest, Return, F4 again), waits for the second `page sent` plus 20 s, screenshots the DOSBox-X
window, crops, writes the PNG, and stops everything by PID. All waits have timeouts; on failure
the reason is printed and the run directory (with `failure.png`) is kept. One render takes
about 95 s. `ORACLE_TONLINE_C` overrides the C: tree.

Crop: the page area of the 640x497 window is x=35, y=111, 504x360 (blue client area of the
decoder's "T-Online" child window; 40 columns of 12.6 px, 24 rows of 15 px). Measured once on
a screenshot; `PAGE_RECT` in `render.mjs`.

## Known limits

- VGA 16 colors only; the decoder scales its character grid, so the output is 504x360, not the
  480x240 raster. Compare after rescaling, mostly for colors and glyph shapes.
- The configuration wizard runs at every start (saving `DBSERVER.INI` does not stop it), hence
  the keystroke sequence and the long run time.
- Mouse clicks do not work (DOSBox-X mouse capture); keyboard via `xdotool key --window` does.
  The Windows pointer and the text cursor are visible in the crop.
- Screenshot only the DOSBox-X window (no window manager: the root window keeps stale
  pixels). Never SIGTERM DOSBox-X while Windows runs (a Tk "Quit" dialog appears); the
  harness sets `quit warning=false` and kills by PID with SIGKILL.
- Blink and DRCS are not evaluated; one page per start.
