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

function runTrack(trackIdx, cc) {
HD.setTrack(trackIdx);
const karts = Array.from({ length: 8 }, (_, i) => HD.makeKart(i, i));
const race = {
  karts, standings: karts.slice(), laps: 3, time: 0, state: 'racing',
  itemRows: HD.itemRows(), coins: HD.coinRows(), oils: [], rockets: [],
  particles: [], skids: [], banner: '', bannerT: 0, bombs: [], bolts: [], cc: cc || 1, lightningCd: 0, combo: 0, comboT: 0, bestCombo: 0, shake: 0, flash: 0, state: 'racing'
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
    HD.aiUseItem(k, race, dt);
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
  const spinBefore = karts.map(k => k.spin);
  HD.stepItems(race, dt);
  karts.forEach((k, i) => { if (k.spin > spinBefore[i]) spins++; });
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
  itemsGranted, oilsDropped, spins, boosts, rocketsFired, starsUsed, coinsBanked, slipstreams: karts.reduce((a,k)=>a+(k.draftTime||0),0),
  spreadSeconds: +(Math.max(...karts.map(k=>k.finishTime))-Math.min(...karts.map(k=>k.finishTime))).toFixed(1)
}, null, 2));
if (!karts.every(k => k.finished)) { console.error('FAIL: not all karts finished on ' + HD.TRACKS[trackIdx].name); process.exit(1); }
if (itemsGranted < 15) { console.error('FAIL: item economy too thin: ' + itemsGranted); process.exit(1); }
if (spins === 0) { console.error('FAIL: no kart ever spun (items never land)'); process.exit(1); }
if (coinsBanked === 0) { console.error('FAIL: no coins banked'); process.exit(1); }
}
for (let t = 0; t < HD.TRACKS.length; t++) runTrack(t);
runTrack(3, 1.38); // 200cc MAXIMUM on Aurora Fjord must also finish cleanly
runTrack(4, 1.38); // v10 Volcano Wharf at 200cc
if (HD.TRACKS.length !== 5) throw new Error('v10 expected 5 circuits');

// --- v9 QA boundary checks -------------------------------------------------
function qaRace() {
  HD.setTrack(0);
  const karts = Array.from({ length: 8 }, (_, i) => HD.makeKart(i, i));
  return { karts, standings: karts.slice(), laps: 3, time: 30, state: 'racing',
    itemRows: HD.itemRows(), coins: HD.coinRows(), oils: [], rockets: [],
    particles: [], skids: [], banner: '', bannerT: 0, bombs: [], bolts: [],
    cc: 1.38, lightningCd: 0, combo: 0, comboT: 0, bestCombo: 0, shake: 0, flash: 0 };
}
{ // lightning: giant/golden/shield/hitCd immunity + global cooldown reroll
  const race = qaRace(), [a, b, c, d, e] = race.karts;
  b.giant = 5; c.golden = 5; d.shield = 5; e.hitCd = 2;
  a.item = 'lightning'; a.itemCount = 1; HD.useItem(a, race);
  if (b.spin || c.spin || e.spin) throw new Error('QA lightning hit immune kart');
  if (d.shield !== 0 || d.spin) throw new Error('QA shield did not block lightning');
  if (!(race.lightningCd > 0)) throw new Error('QA lightning cooldown not set');
  race.standings = race.karts.slice().reverse();
  let sawLightning = false;
  for (let i = 0; i < 200; i++) { const k = race.karts[0]; k.item = null; HD.grantItem(k, race); if (k.item === 'lightning') sawLightning = true; }
  if (sawLightning) throw new Error('QA lightning granted during cooldown');
}
{ // eliminated/finished karts: no items, no coins, no hits
  const race = qaRace(), k = race.karts[1];
  k.eliminated = true; HD.grantItem(k, race);
  if (k.item) throw new Error('QA eliminated kart granted item');
  const coin = race.coins[0]; k.x = coin.x; k.y = coin.y; k.coins = 0;
  HD.stepItems(race, 1 / 60);
  if (k.coins !== 0) throw new Error('QA eliminated kart banked coin');
}
{ // coin magnet home reset after respawn
  const race = qaRace(), k = race.karts[0], coin = race.coins[0];
  k.x = coin.x + 120; k.y = coin.y; k.magnet = 5; k.coins = 0;
  for (let i = 0; i < 90 && !coin.taken; i++) HD.stepItems(race, 1 / 60);
  if (!coin.taken) throw new Error('QA magnet never collected coin');
  coin.taken = 0.01; HD.stepItems(race, 1 / 60);
  if (coin.x !== coin.hx || coin.y !== coin.hy) throw new Error('QA coin did not return home');
}
{ // bomb fuse detonates even with nobody nearby; owner safe in first 0.9s
  const race = qaRace(), k = race.karts[0];
  k.item = 'bomb'; k.itemCount = 1; HD.useItem(k, race);
  if (race.bombs.length !== 1 || !(race.bombs[0].fuse > 0)) throw new Error('QA bomb fuse missing');
  race.karts.forEach(o => { o.x += 3000; o.y += 3000; });
  for (let i = 0; i < 60 * 4 && race.bombs.length; i++) HD.stepItems(race, 1 / 60);
  if (race.bombs.length) throw new Error('QA bomb fuse never detonated');
}
{ // rocket speed scales with cc so it can catch a 200cc kart
  const race = qaRace(), k = race.karts[7];
  race.karts[0].progress = k.progress + 500;
  k.item = 'rocket'; k.itemCount = 1; HD.useItem(k, race);
  if (!race.rockets.length || race.rockets[0].speed < 1000) throw new Error('QA rocket too slow at 200cc');
}
console.log('QA CHECKS PASS');
console.log('SELFTEST PASS');
