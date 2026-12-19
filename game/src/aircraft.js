// aircraft.js — the Skylark: a hand-built low-poly mail plane (cream fuselage,
// coral cowl and wingtips, lit glass canopy, spinning prop, nav lights) and a
// forgiving flight model where throttle, bank and pitch trade speed for height.

import { rgb } from './framebuffer.js';
import { drawMesh, quad } from './mesh.js';
import { headingVector, DEG } from './camera.js';

const CREAM = rgb(250, 241, 221);
const CORAL = rgb(232, 84, 70);
const NAVY = rgb(38, 58, 96);
const GLASS = rgb(140, 225, 240);
const DARK = rgb(40, 42, 50);

// Fuselage rings: [z (nose -), radius, centreY]. Body axes: x right, y up, z back.
const RINGS = [
  [-4.25, 0.34, 0.05], [-4.05, 0.65, 0.05], [-3.1, 0.73, 0.08],
  [-1.7, 0.79, 0.12], [-0.2, 0.77, 0.14], [1.2, 0.64, 0.16],
  [2.6, 0.46, 0.22], [3.8, 0.25, 0.30], [4.35, 0.08, 0.36],
];
const SIDES = 8;

function buildAirframe() {
  const verts = [], faces = [];
  for (const [z, r, cy] of RINGS) {
    for (let i = 0; i < SIDES; i++) {
      const a = (i / SIDES) * Math.PI * 2 + Math.PI / SIDES;
      verts.push([Math.cos(a) * r, cy + Math.sin(a) * r * 0.94, z]);
    }
  }
  for (let ring = 0; ring < RINGS.length - 1; ring++) {
    for (let i = 0; i < SIDES; i++) {
      const a = ring * SIDES + i, b = ring * SIDES + ((i + 1) % SIDES);
      const c = (ring + 1) * SIDES + ((i + 1) % SIDES), d = (ring + 1) * SIDES + i;
      const top = Math.sin(((i + 0.5) / SIDES) * Math.PI * 2 + Math.PI / SIDES);
      let color = CREAM;
      if (ring === 0) color = CORAL;                       // engine cowl
      else if ((ring === 2 || ring === 3) && top > 0.18) color = GLASS;    // canopy glass
      else if (top < -0.55) color = NAVY;                  // belly
      else if (ring === 5 && Math.abs(top) < 0.45) color = CORAL; // cheatline stripe
      faces.push([a, b, c, color, color === GLASS ? 0.55 : 0], [a, c, d, color, color === GLASS ? 0.55 : 0]);
    }
  }
  // Main wing: low-mounted, slight dihedral, coral tips.
  const wing = (x0, x1, color) => {
    const base = verts.length;
    const y = (x) => -0.28 + Math.abs(x) * 0.07;
    verts.push(
      [x0, y(x0), -1.05], [x1, y(x1), -0.88], [x1, y(x1), 0.72], [x0, y(x0), 0.85],
      [x0, y(x0) - 0.15, -1.05], [x1, y(x1) - 0.15, -0.88], [x1, y(x1) - 0.15, 0.72], [x0, y(x0) - 0.15, 0.85],
    );
    quad(faces, base, base + 1, base + 2, base + 3, color);
    quad(faces, base + 4, base + 7, base + 6, base + 5, NAVY);
    quad(faces, base, base + 4, base + 5, base + 1, color);
    quad(faces, base + 3, base + 2, base + 6, base + 7, color);
    quad(faces, base + 1, base + 5, base + 6, base + 2, color);
  };
  wing(-4.4, 4.4, CREAM); wing(4.4, 5.6, CORAL); wing(-5.6, -4.4, CORAL);
  // Tailplane and fin.
  const tailBase = verts.length;
  verts.push([-2.0, 0.42, 3.35], [2.0, 0.42, 3.35], [2.0, 0.42, 4.3], [-2.0, 0.42, 4.3],
             [-2.0, 0.30, 3.35], [2.0, 0.30, 3.35], [2.0, 0.30, 4.3], [-2.0, 0.30, 4.3]);
  quad(faces, tailBase, tailBase + 1, tailBase + 2, tailBase + 3, CREAM);
  quad(faces, tailBase + 4, tailBase + 7, tailBase + 6, tailBase + 5, NAVY);
  const finBase = verts.length;
  verts.push([-0.07, 0.35, 2.95], [0.07, 0.35, 2.95], [0.07, 1.85, 3.75], [-0.07, 1.85, 3.75],
             [-0.07, 0.35, 4.35], [0.07, 0.35, 4.35]);
  // Fin: two side panels, leading edge and rudder hinge.
  faces.push([finBase + 0, finBase + 4, finBase + 3, CORAL, 0]);
  faces.push([finBase + 1, finBase + 2, finBase + 5, CORAL, 0]);
  quad(faces, finBase + 0, finBase + 3, finBase + 2, finBase + 1, CORAL);
  quad(faces, finBase + 3, finBase + 4, finBase + 5, finBase + 2, CREAM);
  // Landing gear: two spatted wheels and a tail wheel.
  for (const sx of [-1, 1]) {
    const base = verts.length;
    verts.push([sx * 0.95, -0.35, -0.75], [sx * 1.25, -1.25, -0.55], [sx * 1.25, -1.25, 0.05], [sx * 0.95, -0.35, 0.15]);
    quad(faces, base, base + 1, base + 2, base + 3, CORAL);
    const wb = verts.length;
    verts.push([sx * 1.18, -1.62, -0.62], [sx * 1.34, -1.62, -0.62], [sx * 1.34, -1.62, 0.12], [sx * 1.18, -1.62, 0.12],
               [sx * 1.18, -1.05, -0.62], [sx * 1.34, -1.05, -0.62], [sx * 1.34, -1.05, 0.12], [sx * 1.18, -1.05, 0.12]);
    quad(faces, wb, wb + 1, wb + 2, wb + 3, DARK);
    quad(faces, wb, wb + 4, wb + 5, wb + 1, DARK);
    quad(faces, wb + 1, wb + 5, wb + 6, wb + 2, DARK);
    quad(faces, wb + 2, wb + 6, wb + 7, wb + 3, DARK);
    quad(faces, wb + 3, wb + 7, wb + 4, wb, DARK);
  }
  return { verts, faces };
}

