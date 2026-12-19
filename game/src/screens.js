// screens.js — title menu with mission cards, and the debrief screens that
// close a sortie: delivery stamped, landing graded, or wreckage explained.

import { rgb, mixColor } from './framebuffer.js';
import { drawText } from './font.js';
import { INK, GOLD, TEAL, PANEL, OUTLINE } from './hud.js';
import { MISSIONS } from './missions.js';

export function drawMenu(fb, game) {
  const s = fb.h / 720;
  // Soft darkening at the top so the title sits on the sky.
  for (let y = 0; y < fb.h * 0.34; y++) {
    const a = 0.42 * (1 - y / (fb.h * 0.34));
    for (let x = 0; x < fb.w; x += 2) { fb.blend(x, y, rgb(14, 16, 40), a); fb.blend(x + 1, y, rgb(14, 16, 40), a); }
  }
  drawText(fb, 'SKYLARK COURIER', fb.w / 2, 44 * s, GOLD, 9, 'center', OUTLINE);
  drawText(fb, 'SUNSET MAIL RUNS OVER THE ARCHIPELAGO', fb.w / 2, 44 * s + 76 * s, INK, 2, 'center', OUTLINE);

  const cardW = 268 * s, cardH = 148 * s, gap = 18 * s;
  const totalW = cardW * MISSIONS.length + gap * (MISSIONS.length - 1);
  const x0 = fb.w / 2 - totalW / 2, y0 = fb.h - cardH - 118 * s;
  MISSIONS.forEach((mission, i) => {
    const x = x0 + i * (cardW + gap);
    const selected = i === game.menuIndex;
    fb.panel(x, y0, cardW, cardH, selected ? rgb(38, 34, 66) : PANEL, selected ? GOLD : rgb(90, 100, 140));
    if (selected) fb.panel(x + 3, y0 + 3, cardW - 6, cardH - 6, rgb(38, 34, 66), GOLD);
    drawText(fb, String(i + 1), x + 14 * s, y0 + 12 * s, selected ? GOLD : TEAL, 3, 'left', OUTLINE);
    drawText(fb, mission.name, x + 44 * s, y0 + 16 * s, selected ? GOLD : INK, 2);
    wrapText(fb, mission.tagline, x + 14 * s, y0 + 52 * s, cardW - 28 * s, rgb(205, 212, 232), 2, s);
    const meta = mission.rings.length ? `${mission.rings.length} RINGS+LAND` : 'NO OBJECTIVE';
    const extra = mission.timeLimit ? ` ${mission.timeLimit / 60}MIN` : '';
    drawText(fb, meta + extra, x + 14 * s, y0 + cardH - 30 * s, TEAL, 2);
  });
  drawText(fb, 'PRESS 1-4 OR CLICK A CARD, THEN ENTER TO FLY', fb.w / 2, fb.h - 84 * s, INK, 2, 'center', OUTLINE);
  drawText(fb, 'W/S THROTTLE   ARROWS OR MOUSE STEER   SPACE BRAKE   C COCKPIT   R RESTART   M SOUND',
    fb.w / 2, fb.h - 52 * s, rgb(190, 198, 222), 2, 'center', OUTLINE);
}

function wrapText(fb, text, x, y, maxW, color, scale, s) {
  const words = text.split(' ');
  let line = '', ly = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (trial.length * 6 * scale > maxW && line) {
      drawText(fb, line, x, ly, color, scale);
      ly += 20 * s; line = word;
    } else line = trial;
  }
  if (line) drawText(fb, line, x, ly, color, scale);
}

export function drawDebrief(fb, game) {
  const s = fb.h / 720;
  const w = 560 * s, h = 380 * s;
  const x = fb.w / 2 - w / 2, y = fb.h / 2 - h / 2;
  for (let yy = 0; yy < fb.h; yy += 2) {
    for (let xx = 0; xx < fb.w; xx += 2) fb.blend(xx, yy, rgb(10, 12, 30), 0.35);
  }
  fb.panel(x, y, w, h, PANEL, GOLD);
  const result = game.result;
  drawText(fb, result.title, fb.w / 2, y + 30 * s, result.good ? GOLD : rgb(255, 130, 100), 5, 'center', OUTLINE);
  drawText(fb, result.subtitle, fb.w / 2, y + 84 * s, INK, 2, 'center');
  const rows = result.rows;
  rows.forEach(([label, value], i) => {
    const ry = y + 130 * s + i * 34 * s;
    drawText(fb, label, x + 60 * s, ry, rgb(180, 190, 218), 2);
    drawText(fb, value, x + w - 60 * s, ry, INK, 2, 'right');
  });
  drawText(fb, 'SCORE ' + game.score, fb.w / 2, y + h - 96 * s, TEAL, 4, 'center', OUTLINE);
  drawText(fb, 'ENTER FLY AGAIN    ESC MENU', fb.w / 2, y + h - 44 * s, INK, 2, 'center');
}
