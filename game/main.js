// Harbor Drift — race loop, input, camera, countdown and finish.
// An original top-down harbor kart racer: 8 karts, 3 laps, drift boosts,
// pickups, a dock shortcut and a live minimap. No network, no assets.
'use strict';
const HD = window.HD;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;

const keys = {};
let race = null;

function newRace() {
  const karts = [];
  for (let i = 0; i < 8; i++) karts.push(HD.makeKart(i, i));
  race = {
    karts, standings: karts.slice(), laps: 3, time: 0,
    state: 'countdown', countT: 3.6, lastCount: 4,
    itemRows: HD.itemRows(), oils: [], particles: [], skids: [],
    lapStart: 0, lastLap: 0, bestLap: 0, wrongWay: false,
    banner: '', bannerT: 0, cam: { x: karts[0].x, y: karts[0].y }, shake: 0
  };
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

function step(dt) {
  if (race.state === 'countdown') {
    race.countT -= dt;
    const c = Math.ceil(race.countT);
    if (c !== race.lastCount && c >= 0) { race.lastCount = c; HD.audio.count(c === 0); }
    if (race.countT <= 0) { race.state = 'racing'; race.banner = 'GO!'; race.bannerT = 1.1; }
    return;
  }
  if (race.state === 'finished') {
    // rivals keep circulating behind the results board; confetti keeps falling
    for (const k of race.karts) if (!k.isPlayer) HD.stepKart(k, HD.aiInput(k, race, dt), dt, race);
    race.time += dt;
    for (const p of race.particles) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.confetti) { p.vy += 420 * dt; p.vx *= (1 - 1.6 * dt); }
    }
    race.particles = race.particles.filter(p => p.life > 0);
    if (Math.random() < 0.25) race.particles.push(HD.confetti(player.x + (Math.random() - 0.5) * 700, player.y - 320));
    const tx = player.x, ty = player.y;
    race.cam.x += (tx - race.cam.x) * Math.min(1, dt * 2.2);
    race.cam.y += (ty - race.cam.y) * Math.min(1, dt * 2.2);
    return;
  }
  race.time += dt;
  race.bannerT = Math.max(0, race.bannerT - dt);
  if (HD.audio && HD.audio.ctx) HD.audio.engine(Math.min(1, Math.abs(race.karts[0].speed) / 600), race.karts[0].boost > 0);

  const player = race.karts[0];
  const wasLap = player.lap;
  HD.stepKart(player, playerInput(), dt, race);
  if (player.lap > wasLap) {
    race.lastLap = race.time - race.lapStart; race.lapStart = race.time;
    if (!race.bestLap || race.lastLap < race.bestLap) race.bestLap = race.lastLap;
    race.banner = (player.lap === race.laps ? 'FINAL LAP!  ' : 'LAP ' + player.lap + ' / ' + race.laps + '  ')
      + 'last ' + HD.fmtTime(race.lastLap);
    race.bannerT = 1.9;
  }
  // wrong-way detection: heading against the centreline tangent at speed
  const tang = HD.CENTRE[player.idx];
  race.wrongWay = player.speed > 90 &&
    (Math.cos(player.angle) * tang.tx + Math.sin(player.angle) * tang.ty) < -0.45;
  for (const k of race.karts) {
    if (k.isPlayer) continue;
    const input = HD.aiInput(k, race, dt);
    const baseSkill = k.skill; k.skill = baseSkill * (input.pace || 1);
    HD.stepKart(k, input, dt, race);
    k.skill = baseSkill;
    HD.aiUseItem(k, race);
  }
  // kart-to-kart bumps: soft push apart, faster kart keeps its line
  for (let i = 0; i < race.karts.length; i++) for (let j = i + 1; j < race.karts.length; j++) {
    const a = race.karts[i], b = race.karts[j];
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d > 0 && d < 46) {
      const push = (46 - d) / 2, ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
      const slower = Math.abs(a.speed) < Math.abs(b.speed) ? a : b;
      slower.speed *= 0.94;
      if (a.isPlayer || b.isPlayer) race.shake = Math.min(9, race.shake + 4);
    }
  }
  HD.stepItems(race, dt);
  sortStandings();

  for (const p of race.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.confetti) { p.vy += 420 * dt; p.vx *= (1 - 1.6 * dt); }
    if (p.smoke) p.r += 26 * dt;
  }
  for (const sk of race.skids) sk.life -= dt;
  race.skids = race.skids.filter(sk => sk.life > 0);
  race.shake = Math.max(0, race.shake - dt * 26);
  race.particles = race.particles.filter(p => p.life > 0);

  if (player.finished && race.state === 'racing') {
    race.state = 'finished'; HD.audio.finish();
    for (let i = 0; i < 130; i++) race.particles.push(HD.confetti(player.x, player.y - 30));
  }
  // camera follows the player with lookahead
  const look = 90;
  const tx = player.x + Math.cos(player.angle) * look, ty = player.y + Math.sin(player.angle) * look;
  race.cam.x += (tx - race.cam.x) * Math.min(1, dt * 4.5);
  race.cam.y += (ty - race.cam.y) * Math.min(1, dt * 4.5);
}

