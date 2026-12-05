#!/bin/sh
# Copyright (c) 2026 Simon Peter
#
# SPDX-License-Identifier: BSD-2-Clause
#
# Downloads the 110 files of the T-Online Decoder 1.2 into .cache/oracle-tonline/decoder and
# verifies each against decoder.sha256. Nothing is stored in the repository.
set -eu
HERE=$(cd "$(dirname "$0")" && pwd)
DEST=${1:-"$HERE/../../.cache/oracle-tonline/decoder"}
# archive.org has no item with this CD (searched 2026-12); discmaster serves the files one by one
# because its "download all" link returns an error page.
BASE=https://discmaster.textfiles.com/file/21706/PCJ0199CD2.iso/T-ONLINE/DECODER.Z
mkdir -p "$DEST"
n=0
while read -r sum name; do
  f="$DEST/$name"
  if [ -f "$f" ] && [ "$(sha256sum "$f" | cut -d' ' -f1)" = "$sum" ]; then
    continue
  fi
  curl -fsS --retry 3 --max-time 120 -o "$f.part" "$BASE/$name" || { echo "download failed: $name" >&2; rm -f "$f.part"; exit 1; }
  got=$(sha256sum "$f.part" | cut -d' ' -f1)
  if [ "$got" != "$sum" ]; then
    echo "sha256 mismatch for $name: expected $sum, got $got" >&2
    rm -f "$f.part"
    exit 1
  fi
  mv "$f.part" "$f"
  n=$((n + 1))
done < "$HERE/decoder.sha256"
echo "decoder ready in $DEST ($n downloaded, $(wc -l < "$HERE/decoder.sha256") verified)"
