/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The CEPT terminal model: what each token does to the screen.
 *
 * This is the single implementation of decoder behavior. The decoder feeds it tokens from
 * a byte stream; the encoder feeds it candidate tokens to check their effect
 * (docs/design/core.md, decision 1). The state is plain data so that it can be cloned and
 * compared (decision 2).
 *
 * Section numbers in comments refer to docs/cept-reference.md.
 *
 * The attribute model in one paragraph (reference 3.2, 3.2.1): the terminal has an
 * attribute memory with one attribute record per cell, plus markers that note where an
 * attribute changes. Serial controls occupy a cell, set a marker there and change the
 * attribute from that cell to the right, up to the next marker of the same kind ("set-at").
 * Parallel controls change a record that travels with the cursor; every character written
 * in parallel mode copies that record into its cell and sets markers there, so later serial
 * controls stop at it. Writing a character in serial mode never changes attributes.
 */

/** @typedef {import('./types').Token} Token */
/** @typedef {import('./types').TerminalState} TerminalState */
/** @typedef {import('./types').TerminalOptions} TerminalOptions */
/** @typedef {import('./types').Attributes} Attributes */
/** @typedef {import('./types').AttributeClass} AttributeClass */
/** @typedef {import('./types').Cell} Cell */
/** @typedef {import('./types').Glyph} Glyph */
/** @typedef {import('./types').TraceEntry} TraceEntry */
/** @typedef {import('./types').Rgb} Rgb */
/** @typedef {import('./types').CharsetId} CharsetId */

/** Color map index that means "transparent" (reference 5.2). */
export const TRANSPARENT = 8;
/** Color map index of white in the first color table. */
export const WHITE = 7;
export const BLACK = 0;

/** @type {AttributeClass[]} */
export const ATTRIBUTE_CLASSES = ['fg', 'bg', 'size', 'flash', 'conceal', 'lined', 'invert', 'box', 'marked', 'protected'];

/** Spec behavior where the spec is clear; where it is silent we follow XCept. */
/** @type {TerminalOptions} */
export const DEFAULT_OPTIONS = {
  apaResetsParallel: true,
  serviceBreakEndsAtUs: true,
};

/** @returns {Attributes} Default attributes (reference 5.2, Table 3). */
export function defaultAttributes() {
  return {
    fg: WHITE,
    bg: TRANSPARENT,
    size: 'normal',
    flash: 'steady',
    conceal: false,
    lined: false,
    invert: false,
    box: false,
    marked: false,
    protected: false,
  };
}

/** @returns {Glyph} */
export function spaceGlyph() {
  return { set: 'primary', code: 0x20 };
}

/** @returns {Cell} */
function blankCell() {
  return { glyph: spaceGlyph(), attr: defaultAttributes(), markers: [], glyphToken: -1, attrTokens: {} };
}

/**
 * Default color map (reference 5.2, Table 4). Half intensity is 31/63 of full scale in the
 * spec's 6-bit table; we use 127 so it renders as a clean mid level.
 *
 * @returns {Rgb[]}
 */
export function defaultColorMap() {
  const F = 255;
  const H = 127;
  /** @type {Rgb[]} */
  const full = [[0, 0, 0], [F, 0, 0], [0, F, 0], [F, F, 0], [0, 0, F], [F, 0, F], [0, F, F], [F, F, F]];
  /** @type {Rgb[]} */
  const half = [[0, 0, 0], [H, 0, 0], [0, H, 0], [H, H, 0], [0, 0, H], [H, 0, H], [0, H, H], [H, H, H]];
  return [...full, ...half, ...full, ...full].map((c) => /** @type {Rgb} */ ([...c]));
}

/** @returns {number[][]} Default color tables: table n entry k = color map 8n+k (reference 5.2). */
function defaultCluts() {
  return [0, 1, 2, 3].map((n) => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => n * 8 + k));
}

/**
 * A fresh terminal as at session start (reference 6.2).
 *
 * @returns {TerminalState}
 */
export function createState() {
  const rows = 24;
  const cols = 40;
  return {
    rows,
    cols,
    wrap: true,
    cells: makeCells(rows, cols),
    screenBg: BLACK,
    rowBg: new Array(rows).fill(null),
    cursor: { row: 0, col: 0, visible: false },
    mode: 'serial',
    parallel: defaultAttributes(),
    flashMove: 0,
    flashPhase: 1,
    g: ['primary', 'mosaic2', 'supplementary', 'mosaic3'],
    gDrcs: [null, null, null, null],
    gl: 0,
    gr: 2,
    singleShift: 0,
    lset: false,
    hold: false,
    heldGlyph: null,
    pendingDiacritic: 0,
    lastGlyph: null,
    colorMap: defaultColorMap(),
    cluts: defaultCluts(),
    clut: 0,
    dclut4: [0, 1, 2, 3],
    // Profile 1 only allows redefining color map entries 16-31, so the default lookup table
    // for 16-color DRCS points there (reference 3.9.6).
    dclut16: Array.from({ length: 16 }, (_, i) => 16 + i),
    colorHeader: { target: 'map', unit: 0, bits: 4, rgb: true },
    drcs: {},
    drcsHeader: { key: '1/40', width: 12, height: 10, bits: 1, direct: true },
    scroll: null,
    implicitScroll: true,
    serviceBreak: null,
  };
}

/**
 * @param {number} rows
 * @param {number} cols
 * @returns {Cell[][]}
 */
function makeCells(rows, cols) {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, blankCell));
}

/**
 * @param {TerminalState} state
 * @returns {TerminalState}
 */
export function cloneState(state) {
  return structuredClone(state);
}

/**
 * Execute one token.
 *
 * @param {TerminalState} s
 * @param {Token} t
 * @param {number} index position of the token in its token list (for provenance)
 * @param {TerminalOptions} [options]
 * @returns {TraceEntry}
 */
