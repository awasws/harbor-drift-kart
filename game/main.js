// Harbor Drift — menu, modes, race loop, camera, championship and finish.
// Three harbour circuits, three modes (Grand Prix / Championship / Time
// Trial with a ghost), 8 karts, drift boosts, rockets, stars, coins.
// No network, no assets: everything is drawn and synthesized in code.
'use strict';
const HD = window.HD;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;

const keys = {};
let race = null;
const MODES = [
  { id: 'gp',    name: 'GRAND PRIX',   sub: '8 karts · 3 laps · one circuit' },
  { id: 'champ', name: 'CHAMPIONSHIP', sub: 'All 5 circuits · points decide the cup' },
  { id: 'elim',  name: 'ELIMINATION',  sub: 'Last place out every 18s · survive!' },
  { id: 'tt',    name: 'TIME TRIAL',   sub: 'Solo vs your best-lap ghost' }
];
const SPEEDS = [
  { name: '100cc', cc: 1.0, sub: 'Classic pace' },
  { name: '150cc', cc: 1.18, sub: 'Fast · twitchy' },
  { name: '200cc MAXIMUM', cc: 1.38, sub: 'INSANE speed · good luck' }
];
const DIFFS = [
  { name: 'ROOKIE', skill: 0.94 }, { name: 'PRO', skill: 1.0 }, { name: 'LEGEND', skill: 1.055 }
];
const POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
const DRIVERS = [
  { name: 'CAPTAIN GOLD', sub: 'Balanced · SPD★★★ DRF★★★', color: '#f2c230', speed: 1.0, accel: 1.0, turn: 1.0, drift: 1.0 },
  { name: 'VELOCITY VEX', sub: 'Top speed · SPD★★★★★ DRF★★', color: '#ff4fd8', speed: 1.045, accel: 0.94, turn: 0.96, drift: 0.9 },
  { name: 'DRIFT QUEEN', sub: 'Drift master · SPD★★ DRF★★★★★', color: '#57c7ff', speed: 0.985, accel: 1.02, turn: 1.10, drift: 1.35 },
  { name: 'ROCKET ROOK', sub: 'Launch king · ACC★★★★★ SPD★★★', color: '#3dffb0', speed: 1.01, accel: 1.22, turn: 1.02, drift: 0.95 }
];
const menu = { mode: 0, track: 0, diff: 1, speed: 1, driver: 0, row: 0 };

function store(key, val) {
  try {
    if (val === undefined) return window.localStorage && localStorage.getItem(key);
    if (window.localStorage) localStorage.setItem(key, val);
  } catch (e) { /* private mode: ghost simply does not persist */ }
  return null;
}

function newRace(opts) {
  opts = opts || {};
  const mode = opts.mode || 'gp';
  HD.setTrack(opts.track || 0);
  const solo = mode === 'tt';
  const karts = [];
  const count = solo ? 1 : 8;
  for (let i = 0; i < count; i++) {
    const k = HD.makeKart(i, solo ? 0 : i);
    if (k.isPlayer) { const d = DRIVERS[menu.driver]; k.name = d.name.split(' ')[1] || 'YOU'; k.color = d.color; k.statSpeed = d.speed; k.statAccel = d.accel; k.statTurn = d.turn; k.statDrift = d.drift; }
    if (!k.isPlayer) k.skill *= DIFFS[menu.diff].skill;
    karts.push(k);
  }
  race = {
    karts, standings: karts.slice(), laps: 3, time: 0,
    state: opts.demo ? 'menu' : 'countdown', countT: 3.6, lastCount: 4,
    mode, track: HD.trackIndex, round: opts.round || 0,
    points: opts.points || null, pointsAwarded: false,
    itemRows: HD.itemRows(), coins: HD.coinRows(), oils: [], rockets: [],
    particles: [], skids: [],
    lapStart: 0, lastLap: 0, bestLap: 0, wrongWay: false,
    banner: '', bannerT: 0, cam: { x: karts[0].x, y: karts[0].y }, shake: 0,
    paused: false, demo: !!opts.demo, overtakes: 0, leaderChanges: 0, lastLeader: null,
    ghost: null, ghostRec: [], ghostT: 0, lapRec: [], sector: 0, sectorStart: 0, bestSectors: [0,0,0], lastSector: null, radio: 'RADIO: Green flag — bring it home!', radioT: 4, battleT: 0, cc: SPEEDS[menu.speed].cc, combo: 0, comboT: 0, bestCombo: 0, elimT: 18, flash: 0, bolts: [], bombs: [], fireworks: [], lightningCd: 0, overtakeCd: 0, fireT: 0, confettiT: 0, finishedAt: 0, eventT: 14, eventIdx: 0, eventName: '', eventActiveT: 0, xpAwarded: false, xpGain: 0
  };
  if (solo) {
    const saved = store('harbor-drift-ghost-' + race.track);
    if (saved) { try { const g = JSON.parse(saved); race.ghost = Array.isArray(g) && g.every(p => Array.isArray(p) && p.length >= 3) ? g : null; } catch (e) { race.ghost = null; } }
    const best = parseFloat(store('harbor-drift-best-' + race.track));
    if (best > 0) race.bestLap = best;
  }
  race.addCombo = function (n) {
    race.combo = (race.combo || 0) + (n || 1); race.comboT = 6;
    race.bestCombo = Math.max(race.bestCombo || 0, race.combo);
  };
  return race;
}

