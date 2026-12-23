// Harbor Drift — HUD: position, lap, item slot, minimap, speed, standings.
'use strict';
const HD = window.HD;

HD.fmtTime = function (t) {
  t = Math.max(0, t || 0);
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
};
function panel(ctx, x, y, w, h) {
  // rounded glass panel with a soft drop shadow
  const r = 14;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arc(x + w - r, y + r, r, -Math.PI / 2, 0);
    ctx.lineTo(x + w, y + h - r); ctx.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    ctx.lineTo(x + r, y + h); ctx.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
    ctx.lineTo(x, y + r); ctx.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
    ctx.closePath();
  };
  ctx.save(); ctx.translate(0, 5); path();
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill(); ctx.restore();
  path(); ctx.fillStyle = 'rgba(10,24,38,0.82)'; ctx.fill();
  path(); ctx.strokeStyle = 'rgba(247,209,84,0.9)'; ctx.lineWidth = 2.5; ctx.stroke();
}
HD.panel = panel;

HD.drawHUD = function (ctx, race, W, H) {
  const player = race.karts[0];
  const place = race.standings.indexOf(player) + 1;
  const suffix = ['st', 'nd', 'rd'][place - 1] || 'th';

  // position + lap, top-left, big enough to read in a screenshot
  panel(ctx, 18, 16, 326, 142);
  ctx.textAlign = 'left'; ctx.fillStyle = '#f7d154';
  ctx.font = 'bold 56px Arial'; ctx.fillText(place + suffix, 32, 80);
  ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px Arial';
  ctx.fillText('LAP ' + player.lap + '/' + race.laps, 178, 58);
  ctx.font = 'bold 22px Arial'; ctx.fillStyle = '#bfe6f2';
  ctx.fillText(HD.fmtTime(race.time), 180, 94);
  // lap progress bar + gap to the kart ahead
  const lapFrac = Math.max(0, Math.min(1,
    (player.progress - (player.lap - 1) * HD.TRACK_LENGTH) / HD.TRACK_LENGTH));
  ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(32, 106, 292, 10);
  ctx.fillStyle = '#57c7ff'; ctx.fillRect(32, 106, 292 * lapFrac, 10);
  ctx.fillStyle = '#f7d154'; ctx.fillRect(32 + 292 * lapFrac - 3, 102, 6, 18);
  ctx.font = 'bold 19px Arial'; ctx.fillStyle = '#bfe6f2';
  if (place > 1) {
    const ahead = race.standings[place - 2];
    const gapM = Math.max(0, Math.round((ahead.progress - player.progress) / 9));
    ctx.fillText('+' + gapM + 'm to P' + (place - 1), 32, 140);
  } else ctx.fillText('LEADING!', 32, 140);

  // coins banked + active power timers, under the position panel
  panel(ctx, 18, 168, 326, 44);
  ctx.textAlign = 'left'; ctx.font = 'bold 24px Arial';
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(44, 190, 13, 0, 7); ctx.fill();
  ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fillText('×' + (player.coins || 0), 66, 199);
  ctx.font = 'bold 19px Arial'; ctx.fillStyle = '#bfe6f2';
  const timers = [];
  if (player.star > 0) timers.push('★' + player.star.toFixed(0) + 's');
  if (player.magnet > 0) timers.push('MAG ' + player.magnet.toFixed(0) + 's');
  if (player.shield > 0) timers.push('SHLD ' + player.shield.toFixed(0) + 's');
  if (player.giant > 0) timers.push('GIANT ' + player.giant.toFixed(0) + 's');
  if (player.golden > 0) timers.push('♛' + player.golden.toFixed(0) + 's');
  if (player.shrink > 0) timers.push('SHRUNK ' + player.shrink.toFixed(0) + 's');
  ctx.font = 'bold ' + (timers.length > 3 ? 13 : 16) + 'px Arial'; ctx.fillText(timers.join(' '), 128, 198);

  // item slot, top-right
  panel(ctx, W - 178, 16, 160, 108);
  ctx.textAlign = 'center'; ctx.fillStyle = '#bfe6f2'; ctx.font = 'bold 19px Arial';
  ctx.fillText('ITEM', W - 98, 44);
  if (player.item) {
    const it = HD.ITEMS[player.item];
    ctx.fillStyle = it.color; ctx.fillRect(W - 128, 54, 60, 52);
    ctx.strokeStyle = 'rgba(247,209,84,' + (0.6 + Math.sin(race.time * 6) * 0.4) + ')';
    ctx.lineWidth = 3; ctx.strokeRect(W - 128, 54, 60, 52);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 36px Arial'; ctx.fillText(it.icon, W - 98, 94);
    const label = it.label + ((player.itemCount || 1) > 1 ? ' ×' + player.itemCount : '');
    ctx.font = 'bold ' + (label.length > 13 ? 12 : 15) + 'px Arial'; ctx.fillStyle = '#f7d154';
    ctx.fillText(label, W - 98, 120);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2; ctx.strokeRect(W - 128, 54, 60, 52);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = 'bold 30px Arial'; ctx.fillText('?', W - 98, 92);
  }

  // live standings, right side
  panel(ctx, W - 228, 138, 210, 8 * 27 + 34);
  ctx.textAlign = 'left'; ctx.fillStyle = '#f7d154'; ctx.font = 'bold 18px Arial';
  ctx.fillText('STANDINGS', W - 212, 164);
  race.standings.forEach((k, i) => {
    const y = 192 + i * 27;
    ctx.fillStyle = k.color; ctx.fillRect(W - 212, y - 15, 16, 16);
    ctx.fillStyle = k.isPlayer ? '#f7d154' : '#ffffff';
    ctx.font = 'bold 19px Arial';
    ctx.fillText((i + 1) + '  ' + k.name + (race.points ? '  ' + (race.points[k.id] || 0) + 'pt' : '') + (k.eliminated ? '  ☠' : k.finished ? '  ✓' : ''), W - 188, y);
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
  ctx.fillText(HD.TRACKS[HD.trackIndex].name, mx + 12, my + mh - 8);

  // speed + drift charge, bottom-right
  panel(ctx, W - 252, H - 124, 234, 108);
  ctx.textAlign = 'left'; ctx.font = 'bold 16px Arial'; ctx.fillStyle = '#bfe6f2';
  ctx.fillText('DRIFT CHARGE', W - 234, H - 96);
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(W - 234, H - 88, 200, 13);
  const charge = Math.min(1, player.driftCharge / 1.1);
  ctx.fillStyle = player.driftCharge > 1.55 ? '#c77dff' : charge > 0.8 ? '#ff9f2e' : '#57c7ff';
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
    ctx.textAlign = 'center';
    ctx.font = 'bold ' + (race.banner.length > 28 ? 27 : 34) + 'px Arial';
    ctx.fillStyle = 'rgba(10,22,34,0.75)';
    const w = Math.min(W - 60, ctx.measureText(race.banner).width + 48);
    ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, 84, w, 56, 16); ctx.fill(); ctx.strokeStyle='#f7d154'; ctx.lineWidth=3; ctx.stroke();
    ctx.fillStyle = '#f7d154'; ctx.fillText(race.banner, W / 2, 123);
  }
  // slipstream meter under the drift charge
  if ((player.draft || 0) > 0.03) {
    ctx.textAlign = 'right'; ctx.fillStyle = '#57c7ff'; ctx.font = 'bold 18px Arial';
    ctx.fillText('SLIPSTREAM', W - 36, H - 158);
    ctx.fillStyle = 'rgba(10,22,34,0.8)'; ctx.fillRect(W - 246, H - 148, 210, 12);
    ctx.fillStyle = '#57c7ff'; ctx.fillRect(W - 246, H - 148, 210 * Math.min(1, player.draft), 12);
  }
  // v7 sector split + engineer radio, top centre under banner
  if (race.lastSector) {
    const ls = race.lastSector;
    ctx.textAlign='center'; ctx.font='bold 21px Arial';
    ctx.fillStyle='rgba(10,22,34,0.82)'; ctx.beginPath(); ctx.roundRect(W/2-190,148,380,38,12); ctx.fill();
    ctx.fillStyle = ls.purple ? '#c77dff' : '#ffffff';
    ctx.fillText('SECTOR '+ls.n+'  '+ls.t.toFixed(1)+'s'+(ls.purple?'  ★ BEST':'  +'+ls.delta.toFixed(1)), W/2, 174);
  }
  if ((race.radioT||0) > 0 && race.radio) {
    ctx.textAlign='center'; ctx.font='bold 19px Arial'; ctx.fillStyle='rgba(10,22,34,0.82)'; ctx.beginPath(); ctx.roundRect(W/2-260,190,520,32,10); ctx.fill(); ctx.fillStyle='#8be9c9';
    ctx.fillText(race.radio, W/2, 212);
  }
  // v7 rival arrow: point to nearest rival when off-centre
  if (race.nearestRival && race.nearestDist > 220 && race.nearestDist < 900) {
    const k = race.nearestRival, a = Math.atan2(k.y-player.y, k.x-player.x);
    const ax = W/2 + Math.cos(a)*330, ay = H/2 + Math.sin(a)*240;
    ctx.save(); ctx.translate(ax,ay); ctx.rotate(a);
    ctx.fillStyle=k.color; ctx.beginPath(); ctx.moveTo(22,0); ctx.lineTo(-14,-13); ctx.lineTo(-14,13); ctx.closePath(); ctx.fill();
    ctx.restore(); ctx.textAlign='center'; ctx.font='bold 16px Arial'; ctx.fillStyle='#ffffff';
    ctx.fillText(k.name+' '+Math.round(race.nearestDist/9)+'m', ax, ay-22);
  }
  if ((race.combo||0) >= 2) {
    ctx.textAlign='center'; ctx.font='bold 34px Arial';
    ctx.fillStyle='rgba(10,22,34,0.82)'; ctx.beginPath(); ctx.roundRect(W/2-150,232,300,50,14); ctx.fill();
    ctx.strokeStyle='#ff4fd8'; ctx.lineWidth=3; ctx.stroke();
    ctx.fillStyle='#ff9ff3'; ctx.fillText('COMBO ×'+race.combo, W/2, 267);
  }
  if (race.mode === 'elim') {
    ctx.textAlign='center'; ctx.font='bold 24px Arial';
    ctx.fillStyle='rgba(90,8,20,0.88)'; ctx.beginPath(); ctx.roundRect(W/2-230,H-96,460,42,12); ctx.fill();
    ctx.fillStyle='#ffffff';
    ctx.fillText('ELIMINATION IN '+Math.max(0,Math.ceil(race.elimT||0))+'s · LAST PLACE OUT', W/2, H-68);
  }
  if (race.cc && race.cc > 1.05) {
    ctx.fillStyle = 'rgba(10,22,34,0.82)'; ctx.fillRect(18, H - 204, 176, 26);
    ctx.textAlign='left'; ctx.font='bold 19px Arial'; ctx.fillStyle='#ff4fd8';
    ctx.fillText((race.cc>1.3?'200cc MAXIMUM':'150cc'), 28, H-185);
  }
  if (race.eventName && (race.eventActiveT||0) > 0) {
    ctx.textAlign='center'; ctx.font='bold 20px Arial';
    ctx.fillStyle='rgba(90,40,8,0.9)'; ctx.beginPath(); ctx.roundRect(W/2-210,282,420,36,12); ctx.fill();
    ctx.strokeStyle='#ff7a2e'; ctx.lineWidth=2.5; ctx.stroke();
    ctx.fillStyle='#ffd94d'; ctx.fillText('⚓ HARBOUR EVENT: '+race.eventName, W/2, 307);
  } else if (race.eventT !== undefined && race.state === 'racing') {
    ctx.textAlign='center'; ctx.font='bold 15px Arial'; ctx.fillStyle='rgba(10,22,34,0.75)';
    ctx.fillRect(W/2-130,286,260,24); ctx.fillStyle='#8fb8c9';
    ctx.fillText('⚓ next harbour event '+Math.ceil(race.eventT)+'s', W/2, 303);
  }
  // controls reminder, bottom centre
  ctx.fillStyle = 'rgba(10,22,34,0.78)'; ctx.fillRect(W / 2 - 400, H - 40, 800, 30);
  ctx.textAlign = 'center'; ctx.font = 'bold 16px Arial';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText('WASD drive · SPACE drift/trick · SHIFT item · ramps = air · P pause · M mute · R restart', W / 2, H - 19);
};
