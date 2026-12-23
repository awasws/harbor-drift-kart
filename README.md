# Harbor Drift — MAXIMUM (v10: driver select, harbour events, 5 circuits)

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/awasws/harbor-drift-kart/rank.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/awasws/harbor-drift-kart/reward.svg)](https://make.fun/c/best-kart-racer-game-20261222-1600)

Entered in [Make the best kart racer game](https://make.fun/c/best-kart-racer-game-20261222-1600) on [make.fun](https://make.fun).

An original top-down kart racer across **five harbour circuits**, with a
title menu over a live attract-mode race, **four game modes** (including
Elimination), **100/150/200cc speed classes**, lightning strikes, giant
mode, harbour bombs, golden rush, triple rockets, jump ramps with air
tricks, ultra (purple) drift boosts, combo chains, slipstream, sector
timing, engineer radio, aurora skies, a lava-lit Volcano Wharf finale, **driver select with
stat builds**, **career XP/levels/trophies saved locally**, **harbour
events every 22 seconds** (gold rush, crane drop, tide surge, ember
squall, fireworks), a living port with a cargo ship under way and a
swinging crane load, headlight cones, neon underglow, fireworks and a
five-round championship cup. Built as static files
with zero dependencies and no network requests — open `game/index.html`
in a desktop browser and race.

![Harbor Drift cover](screenshots/01-cover-drift-battle.png)

| Title menu | Aurora Fjord elimination | Championship trophy board |
| --- | --- | --- |
| ![menu](screenshots/02-starting-grid.png) | ![night race](screenshots/03-turbo-and-oil.png) | ![results](screenshots/04-finish-results.png) |

## Circuits

- **Sunset Quay** — flowing bends, a lighthouse hairpin, a grandstand
  straight and golden light on the water.
- **Neon Night Docks** — a tighter, technical loop under floodlights with
  a neon edge glow through the container maze.
- **Dawn Breakwater** — long fast sweeps and boost straights along the
  breakwater at first light, through a rain squall.
- **Aurora Fjord** — ice-blue straights under aurora ribbons, headlights
  blazing, jump ramps launching you over the pack.
- **Volcano Wharf** — lava-lit docks and ember straights; the five-round
  championship finale.

Every circuit has a plank-bridge shortcut over the water: legal, faster,
and easy to get wrong.

## Modes

- **Grand Prix** — you plus 7 rivals, 3 laps, one circuit.
- **Championship** — all five circuits back to back; 10-8-6-5-4-3-2-1
  points per race decide the cup, with a trophy board at the end.
- **Elimination** — every 18 seconds the kart in last place is knocked
  out. Survive to the end or finish first.
- **Time Trial** — solo against a translucent ghost of your best lap
  (saved locally per circuit), best-lap times included.
- **Speed classes** — 100cc classic, 150cc fast, **200cc MAXIMUM** insane.

Pick mode, circuit, rival difficulty (Rookie / Pro / Legend), speed class and
**driver** (Captain Gold balanced / Velocity Vex top speed / Drift Queen
drift charge / Rocket Rook launch) on the title menu with ↑↓ + ←→, then Enter — or click.

## How to play

- **Drive:** WASD or arrow keys
- **Drift:** hold SPACE while steering; release to fire the charged boost
  (blue sparks, then orange for a longer boost)
- **Item:** SHIFT or mouse click
- **Pause:** P or Esc · **Mute:** M · **Restart:** R · **Menu:** Q ·
  **Fullscreen:** F
- **Touch:** on phones/tablets, on-screen steer/gas/brake/drift/item
  buttons appear automatically
- **Gamepad:** standard mapping — left stick steers, RT/LT throttle and
  brake, A drifts, B/X fires the item, Start pauses / confirms

## The race

- 7 rival drivers with distinct pace, lanes, coin greed and item habits;
  gentle rubber-banding keeps the pack — and comebacks — alive.
- Six item-box rows per circuit (fast respawn) grant twelve items: **turbo**,
  **triple turbo**, **oil**, **shield**, **homing rocket**, **triple rocket**,
  **star**, **coin magnet**, **⚡ lightning** (shrinks and spins everyone
  ahead), **giant mode** (crush rivals by contact), **harbour bomb**
  (area blast) and **♛ golden rush** (invincible coin shower). Trailing
  karts draw the wildest items, so first place is never safe.
- **Jump ramps** launch you airborne — press drift mid-air for a trick,
  land it for a boost. Hold a drift long enough for a **purple ultra
  boost**. Near misses, overtakes, tricks and crushes chain a **combo
  multiplier**; results award an **S/A/B/C/D grade** under fireworks.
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
- Race director banners call lead changes; the results board awards
  your overtakes, lead changes and best lap. Dawn Breakwater races
  through a rain squall, and the final lap pulses a gold frame.
- Sound is synthesized with WebAudio — effects, an engine hum whose pitch
  follows your speed, and a harbour-shanty music loop. No audio files.
- **v9 QA pass:** elimination timer matches its 18s billing, combo chains
  keep their timer from every source, sector timing only counts forward
  crossings, lightning has a global cooldown and respects giant/golden/
  shield immunity, bombs detonate on their fuse, rockets scale with the
  speed class, magnetised coins return home on respawn, eliminated and
  finished karts no longer collect items/coins or take hits, hit-grace
  stops chain-spins, AI corner-cutting is reined in (race spread in
  headless self-tests dropped from up to ~120s to single digits/low
  teens), particles/fireworks are capped, and pause/finish/menu silence
  the engine. `node tools/selftest.mjs` now also runs a 200cc race and
  boundary checks for all of the above.

## Layout

- `game/index.html` — page shell (1280×720 canvas, touch controls)
- `game/track.js` — five circuit layouts, palettes, shortcut, scenery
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
- `tools/selftest.mjs` — headless full-race simulation on all 5 circuits

## Run the checks

```sh
node tools/selftest.mjs   # simulates full races on all 5 circuits
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts  # writes dossier.json
```

## License

MIT — see `LICENSE`.
