// hud.js — flight instruments drawn over the world: heading tape, airspeed and
// altitude readouts, attitude ball, fuel and damage bars, mission panel and a
// target marker that points at the next ring wherever it sits.

import { rgb, mixColor } from './framebuffer.js';
import { drawText, textWidth } from './font.js';
import { project, DEG } from './camera.js';

export const INK = rgb(248, 243, 230);
export const GOLD = rgb(255, 199, 84);
export const TEAL = rgb(110, 235, 205);
export const PANEL = rgb(16, 22, 44);
export const OUTLINE = rgb(10, 12, 28);

export function drawHud(fb, cam, game, minimal = false) {
  const s = fb.h / 720;
  const plane = game.plane;
  drawHeadingTape(fb, plane, s);
  if (!minimal) {
    drawSpeedPanel(fb, plane, s);
    drawAltitudePanel(fb, plane, game.verticalSpeed, s);
    drawFuelPanel(fb, plane, s);
    drawAttitude(fb, plane, s);
  }
  drawMissionPanel(fb, game, s);
  if (game.nextRing) drawTargetMarker(fb, cam, game, s);
  if (game.banner && game.bannerT > 0) {
    const a = Math.min(1, game.bannerT);
    const y = fb.h * 0.24;
    drawText(fb, game.banner, fb.w / 2, y, mixColor(PANEL, GOLD, a), Math.round(5 * s) || 5, 'center', OUTLINE);
    if (game.bannerSub) drawText(fb, game.bannerSub, fb.w / 2, y + 46 * s, mixColor(PANEL, INK, a), 2, 'center', OUTLINE);
  }
  if (game.hint) {
    drawText(fb, game.hint, fb.w / 2, minimal ? fb.h - 248 * s : fb.h - 40 * s, game.hintColor || INK, 2, 'center', OUTLINE);
  }
}

function drawHeadingTape(fb, plane, s) {
  const w = 470 * s, h = 40 * s, x = fb.w / 2 - w / 2, y = 14 * s;
  fb.panel(x, y, w, h, PANEL, rgb(90, 100, 140));
  const heading = ((plane.heading / DEG) % 360 + 360) % 360;
  const pxPerDeg = w / 90;
  for (let d = -50; d <= 50; d += 5) {
    const deg = Math.round((heading + d) / 5) * 5;
    const offset = ((deg - heading + 540) % 360) - 180;
    const tx = fb.w / 2 + offset * pxPerDeg;
    if (tx < x + 4 || tx > x + w - 4) continue;
    const norm = ((deg % 360) + 360) % 360;
    if (norm % 30 === 0) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[norm] || String(norm / 10).padStart(2, '0');
      drawText(fb, label, tx, y + 6 * s, norm % 90 === 0 ? GOLD : INK, 2, 'center');
      fb.line(tx, y + h - 12 * s, tx, y + h - 3 * s, INK, 2);
    } else {
      fb.line(tx, y + h - 8 * s, tx, y + h - 3 * s, rgb(150, 160, 190), 1);
    }
  }
  // Centre caret and digital heading.
  fb.line(fb.w / 2, y + h, fb.w / 2 - 7 * s, y + h + 10 * s, GOLD, 2);
  fb.line(fb.w / 2, y + h, fb.w / 2 + 7 * s, y + h + 10 * s, GOLD, 2);
  drawText(fb, String(Math.round(heading)).padStart(3, '0') + '°', fb.w / 2, y + h + 14 * s, GOLD, 2, 'center', OUTLINE);
}

function drawSpeedPanel(fb, plane, s) {
  const w = 168 * s, h = 92 * s, x = 18 * s, y = fb.h - h - 18 * s;
  fb.panel(x, y, w, h, PANEL, rgb(90, 100, 140));
  drawText(fb, 'AIRSPEED', x + 12 * s, y + 9 * s, TEAL, 2);
  const knots = Math.round(plane.speed * 1.944);
  drawText(fb, String(knots), x + 12 * s, y + 30 * s, knots < 45 && plane.speed > 3 ? rgb(255, 110, 90) : INK, 4, 'left', OUTLINE);
  drawText(fb, 'KT', x + w - 34 * s, y + 44 * s, INK, 2);
  // Throttle bar.
  const bx = x + 12 * s, bw = w - 24 * s, by = y + h - 18 * s;
  fb.fillRect(bx, by, bw, 7 * s, rgb(40, 48, 78));
  fb.fillRect(bx, by, bw * plane.throttle, 7 * s, GOLD);
}

function drawAltitudePanel(fb, plane, verticalSpeed, s) {
  const w = 188 * s, h = 92 * s, x = fb.w - w - 18 * s, y = fb.h - h - 18 * s;
  fb.panel(x, y, w, h, PANEL, rgb(90, 100, 140));
  drawText(fb, 'ALTITUDE', x + 12 * s, y + 9 * s, TEAL, 2);
  const feet = Math.max(0, Math.round(plane.y * 3.281));
  drawText(fb, String(feet), x + 12 * s, y + 30 * s, INK, 4, 'left', OUTLINE);
  drawText(fb, 'FT', x + w - 34 * s, y + 44 * s, INK, 2);
  const fpm = Math.round(verticalSpeed * 196.85);
  const arrow = fpm > 60 ? '+' : fpm < -60 ? '-' : '=';
  drawText(fb, arrow + Math.abs(fpm) + ' FPM', x + 12 * s, y + h - 22 * s,
    fpm < -700 ? rgb(255, 110, 90) : rgb(170, 220, 200), 2);
}

