# Harbor Drift

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/awasws/harbor-drift-kart/rank.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/awasws/harbor-drift-kart/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)

Entered in [Make the best kart racer game](https://make.fun/c/best-kart-racer-game-20261222-1600) on [make.fun](https://make.fun).

An original top-down kart racer across **three harbour circuits**, with a
title menu over a live attract-mode race, three game modes, homing rockets,
star power, coin magnets and a championship cup. Built as static files
with zero dependencies and no network requests — open `game/index.html`
in a desktop browser and race.

![Harbor Drift cover](screenshots/01-cover-drift-battle.png)

## Circuits

- **Sunset Quay** — flowing bends, a lighthouse hairpin, a grandstand
  straight and golden light on the water.
- **Neon Night Docks** — a tighter, technical loop under floodlights with
  a neon edge glow through the container maze.
- **Dawn Breakwater** — long fast sweeps and boost straights along the
  breakwater at first light.

Every circuit has a plank-bridge shortcut over the water: legal, faster,
and easy to get wrong.

## Modes

- **Grand Prix** — you plus 7 rivals, 3 laps, one circuit.
- **Championship** — all three circuits back to back; 10-8-6-5-4-3-2-1
  points per race decide the cup, with a trophy board at the end.
- **Time Trial** — solo against a translucent ghost of your best lap
  (saved locally per circuit), best-lap times included.

Pick mode, circuit and rival difficulty (Rookie / Pro / Legend) on the
title menu with ↑↓ + ←→, then Enter — or click.

## How to play

- **Drive:** WASD or arrow keys
- **Drift:** hold SPACE while steering; release to fire the charged boost
  (blue sparks, then orange for a longer boost)
- **Item:** SHIFT or mouse click
- **Pause:** P or Esc · **Mute:** M · **Restart:** R · **Menu:** Q
- **Touch:** on phones/tablets, on-screen steer/gas/brake/drift/item
  buttons appear automatically

## The race

- 7 rival drivers with distinct pace, lanes, coin greed and item habits;
  gentle rubber-banding keeps the pack — and comebacks — alive.
- Item boxes grant a **turbo can**, **triple turbo**, **oil slick**,
  **bubble shield**, **homing rocket**, **star power** (invincible,
  faster, spins anyone you touch) or a **coin magnet**. Trailing karts
  draw stronger items, so first place is never safe.
- **Harbour coins** arc across the racing line: each one held adds top
  speed (max 10), getting hit spills three — the greedy line pays.
- **Cyan boost pads** on the racing line fire a short surge; drifting
  lays tyre smoke and fading skid marks, boosting streaks speed lines
  past a camera that pulls back with velocity and shakes on contact.
- HUD shows position with the gap to the kart ahead, lap progress bar,
  coins and power timers, held item with count, live standings (with
  championship points), a minimap, speed and drift charge, plus a
  wrong-way warning. Start lights count you in; confetti rains on the
  results board.
- Sound is synthesized with WebAudio — effects, an engine hum whose pitch
  follows your speed, and a harbour-shanty music loop. No audio files.

## Layout

- `game/index.html` — page shell (1280×720 canvas, touch controls)
- `game/track.js` — three circuit layouts, palettes, shortcut, scenery
- `game/kart.js` — kart physics (drift, boost, spin, star, coins) and drawing
- `game/ai.js` — rival driving, braking/drifting, coin greed, item use
- `game/items.js` — pickups, rockets, oil slicks, shields, coins
- `game/hud.js` — position/lap/coins/item/standings/minimap/speed HUD
- `game/audio.js` — synthesized effects, engine and music loop
- `game/main.js` — menu, modes, championship, ghost, race loop, screenshots
- `screenshots/` — four real rendered frames (`?shot=1..4` poses each scene
  through the same render code; `tools/screenshot.mjs` + `tools/render.py`
  export them where no headless browser is available)
- `main.ts` — Node 22 entrypoint: copies `game/` + `screenshots/` to
  `/output` (`MAKEFUN_OUTPUT_DIR` locally) and writes `dossier.json`
  via the vendored make.fun library
- `vendor/makefun-game.ts` — make.fun kit library, copied unchanged
- `tools/selftest.mjs` — headless full-race simulation on all 3 circuits

## Run the checks

```sh
node tools/selftest.mjs   # simulates full races on all 3 circuits
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts  # writes dossier.json
```

## License

MIT — see `LICENSE`.
