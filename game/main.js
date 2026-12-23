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
  { id: 'champ', name: 'CHAMPIONSHIP', sub: 'All 3 circuits · points decide the cup' },
  { id: 'tt',    name: 'TIME TRIAL',   sub: 'Solo vs your best-lap ghost' }
];
const DIFFS = [
  { name: 'ROOKIE', skill: 0.94 }, { name: 'PRO', skill: 1.0 }, { name: 'LEGEND', skill: 1.055 }
];
const POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
const menu = { mode: 0, track: 0, diff: 1, row: 0 };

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
    paused: false, demo: !!opts.demo,
    ghost: null, ghostRec: [], ghostT: 0, lapRec: []
  };
  if (solo) {
    const saved = store('harbor-drift-ghost-' + race.track);
    if (saved) { try { race.ghost = JSON.parse(saved); } catch (e) { race.ghost = null; } }
    const best = parseFloat(store('harbor-drift-best-' + race.track));
    if (best > 0) race.bestLap = best;
  }
  return race;
}

function playerInput() {
  if (window.__touchKeys) for (const c in window.__touchKeys) keys[c] = window.__touchKeys[c];
  const up = keys.ArrowUp || keys.KeyW, down = keys.ArrowDown || keys.KeyS;
  const left = keys.ArrowLeft || keys.KeyA, right = keys.ArrowRight || keys.KeyD;
  return {
    throttle: up ? 1 : down ? -1 : 0,
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    drift: !!keys.Space
  };
}

function sortStandings() {
  race.standings = race.karts.slice().sort((a, b) =>
    (b.finished - a.finished) || (a.finished ? a.finishTime - b.finishTime : b.progress - a.progress));
}

function stepAI(k, dt) {
  const input = HD.aiInput(k, race, dt);
  const baseSkill = k.skill; k.skill = baseSkill * (input.pace || 1);
  HD.stepKart(k, input, dt, race);
  k.skill = baseSkill;
  HD.aiUseItem(k, race);
}