export function step(s, t, index, options = DEFAULT_OPTIONS) {
  /** @type {TraceEntry} */
  const trace = { token: index, cells: [], notes: [] };
  const ctx = { s, index, trace, options };

  // A service break lasts for one unit: the next US ends it (reference 3.9.2). Every US
  // starts an apa, reset, format or unit token, so those token kinds mark the boundary.
  if (s.serviceBreak && options.serviceBreakEndsAtUs && startsWithUs(t) && !(t.kind === 'reset' && t.op === 0x4f)) {
    endServiceBreak(s);
    trace.notes.push('service-break-ended');
  }

  switch (t.kind) {
    case 'char':
      receiveGraphic(ctx, t.byte);
      break;
    case 'repeat':
      if (s.lastGlyph) {
        const glyph = s.lastGlyph;
        for (let k = 0; k < t.count; k++) {
          writeGlyph(ctx, glyph);
        }
      } else {
        trace.notes.push('repeat-without-character');
      }
      break;
    case 'c0':
      c0(ctx, t.code);
      break;
    case 'c1':
      if (s.mode === 'serial') {
        serialC1(ctx, t.code);
      } else {
        parallelC1(ctx, t.code);
      }
      break;
    case 'csi':
      csi(ctx, t);
      break;
    case 'designate':
      if (t.set !== 'unknown') {
        s.g[t.register] = t.set;
        s.gDrcs[t.register] = t.set === 'drcs' ? `${t.repertory ?? 1}/${t.final.toString(16)}` : null;
      } else {
        trace.notes.push('unknown-set');
      }
      break;
    case 'shift':
      if (t.area === 'GL') {
        s.gl = t.register;
        s.lset = false;
      } else {
        s.gr = t.register;
      }
      break;
    case 'c1select':
      s.mode = t.mode;
      // Invoking the parallel set ends serial mosaic mode (reference 2.5).
      if (t.mode === 'parallel') {
        s.lset = false;
      }
      break;
    case 'fullattr':
      fullAttribute(ctx, t.scope, t.code);
      break;
    case 'apa':
      moveTo(s, t.row - 1, t.col - 1);
      if (options.apaResetsParallel) {
        s.parallel = defaultAttributes();
      }
      newRowState(s);
      break;
    case 'reset':
      reset(ctx, t.op, t.row);
      break;
    case 'format':
      format(ctx, t);
      break;
    case 'unit':
      unit(ctx, t.vpce, t.payload);
      break;
    case 'device':
    case 'esc':
    case 'ignored':
      break;
  }
  return trace;
}

/**
 * @param {Token} t
 * @returns {boolean}
 */
function startsWithUs(t) {
  return t.kind === 'apa' || t.kind === 'reset' || t.kind === 'format' || t.kind === 'unit';
}

/**
 * @typedef {object} Context
 * @property {TerminalState} s
 * @property {number} index
 * @property {TraceEntry} trace
 * @property {TerminalOptions} options
 */

// ---------------------------------------------------------------------------------------
// Characters

/**
 * Turn a received graphic byte into a glyph, looking up the invoked character set.
 *
 * @param {Context} ctx
 * @param {number} byte
 */
function receiveGraphic(ctx, byte) {
  const { s } = ctx;
  const code = byte & 0x7f;

  /** @type {number | 'L'} */
  let register;
  if (s.singleShift && byte < 0x80) {
    register = s.singleShift;
    s.singleShift = 0;
  } else if (byte >= 0x80) {
    register = s.gr;
  } else if (s.lset) {
    register = 'L';
  } else {
    register = s.gl;
  }

  /** @type {Glyph} */
  let glyph;
  if (register === 'L') {
    // L set: columns 4-5 are the G0 capitals, the rest are block mosaics (reference 4.5).
    // Normalize to G0/G1 codes so that equal-looking cells compare equal.
    if (code >= 0x40 && code <= 0x5f) {
      glyph = { set: 'primary', code };
    } else if (code === 0x7f) {
      glyph = { set: 'mosaic2', code: 0x5f };
    } else {
      glyph = { set: 'mosaic2', code };
    }
  } else {
    const set = s.g[register];
    glyph = { set, code };
    if (set === 'mosaic2' && code === 0x7f) {
      // DEL in mosaic mode fills the cell with the foreground color (reference 3.1), which is
      // the solid block 0x5F; normalized so both look the same to comparisons.
      glyph = { set: 'mosaic2', code: 0x5f };
    }
    if (set === 'drcs') {
      glyph.drcs = s.gDrcs[register] ?? '1/40';
    }
  }

  // A diacritical mark from G2 column 4 (4/0 to 4/15, ETS 300 072 3.4.2) does not take a
  // cell: it combines with the next character (reference 4.3). XCept treats 4/0, the
  // diaeresis with acute accent, the same way.
  if (glyph.set === 'supplementary' && code >= 0x40 && code <= 0x4f) {
    s.pendingDiacritic = code;
    return;
  }
  if (s.pendingDiacritic) {
    if (glyph.set === 'primary' || glyph.set === 'greek') {
      glyph.diacritic = s.pendingDiacritic;
    } else {
      ctx.trace.notes.push('diacritic-dropped');
    }
    s.pendingDiacritic = 0;
  }

  writeGlyph(ctx, glyph);
}

/**
 * @param {Glyph} g
 * @returns {boolean}
 */
function isMosaic(g) {
  return g.set === 'mosaic2' && g.code !== 0x20 && !(g.code >= 0x40 && g.code <= 0x5e);
}

/**
 * Put a glyph at the cursor and advance.
 *
 * @param {Context} ctx
 * @param {Glyph} glyph
 */
