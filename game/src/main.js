// main.js — Skylark Courier: sunset mail runs over a voxel archipelago.
// Owns the game state, chase/cockpit cameras, scoring, landings and crashes,
// and assembles each frame: sky, terrain, rings, scenery, aircraft, HUD.

import { Framebuffer, rgb } from './framebuffer.js';
import { buildWorld, heightAt, RUNWAY } from './world.js';
import { buildSky, drawSky } from './sky.js';
import { drawTerrain } from './terrain-render.js';
import { makeCamera, updateCameraBasis, headingVector, project, DEG } from './camera.js';
import { newPlane, stepPlane, drawAircraft, bodyToWorld } from './aircraft.js';
import { drawRing, drawLighthouse, drawAirfield, drawBoats } from './scenery.js';
import { MISSIONS, startPose, crossedRing, onRunway } from './missions.js';
import { drawHud } from './hud.js';
import { drawCockpit } from './cockpit.js';
import { drawMenu, drawDebrief } from './screens.js';
import { Input } from './input.js';
import { GameAudio } from './audio.js';

export function createGame(w, h) {
  const world = buildWorld();
  const game = {
    fb: new Framebuffer(w, h),
    cam: makeCamera(w, h),
    world, sky: buildSky(),
    state: 'menu', menuIndex: 0, mission: MISSIONS[0],
    plane: newPlane(-900, 190, 300, 250, 54),
    view: 'chase', time: 0, elapsed: 0, score: 0,
    ringsDone: 0, nextRing: null, verticalSpeed: 0,
    banner: null, bannerSub: null, bannerT: 0,
    hint: null, hintColor: null, result: null,
    particles: [], trails: [[], []],
    camHeading: 250 * DEG, audio: new GameAudio(),
    warnedFuel: false, stallWarned: 0,
  };
  game.plane.throttle = 0.62;
  return game;
}

export function startMission(game, index) {
  game.mission = MISSIONS[index];
  game.menuIndex = index;
  const pose = startPose(game.mission);
  game.plane = newPlane(pose.x, pose.y, pose.z, pose.headingDeg, pose.speed);
  game.plane.throttle = pose.throttle;
  game.plane.fuel = game.mission.fuel;
  game.plane.onGround = game.mission.start === 'runway';
  game.state = 'flying';
  game.elapsed = 0; game.score = 0; game.ringsDone = 0;
  game.nextRing = game.mission.rings[0] || null;
  game.particles = []; game.trails = [[], []];
  game.camHeading = game.plane.heading;
  game.warnedFuel = false;
  setBanner(game, game.mission.name, game.mission.brief.join(' '), 3.4);
  snapCamera(game);
}

function setBanner(game, text, sub = null, dur = 2.2) {
  game.banner = text; game.bannerSub = sub; game.bannerT = dur;
}

