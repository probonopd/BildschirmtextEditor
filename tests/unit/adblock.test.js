/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

// Served files must not match the ad and tracker blocking lists that browsers ship; see
// tools/adblock-check.mjs for why. Skipped without the lists (tools/adblock-check.mjs --fetch).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { LIST_DIR, findBlocked } from '../../tools/adblock-check.mjs';

test('no served file is blocked by EasyList or EasyPrivacy', {
  skip: !existsSync(join(LIST_DIR, 'easyprivacy.txt')) && 'lists not fetched (node tools/adblock-check.mjs --fetch)',
}, () => {
  assert.deepEqual(findBlocked(), []);
});
