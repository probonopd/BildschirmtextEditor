#!/bin/sh
#
# Copyright (c) 2026 Simon Peter
#
# SPDX-License-Identifier: BSD-2-Clause
#
# Builds the reference decoder (oracle): btx_decoder at a pinned commit plus our cept2ppm
# wrapper, into .cache/oracle/cept2ppm. Idempotent.
set -e
root=$(cd "$(dirname "$0")/../.." && pwd)
work="$root/.cache/oracle"
src="$work/btx_decoder"
commit=f18b5de7e7ed5aa117efceca2f8b08ca13d67ab1
cc=${CC:-cc}

mkdir -p "$work"
if [ ! -d "$src/.git" ] || [ "$(git -C "$src" rev-parse HEAD)" != "$commit" ]; then
  rm -rf "$src"
  mkdir -p "$src"
  git -C "$src" init -q
  git -C "$src" remote add origin https://github.com/bildschirmtext/btx_decoder.git
  git -C "$src" fetch -q --depth 1 origin "$commit"
  git -C "$src" checkout -q FETCH_HEAD
fi

obj="$work/obj"
rm -rf "$obj"
mkdir -p "$obj"
# The decoder is old C89-style code: it is compiled with -w (not ours to fix, and newer
# compilers reject implicit declarations by default) and separately from our file,
# which keeps -Wall -Werror.
for f in layer2 layer6 xfont rawfont; do
  $cc -O2 -w -Wno-implicit-function-declaration -I"$work" -c "$src/$f.c" -o "$obj/$f.o"
done
$cc -O2 -Wall -Wextra -Werror -I"$work" -c "$root/tools/oracle/cept2ppm.c" -o "$obj/cept2ppm.o"
$cc -o "$work/cept2ppm" "$obj"/*.o
echo "built $work/cept2ppm"
