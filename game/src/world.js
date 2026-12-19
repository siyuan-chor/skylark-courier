// world.js — the sunset archipelago: a seeded heightmap and colour map the voxel
// renderer samples, with a flattened runway strip painted into the colour map.
// World axes: x east, y up, z south, metres. Sea level is y = 0.

import { rgb, mixColor, shade } from './framebuffer.js';

export const WORLD_SIZE = 6144;      // metres across
export const GRID = 1024;            // heightmap samples across
export const CELL = WORLD_SIZE / GRID;

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Value-noise fBm over a hashed lattice, deterministic for a given seed.
function makeNoise(seed) {
  const rand = mulberry32(seed);
  const perm = new Uint8Array(512);
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const vals = new Float32Array(256);
  for (let i = 0; i < 256; i++) vals[i] = rand();
  const lattice = (ix, iz) => vals[perm[(perm[ix & 255] + iz) & 255]];
  return function noise(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    const fx = x - ix, fz = z - iz;
    const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
    const a = lattice(ix, iz), b = lattice(ix + 1, iz);
    const c = lattice(ix, iz + 1), d = lattice(ix + 1, iz + 1);
    return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
  };
}

// Islands: centre, radius, peak height. The big one carries the runway; the
// northern peak and the eastern chain give the ring courses somewhere to go.
const ISLANDS = [
  { x: -350, z: 250, r: 1650, peak: 150 },   // home island
  { x: -150, z: -1450, r: 1050, peak: 300 }, // north peak
  { x: 1650, z: -750, r: 780, peak: 170 },   // east island
  { x: 2050, z: 650, r: 560, peak: 90 },     // south-east isle
  { x: 350, z: 1850, r: 700, peak: 110 },    // south island
  { x: -2050, z: -350, r: 620, peak: 130 },  // west isle (lighthouse)
  { x: -1750, z: 1450, r: 480, peak: 60 },   // south-west sandbar
  { x: 1250, z: -1950, r: 520, peak: 80 },   // far north-east isle
];

export const RUNWAY = {
  cx: -420, cz: 780, length: 480, width: 42, elev: 14,
  heading: 270, // degrees; take off west, into the sunset
};

export function buildWorld() {
  const noise = makeNoise(20261219);
  const detail = makeNoise(777);
  const heights = new Float32Array(GRID * GRID);
  const colors = new Uint32Array(GRID * GRID);
  const half = WORLD_SIZE / 2;

  const fbm = (x, z, oct) => {
    let sum = 0, amp = 0.5, f = 1, norm = 0;
    for (let i = 0; i < oct; i++) {
      sum += amp * noise(x * f, z * f);
      norm += amp; amp *= 0.5; f *= 2.03;
    }
    return sum / norm;
  };

  for (let gz = 0; gz < GRID; gz++) {
    for (let gx = 0; gx < GRID; gx++) {
      const x = gx * CELL - half, z = gz * CELL - half;
      let h = -34 + fbm(x / 900 + 40, z / 900 + 40, 3) * 16; // seabed
      for (const isl of ISLANDS) {
        const dx = x - isl.x, dz = z - isl.z;
        const d = Math.sqrt(dx * dx + dz * dz) / isl.r;
        if (d >= 1.25) continue;
        const fall = Math.max(0, 1 - d * d);
        const ridge = fbm(x / 620 + isl.x * 0.01, z / 620 + isl.z * 0.01, 5);
        const shaped = Math.pow(fall, 1.35) * (0.35 + ridge * 1.15);
        h = Math.max(h, -26 + shaped * isl.peak);
      }
      // Flatten the home island's south shore into an airfield plateau.
      const rdx = Math.abs(x - RUNWAY.cx), rdz = Math.abs(z - RUNWAY.cz);
      const plateau = smoothBox(rdx, rdz, 430, 190, 260);
      if (plateau > 0) h = h * (1 - plateau) + RUNWAY.elev * plateau;
      heights[gz * GRID + gx] = h;
    }
  }

  // Colour map: height bands, slope rock, baked west-facing sunset light, speckle.
  const rand = mulberry32(4242);
  const deepSea = rgb(16, 52, 96), sea = rgb(24, 96, 138), shallow = rgb(47, 163, 160);
  const sand = rgb(232, 210, 154), grassLo = rgb(102, 160, 82), grassHi = rgb(58, 118, 60);
  const field = rgb(198, 174, 98), meadow = rgb(128, 178, 92);
  const forest = rgb(34, 88, 44), rock = rgb(138, 120, 102), snow = rgb(242, 245, 250);
  for (let gz = 0; gz < GRID; gz++) {
    for (let gx = 0; gx < GRID; gx++) {
      const i = gz * GRID + gx;
      const h = heights[i];
      const hx = heights[gz * GRID + Math.min(GRID - 1, gx + 1)] - heights[gz * GRID + Math.max(0, gx - 1)];
      const hz = heights[Math.min(GRID - 1, gz + 1) * GRID + gx] - heights[Math.max(0, gz - 1) * GRID + gx];
      const slope = Math.sqrt(hx * hx + hz * hz) / (2 * CELL);
      let c;
      if (h < -14) c = mixColor(deepSea, sea, Math.min(1, (h + 34) / 20));
      else if (h < 0.5) c = mixColor(sea, shallow, (h + 14) / 14.5);
      else if (h < 3.5) c = sand;
      else if (h < 70) c = mixColor(grassLo, grassHi, h / 70);
      else if (h < 150) c = mixColor(grassHi, rock, (h - 70) / 80);
      else if (h < 215) c = rock;
      else c = mixColor(rock, snow, Math.min(1, (h - 215) / 45));
      if (h > 4 && slope > 0.55) c = mixColor(c, rock, Math.min(1, (slope - 0.55) * 1.6));
      // Field patchwork and forest speckle on gentle lowland.
      const patch = detail(gx / 34 + 90, gz / 34 + 90);
      if (h > 4 && h < 46 && slope < 0.34) {
        if (patch > 0.55) c = mixColor(c, field, Math.min(1, (patch - 0.55) * 2.8));
        else if (patch < 0.43) c = mixColor(c, meadow, Math.min(1, (0.43 - patch) * 2.4));
      }
      const n = detail(gx / 9, gz / 9);
      if (h > 5 && h < 110 && slope < 0.55 && n > 0.52) c = mixColor(c, forest, Math.min(1, (n - 0.52) * 2.2));
      // Baked sunset: west faces glow warm, east faces fall into violet shade.
      if (h > 0.5) {
        const west = Math.max(-1, Math.min(1, -hx / (2 * CELL) * 1.4));
        c = west > 0 ? mixColor(c, rgb(255, 176, 102), west * 0.34) : shade(c, 1 + west * 0.22);
      }
      const jitter = 0.96 + rand() * 0.08;
      colors[i] = shade(c, jitter);
    }
  }

  paintRunway(heights, colors);
  return { heights, colors, heightAt, colorAt };
}

