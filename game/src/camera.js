// camera.js — one camera model shared by the voxel terrain, the polygon meshes
// and the HUD markers. Heading 0 is north, clockwise; pitch up and roll right
// are positive. World axes: x east, y up, z south.

export const DEG = Math.PI / 180;

export function makeCamera(w, h) {
  return {
    x: 0, y: 100, z: 0, heading: 0, pitch: 0, roll: 0,
    w, h, focal: (w / 2) / Math.tan(36 * DEG), // 72 degree horizontal field
    f: [0, 0, -1], r: [1, 0, 0], u: [0, 1, 0],
  };
}

export function updateCameraBasis(cam) {
  const sh = Math.sin(cam.heading), ch = Math.cos(cam.heading);
  const sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
  cam.f = [sh * cp, sp, -ch * cp];
  const r0 = [ch, 0, sh];
  // u0 = r0 x f
  const u0 = [
    r0[1] * cam.f[2] - r0[2] * cam.f[1],
    r0[2] * cam.f[0] - r0[0] * cam.f[2],
    r0[0] * cam.f[1] - r0[1] * cam.f[0],
  ];
  const sr = Math.sin(cam.roll), cr = Math.cos(cam.roll);
  cam.r = [r0[0] * cr - u0[0] * sr, r0[1] * cr - u0[1] * sr, r0[2] * cr - u0[2] * sr];
  cam.u = [r0[0] * sr + u0[0] * cr, r0[1] * sr + u0[1] * cr, r0[2] * sr + u0[2] * cr];
}

// Project a world point. Returns [screenX, screenY, depth] or null behind camera.
export function project(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const cz = dx * cam.f[0] + dy * cam.f[1] + dz * cam.f[2];
  if (cz < 0.5) return null;
  const cx = dx * cam.r[0] + dy * cam.r[1] + dz * cam.r[2];
  const cy = dx * cam.u[0] + dy * cam.u[1] + dz * cam.u[2];
  return [cam.w / 2 + (cx / cz) * cam.focal, cam.h / 2 - (cy / cz) * cam.focal, cz];
}

export function headingVector(heading, pitch) {
  const cp = Math.cos(pitch);
  return [Math.sin(heading) * cp, Math.sin(pitch), -Math.cos(heading) * cp];
}

// Bearing from one world point to another, degrees clockwise from north.
export function bearingDeg(x0, z0, x1, z1) {
  const deg = Math.atan2(x1 - x0, -(z1 - z0)) / DEG;
  return (deg + 360) % 360;
}