function writeGlyph(ctx, glyph) {
  const { s, index, trace } = ctx;
  const { row, col } = s.cursor;
  s.lastGlyph = glyph;
  if (isMosaic(glyph)) {
    s.heldGlyph = glyph;
  }

  if (s.mode === 'parallel') {
    const attr = { ...s.parallel, flash: currentFlash(s) };
    let originRow = row;
    // Parallel double height grows upward: the origin is the row above (reference 3.3).
    // On the top row it is inactive.
    if (attr.size === 'dh' || attr.size === 'ds') {
      if (row === 0) {
        attr.size = attr.size === 'ds' ? 'dw' : 'normal';
        trace.notes.push('double-height-top-row');
      } else {
        originRow = row - 1;
      }
    }
    if ((attr.size === 'dw' || attr.size === 'ds') && col === s.cols - 1) {
      attr.size = attr.size === 'ds' ? 'dh' : 'normal';
      trace.notes.push('double-width-last-column');
    }
    const cell = s.cells[originRow][col];
    if (cell.attr.protected) {
      trace.notes.push('protected');
    } else {
      cell.glyph = glyph;
      cell.glyphToken = index;
      cell.attr = attr;
      cell.markers = [...ATTRIBUTE_CLASSES];
      for (const k of ATTRIBUTE_CLASSES) {
        cell.attrTokens[k] = index;
      }
      trace.cells.push([originRow, col]);
    }
    advance(s, attr.size === 'dw' || attr.size === 'ds' ? 2 : 1);
    return;
  }

  const cell = s.cells[row][col];
  if (cell.attr.protected) {
    trace.notes.push('protected');
  } else {
    cell.glyph = glyph;
    cell.glyphToken = index;
    trace.cells.push([row, col]);
  }
  const wide = (cell.attr.size === 'dw' || cell.attr.size === 'ds') && col < s.cols - 1;
  advance(s, wide ? 2 : 1);
}

/**
 * Flash mode for the next character: increment/decrement flash cycles the fast phases
 * per character to create apparent motion (reference 3.5).
 *
 * @param {TerminalState} s
 * @returns {import('./types').Flash}
 */
function currentFlash(s) {
  if (s.flashMove === 0) {
    return s.parallel.flash;
  }
  const phase = s.flashPhase;
  s.flashPhase = ((phase - 1 + s.flashMove + 3) % 3) + 1;
  return /** @type {import('./types').Flash} */ (`fast${phase}`);
}

// ---------------------------------------------------------------------------------------
// Cursor movement (reference 3.1)

/**
 * Move forward by n cells, wrapping to the next row and from the last row to the first,
 * or scrolling inside a scrolling area.
 *
 * @param {TerminalState} s
 * @param {number} n
 */
function advance(s, n) {
  s.cursor.col += n;
  if (s.cursor.col >= s.cols) {
    s.cursor.col = 0;
    down(s);
  }
}

/** @param {TerminalState} s */
function down(s) {
  const area = s.scroll;
  if (area && s.implicitScroll && s.cursor.row === area.bottom) {
    scrollUp(s, area.top, area.bottom);
  } else if (s.cursor.row >= s.rows - 1) {
    s.cursor.row = 0;
  } else {
    s.cursor.row++;
  }
  newRowState(s);
}

/** @param {TerminalState} s */
function up(s) {
  const area = s.scroll;
  if (area && s.implicitScroll && s.cursor.row === area.top) {
    scrollDown(s, area.top, area.bottom);
  } else if (s.cursor.row === 0) {
    s.cursor.row = s.rows - 1;
  } else {
    s.cursor.row--;
  }
  newRowState(s);
}

/**
 * Serial mosaic mode and hold mosaic end with the row (reference 2.5, 3.2).
 *
 * @param {TerminalState} s
 */
function newRowState(s) {
  s.lset = false;
  s.heldGlyph = null;
}

/**
 * @param {TerminalState} s
 * @param {number} row 0-based
 * @param {number} col 0-based
 */
function moveTo(s, row, col) {
  s.cursor.row = Math.max(0, Math.min(s.rows - 1, row));
  s.cursor.col = Math.max(0, Math.min(s.cols - 1, col));
}

/**
 * @param {TerminalState} s
 * @param {number} top
 * @param {number} bottom
 */
function scrollUp(s, top, bottom) {
  const removed = s.cells.splice(top, 1);
  s.cells.splice(bottom, 0, blankRow(s, removed[0]));
}

/**
 * @param {TerminalState} s
 * @param {number} top
 * @param {number} bottom
 */
function scrollDown(s, top, bottom) {
  const removed = s.cells.splice(bottom, 1);
  s.cells.splice(top, 0, blankRow(s, removed[0]));
}

/**
 * A row scrolled into view shows spaces in the row's defined attributes (reference 3.7).
 *
 * @param {TerminalState} s
 * @param {Cell[]} template
 * @returns {Cell[]}
 */
function blankRow(s, template) {
  return Array.from({ length: s.cols }, () => blankCell()).map((c, i) => {
    c.attr.bg = template[i]?.attr.bg ?? TRANSPARENT;
    return c;
  });
}

// ---------------------------------------------------------------------------------------
// C0 control functions (reference 2.2, 3.1)

/**
 * @param {Context} ctx
 * @param {number} code
 */
