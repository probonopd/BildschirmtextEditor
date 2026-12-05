/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// Shared types of the core. The JavaScript files reference them via JSDoc, e.g.
//   /** @param {import('./types').Token} t */
// Keeping them in one .d.ts file gives readable type syntax without a build step.

/** Fields every token has: where it sits in the byte stream. */
export interface TokenPosition {
  /** Index of the first byte of the token in the stream. */
  offset: number;
  /** Number of bytes the token occupies. */
  length: number;
}

/**
 * A graphic byte (0x20-0x7F or 0xA0-0xFF) that will become a character on screen.
 * Which character set it comes from is decided by the terminal, not the tokenizer.
 */
export interface CharToken extends TokenPosition {
  kind: 'char';
  byte: number;
}

/** A single-byte C0 control function (0x00-0x1F, except ESC, RPT and US, which have parameters). */
export interface C0Token extends TokenPosition {
  kind: 'c0';
  code: number;
}

/** RPT (0x12): repeat the last character. The parameter byte 0x40-0x7F encodes the count 0-63. */
export interface RepeatToken extends TokenPosition {
  kind: 'repeat';
  count: number;
}

/**
 * A C1 control function: attributes such as colors, size, flash.
 * Sent as one byte 0x80-0x9F (8-bit form) or as ESC 0x40-0x5F (7-bit form).
 * `code` is always normalized to the 8-bit value.
 * Its meaning depends on whether the serial or the parallel C1 set is invoked.
 */
export interface C1Token extends TokenPosition {
  kind: 'c1';
  code: number;
  sevenBit: boolean;
}

/** Control Sequence Introducer: CSI params final, e.g. 9B 31 40 = color table 2. */
export interface CsiToken extends TokenPosition {
  kind: 'csi';
  /** Parameter bytes (0x30-0x3F) as sent. */
  paramBytes: number[];
  /** Parameters split at ';' (0x3B) and read as decimal numbers; empty groups become null. */
  params: (number | null)[];
  /** Intermediate bytes (0x20-0x2F), rare. */
  intermediates: number[];
  final: number;
  sevenBit: boolean;
}

/** A character set register G0-G3 is loaded with a set (ESC 0x28-0x2F ...). */
export interface DesignateToken extends TokenPosition {
  kind: 'designate';
  /** 0-3 for G0-G3. */
  register: number;
  set: CharsetId | 'unknown';
  /** For DRCS: 1 = first repertory (ESC 0x28-0x2B), 2 = second (ESC 0x2C-0x2F). */
  repertory?: number;
  final: number;
}

/** Locking shifts that need ESC: LS2, LS3 (into GL) and LS1R, LS2R, LS3R (into GR). */
export interface ShiftToken extends TokenPosition {
  kind: 'shift';
  /** Register 1-3 that is invoked. */
  register: number;
  /** Area the register is invoked into: GL = 0x20-0x7F, GR = 0xA0-0xFF. */
  area: 'GL' | 'GR';
}

/** ESC 0x22 0x40/0x41: invoke the serial or the parallel C1 set (switches attribute mode). */
export interface C1SelectToken extends TokenPosition {
  kind: 'c1select';
  mode: 'serial' | 'parallel';
}

/** ESC 0x23 0x20/0x21 Fe: attribute for the whole screen or the whole current row. */
export interface FullAttributeToken extends TokenPosition {
  kind: 'fullattr';
  scope: 'screen' | 'row';
  /** The parallel C1 function, normalized to 0x80-0x9F. */
  code: number;
}

/** Device control functions ESC 0x35-0x3F (recording, hard copy, display on/off). */
export interface DeviceToken extends TokenPosition {
  kind: 'device';
  final: number;
}

/** Any other syntactically complete ESC sequence. */
export interface EscToken extends TokenPosition {
  kind: 'esc';
  intermediates: number[];
  final: number;
}

/** US row col: Active Position Addressing, starts alphamosaic data. Row and column are 1-based. */
export interface ApaToken extends TokenPosition {
  kind: 'apa';
  row: number;
  col: number;
}

