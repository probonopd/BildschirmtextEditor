/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/** @file All texts of one language; one file per area under ./de/ so areas do not collide. */

import app from './de/app.js';
import viewer from './de/viewer.js';
import editor from './de/editor.js';
import project from './de/project.js';
import structure from './de/structure.js';

export { app, viewer, editor, project, structure };
export default { ...app, ...viewer, ...editor, ...project, ...structure };
