// shots.js — frozen scenes for the entry screenshots. The same poses load in
// the browser with ?shot=cover (etc.), so every screenshot is a real render
// of this code that anyone can reproduce, never an edited composite.

import { startMission, snapCamera } from './main.js';
import { rgb } from './framebuffer.js';

export const SHOT_NAMES = ['cover', 'ring-run', 'cockpit-approach', 'menu'];

export function applyShot(game, name) {
  game.time = 37.5; // fixed sun glitter, cloud drift and lighthouse beam
  if (name === 'cover') {
    startMission(game, 0);
    Object.assign(game.plane, {
      x: -898, y: 148, z: 800, heading: 269 * Math.PI / 180,
      pitch: 0.035, roll: -0.40, speed: 57, throttle: 0.78, fuel: 0.86,
    });
    game.elapsed = 74; game.score = 2400;
    game.banner = null; game.bannerT = 0; game.hint = null;
    game.verticalSpeed = 2.1;
  } else if (name === 'ring-run') {
    startMission(game, 0);
    game.ringsDone = 5;
    game.nextRing = game.mission.rings[5];
    Object.assign(game.plane, {
      x: 1010, y: 196, z: -470, heading: 148 * Math.PI / 180,
      pitch: -0.06, roll: 0.52, speed: 66, throttle: 0.85, fuel: 0.71,
    });
    game.elapsed = 168; game.score = 7530;
    game.banner = 'RING 5/8'; game.bannerSub = '+1380  NEXT RING AHEAD'; game.bannerT = 2;
    game.hint = null; game.verticalSpeed = -3.4;
  } else if (name === 'cockpit-approach') {
    startMission(game, 2);
    game.ringsDone = 3;
    game.nextRing = null;
    game.view = 'cockpit';
    Object.assign(game.plane, {
      x: -30, y: 66, z: 754, heading: 271 * Math.PI / 180,
      pitch: -0.045, roll: 0.06, speed: 37, throttle: 0.34, fuel: 0.8,
    });
    game.elapsed = 96; game.score = 4400;
    game.banner = null; game.bannerT = 0;
    game.hint = 'FINAL - PAPI TWO WHITE, TWO RED';
    game.hintColor = rgb(255, 210, 140);
    game.verticalSpeed = -2.6;
  } else { // menu
    game.state = 'menu';
    game.menuIndex = 0;
    Object.assign(game.plane, {
      x: -720, y: 218, z: 120, heading: 243 * Math.PI / 180,
      pitch: 0.03, roll: -0.44, speed: 54, throttle: 0.62,
    });
    game.banner = null; game.bannerT = 0;
  }
  game.cam.x = game.plane.x; game.cam.y = game.plane.y + 6; game.cam.z = game.plane.z;
  snapCamera(game);
  return game;
}