function c0(ctx, code) {
  const { s } = ctx;
  switch (code) {
    case 0x08: // APB
      if (s.cursor.col > 0) {
        s.cursor.col--;
      } else {
        s.cursor.col = s.cols - 1;
        up(s);
      }
      break;
    case 0x09: // APF
      advance(s, 1);
      break;
    case 0x0a: // APD
      down(s);
      break;
    case 0x0b: // APU
      up(s);
      break;
    case 0x0c: // CS
      clearScreen(s);
      break;
    case 0x0d: // APR
      s.cursor.col = 0;
      break;
    case 0x0e: // SO = LS1
      s.gl = 1;
      s.lset = false;
      break;
    case 0x0f: // SI = LS0
      s.gl = 0;
      s.lset = false;
      break;
    case 0x11: // CON
      s.cursor.visible = true;
      break;
    case 0x14: // COF
      s.cursor.visible = false;
      break;
    case 0x18: // CAN
      cancel(ctx);
      break;
    case 0x19: // SS2
      s.singleShift = 2;
      break;
    case 0x1d: // SS3
      s.singleShift = 3;
      break;
    case 0x1e: // APH
      s.cursor.row = 0;
      s.cursor.col = 0;
      s.parallel = defaultAttributes();
      newRowState(s);
      break;
    default:
      // NUL and the Btx protocol codes (INI, TER, DCT, ...) do nothing on the screen.
      break;
  }
}

/**
 * CS: spaces everywhere, default attributes, cursor home, first color table, no scrolling
 * area. The full-screen background and the downloaded characters and colors stay
 * (reference 6.2).
 *
 * @param {TerminalState} s
 */
function clearScreen(s) {
  s.cells = makeCells(s.rows, s.cols);
  // Whether CS resets the full-row backgrounds is not stated; they are part of the
  // full-screen background layer, which CS keeps, so we keep them too (reference 6.2).
  s.cursor.row = 0;
  s.cursor.col = 0;
  s.parallel = defaultAttributes();
  s.clut = 0;
  s.scroll = null;
  s.implicitScroll = true;
  s.flashMove = 0;
  newRowState(s);
}

/**
 * CAN: blank from the cursor to the end of the row and remove the markers to the right,
 * so the attribute at the cursor now holds to the end of the row (reference 3.1).
 *
 * @param {Context} ctx
 */
function cancel(ctx) {
  const { s, index, trace } = ctx;
  const row = s.cells[s.cursor.row];
  const from = s.cursor.col;
  for (let c = from; c < s.cols; c++) {
    const cell = row[c];
    if (cell.attr.protected) {
      continue;
    }
    cell.glyph = spaceGlyph();
    cell.glyphToken = index;
    if (s.mode === 'parallel') {
      cell.attr = { ...s.parallel };
    } else if (c > from) {
      cell.attr = { ...row[from].attr };
      cell.markers = [];
    }
    trace.cells.push([s.cursor.row, c]);
  }
}

// ---------------------------------------------------------------------------------------
// C1 control functions (reference 2.3, 3.2-3.6)

/**
 * Serial attributes: the control takes a cell, which shows as a space (or the held mosaic),
 * and the attribute applies from this cell to the next marker of the same class.
 *
 * @param {Context} ctx
 * @param {number} code 0x80-0x9F
 */
function serialC1(ctx, code) {
  const { s } = ctx;
  const color = code & 7;
  if (code >= 0x80 && code <= 0x87) {
    occupy(ctx, { fg: s.cluts[s.clut][color] });
    s.lset = false;
  } else if (code >= 0x90 && code <= 0x97) {
    // Mosaic color: also invokes the L set for the rest of the row. The control's own cell
    // shows the held mosaic if hold is on.
    occupy(ctx, { fg: s.cluts[s.clut][color] });
    s.lset = true;
  } else {
    switch (code) {
      case 0x88: occupy(ctx, { flash: 'normal' }); break;
      case 0x89: occupy(ctx, { flash: 'steady' }); break;
      case 0x8a: occupy(ctx, { box: false }); break;
      case 0x8b: occupy(ctx, { box: true }); break;
      case 0x8c: occupy(ctx, { size: 'normal' }); break;
      case 0x8d: occupy(ctx, { size: 'dh' }); break;
      case 0x8e: occupy(ctx, { size: 'dw' }); break;
      case 0x8f: occupy(ctx, { size: 'ds' }); break;
      case 0x98: occupy(ctx, { conceal: true }); break;
      case 0x99: occupy(ctx, { lined: false }); break;
      case 0x9a: occupy(ctx, { lined: true }); break;
      case 0x9c: occupy(ctx, { bg: s.cluts[s.clut][0] }); break; // BBD: black background
      case 0x9d: { // NBD: background becomes the foreground color in force here
        const cell = s.cells[s.cursor.row][s.cursor.col];
        occupy(ctx, { bg: cell.attr.fg });
        break;
      }
      case 0x9e: s.hold = true; occupy(ctx, {}); break;
      case 0x9f: s.hold = false; occupy(ctx, {}); break;
      default: break; // 0x9B (CSI) never arrives here, the tokenizer reads it as a sequence.
    }
  }
}

/**
 * The common part of every serial control: blank (or hold) the cell, set markers,
 * propagate, advance one cell.
 *
 * @param {Context} ctx
 * @param {Partial<Attributes>} change
 */
function occupy(ctx, change) {
  const { s, index, trace } = ctx;
  const { row, col } = s.cursor;
  const cell = s.cells[row][col];
  if (!cell.attr.protected) {
    cell.glyph = s.hold && s.heldGlyph ? s.heldGlyph : spaceGlyph();
    cell.glyphToken = index;
    for (const [k, v] of Object.entries(change)) {
      propagate(s, row, col, /** @type {AttributeClass} */ (k), v, index);
    }
    trace.cells.push([row, col]);
  } else {
    trace.notes.push('protected');
  }
  advance(s, 1);
}

/**
 * Set an attribute from (row, col) to the right, up to the next marker of the same class.
 *
 * @param {TerminalState} s
 * @param {number} row
 * @param {number} col
 * @param {AttributeClass} k
 * @param {unknown} value
 * @param {number} index
 */
function propagate(s, row, col, k, value, index) {
  const cells = s.cells[row];
  if (!cells[col].markers.includes(k)) {
    cells[col].markers.push(k);
  }
  for (let c = col; c < s.cols; c++) {
    if (c > col && cells[c].markers.includes(k)) {
      break;
    }
    setAttr(cells[c].attr, k, value);
    cells[c].attrTokens[k] = index;
  }
}

