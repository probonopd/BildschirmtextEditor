/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file Regenerate the source pictures of the history site in docs/images/history/: the map
 * (Natural Earth data) and the photos (Wikimedia Commons). Needs network access and
 * ImageMagick; the results are committed, so building the Btx site does not.
 *
 *   node tools/history-graphics/build.mjs [--pin]
 *
 * The title graphic and the timeline are drawn directly as Btx cells while the site is
 * built (tools/docs-to-btx/history-site.mjs); they have no source picture.
 */

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeMap } from './map.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
await writeMap(join(ROOT, 'docs/images/history/map.png'));
console.log('docs/images/history/map.png');
await import('./photos.mjs');