export function updateGame(game, input, dt) {
  game.time += dt;
  game.bannerT = Math.max(0, game.bannerT - dt);
  updateParticles(game, dt);

  if (game.state === 'menu') {
    // Attract mode: the Skylark circles the home island in the last light.
    const p = game.plane;
    p.heading += dt * 0.11;
    p.roll += (-0.42 - p.roll) * dt * 2;
    p.pitch = 0.02 + Math.sin(game.time * 0.4) * 0.03;
    p.speed = 54;
    const f = headingVector(p.heading, p.pitch);
    p.x += f[0] * p.speed * dt; p.z += f[2] * p.speed * dt;
    p.y += (205 + Math.sin(game.time * 0.3) * 26 - p.y) * dt * 0.4;
    updateCamera(game, dt);
    return;
  }
  if (game.state !== 'flying') return;

  const plane = game.plane;
  game.elapsed += dt;
  const prev = { x: plane.x, y: plane.y, z: plane.z };
  const prevY = plane.y;
  const axes = input.axes(dt);

  if (plane.onGround) {
    plane.throttle = clamp(plane.throttle + axes.throttleDelta * dt * 0.55, 0, 1);
    if (plane.fuel <= 0) plane.throttle = 0;
    plane.fuel = Math.max(0, plane.fuel - plane.throttle * dt * 0.0016);
    const accel = plane.throttle * 7.4 - 0.0016 * plane.speed * plane.speed - (axes.brake ? 5.5 : 0) - 0.35;
    plane.speed = Math.max(0, plane.speed + accel * dt);
    if (plane.speed > 2) plane.heading += axes.roll * dt * 0.35 * Math.min(1, plane.speed / 18);
    const f = headingVector(plane.heading, 0);
    plane.x += f[0] * plane.speed * dt;
    plane.z += f[2] * plane.speed * dt;
    plane.y = groundHeight(game, plane.x, plane.z) + 1.7;
    plane.roll += (0 - plane.roll) * dt * 4;
    plane.pitch += ((axes.pitch > 0.1 && plane.speed > 24 ? 0.16 : 0) - plane.pitch) * dt * 3;
    if (plane.speed > 27 && axes.pitch > 0.1) {
      plane.onGround = false;
      plane.pitch = 0.14;
      setBanner(game, 'AIRBORNE', game.nextRing ? 'FOLLOW THE GOLD PILLAR' : 'THE ISLES ARE YOURS', 2);
      game.audio.blip(660, 0.2, 'triangle', 0.12);
    }
    game.hint = plane.speed < 24 ? 'W FOR FULL THROTTLE' : 'PULL DOWN-ARROW TO ROTATE';
  } else {
    const stalled = stepPlane(plane, axes, dt, game.mission.wind);
    game.hint = null;
    if (stalled && plane.speed > 8) {
      game.hint = 'STALL - NOSE DOWN, ADD POWER';
      game.hintColor = rgb(255, 120, 95);
      if (game.time - game.stallWarned > 1.6) { game.audio.warning(); game.stallWarned = game.time; }
    } else if (plane.fuel < 0.16 && plane.fuel > 0) {
      game.hint = 'FUEL LOW - HEAD FOR THE STRIP';
      game.hintColor = rgb(255, 190, 110);
    } else if (plane.fuel <= 0) {
      game.hint = 'ENGINE OUT - GLIDE HER HOME';
      game.hintColor = rgb(255, 120, 95);
    }
    checkRing(game, prev);
    checkGround(game, prevY, dt);
  }
  game.verticalSpeed = dt > 0 ? (plane.y - prevY) / dt : 0;

  if (game.mission.timeLimit && game.elapsed > game.mission.timeLimit && game.state === 'flying') {
    finishSortie(game, false, 'OUT OF LIGHT', 'The mail will have to wait for dawn.');
  }
  updateTrails(game);
  updateCamera(game, dt);
  game.audio.update(plane, true);
}

function groundHeight(game, x, z) {
  return Math.max(0, heightAt(game.world, x, z));
}

function checkRing(game, prev) {
  const ring = game.nextRing;
  if (!ring) return;
  if (crossedRing(prev, game.plane, ring)) {
    game.ringsDone++;
    const centreBonus = Math.round(400 * Math.max(0, 1 - Math.abs(game.plane.y - ring.y) / ring.r));
    game.score += 1000 + centreBonus;
    burst(game, ring.x, ring.y, ring.z, rgb(255, 210, 90), 42, 13);
    game.audio.ring();
    game.nextRing = game.mission.rings[game.ringsDone] || null;
    if (game.nextRing) setBanner(game, `RING ${game.ringsDone}/${game.mission.rings.length}`, `+${1000 + centreBonus}  NEXT RING AHEAD`);
    else setBanner(game, 'ALL RINGS CLEAR', 'BRING HER HOME TO THE STRIP');
  }
}

function checkGround(game, prevY, dt) {
  const plane = game.plane;
  const ground = groundHeight(game, plane.x, plane.z);
  if (plane.y - 1.7 > ground) return;
  const sink = dt > 0 ? (plane.y - prevY) / dt : 0;
  const onStrip = onRunway(plane.x, plane.z);
  const gentle = sink > -6.5 && Math.abs(plane.roll) < 0.42;
  plane.y = ground + 1.7;
  if (onStrip && gentle && plane.speed < 62) {
    plane.onGround = true;
    plane.pitch = Math.min(plane.pitch, 0.05);
    const grade = sink > -1.6 ? ['S', 1500] : sink > -3 ? ['A', 1100] : sink > -4.4 ? ['B', 700] : ['C', 350];
    game.landingGrade = grade;
    burst(game, plane.x, plane.y - 1, plane.z, rgb(235, 225, 205), 18, 5);
    game.audio.thump(sink < -3.4);
    setBanner(game, 'TOUCHDOWN', `LANDING GRADE ${grade[0]} - BRAKE WITH SPACE`);
    game.touchdownAt = game.elapsed;
    game.rollingOut = true;
  } else if (gentle && plane.speed < 34) {
    plane.damage = Math.min(1, plane.damage + 0.45);
    burst(game, plane.x, plane.y, plane.z, rgb(200, 180, 150), 30, 8);
    game.audio.thump(true);
    finishSortie(game, false, 'FORCED LANDING', onStrip ? 'Too fast for the strip.' : 'Down in one piece, far from the strip.');
  } else {
    plane.damage = 1;
    burst(game, plane.x, plane.y + 2, plane.z, rgb(255, 140, 70), 70, 16);
    burst(game, plane.x, plane.y + 2, plane.z, rgb(90, 90, 100), 40, 9);
    game.audio.thump(true);
    finishSortie(game, false, ground <= 0.1 ? 'DITCHED' : 'CRASHED',
      sink <= -6.5 ? 'She came down too hard.' : 'The island was not a runway.');
  }
}

