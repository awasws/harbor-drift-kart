// Harbor Drift — kart physics and rendering.
'use strict';
const HD = window.HD;

HD.KART_DEFS = [
  { name: 'YOU',   color: '#f2c230', accent: '#1d2733' },
  { name: 'MARA',  color: '#d64541', accent: '#ffffff' },
  { name: 'JUN',   color: '#2e7fb8', accent: '#ffffff' },
  { name: 'PIP',   color: '#3f9e6e', accent: '#10241a' },
  { name: 'SABLE', color: '#7a5fb0', accent: '#ffffff' },
  { name: 'OTTO',  color: '#e07b39', accent: '#2b1608' },
  { name: 'WREN',  color: '#e8e3d8', accent: '#d64541' },
  { name: 'KAI',   color: '#2bb3a3', accent: '#07302b' }
];

HD.makeKart = function (i, gridIdx) {
  const c = HD.START;
  // two-column starting grid behind the line
  const row = Math.floor(gridIdx / 2), col = gridIdx % 2;
  const back = 70 + row * 86, side = col ? 52 : -52;
  return {
    id: i, name: HD.KART_DEFS[i].name, color: HD.KART_DEFS[i].color, accent: HD.KART_DEFS[i].accent,
    isPlayer: i === 0,
    x: c.x - c.tx * back + c.nx * side, y: c.y - c.ty * back + c.ny * side,
    angle: c.angle, vx: 0, vy: 0, speed: 0,
    steer: 0, drifting: false, driftCharge: 0, driftDir: 0,
    boost: 0, spin: 0, shield: 0, star: 0, coins: 0, item: null, itemAge: 0,
    idx: HD.START_IDX, progress: -back, lastS: c.s, lap: 1, finished: false, finishTime: 0,
    skill: i === 0 ? 1 : 0.935 + ((i * 37) % 10) * 0.0075,   // deterministic AI pace spread
    lane: (i % 3 - 1) * 38, wobble: i * 1.7
  };
};

// input: {throttle:-1..1, steer:-1..1, drift:bool}
HD.stepKart = function (k, input, dt, race) {
  const MAX = 455 * (k.isPlayer ? 1 : k.skill);
  const near = HD.nearest(k.x, k.y, k.idx);
  k.idx = near.idx;
  const offRoad = !(near.dist <= HD.TRACK_WIDTH / 2 || HD.onShortcut(k.x, k.y));

  if (k.spin > 0) { k.spin -= dt; k.angle += dt * 11; input = { throttle: 0, steer: 0, drift: false }; }
  k.boost = Math.max(0, k.boost - dt);
  k.shield = Math.max(0, k.shield - dt);
  k.star = Math.max(0, (k.star || 0) - dt);

  // drift: hold drift while steering at speed to charge, release for a boost
  const wantDrift = input.drift && Math.abs(input.steer) > 0.25 && k.speed > 190;
  if (wantDrift && !k.drifting) { k.drifting = true; k.driftDir = Math.sign(input.steer); k.driftCharge = 0; }
  if (k.drifting) {
    if (!input.drift || k.speed < 120) {
      if (k.driftCharge > 0.45) { k.boost = Math.max(k.boost, 0.55 + Math.min(0.8, k.driftCharge * 0.45)); HD.audio && HD.audio.boost(); }
      k.drifting = false; k.driftCharge = 0;
    } else {
      k.driftCharge += dt;
      if (Math.random() < 0.85) race.particles.push(HD.spark(k));
    }
  }

  const turnRate = (k.drifting ? 2.65 : 2.05) * Math.min(1, Math.abs(k.speed) / 150);
  k.angle += input.steer * turnRate * dt * (k.speed < 0 ? -1 : 1);
  k.steer += ((input.steer || 0) - k.steer) * Math.min(1, dt * 10);

  let top = MAX * (offRoad ? 0.42 : 1) * (k.boost > 0 ? 1.38 : 1)
    * (1 + Math.min(10, k.coins || 0) * 0.008) * (k.star > 0 ? 1.22 : 1);
  if (input.throttle > 0) k.speed += (k.boost > 0 ? 520 : 300) * dt;
  else if (input.throttle < 0) k.speed -= (k.speed > 10 ? 520 : 170) * dt;
  k.speed -= k.speed * (offRoad ? 1.15 : 0.32) * dt;                 // drag
  if (k.drifting) k.speed -= k.speed * 0.16 * dt;
  k.speed = Math.max(-130, Math.min(top, k.speed));
  if (Math.abs(k.speed) < 2 && !input.throttle) k.speed = 0;

  // velocity blends toward heading; drifting keeps more sideways slide
  const grip = k.drifting ? 2.6 : 7.5;
  const hvx = Math.cos(k.angle) * k.speed, hvy = Math.sin(k.angle) * k.speed;
  const blend = Math.min(1, grip * dt);
  k.vx += (hvx - k.vx) * blend; k.vy += (hvy - k.vy) * blend;
  k.x += k.vx * dt; k.y += k.vy * dt;
  k.x = Math.max(30, Math.min(HD.WORLD.w - 30, k.x));
  k.y = Math.max(30, Math.min(HD.WORLD.h - 30, k.y));

  if (k.boost > 0 && Math.random() < 0.9) race.particles.push(HD.flame(k));
  if (k.star > 0 && Math.random() < 0.9) race.particles.push(HD.starTrail(k));
  // boost pads fire a short surge (with a per-kart re-arm delay)
  k.padCd = Math.max(0, (k.padCd || 0) - dt);
  if (k.padCd === 0 && Math.abs(k.speed) > 60 && HD.onBoostPad(k.x, k.y)) {
    k.boost = Math.max(k.boost, 0.95); k.padCd = 2.2;
    if (k.isPlayer) { race.banner = 'BOOST PAD!'; race.bannerT = 0.9; HD.audio && HD.audio.boost(); }
    for (let i = 0; i < 10; i++) race.particles.push(HD.flame(k));
  }
  // tyre smoke + skid marks while drifting
  if (k.drifting && Math.random() < 0.75) race.particles.push(HD.smoke(k));
  if (k.drifting && race.skids) {
    race.skids.push({ x: k.x - Math.cos(k.angle) * 22, y: k.y - Math.sin(k.angle) * 22,
      a: k.angle, life: 5 });
    if (race.skids.length > 900) race.skids.splice(0, race.skids.length - 900);
  }
  if (offRoad && Math.abs(k.speed) > 90 && Math.random() < 0.5) race.particles.push(HD.spray(k));

  // race progress from centreline arc length, unwrapped across laps
  const s = HD.CENTRE[k.idx].s;
  let delta = s - (k.lastS === undefined ? s : k.lastS);
  if (delta > HD.TRACK_LENGTH / 2) delta -= HD.TRACK_LENGTH;
  if (delta < -HD.TRACK_LENGTH / 2) delta += HD.TRACK_LENGTH;
  // only count forward progress when roughly on the circuit, so cutting
  // across the infield cannot farm laps
  if (near.dist < HD.TRACK_WIDTH * 0.95) k.progress += delta;
  k.lastS = s;
  k.lap = Math.max(1, Math.min(race.laps, Math.floor(k.progress / HD.TRACK_LENGTH) + 1));
  if (!k.finished && k.progress >= HD.TRACK_LENGTH * race.laps) {
    k.finished = true; k.finishTime = race.time;
  }
};

