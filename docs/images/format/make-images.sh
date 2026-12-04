#!/bin/sh
#
# Copyright (c) 2026 Simon Peter
#
# SPDX-License-Identifier: BSD-2-Clause
#
# Regenerates the pictures used by docs/learn/format/*.md. Every picture is a CEPT byte
# stream run through our own decoder and renderer, so the pictures cannot disagree with
# the implementation. The examples themselves are in examples.mjs (the Btx version of the
# documentation shows them as real pages). Run from anywhere: sh docs/images/format/make-images.sh
set -e
root=$(cd "$(dirname "$0")/../../.." && pwd)
out="$root/docs/images/format"
r() { node "$root/tools/render-example.mjs" "$@"; }

node "$root/docs/images/format/make-images.mjs"

# 08 a real page of the bildschirmtext server project: page "0a" with its include (a custom
# character), clear-screen flag and publisher. Needs tools/fetch-corpus.sh; skipped without it.
corpus="$root/.cache/corpus/bildschirmtext/data"
if [ -d "$corpus/0" ]; then
  tmp=$(mktemp)
  node "$root/tools/oracle/mkstream.mjs" "$corpus/0/a" > "$tmp"
  r --out "$out/real-page.png" --scale 2 "$tmp"
  rm -f "$tmp"
fi
