/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Turns the encoder's intents (core/types.d.ts Intent) into sentences for the byte
 * view: "why is this byte here".
 */

/** @typedef {import('../core/types').Intent} Intent */

/** @param {Intent} i */
function where(i) {
  return i.row === undefined ? '' : i.col === undefined ? ` (row ${i.row + 1})` : ` (row ${i.row + 1}, column ${i.col + 1})`;
}

/**
 * @param {Intent} i
 * @returns {string}
 */
export function intentText(i) {
  switch (i.why) {
    case 'reset': return 'Start of the page: a general reset clears the screen and selects parallel attributes, so the page does not depend on what was shown before.';
    case 'parallel-mode': return 'Selects parallel attributes again, so this part also works on its own after a server preamble.';
    case 'color-header': return 'Announces the color definitions that follow.';
    case 'colors': return `Redefines the color map entries ${i.row} to ${i.col}, because the page uses colors that differ from the standard ones.`;
    case 'dclut-header': case 'dclut': return 'Sets the lookup table that maps the colors of custom characters to the color map.';
    case 'drcs-header': return 'Announces custom characters (DRCS): size, number of colors and which character set they go to.';
    case 'drcs-patterns': return `The dots of the custom character(s) from code ${(i.row ?? 0).toString(16).toUpperCase()}.`;
    case 'screen-background': return 'Sets the background of the whole screen.';
    case 'row-background': return `Sets the background of a whole row${where(i)}.`;
    case 'position': return `Moves the cursor${where(i)}: the encoder only writes cells that differ from what the screen shows, so it jumps over the rest.`;
    case 'character': return `Writes the character of this cell${where(i)}.`;
    case 'diacritic': return `Writes the accent mark that combines with the letter after it${where(i)}.`;
    case 'repeat': return `Repeats the last character instead of sending it again${where(i)}.`;
    case 'designate': return `Loads a character set into a register so the next character can come from it${where(i)}.`;
    case 'shift': return `Shifts the register with the needed character set into use${where(i)}.`;
    case 'color-table': return `Switches the color table, because the next color is not in the current one${where(i)}.`;
    case 'foreground': return `Sets the foreground color${where(i)}.`;
    case 'background': return `Sets the background color${where(i)}.`;
    case 'size': return `Sets the character size${where(i)}.`;
    case 'flash': return `Sets the flash mode${where(i)}.`;
    case 'conceal': return `Conceals or reveals characters${where(i)}.`;
    case 'lined': return `Switches lining on or off${where(i)} (on mosaics: separated blocks).`;
    case 'invert': return `Switches inverted polarity on or off${where(i)}.`;
    case 'box': return `Starts or ends a box${where(i)}.`;
    case 'marked': case 'protected': return `Sets the ${i.why} attribute${where(i)}.`;
    default: return `${i.why}${where(i)}`;
  }
}

/**
 * The intent whose bytes contain `offset` (binary search; intents are sorted by offset).
 *
 * @param {{offset: number, length: number, intent: Intent}[]} intents
 * @returns {(offset: number) => Intent | null}
 */
export function intentFinder(intents) {
  return (offset) => {
    let lo = 0;
    let hi = intents.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const it = intents[mid];
      if (offset < it.offset) {
        hi = mid - 1;
      } else if (offset >= it.offset + it.length) {
        lo = mid + 1;
      } else {
        return it.intent;
      }
    }
    return null;
  };
}
