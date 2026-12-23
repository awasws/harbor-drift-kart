// Harbor Drift — pickups: turbo, oil, shield, homing rocket, star power,
// coin magnet and triple turbo. Trailing karts draw stronger items, so a
// race can always turn around. Harbour coins add top speed while held.
'use strict';
const HD = window.HD;

HD.ITEMS = {
  turbo:  { label: 'TURBO CAN',   icon: 'T', color: '#ff7a2e' },
  triple: { label: 'TRIPLE TURBO', icon: '3', color: '#ff5a2e' },
  oil:    { label: 'OIL SLICK',   icon: 'O', color: '#3a3f4a' },
  shield: { label: 'SHIELD',      icon: 'S', color: '#57c7ff' },
  rocket: { label: 'ROCKET',      icon: 'R', color: '#d64541' },
  star:   { label: 'STAR POWER',  icon: '★', color: '#f2c230' },
  magnet: { label: 'COIN MAGNET', icon: 'M', color: '#ff4fd8' }
};

HD.grantItem = function (k, race) {
  const place = race.standings.indexOf(k) + 1;      // 1 = leading
  const roll = Math.random();
  if (place <= 2) k.item = roll < 0.34 ? 'oil' : roll < 0.62 ? 'shield' : roll < 0.82 ? 'magnet' : 'turbo';
  else if (place <= 5) k.item = roll < 0.26 ? 'turbo' : roll < 0.46 ? 'rocket' : roll < 0.64 ? 'shield' : roll < 0.82 ? 'magnet' : 'oil';
  else k.item = roll < 0.24 ? 'triple' : roll < 0.46 ? 'rocket' : roll < 0.64 ? 'star' : roll < 0.84 ? 'turbo' : 'shield';
  k.itemCount = k.item === 'triple' ? 3 : 1;
  k.itemAge = 0;
  if (k.isPlayer) { race.banner = 'ITEM: ' + HD.ITEMS[k.item].label + '  [Shift / Click]'; race.bannerT = 1.6; HD.audio && HD.audio.pickup(); }
};

HD.useItem = function (k, race) {
  if (!k.item) return;
  const item = k.item;
  if (item === 'turbo' || item === 'triple') {
    k.boost = Math.max(k.boost, 1.5);
    for (let i = 0; i < 12; i++) race.particles.push(HD.flame(k));
    if (k.isPlayer && HD.audio) HD.audio.boost();
  }
  if (item === 'shield') { k.shield = 6; if (k.isPlayer && HD.audio) HD.audio.shield(); }
  if (item === 'star') {
    k.star = 6; k.boost = Math.max(k.boost, 0.8);
    if (k.isPlayer) { race.banner = '★ STAR POWER!'; race.bannerT = 1.4; }
    if (k.isPlayer && HD.audio) HD.audio.star();
  }
  if (item === 'magnet') {
    k.magnet = 7;
    if (k.isPlayer) { race.banner = 'COIN MAGNET ON!'; race.bannerT = 1.4; }
    if (k.isPlayer && HD.audio) HD.audio.magnet();
  }
  if (item === 'oil') {
    race.oils.push({ x: k.x - Math.cos(k.angle) * 44, y: k.y - Math.sin(k.angle) * 44, life: 22, owner: k.id, age: 0 });
    if (k.isPlayer && HD.audio) HD.audio.drop();
  }
  if (item === 'rocket') {
    race.rockets = race.rockets || [];
    // lock onto the nearest rival ahead in race progress
    let target = null, best = Infinity;
    for (const o of race.karts) {
      if (o === k || o.finished) continue;
      const ahead = o.progress - k.progress;
      if (ahead > 0 && ahead < best) { best = ahead; target = o; }
    }
    race.rockets.push({
      x: k.x + Math.cos(k.angle) * 44, y: k.y + Math.sin(k.angle) * 44,
      angle: k.angle, speed: 705, life: 6, owner: k.id, target
    });
    if (k.isPlayer) { race.banner = target ? 'ROCKET AWAY → ' + target.name : 'ROCKET AWAY!'; race.bannerT = 1.3; }
    if (k.isPlayer && HD.audio) HD.audio.rocket();
  }
  k.itemCount = (k.itemCount || 1) - 1;
  if (k.itemCount <= 0) { k.item = null; k.itemAge = 0; }
};

function hitKart(k, race, what) {
  if (k.star > 0) return false;
  if (k.shield > 0) {
    k.shield = 0;
    if (k.isPlayer) { race.banner = 'SHIELD BLOCKED THE ' + what + '!'; race.bannerT = 1.4; }
    return true;
  }
  k.spin = 1.15; k.speed *= 0.35;
  k.coins = Math.max(0, (k.coins || 0) - 3);
  if (k.isPlayer) { race.banner = what + '!'; race.bannerT = 1.4; HD.audio && HD.audio.spin(); }
  return true;
}

