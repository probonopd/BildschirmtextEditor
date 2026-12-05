/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/** @file All texts of one language; one file per area under ./en/ so areas do not collide. */

import app from './en/app.js';
import viewer from './en/viewer.js';
import editor from './en/editor.js';
import project from './en/project.js';
import structure from './en/structure.js';

export { app, viewer, editor, project, structure };
export default { ...app, ...viewer, ...editor, ...project, ...structure };
