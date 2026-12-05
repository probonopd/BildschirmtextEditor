/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file The CRT display: shows the page (480 x 240 RGBA from core/render.js) on a canvas
 * the way a tube TV or monitor would, with WebGL, or with a reduced Canvas 2D look when
 * WebGL is not available.
 *
 * Why a view that owns its canvas: a canvas that once gave out a 2D context never gives
 * out a WebGL one, so the choice between the two is made here, once, and the host only sees
 * one interface. The animation loop runs only while the canvas is visible and while the
 * effects need it (flicker, noise, jitter, fading phosphor); a still picture is drawn once.
 */

import {
  resolveParams, layoutTube, canvasToPage, NEUTRAL, settleFrames, DEFAULT_PRESET,
} from './crt-math.js';
import { VERTEX, SIGNAL, PHOSPHOR, BLUR, TUBE } from './crt-shaders.js';

const SRC_W = 480;
const SRC_H = 240;

/**
 * @typedef {object} CrtView
 * @property {'webgl' | '2d'} backend
 * @property {(rgba: Uint8ClampedArray) => void} setSource the page changed
 * @property {(presetId: string, strength: number) => void} setPreset strength is 0..1
 * @property {(on: boolean) => void} setFrameless draw no housing around the glass (full screen)
 * @property {(clientX: number, clientY: number) => {u: number, v: number} | null} pointToPage
 *   position on the page (0..1) under a mouse position, null outside the picture
 * @property {() => void} redraw
 * @property {() => HTMLCanvasElement | null} snapshot the picture as it is shown now, as a 2D canvas
 * @property {() => void} destroy
 */

/**
 * Create the display on a fresh canvas.
 *
 * @param {HTMLCanvasElement} canvas must not have a context yet
 * @param {object} [opts]
 * @param {string} [opts.preset]
 * @param {number} [opts.strength] 0..1
 * @returns {CrtView}
 */
export function createCrtView(canvas, opts = {}) {
  const preset = opts.preset ?? DEFAULT_PRESET;
  const strength = opts.strength ?? 1;
  const gl = /** @type {WebGLRenderingContext | null} */ (
    canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false })
  );
  if (gl) {
    // A canvas whose WebGL setup throws cannot be given a 2D context afterwards; the host
    // has to hand over a fresh canvas then.
    return new GlView(canvas, gl, preset, strength);
  }
  return new Context2dView(canvas, preset, strength);
}

/** Shared bookkeeping: sizing, visibility, and the animation loop. */
class ViewBase {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {string} preset
   * @param {number} strength
   */
  constructor(canvas, preset, strength) {
    this.canvas = canvas;
    this.presetId = preset;
    /** Full screen draws no housing around the glass (setFrameless). */
    /** @type {boolean} */
    this.frameless = false;
    this.strength = strength;
    /** @type {Uint8ClampedArray | null} */
    this.rgba = null;
    this.srcDirty = false;
    this.visible = true;
    this.raf = 0;
    this.settleLeft = 0;
    this.lastNow = 0;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.params = this.effective();
    this.onVis = () => this.wake();
    document.addEventListener('visibilitychange', this.onVis);
    this.resizeObs = new ResizeObserver(() => {
      this.syncSize();
      this.wake();
    });
    this.resizeObs.observe(canvas);
    this.intersectObs = new IntersectionObserver((entries) => {
      this.visible = entries.some((e) => e.isIntersecting);
      this.wake();
    });
    this.intersectObs.observe(canvas);
  }

  /** @returns {import('./crt-math.js').CrtParams | null} null means the plain picture */
  effective() {
    let p = resolveParams(this.presetId, this.strength);
    if (p && this.frameless) {
      // Full screen: the monitor's housing would only take space from the picture.
      p = { ...p, bezel: 0 };
    }
    if (p && this.reduced?.matches) {
      // Motion sickness and photosensitivity: keep the still look, drop everything that moves.
      return { ...p, flicker: 0, noise: 0, jitter: 0, persistence: 0 };
    }
    return p;
  }

  /**
   * Draw the glass without the surrounding housing, as in full screen.
   *
   * @param {boolean} on
   */
  setFrameless(on) {
    if (this.frameless === on) {
      return;
    }
    this.frameless = on;
    this.params = this.effective();
    this.paramsChanged();
    this.wake();
  }