// Rolling out after touchdown: when she stops, the sortie is scored.
export function checkRollout(game) {
  if (!game.rollingOut || game.state !== 'flying') return;
  const plane = game.plane;
  if (plane.speed > 2.5 || !plane.onGround) return;
  game.rollingOut = false;
  const ringsTotal = game.mission.rings.length;
  const allRings = game.ringsDone >= ringsTotal;
  if (game.landingGrade) game.score += game.landingGrade[1];
  const fuelBonus = Math.round(plane.fuel * 600);
  game.score += fuelBonus;
  let timeBonus = 0;
  if (game.mission.timeLimit) {
    timeBonus = Math.max(0, Math.round((game.mission.timeLimit - game.elapsed) * 6));
    game.score += timeBonus;
  }
  finishSortie(game, allRings,
    allRings ? 'DELIVERY COMPLETE' : 'BACK ON THE STRIP',
    allRings ? 'Every ring threaded, mail delivered before dark.' : `${ringsTotal - game.ringsDone} ring(s) still out there.`,
    { fuelBonus, timeBonus });
}

function finishSortie(game, good, title, subtitle, extra = {}) {
  game.state = 'debrief';
  const rows = [];
  if (game.mission.rings.length) rows.push(['RINGS', `${game.ringsDone} / ${game.mission.rings.length}`]);
  rows.push(['TIME', formatTime(game.elapsed)]);
  if (game.landingGrade) rows.push(['LANDING GRADE', game.landingGrade[0]]);
  if (extra.fuelBonus) rows.push(['FUEL BONUS', '+' + extra.fuelBonus]);
  if (extra.timeBonus) rows.push(['TIME BONUS', '+' + extra.timeBonus]);
  if (game.plane.damage > 0) rows.push(['DAMAGE', Math.round(game.plane.damage * 100) + '%']);
  game.result = { good, title, subtitle, rows };
  if (good) game.audio.fanfare();
  game.audio.update(game.plane, false);
}

function formatTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function burst(game, x, y, z, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, e = (Math.random() - 0.35) * Math.PI;
    game.particles.push({
      x, y, z,
      vx: Math.cos(a) * Math.cos(e) * speed * (0.4 + Math.random()),
      vy: Math.sin(e) * speed * (0.4 + Math.random()),
      vz: Math.sin(a) * Math.cos(e) * speed * (0.4 + Math.random()),
      life: 0.9 + Math.random() * 0.9, color,
    });
  }
}

