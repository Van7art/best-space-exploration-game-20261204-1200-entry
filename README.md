# Starfarer: The Helios Reach

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Van7art/best-space-exploration-game-20261204-1200-entry/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Van7art/best-space-exploration-game-20261204-1200-entry/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete, original space exploration game built for make.fun's
"Make the best space exploration game" bounty ($175, top 50 share).
It runs in a desktop browser from static files, offline, with no libraries
and no network requests.

## The game

Pilot the survey ship **SV Kestrel** across the procedurally generated
Helios Reach star system. Chart all seven planets, mine ore asteroids,
find five lost anomalies, and bring the survey home.

- **Seven planets worth reaching** — Aurelia, Brine, Cinder, Dusk, Ember,
  Frost and Gossamer — each with its own resource (Helium-3, Titanium,
  Xenocrystal, Water ice) and a short survey note in the discovery log.
- **A ship on a map of space** — thrust physics with inertia, a live star
  chart minimap, orbit rings, a glowing sun, nebulae and a parallax
  starfield.
- **A resource figure** — the cargo panel tracks Helium-3, Titanium,
  Xenocrystal, Water ice and Survey data, plus fuel and hull bars.
- **A log of what was found** — every chart, mine and anomaly lands in the
  Discovery Log on the right of the screen.
- **Real stakes** — fuel drains as you fly (refuel at Helios Station),
  asteroids and planets damage the hull, and flying too close to the sun
  burns it. Run out of fuel or hull and the mission is lost. Chart all 7
  planets and gather 600 resources to complete the survey.

## Controls

- **WASD / arrow keys** — thrust
- **Mouse click** — plot an autopilot course to that point
- **Hold E or Space** — scan a nearby planet (or drill it into the chart)
- **P** — pause, **R** — restart after win/loss, **M** — mute

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser.

## Screenshots

The four screenshots under `screenshots/` are real renders of this game's
own code, taken in a headless browser at the game's fixed 1280×720 size:

1. `1-start.jpg` — title screen over the live star system
2. `2-play.jpg` — mid-mission: three planets charted, cargo aboard
3. `3-scan.jpg` — scanning Cinder, the volcanic forge world
4. `4-end.jpg` — survey complete

They were staged with the game's own `?shot=start|play|scan|end` states
(see `game/game.js`, `stageShot`), which set up the same state real play
reaches — no image was edited or composited.

## Files

- `game/index.html` + `game/game.js` — the whole game (canvas 2D, WebAudio
  bleeps generated in code, no assets, no network)
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit's library, copied unchanged
- `serve.ts` — tiny local static server for play-testing
- `screenshots/` — the four real renders above
- `LICENSE` — MIT

## How it was built

Written from scratch in one agent session for this bounty: the ship physics,
planet orbits, asteroid mining, scanning, anomalies, minimap, HUD and log are
all original code. Nothing is copied from a commercial game.