function drawMissionPanel(fb, game, s) {
  const w = 252 * s, h = 92 * s, x = 18 * s, y = 14 * s;
  fb.panel(x, y, w, h, PANEL, rgb(90, 100, 140));
  drawText(fb, game.mission.name, x + 12 * s, y + 9 * s, GOLD, 2);
  const rings = game.mission.rings.length;
  const line2 = rings ? `RINGS ${game.ringsDone}/${rings}` : 'EXPLORE THE ISLES';
  drawText(fb, line2, x + 12 * s, y + 34 * s, INK, 2);
  drawText(fb, 'SCORE ' + game.score, x + 12 * s, y + 58 * s, TEAL, 2);
  if (game.mission.timeLimit) {
    const left = Math.max(0, game.mission.timeLimit - game.elapsed);
    const mm = Math.floor(left / 60), ss = Math.floor(left % 60);
    drawText(fb, `${mm}:${String(ss).padStart(2, '0')}`, x + w - 12 * s, y + 34 * s,
      left < 45 ? rgb(255, 110, 90) : INK, 3, 'right', OUTLINE);
  }
}

function drawFuelPanel(fb, plane, s) {
  const w = 188 * s, h = 64 * s, x = fb.w - w - 18 * s, y = 14 * s;
  fb.panel(x, y, w, h, PANEL, rgb(90, 100, 140));
  drawText(fb, 'FUEL', x + 12 * s, y + 8 * s, TEAL, 2);
  const bx = x + 12 * s, bw = w - 24 * s;
  fb.fillRect(bx, y + 28 * s, bw, 8 * s, rgb(40, 48, 78));
  fb.fillRect(bx, y + 28 * s, bw * plane.fuel, 8 * s, plane.fuel < 0.18 ? rgb(255, 110, 90) : TEAL);
  if (plane.damage > 0.02) {
    drawText(fb, 'DAMAGE', x + 12 * s, y + 42 * s, rgb(255, 150, 110), 1);
    fb.fillRect(bx + 62 * s, y + 43 * s, bw - 62 * s, 6 * s, rgb(40, 48, 78));
    fb.fillRect(bx + 62 * s, y + 43 * s, (bw - 62 * s) * Math.min(1, plane.damage), 6 * s, rgb(255, 110, 90));
  }
}

function drawAttitude(fb, plane, s) {
  const cx = fb.w / 2, cy = fb.h - 78 * s, r = 44 * s;
  fb.circle(cx, cy, r + 3 * s, PANEL, true);
  const roll = plane.roll, pitchPx = Math.max(-r, Math.min(r, plane.pitch * r * 1.5));
  for (let y = -r; y <= r; y += 2) {
    const half = Math.sqrt(r * r - y * y);
    for (let x = -half; x <= half; x += 2) {
      // Rotate the sample by roll; above the horizon line is sky, below ground.
      const ry = x * Math.sin(roll) + y * Math.cos(roll);
      const c = ry < pitchPx ? rgb(96, 140, 196) : rgb(150, 96, 58);
      fb.fillRect(cx + x - 1, cy + y - 1, 2, 2, c);
    }
  }
  fb.circle(cx, cy, r, rgb(150, 165, 205), false);
  // Fixed aircraft symbol.
  fb.line(cx - 26 * s, cy, cx - 8 * s, cy, GOLD, 3);
  fb.line(cx + 8 * s, cy, cx + 26 * s, cy, GOLD, 3);
  fb.fillRect(cx - 2 * s, cy - 2 * s, 4 * s, 4 * s, GOLD);
}

function drawTargetMarker(fb, cam, game, s) {
  const ring = game.nextRing;
  const dx = ring.x - game.plane.x, dy = ring.y - game.plane.y, dz = ring.z - game.plane.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const p = project(cam, ring.x, ring.y, ring.z);
  const margin = 70 * s;
  if (p && p[0] > margin && p[0] < fb.w - margin && p[1] > margin && p[1] < fb.h - margin) {
    const r = 11 * s + 2.5 * Math.sin(game.time * 4.2) * s;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const x0 = p[0] + Math.cos(a) * r, y0 = p[1] + Math.sin(a) * r;
      fb.line(x0, y0, x0 + Math.cos(a + 0.5) * r * 0.45, y0 + Math.sin(a + 0.5) * r * 0.45, GOLD, 3);
    }
    drawText(fb, Math.round(dist) + 'M', p[0], p[1] + r + 8 * s, GOLD, 2, 'center', OUTLINE);
  } else {
    // Edge arrow pointing toward the ring.
    let ang;
    if (p) ang = Math.atan2(p[1] - fb.h / 2, p[0] - fb.w / 2);
    else {
      const bearing = Math.atan2(dx, -dz);
      let rel = bearing - game.plane.heading;
      ang = Math.atan2(-Math.cos(rel), Math.sin(rel));
    }
    const ex = fb.w / 2 + Math.cos(ang) * (fb.w / 2 - margin);
    const ey = fb.h / 2 + Math.sin(ang) * (fb.h / 2 - margin);
    const tip = [ex + Math.cos(ang) * 18 * s, ey + Math.sin(ang) * 18 * s];
    const left = [ex + Math.cos(ang + 2.5) * 14 * s, ey + Math.sin(ang + 2.5) * 14 * s];
    const right = [ex + Math.cos(ang - 2.5) * 14 * s, ey + Math.sin(ang - 2.5) * 14 * s];
    fb.line(tip[0], tip[1], left[0], left[1], GOLD, 4);
    fb.line(tip[0], tip[1], right[0], right[1], GOLD, 4);
    fb.line(left[0], left[1], right[0], right[1], GOLD, 3);
    drawText(fb, Math.round(dist) + 'M', ex, ey + 22 * s, GOLD, 2, 'center', OUTLINE);
  }
}
