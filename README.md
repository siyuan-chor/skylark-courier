# Skylark Courier — Sunset Mail Runs

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/siyuan-chor/skylark-courier/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/siyuan-chor/skylark-courier/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)


An original flight game built for the make.fun bounty
["Make the best flight game"](https://make.fun/bounty/best-flight-game-20261219-1200)
on [make.fun](https://make.fun). You fly the Skylark, a little cream-and-coral
mail plane, on sunset delivery runs over a voxel archipelago: thread the gold
rings in order, mind your fuel and the clock, then bring her home to the strip
and land gently enough to earn the grade.

## Play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and open
http://localhost:8080). It is plain static files — no build step, no library,
no network request — and every pixel is rendered by the game's own software
renderer into a framebuffer the browser blits to a canvas.

- **Four sorties**: Ring Run (eight rings around the home island), Sunset
  Delivery (three isles, five minutes of light, half a tank), Crosswind
  Landing (a gusty final over the bay), and Free Flight.
- **A real little flight model**: throttle, bank and pitch trade speed for
  height; stall her and the nose drops; crosswinds push you off the
  centreline; fuel burn turns a long detour into a decision.
- **Two views**: chase camera, or press C for the cockpit with six lit round
  instruments — airspeed, attitude, altimeter, heading, vertical speed, fuel.
- **The place**: voxel terrain with field patchwork and forest, a sun-glitter
  path on the sea, a lighthouse sweeping its beam from the west isle, tower,
  hangars, PAPI approach lights and boats heading home.
- **Sound**: synthesised WebAudio engine, wind, ring chimes and landing
  thumps. No audio files.
- **Controls**: W/S throttle, arrow keys or mouse steer, Space brake,
  C cockpit, R restart, Esc menu, M sound. Menu: 1–4 or click, Enter to fly.
- **Screenshots** in `screenshots/` are real renders of this code; reproduce
  any of them in the browser with `game/index.html?shot=cover` (also
  `ring-run`, `cockpit-approach`, `menu`).

## Files

- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit library, copied unchanged.
- `game/` — the playable game. `game/src/` splits one job per file:
  `world` (archipelago), `sky`, `terrain-render` (voxel renderer), `mesh`
  (polygon rasteriser), `aircraft` (model + flight model), `scenery` (rings,
  lighthouse, airfield), `missions`, `hud`, `cockpit`, `screens`, `input`,
  `audio`, `font`, `framebuffer`, `camera`, `shots`, `main`.
- `screenshots/` — four 1280×720 renders of the game.
- `serve.ts` — tiny static server for local play.
- `LICENSE` — MIT.

## Verify

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
node serve.ts                                          # play at localhost:8080
```
