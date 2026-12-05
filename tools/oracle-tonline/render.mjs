/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
// Renders a CEPT page with the T-Online Decoder 1.2 running under Windows 3.11 in DOSBox-X and
// saves the page area as PNG. Needs tools/oracle-tonline/README.md steps 1 and 2 done.
// Usage: node tools/oracle-tonline/render.mjs <page.cept> <out.png> [--keep] [--full]
//   --keep  keep the run directory (modem log, DOSBox-X log, full screenshot)
//   --full  also write the whole DOSBox-X window next to the PNG as <out>.full.png
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:net';
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync, createWriteStream } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePpm, encodePng } from '../lib/png.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const CACHE = resolve(HERE, '../../.cache/oracle-tonline');
// Tests may point at another Windows tree; the default is the one install-windows.sh builds.
const C_DRIVE = process.env.ORACLE_TONLINE_C ?? join(CACHE, 'c');

/**
 * The CEPT page area inside the 640x497 DOSBox-X window, measured on a screenshot: the blue
 * client area of the decoder's "T-Online" child window (x 35-538, y 111-470; 40 columns of
 * 12.6 px, 24 rows of 15 px). The decoder scales the character grid to this area, so it is
 * not 1:1 with the 480x240 Btx raster; compare after rescaling.
 */
export const PAGE_RECT = { x: 35, y: 111, width: 504, height: 360 };

/** Hard limits in ms; every wait fails with the reason instead of hanging. */
const T = { xvfb: 10000, modem: 10000, window: 60000, boot: 120000, atCommand: 60000, page: 60000, wizard: 60000 };

/** @param {number} ms */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @param {string} what
 * @param {number} timeout
 * @param {() => boolean | Promise<boolean>} check
 */
async function waitFor(what, timeout, check) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await check()) {
      return;
    }
    await sleep(500);
  }
  throw new Error(`timeout after ${timeout / 1000}s waiting for ${what}`);
}

/**
 * @param {number} n
 * @returns {boolean} whether display :n has a live X server
 */
function displayInUse(n) {
  let pid;
  try {
    pid = Number(readFileSync(`/tmp/.X${n}-lock`, 'utf8').trim());
  } catch {
    return false;
  }
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    // EPERM means the process exists but belongs to someone else.
    return /** @type {NodeJS.ErrnoException} */ (err).code === 'EPERM';
  }
}

/** @returns {string} first free display of :70-:79; stale locks of killed servers do not count */
function freeDisplay() {
  for (let n = 70; n <= 79; n++) {
    if (!displayInUse(n)) {
      return `:${n}`;
    }
  }
  throw new Error('no free X display in :70-:79');
}

/** @returns {Promise<number>} */
function freePort() {
  return new Promise((res, rej) => {
    const s = createServer();
    s.once('error', rej);
    s.listen(0, '127.0.0.1', () => {
      const { port } = /** @type {import('node:net').AddressInfo} */ (s.address());
      s.close(() => res(port));
    });
  });
}

/**
 * @param {string} cmd
 * @param {string[]} args
 * @param {string} display
 */
function run(cmd, args, display) {
  return execFileSync(cmd, args, { env: { ...process.env, DISPLAY: display }, timeout: 30000, encoding: 'utf8' });
}