/**
 * @param {Attributes} attr
 * @param {AttributeClass} k
 * @param {unknown} value
 */
function setAttr(attr, k, value) {
  /** @type {Record<string, unknown>} */ (/** @type {unknown} */ (attr))[k] = value;
}

/**
 * Parallel attributes: change the record that travels with the cursor. Nothing is drawn.
 *
 * @param {Context} ctx
 * @param {number} code
 */
function parallelC1(ctx, code) {
  const { s } = ctx;
  const p = s.parallel;
  const color = code & 7;
  if (code >= 0x80 && code <= 0x87) {
    p.fg = s.cluts[s.clut][color];
  } else if (code >= 0x90 && code <= 0x97) {
    p.bg = s.cluts[s.clut][color];
  } else {
    switch (code) {
      case 0x88: p.flash = 'normal'; s.flashMove = 0; break;
      case 0x89: p.flash = 'steady'; s.flashMove = 0; break;
      case 0x8a: p.box = false; break;
      case 0x8b: p.box = true; break;
      case 0x8c: p.size = 'normal'; break;
      case 0x8d: p.size = 'dh'; break;
      case 0x8e: p.size = 'dw'; break;
      case 0x8f: p.size = 'ds'; break;
      case 0x98: p.conceal = true; break;
      case 0x99: p.lined = false; break;
      case 0x9a: p.lined = true; break;
      case 0x9c: p.invert = false; break;
      case 0x9d: p.invert = true; break;
      case 0x9e: p.bg = TRANSPARENT; break;
      case 0x9f: p.conceal = false; break;
      default: break;
    }
  }
}

/**
 * Full screen or full row attribute (reference 3.2, "Full screen / full row attribute
 * coding"). Backgrounds go to the background layer; everything else overwrites that
 * attribute in every cell. A full-row attribute also deletes the markers of that class in
 * the row; a full-screen attribute does not.
 *
 * @param {Context} ctx
 * @param {'screen' | 'row'} scope
 * @param {number} code parallel C1 code 0x80-0x9F
 */
function fullAttribute(ctx, scope, code) {
  const { s, index, trace } = ctx;
  const color = code & 7;

  if ((code >= 0x90 && code <= 0x97) || code === 0x9e) {
    const bg = code === 0x9e ? TRANSPARENT : s.cluts[s.clut][color];
    if (scope === 'screen') {
      s.screenBg = bg;
    } else {
      s.rowBg[s.cursor.row] = bg;
    }
    return;
  }

  /** @type {Partial<Attributes>} */
  let change;
  if (code >= 0x80 && code <= 0x87) {
    change = { fg: s.cluts[s.clut][color] };
  } else {
    switch (code) {
      case 0x88: change = { flash: 'normal' }; break;
      case 0x89: change = { flash: 'steady' }; break;
      case 0x8a: change = { box: false }; break;
      case 0x8b: change = { box: true }; break;
      case 0x8c: change = { size: 'normal' }; break;
      case 0x98: change = { conceal: true }; break;
      case 0x99: change = { lined: false }; break;
      case 0x9a: change = { lined: true }; break;
      case 0x9c: change = { invert: false }; break;
      case 0x9d: change = { invert: true }; break;
      case 0x9f: change = { conceal: false }; break;
      default:
        trace.notes.push('not-a-full-attribute');
        return;
    }
  }

  const rows = scope === 'screen' ? [...Array(s.rows).keys()] : [s.cursor.row];
  for (const r of rows) {
    for (let c = 0; c < s.cols; c++) {
      const cell = s.cells[r][c];
      for (const [k, v] of Object.entries(change)) {
        const key = /** @type {AttributeClass} */ (k);
        setAttr(cell.attr, key, v);
        cell.attrTokens[key] = index;
        if (scope === 'row') {
          cell.markers = cell.markers.filter((m) => m !== key);
        }
      }
    }
    trace.cells.push([r, -1]);
  }
}

// ---------------------------------------------------------------------------------------
// Control sequences (reference 3.7)

/**
 * @param {Context} ctx
 * @param {import('./types').CsiToken} t
 */
function csi(ctx, t) {
  const { s, trace } = ctx;
  const p0 = t.params[0] ?? null;
  switch (t.final) {
    case 0x40: // CT1-CT4: select color table
      if (p0 !== null && p0 >= 0 && p0 <= 3) {
        s.clut = p0;
      }
      break;
    case 0x41: { // flash modes
      /** @type {Record<number, import('./types').Flash>} */
      const modes = { 0: 'inverted', 1: 'reduced', 2: 'fast1', 3: 'fast2', 4: 'fast3' };
      if (p0 === 5 || p0 === 6) {
        s.flashMove = p0 === 5 ? 1 : -1;
        s.flashPhase = 1;
        if (s.mode === 'serial') {
          occupy(ctx, { flash: 'fast1' });
        }
      } else if (p0 !== null && modes[p0]) {
        s.flashMove = 0;
        if (s.mode === 'serial') {
          // Flash states via CSI are serial controls too, so they take a cell. The spec does
          // not say this for CSI forms explicitly (reference 3.5).
          occupy(ctx, { flash: modes[p0] });
        } else {
          s.parallel.flash = modes[p0];
        }
      }
      break;
    }
    case 0x42: // serial STC: stop conceal
      occupy(ctx, { conceal: false });
      break;
    case 0x50: // PMS protect start
    case 0x51: // PMC protect cancel
    case 0x52: // PMI protect idle
      protect(ctx, p0, t.final !== 0x51 && t.final !== 0x52);
      break;
    case 0x53: // MMS marked start
    case 0x54: // MMT marked stop
      mark(ctx, p0, t.final === 0x53);
      break;
    case 0x55: { // CSA create scroll area
      const top = (t.params[0] ?? 1) - 1;
      const bottom = (t.params[1] ?? s.rows) - 1;
      if (top >= 0 && bottom < s.rows && top <= bottom) {
        s.scroll = { top, bottom };
      } else {
        trace.notes.push('bad-scroll-area');
      }
      break;
    }
    case 0x56: // DSA delete scroll area
      s.scroll = null;
      break;
    case 0x60: // scrolling
      if (p0 === 0 && s.scroll) {
        scrollUp(s, s.scroll.top, s.scroll.bottom);
      } else if (p0 === 1 && s.scroll) {
        scrollDown(s, s.scroll.top, s.scroll.bottom);
      } else if (p0 === 2) {
        s.implicitScroll = true;
      } else if (p0 === 3) {
        s.implicitScroll = false;
      }
      break;
    default:
      // Mupid extensions (0x74, 0x75: wait) and anything unknown have no screen effect.
      trace.notes.push('csi-no-effect');
      break;
  }
}

