// terrain-render.js — voxel-space terrain: for each screen column, march a ray
// over the heightmap from near to far and paint vertical strips, writing depth
// so polygon objects (rings, lighthouse, the plane) occlude correctly.
// Sunset fog and a sun-glitter path on the sea are folded into each strip.

import { mixColor, rgb } from './framebuffer.js';
import { heightFast, colorFast } from './world.js';
import { SUN, FOG, FOG_SUN } from './sky.js';

const MAX_DIST = 3400;
const fract = (v) => v - Math.floor(v);

export function drawTerrain(fb, cam, world, time) {
  const { w, h, px, depth } = fb;
  const horizonY = h / 2 + Math.tan(cam.pitch) * cam.focal;
  const rollSlope = Math.tan(cam.roll);
  const sunCos = Math.cos(SUN.heading), sunSin = Math.sin(SUN.heading);

  for (let x = 0; x < w; x++) {
    const az = cam.heading + Math.atan((x - w / 2) / cam.focal);
    const dirX = Math.sin(az), dirZ = -Math.cos(az);
    const colHorizon = horizonY - rollSlope * (x - w / 2);
    // How squarely this column faces the sun: drives fog warmth and sea glitter.
    const sunFace = Math.max(0, dirX * sunSin - dirZ * sunCos);
    const fog = mixColor(FOG, FOG_SUN, sunFace * sunFace);
    const glitter = Math.pow(sunFace, 14);

    let yTop = h; // highest pixel already painted in this column
    let s = 14;
    while (s < MAX_DIST && yTop > 0) {
      const wx = cam.x + dirX * s;
      const wz = cam.z + dirZ * s;
      const ground = heightFast(world, wx, wz);
      let y = colHorizon + ((cam.y - ground) / s) * cam.focal;
      if (y < yTop) {
        const yStart = Math.max(0, Math.ceil(y));
        let c = colorFast(world, wx, wz);
        const fogT = Math.min(1, Math.pow(s / MAX_DIST, 1.35) * 1.15);
        if (ground < 0.5 && glitter > 0.02) {
          // Sun path on water: broken sparkle, stronger mid-distance.
          const sparkle = 0.45 + 0.55 * fract(Math.sin((s * 0.37 + x * 12.9898 + Math.floor(time * 3) * 78.233)) * 43758.5453);
          const g = glitter * sparkle * Math.min(1, s / 260) * (1 - fogT * 0.55);
          c = mixColor(c, rgb(255, 196, 120), Math.min(0.55, g * 0.8));
        }
        c = mixColor(c, fog, fogT);
        const idx = yStart * w + x;
        for (let yy = yStart; yy < yTop; yy++) {
          px[yy * w + x] = c;
          depth[yy * w + x] = s;
        }
        yTop = yStart;
      }
      s += Math.max(2.2, s * 0.0038);
    }
  }
}