  syncSize() {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  /** @param {Uint8ClampedArray} rgba */
  setSource(rgba) {
    this.rgba = rgba;
    this.srcDirty = true;
    this.settleLeft = settleFrames(this.params?.persistence ?? 0);
    this.wake();
  }

  /**
   * @param {string} presetId
   * @param {number} strength
   */
  setPreset(presetId, strength) {
    this.presetId = presetId;
    this.strength = strength;
    this.params = this.effective();
    this.paramsChanged();
    this.srcDirty = this.srcDirty || this.rgba !== null;
    this.settleLeft = settleFrames(this.params?.persistence ?? 0);
    this.wake();
  }

  paramsChanged() {}

  /** @returns {boolean} the effects need a new frame every tick */
  animated() {
    const p = this.params;
    return p !== null && (p.flicker > 0 || p.noise > 0 || p.jitter > 0);
  }

  redraw() {
    this.srcDirty = this.rgba !== null;
    this.wake();
  }

  /**
   * Draw one frame now and copy it. A WebGL canvas without preserveDrawingBuffer is empty once
   * the frame is presented, so the copy must be taken in the same task as the drawing.
   *
   * @returns {HTMLCanvasElement | null}
   */
  snapshot() {
    this.syncSize();
    if (!this.rgba || this.canvas.width === 0) {
      return null;
    }
    this.draw(performance.now() / 1000, 1 / 60);
    const copy = document.createElement('canvas');
    copy.width = this.canvas.width;
    copy.height = this.canvas.height;
    /** @type {CanvasRenderingContext2D} */ (copy.getContext('2d')).drawImage(this.canvas, 0, 0);
    return copy;
  }

  /** Make sure one more frame is drawn, and keep drawing while needed. */
  wake() {
    if (this.raf || this.destroyed) {
      return;
    }
    this.raf = requestAnimationFrame((now) => {
      this.raf = 0;
      this.syncSize();
      if (!this.visible || document.hidden || !this.rgba) {
        return;
      }
      const dt = this.lastNow ? Math.min(0.1, (now - this.lastNow) / 1000) : 1 / 60;
      this.lastNow = now;
      this.draw(now / 1000, dt);
      this.srcDirty = false;
      if (this.animated() || this.settleLeft > 0) {
        this.settleLeft = Math.max(0, this.settleLeft - 1);
        this.wake();
      } else {
        this.lastNow = 0;
      }
    });
  }

  /**
   * @param {number} _time seconds
   * @param {number} _dt seconds since the last frame
   */
  draw(_time, _dt) {}

  /**
   * @param {number} k curvature the picture is drawn with
   * @param {number} bezel frame the picture is drawn with; it must match the drawing, or
   *   clicks land on the wrong line
   * @param {number} clientX
   * @param {number} clientY
   */
  pointWith(k, bezel, clientX, clientY) {
    const box = this.canvas.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) {
      return null;
    }
    const x = ((clientX - box.left) / box.width) * this.canvas.width;
    const y = ((clientY - box.top) / box.height) * this.canvas.height;
    return canvasToPage(x, y, layoutTube(this.canvas.width, this.canvas.height, bezel), k);
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    document.removeEventListener('visibilitychange', this.onVis);
    this.resizeObs.disconnect();
    this.intersectObs.disconnect();
  }
}

/** @param {WebGLRenderingContext} gl @param {number} type @param {string} src */
function compile(gl, type, src) {
  const sh = /** @type {WebGLShader} */ (gl.createShader(type));
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(sh) ?? 'shader');
  }
  return sh;
}

/**
 * @param {WebGLRenderingContext} gl
 * @param {string} frag
 * @returns {{prog: WebGLProgram, u: Record<string, WebGLUniformLocation | null>}}
 */
function program(gl, frag) {
  const prog = /** @type {WebGLProgram} */ (gl.createProgram());
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, frag));
  gl.bindAttribLocation(prog, 0, 'aPos');
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) ?? 'link');
  }
  /** @type {Record<string, WebGLUniformLocation | null>} */
  const u = {};
  const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const info = /** @type {WebGLActiveInfo} */ (gl.getActiveUniform(prog, i));
    u[info.name] = gl.getUniformLocation(prog, info.name);
  }
  return { prog, u };
}

/**
 * @typedef {object} Target
 * @property {WebGLTexture} tex
 * @property {WebGLFramebuffer} fbo
 * @property {number} w
 * @property {number} h
 */

class GlView extends ViewBase {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {WebGLRenderingContext} gl
   * @param {string} preset
   * @param {number} strength
   */
  constructor(canvas, gl, preset, strength) {
    super(canvas, preset, strength);
    this.backend = /** @type {const} */ ('webgl');
    this.gl = gl;
    this.destroyed = false;
    this.onLost = (/** @type {Event} */ e) => {
      e.preventDefault();
    };
    this.onRestored = () => {
      this.res = this.init();
      this.srcDirty = true;
      this.wake();
    };
    canvas.addEventListener('webglcontextlost', this.onLost);
    canvas.addEventListener('webglcontextrestored', this.onRestored);
    this.res = this.init();
  }

