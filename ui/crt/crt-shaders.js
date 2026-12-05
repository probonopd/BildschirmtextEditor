/*
 * Copyright (c) 2026 Simon Peter
 *
 * SPDX-License-Identifier: BSD-2-Clause
 */

/**
 * @file GLSL ES 1.00 sources of the CRT renderer. The color and barrel math mirrors
 * crt-math.js. Written from scratch; the beam is a plain Gaussian whose width grows with
 * the brightness of the pixel, as a brighter electron beam is wider on a real tube.
 */

export const VERTEX = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

/** Signal stage: what the cable does to the picture before the tube sees it. */
export const SIGNAL = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uSrc;
uniform vec2 uTexel;
uniform float uMode;
uniform float uChromaSigma;
uniform float uLumaSigma;
uniform float uGhost;

vec3 toYuv(vec3 c) {
  float y = dot(c, vec3(0.299, 0.587, 0.114));
  return vec3(y, (c.b - y) * 0.492, (c.r - y) * 0.877);
}
vec3 toRgb(vec3 v) {
  float b = v.x + v.y / 0.492;
  float r = v.x + v.z / 0.877;
  float g = (v.x - 0.299 * r - 0.114 * b) / 0.587;
  return vec3(r, g, b);
}

void main() {
  vec3 own = texture2D(uSrc, vUv).rgb;
  if (uMode < 0.5) {
    gl_FragColor = vec4(own, 1.0);
    return;
  }
  float yw = 0.0;
  float cw = 0.0;
  float y = 0.0;
  vec2 uv = vec2(0.0);
  for (int i = -4; i <= 4; i++) {
    float fi = float(i);
    vec3 s = toYuv(texture2D(uSrc, vUv + vec2(fi * uTexel.x, 0.0)).rgb);
    float wl = uLumaSigma > 0.0 ? exp(-fi * fi / (2.0 * uLumaSigma * uLumaSigma)) : (i == 0 ? 1.0 : 0.0);
    float wc = exp(-fi * fi / (2.0 * uChromaSigma * uChromaSigma));
    y += s.x * wl;
    yw += wl;
    uv += s.yz * wc;
    cw += wc;
  }
  vec3 c = toRgb(vec3(y / yw, (uv / cw) * 0.92));
  if (uGhost > 0.0) {
    // An echo of the signal arrives a few pixels late, a little weaker and without color.
    float e = dot(texture2D(uSrc, vUv - vec2(3.0 * uTexel.x, 0.0)).rgb, vec3(0.299, 0.587, 0.114));
    c = (c + uGhost * vec3(e)) / (1.0 + uGhost);
  }
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

/** Phosphor: a lit spot fades out over a few frames. */
export const PHOSPHOR = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uSig;
uniform sampler2D uPrev;
uniform float uDecay;
void main() {
  vec3 cur = texture2D(uSig, vUv).rgb;
  // The subtraction keeps 8 bit rounding from leaving a faint ghost that never fades.
  vec3 old = max(texture2D(uPrev, vUv).rgb * uDecay - 1.5 / 255.0, 0.0);
  gl_FragColor = vec4(max(cur, old), 1.0);
}
`;

/** One direction of a separable blur; the first level also keeps mostly the bright parts. */
export const BLUR = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uStep;
uniform float uBright;
void main() {
  vec3 sum = vec3(0.0);
  float wsum = 0.0;
  for (int i = -4; i <= 4; i++) {
    float fi = float(i);
    float w = exp(-fi * fi / 8.0);
    vec3 c = texture2D(uTex, vUv + uStep * fi).rgb;
    if (uBright > 0.5) {
      c = c * c;
    }
    sum += c * w;
    wsum += w;
  }
  gl_FragColor = vec4(sum / wsum, 1.0);
}
`;

/** The tube: geometry, beam, mask, glow, noise and the frame around the glass. */
export const TUBE = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uSig;
uniform sampler2D uBloomA;
uniform sampler2D uBloomB;
uniform vec2 uRes;
uniform vec4 uScr;
uniform vec4 uDev;
uniform vec2 uSrcSize;
uniform float uTime;
uniform float uSharp;
uniform float uK;
uniform float uCorner;
uniform float uCA;
uniform float uScan;
uniform vec2 uBeam;
uniform float uMask;
uniform float uMaskStrength;
uniform float uBloom;
uniform float uNoise;
uniform float uFlicker;
uniform float uVig;
uniform float uBezel;
uniform float uGloss;
uniform float uBright;
uniform float uJitter;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float sdRound(vec2 p, vec2 hs, float r) {
  vec2 d = abs(p) - hs + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

vec3 lin(vec3 c) { return c * c; }

// One row of the picture as the beam sees it, in linear light; x is already skewed.
vec3 rowAt(float x, float row) {
  vec3 c = texture2D(uSig, vec2(x, (row + 0.5) / uSrcSize.y)).rgb;
  return c;
}

void main() {
  vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 p = ((frag - uScr.xy) / uScr.zw) * 2.0 - 1.0;
  vec2 q = vec2(p.x * (1.0 + uK * p.y * p.y), p.y * (1.0 + uK * p.x * p.x));
  float px = 2.0 / uScr.z;
  float cr = max(uCorner, 0.0);
  float sd = sdRound(q, vec2(1.0), cr);
  float inside = 1.0 - smoothstep(-px * 1.5, px * 1.5, sd);
  // Outside the glass, light of the picture still falls onto the frame.
  vec2 qc = clamp(q, -1.0, 1.0);
  vec2 uvc = qc * 0.5 + 0.5;

  vec3 col = vec3(0.0);
  float r2 = dot(p, p);
  if (inside > 0.0) {
    vec2 uv = q * 0.5 + 0.5;
    float rowF = uv.y * uSrcSize.y;
    if (uSharp > 0.5) {
      vec2 s = (floor(uv * uSrcSize) + 0.5) / uSrcSize;
      col = texture2D(uSig, s).rgb;
    } else {
      float row0 = floor(rowF);
      float d = rowF - row0 - 0.5;
      float frame = floor(uTime * 50.0);
      vec3 acc = vec3(0.0);
      for (int k = -1; k <= 1; k++) {
        float row = row0 + float(k);
        float jh = hash(vec2(row, frame));
        float jit = uJitter * ((jh - 0.5) * step(0.7, hash(vec2(row + 17.0, frame))) * 3.0
                     + 0.3 * sin(row * 0.11 + uTime * 1.7)) / uSrcSize.x;
        float ca = uCA * r2;
        // Red and blue land on slightly different places, more so toward the edge.
        vec2 qr = q * (1.0 + ca);
        vec2 qb = q * (1.0 - ca);
        float rr = clamp(row, 0.0, uSrcSize.y - 1.0);
        vec3 c;
        c.r = rowAt(qr.x * 0.5 + 0.5 + jit, rr).r;
        c.g = rowAt(uv.x + jit, rr).g;
        c.b = rowAt(qb.x * 0.5 + 0.5 + jit, rr).b;
        if (row < 0.0 || row > uSrcSize.y - 1.0) {
          c = vec3(0.0);
        }
        vec3 l = lin(c);
        float dd = d - float(k);
        // The beam of a bright pixel is wider, so bright areas fill the gap between rows.
        vec3 sig = mix(vec3(uBeam.x), vec3(uBeam.y), l);
        vec3 w = exp(-dd * dd / (2.0 * sig * sig));
        vec3 gain = 1.0 / clamp(sig * 2.5066, 0.5, 1.0);
        vec3 beam = w * gain;
        vec3 centerOnly = abs(float(k)) < 0.5 ? vec3(1.0) : vec3(0.0);
        acc += l * mix(centerOnly, beam, uScan);
      }
      col = sqrt(clamp(acc, 0.0, 1.5));
    }

    if (uMask > 0.5) {
      float ph = uMask < 1.5 ? fract(frag.x / 3.0)
                  : fract((frag.x + 1.5 * mod(floor(frag.y / 3.0), 2.0)) / 3.0);
      vec3 centers = vec3(0.1667, 0.5, 0.8333);
      vec3 dist = abs(vec3(ph) - centers);
      dist = min(dist, 1.0 - dist);
      vec3 mk = clamp(1.0 - dist * 2.6, 0.0, 1.0);
      float rowGap = uMask < 1.5 ? 1.0 : 1.0 - 0.5 * smoothstep(0.55, 0.95, abs(fract(frag.y / 3.0) * 2.0 - 1.0));
      col *= mix(vec3(1.0), (0.4 + 0.6 * mk) * 1.3 * rowGap, uMaskStrength);
    }

    vec3 glow = texture2D(uBloomA, uvc).rgb * 0.6
              + texture2D(uBloomB, uvc).rgb * 0.7;
    col = sqrt(col * col + glow * uBloom);

    float n = hash(vec2(floor(frag.x / 1.5), frag.y) + vec2(fract(uTime) * 97.0, uTime));
    col += (n - 0.5) * uNoise;
    float fl = sin(uTime * 31.4 + uv.y * 3.0) * 0.5 + (hash(vec2(floor(uTime * 60.0), 3.0)) - 0.5)
             + 0.5 * sin((uv.y - uTime * 0.12) * 6.2832);
    col *= 1.0 + uFlicker * fl;
    col *= 1.0 - uVig * r2 * 0.5;
    float g = exp(-dot(p - vec2(-0.45, -0.55), p - vec2(-0.45, -0.55)) * 2.2);
    col += uGloss * g * vec3(0.9, 0.95, 1.0) * 0.5;
    col *= uBright;
  }
  col *= inside;

  if (uBezel > 0.0) {
    vec2 sc = uScr.xy + uScr.zw * 0.5;
    float pxCorner = cr * uScr.z * 0.5;
    float dScr = sdRound(frag - sc, uScr.zw * 0.5, pxCorner);
    vec2 dc = uDev.xy + uDev.zw * 0.5;
    float dDev = sdRound(frag - dc, uDev.zw * 0.5, uScr.w * uBezel * 0.8);
    if (dScr > -1.0 && dDev < 0.0) {
      float m = uScr.w * uBezel;
      float vy = (frag.y - uDev.y) / uDev.w;
      vec3 plastic = vec3(0.075, 0.07, 0.065) * (1.0 + 0.5 * (1.0 - clamp(vy * 3.0, 0.0, 1.0)));
      // A recess around the glass and a light rim on the outer edge of the frame.
      plastic *= 0.35 + 0.65 * smoothstep(0.0, m * 0.6, dScr);
      plastic += vec3(0.10) * (1.0 - smoothstep(0.0, 2.5, -dDev)) * 0.6;
      float spill = exp(-max(dScr, 0.0) / (m * 0.8));
      vec3 light = texture2D(uBloomB, uvc).rgb * uBloom * 0.5 * spill;
      vec3 b = plastic + light;
      float a = smoothstep(-1.0, 0.0, dScr) * (1.0 - smoothstep(-1.0, 0.5, dDev));
      col = mix(col, b, a);
    }
  }
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
