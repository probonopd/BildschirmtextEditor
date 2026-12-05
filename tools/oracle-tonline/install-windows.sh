#!/bin/sh
# Copyright (c) 2026 Simon Peter
#
# SPDX-License-Identifier: BSD-2-Clause
#
# Installs Windows 3.11 (German, supplied by the user) unattended into .cache/oracle-tonline/c
# using headless DOSBox-X, then installs the T-Online Decoder (see fetch-decoder.sh) into it.
# Usage: install-windows.sh <Windows 3.11 archive (.7z/.zip) | folder with SETUP.EXE>
set -eu
die() { echo "install-windows: $*" >&2; exit 1; }
[ $# -eq 1 ] || die "usage: $0 <Windows 3.11 (German) .7z/.zip archive or extracted setup folder>"
HERE=$(cd "$(dirname "$0")" && pwd)
CACHE=$(cd "$HERE/../.." && pwd)/.cache/oracle-tonline
SRC=$CACHE/win311src
C=$CACHE/c
DEC=$CACHE/decoder
for t in dosbox-x Xvfb 7z; do command -v "$t" >/dev/null || die "$t not installed"; done
[ -f "$DEC/ONLINE.EXE" ] || die "decoder missing; run tools/oracle-tonline/fetch-decoder.sh first"
[ -e "$1" ] || die "$1 does not exist"
[ ! -e "$C/WINDOWS/WIN.COM" ] || die "$C already holds Windows; remove $CACHE to reinstall"

mkdir -p "$CACHE"
rm -rf "$SRC" "$C"
mkdir -p "$SRC" "$C"
if [ -d "$1" ]; then
  cp -R "$1"/. "$SRC"/
else
  7z x -y -o"$SRC" "$1" >/dev/null || die "extracting $1 failed"
fi
# Archives often wrap the files in one folder.
if [ -z "$(find "$SRC" -maxdepth 1 -iname setup.exe)" ]; then
  inner=$(find "$SRC" -maxdepth 2 -iname setup.exe | head -1)
  [ -n "$inner" ] || die "no SETUP.EXE found in $1"
  d=$(dirname "$inner")
  mv "$d" "$CACHE/win311src.tmp" && rm -rf "$SRC" && mv "$CACHE/win311src.tmp" "$SRC"
fi

# VGA, German, no accessories/games: smaller and faster; endopt=exit returns to DOS by itself.
cat > "$SRC/AUTO.SHH" <<'SHH'
[sysinfo]
showsysinfo=no
[configuration]
machine = ibm_compatible
display = vga
mouse = ps2mouse
keyboard = t4s0enha
language = deu
kblayout = gerdll
[windir]
c:\windows
[userinfo]
"Oracle"
[dontinstall]
accessories
readmes
games
screensavers
bitmaps
[options]
[endinstall]
configfiles = save
endopt      = exit
SHH

cat > "$CACHE/setup.conf" <<CONF
[sdl]
output=surface
[dosbox]
machine=svga_s3
memsize=16
quit warning=false
[cpu]
core=normal
cputype=486
cycles=max
[render]
scaler=none
[autoexec]
mount c $C
mount d $SRC
d:
setup /h:d:\\auto.shh
exit
CONF

# Own display from :70-:79; DOSBox-X needs an X server even though nothing is shown.
DISP=
for n in 70 71 72 73 74 75 76 77 78 79; do
  # A lock of a dead server is stale (a SIGKILLed Xvfb leaves it behind) and does not count.
  pid=$(cat "/tmp/.X$n-lock" 2>/dev/null || true)
  if [ -z "$pid" ] || ! kill -0 "$pid" 2>/dev/null; then DISP=:$n; break; fi
done
[ -n "$DISP" ] || die "no free X display in :70-:79"
Xvfb "$DISP" -screen 0 1024x768x24 -nolisten tcp >"$CACHE/xvfb-setup.log" 2>&1 &
XPID=$!
DPID=
cleanup() { [ -z "$DPID" ] || kill -9 "$DPID" 2>/dev/null || true; kill "$XPID" 2>/dev/null || true; }
trap cleanup EXIT INT TERM
sleep 2
kill -0 "$XPID" 2>/dev/null || die "Xvfb failed, see $CACHE/xvfb-setup.log"

echo "running unattended Windows setup on $DISP (a few minutes)"
DISPLAY=$DISP dosbox-x -conf "$CACHE/setup.conf" -nopromptfolder >"$CACHE/setup.log" 2>&1 &
DPID=$!
i=0
while kill -0 "$DPID" 2>/dev/null; do
  i=$((i + 1))
  [ "$i" -le 900 ] || die "setup did not finish in 30 minutes, see $CACHE/setup.log"
  sleep 2
done
DPID=

WIN=$(find "$C" -maxdepth 2 -ipath '*/windows/win.com' | head -1)
[ -n "$WIN" ] || die "setup finished but WINDOWS/WIN.COM is missing, see $CACHE/setup.log"

# The decoder reports "CTL3DV2.DLL not correctly installed" unless these live in the Windows
# system directory.
mkdir -p "$C/TONLINE"
cp "$DEC"/* "$C/TONLINE"/
SYS=$(dirname "$WIN")/SYSTEM
[ -d "$SYS" ] || die "$SYS missing"
for f in CTL3DV2.DLL COMPOBJ.DLL OLE2.DLL OLE2CONV.DLL OLE2DISP.DLL OLE2NLS.DLL OLE2PROX.DLL STORAGE.DLL TYPELIB.DLL STDOLE.TLB MFCOLEUI.DLL; do
  [ -f "$C/TONLINE/$f" ] || die "decoder file $f missing"
  mv "$C/TONLINE/$f" "$SYS"/
done
echo "installed: $WIN and $C/TONLINE"