  init() {
    const gl = this.gl;
    const pSignal = program(gl, SIGNAL);
    const pPhosphor = program(gl, PHOSPHOR);
    const pBlur = program(gl, BLUR);
    const pTube = program(gl, TUBE);
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.phosCur = 0;
    this.paramsChanged();
    return {
      pSignal, pPhosphor, pBlur, pTube,
      src: this.makeTexture(SRC_W, SRC_H, gl.NEAREST),
      sig: this.makeTarget(SRC_W, SRC_H),
      phos: [this.makeTarget(SRC_W, SRC_H), this.makeTarget(SRC_W, SRC_H)],
      bloomA: [this.makeTarget(SRC_W / 2, SRC_H / 2), this.makeTarget(SRC_W / 2, SRC_H / 2)],
      bloomB: [this.makeTarget(SRC_W / 4, SRC_H / 4), this.makeTarget(SRC_W / 4, SRC_H / 4)],
    };
  }

  paramsChanged() {
    this.signalDirty = true;
    // Clear the afterglow of the previous look so a switch does not smear.
    this.clearPhosphor = true;
  }

  /**
   * @param {number} w
   * @param {number} h
   * @param {number} filter
   * @returns {WebGLTexture}
   */
  makeTexture(w, h, filter) {
    const gl = this.gl;
    const tex = /** @type {WebGLTexture} */ (gl.createTexture());
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  /**
   * @param {number} w
   * @param {number} h
   * @returns {Target}
   */
  makeTarget(w, h) {
    const gl = this.gl;
    const tex = this.makeTexture(w, h, gl.LINEAR);
    const fbo = /** @type {WebGLFramebuffer} */ (gl.createFramebuffer());
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fbo, w, h };
  }

  /**
   * @param {{prog: WebGLProgram, u: Record<string, WebGLUniformLocation | null>}} p
   * @param {Target | null} target null draws to the canvas
   * @param {[string, WebGLTexture][]} textures bound to units 0.. under these uniform names
   */
  pass(p, target, textures) {
    const gl = this.gl;
    gl.useProgram(p.prog);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
    gl.viewport(0, 0, target ? target.w : this.canvas.width, target ? target.h : this.canvas.height);
    textures.forEach(([name, tex], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(p.u[name], i);
    });
  }

