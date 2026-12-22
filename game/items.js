// Harbor Drift — pickups: turbo can, oil slick, bubble shield.
// Trailing karts draw stronger items, so a race can always turn around.
'use strict';
const HD = window.HD;

HD.ITEMS = {
  turbo:  { label: 'TURBO CAN', icon: 'T', color: '#ff7a2e' },
  oil:    { label: 'OIL SLICK', icon: 'O', color: '#3a3f4a' },
  shield: { label: 'SHIELD',    icon: 'S', color: '#57c7ff' }
};

HD.grantItem = function (k, race) {
  const place = race.standings.indexOf(k) + 1;      // 1 = leading
  const roll = Math.random();
  if (place <= 2) k.item = roll < 0.55 ? 'oil' : roll < 0.85 ? 'shield' : 'turbo';
  else if (place <= 5) k.item = roll < 0.4 ? 'turbo' : roll < 0.7 ? 'shield' : 'oil';
  else k.item = roll < 0.62 ? 'turbo' : roll < 0.85 ? 'shield' : 'oil';
  k.itemAge = 0;
  if (k.isPlayer) { race.banner = 'ITEM: ' + HD.ITEMS[k.item].label + '  [Shift / Click]'; race.bannerT = 1.6; HD.audio && HD.audio.pickup(); }
};

HD.useItem = function (k, race) {
  if (!k.item) return;
  if (k.item === 'turbo') { k.boost = Math.max(k.boost, 1.5); if (k.isPlayer && HD.audio) HD.audio.boost(); }
  if (k.item === 'shield') { k.shield = 6; if (k.isPlayer && HD.audio) HD.audio.shield(); }
  if (k.item === 'oil') {
    race.oils.push({ x: k.x - Math.cos(k.angle) * 44, y: k.y - Math.sin(k.angle) * 44, life: 22, owner: k.id, age: 0 });
    if (k.isPlayer && HD.audio) HD.audio.drop();
  }
  k.item = null; k.itemAge = 0;
};

HD.stepItems = function (race, dt) {
  for (const row of race.itemRows) for (const box of row) {
    if (box.taken > 0) { box.taken -= dt; continue; }
    for (const k of race.karts) {
      if (!k.item && Math.hypot(k.x - box.x, k.y - box.y) < 40) {
        box.taken = 6; HD.grantItem(k, race); break;
      }
    }
  }
  for (const oil of race.oils) {
    oil.life -= dt; oil.age += dt;
    for (const k of race.karts) {
      if (oil.age < 0.8 && k.id === oil.owner) continue;
      if (k.spin > 0 || Math.hypot(k.x - oil.x, k.y - oil.y) > 42) continue;
      if (k.shield > 0) { k.shield = 0; oil.life = 0; if (k.isPlayer) { race.banner = 'SHIELD BLOCKED THE OIL!'; race.bannerT = 1.4; } }
      else {
        k.spin = 1.15; k.speed *= 0.35; oil.life = 0;
        if (k.isPlayer) { race.banner = 'OIL SLICK!'; race.bannerT = 1.4; HD.audio && HD.audio.spin(); }
      }
    }
  }
  race.oils = race.oils.filter(o => o.life > 0);
};

HD.drawItems = function (ctx, race, time) {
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
};