function updateParticles(game, dt) {
  for (const p of game.particles) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.vy -= 4.5 * dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

function updateTrails(game) {
  const plane = game.plane;
  const show = !plane.onGround && (Math.abs(plane.roll) > 0.34 || plane.speed > 72);
  [-5.6, 5.6].forEach((tipX, i) => {
    const trail = game.trails[i];
    if (show) {
      trail.push(bodyToWorld(plane, [tipX, 0.1, 0.6]));
      if (trail.length > 42) trail.shift();
    } else if (trail.length) trail.shift();
  });
}

export function snapCamera(game) {
  game.camHeading = game.plane.heading;
  updateCamera(game, 10);
}

function updateCamera(game, dt) {
  const plane = game.plane, cam = game.cam;
  if (game.view === 'cockpit' && game.state === 'flying') {
    const eye = bodyToWorld(plane, [0, 0.95, -0.9]);
    cam.x = eye[0]; cam.y = eye[1]; cam.z = eye[2];
    cam.heading = plane.heading; cam.pitch = plane.pitch; cam.roll = plane.roll;
  } else {
    // Chase: settle behind and above, bank at half the plane's roll.
    let dHeading = plane.heading - game.camHeading;
    while (dHeading > Math.PI) dHeading -= Math.PI * 2;
    while (dHeading < -Math.PI) dHeading += Math.PI * 2;
    game.camHeading += dHeading * Math.min(1, dt * 2.6);
    const back = 19, up = 3.4;
    const tx = plane.x - Math.sin(game.camHeading) * back;
    const tz = plane.z + Math.cos(game.camHeading) * back;
    const ty = Math.max(plane.y + up, groundHeight(game, tx, tz) + 3.2);
    const k = Math.min(1, dt * 5);
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.z += (tz - cam.z) * k;
    cam.heading = game.camHeading;
    cam.pitch = plane.pitch * 0.5 - 0.10;
    cam.roll = plane.roll * 0.5;
  }
  updateCameraBasis(cam);
}

export function renderFrame(game) {
  const { fb, cam } = game;
  fb.clearDepth();
  drawSky(fb, cam, game.sky, game.time);
  drawTerrain(fb, cam, game.world, game.time);
  drawBoats(fb, cam, game.time);
  drawLighthouse(fb, cam, game.world, game.time);
  drawAirfield(fb, cam, game.world, game.time);
  game.mission.rings.forEach((ring, i) => {
    if (game.state === 'menu') return;
    const state = i < game.ringsDone ? 'done' : i === game.ringsDone ? 'next' : 'upcoming';
    drawRing(fb, cam, ring, state, game.time);
  });
  // Wingtip trails.
  for (const trail of game.trails) {
    for (let i = 1; i < trail.length; i++) {
      const a = project(cam, ...trail[i - 1]), b = project(cam, ...trail[i]);
      if (a && b) fb.line(a[0], a[1], b[0], b[1], rgb(245, 240, 235), 2);
    }
  }
  if (!(game.view === 'cockpit' && game.state === 'flying')) {
    drawAircraft(fb, cam, game.plane, game.time);
  }
  for (const p of game.particles) {
    const s = project(cam, p.x, p.y, p.z);
    if (s) fb.glow(s[0], s[1], 6, p.color, Math.min(0.9, p.life));
  }
  if (game.state === 'menu') drawMenu(fb, game);
  else if (game.state === 'debrief') { drawHud(fb, cam, game); drawDebrief(fb, game); }
  else if (game.view === 'cockpit') { drawCockpit(fb, game); drawHud(fb, cam, game, true); }
  else drawHud(fb, cam, game);
  return fb;
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// ---- browser boot ------------------------------------------------------------
export function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = 1152, H = 648;
  canvas.width = W; canvas.height = H;
  const game = createGame(W, H);
  const input = new Input(canvas);
  const image = new ImageData(W, H);
  const params = new URLSearchParams(location.search);
  if (params.has('shot')) {
    import('./shots.js').then(({ applyShot }) => applyShot(game, params.get('shot')));
  }
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    handleKeys(game, input);
    updateGame(game, input, dt);
    checkRollout(game);
    renderFrame(game);
    image.data.set(new Uint8Array(game.fb.px.buffer));
    ctx.putImageData(image, 0, 0);
    input.endFrame();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function handleKeys(game, input) {
  if (input.wasPressed('m')) game.audio.toggleMute();
  if (game.state === 'menu') {
    for (let i = 0; i < MISSIONS.length; i++) {
      if (input.wasPressed(String(i + 1))) game.menuIndex = i;
    }
    if (input.click) {
      const idx = Math.min(MISSIONS.length - 1, Math.max(0, Math.floor(input.click.x * MISSIONS.length)));
      if (input.click.y > 0.55) { game.menuIndex = idx; game.audio.ensure(); startMission(game, idx); return; }
    }
    if (input.wasPressed('enter')) { game.audio.ensure(); startMission(game, game.menuIndex); }
  } else if (game.state === 'flying') {
    if (input.wasPressed('c')) game.view = game.view === 'chase' ? 'cockpit' : 'chase';
    if (input.wasPressed('r')) startMission(game, game.menuIndex);
    if (input.wasPressed('escape')) { game.state = 'menu'; game.plane = newPlane(-900, 205, 300, 250, 54); game.plane.throttle = 0.62; }
  } else if (game.state === 'debrief') {
    if (input.wasPressed('enter')) startMission(game, game.menuIndex);
    if (input.wasPressed('escape')) { game.state = 'menu'; game.plane = newPlane(-900, 205, 300, 250, 54); game.plane.throttle = 0.62; }
  }
}