/**
 * Protection, parameter 0 = screen, 1 = row, 2 = at the cursor in the current mode.
 *
 * @param {Context} ctx
 * @param {number | null} scope
 * @param {boolean} on
 */
function protect(ctx, scope, on) {
  scopedAttribute(ctx, scope, 'protected', on);
}

/**
 * @param {Context} ctx
 * @param {number | null} scope
 * @param {boolean} on
 */
function mark(ctx, scope, on) {
  scopedAttribute(ctx, scope, 'marked', on);
}

/**
 * @param {Context} ctx
 * @param {number | null} scope
 * @param {'protected' | 'marked'} key
 * @param {boolean} on
 */
function scopedAttribute(ctx, scope, key, on) {
  const { s, index } = ctx;
  if (scope === 0 || scope === 1) {
    const rows = scope === 0 ? [...Array(s.rows).keys()] : [s.cursor.row];
    for (const r of rows) {
      for (const cell of s.cells[r]) {
        cell.attr[key] = on;
        cell.attrTokens[key] = index;
      }
    }
  } else if (s.mode === 'parallel') {
    s.parallel[key] = on;
  } else {
    // A serial protection control must be able to write its own cell, so it bypasses the
    // protection check in occupy() by clearing first.
    const cell = s.cells[s.cursor.row][s.cursor.col];
    cell.attr.protected = false;
    occupy(ctx, { [key]: on });
  }
}

// ---------------------------------------------------------------------------------------
// Resets and format (reference 3.9.1, 3.9.2, 6.2)

/**
 * @param {Context} ctx
 * @param {number} op
 * @param {number} [row] 1-based, for service break
 */
function reset(ctx, op, row) {
  const { s, trace } = ctx;
  switch (op) {
    case 0x41:
    case 0x42: {
      // General display reset: screen, format and attributes to defaults. Color map and
      // DRCS are not mentioned and stay (reference 6.2).
      s.rows = 24;
      s.cols = 40;
      s.wrap = true;
      s.screenBg = BLACK;
      s.rowBg = new Array(s.rows).fill(null);
      clearScreen(s);
      resetSets(s);
      s.mode = op === 0x41 ? 'serial' : 'parallel';
      s.serviceBreak = null;
      break;
    }
    case 0x43:
    case 0x44:
      resetSets(s);
      s.mode = op === 0x43 ? 'serial' : 'parallel';
      break;
    case 0x40:
    case 0x45: {
      const { serviceBreak: _ignored, cells: _cells, ...saved } = cloneState(s);
      s.serviceBreak = saved;
      s.g[0] = 'primary';
      s.g[2] = 'supplementary';
      s.gl = 0;
      s.gr = 2;
      s.wrap = false;
      s.mode = op === 0x40 ? 'serial' : 'parallel';
      s.parallel = defaultAttributes();
      newRowState(s);
      moveTo(s, (row ?? s.rows) - 1, 0);
      break;
    }
    case 0x4f:
      if (s.serviceBreak) {
        endServiceBreak(s);
      } else {
        trace.notes.push('no-service-break');
      }
      break;
    default:
      trace.notes.push('unknown-reset');
      break;
  }
}

/** @param {TerminalState} s */
function resetSets(s) {
  s.g = ['primary', 'mosaic2', 'supplementary', 'mosaic3'];
  s.gDrcs = [null, null, null, null];
  s.gl = 0;
  s.gr = 2;
  s.singleShift = 0;
  s.pendingDiacritic = 0;
  newRowState(s);
  s.hold = false;
}

/** @param {TerminalState} s */
function endServiceBreak(s) {
  const saved = s.serviceBreak;
  if (!saved) {
    return;
  }
  const cells = s.cells;
  Object.assign(s, saved);
  s.cells = cells;
  s.serviceBreak = null;
}

/**
 * Define FORMAT. Only the Profile 1 formats 40x24 and 40x20 are rendered; others are
 * recorded in the trace and treated as 40x24.
 *
 * @param {Context} ctx
 * @param {import('./types').FormatToken} t
 */
function format(ctx, t) {
  const { s, trace } = ctx;
  let rows = 24;
  if (t.y === 0x42) {
    rows = 20;
  } else if (t.y !== undefined && t.y !== 0x41) {
    trace.notes.push('format-unsupported');
  }
  s.wrap = t.wrap ?? true;
  // After a format change "no assumption can be made about the contents of the screen"
  // (reference 3.9.1). Btx pages repeat US 2/13 in the middle of the page, and decoders
  // keep the screen then (XCept does), so we only rebuild it when the size really changes.
  if (rows !== s.rows) {
    s.rows = rows;
    s.cols = 40;
    s.rowBg = new Array(rows).fill(null);
    clearScreen(s);
  }
}

// ---------------------------------------------------------------------------------------
// Units: DRCS and color definitions (reference 3.9.6, 3.9.7)