async function main() {
  const args = process.argv.slice(2);
  const keep = args.includes('--keep');
  const full = args.includes('--full');
  const [page, out] = args.filter((a) => !a.startsWith('--'));
  if (!page || !out) {
    throw new Error('usage: node render.mjs <page.cept> <out.png> [--keep] [--full]');
  }
  if (!existsSync(page)) {
    throw new Error(`${page} not found`);
  }
  if (!existsSync(join(C_DRIVE, 'WINDOWS')) || !existsSync(join(C_DRIVE, 'TONLINE'))) {
    throw new Error(`no Windows/decoder in ${C_DRIVE}; run install-windows.sh first`);
  }

  const display = freeDisplay();
  const port = await freePort();
  const dir = join(CACHE, `run-${process.pid}`);
  mkdirSync(dir, { recursive: true });
  const modemLog = join(dir, 'modem.log');
  writeFileSync(join(dir, 'run.conf'), `[sdl]
output=surface
[dosbox]
machine=svga_s3
memsize=16
quit warning=false
[cpu]
core=normal
cputype=486
cycles=max
[render]
scaler=none
[serial]
serial2=nullmodem server:127.0.0.1 port:${port} transparent:1
[autoexec]
mount c ${C_DRIVE}
c:
set PATH=C:\\WINDOWS
c:\\windows\\win.com c:\\tonline\\online.exe
`);

  /** @type {import('node:child_process').ChildProcess[]} */
  const started = [];
  /**
   * @param {string} cmd
   * @param {string[]} a
   * @param {string} logName
   * @param {NodeJS.ProcessEnv} [env]
   */
  const start = (cmd, a, logName, env) => {
    const p = spawn(cmd, a, { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    const log = createWriteStream(join(dir, logName));
    p.stdout?.pipe(log);
    p.stderr?.pipe(log);
    started.push(p);
    return p;
  };
  const modemText = () => (existsSync(modemLog) ? readFileSync(modemLog, 'utf8') : '');
  const count = (/** @type {string} */ s) => modemText().split(s).length - 1;

  /** @type {string} */
  let win = '';
  let failed = false;
  try {
    start('Xvfb', [display, '-screen', '0', '1024x768x24', '-nolisten', 'tcp'], 'xvfb.log');
    await waitFor(`Xvfb ${display}`, T.xvfb, () => displayInUse(Number(display.slice(1))));

    // The emulated serial client connects once at start and never retries, so the modem must
    // already listen.
    start('node', [join(HERE, 'fake-modem.mjs'), resolve(page), String(port), modemLog], 'modem.out');
    await waitFor('fake modem', T.modem, () => modemText().includes('listening'));

    const dosbox = start('dosbox-x', ['-conf', join(dir, 'run.conf'), '-nopromptfolder'], 'dosbox.log', { DISPLAY: display });
    dosbox.on('exit', (code) => {
      if (code !== null) {
        console.error(`dosbox-x exited early with ${code}`);
      }
    });

    await waitFor('DOSBox-X window', T.window, () => {
      try {
        win = run('xdotool', ['search', '--name', 'DOSBox-X 2025'], display).split('\n')[0].trim();
      } catch {
        win = '';
      }
      return win !== '';
    });
    const shot = (/** @type {string} */ file) => {
      run('import', ['-window', win, '-depth', '8', `ppm:${file}`], display);
      return decodePpm(readFileSync(file));
    };
    const key = (/** @type {string[]} */ ...k) => run('xdotool', ['key', '--window', win, ...k], display);

    // The wizard's blue caption bar ("Willkommen") marks Windows booted and the decoder up; the
    // screen is not byte-stable (blinking), so match the caption color at two fixed points.
    const blue = (/** @type {{width: number, rgba: Uint8Array}} */ s, /** @type {number} */ x, /** @type {number} */ y) => {
      const i = (y * s.width + x) * 4;
      return s.rgba[i] < 40 && s.rgba[i + 1] < 40 && s.rgba[i + 2] > 100;
    };
    await waitFor('Windows boot and decoder wizard', T.boot, () => {
      const s = shot(join(dir, 'boot.ppm'));
      return blue(s, 100, 116) && blue(s, 500, 116);
    });
    await sleep(2000);

    // The wizard appears at every start; keyboard only, mouse clicks do not reach DOSBox-X here.
    run('xdotool', ['windowfocus', win], display);
    key('Tab'); await sleep(500);
    key('Return'); await sleep(2000);
    key('Return'); await sleep(3000);
    key('alt+t'); await sleep(3000);
    key('Return');
    await waitFor('first AT command', T.atCommand, () => modemText().includes('AT command'));
    // The decoder probes COM ports for a while after the first command.
    await sleep(12000);
    key('Return'); await sleep(4000);
    key('Return'); await sleep(3000);
    key('shift+Tab'); await sleep(500);
    key('Return');
    await waitFor('test call page', T.wizard, () => count('page sent') >= 1);
    // Main window returns after the test connection.
    await sleep(25000);

    // A fresh configuration first asks for the access data (caption "Abfrage der Zugangsdaten");
    // guest access needs none, and the dial only starts with a second F4 afterwards.
    run('xdotool', ['windowfocus', win], display);
    for (let attempt = 0; attempt < 3 && count('page sent') < 2; attempt++) {
      key('F4');
      await sleep(5000);
      if (blue(shot(join(dir, 'ask.ppm')), 300, 64)) {
        key('space'); await sleep(500);
        key('Return'); await sleep(3000);
        continue;
      }
      await waitFor('page sent after F4', T.page, () => count('page sent') >= 2);
    }
    if (count('page sent') < 2) {
      throw new Error('decoder did not dial after F4');
    }
    // Drawing is slow (2400 baud emulation); the settle time is generous on purpose.
    await sleep(20000);

    const img = shot(join(dir, 'final.ppm'));
    if (full) {
      writeFileSync(out.replace(/\.png$/, '') + '.full.png', encodePng(img.width, img.height, img.rgba));
    }
    const r = PAGE_RECT;
    if (r.x + r.width > img.width || r.y + r.height > img.height) {
      throw new Error(`window ${img.width}x${img.height} too small for crop ${JSON.stringify(r)}`);
    }
    const rgba = new Uint8Array(r.width * r.height * 4);
    for (let y = 0; y < r.height; y++) {
      const from = ((r.y + y) * img.width + r.x) * 4;
      rgba.set(img.rgba.subarray(from, from + r.width * 4), y * r.width * 4);
    }
    writeFileSync(out, encodePng(r.width, r.height, rgba));
    console.log(`wrote ${out} (${r.width}x${r.height})`);
  } catch (err) {
    failed = true;
    if (win) {
      try {
        run('import', ['-window', win, join(dir, 'failure.png')], display);
      } catch {
        // The screenshot only aids diagnosis.
      }
    }
    throw err;
  } finally {
    // By PID only: a pattern kill could hit unrelated processes, and SIGTERM on DOSBox-X while
    // Windows runs opens a modal dialog.
    for (const p of started.reverse()) {
      if (p.pid && p.exitCode === null) {
        // Xvfb removes its lock and socket only on SIGTERM; everything else dies hard.
        p.kill(p.spawnfile === 'Xvfb' ? 'SIGTERM' : 'SIGKILL');
      }
    }
    if (!keep && !failed) {
      rmSync(dir, { recursive: true, force: true });
    } else {
      console.log(`run directory kept: ${dir} (${readdirSync(dir).join(' ')})`);
    }
  }
}

main().catch((err) => {
  console.error(`render failed: ${err.message}`);
  process.exit(1);
});
