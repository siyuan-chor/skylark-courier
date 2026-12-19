// mesh.js — flat-shaded polygon rasteriser with depth testing against the
// terrain's depth buffer, sunset lighting and distance fog. Used for the
// aircraft, target rings, lighthouse, airfield buildings and boats.

import { mixColor, shade } from './framebuffer.js';
import { SUN, FOG } from './sky.js';

const SUN_DIR = [
  Math.sin(SUN.heading) * Math.cos(SUN.elevation),
  Math.sin(SUN.elevation),
  -Math.cos(SUN.heading) * Math.cos(SUN.elevation),
];

// faces: [i, j, k, colour] or [i, j, k, colour, emissive 0..1]
// opts: { alpha } draws translucent without writing depth.
export function drawMesh(fb, cam, verts, faces, opts = {}) {
  const { w, h, px, depth } = fb;
  const proj = verts.map(([x, y, z]) => {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const cz = dx * cam.f[0] + dy * cam.f[1] + dz * cam.f[2];
    const cx = dx * cam.r[0] + dy * cam.r[1] + dz * cam.r[2];
    const cy = dx * cam.u[0] + dy * cam.u[1] + dz * cam.u[2];
    return [w / 2 + (cx / cz) * cam.focal, h / 2 - (cy / cz) * cam.focal, cz];
  });

  for (const face of faces) {
    const [ia, ib, ic, baseColor, emissive = 0] = face;
    const A = proj[ia], B = proj[ib], C = proj[ic];
    if (A[2] < 1 || B[2] < 1 || C[2] < 1) continue;
    // Face normal for sunset lighting.
    const va = verts[ia], vb = verts[ib], vc = verts[ic];
    const e1 = [vb[0] - va[0], vb[1] - va[1], vb[2] - va[2]];
    const e2 = [vc[0] - va[0], vc[1] - va[1], vc[2] - va[2]];
    let nx = e1[1] * e2[2] - e1[2] * e2[1];
    let ny = e1[2] * e2[0] - e1[0] * e2[2];
    let nz = e1[0] * e2[1] - e1[1] * e2[0];
    const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    // Face the camera for lighting (models are closed; either winding lights).
    const toCam = [cam.x - va[0], cam.y - va[1], cam.z - va[2]];
    if (nx * toCam[0] + ny * toCam[1] + nz * toCam[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const sunDot = Math.max(0, nx * SUN_DIR[0] + ny * SUN_DIR[1] + nz * SUN_DIR[2]);
    const skyDot = Math.max(0, ny) * 0.36;
    let light = 0.47 + sunDot * 0.8 + skyDot;
    light = light * (1 - emissive) + emissive * 1.25;
    let color = shade(baseColor, light);
    if (emissive > 0) color = mixColor(color, baseColor, emissive * 0.7);
    const dist = (A[2] + B[2] + C[2]) / 3;
    const fogT = Math.min(1, Math.pow(dist / 3400, 1.35) * 1.15) * (1 - emissive * 0.75);
    color = mixColor(color, FOG, fogT);

    const minX = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0])));
    const maxX = Math.min(w - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
    const minY = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1])));
    const maxY = Math.min(h - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
    const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
    if (Math.abs(area) < 0.001) continue;
    const invArea = 1 / area;
    const alpha = opts.alpha ?? 1;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const w0 = ((B[0] - x) * (C[1] - y) - (B[1] - y) * (C[0] - x)) * invArea;
        const w1 = ((C[0] - x) * (A[1] - y) - (C[1] - y) * (A[0] - x)) * invArea;
        const w2 = 1 - w0 - w1;
        if (w0 < 0 || w1 < 0 || w2 < 0) continue;
        const z = w0 * A[2] + w1 * B[2] + w2 * C[2];
        const idx = y * w + x;
        if (z >= depth[idx]) continue;
        if (alpha >= 1) {
          px[idx] = color;
          depth[idx] = z;
        } else {
          fb.blend(x, y, color, alpha);
        }
      }
    }
  }
}

// A quad as two triangles, appended to a faces array.
export function quad(faces, a, b, c, d, color, emissive = 0) {
  faces.push([a, b, c, color, emissive], [a, c, d, color, emissive]);
}

// Axis-aligned box (optionally yaw-rotated) appended to verts/faces.
export function addBox(verts, faces, cx, cy, cz, sx, sy, sz, color, yaw = 0, roofColor = null) {
  const base = verts.length;
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  for (const [lx, ly, lz] of [
    [-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1],
    [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1],
  ]) {
    const px = lx * sx / 2, pz = lz * sz / 2;
    verts.push([cx + px * cos - pz * sin, cy + ly * sy / 2, cz + px * sin + pz * cos]);
  }
  const roof = roofColor ?? color;
  quad(faces, base + 4, base + 5, base + 6, base + 7, roof);       // top
  quad(faces, base + 0, base + 1, base + 5, base + 4, color);      // north
  quad(faces, base + 1, base + 2, base + 6, base + 5, color);      // east
  quad(faces, base + 2, base + 3, base + 7, base + 6, color);      // south
  quad(faces, base + 3, base + 0, base + 4, base + 7, color);      // west
}