/**
 * @param {Context} ctx
 * @param {number} vpce
 * @param {number[]} payload
 */
function unit(ctx, vpce, payload) {
  if (vpce === 0x23) {
    drcsUnit(ctx, payload);
  } else if (vpce === 0x26) {
    colorUnit(ctx, payload);
  } else {
    ctx.trace.notes.push('unit-not-displayed');
  }
}

/** Dot matrix sizes of the DRCS shorthand header 4/p (reference 3.9.6). */
const DRCS_SIZES = [
  [16, 24], [16, 20], [16, 12], [16, 10], [12, 24], [12, 20], [12, 12], [12, 10],
  [8, 12], [8, 10], [6, 12], [6, 10], [6, 5], [4, 10], [4, 5], [6, 6],
];

/**
 * @param {Context} ctx
 * @param {number[]} payload
 */
function drcsUnit(ctx, payload) {
  const { s, trace } = ctx;
  if (payload.length === 0) {
    return;
  }
  if (payload[0] === 0x20) {
    drcsHeader(ctx, payload.slice(1));
    return;
  }
  const h = s.drcsHeader;
  if (!h.direct) {
    trace.notes.push('drcs-runlength-unsupported');
    return;
  }
  const set = s.drcs[h.key] ?? (s.drcs[h.key] = { width: h.width, height: h.height, bits: h.bits, glyphs: {} });
  decodeDrcsPatterns(set, payload[0], payload.slice(1), h, trace);
}

/**
 * Header unit: US 2/3 2/0 <ICS> <SDC> <SCM> <SSA>.
 *
 * @param {Context} ctx
 * @param {number[]} p bytes after 2/0
 */
function drcsHeader(ctx, p) {
  const { s, trace } = ctx;
  let i = 0;
  let repertory = 1;
  let final = 0x40;
  let clear = false;

  // ICS: 2/k F or 2/k 2/0 Fx (k = 0, 1 keep; 8, 9 delete existing first)
  if (i < p.length && p[i] >= 0x20 && p[i] <= 0x2f) {
    const k = p[i] - 0x20;
    repertory = (k & 1) + 1;
    clear = k >= 8;
    i++;
    if (i < p.length && p[i] === 0x20) {
      i++;
    }
    if (i < p.length && p[i] >= 0x40 && p[i] <= 0x7e) {
      final = p[i];
      i++;
    }
  }
  const key = `${repertory}/${final.toString(16)}`;

  // SDC: shorthand 4/p [blocking] 4/q. The extended column-3 form is rare in Btx.
  let width = 12;
  let height = 10;
  let bits = 1;
  if (i < p.length && p[i] >= 0x40 && p[i] <= 0x4f) {
    [width, height] = DRCS_SIZES[p[i] - 0x40];
    i++;
    while (i < p.length && p[i] >= 0x30 && p[i] <= 0x3f) {
      i++; // blocking factor: not supported, characters are defined one cell at a time
    }
    if (i < p.length && p[i] >= 0x41 && p[i] <= 0x44) {
      bits = p[i] - 0x40;
      i++;
    }
  } else {
    trace.notes.push('drcs-extended-header-unsupported');
  }

  let direct = true;
  if (i < p.length && p[i] >= 0x50 && p[i] <= 0x5f) {
    direct = p[i] === 0x50;
    i++;
  }

  if (clear || !s.drcs[key]) {
    s.drcs[key] = { width, height, bits, glyphs: {} };
  } else {
    Object.assign(s.drcs[key], { width, height, bits });
  }
  s.drcsHeader = { key, width, height, bits, direct };
}

/**
 * Direct coding of pattern data (reference 3.9.6, "Direct coding").
 *
 * The dots are sent 6 per byte, row after row, and a row does not have to start at a byte
 * boundary. Commands in column 2 repeat rows or fill the rest; B bytes 3/0-3/3 start a new
 * character or the next bit plane of a color character.
 *
 * @param {import('./types').DrcsSet} set
 * @param {number} firstCode
 * @param {number[]} data
 * @param {TerminalState['drcsHeader']} h
 * @param {TraceEntry} trace
 */