HD.stepItems = function (race, dt) {
  race.rockets = race.rockets || [];
  race.coins = race.coins || [];
  for (const row of race.itemRows) for (const box of row) {
    if (box.taken > 0) { box.taken -= dt; continue; }
    for (const k of race.karts) {
      if (!k.item && Math.hypot(k.x - box.x, k.y - box.y) < 40) {
        box.taken = 6; HD.grantItem(k, race); break;
      }
    }
  }
  // harbour coins: magnet pulls them in, driving over one banks it
  for (const coin of race.coins) {
    if (coin.taken > 0) { coin.taken -= dt; continue; }
    for (const k of race.karts) {
      const dx = k.x - coin.x, dy = k.y - coin.y, d = Math.hypot(dx, dy);
      if (k.magnet > 0 && d < 230 && d > 1) {
        coin.x += dx / d * 460 * dt; coin.y += dy / d * 460 * dt;
      }
      if (d < 42) {
        coin.taken = 14;
        k.coins = Math.min(10, (k.coins || 0) + 1);
        for (let i = 0; i < 5; i++) race.particles.push(HD.coinSpark(coin.x, coin.y));
        if (k.isPlayer && HD.audio) HD.audio.coin(k.coins);
        break;
      }
    }
  }
  for (const k of race.karts) k.magnet = Math.max(0, (k.magnet || 0) - dt);
  // homing rockets
  for (const r of race.rockets) {
    r.life -= dt;
    if (r.target && !r.target.finished) {
      let diff = Math.atan2(r.target.y - r.y, r.target.x - r.x) - r.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      r.angle += Math.max(-3.4 * dt, Math.min(3.4 * dt, diff * 4.5 * dt));
    }
    r.x += Math.cos(r.angle) * r.speed * dt;
    r.y += Math.sin(r.angle) * r.speed * dt;
    if (Math.random() < 0.9) race.particles.push({
      x: r.x - Math.cos(r.angle) * 20, y: r.y - Math.sin(r.angle) * 20,
      vx: -Math.cos(r.angle) * 90, vy: -Math.sin(r.angle) * 90,
      life: 0.35, max: 0.35, r: 6, color: '#ffb03a'
    });
    for (const k of race.karts) {
      if (k.id === r.owner || k.spin > 0) continue;
      if (Math.hypot(k.x - r.x, k.y - r.y) < 52) {
        if (hitKart(k, race, 'ROCKET HIT')) {
          r.life = 0;
          for (let i = 0; i < 16; i++) race.particles.push(HD.coinSpark(r.x, r.y));
          if (r.owner === 0) { race.banner = 'DIRECT HIT ON ' + k.name + '!'; race.bannerT = 1.5; }
        }
        break;
      }
    }
  }
  race.rockets = race.rockets.filter(r => r.life > 0);
  for (const oil of race.oils) {
    oil.life -= dt; oil.age += dt;
    for (const k of race.karts) {
      if (oil.age < 0.8 && k.id === oil.owner) continue;
      if (k.spin > 0 || Math.hypot(k.x - oil.x, k.y - oil.y) > 50) continue;
      if (hitKart(k, race, 'OIL SLICK')) oil.life = 0;
    }
  }
  race.oils = race.oils.filter(o => o.life > 0);
};

HD.drawItems = function (ctx, race, time) {
  // gold harbour coins, spinning in place
  for (const coin of race.coins || []) {
    if (coin.taken > 0) continue;
    const squash = Math.abs(Math.sin(time * 4 + coin.spin));
    ctx.save(); ctx.translate(coin.x, coin.y + Math.sin(time * 3 + coin.spin) * 3);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, 16, 15, 5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.ellipse(0, 0, 6 + squash * 10, 16, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.ellipse(-3, -5, 3 + squash * 4, 7, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
  for (const row of race.itemRows) for (const box of row) {
    if (box.taken > 0) continue;
    const bob = Math.sin(time * 3.2 + box.spin) * 4;
    ctx.save(); ctx.translate(box.x, box.y + bob); ctx.rotate(Math.sin(time * 2 + box.spin) * 0.16);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-17, 12 - bob, 38, 10);
    ctx.fillStyle = '#f7d154'; ctx.fillRect(-20, -20, 40, 40);
    ctx.fillStyle = '#ff7a2e'; ctx.fillRect(-20, -20, 40, 9); ctx.fillRect(-20, 11, 40, 9);
    ctx.strokeStyle = '#7a4a12'; ctx.lineWidth = 3; ctx.strokeRect(-20, -20, 40, 40);
    ctx.fillStyle = '#7a4a12'; ctx.font = 'bold 26px Arial'; ctx.textAlign = 'center';
    ctx.fillText('?', 0, 10);
    ctx.restore();
  }
  for (const oil of race.oils) {
    ctx.fillStyle = 'rgba(18,20,28,0.88)';
    ctx.beginPath(); ctx.ellipse(oil.x, oil.y, 34, 22, 0.4, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(120,90,200,0.55)';
    ctx.beginPath(); ctx.ellipse(oil.x - 8, oil.y - 5, 15, 8, 0.4, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(87,199,255,0.5)';
    ctx.beginPath(); ctx.ellipse(oil.x + 10, oil.y + 4, 10, 5, 0.4, 0, 7); ctx.fill();
  }
  // rockets in flight: red body, white fins, flickering exhaust
  for (const r of race.rockets || []) {
    ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.angle);
    const fl = 22 + Math.sin(time * 46) * 7;
    HD.poly(ctx, [[-16, -7], [-16 - fl, 0], [-16, 7]], '#ff7a2e');
    HD.poly(ctx, [[-16, -4], [-16 - fl * 0.6, 0], [-16, 4]], '#f7d154');
    ctx.fillStyle = '#d64541';
    HD.poly(ctx, [[24, 0], [8, -9], [-16, -9], [-16, 9], [8, 9]], '#d64541');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-8, -9, 10, 18);
    ctx.fillStyle = '#9fd8ef'; ctx.beginPath(); ctx.arc(8, 0, 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#f7d154';
    HD.poly(ctx, [[-16, -9], [-26, -18], [-12, -9]], '#f7d154');
    HD.poly(ctx, [[-16, 9], [-26, 18], [-12, 9]], '#f7d154');
    ctx.restore();
  }
};