  draw(/** @type {number} */ time, /** @type {number} */ dt) {
    const gl = this.gl;
    const r = this.res;
    if (gl.isContextLost()) {
      return;
    }
    const prm = this.params;
    const eff = prm ?? NEUTRAL;
    if (this.srcDirty && this.rgba) {
      gl.bindTexture(gl.TEXTURE_2D, r.src);
      const px = new Uint8Array(this.rgba.buffer, this.rgba.byteOffset, this.rgba.byteLength);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SRC_W, SRC_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
      this.signalDirty = true;
    }
    if (this.signalDirty) {
      this.pass(r.pSignal, r.sig, [['uSrc', r.src]]);
      gl.uniform2f(r.pSignal.u.uTexel, 1 / SRC_W, 1 / SRC_H);
      gl.uniform1f(r.pSignal.u.uMode, eff.signal);
      gl.uniform1f(r.pSignal.u.uChromaSigma, Math.max(eff.chromaSigma, 0.01));
      gl.uniform1f(r.pSignal.u.uLumaSigma, eff.lumaSigma);
      gl.uniform1f(r.pSignal.u.uGhost, eff.ghost);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      this.signalDirty = false;
      this.phosphorFresh = true;
    }
    let shown = r.sig.tex;
    if (eff.persistence > 0) {
      const prev = r.phos[this.phosCur];
      const next = r.phos[1 - this.phosCur];
      this.pass(r.pPhosphor, next, [['uSig', r.sig.tex], ['uPrev', prev.tex]]);
      // A decay given per 60 Hz frame, converted to the real frame time.
      gl.uniform1f(r.pPhosphor.u.uDecay, this.clearPhosphor ? 0 : Math.pow(eff.persistence, dt * 60));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      this.clearPhosphor = false;
      this.phosCur = 1 - this.phosCur;
      shown = next.tex;
    }
    // Glow: a tight and a wide halo, each blurred in two directions.
    if (eff.bloom > 0) {
      this.blur(shown, r.bloomA, true);
      this.blur(r.bloomA[1].tex, r.bloomB, false);
    }
    const layout = layoutTube(this.canvas.width, this.canvas.height, eff.bezel);
    const u = r.pTube.u;
    this.pass(r.pTube, null, [['uSig', shown], ['uBloomA', r.bloomA[1].tex], ['uBloomB', r.bloomB[1].tex]]);
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform4f(u.uScr, layout.scr.x, layout.scr.y, layout.scr.w, layout.scr.h);
    gl.uniform4f(u.uDev, layout.dev.x, layout.dev.y, layout.dev.w, layout.dev.h);
    gl.uniform2f(u.uSrcSize, SRC_W, SRC_H);
    gl.uniform1f(u.uTime, time % 1000);
    gl.uniform1f(u.uSharp, prm ? 0 : 1);
    gl.uniform1f(u.uK, eff.curvature);
    gl.uniform1f(u.uCorner, eff.corner);
    gl.uniform1f(u.uCA, eff.aberration);
    gl.uniform1f(u.uScan, eff.scanlines);
    gl.uniform2f(u.uBeam, eff.beamMin, eff.beamMax);
    gl.uniform1f(u.uMask, eff.mask);
    gl.uniform1f(u.uMaskStrength, eff.maskStrength);
    gl.uniform1f(u.uBloom, eff.bloom);
    gl.uniform1f(u.uNoise, eff.noise);
    gl.uniform1f(u.uFlicker, eff.flicker);
    gl.uniform1f(u.uVig, eff.vignette);
    gl.uniform1f(u.uBezel, eff.bezel);
    gl.uniform1f(u.uGloss, eff.gloss);
    gl.uniform1f(u.uBright, eff.brightness);
    gl.uniform1f(u.uJitter, eff.jitter);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /**
   * @param {WebGLTexture} input
   * @param {Target[]} pair intermediate and result of the two directions
   * @param {boolean} bright keep mostly the bright parts
   */
  blur(input, pair, bright) {
    const gl = this.gl;
    const r = this.res;
    const u = r.pBlur.u;
    this.pass(r.pBlur, pair[0], [['uTex', input]]);
    gl.uniform2f(u.uStep, 1.5 / pair[0].w, 0);
    gl.uniform1f(u.uBright, bright ? 1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this.pass(r.pBlur, pair[1], [['uTex', pair[0].tex]]);
    gl.uniform2f(u.uStep, 0, 1.5 / pair[0].h);
    gl.uniform1f(u.uBright, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /**
   * @param {number} clientX
   * @param {number} clientY
   */
  pointToPage(clientX, clientY) {
    const p = this.params ?? NEUTRAL;
    return this.pointWith(p.curvature, p.bezel, clientX, clientY);
  }

  destroy() {
    super.destroy();
    this.canvas.removeEventListener('webglcontextlost', this.onLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored);
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

/** Reduced look without WebGL: scanlines, glow and vignette, no curvature. */
class Context2dView extends ViewBase {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {string} preset
   * @param {number} strength
   */
  constructor(canvas, preset, strength) {
    super(canvas, preset, strength);
    this.backend = /** @type {const} */ ('2d');
    this.destroyed = false;
    this.ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
    this.page = document.createElement('canvas');
    this.page.width = SRC_W;
    this.page.height = SRC_H;
  }

  draw() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (this.srcDirty && this.rgba) {
      const data = new ImageData(new Uint8ClampedArray(this.rgba), SRC_W, SRC_H);
      /** @type {CanvasRenderingContext2D} */ (this.page.getContext('2d')).putImageData(data, 0, 0);
    }
    const p = this.params;
    const { scr } = layoutTube(w, h, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = p !== null;
    ctx.drawImage(this.page, scr.x, scr.y, scr.w, scr.h);
    if (!p) {
      return;
    }
    if (p.bloom > 0 && 'filter' in ctx) {
      ctx.filter = `blur(${Math.max(2, scr.h / 60)}px)`;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.6, p.bloom * 0.5);
      ctx.drawImage(this.page, scr.x, scr.y, scr.w, scr.h);
      ctx.filter = 'none';
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    if (p.scanlines > 0) {
      const rowH = scr.h / SRC_H;
      ctx.fillStyle = `rgba(0,0,0,${0.5 * p.scanlines})`;
      for (let r = 0; r < SRC_H; r++) {
        ctx.fillRect(scr.x, scr.y + r * rowH + rowH * 0.6, scr.w, rowH * 0.4);
      }
    }
    if (p.vignette > 0) {
      const cx = scr.x + scr.w / 2;
      const cy = scr.y + scr.h / 2;
      const g = ctx.createRadialGradient(cx, cy, scr.h * 0.3, cx, cy, scr.w * 0.62);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(0,0,0,${0.7 * p.vignette})`);
      ctx.fillStyle = g;
      ctx.fillRect(scr.x, scr.y, scr.w, scr.h);
    }
  }

  /**
   * @param {number} clientX
   * @param {number} clientY
   */
  pointToPage(clientX, clientY) {
    // draw() lays the picture out without a frame and without curvature.
    return this.pointWith(0, 0, clientX, clientY);
  }
}