let padPrev = [];
function pollPad() {
  // standard-mapping gamepad: left stick steer, RT/LT throttle/brake,
  // A drift, B/X item, Start pause-or-confirm. Edge-triggered buttons.
  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) if (gp && gp.connected) return gp;
  } catch (e) { /* no gamepad API: keyboard/touch still work */ }
  return null;
}
function playerInput() {
  if (window.__touchKeys) for (const c in window.__touchKeys) keys[c] = window.__touchKeys[c];
  const up = keys.ArrowUp || keys.KeyW, down = keys.ArrowDown || keys.KeyS;
  const left = keys.ArrowLeft || keys.KeyA, right = keys.ArrowRight || keys.KeyD;
  let throttle = up ? 1 : down ? -1 : 0;
  let steer = (right ? 1 : 0) - (left ? 1 : 0);
  let drift = !!keys.Space;
  const gp = pollPad();
  if (gp) {
    const ax = gp.axes[0] || 0;
    if (Math.abs(ax) > 0.14) steer = Math.max(-1, Math.min(1, ax));
    const rt = gp.buttons[7] ? gp.buttons[7].value : 0;
    const lt = gp.buttons[6] ? gp.buttons[6].value : 0;
    if (rt > 0.08) throttle = rt; else if (lt > 0.08) throttle = -lt;
    if (gp.buttons[0] && gp.buttons[0].pressed) drift = true;
    const itemBtn = (gp.buttons[1] && gp.buttons[1].pressed) || (gp.buttons[2] && gp.buttons[2].pressed);
    if (itemBtn && !padPrev.item && race && race.state === 'racing' && !race.paused)
      HD.useItem(race.karts[0], race);
    padPrev.item = !!itemBtn;
    const startBtn = gp.buttons[9] && gp.buttons[9].pressed;
    if (startBtn && !padPrev.start && race) {
      if (race.state === 'menu') startFromMenu();
      else if (race.state === 'finished') advanceAfterFinish();
      else race.paused = !race.paused;
    }
    padPrev.start = !!startBtn;
  }
  return { throttle, steer, drift };
}

function sortStandings() {
  race.standings = race.karts.slice().sort((a, b) =>
    (b.finished - a.finished) || (a.eliminated - b.eliminated) ||
    (a.finished && b.finished ? a.finishTime - b.finishTime : b.progress - a.progress));
}

function stepAI(k, dt) {
  const input = HD.aiInput(k, race, dt);
  const baseSkill = k.skill; k.skill = baseSkill * (input.pace || 1);
  HD.stepKart(k, input, dt, race);
  k.skill = baseSkill;
  HD.aiUseItem(k, race, dt);
}

function stepParticles(dt) {
  for (const p of race.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.confetti) { p.vy += 420 * dt; p.vx *= (1 - 1.6 * dt); }
    if (p.smoke) p.r += 26 * dt;
  }
  race.particles = race.particles.filter(p => p.life > 0);
  if (race.particles.length > 750) race.particles.splice(0, race.particles.length - 750);
  for (const sk of race.skids) sk.life -= dt;
  race.skids = race.skids.filter(sk => sk.life > 0);
}