/** US 0x2F op [row]: resets and service break. */
export interface ResetToken extends TokenPosition {
  kind: 'reset';
  /** Operation byte 0x40-0x4F. */
  op: number;
  /** Row for a service break (op 0x40 or 0x45), 1-based. */
  row?: number;
}

/** US 0x2D [Y] [VC]: Define FORMAT (screen size, wraparound). */
export interface FormatToken extends TokenPosition {
  kind: 'format';
  /** Format byte 0x41-0x4F, absent means default (40 x 24). */
  y?: number;
  /** Explicit size for y = 0x4F. */
  columns?: number;
  rows?: number;
  /** false if VC = 0x71 (wraparound off). */
  wrap?: boolean;
}

/**
 * Any other unit introduced by US 0x20-0x3F: custom characters (0x23), colors (0x26),
 * timing (0x2E), TFI (0x20, 0x21), geometric, photographic, transparent data.
 * The payload runs until the next US and is interpreted by the terminal.
 */
export interface UnitToken extends TokenPosition {
  kind: 'unit';
  /** The byte after US. */
  vpce: number;
  /** Bytes after US and the VPCE byte, up to the next US. */
  payload: number[];
}

/** Bytes that decoders skip, with the reason. */
export interface IgnoredToken extends TokenPosition {
  kind: 'ignored';
  reason: 'after-unit' | 'truncated' | 'bad-parameter';
}

export type Token =
  | CharToken | C0Token | RepeatToken | C1Token | CsiToken
  | DesignateToken | ShiftToken | C1SelectToken | FullAttributeToken | DeviceToken | EscToken
  | ApaToken | ResetToken | FormatToken | UnitToken | IgnoredToken;

export type TokenKind = Token['kind'];

/** The character sets a terminal knows. */
export type CharsetId = 'primary' | 'mosaic2' | 'supplementary' | 'mosaic3' | 'drcs' | 'greek';

// ---------------------------------------------------------------------------------------
// Terminal state (core/terminal.js). Plain data only, so that it can be cloned with
// structuredClone for the stepper and compared in tests (docs/design/core.md, decision 2).

/** Character sizes. Double height/size cover the cell below the origin, width the one to the right. */
export type Size = 'normal' | 'dh' | 'dw' | 'ds';

/** Flash modes (ETS 300 072 P1 1.3.5). fast1-3 are the three phases of the 2 Hz flash. */
export type Flash = 'steady' | 'normal' | 'inverted' | 'reduced' | 'fast1' | 'fast2' | 'fast3';

/** Attributes stored for one cell. Colors are color map indexes 0-31; 8 means transparent. */
export interface Attributes {
  fg: number;
  bg: number;
  size: Size;
  flash: Flash;
  conceal: boolean;
  lined: boolean;
  invert: boolean;
  box: boolean;
  marked: boolean;
  protected: boolean;
}

export type AttributeClass = keyof Attributes;

/** What is drawn in a cell. Mosaic characters of the L set are normalized to their G1 or G0 form. */
export interface Glyph {
  set: CharsetId;
  /** Code 0x20-0x7F within the set. */
  code: number;
  /** Non-spacing diacritical mark from G2 (0x41-0x4F) combined with the base character. */
  diacritic?: number;
  /** For DRCS: which downloaded set, e.g. "1/40" = first repertory, final byte 0x40. */
  drcs?: string;
}

export interface Cell {
  glyph: Glyph;
  attr: Attributes;
  /** Attribute classes that have a marker (an attribute change) at this cell. */
  markers: AttributeClass[];
  /** Index of the token that wrote the glyph, -1 if none (cleared screen). */
  glyphToken: number;
  /** Index of the token that last set each attribute class here. */
  attrTokens: Partial<Record<AttributeClass, number>>;
}

/** A downloaded character (DRCS). pixels[y][x] is a color index (0/1 for 2-color DRCS). */
export interface DrcsGlyph {
  width: number;
  height: number;
  bits: number;
  pixels: number[][];
}

