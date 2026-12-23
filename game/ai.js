// Harbor Drift — rival drivers: follow the racing line, drift the hairpins,
// use items, and rubber-band gently so the pack stays in the fight.
'use strict';
const HD = window.HD;

HD.aiInput = function (k, race, dt) {
  const c = HD.CENTRE, n = c.length;
  // aim at a lookahead point on the centreline, offset to the kart's lane;
  // lane slowly weaves so rivals do not run in single file
  const look = Math.floor(26 + Math.abs(k.speed) * 0.055);
  const target = c[(k.idx + look) % n];
  let lane = k.lane + Math.sin(race.time * 0.35 + k.wobble) * 26;
  if (race.coins && (k.id % 2 === 0)) {
    let bestCoin = null, bestD = 420;
    for (const coin of race.coins) {
      if (coin.taken > 0) continue;
      const d = Math.hypot(coin.x - k.x, coin.y - k.y);
      if (d < bestD) { bestD = d; bestCoin = coin; }
    }
    if (bestCoin) lane += Math.max(-70, Math.min(70,
      (bestCoin.x - target.x) * target.nx + (bestCoin.y - target.y) * target.ny - lane));
  }
  const tx = target.x + target.nx * lane, ty = target.y + target.ny * lane;
  let diff = Math.atan2(ty - k.y, tx - k.x) - k.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  // curvature ahead decides braking and drifting
  const ahead = c[(k.idx + 60) % n];
  let bend = ahead.angle - c[k.idx].angle;
  while (bend > Math.PI) bend -= Math.PI * 2;
  while (bend < -Math.PI) bend += Math.PI * 2;

  // gentle rubber-banding around the player keeps comebacks possible
  const player = race.karts[0];
  const gap = (player.progress - k.progress) / HD.TRACK_LENGTH;
  const pace = Math.max(0.93, Math.min(1.07, 1 + gap * 0.35));

  const steer = Math.max(-1, Math.min(1, diff * 2.4));
  const sharp = Math.abs(bend) > 0.85 && k.speed > 250;
  return {
    throttle: Math.abs(diff) > 1.15 ? -0.4 : 1,
    steer,
    drift: sharp && Math.abs(steer) > 0.35,
    pace
  };
};

// AI item use: turbo on straights, oil when someone is close behind,
// shield immediately. Deterministic-ish timing via race clock.
HD.aiUseItem = function (k, race) {
  if (!k.item || k.finished) return;
  k.itemAge += 1 / 60;
  const behind = race.karts.some(o => o !== k && k.progress - o.progress > 0 && k.progress - o.progress < 240);
  const ahead = race.karts.some(o => o !== k && o.progress - k.progress > 0 && o.progress - k.progress < 900);
  if (k.item === 'shield' && k.itemAge > 0.4) HD.useItem(k, race);
  else if (k.item === 'star' && k.itemAge > 0.5) HD.useItem(k, race);
  else if (k.item === 'magnet' && k.itemAge > 0.5) HD.useItem(k, race);
  else if (k.item === 'rocket' && ahead && k.itemAge > 0.8) HD.useItem(k, race);
  else if ((k.item === 'turbo' || k.item === 'triple') && k.itemAge > 1.1 && !k.drifting) HD.useItem(k, race);
  else if (k.item === 'oil' && behind && k.itemAge > 0.6) HD.useItem(k, race);
  else if (k.itemAge > 7) HD.useItem(k, race);
};
