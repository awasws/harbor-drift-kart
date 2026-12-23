// Headless self-test: load the browser game modules with a window stub and
// simulate a full 8-kart, 3-lap race (player driven by the same AI).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
globalThis.window = globalThis;
for (const f of ['track.js', 'kart.js', 'ai.js', 'items.js', 'audio.js', 'hud.js']) {
  eval(readFileSync(join(here, '..', 'game', f), 'utf8'));
}
const HD = globalThis.HD;
HD.audio = null; // silent in test

function runTrack(trackIdx) {
HD.setTrack(trackIdx);
const karts = Array.from({ length: 8 }, (_, i) => HD.makeKart(i, i));
const race = {
  karts, standings: karts.slice(), laps: 3, time: 0, state: 'racing',
  itemRows: HD.itemRows(), coins: HD.coinRows(), oils: [], rockets: [],
  particles: [], skids: [], banner: '', bannerT: 0
};
let itemsGranted = 0, oilsDropped = 0, spins = 0, boosts = 0, rocketsFired = 0, starsUsed = 0;
const origGrant = HD.grantItem;
HD.grantItem = (k, r) => { itemsGranted++; origGrant(k, r); };

const dt = 1 / 60;
let steps = 0;
while (race.time < 300 && !karts.every(k => k.finished)) {
  race.time += dt; steps++;
  for (const k of karts) {
    const input = HD.aiInput(k, race, dt);
    const base = k.skill; k.skill = base * (input.pace || 1);
    const wasBoost = k.boost, wasSpin = k.spin;
    HD.stepKart(k, input, dt, race);
    k.skill = base;
    if (k.boost > wasBoost) boosts++;
    if (k.spin > wasSpin) spins++;
    const before = race.oils.length, beforeR = race.rockets.length, wasStar = k.star;
    HD.aiUseItem(k, race);
    if (race.oils.length > before) oilsDropped++;
    if (race.rockets.length > beforeR) rocketsFired++;
    if (k.star > wasStar) starsUsed++;
    if (!Number.isFinite(k.x + k.y + k.speed + k.progress)) throw new Error('NaN kart ' + k.id);
  }
  // bumps
  for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) {
    const a = karts[i], b = karts[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d > 0 && d < 46) { const p = (46 - d) / 2; a.x -= dx / d * p; a.y -= dy / d * p; b.x += dx / d * p; b.y += dy / d * p; }
  }
  HD.stepItems(race, dt);
  race.standings = karts.slice().sort((a, b) => b.progress - a.progress);
  race.particles = race.particles.filter(p => (p.life -= dt) > 0);
}
const order = karts.slice().sort((a, b) => (a.finishTime || 1e9) - (b.finishTime || 1e9));
const coinsBanked = karts.reduce((sum, k) => sum + (k.coins || 0), 0);
console.log(JSON.stringify({
  track: HD.TRACKS[trackIdx].name, trackLength: Math.round(HD.TRACK_LENGTH),
  simSeconds: +race.time.toFixed(1), steps,
  finished: karts.filter(k => k.finished).length,
  finishOrder: order.map(k => `${k.name} lap${k.lap} ${k.finished ? k.finishTime.toFixed(1) + 's' : 'DNF prog ' + Math.round(k.progress)}`),
  itemsGranted, oilsDropped, spins, boosts, rocketsFired, starsUsed, coinsBanked
}, null, 2));
if (!karts.every(k => k.finished)) { console.error('FAIL: not all karts finished on ' + HD.TRACKS[trackIdx].name); process.exit(1); }
if (itemsGranted === 0) { console.error('FAIL: no items granted'); process.exit(1); }
if (coinsBanked === 0) { console.error('FAIL: no coins banked'); process.exit(1); }
}
for (let t = 0; t < 3; t++) runTrack(t);
console.log('SELFTEST PASS');