HD.spark = k => ({ x: k.x - Math.cos(k.angle) * 20, y: k.y - Math.sin(k.angle) * 20,
  vx: -k.vx * 0.25 + (Math.random() - 0.5) * 90, vy: -k.vy * 0.25 + (Math.random() - 0.5) * 90,
  life: 0.32, max: 0.32, r: 3.4, color: k.driftCharge > 0.9 ? '#ff9f2e' : '#57c7ff' });
HD.flame = k => ({ x: k.x - Math.cos(k.angle) * 26, y: k.y - Math.sin(k.angle) * 26,
  vx: -Math.cos(k.angle) * 160, vy: -Math.sin(k.angle) * 160,
  life: 0.26, max: 0.26, r: 8, color: '#ff7a2e' });
HD.smoke = k => ({ x: k.x - Math.cos(k.angle) * 24 + (Math.random() - 0.5) * 18,
  y: k.y - Math.sin(k.angle) * 24 + (Math.random() - 0.5) * 18,
  vx: -k.vx * 0.12, vy: -k.vy * 0.12 - 14,
  life: 0.65, max: 0.65, r: 9 + Math.random() * 7, color: '#e8e3d8', smoke: true });
HD.confetti = (x, y) => ({ x, y, vx: (Math.random() - 0.5) * 330, vy: -160 - Math.random() * 260,
  life: 1.9, max: 1.9, r: 5, confetti: true,
  color: ['#d64541', '#f7d154', '#2e7fb8', '#3f9e6e', '#e07b39'][Math.floor(Math.random() * 5)] });
HD.starTrail = k => ({ x: k.x - Math.cos(k.angle) * 24, y: k.y - Math.sin(k.angle) * 24,
  vx: -k.vx * 0.2, vy: -k.vy * 0.2, life: 0.45, max: 0.45, r: 7,
  color: ['#ff4fd8', '#f7d154', '#57c7ff', '#3f9e6e'][Math.floor(Math.random() * 4)] });
HD.coinSpark = (x, y) => ({ x, y, vx: (Math.random() - 0.5) * 130, vy: -70 - Math.random() * 90,
  life: 0.5, max: 0.5, r: 4, color: '#ffd94d' });
HD.spray = k => ({ x: k.x, y: k.y, vx: -k.vx * 0.3, vy: -k.vy * 0.3,
  life: 0.4, max: 0.4, r: 5, color: '#bfe6f2' });

