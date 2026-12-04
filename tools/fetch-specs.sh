#!/bin/sh
#
# Copyright (c) 2026 Simon Peter
#
# SPDX-License-Identifier: BSD-2-Clause
#
# Downloads the reference documents into docs/specs/ and OCRs the scanned ones.
# They are not in git because their copyright forbids redistribution.
set -e
cd "$(dirname "$0")/../docs/specs" 2>/dev/null || { mkdir -p "$(dirname "$0")/../docs/specs"; cd "$(dirname "$0")/../docs/specs"; }

ETSI=https://www.etsi.org/deliver/etsi_i_ets/300001_300099
for u in 300072/01_60/ets_300072e01p.pdf 300072/01_40_47/ets_300072e01p_a1o.pdf \
         300073/01_60/ets_300073e01p.pdf 300074/01_60/ets_300074e01p.pdf \
         300075/01_60/ets_300075e01p.pdf 300076/03_60/ets_300076e03p.pdf; do
  [ -f "$(basename $u)" ] || curl -sSfLO "$ETSI/$u"
done
[ -f T-REC-T.101-198811.pdf ] || curl -sSfL -o T-REC-T.101-198811.pdf \
  'https://www.itu.int/rec/dologin_pub.asp?lang=e&id=T-REC-T.101-198811-S!!PDF-E&type=items'
# T.101 Annex C (Data Syntax II = CEPT T/CD 06-01), the main source of docs/cept-reference.md
[ -f ITU-T101-AnnexC-history.pdf ] || curl -sSfL -o ITU-T101-AnnexC-history.pdf \
  https://search.itu.int/history/HistoryDigitalCollectionDocLibrary/4.260.43.en.1045.pdf
[ -f "CEPT-Codes für BTX.md" ] || curl -sSfL -o "CEPT-Codes für BTX.md" \
  'https://raw.githubusercontent.com/bildschirmtext/bildschirmtext/master/doc/CEPT-Codes%20f%C3%BCr%20BTX.md'

for f in *.pdf; do
  [ -f "${f%.pdf}.txt" ] || pdftotext -layout "$f" "${f%.pdf}.txt"
done

# The ETSI PDFs are image scans without a text layer.
# OMP_THREAD_LIMIT=1: tesseract's own OpenMP threads oversubscribe the CPUs when
# several instances run in parallel (minutes per page instead of about a second).
export OMP_THREAD_LIMIT=1
for f in ets_300072e01p ets_300073e01p ets_300075e01p; do
  [ -f $f.ocr.txt ] && continue
  mkdir -p ocr/$f
  pdftoppm -r 300 -gray -png $f.pdf ocr/$f/p
  ls ocr/$f/p-*.png | xargs -P "$(nproc 2>/dev/null || sysctl -n hw.ncpu)" -n 1 \
    sh -c 'tesseract "$1" "${1%.png}" -l eng --psm 6 >/dev/null 2>&1' _
  cat $(ls ocr/$f/p-*.txt | sort -V) > $f.ocr.txt
done
