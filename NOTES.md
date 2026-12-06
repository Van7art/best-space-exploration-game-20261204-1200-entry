# Build notes — best-space-exploration-game-20261204-1200

## Entry
- Game: **Starfarer: The Helios Reach** (variant A, chosen over B rover and C salvage — see below)
- Entry dir: `~/workspace/makefun/best-space-exploration-game-20261204-1200-entry/`
- Head commit: `5e8593a` (after "Remove local build output out/"); clean worktree, 12 files, 425,747 bytes
- Anchor: drand round 34581881, wallet C2MKydNaNkg9BzTcjuXcxR7XSdDj6yh1T5QksrbqSiKN
- Deadline: 2026-12-07T12:00:00Z (20:00 WITA 7 Dec 2026). Result due 2026-12-24.

## What was built (this session, all files written in-session)
- `game/index.html` + `game/game.js` (~27 KB): top-down space survey game.
  Ship SV Kestrel, 7 planets (Aurelia, Brine, Cinder, Dusk, Ember, Frost,
  Gossamer), asteroid mining, 5 anomalies, fuel/hull, minimap, cargo panel,
  discovery log, win (chart 7 + 600 resources) / lose (fuel/hull).
  Controls: WASD thrust, click autopilot, hold E scan, P pause, R restart.
- `screenshots/` (4 JPEGs, 70–95 KB each, under the 256 KiB cap): real renders
  of the game's own code via headless Chromium, staged with the game's own
  `?shot=start|play|scan|end&seed=7` states (see `stageShot` in game.js).
  1-start = title over live world (cover), 2-play = mid-mission,
  3-scan = scanning Cinder 55%, 4-end = survey complete.
- `main.ts` — entry program (copies game/ + screenshots/, writes dossier.json).
- `vendor/makefun-game.ts` — kit copy, unchanged (sha256 dc671875…).
- `README.md`, `serve.ts` (`node serve.ts` → http://localhost:8080), LICENSE MIT.

## Variants tried (kept OUT of the repo)
- `~/workspace/makefun/best-space-exploration-game-20261204-1200-variants/`
  - a-starfarer/ — CHOSEN. Richest screenshots: coloured planets + rings,
    nebulae, sun glow, dense starfield; best brief match.
  - b-rover/ — Kepler Survey Rover (surface rover, 6 sites). Playable, but
    dark/flat brown palette, sparse framing.
  - c-salvage/ — Derelict Salvage (asteroid belt, 4 derelicts). Clean but
    visually sparse, mostly empty black space.
- All three syntax-checked (node --check) and screenshot play-tested
  in headless Chromium (1280×720).

## Kit check (2026-12-06 09:33 WITA)
`node cli/makefun.mjs check --kit <kit> --repo <entry>`:
- 5 passed: competition_open, snapshot, license_osi, entrypoint (main.ts → node22),
  repo_created_after_open
- 1 failed: transcripts_present — EXPECTED: no bundle yet; the coordinator
  bundles this session + subagent sessions at submit time.
- main.ts run twice → byte-identical output (deterministic).
- Authorship note in check output is 0% only because no transcripts were
  supplied; all game code was written in this session via the agent's own
  file writes (vendor + 186 starter lines are excluded by the gate).

## Still to do (coordinator)
1. Push to GitHub repo (public, created after opening; GitHub App covers it).
2. Bundle transcripts (this session + any subagents) with --redact for
   Ovan's personal details, then submit with --keypair before 20:00 WITA 7 Dec.
3. Verify submission status via API; report claim code to Ovan.
