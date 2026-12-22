// Harbor Drift — HUD: position, lap, item slot, minimap, speed, standings.
'use strict';
const HD = window.HD;

HD.fmtTime = function (t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
};
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,22,34,0.78)'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(247,209,84,0.85)'; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
}
HD.panel = panel;

HD.drawHUD = function (ctx, race, W, H) {
  const player = race.karts[0];
  const place = race.standings.indexOf(player) + 1;
  const suffix = ['st', 'nd', 'rd'][place - 1] || 'th';

  // position + lap, top-left, big enough to read in a screenshot
  panel(ctx, 18, 16, 308, 108);
  ctx.textAlign = 'left'; ctx.fillStyle = '#f7d154';
  ctx.font = 'bold 56px Arial'; ctx.fillText(place + suffix, 32, 80);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px Arial';
  ctx.fillText('LAP ' + player.lap + '/' + race.laps, 178, 58);
  ctx.font = 'bold 22px Arial'; ctx.fillStyle = '#bfe6f2';
  ctx.fillText(HD.fmtTime(race.time), 180, 94);

  // item slot, top-right
  panel(ctx, W - 178, 16, 160, 108);
  ctx.textAlign = 'center'; ctx.fillStyle = '#bfe6f2'; ctx.font = 'bold 19px Arial';
  ctx.fillText('ITEM', W - 98, 44);
  if (player.item) {
    const it = HD.ITEMS[player.item];
    ctx.fillStyle = it.color; ctx.fillRect(W - 128, 54, 60, 52);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 36px Arial'; ctx.fillText(it.icon, W - 98, 94);
    ctx.font = 'bold 16px Arial'; ctx.fillStyle = '#f7d154';
    ctx.fillText(it.label, W - 98, 120);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2; ctx.strokeRect(W - 128, 54, 60, 52);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = 'bold 30px Arial'; ctx.fillText('?', W - 98, 92);
  }

  // live standings, right side
  panel(ctx, W - 178, 138, 160, 8 * 27 + 34);
  ctx.textAlign = 'left'; ctx.fillStyle = '#f7d154'; ctx.font = 'bold 18px Arial';
  ctx.fillText('STANDINGS', W - 162, 164);
  race.standings.forEach((k, i) => {
    const y = 192 + i * 27;
    ctx.fillStyle = k.color; ctx.fillRect(W - 162, y - 15, 16, 16);
    ctx.fillStyle = k.isPlayer ? '#f7d154' : '#ffffff';
    ctx.font = 'bold 19px Arial';
    ctx.fillText((i + 1) + '  ' + k.name + (k.finished ? '  ✓' : ''), W - 138, y);
  });

  // minimap, bottom-left: whole circuit with every kart as a dot
  const mw = 252, mh = 158, mx = 18, my = H - mh - 16;
  panel(ctx, mx, my, mw, mh);
  const sx = v => mx + 12 + (v / HD.WORLD.w) * (mw - 24);
  const sy = v => my + 10 + (v / HD.WORLD.h) * (mh - 20);
  ctx.strokeStyle = '#8fb8c9'; ctx.lineWidth = 7; ctx.beginPath();
  HD.CENTRE.forEach((p, i) => i ? ctx.lineTo(sx(p.x), sy(p.y)) : ctx.moveTo(sx(p.x), sy(p.y)));
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#f7d154'; ctx.lineWidth = 3; ctx.beginPath();
  ctx.moveTo(sx(HD.SHORTCUT.x1), sy(HD.SHORTCUT.y1)); ctx.lineTo(sx(HD.SHORTCUT.x2), sy(HD.SHORTCUT.y2)); ctx.stroke();
  for (const k of race.karts) {
    ctx.fillStyle = k.color; ctx.beginPath(); ctx.arc(sx(k.x), sy(k.y), k.isPlayer ? 7 : 5, 0, 7); ctx.fill();
    if (k.isPlayer) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke(); }
  }
  ctx.fillStyle = '#bfe6f2'; ctx.font = 'bold 15px Arial'; ctx.textAlign = 'left';
  ctx.fillText('HARBOR CIRCUIT', mx + 12, my + mh - 8);

  // speed + drift charge, bottom-right
  panel(ctx, W - 252, H - 124, 234, 108);
  ctx.textAlign = 'left'; ctx.font = 'bold 16px Arial'; ctx.fillStyle = '#bfe6f2';
  ctx.fillText('DRIFT CHARGE', W - 234, H - 96);
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(W - 234, H - 88, 200, 13);
  const charge = Math.min(1, player.driftCharge / 1.1);
  ctx.fillStyle = charge > 0.8 ? '#ff9f2e' : '#57c7ff';
  ctx.fillRect(W - 234, H - 88, 200 * charge, 13);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff'; ctx.font = 'bold 46px Arial';
  ctx.fillText(String(Math.round(Math.abs(player.speed) * 0.36)), W - 92, H - 30);
  ctx.font = 'bold 19px Arial'; ctx.fillStyle = '#bfe6f2'; ctx.fillText('km/h', W - 32, H - 30);
  if (player.boost > 0) {
    ctx.fillStyle = '#ff7a2e'; ctx.font = 'bold 24px Arial'; ctx.textAlign = 'center';
    ctx.fillText('BOOST!', W - 135, H - 132);
  }

  // centre banner (item pickup, oil hit, final lap...)
  if (race.bannerT > 0) {
    ctx.textAlign = 'center'; ctx.font = 'bold 40px Arial';
    ctx.fillStyle = 'rgba(10,22,34,0.75)';
    const w = ctx.measureText(race.banner).width + 48;
    ctx.fillRect(W / 2 - w / 2, 26, w, 62);
    ctx.fillStyle = '#f7d154'; ctx.fillText(race.banner, W / 2, 70);
  }
  // controls reminder, bottom centre
  ctx.fillStyle = 'rgba(10,22,34,0.78)'; ctx.fillRect(W / 2 - 400, H - 40, 800, 30);
  ctx.textAlign = 'center'; ctx.font = 'bold 16px Arial';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText('HARBOR DRIFT · WASD drive · SPACE drift (release = boost) · SHIFT/CLICK item · R restart', W / 2, H - 19);
};
