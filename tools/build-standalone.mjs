/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * Build a single HTML file that runs the editor without a web server:
 *   node tools/build-standalone.mjs [output]     (default dist/bildschirmtext-editor.html)
 *
 * Why this exists: browsers refuse to load JavaScript modules from file:// URLs, so the
 * normal index.html needs a server. This file can be downloaded, mailed and double-clicked.
 *
 * How it works, without a bundler and without changing any module:
 * - Every module reachable from ui/main.js is embedded as text. Relative import
 *   specifiers ('./x.js', '../core/y.js') are rewritten to bare names ('btx/core/y.js').
 * - At startup a small classic script turns each module into a Blob URL and registers an
 *   import map from the bare names to those URLs, then imports btx/ui/main.js. Blob URLs
 *   are allowed for module scripts even on file:// pages.
 * - import.meta.url is replaced by a fixed https://btx.invalid/... address, so code that
 *   computes data URLs relative to its module keeps working; a fetch() wrapper answers
 *   requests for those addresses (and for relative paths) from the embedded data files.
 * - The gzipped Btx offerings (samples/<name>/<name>.project.json.gz) are embedded as base64
 *   and answered as binary Responses, so they open from file:// too.
 * - The stylesheet is inlined.
 * The modules stay unminified and readable, in keeping with the project's goal.
 */

import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, relative, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OFFERINGS } from '../ui/offerings.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const FAKE_BASE = 'https://btx.invalid/';