function stepParticles(dt) {
  for (const p of race.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.confetti) { p.vy += 420 * dt; p.vx *= (1 - 1.6 * dt); }
    if (p.smoke) p.r += 26 * dt;
  }
  race.particles = race.particles.filter(p => p.life > 0);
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
    for (const k of race.karts) if (!k.isPlayer) stepAI(k, dt);
    race.time += dt;
    stepParticles(dt);
    if (Math.random() < 0.25) race.particles.push(HD.confetti(player.x + (Math.random() - 0.5) * 700, player.y - 320));
    race.cam.x += (player.x - race.cam.x) * Math.min(1, dt * 2.2);
    race.cam.y += (player.y - race.cam.y) * Math.min(1, dt * 2.2);
    return;
  }
  race.time += dt;
  race.bannerT = Math.max(0, race.bannerT - dt);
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
  const tang = HD.CENTRE[player.idx];
  race.wrongWay = player.speed > 90 &&
    (Math.cos(player.angle) * tang.tx + Math.sin(player.angle) * tang.ty) < -0.45;
  for (const k of race.karts) if (!k.isPlayer) stepAI(k, dt);
  // kart-to-kart bumps; a star kart spins anyone it touches
  for (let i = 0; i < race.karts.length; i++) for (let j = i + 1; j < race.karts.length; j++) {
    const a = race.karts[i], b = race.karts[j];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d > 0 && d < 46) {
      const push = (46 - d) / 2, ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
      if (a.star > 0 && b.star <= 0 && b.spin <= 0) { b.spin = 1.0; b.speed *= 0.4; }
      else if (b.star > 0 && a.star <= 0 && a.spin <= 0) { a.spin = 1.0; a.speed *= 0.4; }
      else {
        const slower = Math.abs(a.speed) < Math.abs(b.speed) ? a : b;
        slower.speed *= 0.94;
      }
      if (a.isPlayer || b.isPlayer) race.shake = Math.min(9, race.shake + 4);
    }
  }
  HD.stepItems(race, dt);
  sortStandings();
  stepParticles(dt);
  race.shake = Math.max(0, race.shake - dt * 26);

  if (player.finished && race.state === 'racing') {
    race.state = 'finished'; HD.audio.finish(); HD.audio.music(false);
    if (race.mode === 'champ' && !race.pointsAwarded) {
      race.pointsAwarded = true;
      race.points = race.points || {};
      race.standings.forEach((k, i) => { race.points[k.id] = (race.points[k.id] || 0) + POINTS[i]; });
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
  if (race.state === 'menu') { drawMenu(); return; }
  HD.drawHUD(ctx, race, W, H);
  if (race.wrongWay && race.state === 'racing') {
    ctx.textAlign = 'center'; ctx.font = 'bold 44px Arial';
    ctx.fillStyle = 'rgba(120,10,10,0.82)'; ctx.fillRect(W / 2 - 220, 108, 440, 64);
    ctx.fillStyle = '#ffffff'; ctx.fillText('⚠ WRONG WAY!', W / 2, 153);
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
      ? 'CHAMPIONSHIP · RACE ' + (race.round + 1) + '/3 — ' + HD.TRACKS[race.track].name
      : race.mode === 'tt' ? 'TIME TRIAL — ' + HD.TRACKS[race.track].name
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
  ctx.fillStyle = 'rgba(6,16,28,0.62)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f7d154'; ctx.font = 'bold 96px Arial';
  ctx.fillText('HARBOR DRIFT', W / 2, 128);
  ctx.fillStyle = '#bfe6f2'; ctx.font = 'bold 25px Arial';
  ctx.fillText('8 karts · 3 circuits · rockets, stars & harbour gold', W / 2, 168);
  const rows = [
    { label: 'MODE', value: MODES[menu.mode].name, sub: MODES[menu.mode].sub },
    { label: 'CIRCUIT', value: HD.TRACKS[menu.track].name, sub: HD.TRACKS[menu.track].sub },
    { label: 'RIVALS', value: DIFFS[menu.diff].name, sub: 'AI pace and aggression' }
  ];
  rows.forEach((row, i) => {
    const y = 238 + i * 96, active = menu.row === i;
    HD.panel(ctx, W / 2 - 360, y - 52, 720, 82);
    if (active) { ctx.strokeStyle = '#f7d154'; ctx.lineWidth = 4; ctx.strokeRect(W / 2 - 360, y - 52, 720, 82); }
    ctx.textAlign = 'left'; ctx.fillStyle = '#8fb8c9'; ctx.font = 'bold 19px Arial';
    ctx.fillText(row.label, W / 2 - 332, y - 18);
    ctx.fillStyle = active ? '#f7d154' : '#ffffff'; ctx.font = 'bold 38px Arial';
    ctx.fillText((active ? '◀ ' : '') + row.value + (active ? ' ▶' : ''), W / 2 - 332, y + 22);
    ctx.textAlign = 'right'; ctx.fillStyle = '#bfe6f2'; ctx.font = 'bold 19px Arial';
    ctx.fillText(row.sub, W / 2 + 332, y - 18);
  });
  const pulse = 0.75 + Math.sin(race.time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.textAlign = 'center'; ctx.fillStyle = '#f7d154'; ctx.font = 'bold 40px Arial';
  ctx.fillText('PRESS ENTER OR CLICK TO RACE', W / 2, 572);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.font = 'bold 19px Arial';
  ctx.fillText('↑↓ choose · ←→ change · WASD drive · SPACE drift · SHIFT item · P pause · M mute', W / 2, 620);
  ctx.fillStyle = '#8fb8c9'; ctx.font = 'bold 17px Arial';
  ctx.fillText('Coins add top speed · cyan pads boost · the plank bridge cuts the hairpin', W / 2, 652);
}

function drawResults() {
  const player = race.karts[0];
  const place = race.standings.indexOf(player) + 1;
  const suffix = ['st', 'nd', 'rd'][place - 1] || 'th';
  const champDone = race.mode === 'champ' && race.round >= 2;
  ctx.fillStyle = 'rgba(10,22,34,0.78)'; ctx.fillRect(W / 2 - 350, 70, 700, 540);
  ctx.strokeStyle = '#f7d154'; ctx.lineWidth = 4; ctx.strokeRect(W / 2 - 350, 70, 700, 540);
  ctx.textAlign = 'center'; ctx.fillStyle = '#f7d154'; ctx.font = 'bold 58px Arial';
  ctx.fillText(champDone ? '★ CHAMPIONSHIP ★' : place === 1 ? 'YOU WIN!' : 'FINISHED ' + place + suffix, W / 2, 142);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 26px Arial';
  ctx.font = 'bold 24px Arial';
  ctx.fillText('Your time ' + HD.fmtTime(player.finishTime) +
    (race.bestLap ? ' · best lap ' + HD.fmtTime(race.bestLap) : '') +
    ' · coins ' + (player.coins || 0) + '/10', W / 2, 184);
  const rows = champDone || race.mode === 'champ'
    ? race.karts.slice().sort((a, b) => (race.points[b.id] || 0) - (race.points[a.id] || 0))
    : race.standings;
  rows.forEach((k, i) => {
    const y = 236 + i * 38;
    if (i === 0) { ctx.fillStyle = 'rgba(247,209,84,0.18)'; ctx.fillRect(W / 2 - 300, y - 28, 600, 36); }
    ctx.fillStyle = k.color; ctx.fillRect(W / 2 - 270, y - 22, 24, 24);
    ctx.textAlign = 'left'; ctx.fillStyle = k.isPlayer ? '#f7d154' : '#ffffff';
    ctx.font = 'bold 27px Arial';
    ctx.fillText((i + 1) + '.  ' + k.name + (i === 0 && champDone ? '  ★' : ''), W / 2 - 232, y);
    ctx.textAlign = 'right';
    const racePlace = race.standings.indexOf(k);
    ctx.fillText(race.mode === 'champ'
      ? (race.points[k.id] || 0) + ' pts  (+' + POINTS[racePlace] + ')'
      : k.finished ? HD.fmtTime(k.finishTime) : 'lap ' + k.lap + '/' + race.laps, W / 2 + 270, y);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = '#bfe6f2'; ctx.font = 'bold 24px Arial';
  ctx.fillText(race.mode === 'champ' && !champDone
    ? 'ENTER / click — next circuit: ' + HD.TRACKS[(race.round + 1) % 3].name
    : 'ENTER / click — race again · Q — menu', W / 2, 578);
}

function startFromMenu() {
  HD.audio.ensure(); HD.audio.menuPick();
  const mode = MODES[menu.mode].id;
  newRace({ mode, track: mode === 'champ' ? 0 : menu.track, round: 0, points: {} });
}
function advanceAfterFinish() {
  if (race.mode === 'champ' && race.round < 2) {
    newRace({ mode: 'champ', track: race.round + 1, round: race.round + 1, points: race.points });
  } else if (race.mode === 'champ') {
    newRace({ mode: 'champ', track: 0, round: 0, points: {} });
  } else {
    newRace({ mode: race.mode, track: race.track, round: race.round, points: race.points });
  }
}
function toMenu() {
  HD.audio.music(false);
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
    menu.mode = 1; menu.track = 0; menu.row = 0;
    newRace({ demo: true, track: 0 });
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
  if (n === 3) {            // neon night docks: rocket chase on the final lap
    newRace({ mode: 'gp', track: 1 });
    race.state = 'racing'; race.time = 96.2;
    const P = race.karts;
    pose(P[0], 0.435, -18, 478); P[0].boost = 1.2; P[0].shield = 4; P[0].coins = 8; P[0].item = 'star'; P[0].itemCount = 1;
    pose(P[1], 0.452, 30, 150); P[1].spin = 0.9;
    pose(P[2], 0.424, 46, 392); P[2].star = 4;
    pose(P[3], 0.414, -46, 378); pose(P[4], 0.404, 6, 366);
    pose(P[5], 0.394, -34, 354); pose(P[6], 0.385, 42, 346); pose(P[7], 0.376, -6, 338);
    P.forEach(k => { k.lap = 3; k.progress += HD.TRACK_LENGTH * 2; });
    const rp = HD.CENTRE[Math.floor(0.444 * HD.CENTRE.length)];
    race.rockets.push({ x: rp.x, y: rp.y, angle: rp.angle, speed: 640, life: 5, owner: 0, target: P[1] });
    race.banner = 'FINAL LAP!  ROCKET AWAY → MARA'; race.bannerT = 2;
    race.bestLap = 40.8;
    for (let s = 0; s < 22; s++) race.particles.push(HD.flame(P[0]));
    for (let s = 0; s < 14; s++) race.particles.push(HD.starTrail(P[2]));
    sortStandings();
    race.cam.x = P[0].x + Math.cos(P[0].angle) * 90;
    race.cam.y = P[0].y + Math.sin(P[0].angle) * 90;
    draw(); return;
  }
  if (n === 4) {            // championship trophy board after race 3
    newRace({ mode: 'champ', track: 2, round: 2, points: { 0: 28, 1: 24, 2: 21, 3: 17, 4: 14, 5: 11, 6: 8, 7: 5 } });
    race.state = 'finished'; race.time = 124.6; race.bestLap = 39.7;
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
  P[0].item = 'rocket'; P[0].itemCount = 1; P[0].coins = 7;
  pose(P[1], 0.194, 42, 384); P[1].drifting = true; P[1].driftDir = 1; P[1].driftCharge = 0.6;
  pose(P[2], 0.182, 48, 376); P[2].star = 5;
  pose(P[3], 0.176, -52, 364); pose(P[4], 0.170, 12, 352);
  pose(P[5], 0.164, -44, 344); pose(P[6], 0.158, 44, 336); pose(P[7], 0.152, -10, 328);
  P.forEach(k => { k.lap = 2; k.progress += HD.TRACK_LENGTH; });
  const rp = HD.CENTRE[Math.floor(0.203 * HD.CENTRE.length)];
  race.rockets.push({ x: rp.x + rp.nx * 20, y: rp.y + rp.ny * 20, angle: rp.angle, speed: 640, life: 5, owner: 3, target: P[1] });
  race.banner = 'LAP 2 / 3  last 0:42.7'; race.bannerT = 2; race.bestLap = 42.7;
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
  if (race.state === 'menu') {
    if (e.code === 'ArrowUp' || e.code === 'KeyW') { menu.row = (menu.row + 2) % 3; HD.audio.menuMove(); }
    if (e.code === 'ArrowDown' || e.code === 'KeyS') { menu.row = (menu.row + 1) % 3; HD.audio.menuMove(); }
    const dir = (e.code === 'ArrowRight' || e.code === 'KeyD') ? 1
      : (e.code === 'ArrowLeft' || e.code === 'KeyA') ? -1 : 0;
    if (dir) {
      if (menu.row === 0) menu.mode = (menu.mode + dir + MODES.length) % MODES.length;
      if (menu.row === 1) { menu.track = (menu.track + dir + 3) % 3; newRace({ demo: true, track: menu.track }); }
      if (menu.row === 2) menu.diff = (menu.diff + dir + DIFFS.length) % DIFFS.length;
      HD.audio.menuMove();
    }
    if (e.code === 'Enter' || e.code === 'Space') startFromMenu();
    return;
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (race.state === 'racing' || race.state === 'countdown') race.paused = !race.paused;
    return;
  }
  if (e.code === 'KeyQ') { toMenu(); return; }
  if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && race.state === 'racing' && !race.paused)
    HD.useItem(race.karts[0], race);
  if (e.code === 'Enter' && race.state === 'finished') advanceAfterFinish();
  if (e.code === 'KeyR') newRace({ mode: race.mode, track: race.track, round: race.round, points: race.points });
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
    const row = Math.floor((y - 186) / 96);
    if (row >= 0 && row < 3 && y < 500) {
      menu.row = row;
      if (row === 0) menu.mode = (menu.mode + 1) % MODES.length;
      if (row === 1) { menu.track = (menu.track + 1) % 3; newRace({ demo: true, track: menu.track }); }
      if (row === 2) menu.diff = (menu.diff + 1) % DIFFS.length;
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
