#!/bin/sh
#
# Copyright (c) 2026 Simon Peter
#
# SPDX-License-Identifier: BSD-2-Clause
#
# Downloads the two BTX/VTX Manager disk images from archive.org into
# .cache/oracle-btxvtx/disks, verifies their checksums and extracts disk1 into
# .cache/oracle-btxvtx/c. Idempotent. The vintage software is never stored in git.
set -eu
root=$(cd "$(dirname "$0")/../.." && pwd)
cache="$root/.cache/oracle-btxvtx"
base=https://archive.org/download/BTXVTXManagerV1FrMS-DOS
sum1=b37d0c90c27bb7574e04870309df13663f9279672289b42fcef7ac79593ef2e3
sum2=7f774a414abb22481a12c1438f7eb31184e26a579cee2938b4905e19a01a5ede

for tool in curl sha256sum mcopy; do
  command -v "$tool" >/dev/null 2>&1 || { echo "fetch.sh: missing tool: $tool" >&2; exit 1; }
done
mkdir -p "$cache/disks"

# get <file> <sha256>
get() {
  f="$cache/disks/$1"
  if [ ! -f "$f" ] || [ "$(sha256sum "$f" | cut -d' ' -f1)" != "$2" ]; then
    rm -f "$f"
    curl -fsSL --retry 3 -o "$f" "$base/$1"
  fi
  # A mismatch after a fresh download means archive.org changed the item: stop, do not guess.
  [ "$(sha256sum "$f" | cut -d' ' -f1)" = "$2" ] || { echo "fetch.sh: checksum mismatch for $1" >&2; exit 1; }
  echo "$1: ok"
}

get disk1.img "$sum1"
get disk2.img "$sum2"

if [ ! -f "$cache/c/BTX.EXE" ]; then
  rm -rf "$cache/c"
  mkdir -p "$cache/c"
  # -n: never prompt on name clashes inside the image.
  mcopy -s -n -i "$cache/disks/disk1.img" ::/ "$cache/c/"
fi
[ -f "$cache/c/BTX.EXE" ] || { echo "fetch.sh: BTX.EXE missing after extraction" >&2; exit 1; }
echo "extracted: $cache/c"
