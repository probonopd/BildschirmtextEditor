/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * The active glyph font. Everything else imports glyphs from here, never from
 * glyphs-xcept.js directly: a better font (for example one captured from a real
 * terminal, as shown by a FOSDEM 2025 speaker) can then replace the XCept one by
 * changing this single line.
 *
 * @typedef {number[][]} GlyphSet 96 glyphs (code 0x20-0x7F), each 10 rows of 12-bit masks, bit 11 = leftmost
 * @typedef {{primary: GlyphSet, mosaic2: GlyphSet, supplementary: GlyphSet, mosaic3: GlyphSet}} GlyphFont
 */
export { glyphs, glyphWidth, glyphHeight } from './glyphs-xcept.js';
