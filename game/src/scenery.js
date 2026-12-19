// scenery.js — the things that make the archipelago a place: glowing target
// rings with light pillars, the west-isle lighthouse sweeping its beam, the
// airfield tower and hangars, PAPI approach lights and a couple of boats.

import { rgb } from './framebuffer.js';
import { drawMesh, quad, addBox } from './mesh.js';
import { RUNWAY, heightAt } from './world.js';
import { project } from './camera.js';

const GOLD = rgb(255, 196, 64);
const GOLD_DIM = rgb(196, 150, 80);
const DONE = rgb(90, 230, 150);

// A ring: { x, y, z, heading (rad, direction of travel through it), r }
export function drawRing(fb, cam, ring, state, time) {
  // state: 'next' | 'upcoming' | 'done'
  const SEG = 28, tube = 1.15;
  const fx = Math.sin(ring.heading), fz = -Math.cos(ring.heading);
  const rx = Math.cos(ring.heading), rz = Math.sin(ring.heading);
  const pulse = state === 'next' ? 0.75 + 0.45 * Math.sin(time * 4.2) : 1;
  const color = state === 'done' ? DONE : state === 'next' ? GOLD : GOLD_DIM;
  const emissive = state === 'next' ? 0.95 * pulse : state === 'done' ? 0.5 : 0.35;
  const verts = [], faces = [];
  for (let i = 0; i < SEG; i++) {
    const a = (i / SEG) * Math.PI * 2;
    const cx = ring.x + rx * Math.cos(a) * ring.r;
    const cy = ring.y + Math.sin(a) * ring.r;
    const cz = ring.z + rz * Math.cos(a) * ring.r;
    // Square tube cross-section: radial and along-track offsets.
    const ox = rx * Math.cos(a), oz = rz * Math.cos(a);
    verts.push(
      [cx + ox * tube, cy + Math.sin(a) * tube, cz + oz * tube],
      [cx - ox * tube, cy - Math.sin(a) * tube, cz - oz * tube],
      [cx + fx * tube, cy, cz + fz * tube],
      [cx - fx * tube, cy, cz - fz * tube],
    );
  }
  for (let i = 0; i < SEG; i++) {
    const a = i * 4, b = ((i + 1) % SEG) * 4;
    quad(faces, a, b, b + 2, a + 2, color, emissive);
    quad(faces, a + 2, b + 2, b + 1, a + 1, color, emissive);
    quad(faces, a + 1, b + 1, b + 3, a + 3, color, emissive);
    quad(faces, a + 3, b + 3, b, a, color, emissive);
  }
  drawMesh(fb, cam, verts, faces);
  if (state === 'next') {
    // Light pillar so the next ring reads from across the map.
    const top = ring.y + 260, bot = Math.max(0, ring.y - ring.r);
    const pv = [
      [ring.x - rx * 3.6, bot, ring.z - rz * 2.4], [ring.x + rx * 3.6, bot, ring.z + rz * 2.4],
      [ring.x + rx * 3.6, top, ring.z + rz * 2.4], [ring.x - rx * 3.6, top, ring.z - rz * 2.4],
      [ring.x - fx * 3.6, bot, ring.z - fz * 2.4], [ring.x + fx * 3.6, bot, ring.z + fz * 2.4],
      [ring.x + fx * 3.6, top, ring.z + fz * 2.4], [ring.x - fx * 3.6, top, ring.z - fz * 2.4],
    ];
    const pf = [];
    quad(pf, 0, 1, 2, 3, GOLD, 0.9);
    quad(pf, 4, 5, 6, 7, GOLD, 0.9);
    drawMesh(fb, cam, pv, pf, { alpha: 0.17 + 0.05 * Math.sin(time * 4.2) });
    const c = project(cam, ring.x, ring.y, ring.z);
    if (c) fb.glow(c[0], c[1], 26, GOLD, 0.30 * pulse);
  }
}

export function drawLighthouse(fb, cam, world, time) {
  const lx = -1980, lz = -300;
  const baseY = Math.max(6, heightAt(world, lx, lz));
  const verts = [], faces = [];
  const SEG = 12, H = 46;
  for (let band = 0; band < 5; band++) {
    const y0 = baseY + (band * H) / 5, y1 = baseY + ((band + 1) * H) / 5;
    const r0 = 7.5 - band * 0.55, r1 = 7.5 - (band + 1) * 0.55;
    const start = verts.length;
    for (let i = 0; i < SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      verts.push([lx + Math.cos(a) * r0, y0, lz + Math.sin(a) * r0]);
      verts.push([lx + Math.cos(a) * r1, y1, lz + Math.sin(a) * r1]);
    }
    const color = band % 2 === 0 ? rgb(240, 238, 232) : rgb(214, 64, 56);
    for (let i = 0; i < SEG; i++) {
      const a = start + i * 2, b = start + ((i + 1) % SEG) * 2;
      quad(faces, a, b, b + 1, a + 1, color);
    }
  }
  addBox(verts, faces, lx, baseY + H + 3.4, lz, 8.4, 6.8, 8.4, rgb(50, 54, 66));
  addBox(verts, faces, lx, baseY + H + 8.6, lz, 10.5, 3.6, 10.5, rgb(214, 64, 56));
  drawMesh(fb, cam, verts, faces);
  // Rotating beam: two translucent cones from the lamp.
  const lampY = baseY + H + 3.4;
  const beamAngle = time * 0.55;
  for (const off of [0, Math.PI]) {
    const a = beamAngle + off;
    const ex = lx + Math.sin(a) * 620, ez = lz - Math.cos(a) * 620;
    const px = Math.cos(a) * 26, pz = Math.sin(a) * 26;
    const bv = [
      [lx, lampY, lz],
      [ex - px, lampY - 34, ez - pz], [ex + px, lampY - 34, ez + pz],
      [ex, lampY + 22, ez],
    ];
    drawMesh(fb, cam, bv, [[0, 1, 2, rgb(255, 236, 180), 0.9], [0, 2, 3, rgb(255, 236, 180), 0.9],
                            [0, 3, 1, rgb(255, 236, 180), 0.9]], { alpha: 0.10 });
  }
  const lamp = project(cam, lx, lampY, lz);
  if (lamp) fb.glow(lamp[0], lamp[1], 16, rgb(255, 240, 190), 0.95);
}

