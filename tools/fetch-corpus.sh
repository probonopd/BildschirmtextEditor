#!/bin/sh
#
# Copyright (c) 2026 Simon Peter
#
# SPDX-License-Identifier: BSD-2-Clause
#
# Fetches the page corpus into .cache/corpus/ at pinned commits (shallow). Idempotent.
# The pages are not in git: they are third-party data and large; the pin keeps oracle
# comparisons reproducible.
set -e
root=$(cd "$(dirname "$0")/.." && pwd)
dest="$root/.cache/corpus"
mkdir -p "$dest"

# fetch <name> <url> <commit>
fetch() {
  dir="$dest/$1"
  if [ -d "$dir/.git" ] && [ "$(git -C "$dir" rev-parse HEAD)" = "$3" ]; then
    echo "$1: up to date"
    return 0
  fi
  rm -rf "$dir"
  mkdir -p "$dir"
  git -C "$dir" init -q
  git -C "$dir" remote add origin "$2"
  # Fetching a single commit by hash works on GitHub and keeps the clone shallow.
  git -C "$dir" fetch -q --depth 1 origin "$3"
  git -C "$dir" checkout -q FETCH_HEAD
  echo "$1: fetched $3"
}

fetch bildschirmtext https://github.com/bildschirmtext/bildschirmtext.git f1dcc8dd6a8bd282a9a7e42b1c8f16de55a60e65
fetch reconstructed_pages https://github.com/bildschirmtext/reconstructed_pages.git 3fcfaac03e5353e559648c62f43784bba6a58f64