export interface DrcsSet {
  width: number;
  height: number;
  bits: number;
  /** Keyed by code 0x21-0x7E. */
  glyphs: Record<number, DrcsGlyph>;
}

/** RGB color, 8 bits per channel. */
export type Rgb = [number, number, number];

export interface TerminalState {
  rows: number;
  cols: number;
  wrap: boolean;
  /** cells[row][col], 0-based. */
  cells: Cell[][];
  /** Full-screen background (layer a), color map index. */
  screenBg: number;
  /** Full-row background per row, null = use screenBg. */
  rowBg: (number | null)[];

  cursor: { row: number; col: number; visible: boolean };
  /** Which C1 set is invoked. */
  mode: 'serial' | 'parallel';
  /** Attribute record used for writing in parallel mode. Travels with the cursor. */
  parallel: Attributes;
  /** For increment/decrement flash: -1, 0 or +1 and the current phase 1-3. */
  flashMove: number;
  flashPhase: number;

  /** Character set held by G0-G3. */
  g: CharsetId[];
  /** DRCS key per register when g[i] is 'drcs'. */
  gDrcs: (string | null)[];
  /** Register invoked into GL (0-3) and GR (1-3). */
  gl: number;
  gr: number;
  /** Pending single shift (2 or 3), 0 if none. */
  singleShift: number;
  /** Serial mosaic mode (L set), active until the end of the row. */
  lset: boolean;
  /** Hold mosaic and the last mosaic glyph in this row. */
  hold: boolean;
  heldGlyph: Glyph | null;
  /** Diacritic waiting for its base character. */
  pendingDiacritic: number;
  /** Last written glyph, for RPT. */
  lastGlyph: Glyph | null;

  /** Color map: 32 RGB entries; entry 8 is transparent. */
  colorMap: Rgb[];
  /** The four color tables, each 8 color map indexes. */
  cluts: number[][];
  /** Currently invoked color table 0-3. */
  clut: number;
  /** Lookup tables for 4- and 16-color DRCS: color map indexes. */
  dclut4: number[];
  dclut16: number[];
  /** Last Define COLOR header. */
  colorHeader: { target: 'map' | 'clut' | 'dclut'; unit: number; bits: number; rgb: boolean };

  /** Downloaded character sets keyed like Glyph.drcs. */
  drcs: Record<string, DrcsSet>;
  /** Last DRCS header. */
  drcsHeader: { key: string; width: number; height: number; bits: number; direct: boolean };

  /** Scrolling area rows (0-based, inclusive) or null. */
  scroll: { top: number; bottom: number } | null;
  implicitScroll: boolean;

  /** State saved by a service break, restored at the next US. */
  serviceBreak: Omit<TerminalState, 'cells' | 'serviceBreak'> | null;
}

/** What one token did, for the byte view, the stepper and the explanations. */
export interface TraceEntry {
  token: number;
  /** Cells whose glyph or attributes changed, as [row, col]. */
  cells: [number, number][];
  /** Notes about unusual handling, keys into data/codes.json-like explanations. */
  notes: string[];
}

/** Named deviations of real decoders from the spec (docs/design/core.md, decision 7). */
export interface TerminalOptions {
  /** XCept resets the parallel attributes to white on transparent at APA (the spec says the same via Table 2). */
  apaResetsParallel: boolean;
  /** Decoders return from a service break at any US, not only at US 2/15 4/15. */
  serviceBreakEndsAtUs: boolean;
}

// ---------------------------------------------------------------------------------------
// Editing (core/document.js, core/edit.js, core/encoder.js)

/** One cell of a document: what is shown, without stream history. */
export interface DocCell {
  glyph: Glyph;
  attr: Attributes;
}

/** Page metadata as used by the bildschirmtext server (.meta files). */
export interface PageMeta {
  /** Key typed by the user ('#', '0'-'99') -> target page id. */
  links: Record<string, string>;
  publisherName?: string;
  /** Color of the publisher name in the header row, 0-7. */
  publisherColor?: number;
  /** Clear the screen before showing the page (default true). */
  clearScreen?: boolean;
  /** Free text, not sent anywhere. */
  notes?: string;
}

