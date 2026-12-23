# Harbor Drift

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/awasws/harbor-drift-kart/rank.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/awasws/harbor-drift-kart/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)

Entered in [Make the best kart racer game](https://make.fun/c/best-kart-racer-game-20261222-1600) on [make.fun](https://make.fun).

An original top-down kart racer set on a container-quay harbor circuit.
Eight karts, three laps, drift-charge boosts, pickups, glowing boost pads
and a plank-bridge shortcut over the water — raced at sunset past a
lighthouse, a grandstand crowd, palms, buoys and wheeling gulls. Built as static files with zero dependencies and
no network requests — open `game/index.html` in a desktop browser and race.

## How to play

- **Drive:** WASD or arrow keys
- **Drift:** hold SPACE while steering; release to fire the charged boost
  (blue sparks, then orange for a longer boost)
- **Item:** SHIFT or mouse click
- **Restart:** R
- **Touch:** on phones/tablets, on-screen steer/gas/brake/drift/item
  buttons appear automatically

## The race

- You plus 7 rival drivers with distinct pace, lanes and item habits;
  gentle rubber-banding keeps the pack — and comebacks — alive.
- Item boxes in three rows across the track grant a **turbo can**,
  an **oil slick** or a **bubble shield**. Trailing karts draw stronger
  items, so first place is never safe.
- The north hairpin can be cut across a narrow plank bridge: legal,
  faster, and easy to get wrong.
- **Cyan boost pads** on the racing line fire a short surge; drifting
  lays tyre smoke and fading skid marks, boosting streaks speed lines
  past a camera that pulls back with velocity and shakes on contact.
- HUD shows position with the gap to the kart ahead, lap progress bar,
  last/best lap times, held item, live standings, a minimap, speed and
  drift charge, plus a wrong-way warning. Start lights count you in;
  confetti rains on the results board.
- Sound is synthesized with WebAudio — effects plus an engine hum whose
  pitch follows your speed. No audio files.

## Layout

- `game/index.html` — page shell (1280×720 canvas)
- `game/track.js` — circuit geometry, shortcut, harbour scenery
- `game/kart.js` — kart physics (drift, boost, spin, progress) and drawing
- `game/ai.js` — rival driving, braking/drifting, item use
- `game/items.js` — pickups, oil slicks, shields
- `game/hud.js` — position/lap/item/standings/minimap/speed HUD
- `game/audio.js` — synthesized sound effects
- `game/main.js` — race loop, countdown, camera, finish, screenshot scenes
- `screenshots/` — four real rendered frames (`?shot=1..4` poses each scene
  through the same render code; `tools/screenshot.mjs` + `tools/render.py`
  export them where no headless browser is available)
- `main.ts` — Node 22 entrypoint: copies `game/` + `screenshots/` to
  `/output` (`MAKEFUN_OUTPUT_DIR` locally) and writes `dossier.json`
  via the vendored make.fun library
- `vendor/makefun-game.ts` — make.fun kit library, copied unchanged
- `tools/selftest.mjs` — headless full-race simulation (8 karts, 3 laps)

## Run the checks

```sh
node tools/selftest.mjs   # simulates a full race, asserts everyone finishes
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts  # writes dossier.json
```

## License

MIT — see `LICENSE`.
