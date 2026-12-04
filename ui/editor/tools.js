/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Tool registry and input dispatch: connects the page's mouse and keyboard events
 * to the active tool, and owns the toolbar's tool list with names, shortcuts and what each
 * tool teaches.
 */

import { createSelectTool } from './tools-select.js';
import { createDrawTools } from './tools-draw.js';
import { t } from '../i18n.js';

/** @typedef {import('./session.js').Session} Session */
/** @typedef {import('./session.js').ToolId} ToolId */
/** @typedef {import('../screen-canvas.js').PageView} PageView */
/** @typedef {import('./tool-types').Tool} Tool */
/** @typedef {ReturnType<typeof import('../store.js').createStore<import('../model.js').AppState>>} AppStore */

/**
 * Tool descriptions for the toolbar; the order is the order of the buttons. Label and tip
 * are getters so they are translated when read, not when the module loads.
 */
export const TOOL_INFO = /** @type {{id: ToolId, label: string, key: string, tip: string}[]} */ ([
  ['select', 'V'], ['pencil', 'P'], ['stamp', 'S'], ['rect', 'R'], ['brush', 'B'], ['pick', 'I'],
].map(([id, key]) => ({
  id,
  key,
  get label() {
    return t(`editor.tool.${id}.label`);
  },
  get tip() {
    return t(`editor.tool.${id}.tip`);
  },
})));

/**
 * @param {Session} session
 * @param {PageView} view
 * @param {AppStore} app
 */
export function createTools(session, view, app) {
  const ed = session.ed;
  /** @param {ToolId} id */
  function selectTool(id) {
    session.commit();
    ed.set({ tool: id });
  }
  const select = createSelectTool(session, view);
  const draw = createDrawTools(session, selectTool);
  /** @type {Record<ToolId, Tool>} */
  const tools = { select, ...draw };

  const stage = view.stage;
  let pressed = false;

  /** @param {PointerEvent} e */
  function point(e) {
    const loc = view.locate(e);
    return loc ? { ...loc, px: Math.floor(loc.fx * 2), py: Math.floor(loc.fy * 3) } : null;
  }

  const active = () => tools[ed.get().tool];

  stage.addEventListener('contextmenu', (e) => {
    if (app.get().mode === 'edit') {
      e.preventDefault();
    }
  });
  stage.addEventListener('pointerdown', (e) => {
    if (app.get().mode !== 'edit' || (e.button !== 0 && !(e.button === 2 && ed.get().tool === 'pencil'))) {
      return;
    }
    const pt = point(e);
    if (!pt) {
      return;
    }
    stage.focus({ preventScroll: true });
    stage.setPointerCapture(e.pointerId);
    pressed = true;
    app.set({ dragging: true });
    active().down?.(pt, e);
  });
  stage.addEventListener('pointermove', (e) => {
    if (app.get().mode !== 'edit') {
      return;
    }
    const pt = point(e);
    if (pt) {
      active().move?.(pt, e, pressed);
      view.redrawOverlay();
    }
  });
  const release = (/** @type {PointerEvent} */ e) => {
    if (!pressed) {
      return;
    }
    pressed = false;
    const pt = point(e);
    if (pt) {
      active().up?.(pt, e);
    }
    session.commit();
    app.set({ dragging: false });
    view.redrawOverlay();
  };
  stage.addEventListener('pointerup', release);
  stage.addEventListener('pointercancel', release);
  stage.addEventListener('pointerleave', () => {
    active().leave?.();
    view.redrawOverlay();
  });

  stage.addEventListener('keydown', (e) => {
    if (app.get().mode !== 'edit') {
      return;
    }
    if (active().key?.(e)) {
      e.preventDefault();
    }
  });
  stage.addEventListener('paste', (e) => {
    if (app.get().mode === 'edit' && ed.get().tool === 'select') {
      const text = e.clipboardData?.getData('text');
      if (text) {
        e.preventDefault();
        select.typeText(text);
      }
    }
  });

  view.addOverlay((g, geo) => active().overlay?.(g, geo));
  ed.subscribe((now, prev) => {
    if (now.tool !== prev.tool || now.cursor !== prev.cursor || now.selection !== prev.selection) {
      view.redrawOverlay();
    }
    stage.dataset.tool = now.tool;
  });
  stage.dataset.tool = ed.get().tool;

  return { select, selectTool, tools };
}