function step(dt) {
  if (race.paused) return;
  const player = race.karts[0];
  if (race.state === 'menu') {
    // attract mode: the whole field races behind the title screen
    race.time += dt;
    for (const k of race.karts) stepAI(k, dt);
    HD.stepItems(race, dt);
    sortStandings();
    stepParticles(dt);
    const lead = race.standings[0];
    race.cam.x += (lead.x - race.cam.x) * Math.min(1, dt * 2.4);
    race.cam.y += (lead.y - race.cam.y) * Math.min(1, dt * 2.4);
    if (race.time > 55) newRace({ demo: true, track: menu.track });
    return;
  }
  if (race.state === 'countdown') {
    race.countT -= dt;
    const c = Math.ceil(race.countT);
    if (c !== race.lastCount && c >= 0) { race.lastCount = c; HD.audio.count(c === 0); }
    if (race.countT <= 0) { race.state = 'racing'; race.banner = 'GO!'; race.bannerT = 1.1; }
    return;
  }
  if (race.state === 'finished') {
    for (const k of race.karts) if (!k.isPlayer && !k.eliminated) stepAI(k, dt);
    race.time += dt;
    HD.stepItems(race, dt);
    stepParticles(dt);
    race.confettiT = (race.confettiT || 0) - dt;
    if (race.confettiT <= 0) { race.confettiT = 0.12; race.particles.push(HD.confetti(player.x + (Math.random() - 0.5) * 700, player.y - 320)); }
    race.fireT = (race.fireT || 0) - dt;
    if (race.fireT <= 0) { race.fireT = 0.5;
      const fx = player.x + (Math.random()-0.5)*1100, fy = player.y - 260 - Math.random()*260;
      const col = ['#ff4fd8','#57c7ff','#f7d154','#3dffb0','#ff7a2e'][Math.floor(Math.random()*5)];
      for (let i=0;i<46;i++){ const a=i/46*Math.PI*2, sp=150+Math.random()*190;
        race.particles.push({x:fx,y:fy,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:1.15,max:1.15,r:5,color:col,confetti:i%3===0}); }
    }
    race.cam.x += (player.x - race.cam.x) * Math.min(1, dt * 2.2);
    race.cam.y += (player.y - race.cam.y) * Math.min(1, dt * 2.2);
    return;
  }
  race.time += dt;
  race.bannerT = Math.max(0, race.bannerT - dt);
  race.comboT = Math.max(0, (race.comboT||0) - dt); race.overtakeCd = Math.max(0, (race.overtakeCd||0) - dt);
  if (race.comboT === 0) race.combo = 0;
  race.bestCombo = Math.max(race.bestCombo||0, race.combo||0);
  if (HD.audio) HD.audio.intense = player.lap === race.laps || race.mode === 'elim';
  if (race.mode === 'elim') {
    race.elimT -= dt;
    if (race.elimT <= 0) {
      race.elimT = 18;
      const alive = race.standings.filter(k => !k.eliminated && !k.finished);
      if (alive.length > 1) {
        const out = alive[alive.length - 1];
        out.eliminated = true; out.spin = 2.2; out.speed *= 0.2;
        race.banner = '☠ ' + out.name + ' ELIMINATED!'; race.bannerT = 1.8;
        for (let i=0;i<36;i++) race.particles.push(HD.confetti(out.x, out.y-20));
        if (HD.audio && HD.audio.alarm) HD.audio.alarm();
        if (out.isPlayer || alive.length === 2) { player.finished = true; player.finishTime = race.time; sortStandings(); }
      }
    }
  }
  // v10 harbour events: the port itself joins the race every ~22s
  race.eventT -= dt; race.eventActiveT = Math.max(0, (race.eventActiveT||0) - dt);
  if (race.eventT <= 0 && race.state === 'racing' && !race.demo) {
    race.eventT = 22; race.eventActiveT = 6;
    const evs = ['GOLD RUSH','CRANE DROP','TIDE SURGE','EMBER SQUALL','FIREWORKS'];
    const ev = evs[race.eventIdx++ % evs.length]; race.eventName = ev;
    race.banner = '⚓ HARBOUR EVENT: ' + ev + '!'; race.bannerT = 2.0;
    race.radio = 'RADIO: Harbour event — ' + ev.toLowerCase() + ', adapt!'; race.radioT = 3.4;
    if (ev === 'GOLD RUSH') for (const k of race.karts) if (!k.eliminated && !k.finished) { k.coins = Math.min(10, (k.coins||0) + 3); for (let i=0;i<10;i++) race.particles.push(HD.coinSpark(k.x, k.y)); }
    if (ev === 'CRANE DROP') for (const k of race.karts) if (!k.eliminated && !k.finished && Math.random() < 0.75) race.bombs.push({ x: k.x + Math.cos(k.angle)*180, y: k.y + Math.sin(k.angle)*180, life: 9, fuse: 1.6, owner: -1, age: 2 });
    if (ev === 'TIDE SURGE') race.standings.forEach((k, i) => { if (i >= 3 && !k.eliminated && !k.finished) k.boost = Math.max(k.boost, 1.6); });
    if (ev === 'EMBER SQUALL') { race.shake = Math.min(10, race.shake + 5); for (const k of race.karts) if (!k.eliminated) { k.vx += 130; k.vy -= 60; } }
    if (ev === 'FIREWORKS') for (let f=0; f<5; f++) { const fx = player.x + (Math.random()-0.5)*1000, fy = player.y - 300 - Math.random()*200, col = ['#ff4fd8','#57c7ff','#f7d154','#3dffb0'][f%4];
      for (let i=0;i<40;i++){ const a=i/40*Math.PI*2, sp=160+Math.random()*180; race.particles.push({x:fx,y:fy,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,life:1.2,max:1.2,r:5,color:col,confetti:i%3===0}); } }
    if (HD.audio && HD.audio.pickup) HD.audio.pickup();
  }
  if (HD.audio && HD.audio.ctx) {
    HD.audio.engine(Math.min(1, Math.abs(player.speed) / 600), player.boost > 0);
    HD.audio.music(true);
  }

  const wasLap = player.lap;
  HD.stepKart(player, playerInput(), dt, race);
  // time-trial ghost: record this lap, replay the best one
  if (race.mode === 'tt') {
    race.ghostT += dt;
    if (race.ghostT > 0.1) {
      race.ghostT = 0;
      race.lapRec.push([Math.round(player.x), Math.round(player.y), +player.angle.toFixed(2)]);
    }
  }
  if (player.lap > wasLap) {
    race.lastLap = race.time - race.lapStart; race.lapStart = race.time;
    const isBest = !race.bestLap || race.lastLap < race.bestLap;
    if (isBest) race.bestLap = race.lastLap;
    if (race.mode === 'tt' && isBest && race.lapRec.length > 40) {
      race.ghost = race.lapRec;
      store('harbor-drift-ghost-' + race.track, JSON.stringify(race.ghost));
      store('harbor-drift-best-' + race.track, String(race.bestLap));
    }
    race.lapRec = [];
    race.banner = (player.lap === race.laps ? 'FINAL LAP!  ' : 'LAP ' + player.lap + ' / ' + race.laps + '  ')
      + 'last ' + HD.fmtTime(race.lastLap) + (isBest && race.time > 5 ? '  ★ BEST' : '');
    race.bannerT = 1.9;
    if (HD.audio) HD.audio.pickup();
  }
  // v7 sector timing: 3 sectors per lap, delta vs personal best sector
  const lapFracNow = player.progress < 0 ? 0
    : ((player.progress % HD.TRACK_LENGTH) + HD.TRACK_LENGTH) % HD.TRACK_LENGTH / HD.TRACK_LENGTH;
  const sectorNow = Math.min(2, Math.floor(lapFracNow * 3));
  if (sectorNow !== race.sector && race.time > 3) {
    const prev = race.sector;
    if (sectorNow === (prev + 1) % 3) {
      const st = race.time - race.sectorStart;
      const best = race.bestSectors[prev];
      race.lastSector = { n: prev + 1, t: st, delta: best ? st - best : 0, purple: !best || st < best };
      if (!best || st < best) race.bestSectors[prev] = st;
      race.radio = race.lastSector.purple ? 'RADIO: Purple sector ' + (prev+1) + ' — flying!' : 'RADIO: Sector ' + (prev+1) + ' +' + race.lastSector.delta.toFixed(1) + 's — push!';
      race.radioT = 3.2;
    }
    race.sector = sectorNow; race.sectorStart = race.time;
  }
  race.radioT = Math.max(0, (race.radioT || 0) - dt);
  // v7 battle detection: nearest rival within striking distance
  race.battleT = Math.max(0, (race.battleT || 0) - dt);
  let nearest = null, nd = 1e9;
  for (const k of race.karts) { if (k.isPlayer || k.eliminated || k.finished) continue; const d = Math.hypot(k.x-player.x, k.y-player.y); if (d < nd) { nd = d; nearest = k; } }
  race.nearestRival = nearest; race.nearestDist = nd;
  if (nearest && nd < 86 && Math.abs(player.speed) > 330 && race.battleT <= 0 && race.time > 6) race.addCombo(1);
  if (nearest && nd < 150 && race.battleT <= 0 && race.time > 6) {
    race.banner = '⚔ BATTLE WITH ' + nearest.name + '!'; race.bannerT = Math.max(race.bannerT, 1.0); race.battleT = 9;
  }
  const tang = HD.CENTRE[player.idx];
  race.wrongWay = player.speed > 90 &&
    (Math.cos(player.angle) * tang.tx + Math.sin(player.angle) * tang.ty) < -0.45;
  for (const k of race.karts) if (!k.isPlayer) stepAI(k, dt);
  // kart-to-kart bumps; a star kart spins anyone it touches
  for (let i = 0; i < race.karts.length; i++) for (let j = i + 1; j < race.karts.length; j++) {
    const a = race.karts[i], b = race.karts[j];
    if (a.eliminated || b.eliminated) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d > 0 && d < 46) {
      const push = (46 - d) / 2, ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
      if ((a.star > 0 || a.giant > 0 || a.golden > 0) && b.star <= 0 && b.giant <= 0 && b.golden <= 0 && b.spin <= 0 && (b.hitCd||0) <= 0) { b.spin = 1.15; b.hitCd = 2.4; b.speed *= 0.35; if (a.isPlayer) race.addCombo(1); }
      else if ((b.star > 0 || b.giant > 0 || b.golden > 0) && a.star <= 0 && a.giant <= 0 && a.golden <= 0 && a.spin <= 0 && (a.hitCd||0) <= 0) { a.spin = 1.15; a.hitCd = 2.4; a.speed *= 0.35; }
      else {
        const slower = Math.abs(a.speed) < Math.abs(b.speed) ? a : b;
        slower.speed *= 0.94;
      }
      if (a.isPlayer || b.isPlayer) race.shake = Math.min(9, race.shake + 4);
    }
  }
  HD.stepItems(race, dt);
  sortStandings();
  const placeNow = race.standings.indexOf(player) + 1;
  if (race.lastPlace && placeNow < race.lastPlace && race.time > 4) {
    race.overtakes += race.lastPlace - placeNow;
    if (race.overtakeCd <= 0) {
      race.addCombo(1); race.overtakeCd = 2.5;
      race.banner = 'P' + placeNow + '!  ' + (placeNow === 1 ? 'YOU LEAD!' : 'OVERTAKE!');
      race.bannerT = Math.max(race.bannerT, 1.2);
    }
  }
  race.lastPlace = placeNow;
  const leader = race.standings[0];
  if (leader && race.lastLeader && leader !== race.lastLeader && race.time > 6) {
    race.leaderChanges++;
    if (!leader.isPlayer && race.bannerT <= 0) { race.banner = leader.name + ' TAKES THE LEAD!'; race.bannerT = 1.1; }
  }
  if (leader) race.lastLeader = leader;
  stepParticles(dt);
  race.shake = Math.max(0, race.shake - dt * 26);

  if (player.finished && race.state === 'racing') {
    race.state = 'finished'; race.finishedAt = race.time;
    HD.audio.finish(); HD.audio.music(false); if (HD.audio.engineOff) HD.audio.engineOff();
    if (race.mode === 'champ' && !race.pointsAwarded) {
      race.pointsAwarded = true;
      race.points = race.points || {};
      race.standings.forEach((k, i) => { race.points[k.id] = (race.points[k.id] || 0) + POINTS[i]; });
    }
    if (!race.xpAwarded && !race.demo) { race.xpAwarded = true;
      const placeXp = race.standings.indexOf(player) + 1;
      race.xpGain = Math.max(10, 120 - placeXp * 12) + (race.bestCombo||0) * 4 + (player.coins||0) * 2;
      const xp = (parseInt(store('harbor-drift-xp') || '0', 10) || 0) + race.xpGain;
      store('harbor-drift-xp', String(xp));
      if (placeXp === 1) store('harbor-drift-trophies', String((parseInt(store('harbor-drift-trophies') || '0', 10) || 0) + 1));
    }
    for (let i = 0; i < 130; i++) race.particles.push(HD.confetti(player.x, player.y - 30));
  }
  const look = 90;
  const tx = player.x + Math.cos(player.angle) * look, ty = player.y + Math.sin(player.angle) * look;
  race.cam.x += (tx - race.cam.x) * Math.min(1, dt * 4.5);
  race.cam.y += (ty - race.cam.y) * Math.min(1, dt * 4.5);
}

