/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */
// Fake line for DOSBox-X's emulated COM port: a Hayes modem that, after a dial command, plays
// the Btx center and sends one page.
// Usage: node fake-modem.mjs <page.cept> <port> [log file]
// Log lines the harness waits for: "listening", "AT command", "page sent".
import { createServer } from 'node:net';
import { readFileSync, appendFileSync } from 'node:fs';

const [pagePath, portArg, logPath] = process.argv.slice(2);
if (!pagePath || !portArg) {
  console.error('usage: node fake-modem.mjs <page.cept> <port> [log file]');
  process.exit(2);
}
// The center ends every page with cursor to row 24, cursor on, DCT (1A), like the Neu-Ulm
// server; the decoder only treats a page as complete after DCT.
const page = Buffer.concat([readFileSync(pagePath), Buffer.from([0x1f, 0x58, 0x41, 0x11, 0x1a])]);
const port = Number(portArg);

/** @param {string} text */
function log(text) {
  const line = `${new Date().toISOString()} ${text}\n`;
  if (logPath) {
    appendFileSync(logPath, line);
  } else {
    process.stdout.write(line);
  }
}

/** @param {import('node:net').Socket} sock */
function connect(sock) {
  log('client connected');
  let online = false;
  let line = '';
  let tail = '';
  const sendPage = () => {
    sock.write('\r\nCONNECT 2400\r\n');
    // The decoder needs a moment after CONNECT before it listens for page bytes.
    setTimeout(() => {
      sock.write(page);
      log(`page sent ${page.length} bytes`);
    }, 1500);
  };
  sock.on('data', (buf) => {
    if (online) {
      // Hayes escape "+++" returns to command mode; the guard time is not checked and the plus
      // signs may arrive one read at a time.
      tail = (tail + buf.toString('latin1')).slice(-64);
      if (tail.includes('+++')) {
        online = false;
        tail = '';
        sock.write('\r\nOK\r\n');
        return;
      }
      // The decoder hangs up by dropping DTR, which the emulated line does not pass on, so a
      // fresh dial command means the previous call has ended.
      const dial = /AT[^\r]*D[TP]?[0-9W,]+\r$/.exec(tail);
      if (dial) {
        tail = '';
        log(`redial while online: ${JSON.stringify(dial[0].trim())}`);
        sendPage();
      }
      return;
    }
    for (const b of buf) {
      const c = String.fromCharCode(b);
      if (c === '\n') {
        continue;
      }
      if (c !== '\r') {
        line += c;
        continue;
      }
      const cmd = line.trim().toUpperCase();
      line = '';
      if (!cmd) {
        continue;
      }
      log(`AT command: ${JSON.stringify(cmd)}`);
      if (/^AT.*D[TP]?[0-9W,]+$/.test(cmd)) {
        online = true;
        sendPage();
      } else {
        sock.write('\r\nOK\r\n');
      }
    }
  });
  sock.on('close', () => {
    log('client closed');
    online = false;
  });
  sock.on('error', (err) => log(`socket error: ${err.message}`));
}

createServer(connect).listen(port, '127.0.0.1', () => log(`listening ${port}`));