function decodeDrcsPatterns(set, firstCode, data, h, trace) {
  const { width, height, bits } = h;
  // A Btx decoder has DRCS memory for 12 x 10 dots at one bit per character position. A
  // character that needs twice that (12 x 10 with 4 colors, 6 x 10 with 16 colors: 24 bits
  // per row) uses two code positions, so the next definition skips one code. Observed in
  // XCept (drcs_step) and confirmed by corpus pages that address these characters with
  // every second code.
  const step = height >= 10 && width * bits === 24 ? 2 : 1;
  let code = firstCode - step;
  /** @type {number[][][]} planes[plane][row][x] */
  let planes = [];
  /** @type {number[]} target plane numbers for the block being read */
  let targets = [];
  /** @type {number[][]} */
  let rows = [];
  /** @type {number[]} */
  let pending = [];

  const finishBlock = () => {
    if (targets.length === 0) {
      return;
    }
    while (rows.length < height) {
      rows.push(new Array(width).fill(0));
    }
    for (const t of targets) {
      planes[t] = rows.map((r) => r.slice(0, width));
    }
    targets = [];
    rows = [];
    pending = [];
  };

  const finishChar = () => {
    finishBlock();
    if (code >= 0x21 && code <= 0x7e && planes.length > 0) {
      /** @type {number[][]} */
      const pixels = Array.from({ length: height }, (_, y) =>
        Array.from({ length: width }, (_, x) => {
          let v = 0;
          for (let b = 0; b < bits; b++) {
            v |= (planes[b]?.[y]?.[x] ?? 0) << b;
          }
          return v;
        }));
      set.glyphs[code] = { width, height, bits, pixels };
    }
    planes = [];
  };

  /** @param {number[]} row */
  const pushRow = (row) => {
    if (rows.length < height) {
      rows.push(row);
    }
  };

  for (let i = 0; i < data.length; i++) {
    const b = data[i];
    if (b >= 0x30 && b <= 0x33) {
      const plane = b - 0x30;
      if (plane === 0) {
        if (targets.length > 0 || planes.length > 0) {
          finishChar();
        }
        code += step;
      } else if (rows.length > 0 || pending.length > 0) {
        finishBlock();
      }
      targets.push(plane);
      continue;
    }
    if (targets.length === 0) {
      // Data before the first B byte: Btx headers start straight with data for the first
      // character, so treat it as an implicit B1.
      code += step;
      targets.push(0);
    }
    if (b >= 0x40 && b <= 0x7f) {
      for (let k = 5; k >= 0; k--) {
        pending.push((b >> k) & 1);
      }
      while (pending.length >= width) {
        pushRow(pending.splice(0, width));
      }
    } else if (b === 0x20 || b === 0x2f) { // fill rest with 0 / 1
      const fill = b === 0x2f ? 1 : 0;
      if (pending.length > 0) {
        pushRow([...pending, ...new Array(width - pending.length).fill(fill)]);
        pending = [];
      }
      while (rows.length < height) {
        rows.push(new Array(width).fill(fill));
      }
    } else if (b >= 0x21 && b <= 0x2a) { // repeat last complete row
      const last = rows.length > 0 ? rows[rows.length - 1] : new Array(width).fill(0);
      for (let k = 0; k < b - 0x20; k++) {
        pushRow([...last]);
      }
    } else if (b === 0x2c || b === 0x2d) { // full row of 0 / 1
      pushRow(new Array(width).fill(b === 0x2d ? 1 : 0));
    } else if (b === 0x2e) { // fill rest with last row
      pending = [];
      const last = rows.length > 0 ? rows[rows.length - 1] : new Array(width).fill(0);
      while (rows.length < height) {
        rows.push([...last]);
      }
    } else {
      trace.notes.push('drcs-bad-byte');
    }
  }
  finishChar();
}

/**
 * Define COLOR: header, reset, or a transfer unit starting at a table entry.
 *
 * @param {Context} ctx
 * @param {number[]} p
 */
function colorUnit(ctx, p) {
  const { s, trace } = ctx;
  if (p.length === 0) {
    return;
  }
  if (p[0] === 0x20) {
    // Header: <ICT 2/a I> <SUR 3/c> <SCM 4/d>, all optional with defaults.
    let i = 1;
    /** @type {TerminalState['colorHeader']} */
    const h = { target: 'map', unit: 0, bits: 4, rgb: true };
    if (i < p.length && p[i] >= 0x20 && p[i] <= 0x22) {
      h.target = /** @type {const} */ (['map', 'clut', 'dclut'])[p[i] - 0x20];
      i++;
      if (i < p.length && p[i] >= 0x20 && p[i] <= 0x7f) {
        h.unit = p[i] - 0x20;
        i++;
      }
    }
    if (i < p.length && p[i] >= 0x31 && p[i] <= 0x39) {
      h.bits = p[i] - 0x30;
      i++;
    }
    if (i < p.length && (p[i] === 0x40 || p[i] === 0x41)) {
      h.rgb = p[i] === 0x41;
    } else {
      h.rgb = h.target === 'map';
    }
    s.colorHeader = h;
    return;
  }
  if (p[0] === 0x21) {
    s.colorMap = defaultColorMap();
    s.cluts = defaultCluts();
    s.dclut4 = [0, 1, 2, 3];
    s.dclut16 = Array.from({ length: 16 }, (_, i) => 16 + i);
    return;
  }

  // Transfer unit: one or two decimal digits give the first entry.
  let i = 0;
  let digits = '';
  while (i < p.length && i < 2 && p[i] >= 0x30 && p[i] <= 0x39) {
    digits += String.fromCharCode(p[i]);
    i++;
  }
  let entry = Number(digits || '0');
  const h = s.colorHeader;
  const data = p.slice(i).filter((b) => b >= 0x40 && b <= 0x7f);

  if (h.target === 'map' && h.rgb) {
    const perColor = Math.ceil(h.bits / 2);
    for (let k = 0; k + perColor <= data.length; k += perColor, entry++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let j = 0; j < perColor; j++) {
        const d = data[k + j];
        // Each byte carries R G B R G B, most significant bits first (reference 3.9.7).
        r = (r << 2) | (((d >> 5) & 1) << 1) | ((d >> 2) & 1);
        g = (g << 2) | (((d >> 4) & 1) << 1) | ((d >> 1) & 1);
        b = (b << 2) | (((d >> 3) & 1) << 1) | (d & 1);
      }
      const bitsSent = perColor * 2;
      const max = (1 << bitsSent) - 1;
      if (entry < 16 || entry > 31) {
        // Profile 1 lets a page redefine only entries 16-31.
        trace.notes.push('color-entry-fixed');
        continue;
      }
      s.colorMap[entry] = [Math.round((r * 255) / max), Math.round((g * 255) / max), Math.round((b * 255) / max)];
    }
    return;
  }

  // CLUT or DCLUT: each byte holds a color map index in its low bits.
  const mask = (1 << h.bits) - 1;
  for (const d of data) {
    const value = d & mask & 0x1f;
    if (h.target === 'dclut') {
      // Unit 1 is the 16-color table; unit 0 is shared and follows the current format,
      // as older streams of ours expect.
      const table = h.unit === 1 || (h.unit === 0 && s.drcsHeader.bits === 4) ? s.dclut16 : s.dclut4;
      if (entry < table.length) {
        table[entry] = value;
      }
    } else if (h.target === 'clut') {
      const n = Math.min(3, Math.max(0, h.unit - 1));
      if (entry < 8) {
        s.cluts[n][entry] = value;
      }
    }
    entry++;
  }
}