function drawGhost() {
  if (race.mode !== 'tt' || !race.ghost || race.state !== 'racing') return;
  const idx = Math.min(race.ghost.length - 1,
    Math.floor((race.time - race.lapStart) / 0.1));
  if (idx < 0) return;
  const [x, y, a] = race.ghost[idx];
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = 0.45;
  HD.poly(ctx, [[34, 0], [20, -13], [-6, -16], [-24, -13], [-28, 0], [-24, 13], [-6, 16], [20, 13]], '#bfe6f2');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-30, -20, 9, 40);
  ctx.beginPath(); ctx.arc(-4, 0, 10, 0, 7); ctx.fill();
  ctx.restore(); ctx.globalAlpha = 1;
  ctx.font = 'bold 14px Arial'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(191,230,242,0.9)';
  ctx.fillText('GHOST', x, y - 34);
}

function draw() {
  const player = race.karts[0];
  const focus = race.state === 'menu' ? race.standings[0] : player;
  const zoom = 1.02 - Math.min(0.13, Math.abs(focus.speed) / 5200) - (focus.boost > 0 ? 0.035 : 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = HD.PALETTE.water; ctx.fillRect(0, 0, W, H);
  ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom);
  ctx.translate(-race.cam.x + (Math.random() - 0.5) * race.shake,
                -race.cam.y + (Math.random() - 0.5) * race.shake);
  HD.drawWorld(ctx, race.cam, { w: W / zoom, h: H / zoom }, race.time);
  for (const sk of race.skids) {
    ctx.save(); ctx.translate(sk.x, sk.y); ctx.rotate(sk.a);
    ctx.globalAlpha = Math.min(0.55, sk.life / 5 * 0.55);
    ctx.fillStyle = '#14181f'; ctx.fillRect(-15, -19, 30, 9); ctx.fillRect(-15, 10, 30, 9);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  HD.drawItems(ctx, race, race.time);
  drawGhost();
  for (const p of race.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max) * (p.smoke ? 0.55 : 1);
    ctx.fillStyle = p.color;
    if (p.confetti) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.life * 7); ctx.fillRect(-6, -3, 12, 6); ctx.restore(); }
    else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  for (const k of race.karts.slice(1)) HD.drawKart(ctx, k, race.time);
  HD.drawKart(ctx, player, race.time);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = HD.PALETTE.night
      ? 'rgba(4,8,20,' + (0.075 - i * 0.013) + ')'
      : 'rgba(24,16,38,' + (0.055 - i * 0.01) + ')';
    const m = i * 26;
    ctx.fillRect(0, 0, W, 90 - m); ctx.fillRect(0, H - 90 + m, W, 90 - m);
    ctx.fillRect(0, 0, 90 - m, H); ctx.fillRect(W - 90 + m, 0, 90 - m, H);
  }
  if (player.boost > 0 && race.state === 'racing') {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + Math.sin(race.time * 3 + i) * 0.2;
      const r0 = 330 + ((race.time * 900 + i * 137) % 260);
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r0, H / 2 + Math.sin(a) * r0 * 0.62);
      ctx.lineTo(W / 2 + Math.cos(a) * (r0 + 74), H / 2 + Math.sin(a) * (r0 + 74) * 0.62);
      ctx.stroke();
    }
  }
  if ((race.flash||0) > 0) { ctx.fillStyle = 'rgba(255,255,220,' + Math.min(0.75, race.flash) + ')'; ctx.fillRect(0,0,W,H); }
  if (race.track === 2 && race.state !== 'menu') { // dawn rain squall
    ctx.strokeStyle = 'rgba(190,225,245,0.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 90; i++) {
      const x = (i * 173 + race.time * 620) % (W + 80) - 40;
      const y = (i * 211 + race.time * 980) % (H + 60) - 30;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 26); ctx.stroke();
    }
  }
  if (race.state === 'racing' && race.karts[0].lap === race.laps) {
    ctx.strokeStyle = 'rgba(247,209,84,' + (0.25 + Math.sin(race.time * 6) * 0.15) + ')';
    ctx.lineWidth = 6; ctx.strokeRect(3, 3, W - 6, H - 6);
  }
  if (race.state === 'menu') { drawMenu(); return; }
  if (race.state !== 'finished') HD.drawHUD(ctx, race, W, H);
  if (race.wrongWay && race.state === 'racing') {
    ctx.textAlign = 'center'; ctx.font = 'bold 44px Arial';
    ctx.fillStyle = 'rgba(120,10,10,0.82)'; ctx.fillRect(W / 2 - 220, 292, 440, 64);
    ctx.fillStyle = '#ffffff'; ctx.fillText('⚠ WRONG WAY!', W / 2, 337);
  }
  if (race.bestLap && race.state === 'racing') {
    ctx.textAlign = 'left'; ctx.font = 'bold 18px Arial'; ctx.fillStyle = 'rgba(10,24,38,0.75)';
    ctx.fillRect(18, 222, 218, 30);
    ctx.fillStyle = '#f7d154'; ctx.fillText('BEST LAP  ' + HD.fmtTime(race.bestLap), 30, 244);
  }
  if (race.state === 'countdown') {
    const c = Math.ceil(race.countT);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,22,34,0.55)'; ctx.fillRect(0, H / 2 - 150, W, 240);
    ctx.fillStyle = 'rgba(10,22,34,0.55)'; ctx.fillRect(W / 2 - 190, H / 2 - 238, 380, 84);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 36px Arial';
    const title = race.mode === 'champ'
      ? 'CHAMPIONSHIP · RACE ' + (race.round + 1) + '/' + HD.TRACKS.length + ' — ' + HD.TRACKS[race.track].name
      : race.mode === 'tt' ? 'TIME TRIAL — ' + HD.TRACKS[race.track].name
      : race.mode === 'elim' ? 'ELIMINATION — LAST PLACE OUT EVERY 18s'
      : HD.TRACKS[race.track].name + ' — 8 KARTS · 3 LAPS';
    ctx.fillText(title, W / 2, H / 2 - 92);
    ctx.fillStyle = '#f7d154'; ctx.font = 'bold 130px Arial';
    ctx.fillText(c > 0 ? String(c) : 'GO!', W / 2, H / 2 + 55);
    for (let i = 0; i < 3; i++) {
      const lit = c <= 0 ? true : (3 - c) > i;
      ctx.fillStyle = 'rgba(10,18,26,0.9)';
      ctx.beginPath(); ctx.arc(W / 2 - 90 + i * 90, H / 2 - 196, 30, 0, 7); ctx.fill();
      ctx.fillStyle = lit ? (c <= 0 ? '#3f9e6e' : '#d64541') : 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.arc(W / 2 - 90 + i * 90, H / 2 - 196, 22, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(10,22,34,0.72)'; ctx.fillRect(W / 2 - 470, H / 2 + 78, 940, 40);
    ctx.fillStyle = '#bfe6f2'; ctx.font = 'bold 22px Arial';
    ctx.fillText('Drift the hairpins, grab coins and items, mind the oil — first across the line wins.', W / 2, H / 2 + 106);
  }
  if (race.state === 'finished') drawResults();
  if (race.paused) {
    ctx.fillStyle = 'rgba(6,14,24,0.72)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = '#f7d154'; ctx.font = 'bold 72px Arial';
    ctx.fillText('PAUSED', W / 2, H / 2 - 30);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 26px Arial';
    ctx.fillText('P / Esc resume · R restart · Q quit to menu · M mute', W / 2, H / 2 + 30);
  }
}

