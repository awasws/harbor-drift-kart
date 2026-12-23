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
  magnet: { label: 'COIN MAGNET', icon: 'M', color: '#ff4fd8' },
  lightning: { label: 'LIGHTNING', icon: '⚡', color: '#ffe93a' },
  giant: { label: 'GIANT MODE', icon: 'G', color: '#3dffb0' },
  bomb: { label: 'HARBOR BOMB', icon: '💣', color: '#22262e' },
  golden: { label: 'GOLDEN RUSH', icon: '♛', color: '#ffd94d' },
  trirocket: { label: 'TRIPLE ROCKET', icon: '3R', color: '#ff3a6e' }
};

HD.grantItem = function (k, race) {
  if (k.eliminated || k.finished) return;
  const place = Math.max(1, race.standings.indexOf(k) + 1);      // 1 = leading
  const roll = Math.random();
  if (place <= 2) k.item = roll < 0.34 ? 'oil' : roll < 0.62 ? 'shield' : roll < 0.82 ? 'magnet' : 'turbo';
  else if (place <= 5) k.item = roll < 0.16 ? 'turbo' : roll < 0.40 ? 'rocket' : roll < 0.52 ? 'bomb' : roll < 0.64 ? 'giant' : roll < 0.78 ? 'shield' : roll < 0.90 ? 'magnet' : 'oil';
  else k.item = roll < 0.14 ? 'lightning' : roll < 0.30 ? 'trirocket' : roll < 0.44 ? 'golden' : roll < 0.58 ? 'giant' : roll < 0.72 ? 'star' : roll < 0.86 ? 'triple' : 'rocket';
  if (k.item === 'lightning' && (race.lightningCd || 0) > 0) k.item = 'trirocket';
  k.itemCount = (k.item === 'triple' || k.item === 'trirocket') ? 3 : 1;
  k.itemAge = 0;
  if (k.isPlayer && (!race.state || race.state === 'racing')) { race.banner = 'ITEM: ' + HD.ITEMS[k.item].label + '  [Shift / Click]'; race.bannerT = 1.6; HD.audio && HD.audio.pickup(); }
};

HD.useItem = function (k, race) {
  if (!k.item || k.eliminated || k.finished) return;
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
      if (o === k || o.finished || o.eliminated) continue;
      const ahead = o.progress - k.progress;
      if (ahead > 0 && ahead < best) { best = ahead; target = o; }
    }
    race.rockets.push({
      x: k.x + Math.cos(k.angle) * 44, y: k.y + Math.sin(k.angle) * 44,
      angle: k.angle, speed: 760 * ((race && race.cc) || 1), life: 6, owner: k.id, target
    });
    if (k.isPlayer) { race.banner = target ? 'ROCKET AWAY → ' + target.name : 'ROCKET AWAY!'; race.bannerT = 1.3; }
    if (k.isPlayer && HD.audio) HD.audio.rocket();
  }
  if (item === 'lightning') {
    race.lightningCd = 14;
    race.flash = 0.55; race.bolts = race.bolts || [];
    for (const o of race.karts) {
      if (o === k || o.finished || o.eliminated) continue;
      race.bolts.push({ x: o.x, y: o.y, life: 0.55 });
      if (o.star > 0 || o.golden > 0 || o.giant > 0 || (o.hitCd || 0) > 0) continue;
      if (o.shield > 0) { o.shield = 0; o.hitCd = Math.max(o.hitCd || 0, 0.8); continue; }
      o.shrink = 3.2; o.spin = Math.max(o.spin, 0.45); o.hitCd = 1.8; o.speed *= 0.62; o.coins = Math.max(0,(o.coins||0)-2);
    }
    race.banner = '⚡ LIGHTNING STRIKE!'; race.bannerT = 1.6;
    if (HD.audio && HD.audio.thunder) HD.audio.thunder();
  }
  if (item === 'giant') { k.giant = 6; k.shrink = 0; if (k.isPlayer) { race.banner='GIANT MODE! CRUSH THEM!'; race.bannerT=1.5; } if (HD.audio && HD.audio.giant) HD.audio.giant(); }
  if (item === 'golden') { k.golden = 6; k.magnet = 6; k.coins = 10; k.boost = Math.max(k.boost, 1.6); if (k.isPlayer) { race.banner='♛ GOLDEN RUSH!'; race.bannerT=1.5; } if (HD.audio && HD.audio.golden) HD.audio.golden(); }
  if (item === 'bomb') {
    race.bombs = race.bombs || [];
    race.bombs.push({ x: k.x - Math.cos(k.angle)*52, y: k.y - Math.sin(k.angle)*52, life: 14, fuse: 2.4, owner: k.id, age: 0 });
    if (k.isPlayer) { race.banner='BOMB DROPPED!'; race.bannerT=1.0; }
  }
  if (item === 'trirocket') {
    race.rockets = race.rockets || [];
    let target = null, best = Infinity;
    for (const o of race.karts) { if (o===k||o.finished||o.eliminated) continue; const a=o.progress-k.progress; if (a>0&&a<best){best=a;target=o;} }
    race.rockets.push({ x:k.x+Math.cos(k.angle)*44, y:k.y+Math.sin(k.angle)*44, angle:k.angle+(Math.random()-0.5)*0.25, speed:820 * ((race && race.cc) || 1), life:6, owner:k.id, target });
    if (k.isPlayer && HD.audio) HD.audio.rocket();
  }
  k.itemCount = (k.itemCount || 1) - 1;
  if (k.itemCount <= 0) { k.item = null; k.itemAge = 0; }
};