const AIRFRAME = buildAirframe();

export function planeBasis(plane) {
  const f = headingVector(plane.heading, plane.pitch);
  const sh = Math.sin(plane.heading), ch = Math.cos(plane.heading);
  const r0 = [ch, 0, sh];
  const u0 = [r0[1] * f[2] - r0[2] * f[1], r0[2] * f[0] - r0[0] * f[2], r0[0] * f[1] - r0[1] * f[0]];
  const sr = Math.sin(plane.roll), cr = Math.cos(plane.roll);
  const r = [r0[0] * cr - u0[0] * sr, r0[1] * cr - u0[1] * sr, r0[2] * cr - u0[2] * sr];
  const u = [r0[0] * sr + u0[0] * cr, r0[1] * sr + u0[1] * cr, r0[2] * sr + u0[2] * cr];
  return { f, r, u };
}

export function bodyToWorld(plane, [bx, by, bz]) {
  const { f, r, u } = planeBasis(plane);
  return [
    plane.x + r[0] * bx + u[0] * by - f[0] * bz,
    plane.y + r[1] * bx + u[1] * by - f[1] * bz,
    plane.z + r[2] * bx + u[2] * by - f[2] * bz,
  ];
}

export function drawAircraft(fb, cam, plane, time) {
  const { f, r, u } = planeBasis(plane);
  const toWorld = ([bx, by, bz]) => [
    plane.x + r[0] * bx + u[0] * by - f[0] * bz,
    plane.y + r[1] * bx + u[1] * by - f[1] * bz,
    plane.z + r[2] * bx + u[2] * by - f[2] * bz,
  ];
  drawMesh(fb, cam, AIRFRAME.verts.map(toWorld), AIRFRAME.faces);
  // Propeller: translucent disc plus two blurred blades.
  const propVerts = [], propFaces = [];
  const hub = toWorld([0, 0.05, -4.45]);
  propVerts.push(hub);
  const SEG = 20;
  for (let i = 0; i < SEG; i++) {
    const a = (i / SEG) * Math.PI * 2;
    propVerts.push(toWorld([Math.cos(a) * 1.28, 0.05 + Math.sin(a) * 1.28, -4.45]));
  }
  for (let i = 0; i < SEG; i++) {
    propFaces.push([0, 1 + i, 1 + ((i + 1) % SEG), rgb(60, 58, 66), 0]);
  }
  drawMesh(fb, cam, propVerts, propFaces, { alpha: 0.16 + plane.throttle * 0.12 });
  const bladeAngle = time * (14 + plane.throttle * 46);
  for (const off of [0, Math.PI]) {
    const a = bladeAngle + off;
    const tip = toWorld([Math.cos(a) * 1.24, 0.05 + Math.sin(a) * 1.24, -4.47]);
    const p0 = projectPoint(cam, hub), p1 = projectPoint(cam, tip);
    if (p0 && p1) fb.line(p0[0], p0[1], p1[0], p1[1], rgb(52, 50, 58), 3);
  }
  // Navigation lights: red left, green right, white tail, strobe blink.
  const blink = (time % 1.4) < 0.09;
  const lights = [
    [[-5.6, 0.12, -0.1], rgb(255, 60, 50), 0.9],
    [[5.6, 0.12, -0.1], rgb(60, 255, 130), 0.9],
    [[0, 0.4, 4.4], rgb(255, 255, 255), blink ? 1.4 : 0.35],
  ];
  for (const [pos, color, strength] of lights) {
    const p = projectPoint(cam, toWorld(pos));
    if (p) fb.glow(p[0], p[1], 7, color, strength * 0.75);
  }
}