function drawMenu() {
  ctx.fillStyle = 'rgba(6,16,28,0.50)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f7d154'; ctx.font = 'bold 96px Arial';
  ctx.fillText('HARBOR DRIFT', W / 2, 128);
  ctx.fillStyle = '#bfe6f2'; ctx.font = 'bold 25px Arial';
  ctx.fillText('⚡ MAXIMUM ⚡ 8 karts · 5 circuits · driver select · harbour events', W / 2, 168);
  const careerXp = parseInt(store('harbor-drift-xp') || '0', 10) || 0;
  const careerLv = 1 + Math.floor(careerXp / 300), trophies = parseInt(store('harbor-drift-trophies') || '0', 10) || 0;
  ctx.fillStyle = '#ffd94d'; ctx.font = 'bold 20px Arial';
  ctx.fillText('★ CAREER LEVEL ' + careerLv + ' · ' + careerXp + ' XP · ' + trophies + ' wins', W / 2, 196);
  const rows = [
    { label: 'MODE', value: MODES[menu.mode].name, sub: MODES[menu.mode].sub },
    { label: 'CIRCUIT', value: HD.TRACKS[menu.track].name, sub: HD.TRACKS[menu.track].sub },
    { label: 'RIVALS', value: DIFFS[menu.diff].name, sub: 'AI pace and aggression' },
    { label: 'SPEED', value: SPEEDS[menu.speed].name, sub: SPEEDS[menu.speed].sub },
    { label: 'DRIVER', value: DRIVERS[menu.driver].name, sub: DRIVERS[menu.driver].sub }
  ];
  rows.forEach((row, i) => {
    const y = 248 + i * 66, active = menu.row === i;
    HD.panel(ctx, W / 2 - 360, y - 42, 720, 66);
    if (active) { ctx.strokeStyle = '#f7d154'; ctx.lineWidth = 4; ctx.strokeRect(W / 2 - 360, y - 42, 720, 66); }
    ctx.textAlign = 'left'; ctx.fillStyle = '#8fb8c9'; ctx.font = 'bold 19px Arial';
    ctx.fillText(row.label, W / 2 - 332, y - 14);
    ctx.fillStyle = active ? '#f7d154' : '#ffffff'; ctx.font = 'bold 32px Arial';
    ctx.fillText((active ? '◀ ' : '') + row.value + (active ? ' ▶' : ''), W / 2 - 332, y + 15);
    ctx.textAlign = 'right'; ctx.fillStyle = '#bfe6f2'; ctx.font = 'bold 19px Arial';
    ctx.fillText(row.sub, W / 2 + 332, y - 14);
  });
  const pulse = 0.75 + Math.sin(race.time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.textAlign = 'center'; ctx.fillStyle = '#f7d154'; ctx.font = 'bold 40px Arial';
  ctx.fillText('PRESS ENTER OR CLICK TO RACE', W / 2, 606);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.font = 'bold 19px Arial';
  ctx.fillText('↑↓ choose · ←→ change · WASD drive · SPACE drift/trick · SHIFT item · F fullscreen', W / 2, 638);
  ctx.fillStyle = '#8fb8c9'; ctx.font = 'bold 17px Arial';
  ctx.fillText('Harbour events every 22s · ultra drift = purple boost · career XP saved locally', W / 2, 664);
}

function drawResults() {
  const player = race.karts[0];
  const place = race.standings.indexOf(player) + 1;
  const suffix = ['st', 'nd', 'rd'][place - 1] || 'th';
  const champDone = race.mode === 'champ' && race.round >= HD.TRACKS.length - 1;
  ctx.fillStyle = 'rgba(10,22,34,0.78)'; ctx.fillRect(W / 2 - 350, 70, 700, 540);
  ctx.strokeStyle = '#f7d154'; ctx.lineWidth = 4; ctx.strokeRect(W / 2 - 350, 70, 700, 540);
  ctx.textAlign = 'center'; ctx.fillStyle = '#f7d154'; ctx.font = 'bold 58px Arial';
  ctx.fillText(champDone ? '★ CHAMPIONSHIP ★' : race.mode === 'tt' ? 'TIME TRIAL' : player.eliminated ? 'ELIMINATED ' + place + suffix : place === 1 ? 'YOU WIN!' : 'FINISHED ' + place + suffix, W / 2, 142);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 26px Arial';
  ctx.font = 'bold 24px Arial';
  ctx.fillText('Your time ' + HD.fmtTime(player.finishTime) +
    (race.bestLap ? ' · best lap ' + HD.fmtTime(race.bestLap) : '') +
    ' · coins ' + (player.coins || 0) + '/10', W / 2, 184);
  const rows = champDone || race.mode === 'champ'
    ? race.karts.slice().sort((a, b) => (race.points[b.id] || 0) - (race.points[a.id] || 0))
    : race.standings;
  rows.forEach((k, i) => {
    const y = 230 + i * 34;
    if (i === 0) { ctx.fillStyle = 'rgba(247,209,84,0.18)'; ctx.fillRect(W / 2 - 300, y - 28, 600, 36); }
    ctx.fillStyle = k.color; ctx.fillRect(W / 2 - 270, y - 22, 24, 24);
    ctx.textAlign = 'left'; ctx.fillStyle = k.isPlayer ? '#f7d154' : '#ffffff';
    ctx.font = 'bold 27px Arial';
    ctx.fillText((i + 1) + '.  ' + k.name + (i === 0 && champDone ? '  ★' : ''), W / 2 - 232, y);
    ctx.textAlign = 'right';
    const racePlace = race.standings.indexOf(k);
    ctx.fillText(race.mode === 'champ'
      ? (race.points[k.id] || 0) + ' pts  (+' + POINTS[racePlace] + ')'
      : k.eliminated ? '☠ OUT' : k.finished ? HD.fmtTime(k.finishTime) : 'lap ' + k.lap + '/' + race.laps, W / 2 + 270, y);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = '#bfe6f2'; ctx.font = 'bold 24px Arial';
  ctx.fillText(race.mode === 'champ' && !champDone
    ? 'ENTER / click — next circuit: ' + HD.TRACKS[(race.round + 1) % HD.TRACKS.length].name
    : 'ENTER / click — race again · Q — menu', W / 2, 578);
  ctx.fillStyle = '#f7d154'; ctx.font = 'bold 18px Arial';
  const grade = place===1 && (race.bestCombo||0)>=4 ? 'S' : place===1 ? 'A' : place<=3 ? 'B' : place<=5 ? 'C' : 'D';
  ctx.fillStyle = '#ffd94d'; ctx.font = 'bold 19px Arial';
  ctx.fillText('★ +' + (race.xpGain || 0) + ' CAREER XP · LEVEL ' + (1 + Math.floor((parseInt(store('harbor-drift-xp') || '0', 10) || 0) / 300)), W / 2, 502);
  ctx.fillStyle = '#f7d154'; ctx.font = 'bold 18px Arial';
  ctx.fillText('GRADE '+grade+' · Overtakes ' + (race.overtakes || 0) + ' · Combo ×' + (race.bestCombo||0) + ' · Lead changes ' + (race.leaderChanges || 0) +
    (race.bestLap ? ' · Best ' + HD.fmtTime(race.bestLap) : ''), W / 2, 530);
}

function startFromMenu() {
  HD.audio.ensure(); HD.audio.menuPick();
  const mode = MODES[menu.mode].id;
  newRace({ mode, track: mode === 'champ' ? 0 : menu.track, round: 0, points: {} });
}
function advanceAfterFinish() {
  if (race.finishedAt && race.time - race.finishedAt < 1.2) return;
  if (race.mode === 'champ' && race.round < HD.TRACKS.length - 1) {
    newRace({ mode: 'champ', track: race.round + 1, round: race.round + 1, points: race.points });
  } else if (race.mode === 'champ') {
    newRace({ mode: 'champ', track: 0, round: 0, points: {} });
  } else {
    newRace({ mode: race.mode, track: race.track, round: race.round, points: race.points });
  }
}
function toMenu() {
  HD.audio.music(false); if (HD.audio.engineOff) HD.audio.engineOff();
  newRace({ demo: true, track: menu.track });
}

// ---- deterministic screenshot scenes (?shot=1..4) ---------------------------
// Each scene poses a real mid-race state through the same physics/render code
// so screenshots are genuine frames of the game, reproducible on demand.
function pose(k, frac, lane, speed) {
  const i = Math.floor(frac * HD.CENTRE.length) % HD.CENTRE.length, p = HD.CENTRE[i];
  k.x = p.x + p.nx * lane; k.y = p.y + p.ny * lane; k.angle = p.angle;
  k.idx = i; k.lastS = p.s; k.progress = p.s; k.speed = speed || 0;
  k.vx = Math.cos(p.angle) * k.speed; k.vy = Math.sin(p.angle) * k.speed;
  return p;
}
function shotScene(n) {
  if (n === 2) {            // title menu over the live attract-mode field
    menu.mode = 2; menu.track = 4; menu.speed = 2; menu.driver = 2; menu.row = 4;
    newRace({ demo: true, track: 4 });
    race.time = 18.4;
    const P = race.karts;
    pose(P[0], 0.188, -30, 392); pose(P[1], 0.194, 42, 380);
    pose(P[2], 0.182, 48, 372); pose(P[3], 0.176, -52, 360);
    pose(P[4], 0.170, 12, 348); pose(P[5], 0.164, -44, 340);
    pose(P[6], 0.158, 44, 332); pose(P[7], 0.152, -10, 324);
    P[0].drifting = true; P[0].driftDir = 1; P[0].driftCharge = 0.95;
    sortStandings();
    race.cam.x = P[1].x; race.cam.y = P[1].y;
    draw(); return;
  }
  if (n === 3) {            // aurora fjord: lightning + rocket chase on the final lap
    menu.driver = 2; newRace({ mode: 'elim', track: 4 });
    race.state = 'racing'; race.time = 96.2;
    const P = race.karts;
    pose(P[0], 0.435, -18, 478); P[0].boost = 1.2; P[0].giant = 6; P[0].coins = 10; P[0].item = 'lightning'; P[0].itemCount = 1; P[0].z = 90; P[0].trick = 1;
    pose(P[1], 0.452, 30, 150); P[1].spin = 0.9; P[1].shrink = 4;
    pose(P[2], 0.424, 46, 392); P[2].star = 4;
    pose(P[3], 0.414, -46, 378); pose(P[4], 0.404, 6, 366);
    pose(P[5], 0.394, -34, 354); pose(P[6], 0.385, 42, 346); pose(P[7], 0.376, -6, 338);
    P.forEach(k => { k.lap = 3; k.progress += HD.TRACK_LENGTH * 2; });
    const rp = HD.CENTRE[Math.floor(0.444 * HD.CENTRE.length)];
    race.rockets.push({ x: rp.x, y: rp.y, angle: rp.angle, speed: 640, life: 5, owner: 0, target: P[1] });
    race.banner = '⚓ HARBOUR EVENT: CRANE DROP!'; race.eventName = 'CRANE DROP'; race.eventActiveT = 5; race.eventT = 17; race.bannerT = 2; race.combo = 5; race.radioT = 0; race.elimT = 7; race.bolts.push({x:P[1].x,y:P[1].y,life:0.55},{x:P[2].x,y:P[2].y,life:0.55}); race.bombs.push({x:P[3].x+70,y:P[3].y,life:9,fuse:1,owner:0,age:2});
    race.bestLap = 40.8;
    for (let s = 0; s < 22; s++) race.particles.push(HD.flame(P[0]));
    for (let s = 0; s < 14; s++) race.particles.push(HD.starTrail(P[2]));
    sortStandings();
    race.cam.x = P[0].x + Math.cos(P[0].angle) * 90;
    race.cam.y = P[0].y + Math.sin(P[0].angle) * 90;
    draw(); return;
  }
  if (n === 4) {            // championship trophy board after race 3
    newRace({ mode: 'champ', track: 4, round: 4, points: { 0: 38, 1: 32, 2: 27, 3: 22, 4: 18, 5: 14, 6: 10, 7: 6 } });
    race.state = 'finished'; race.time = 124.6; race.bestLap = 39.7; race.overtakes = 14; race.leaderChanges = 9; race.bestCombo = 7; race.xpGain = 136;
    const P = race.karts;
    pose(P[0], 0.079, -20, 405);
    pose(P[1], 0.068, 34, 382); pose(P[2], 0.062, -42, 370); pose(P[3], 0.056, 16, 358);
    pose(P[4], 0.050, -30, 348); pose(P[5], 0.045, 44, 340);
    pose(P[6], 0.040, -12, 332); pose(P[7], 0.035, 28, 324);
    P.forEach((k, i) => {
      k.lap = 3; k.progress += HD.TRACK_LENGTH * 2; k.coins = 10 - i;
      k.finished = i < 3; k.finishTime = 124.6 + i * 2.4;
    });
    P[0].progress = HD.TRACK_LENGTH * 3 + 40;
    for (let s = 0; s < 110; s++) race.particles.push(HD.confetti(P[0].x + (Math.random() - 0.5) * 1000, P[0].y - 280 + Math.random() * 220));
    sortStandings();
    race.cam.x = P[0].x + 430; race.cam.y = P[0].y;
    draw(); return;
  }
  // shot 1 — cover: sunset drift battle, coins, rocket and star in frame
  newRace({ mode: 'gp', track: 0 });
  race.state = 'racing'; race.time = 42.7;
  const P = race.karts;
  pose(P[0], 0.188, -30, 398); P[0].drifting = true; P[0].driftDir = 1; P[0].driftCharge = 0.95;
  P[0].item = 'golden'; P[0].itemCount = 1; P[0].coins = 10; P[0].giant = 7; P[0].golden = 5; P[0].driftCharge = 1.8;
  pose(P[1], 0.194, 42, 384); P[1].drifting = true; P[1].driftDir = 1; P[1].driftCharge = 0.6;
  pose(P[2], 0.182, 48, 376); P[2].star = 5;
  pose(P[3], 0.176, -52, 364); pose(P[4], 0.170, 12, 352);
  pose(P[5], 0.164, -44, 344); pose(P[6], 0.158, 44, 336); pose(P[7], 0.152, -10, 328);
  P.forEach(k => { k.lap = 2; k.progress += HD.TRACK_LENGTH; });
  const rp = HD.CENTRE[Math.floor(0.203 * HD.CENTRE.length)];
  race.rockets.push({ x: rp.x + rp.nx * 20, y: rp.y + rp.ny * 20, angle: rp.angle, speed: 640, life: 5, owner: 3, target: P[1] });
  race.banner = '⚓ GOLD RUSH — GOLDEN GIANT ULTRA DRIFT!'; race.eventName = 'GOLD RUSH'; race.eventActiveT = 5; race.eventT = 17; race.bannerT = 2; race.radioT = 0; race.bestLap = 42.7; race.combo = 6; race.bombs.push({x:P[3].x+80,y:P[3].y+30,life:9,fuse:1,owner:0,age:2}); race.bolts.push({x:P[5].x,y:P[5].y,life:0.55});
  for (let s = 0; s < 26; s++) { race.particles.push(HD.spark(P[0])); race.particles.push(HD.spark(P[1])); }
  for (let s = 0; s < 16; s++) { race.particles.push(HD.smoke(P[0])); race.particles.push(HD.smoke(P[1])); }
  for (let s = 0; s < 16; s++) race.particles.push(HD.starTrail(P[2]));
  for (const k of [P[0], P[1]]) for (let s = 1; s < 14; s++)
    race.skids.push({ x: k.x - Math.cos(k.angle) * s * 26, y: k.y - Math.sin(k.angle) * s * 26 + s * 4, a: k.angle, life: 5 - s * 0.2 });
  sortStandings();
  race.cam.x = P[0].x + Math.cos(P[0].angle) * 90;
  race.cam.y = P[0].y + Math.sin(P[0].angle) * 90;
  draw();
}

// ---- input + main loop -------------------------------------------------------
window.addEventListener('keydown', e => {
  keys[e.code] = true; HD.audio.ensure();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (!race) return;
  if (e.code === 'KeyM') { HD.audio.muted = !HD.audio.muted; return; }
  if (e.code === 'KeyF') {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (canvas.requestFullscreen) canvas.requestFullscreen();
    return;
  }
  if (race.state === 'menu') {
    if (e.code === 'ArrowUp' || e.code === 'KeyW') { menu.row = (menu.row + 4) % 5; HD.audio.menuMove(); }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') { menu.row = (menu.row + 1) % 5; HD.audio.menuMove(); }
    const dir = (e.code === 'ArrowRight' || e.code === 'KeyD') ? 1
      : (e.code === 'ArrowLeft' || e.code === 'KeyA') ? -1 : 0;
    if (dir) {
      if (menu.row === 0) menu.mode = (menu.mode + dir + MODES.length) % MODES.length;
      if (menu.row === 1) { menu.track = (menu.track + dir + HD.TRACKS.length) % HD.TRACKS.length; newRace({ demo: true, track: menu.track }); }
      if (menu.row === 2) menu.diff = (menu.diff + dir + DIFFS.length) % DIFFS.length;
      if (menu.row === 3) menu.speed = (menu.speed + dir + SPEEDS.length) % SPEEDS.length;
      if (menu.row === 4) menu.driver = (menu.driver + dir + DRIVERS.length) % DRIVERS.length;
      HD.audio.menuMove();
    }
    if (e.code === 'Enter' || e.code === 'Space') startFromMenu();
    return;
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (race.state === 'racing' || race.state === 'countdown') {
      race.paused = !race.paused;
      if (race.paused && HD.audio.engineOff) HD.audio.engineOff();
    }
    return;
  }
  if (e.code === 'KeyQ') { toMenu(); return; }
  if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && race.state === 'racing' && !race.paused)
    HD.useItem(race.karts[0], race);
  if (e.code === 'Enter' && race.state === 'finished') advanceAfterFinish();
  if (e.code === 'KeyR') {
    if (race.mode === 'champ') newRace({ mode: 'champ', track: 0, round: 0, points: {} });
    else newRace({ mode: race.mode, track: race.track, round: race.round, points: race.points });
  }
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
canvas.addEventListener('mousedown', e => {
  HD.audio.ensure();
  if (!race) return;
  if (race.state === 'menu') {
    // click a row to select it, click the start banner (or double-purpose
    // lower area) to race; row clicks cycle the value
    const rect = canvas.getBoundingClientRect();
    const y = (e.clientY - rect.top) / rect.height * H;
    const row = Math.floor((y - 206) / 66);
    if (row >= 0 && row < 5 && y < 560) {
      menu.row = row;
      if (row === 0) menu.mode = (menu.mode + 1) % MODES.length;
      if (row === 1) { menu.track = (menu.track + 1) % HD.TRACKS.length; newRace({ demo: true, track: menu.track }); }
      if (row === 2) menu.diff = (menu.diff + 1) % DIFFS.length;
      if (row === 3) menu.speed = (menu.speed + 1) % SPEEDS.length;
      if (row === 4) menu.driver = (menu.driver + 1) % DRIVERS.length;
      HD.audio.menuMove();
    } else startFromMenu();
  }
  else if (race.state === 'finished') advanceAfterFinish();
  else if (race.state === 'racing' && !race.paused) HD.useItem(race.karts[0], race);
});

const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  shotScene(Math.max(1, Math.min(4, parseInt(shot, 10) || 1)));
  const btn = document.createElement('button');
  btn.textContent = 'Download this frame as PNG';
  btn.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:9;padding:10px 14px;font:bold 15px Arial';
  btn.onclick = () => {
    const a = document.createElement('a');
    a.download = 'harbor-drift-shot-' + shot + '.png';
    a.href = canvas.toDataURL('image/png'); a.click();
  };
  document.body.appendChild(btn);
} else {
  toMenu();
  let last = performance.now();
  const frame = now => {
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    while (dt > 0) { const h = Math.min(dt, 1 / 120); step(h); dt -= h; }
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