function smoothBox(dx, dz, hx, hz, feather) {
  const fx = 1 - Math.max(0, dx - hx) / feather;
  const fz = 1 - Math.max(0, dz - hz) / feather;
  const t = Math.max(0, Math.min(1, Math.min(fx, fz)));
  return t * t * (3 - 2 * t);
}

function paintRunway(heights, colors) {
  const half = WORLD_SIZE / 2;
  const asphalt = rgb(52, 54, 62), paint = rgb(238, 240, 244), edge = rgb(255, 214, 110);
  const apron = rgb(86, 88, 94);
  const toGrid = (x, z) => [Math.round((x + half) / CELL), Math.round((z + half) / CELL)];
  for (let z = RUNWAY.cz - 130; z <= RUNWAY.cz + 130; z += CELL / 2) {
    for (let x = RUNWAY.cx - RUNWAY.length / 2 - 90; x <= RUNWAY.cx + RUNWAY.length / 2 + 90; x += CELL / 2) {
      const [gx, gz] = toGrid(x, z);
      if (gx < 0 || gz < 0 || gx >= GRID || gz >= GRID) continue;
      const i = gz * GRID + gx;
      const dx = x - RUNWAY.cx, dz = z - RUNWAY.cz;
      const onStrip = Math.abs(dx) <= RUNWAY.length / 2 && Math.abs(dz) <= RUNWAY.width / 2;
      const onApron = dx > 60 && dx < 300 && dz > RUNWAY.width / 2 && dz < 120;
      if (onStrip) {
        heights[i] = RUNWAY.elev;
        let c = asphalt;
        if (Math.abs(dz) < 1.6 && Math.abs(dx % 36) < 11) c = paint;            // centreline dashes
        if (Math.abs(Math.abs(dz) - RUNWAY.width / 2 + 2) < 1.4) c = paint;     // edge lines
        if (Math.abs(dx) > RUNWAY.length / 2 - 26 && Math.abs((dz + 15) % 10) < 4.4) c = paint; // threshold keys
        if (Math.abs(Math.abs(dz) - RUNWAY.width / 2 - 3) < 2.2 && Math.abs(dx % 48) < 3) c = edge; // edge lights
        colors[i] = c;
      } else if (onApron) {
        heights[i] = RUNWAY.elev;
        colors[i] = apron;
      }
    }
  }
}

function sampleGrid(grid, x, z, bilinear) {
  const half = WORLD_SIZE / 2;
  let gx = (x + half) / CELL, gz = (z + half) / CELL;
  gx = Math.max(0, Math.min(GRID - 1.001, gx));
  gz = Math.max(0, Math.min(GRID - 1.001, gz));
  if (!bilinear) return grid[(gz | 0) * GRID + (gx | 0)];
  const ix = gx | 0, iz = gz | 0, fx = gx - ix, fz = gz - iz;
  const a = grid[iz * GRID + ix], b = grid[iz * GRID + ix + 1];
  const c = grid[(iz + 1) * GRID + ix], d = grid[(iz + 1) * GRID + ix + 1];
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

export function heightAt(world, x, z) {
  return sampleGrid(world.heights, x, z, true);
}
export function colorAt(world, x, z) {
  return sampleGrid(world.colors, x, z, false);
}
// Fast nearest height for the renderer's inner loop.
export function heightFast(world, x, z) {
  const half = WORLD_SIZE / 2;
  let gx = ((x + half) / CELL) | 0, gz = ((z + half) / CELL) | 0;
  if (gx < 0) gx = 0; else if (gx >= GRID) gx = GRID - 1;
  if (gz < 0) gz = 0; else if (gz >= GRID) gz = GRID - 1;
  return world.heights[gz * GRID + gx];
}
export function colorFast(world, x, z) {
  const half = WORLD_SIZE / 2;
  let gx = ((x + half) / CELL) | 0, gz = ((z + half) / CELL) | 0;
  if (gx < 0) gx = 0; else if (gx >= GRID) gx = GRID - 1;
  if (gz < 0) gz = 0; else if (gz >= GRID) gz = GRID - 1;
  return world.colors[gz * GRID + gx];
}
