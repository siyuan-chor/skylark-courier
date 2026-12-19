// missions.js — three sorties over the archipelago plus free flight. Each
// mission is a ring course that ends with a landing back on the home strip;
// fuel, a clock or a crosswind turns the flying into decisions.

import { RUNWAY } from './world.js';
import { DEG } from './camera.js';

const ring = (x, y, z, headingDeg, r = 17) => ({ x, y, z, heading: headingDeg * DEG, r });

// Ring courses are laid out to tour the islands and come home facing the strip.
export const MISSIONS = [
  {
    id: 'ring-run',
    name: 'RING RUN',
    tagline: 'Eight rings around the home island, then land.',
    start: 'runway',
    fuel: 1,
    wind: [0, 0],
    timeLimit: 0,
    rings: [
      ring(-1150, 120, 780, 270), ring(-1650, 170, 150, 320),
      ring(-1350, 240, -650, 35), ring(-450, 300, -1150, 95),
      ring(650, 230, -900, 130), ring(1250, 160, -150, 175),
      ring(950, 130, 750, 225), ring(150, 95, 980, 262),
    ],
    brief: ['Take off west, chase the gold rings', 'in order, then land on the strip.'],
  },
  {
    id: 'sunset-delivery',
    name: 'SUNSET DELIVERY',
    tagline: 'Mail for three isles before the light goes. Mind the fuel.',
    start: 'runway',
    fuel: 0.62,
    wind: [1.6, -0.8],
    timeLimit: 300,
    rings: [
      ring(-1200, 110, 760, 268), ring(-1980, 130, -260, 335, 14),
      ring(-900, 330, -1500, 80, 14), ring(500, 260, -1750, 110, 14),
      ring(1680, 190, -720, 165, 14), ring(2050, 120, 620, 205, 14),
      ring(900, 100, 1300, 250, 14), ring(80, 85, 1010, 264, 14),
    ],
    brief: ['Five minutes of light, a half tank,', 'and mail that cannot wait.'],
  },
  {
    id: 'crosswind',
    name: 'CROSSWIND LANDING',
    tagline: 'A gusty final over the bay. Put her down gently.',
    start: 'approach',
    fuel: 0.85,
    wind: [0, 7.5],
    timeLimit: 0,
    rings: [
      ring(1250, 210, 780, 270, 17), ring(620, 150, 780, 270, 16),
      ring(120, 105, 780, 270, 15),
    ],
    brief: ['Already airborne, wind from the south.', 'Thread the gates and land soft.'],
  },
  {
    id: 'free-flight',
    name: 'FREE FLIGHT',
    tagline: 'No clock, no cargo. Just the sunset.',
    start: 'runway',
    fuel: 1,
    wind: [0, 0],
    timeLimit: 0,
    rings: [],
    brief: ['Explore the archipelago.', 'Land anywhere you dare.'],
  },
];

export function startPose(mission) {
  if (mission.start === 'approach') {
    return { x: 1850, y: 285, z: 780, headingDeg: 270, speed: 52, throttle: 0.42 };
  }
  // Lined up on the strip, facing west into the sunset.
  return { x: RUNWAY.cx + RUNWAY.length / 2 - 60, y: RUNWAY.elev + 1.7, z: RUNWAY.cz, headingDeg: 270, speed: 0, throttle: 0 };
}

// Did the segment prev->now pass through the ring disc?
export function crossedRing(prev, now, ringDef) {
  const fx = Math.sin(ringDef.heading), fz = -Math.cos(ringDef.heading);
  const dPrev = (prev.x - ringDef.x) * fx + (prev.z - ringDef.z) * fz;
  const dNow = (now.x - ringDef.x) * fx + (now.z - ringDef.z) * fz;
  if (dPrev === dNow || (dPrev < 0) === (dNow < 0)) return false;
  const t = dPrev / (dPrev - dNow);
  const px = prev.x + (now.x - prev.x) * t;
  const py = prev.y + (now.y - prev.y) * t;
  const pz = prev.z + (now.z - prev.z) * t;
  const dx = px - ringDef.x, dy = py - ringDef.y, dz = pz - ringDef.z;
  return dx * dx + dy * dy + dz * dz < ringDef.r * ringDef.r * 1.32;
}

export function onRunway(x, z) {
  return Math.abs(x - RUNWAY.cx) <= RUNWAY.length / 2 + 14 &&
         Math.abs(z - RUNWAY.cz) <= RUNWAY.width / 2 + 9;
}