/** Specifiers in static imports/exports, side-effect imports and dynamic imports. */
const IMPORT_PATTERNS = [
  /(\b(?:import|export)\b[^'";]*?\bfrom\s*)(['"])(\.{1,2}\/[^'"]+)\2/g,
  /(\bimport\s*)(['"])(\.{1,2}\/[^'"]+)\2/g,
  /(\bimport\s*\(\s*)(['"])(\.{1,2}\/[^'"]+)\2/g,
];

/**
 * Collect the module graph starting at an entry, rewriting specifiers on the way.
 *
 * @param {string} entry repository-relative path with forward slashes
 * @returns {Map<string, string>} path -> rewritten source
 */
export function collectModules(entry) {
  /** @type {Map<string, string>} */
  const modules = new Map();
  const queue = [entry];
  while (queue.length > 0) {
    const path = /** @type {string} */ (queue.shift());
    if (modules.has(path)) {
      continue;
    }
    let source = readFileSync(join(root, path), 'utf8');
    for (const pattern of IMPORT_PATTERNS) {
      source = source.replace(pattern, (_m, head, quote, spec) => {
        const target = posix.normalize(posix.join(posix.dirname(path), spec));
        // JSDoc type references such as import('./types') look like dynamic imports but
        // name .d.ts files; only rewrite specifiers of real modules.
        if (!existsSync(join(root, target))) {
          return _m;
        }
        queue.push(target);
        return `${head}${quote}btx/${target}${quote}`;
      });
    }
    source = source.replaceAll('import.meta.url', JSON.stringify(FAKE_BASE + path));
    modules.set(path, source);
  }
  return modules;
}

/**
 * Data files the code fetches at run time, embedded so no network or server is needed.
 *
 * @returns {Record<string, string>}
 */
function collectData() {
  /** @type {Record<string, string>} */
  const data = {};
  for (const name of readdirSync(join(root, 'data'))) {
    if (name.endsWith('.json')) {
      data[`data/${name}`] = readFileSync(join(root, 'data', name), 'utf8');
    }
  }
  return data;
}

/**
 * Gzipped offerings, in every language that exists, that the editor fetches at run time
 * (ui/offerings.js). They are embedded as base64 because a script element can only hold text.
 *
 * @returns {Record<string, string>} page-relative path -> base64
 */
export function collectBinaryData() {
  /** @type {Record<string, string>} */
  const binary = {};
  for (const offering of OFFERINGS) {
    for (const [lang, path] of Object.entries(offering.files)) {
      if (!existsSync(join(root, path))) {
        // The German files are the originals: a build without one would offer a menu entry
        // that cannot work. A translation that does not exist yet is skipped; the viewer
        // then falls back to the German file (ui/offerings.js).
        if (lang === 'de') {
          throw new Error(`Offering file missing: ${path}`);
        }
        continue;
      }
      binary[path] = readFileSync(join(root, path)).toString('base64');
    }
  }
  return binary;
}

/**
 * Text that can sit inside a <script> element without ending it early.
 *
 * @param {string} json
 */
function scriptSafe(json) {
  return json.replaceAll('</', '<\\/').replaceAll('<!--', '<\\!--');
}

/**
 * The startup script: fetch shim, Blob URLs, import map, entry import.
 *
 * @param {Map<string, string>} modules
 * @param {Record<string, string>} data
 * @param {Record<string, string>} binary base64 files
 * @param {string} entry
 */
function bootstrap(modules, data, binary, entry) {
  const payload = scriptSafe(JSON.stringify({ modules: Object.fromEntries(modules), data, binary, base: FAKE_BASE, entry }));
  return `<script>
// Single-file build of the Bildschirmtext Editor, generated by tools/build-standalone.mjs.
(function () {
  var bundle = ${payload};
  var originalFetch = window.fetch.bind(window);
  // Requests for embedded data files (absolute fake addresses or paths relative to the
  // page) are answered from memory; everything else (e.g. samples on GitHub) goes out.
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || String(input);
    var path = null;
    if (url.indexOf(bundle.base) === 0) {
      path = url.slice(bundle.base.length);
    } else if (!/^[a-z]+:/i.test(url)) {
      path = url.replace(/^\\.\\//, '');
    }
    if (path !== null && Object.prototype.hasOwnProperty.call(bundle.binary, path)) {
      var raw = atob(bundle.binary[path]);
      var bytes = new Uint8Array(raw.length);
      for (var i = 0; i < raw.length; i++) {
        bytes[i] = raw.charCodeAt(i);
      }
      return Promise.resolve(new Response(bytes, { headers: { 'Content-Type': 'application/gzip' } }));
    }
    if (path !== null && Object.prototype.hasOwnProperty.call(bundle.data, path)) {
      return Promise.resolve(new Response(bundle.data[path], { headers: { 'Content-Type': 'application/json' } }));
    }
    return originalFetch(input, init);
  };
  var imports = {};
  Object.keys(bundle.modules).forEach(function (path) {
    imports['btx/' + path] = URL.createObjectURL(new Blob([bundle.modules[path]], { type: 'text/javascript' }));
  });
  var map = document.createElement('script');
  map.type = 'importmap';
  map.textContent = JSON.stringify({ imports: imports });
  document.currentScript.after(map);
  var main = document.createElement('script');
  main.type = 'module';
  main.textContent = 'import "btx/' + bundle.entry + '";';
  map.after(main);
})();
</script>`;
}

function main() {
  const out = process.argv[2] ?? join(root, 'dist/bildschirmtext-editor.html');
  const entry = 'ui/main.js';
  const modules = collectModules(entry);
  const data = collectData();
  const binary = collectBinaryData();
  let html = readFileSync(join(root, 'index.html'), 'utf8');
  const css = readFileSync(join(root, 'ui/style.css'), 'utf8');

  const link = /<link rel="stylesheet" href="ui\/style\.css">/;
  const script = /<script type="module" src="ui\/main\.js"><\/script>/;
  if (!link.test(html) || !script.test(html)) {
    // Fail hard rather than produce a file that silently does not start.
    throw new Error('index.html changed: stylesheet link or module script tag not found; update tools/build-standalone.mjs.');
  }
  html = html.replace(link, () => `<style>\n${css.replaceAll('</', '<\\/')}\n</style>`);
  html = html.replace(script, () => bootstrap(modules, data, binary, entry));
  // One file has no manifest, icons or service worker to point at; these tags would only fail.
  const appLinks = /<link rel="(?:manifest|apple-touch-icon|icon)"[^>]*>\n?/g;
  if (!appLinks.test(html)) {
    throw new Error('index.html changed: manifest and icon links not found; update tools/build-standalone.mjs.');
  }
  html = html.replace(appLinks, '').replace('</head>', () => '<link rel="icon" href="data:,">\n</head>');
  // The boot notice in index.html runs before the bootstrap script and must already know
  // that file:// is fine for this build.
  html = html.replace('</head>', () => '<script>window.__btxStandalone = true;</script>\n</head>');

  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  const kb = Math.round(Buffer.byteLength(html) / 1024);
  console.log(`${relative(process.cwd(), out)}: ${modules.size} modules, ${Object.keys(data).length} data files, ${Object.keys(binary).length} offerings, ${kb} KB`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