function projectPoint(cam, [x, y, z]) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const cz = dx * cam.f[0] + dy * cam.f[1] + dz * cam.f[2];
  if (cz < 0.5) return null;
  const cx = dx * cam.r[0] + dy * cam.r[1] + dz * cam.r[2];
  const cy = dx * cam.u[0] + dy * cam.u[1] + dz * cam.u[2];
  return [cam.w / 2 + (cx / cz) * cam.focal, cam.h / 2 - (cy / cz) * cam.focal, cz];
}

// ---- flight model -----------------------------------------------------------
export function newPlane(x, y, z, headingDeg, speed = 0) {
  return {
    x, y, z, heading: headingDeg * DEG, pitch: 0, roll: 0,
    speed, throttle: 0, fuel: 1, damage: 0, propSpin: 0,
  };
}

// input: { pitch: -1..1 (pull up +), roll: -1..1 (right +), throttleDelta, brake }
export function stepPlane(plane, input, dt, wind = [0, 0]) {
  plane.throttle = clamp(plane.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  if (plane.fuel <= 0) plane.throttle = 0;
  plane.fuel = Math.max(0, plane.fuel - plane.throttle * dt * 0.0016);

  const stalled = plane.speed < 21;
  const authority = clamp(plane.speed / 34, 0.25, 1);
  const targetRoll = input.roll * 1.05 * authority;
  plane.roll += (targetRoll - plane.roll) * Math.min(1, dt * 3.2);
  const pitchRate = input.pitch * 0.62 * authority - (stalled ? 0.32 : 0);
  plane.pitch = clamp(plane.pitch + pitchRate * dt, -0.85, 0.72);
  if (Math.abs(input.pitch) < 0.05) plane.pitch += (0.015 - plane.pitch) * dt * 0.22; // gentle trim

  // Coordinated turn from bank; rudder-ish yaw at low speed on the ground.
  if (plane.speed > 6) {
    plane.heading += (9.81 * Math.tan(plane.roll) / Math.max(18, plane.speed)) * dt;
  }
  // Energy: thrust - drag - gravity along the flight path.
  const thrust = plane.throttle * 7.4;
  const drag = 0.0016 * plane.speed * plane.speed + (input.brake ? 1.4 : 0) + Math.abs(plane.roll) * 0.55;
  plane.speed = Math.max(0, plane.speed + (thrust - drag - 9.81 * Math.sin(plane.pitch)) * dt);
  plane.speed = Math.min(plane.speed, 96);

  const f = headingVector(plane.heading, plane.pitch);
  plane.x += (f[0] * plane.speed + wind[0]) * dt;
  plane.y += f[1] * plane.speed * dt - (stalled && plane.speed > 4 ? 3.2 * dt : 0);
  plane.z += (f[2] * plane.speed + wind[1]) * dt;
  plane.propSpin += dt * (2 + plane.throttle * 40);
  return stalled;
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