function draw() {
  const player = race.karts[0];
  // camera pulls back a touch at boost speed so the road ahead opens up
  const zoom = 1.02 - Math.min(0.13, Math.abs(player.speed) / 5200) - (player.boost > 0 ? 0.035 : 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#14607e'; ctx.fillRect(0, 0, W, H);
  ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom);
  ctx.translate(-race.cam.x + (Math.random() - 0.5) * race.shake,
                -race.cam.y + (Math.random() - 0.5) * race.shake);
  HD.drawWorld(ctx, race.cam, { w: W / zoom, h: H / zoom }, race.time);
  // fading tyre marks left by drifting karts
  for (const sk of race.skids) {
    ctx.save(); ctx.translate(sk.x, sk.y); ctx.rotate(sk.a);
    ctx.globalAlpha = Math.min(0.55, sk.life / 5 * 0.55);
    ctx.fillStyle = '#14181f'; ctx.fillRect(-15, -19, 30, 9); ctx.fillRect(-15, 10, 30, 9);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  HD.drawItems(ctx, race, race.time);
  for (const p of race.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max) * (p.smoke ? 0.55 : 1);
    ctx.fillStyle = p.color;
    if (p.confetti) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.life * 7); ctx.fillRect(-6, -3, 12, 6); ctx.restore(); }
    else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  // draw rivals first so the player kart sits on top in a pack
  for (const k of race.karts.slice(1)) HD.drawKart(ctx, k, race.time);
  HD.drawKart(ctx, player, race.time);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // sunset vignette: warm darkened edges focus the eye on the action
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = 'rgba(24,16,38,' + (0.055 - i * 0.01) + ')';
    const m = i * 26;
    ctx.fillRect(0, 0, W, 90 - m); ctx.fillRect(0, H - 90 + m, W, 90 - m);
    ctx.fillRect(0, 0, 90 - m, H); ctx.fillRect(W - 90 + m, 0, 90 - m, H);
  }
  // speed lines streaking past in a boost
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
  HD.drawHUD(ctx, race, W, H);
  if (race.wrongWay && race.state === 'racing') {
    ctx.textAlign = 'center'; ctx.font = 'bold 44px Arial';
    ctx.fillStyle = 'rgba(120,10,10,0.82)'; ctx.fillRect(W / 2 - 220, 108, 440, 64);
    ctx.fillStyle = '#ffffff'; ctx.fillText('⚠ WRONG WAY!', W / 2, 153);
  }
  if (race.bestLap && race.state === 'racing') {
    ctx.textAlign = 'left'; ctx.font = 'bold 18px Arial'; ctx.fillStyle = 'rgba(10,24,38,0.75)';
    ctx.fillRect(18, 166, 218, 30);
    ctx.fillStyle = '#f7d154'; ctx.fillText('BEST LAP  ' + HD.fmtTime(race.bestLap), 30, 188);
  }

  if (race.state === 'countdown') {
    const c = Math.ceil(race.countT);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,22,34,0.55)'; ctx.fillRect(0, H / 2 - 150, W, 240);
    ctx.fillStyle = 'rgba(10,22,34,0.55)'; ctx.fillRect(W / 2 - 190, H / 2 - 238, 380, 84);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 40px Arial';
    ctx.fillText('HARBOR DRIFT — 8 KARTS · 3 LAPS', W / 2, H / 2 - 92);
    ctx.fillStyle = '#f7d154'; ctx.font = 'bold 130px Arial';
    ctx.fillText(c > 0 ? String(c) : 'GO!', W / 2, H / 2 + 55);
    // start lights: reds fill, then green on GO
    for (let i = 0; i < 3; i++) {
      const lit = c <= 0 ? true : (3 - c) > i;
      ctx.fillStyle = 'rgba(10,18,26,0.9)';
      ctx.beginPath(); ctx.arc(W / 2 - 90 + i * 90, H / 2 - 196, 30, 0, 7); ctx.fill();
      ctx.fillStyle = lit ? (c <= 0 ? '#3f9e6e' : '#d64541') : 'rgba(255,255,255,0.16)';
      ctx.beginPath(); ctx.arc(W / 2 - 90 + i * 90, H / 2 - 196, 22, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(10,22,34,0.72)'; ctx.fillRect(W / 2 - 470, H / 2 + 78, 940, 40);
    ctx.fillStyle = '#bfe6f2'; ctx.font = 'bold 22px Arial';
    ctx.fillText('Drift the hairpins, grab items, mind the oil — first across the line wins.', W / 2, H / 2 + 106);
  }
  if (race.state === 'finished') {
    const place = race.standings.indexOf(player) + 1;
    const suffix = ['st', 'nd', 'rd'][place - 1] || 'th';
    ctx.fillStyle = 'rgba(10,22,34,0.68)'; ctx.fillRect(W / 2 - 330, 92, 660, 470);
    ctx.strokeStyle = '#f7d154'; ctx.lineWidth = 4; ctx.strokeRect(W / 2 - 330, 92, 660, 470);
    ctx.textAlign = 'center'; ctx.fillStyle = '#f7d154'; ctx.font = 'bold 64px Arial';
    ctx.fillText(place === 1 ? 'YOU WIN!' : 'FINISHED ' + place + suffix, W / 2, 172);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 28px Arial';
    ctx.fillText('Your time  ' + HD.fmtTime(player.finishTime), W / 2, 218);
    race.standings.forEach((k, i) => {
      const y = 272 + i * 34;
      ctx.fillStyle = k.color; ctx.fillRect(W / 2 - 240, y - 20, 22, 22);
      ctx.textAlign = 'left'; ctx.fillStyle = k.isPlayer ? '#f7d154' : '#ffffff';
      ctx.font = 'bold 26px Arial';
      ctx.fillText((i + 1) + '.  ' + k.name, W / 2 - 204, y);
      ctx.textAlign = 'right';
      ctx.fillText(k.finished ? HD.fmtTime(k.finishTime) : 'lap ' + k.lap + '/' + race.laps, W / 2 + 240, y);
    });
    ctx.textAlign = 'center'; ctx.fillStyle = '#bfe6f2'; ctx.font = 'bold 24px Arial';
    ctx.fillText('Press R or click to race again', W / 2, 540);
  }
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
  newRace(); race.state = 'racing'; race.time = 42.7;
  const P = race.karts;
  if (n === 1) {            // cover: drift battle into the east bend, item row ahead
    pose(P[0], 0.188, -30, 392); P[0].drifting = true; P[0].driftDir = 1; P[0].driftCharge = 0.95; P[0].item = 'turbo';
    pose(P[1], 0.194, 42, 380); P[1].drifting = true; P[1].driftDir = 1; P[1].driftCharge = 0.6;
    pose(P[2], 0.182, 48, 372); pose(P[3], 0.176, -52, 360);
    pose(P[4], 0.170, 12, 348); pose(P[5], 0.164, -44, 340);
    pose(P[6], 0.158, 44, 332); pose(P[7], 0.152, -10, 324);
    P.forEach(k => { k.lap = 2; k.progress += HD.TRACK_LENGTH; });
    race.banner = 'LAP 2 / 3  last 0:42.7'; race.bannerT = 2; race.bestLap = 42.7;
    for (let s = 0; s < 26; s++) { race.particles.push(HD.spark(P[0])); race.particles.push(HD.spark(P[1])); }
    for (let s = 0; s < 16; s++) { race.particles.push(HD.smoke(P[0])); race.particles.push(HD.smoke(P[1])); }
    for (const k of [P[0], P[1]]) for (let s = 1; s < 14; s++)
      race.skids.push({ x: k.x - Math.cos(k.angle) * s * 26, y: k.y - Math.sin(k.angle) * s * 26 + s * 4, a: k.angle, life: 5 - s * 0.2 });
  } else if (n === 2) {     // starting grid under the countdown
    race.state = 'countdown'; race.countT = 1.4; race.time = 0;
  } else if (n === 3) {     // turbo boost past an oil spin on the north section
    pose(P[0], 0.435, -18, 470); P[0].boost = 1.2; P[0].shield = 4; P[0].lap = 3;
    pose(P[1], 0.452, 30, 150); P[1].spin = 0.9; P[1].lap = 3;
    pose(P[2], 0.424, 46, 388); pose(P[3], 0.414, -46, 374);
    pose(P[4], 0.404, 6, 362); pose(P[5], 0.394, -34, 350);
    pose(P[6], 0.385, 42, 342); pose(P[7], 0.376, -6, 334);
    P.forEach(k => { k.lap = 3; k.progress += HD.TRACK_LENGTH * 2; });
    const oilP = HD.CENTRE[Math.floor(0.452 * HD.CENTRE.length)];
    race.oils.push({ x: oilP.x + oilP.nx * 30 - oilP.tx * 55, y: oilP.y + oilP.ny * 30 - oilP.ty * 55, life: 20, owner: 0, age: 2 });
    race.banner = 'FINAL LAP!'; race.bannerT = 2;
    for (let s = 0; s < 22; s++) race.particles.push(HD.flame(P[0]));
  } else {                  // crossing the line first, results board up
    pose(P[0], 0.079, -20, 405);
    pose(P[1], 0.068, 34, 382); pose(P[2], 0.062, -42, 370); pose(P[3], 0.056, 16, 358);
    pose(P[4], 0.050, -30, 348); pose(P[5], 0.045, 44, 340);
    pose(P[6], 0.040, -12, 332); pose(P[7], 0.035, 28, 324);
    P.forEach((k, i) => { k.lap = 3; k.progress += HD.TRACK_LENGTH * 2; });
    P[0].progress = HD.TRACK_LENGTH * 3 + 40; P[0].finished = true; P[0].finishTime = 128.4;
    race.time = 128.4; race.state = 'finished';
    for (let s = 0; s < 18; s++) race.particles.push(HD.flame(P[0]));
    for (let s = 0; s < 90; s++) race.particles.push(HD.confetti(P[0].x + (Math.random() - 0.5) * 900, P[0].y - 260 + Math.random() * 200));
    race.bestLap = 41.2; race.lastLap = 42.8;
  }
  sortStandings();
  race.cam.x = P[0].x + Math.cos(P[0].angle) * 90 + (n === 4 ? 430 : 0);
  race.cam.y = P[0].y + Math.sin(P[0].angle) * 90;
  draw();
}

// ---- input + main loop -------------------------------------------------------
window.addEventListener('keydown', e => {
  keys[e.code] = true; HD.audio.ensure();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && race && race.state === 'racing') HD.useItem(race.karts[0], race);
  if (e.code === 'KeyR') newRace();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
canvas.addEventListener('mousedown', () => {
  HD.audio.ensure();
  if (!race) return;
  if (race.state === 'finished') newRace();
  else if (race.state === 'racing') HD.useItem(race.karts[0], race);
});

const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  shotScene(Math.max(1, Math.min(4, parseInt(shot, 10) || 1)));
  // one-click PNG export of this exact rendered frame (screenshot fallback)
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
  newRace();
  let last = performance.now();
  const frame = now => {
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    // fixed substeps keep physics stable at any refresh rate
    while (dt > 0) { const h = Math.min(dt, 1 / 120); step(h); dt -= h; }
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
