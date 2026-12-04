/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

import type { OverlayGeometry } from '../screen-canvas.js';

/** A mouse position, in cells and in mosaic pixels (2 x 3 per cell). */
export interface Point {
  row: number;
  col: number;
  fx: number;
  fy: number;
  px: number;
  py: number;
}

/** What the tool dispatcher needs from a tool. All handlers are optional. */
export interface Tool {
  id: string;
  down?(pt: Point, e: PointerEvent): void;
  move?(pt: Point, e: PointerEvent, pressed: boolean): void;
  up?(pt: Point, e: PointerEvent): void;
  leave?(): void;
  /** Keyboard input on the page; return true when the key was used. */
  key?(e: KeyboardEvent): boolean;
  overlay?(g: CanvasRenderingContext2D, geo: OverlayGeometry): void;
}