function hitKart(k, race, what, ownerId) {
  if (k.finished || k.eliminated || (k.hitCd || 0) > 0) return false;
  if (ownerId !== undefined && k.id === ownerId) return false;
  if (k.star > 0 || k.golden > 0 || k.giant > 0 || (k.z||0) > 40) return false;
  if (k.shield > 0) {
    k.shield = 0; k.hitCd = Math.max(k.hitCd || 0, 0.8);
    if (k.isPlayer) { race.banner = 'SHIELD BLOCKED THE ' + what + '!'; race.bannerT = 1.4; }
    return true;
  }
  k.spin = 1.15; k.hitCd = 2.4; k.speed *= 0.35;
  k.coins = Math.max(0, (k.coins || 0) - 3);
  if (k.isPlayer) { race.banner = what + '!'; race.bannerT = 1.4; HD.audio && HD.audio.spin(); }
  return true;
}

HD.stepItems = function (race, dt) {
  race.lightningCd = Math.max(0, (race.lightningCd || 0) - dt);
  race.flash = Math.max(0, (race.flash||0) - dt);
  race.bolts = (race.bolts||[]).filter(b => (b.life -= dt) > 0);
  race.bombs = race.bombs || [];
  for (const bomb of race.bombs) {
    bomb.life -= dt; bomb.age += dt; bomb.fuse = (bomb.fuse === undefined ? 2.4 : bomb.fuse) - dt;
    const victim = bomb.age > 0.35 && race.karts.find(k => !k.eliminated && !k.finished && k.spin<=0 && k.id!==bomb.owner && Math.hypot(k.x-bomb.x,k.y-bomb.y) < 92);
    if (victim || bomb.fuse <= 0 || bomb.life <= 0) {
      bomb.life = 0; race.shake = Math.min(14,(race.shake||0)+9); race.flash = Math.max(race.flash||0,0.28);
      for (const k of race.karts) if (Math.hypot(k.x-bomb.x,k.y-bomb.y) < 122) hitKart(k, race, 'BOMB BLAST', bomb.age < 0.9 ? bomb.owner : undefined);
      for (let i=0;i<42;i++) race.particles.push({x:bomb.x,y:bomb.y,vx:(Math.random()-0.5)*620,vy:(Math.random()-0.5)*620,life:0.7,max:0.7,r:6+Math.random()*7,color:['#ff7a2e','#f7d154','#ff3a6e','#e8e3d8'][i%4]});
      if (HD.audio && HD.audio.explosion) HD.audio.explosion();
      if (bomb.owner===0) { race.banner='💥 BOMB DETONATED!'; race.bannerT=1.3; }
    }
  }
  race.bombs = race.bombs.filter(b => b.life > 0);
  race.rockets = race.rockets || [];
  race.coins = race.coins || [];
  for (const row of race.itemRows) for (const box of row) {
    if (box.taken > 0) { box.taken -= dt; continue; }
    for (const k of race.karts) {
      if (!k.item && !k.eliminated && !k.finished && Math.hypot(k.x - box.x, k.y - box.y) < 48) {
        box.taken = 4; HD.grantItem(k, race); break;
      }
    }
  }
  // harbour coins: magnet pulls them in, driving over one banks it
  for (const coin of race.coins) {
    if (coin.taken > 0) { coin.taken -= dt; if (coin.taken <= 0 && coin.hx !== undefined) { coin.x = coin.hx; coin.y = coin.hy; } continue; }
    for (const k of race.karts) {
      if (k.eliminated || k.finished || (k.coins || 0) >= 10) continue;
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
    if (r.target && (r.target.finished || r.target.eliminated)) r.target = null;
    if (r.target) {
      let diff = Math.atan2(r.target.y - r.y, r.target.x - r.x) - r.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      r.angle += Math.max(-4.4 * dt, Math.min(4.4 * dt, diff * 5.5 * dt));
    }
    r.x += Math.cos(r.angle) * r.speed * dt;
    r.y += Math.sin(r.angle) * r.speed * dt;
    if (Math.random() < 0.9) race.particles.push({
      x: r.x - Math.cos(r.angle) * 20, y: r.y - Math.sin(r.angle) * 20,
      vx: -Math.cos(r.angle) * 90, vy: -Math.sin(r.angle) * 90,
      life: 0.35, max: 0.35, r: 6, color: '#ffb03a'
    });
    for (const k of race.karts) {
      if (k.id === r.owner || k.spin > 0 || k.finished || k.eliminated) continue;
      if (Math.hypot(k.x - r.x, k.y - r.y) < 60) {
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
      if (k.finished || k.eliminated) continue;
      if (oil.age < 0.8 && k.id === oil.owner) continue;
      if (k.spin > 0 || Math.hypot(k.x - oil.x, k.y - oil.y) > 58) continue;
      if (hitKart(k, race, 'OIL SLICK')) oil.life = 0;
    }
  }
  race.oils = race.oils.filter(o => o.life > 0);
  if (race.particles && race.particles.length > 750) race.particles.splice(0, race.particles.length - 750);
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
  for (const bomb of race.bombs || []) {
    const pulse = 1 + Math.sin(time*14)*0.14;
    ctx.save(); ctx.translate(bomb.x,bomb.y); ctx.scale(pulse,pulse);
    ctx.fillStyle='rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0,18,28,9,0,0,7); ctx.fill();
    ctx.fillStyle='#16181d'; ctx.beginPath(); ctx.arc(0,0,27,0,7); ctx.fill();
    ctx.fillStyle='#ff3a6e'; ctx.beginPath(); ctx.arc(0,0,19,0,7); ctx.fill();
    ctx.fillStyle='#ffffff'; ctx.font='bold 24px Arial'; ctx.textAlign='center'; ctx.fillText('!',0,8);
    ctx.strokeStyle='rgba(255,58,110,0.7)'; ctx.lineWidth=4; ctx.beginPath(); ctx.arc(0,0,44+Math.sin(time*8)*7,0,7); ctx.stroke();
    ctx.restore();
  }
  for (const bolt of race.bolts || []) {
    ctx.save(); ctx.translate(bolt.x,bolt.y); ctx.globalAlpha=Math.min(1,bolt.life*2.4);
    ctx.fillStyle='#ffe93a';
    HD.poly(ctx,[[8,-150],[-26,-28],[2,-28],[-14,52],[34,-52],[6,-52],[30,-150]],'#ffe93a');
    ctx.strokeStyle='#ffffff'; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(0,0,58,0,7); ctx.stroke();
    ctx.restore(); ctx.globalAlpha=1;
  }
  // rockets in flight: red body, white fins, flickering exhaust
  for (const r of race.rockets || []) {
    ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.angle); ctx.scale(1.45, 1.45);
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
