// cockpit.js — the inside view: a glareshield, window pillars and six lit
// round instruments with live needles, drawn over the world render.

import { rgb, mixColor } from './framebuffer.js';
import { drawText } from './font.js';
import { INK, GOLD, TEAL, OUTLINE } from './hud.js';
import { DEG } from './camera.js';

const PANEL_DARK = rgb(30, 32, 42);
const PANEL_EDGE = rgb(74, 70, 84);
const FACE = rgb(18, 20, 30);
const GLOW = rgb(255, 214, 150);

export function drawCockpit(fb, game) {
  const { w, h } = fb;
  const s = h / 720;
  const plane = game.plane;
  const dashTop = h - 205 * s;
  // Window pillars.
  for (let y = 0; y < dashTop + 40 * s; y++) {
    const t = y / h;
    const lw = (16 + t * 86) * s;
    fb.px.fill(PANEL_DARK, y * w, y * w + Math.floor(lw));
    fb.px.fill(PANEL_DARK, y * w + w - Math.floor(lw), y * w + w);
    fb.set(lw, y, PANEL_EDGE); fb.set(w - lw, y, PANEL_EDGE);
  }
  // Glareshield with a soft top curve.
  for (let x = 0; x < w; x++) {
    const curve = Math.pow(Math.abs(x - w / 2) / (w / 2), 2) * 46 * s;
    const top = Math.floor(dashTop + curve);
    fb.px.fill(PANEL_EDGE, top * w + x, top * w + x + 1);
    for (let y = top + 2; y < h; y++) fb.px[y * w + x] = PANEL_DARK;
  }
  // Warm instrument backlight wash.
  fb.glow(w / 2, h - 90 * s, 330 * s, GLOW, 0.16);

  const cy = h - 104 * s, r = 52 * s, gap = 122 * s;
  const cx0 = w / 2 - gap * 2.5;
  gauge(fb, cx0, cy, r, 'KT', plane.speed * 1.944, 0, 190, (v) => v % 40 === 0 ? String(v) : '');
  attitudeGauge(fb, cx0 + gap, cy, r, plane);
  gauge(fb, cx0 + gap * 2, cy, r, 'ALT', plane.y * 3.281, 0, 3000, (v) => v % 1000 === 0 ? String(v / 100) : '');
  headingGauge(fb, cx0 + gap * 3, cy, r, plane);
  gauge(fb, cx0 + gap * 4, cy, r, 'VSI', game.verticalSpeed * 196.85, -2000, 2000, (v) => v === 0 ? '0' : '');
  gauge(fb, cx0 + gap * 5, cy, r, 'FUEL', plane.fuel, 0, 1, (v) => v === 0 ? 'E' : v === 1 ? 'F' : '');

  // Throttle quadrant and a little brass plaque.
  const qx = w - 118 * s, qy = h - 66 * s;
  fb.panel(qx - 8 * s, qy - 34 * s, 92 * s, 58 * s, rgb(22, 24, 34), PANEL_EDGE);
  fb.line(qx, qy, qx + 66 * s, qy - plane.throttle * 26 * s, GOLD, 4);
  fb.circle(qx + 66 * s, qy - plane.throttle * 26 * s, 7 * s, rgb(232, 84, 70), true);
  drawText(fb, 'THROTTLE', qx, qy + 10 * s, TEAL, 1);
  drawText(fb, 'SKYLARK', 44 * s, h - 40 * s, GOLD, 2, 'left', OUTLINE);
  drawText(fb, 'MAIL PLANE No.7', 44 * s, h - 22 * s, rgb(180, 186, 205), 1);
}

function gauge(fb, cx, cy, r, label, value, min, max, tickLabel) {
  fb.circle(cx, cy, r + 4, rgb(96, 92, 104), true);
  fb.circle(cx, cy, r, FACE, true);
  fb.glow(cx, cy, r, GLOW, 0.20);
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const v = min + ((max - min) * i) / steps;
    const a = Math.PI * 0.75 + (i / steps) * Math.PI * 1.5;
    const x0 = cx + Math.cos(a) * r * 0.82, y0 = cy + Math.sin(a) * r * 0.82;
    const x1 = cx + Math.cos(a) * r * 0.95, y1 = cy + Math.sin(a) * r * 0.95;
    fb.line(x0, y0, x1, y1, INK, 2);
    const text = tickLabel(Math.round(v * 10) / 10);
    if (text) drawText(fb, text, cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62 - 6, INK, 1, 'center');
  }
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const a = Math.PI * 0.75 + t * Math.PI * 1.5;
  fb.line(cx, cy, cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8, rgb(255, 120, 80), 3);
  fb.circle(cx, cy, 5, GOLD, true);
  drawText(fb, label, cx, cy + r * 0.42, TEAL, 1, 'center');
}

function attitudeGauge(fb, cx, cy, r, plane) {
  fb.circle(cx, cy, r + 4, rgb(96, 92, 104), true);
  const pitchPx = Math.max(-r, Math.min(r, plane.pitch * r * 1.5));
  for (let y = -r; y <= r; y += 2) {
    const half = Math.sqrt(r * r - y * y);
    for (let x = -half; x <= half; x += 2) {
      const ry = x * Math.sin(plane.roll) + y * Math.cos(plane.roll);
      fb.fillRect(cx + x - 1, cy + y - 1, 2, 2, ry < pitchPx ? rgb(96, 140, 196) : rgb(150, 96, 58));
    }
  }
  fb.glow(cx, cy, r, GLOW, 0.14);
  fb.line(cx - r * 0.55, cy, cx - r * 0.16, cy, GOLD, 3);
  fb.line(cx + r * 0.16, cy, cx + r * 0.55, cy, GOLD, 3);
  fb.circle(cx, cy, 4, GOLD, true);
}

function headingGauge(fb, cx, cy, r, plane) {
  fb.circle(cx, cy, r + 4, rgb(96, 92, 104), true);
  fb.circle(cx, cy, r, FACE, true);
  fb.glow(cx, cy, r, GLOW, 0.20);
  const heading = plane.heading / DEG;
  for (let d = 0; d < 360; d += 30) {
    const a = (d - heading) * DEG - Math.PI / 2;
    const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[d] || String(d / 10);
    drawText(fb, label, cx + Math.cos(a) * r * 0.66, cy + Math.sin(a) * r * 0.66 - 6,
      d % 90 === 0 ? GOLD : INK, 1, 'center');
    fb.line(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86,
            cx + Math.cos(a) * r * 0.96, cy + Math.sin(a) * r * 0.96, INK, 2);
  }
  // Fixed lubber line and plane symbol.
  fb.line(cx, cy - r * 0.98, cx, cy - r * 0.8, rgb(255, 120, 80), 3);
  fb.line(cx, cy - 12, cx, cy + 12, GOLD, 3);
  fb.line(cx - 14, cy + 2, cx + 14, cy + 2, GOLD, 3);
}
