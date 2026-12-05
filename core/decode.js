/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Bytes in, screen out: the tokenizer and the terminal put together.
 *
 * Everything that shows or checks a page goes through decode(): the viewer, the stepper,
 * the encoder's self-check and the tests.
 */

import { tokenize } from './tokenizer.js';
import { createState, step, cloneState, DEFAULT_OPTIONS } from './terminal.js';

/** @typedef {import('./types').Token} Token */
/** @typedef {import('./types').TerminalState} TerminalState */
/** @typedef {import('./types').TraceEntry} TraceEntry */
/** @typedef {import('./types').TerminalOptions} TerminalOptions */

/**
 * @typedef {object} Decoded
 * @property {Token[]} tokens
 * @property {TerminalState} state the terminal after the last executed token
 * @property {TraceEntry[]} traces one per executed token
 */

/**
 * Decode a byte stream.
 *
 * @param {Uint8Array | number[]} bytes
 * @param {object} [opts]
 * @param {number} [opts.upTo] execute only tokens with index < upTo (for the stepper)
 * @param {TerminalOptions} [opts.options] decoder quirks
 * @param {TerminalState} [opts.initial] start from this state instead of a fresh terminal,
 *   e.g. to show a page on top of the DRCS and colors a previous page loaded
 * @returns {Decoded}
 */
export function decode(bytes, opts = {}) {
  const tokens = tokenize(bytes);
  const state = opts.initial ? cloneState(opts.initial) : createState();
  const options = opts.options ?? DEFAULT_OPTIONS;
  const end = Math.min(opts.upTo ?? tokens.length, tokens.length);
  /** @type {TraceEntry[]} */
  const traces = [];
  for (let i = 0; i < end; i++) {
    traces.push(step(state, tokens[i], i, options));
  }
  return { tokens, state, traces };
}

/**
 * Decode once and keep a snapshot of the state every `every` tokens, so that the stepper
 * can jump to any token by cloning the nearest snapshot and stepping forward.
 *
 * @param {Uint8Array | number[]} bytes
 * @param {number} [every]
 * @param {TerminalOptions} [options]
 * @param {TerminalState} [initial] start from this state, e.g. the screen of the previous page,
 *   as a real decoder did between pages
 */
export function decodeWithSnapshots(bytes, every = 64, options = DEFAULT_OPTIONS, initial = undefined) {
  const tokens = tokenize(bytes);
  const state = initial ? cloneState(initial) : createState();
  /** @type {TerminalState[]} snapshots[k] = state before token k * every */
  const snapshots = [cloneState(state)];
  /** @type {TraceEntry[]} */
  const traces = [];
  for (let i = 0; i < tokens.length; i++) {
    traces.push(step(state, tokens[i], i, options));
    if ((i + 1) % every === 0) {
      snapshots.push(cloneState(state));
    }
  }

  /**
   * State after executing tokens 0..k-1.
   *
   * @param {number} k
   * @returns {TerminalState}
   */
  function stateAt(k) {
    const base = Math.min(Math.floor(k / every), snapshots.length - 1);
    const s = cloneState(snapshots[base]);
    for (let i = base * every; i < k && i < tokens.length; i++) {
      step(s, tokens[i], i, options);
    }
    return s;
  }

  return { tokens, state, traces, stateAt };
}