/** An editable page: the screen as the user sees it, plus metadata. */
export interface PageDocument {
  rows: number;
  cols: number;
  cells: DocCell[][];
  screenBg: number;
  rowBg: (number | null)[];
  /** 32 entries; only 16-31 can be changed by a Btx page (Profile 1). */
  colorMap: Rgb[];
  dclut4: number[];
  dclut16: number[];
  drcs: Record<string, DrcsSet>;
  meta: PageMeta;
}

/** Edit operations. apply() returns the inverse operation, which gives undo for free. */
export type EditOp =
  | { type: 'cells'; changes: { row: number; col: number; glyph?: Glyph; attr?: Partial<Attributes> }[] }
  | { type: 'rowBg'; row: number; color: number | null }
  | { type: 'screenBg'; color: number }
  | { type: 'color'; index: number; rgb: Rgb }
  | { type: 'dclut'; table: 'dclut4' | 'dclut16'; entries: number[] }
  | { type: 'drcsGlyph'; key: string; code: number; glyph: DrcsGlyph | null }
  | { type: 'drcsFormat'; key: string; width: number; height: number; bits: number }
  | { type: 'meta'; patch: Partial<PageMeta> }
  | { type: 'batch'; ops: EditOp[] }
  | { type: 'replace'; doc: PageDocument };

/** Why the encoder emitted a token; shown in the byte view of generated pages. */
export interface Intent {
  why: string;
  row?: number;
  col?: number;
}

/** A problem that prevents or affects encoding, with a user-facing explanation key. */
export interface Problem {
  severity: 'error' | 'warning';
  code: string;
  message: string;
  row?: number;
  col?: number;
}

/** Anything the renderer can draw: a decoded terminal state or an edited document. */
export interface Displayable {
  rows: number;
  cols: number;
  cells: DocCell[][];
  screenBg: number;
  rowBg: (number | null)[];
  colorMap: Rgb[];
  dclut4: number[];
  dclut16: number[];
  drcs: Record<string, DrcsSet>;
  cursor?: { row: number; col: number; visible: boolean };
}

// ---------------------------------------------------------------------------------------
// Projects: several linked pages of one provider (core/project.js)

/** One page of a project, stored under its full page id such as "77771a". */
export interface ProjectPage {
  /** Name shown in the editor, in link maps and in generated index pages. */
  title: string;
  doc: PageDocument;
  /**
   * Set on pages core/autostructure.js generated (menus, index): role and key say which
   * generated page this is, sig the inputs it was built from, hash the document as built, so
   * a later run can tell "outdated" from "edited by the user" and never overwrites the latter.
   */
  auto?: { role: 'start' | 'group' | 'index'; key: string; sig: string; hash: string };
}

/** A provider's offering ("Angebot"): pages that share the provider's page number. */
export interface Project {
  format: 'btx-project';
  version: 1;
  name: string;
  /** The provider's page number, e.g. "7777"; every page id starts with it. */
  base: string;
  publisher: { name: string; /** 0-7 */ color: number };
  /** Page id shown first (the Leitseite). */
  start: string;
  pages: Record<string, ProjectPage>;
}

export interface ProjectIssue {
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
  /** Page id the issue belongs to, if any. */
  page?: string;
  /** Link key, for link issues. */
  key?: string;
}

export interface LinkEdge {
  from: string;
  to: string;
  key: string;
  /** True for the follow-up sub-page the server sends on '#' when no '#' link is set. */
  implicit: boolean;
  /** The target page is not part of the project. */
  broken: boolean;
}

export interface LinkNode {
  id: string;
  title: string;
  start: boolean;
  /** Reachable from the start page by following links. */
  reachable: boolean;
  /** Page of another provider (outside the base); not a project page. */
  external: boolean;
}

export interface LinkGraph {
  nodes: LinkNode[];
  edges: LinkEdge[];
}

/** One file of a bildschirmtext server data directory. */
export interface ServerFile {
  /** Relative path such as "data/7777/a.meta". */
  path: string;
  bytes: Uint8Array;
}
