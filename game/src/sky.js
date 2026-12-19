// sky.js — the sunset: a vertical gradient, a low sun with glow, two drifting
// cloud decks and early stars, all sampled by view bearing so the sky stays
// glued to the world while the camera turns and banks.

import { rgb, mixColor } from './framebuffer.js';
import { DEG } from './camera.js';

export const SUN = { heading: 263 * DEG, elevation: 5.5 * DEG };
export const FOG = rgb(238, 150, 110);
export const FOG_SUN = rgb(255, 196, 128);

const STOPS = [
  [0.0, rgb(38, 44, 92)],    // zenith indigo
  [0.34, rgb(86, 74, 138)],  // violet
  [0.52, rgb(196, 102, 128)],// rose
  [0.66, rgb(244, 140, 96)], // apricot
  [0.78, rgb(255, 196, 128)],// pale gold at the horizon
  [1.0, rgb(255, 214, 150)],
];

function gradientAt(t) {
  t = Math.max(0, Math.min(1, t));
  for (let i = 1; i < STOPS.length; i++) {
    if (t <= STOPS[i][0]) {
      const [t0, c0] = STOPS[i - 1], [t1, c1] = STOPS[i];
      return mixColor(c0, c1, (t - t0) / (t1 - t0));
    }
  }
  return STOPS[STOPS.length - 1][1];
}

// Cloud decks pre-rendered once: soft noise blobs, warm-lit tops, violet bellies.
function makeCloudDeck(seed, coverage, warm) {
  const w = 1024, h = 160;
  const data = new Float32Array(w * h);
  let s = seed;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const blobs = [];
  for (let i = 0; i < 260; i++) {
    blobs.push({ x: rand() * w, y: h * (0.25 + rand() * 0.6), r: 18 + rand() * 70, a: 0.25 + rand() * 0.75 });
  }
  for (const b of blobs) {
    const x0 = Math.floor(b.x - b.r), x1 = Math.ceil(b.x + b.r);
    const y0 = Math.max(0, Math.floor(b.y - b.r * 0.36)), y1 = Math.min(h - 1, Math.ceil(b.y + b.r * 0.36));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = (x - b.x) / b.r, dy = (y - b.y) / (b.r * 0.36);
        const d = dx * dx + dy * dy;
        if (d < 1) {
          const xx = ((x % w) + w) % w;
          data[y * w + xx] = Math.min(1, data[y * w + xx] + b.a * (1 - d) * (1 - d) * coverage);
        }
      }
    }
  }
  return { w, h, data, warm };
}

export function buildSky() {
  const decks = [makeCloudDeck(12345, 1.25, 1), makeCloudDeck(987, 1.0, 0.55)];
  const stars = [];
  let s = 555;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 420; i++) stars.push({ az: rand() * Math.PI * 2, el: 0.35 + rand() * 1.1, b: 0.3 + rand() * 0.7 });
  return { decks, stars };
}

export function drawSky(fb, cam, sky, time) {
  const { w, h } = fb;
  const horizonY = h / 2 + Math.tan(cam.pitch) * cam.focal;
  const rollSlope = Math.tan(cam.roll);
  // Gradient rows, tilted by roll per column band.
  for (let y = 0; y < h; y++) {
    const t = 0.78 - (horizonY - y) / (h * 0.95);
    const c = gradientAt(t);
    if (Math.abs(rollSlope) < 0.01) {
      fb.px.fill(c, y * w, y * w + w);
    } else {
      for (let x = 0; x < w; x++) {
        const yy = y + rollSlope * (x - w / 2);
        const tt = 0.78 - (horizonY - yy) / (h * 0.95);
        fb.px[y * w + x] = gradientAt(tt);
      }
    }
  }
  // Stars fade in away from the sun and above the rose band.
  for (const st of sky.stars) {
    let dAz = st.az - cam.heading;
    while (dAz > Math.PI) dAz -= Math.PI * 2;
    while (dAz < -Math.PI) dAz += Math.PI * 2;
    if (Math.abs(dAz) > 0.75) continue;
    const x = w / 2 + Math.tan(dAz) * cam.focal;
    const y = horizonY - Math.tan(st.el - cam.pitch) * cam.focal - rollSlope * (x - w / 2);
    if (y < 0 || y > h * 0.55) continue;
    const fade = Math.max(0, 1 - y / (h * 0.55)) * st.b;
    if (fade > 0.08) fb.add(x, y, rgb(255, 255, 255), fade * 0.8);
  }
  // Cloud decks: u from bearing, v from elevation, slow drift.
  const decksCfg = [
    { elTop: 0.44, elBot: 0.045, drift: 0.0016, alpha: 0.85 },
    { elTop: 0.25, elBot: 0.01, drift: 0.0035, alpha: 0.95 },
  ];
  sky.decks.forEach((deck, di) => {
    const cfg = decksCfg[di];
    const yTop = horizonY - Math.tan(cfg.elTop - cam.pitch) * cam.focal;
    const yBot = horizonY - Math.tan(cfg.elBot - cam.pitch) * cam.focal;
    if (yBot < 0 || yTop > h) return;
    const lit = mixColor(rgb(168, 118, 168), rgb(255, 216, 172), deck.warm);
    const belly = mixColor(rgb(88, 70, 132), rgb(168, 88, 124), deck.warm);
    for (let y = Math.max(0, Math.floor(yTop)); y < Math.min(h, yBot); y++) {
      const v = (y - yTop) / (yBot - yTop);
      const row = Math.min(deck.h - 1, Math.floor(v * deck.h));
      const col = mixColor(lit, belly, v);
      for (let x = 0; x < w; x += 2) {
        const az = cam.heading + Math.atan((x - w / 2) / cam.focal) + time * cfg.drift;
        let u = Math.floor(((az / (Math.PI * 2)) % 1 + 1) % 1 * deck.w);
        const a = deck.data[row * deck.w + u] * cfg.alpha * Math.min(1, v * 5) * Math.min(1, (1 - v) * 5);
        if (a > 0.03) {
          fb.blend(x, y, col, a);
          fb.blend(x + 1, y, col, a);
        }
      }
    }
  });
  // Sun disc and glow, projected like any world direction.
  let dAz = SUN.heading - cam.heading;
  while (dAz > Math.PI) dAz -= Math.PI * 2;
  while (dAz < -Math.PI) dAz += Math.PI * 2;
  if (Math.abs(dAz) < 1.1) {
    const sx = w / 2 + Math.tan(dAz) * cam.focal;
    const sy = horizonY - Math.tan(SUN.elevation - cam.pitch) * cam.focal - rollSlope * (sx - w / 2);
    const r = cam.focal * 0.021;
    fb.glow(sx, sy, r * 9, rgb(255, 170, 90), 0.55);
    fb.glow(sx, sy, r * 3.2, rgb(255, 205, 140), 0.8);
    fb.circle(sx, sy, r, rgb(255, 244, 214), true);
  }
}