export function drawAirfield(fb, cam, world, time) {
  const verts = [], faces = [];
  const gy = RUNWAY.elev;
  // Tower with a lit glass cab.
  const tx = RUNWAY.cx + 210, tz = RUNWAY.cz + 108;
  addBox(verts, faces, tx, gy + 13, tz, 13, 26, 13, rgb(226, 220, 206));
  addBox(verts, faces, tx, gy + 29.5, tz, 17, 7, 17, rgb(120, 220, 235));
  addBox(verts, faces, tx, gy + 34.5, tz, 19, 3, 19, rgb(60, 64, 78));
  // Hangars with coral roofs.
  for (let i = 0; i < 3; i++) {
    const hx = RUNWAY.cx + 96 + i * 64, hz = RUNWAY.cz + 96;
    addBox(verts, faces, hx, gy + 7.5, hz, 44, 15, 34, rgb(198, 196, 188), 0, rgb(205, 92, 72));
  }
  // Fuel drums and crates on the apron.
  for (let i = 0; i < 6; i++) {
    addBox(verts, faces, RUNWAY.cx + 70 + i * 7, gy + 2.2, RUNWAY.cz + 52, 4.4, 4.4, 4.4,
      i % 2 ? rgb(232, 150, 60) : rgb(90, 140, 180));
  }
  // Village houses scattered on the home island shore.
  const houses = [
    [-1050, 420], [-980, 520], [-1120, 600], [180, 1080], [300, 980], [-60, -260], [90, -380],
  ];
  for (const [hx, hz] of houses) {
    const hy = heightAt(world, hx, hz);
    if (hy < 3) continue;
    addBox(verts, faces, hx, hy + 6, hz, 22, 12, 18, rgb(238, 230, 214), hx * 0.01, rgb(190, 84, 66));
  }
  drawMesh(fb, cam, verts, faces);
  // Lit windows: warm points on tower cab and hangars.
  const windows = [[tx, gy + 29.5, tz], [RUNWAY.cx + 96, gy + 8, RUNWAY.cz + 78],
                   [RUNWAY.cx + 160, gy + 8, RUNWAY.cz + 78], [RUNWAY.cx + 224, gy + 8, RUNWAY.cz + 78]];
  for (const [wx, wy, wz] of windows) {
    const p = project(cam, wx, wy, wz);
    if (p && p[2] < 1500) fb.glow(p[0], p[1], 9, rgb(255, 205, 120), 0.75);
  }
  // PAPI lights beside the west threshold: two white, two red when on glidepath.
  for (let i = 0; i < 4; i++) {
    const p = project(cam, RUNWAY.cx - RUNWAY.length / 2 + 60, gy + 1.6, RUNWAY.cz - RUNWAY.width / 2 - 9 - i * 5);
    if (p) fb.glow(p[0], p[1], 6, i < 2 ? rgb(255, 250, 235) : rgb(255, 70, 55), 0.95);
  }
  // Runway edge lights glow at dusk.
  for (let dx = -RUNWAY.length / 2; dx <= RUNWAY.length / 2; dx += 48) {
    for (const side of [-1, 1]) {
      const p = project(cam, RUNWAY.cx + dx, gy + 1.2, RUNWAY.cz + side * (RUNWAY.width / 2 + 3));
      if (p && p[2] < 1200) fb.glow(p[0], p[1], 5, rgb(255, 220, 130), 0.8);
    }
  }
}

export function drawBoats(fb, cam, time) {
  const boats = [
    { x: 900, z: 1250, heading: 0.7, speed: 3.2, color: rgb(232, 90, 70) },
    { x: -1350, z: -1050, heading: 2.4, speed: 2.4, color: rgb(70, 130, 200) },
    { x: 1500, z: -150, heading: -0.5, speed: 2.8, color: rgb(240, 238, 230) },
  ];
  for (const boat of boats) {
    const bx = boat.x + Math.sin(boat.heading) * boat.speed * (time % 240);
    const bz = boat.z - Math.cos(boat.heading) * boat.speed * (time % 240);
    const verts = [], faces = [];
    addBox(verts, faces, bx, 3.2, bz, 9, 5, 30, boat.color, -boat.heading);
    addBox(verts, faces, bx, 8.6, bz, 7, 6, 10, rgb(245, 242, 235), -boat.heading);
    drawMesh(fb, cam, verts, faces);
    const lamp = project(cam, bx, 13, bz);
    if (lamp) fb.glow(lamp[0], lamp[1], 6, rgb(255, 240, 200), 0.85);
  }
}
