/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
// Renders a raw CEPT page with BTX/VTX Manager 1.2 (DOS) running in DOSBox-X on a private
// Xvfb display and writes the page area as PNG. Run tools/oracle-btxvtx/fetch.sh first.
// Usage: node tools/oracle-btxvtx/render.mjs <page.cept> <out.png> [--keep]
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, copyFileSync, writeFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const cache = join(root, '.cache/oracle-btxvtx');
const drive = join(cache, 'c');
const work = join(cache, 'work');

// Another harness owns other displays; stay inside :80-:89.
const DISPLAYS = [80, 81, 82, 83, 84, 85, 86, 87, 88, 89];
// The macro waits this long (ms) after loading so the page stays up; the screenshot must
// happen inside that window.
const MACRO_WAIT_MS = 20000;
const SETTLE_MS = 1500;
const BLINK_PIXELS = 400;
const TIMEOUT_MS = 40000;

/**
 * With -nogui the DOSBox-X window is exactly the EGA screen of BTX.EXE: 640x350, including
 * its own status lines (page number top-left of the bottom row, "Offline"). The page itself
 * is the 480x240 area inside, with the program's own margins; the crop keeps the full screen
 * so that nothing of the decoder's presentation is guessed away.
 */
export const CROP = { x: 0, y: 0, width: 640, height: 350 };

/** @param {number} ms */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** @param {string} cmd @param {string[]} args @param {NodeJS.ProcessEnv} [env] */
function run(cmd, args, env = process.env) {
  return execFileSync(cmd, args, { encoding: 'utf8', timeout: 10000, env });
}

/**
 * @param {string} a PNG
 * @param {string} b PNG
 * @returns {number}
 */
function differingPixels(a, b) {
  // compare exits 1 when the images differ and prints the count on stderr.
  try {
    execFileSync('compare', ['-metric', 'AE', a, b, 'null:'], { stdio: ['ignore', 'ignore', 'pipe'] });
    return 0;
  } catch (e) {
    const n = Number(String(/** @type {any} */ (e).stderr).trim().split(/\s/)[0]);
    if (!Number.isFinite(n)) {
      throw new Error('compare failed: ' + e);
    }
    return n;
  }
}

/**
 * @param {string} input CEPT page
 * @param {string} output PNG path
 * @returns {Promise<void>}
 */
export async function renderWithBtxvtx(input, output) {
  for (const f of ['BTX.EXE', 'BTX.FNT']) {
    if (!existsSync(join(drive, f))) {
      throw new Error(`${join(drive, f)} missing; run tools/oracle-btxvtx/fetch.sh`);
    }
  }
  for (const tool of ['Xvfb', 'dosbox-x', 'xdotool', 'import']) {
    try {
      run('which', [tool]);
    } catch {
      throw new Error(`missing tool: ${tool}`);
    }
  }
  const display = DISPLAYS.find((n) => !existsSync(`/tmp/.X11-unix/X${n}`));
  if (display === undefined) {
    throw new Error('no free X display in :80-:89');
  }

  // The vintage tree stays pristine apart from our page and macro, both under the cache.
  copyFileSync(input, join(drive, 'BILDER', 'P1.CPT'));
  writeFileSync(join(drive, 'MAKRO', 'T1.MAC'), `^L("BILDER\\P1.CPT")^W(${MACRO_WAIT_MS})\r\n`);
  mkdirSync(work, { recursive: true });
  const conf = join(work, 'dbx.conf');
  writeFileSync(conf, [
    '[sdl]', 'output=surface', 'windowresolution=1024x768',
    '[dosbox]', 'machine=vgaonly', 'memsize=16', 'quit warning=false',
    '[cpu]', 'cycles=max',
    '[serial]', 'serial1=dummy',
    '[autoexec]', `mount c ${drive}`, 'c:', 'btx.exe makro\\t1.mac', '',
  ].join('\n'));

  /** @type {import('node:child_process').ChildProcess[]} */
  const started = [];
  const env = { ...process.env, DISPLAY: `:${display}` };
  const raw = join(work, 'window.png');
  try {
    const xvfb = spawn('Xvfb', [`:${display}`, '-screen', '0', '1024x768x24'], { stdio: 'ignore' });
    started.push(xvfb);
    const t0 = Date.now();
    while (!existsSync(`/tmp/.X11-unix/X${display}`)) {
      if (Date.now() - t0 > 5000) {
        throw new Error('Xvfb did not start');
      }
      await sleep(100);
    }
    const dbx = spawn('dosbox-x', ['-conf', conf, '-nogui', '-fastlaunch'], { env, stdio: 'ignore' });
    started.push(dbx);

    let id = '';
    while (!id) {
      if (Date.now() - t0 > TIMEOUT_MS) {
        throw new Error('DOSBox-X window did not appear');
      }
      try {
        id = run('xdotool', ['search', '--name', 'DOSBox-X'], env).split('\n')[0].trim();
      } catch {
        await sleep(300);
      }
    }

    // Poll until the picture stops changing after the page was drawn (the first frames show
    // the DOS boot and program start). A few pixels keep toggling (status line, cursor), so
    // "stable" means fewer than BLINK_PIXELS differing pixels between consecutive shots.
    const prev = join(work, 'previous.png');
    let stableSince = 0;
    let havePrevious = false;
    await sleep(3000);
    for (;;) {
      if (Date.now() - t0 > TIMEOUT_MS) {
        throw new Error('page did not settle before the timeout');
      }
      execFileSync('import', ['-display', env.DISPLAY, '-window', id, raw], { timeout: 10000 });
      if (havePrevious && differingPixels(prev, raw) < BLINK_PIXELS) {
        if (Date.now() - stableSince >= SETTLE_MS) {
          break;
        }
      } else {
        stableSince = Date.now();
      }
      copyFileSync(raw, prev);
      havePrevious = true;
      await sleep(300);
    }
    execFileSync('convert', [raw, '-crop', `${CROP.width}x${CROP.height}+${CROP.x}+${CROP.y}`, '+repage', output]);
  } finally {
    // Only the processes started here, by PID; dosbox-x ignores SIGTERM while a program runs.
    for (const p of started.reverse()) {
      if (p.pid) {
        try {
          process.kill(p.pid, 'SIGKILL');
        } catch {
          // already gone
        }
      }
    }
    // A killed Xvfb leaves its socket and lock behind, which would hide the display as busy.
    rmSync(`/tmp/.X11-unix/X${display}`, { force: true });
    rmSync(`/tmp/.X${display}-lock`, { force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) {
    console.error('usage: node tools/oracle-btxvtx/render.mjs <page.cept> <out.png>');
    process.exit(2);
  }
  const t = Date.now();
  renderWithBtxvtx(resolve(input), resolve(output)).then(
    () => console.log(`${output} (${((Date.now() - t) / 1000).toFixed(1)} s)`),
    (e) => {
      console.error(`render failed: ${e.message}`);
      process.exit(1);
    },
  );
}