HD.drawKart = function (ctx, k, time) {
  ctx.save(); ctx.translate(k.x, k.y); ctx.scale(1.28, 1.28);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(4, 7, 30, 19, k.angle, 0, 7); ctx.fill();
  ctx.rotate(k.angle);
  const slide = k.drifting ? k.driftDir * 0.30 : 0;
  ctx.rotate(slide);
  // wheels
  ctx.fillStyle = '#16181d';
  for (const [wx, wy] of [[17, -19], [17, 19], [-18, -20], [-18, 20]]) {
    ctx.save(); ctx.translate(wx, wy); if (wx > 0) ctx.rotate(k.steer * 0.45);
    ctx.fillRect(-9, -6, 18, 12); ctx.restore();
  }
  // body: rounded nose cone, side pods, rear wing, seat + driver helmet
  ctx.fillStyle = k.color;
  HD.poly(ctx, [[34, 0], [20, -13], [-6, -16], [-24, -13], [-28, 0], [-24, 13], [-6, 16], [20, 13]], k.color);
  ctx.fillStyle = k.accent; ctx.fillRect(-30, -20, 9, 40);            // rear wing
  ctx.fillStyle = k.color; ctx.fillRect(-32, -22, 5, 10); ctx.fillRect(-32, 12, 5, 10); // wing endplates
  ctx.fillStyle = '#16181d'; ctx.fillRect(26, -17, 10, 34);           // front wing
  ctx.fillStyle = k.accent; ctx.fillRect(26, -17, 10, 6); ctx.fillRect(26, 11, 10, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(-22, -4, 52, 8); // racing stripe
  ctx.fillStyle = '#9aa4ae';                                          // exhausts
  ctx.beginPath(); ctx.arc(-30, -8, 4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(-30, 8, 4, 0, 7); ctx.fill();
  if (k.boost > 0) {                                                  // layered boost flame
    const fl = 34 + Math.sin(time * 42 + k.id) * 9;
    HD.poly(ctx, [[-30, -11], [-30 - fl, 0], [-30, 11]], '#ff7a2e');
    HD.poly(ctx, [[-30, -7], [-30 - fl * 0.66, 0], [-30, 7]], '#f7d154');
    HD.poly(ctx, [[-30, -3.5], [-30 - fl * 0.36, 0], [-30, 3.5]], '#fff3c4');
  }
  ctx.fillStyle = k.color; ctx.fillRect(-4, -21, 22, 8); ctx.fillRect(-4, 13, 22, 8); // side pods
  ctx.fillStyle = '#22262e'; ctx.beginPath(); ctx.ellipse(-8, 0, 13, 11, 0, 0, 7); ctx.fill(); // seat
  ctx.fillStyle = k.accent; ctx.beginPath(); ctx.arc(-4, 0, 10, 0, 7); ctx.fill();            // helmet
  ctx.fillStyle = '#9fd8ef'; ctx.fillRect(1, -7, 6, 14);                                       // visor
  ctx.fillStyle = k.color;                                                                     // driver shoulders + arms
  ctx.beginPath(); ctx.ellipse(-11, -9, 8, 5, 0.6, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-11, 9, 8, 5, -0.6, 0, 7); ctx.fill();
  ctx.strokeStyle = '#22262e'; ctx.lineWidth = 3.4;                                            // steering wheel
  ctx.beginPath(); ctx.ellipse(4, 0, 4.5, 8, 0, 0, 7); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 13px Arial'; ctx.textAlign = 'center';
  ctx.fillText(String(k.id + 1), 15, 5);                                                       // nose number
  ctx.restore();
  if (k.isPlayer) {  // golden glow ring so you never lose yourself in a pack
    ctx.strokeStyle = 'rgba(247,209,84,' + (0.55 + Math.sin(time * 5) * 0.25) + ')';
    ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(k.x, k.y, 46, 0, 7); ctx.stroke();
  }
  // name tag + player marker
  ctx.font = 'bold 15px Arial'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,18,26,0.72)';
  const w = ctx.measureText(k.name).width + 14;
  ctx.fillRect(k.x - w / 2, k.y - 52, w, 20);
  ctx.fillStyle = k.isPlayer ? '#f7d154' : '#ffffff';
  ctx.fillText(k.name, k.x, k.y - 37);
  if (k.isPlayer) {
    const bob = Math.sin(time * 5) * 3;
    HD.poly(ctx, [[k.x - 9, k.y - 66 + bob], [k.x + 9, k.y - 66 + bob], [k.x, k.y - 54 + bob]], '#f7d154');
  }
  if (k.star > 0) {
    const cols = ['#ff4fd8', '#f7d154', '#57c7ff'];
    ctx.strokeStyle = cols[Math.floor(time * 9 + k.id) % 3]; ctx.lineWidth = 6;
    ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(k.x, k.y, 50 + Math.sin(time * 10) * 4, 0, 7); ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (k.shield > 0) {
    ctx.strokeStyle = 'rgba(87,199,255,0.9)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(k.x, k.y, 40 + Math.sin(time * 6) * 2, 0, 7); ctx.stroke();
  }
  if (k.spin > 0) {
    ctx.fillStyle = '#f7d154'; ctx.font = 'bold 20px Arial';
    ctx.fillText('* * *', k.x, k.y - 62);
  }
};
