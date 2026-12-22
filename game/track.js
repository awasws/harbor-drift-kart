// Harbor Drift — track geometry and scenery (original harbor circuit).
'use strict';
const HD = window.HD = window.HD || {};

// Closed-loop centreline control points (world units). A flowing harbor loop:
// start straight along the south quay, a sweeping east bend, a north hairpin
// around the lighthouse point, then a west dock section back to the start.
HD.CONTROL = [
  [420, 1180], [900, 1240], [1420, 1220], [1880, 1120], [2120, 880],
  [2050, 600], [1720, 470], [1420, 560], [1180, 430], [980, 240],
  [680, 210], [430, 380], [300, 680], [320, 960]
];
// World is scaled up so a 3-lap race runs about 90 seconds at full pace.
const SCALE = 1.7;
HD.CONTROL = HD.CONTROL.map(([x, y]) => [x * SCALE, y * SCALE]);
HD.TRACK_WIDTH = 238;
HD.WORLD = { w: 2450 * SCALE, h: 1500 * SCALE };

// Catmull-Rom sampling of the closed loop -> dense centreline with tangents.
HD.buildCentreline = function () {
  const pts = HD.CONTROL, n = pts.length, out = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let s = 0; s < 40; s++) {
      const t = s / 40, t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push({ x, y });
    }
  }
  for (let i = 0; i < out.length; i++) {
    const a = out[(i - 1 + out.length) % out.length], b = out[(i + 1) % out.length];
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    out[i].tx = dx / len; out[i].ty = dy / len;          // tangent
    out[i].nx = -dy / len; out[i].ny = dx / len;         // normal
    out[i].angle = Math.atan2(dy, dx);
  }
  // cumulative length for progress / lap maths
  let acc = 0;
  for (let i = 0; i < out.length; i++) {
    const a = out[i], b = out[(i + 1) % out.length];
    a.s = acc; acc += Math.hypot(b.x - a.x, b.y - a.y);
  }
  HD.TRACK_LENGTH = acc;
  return out;
};
HD.CENTRE = HD.buildCentreline();
// Start/finish sits on the south-quay straight, not in a bend.
HD.START_IDX = Math.floor(HD.CENTRE.length * 0.075);
HD.START = HD.CENTRE[HD.START_IDX];

// Dock shortcut: a narrow plank bridge cutting the north hairpin.
// Riding it is legal tarmac (no slowdown) but narrow, with crates to dodge.
HD.SHORTCUT = { x1: HD.CONTROL[8][0], y1: HD.CONTROL[8][1], x2: HD.CONTROL[9][0], y2: HD.CONTROL[9][1], halfWidth: 52 };
HD.onShortcut = function (x, y) {
  const s = HD.SHORTCUT, dx = s.x2 - s.x1, dy = s.y2 - s.y1;
  const t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / (dx * dx + dy * dy)));
  const px = s.x1 + dx * t, py = s.y1 + dy * t;
  return Math.hypot(x - px, y - py) < s.halfWidth;
};

// Nearest centreline sample, searching a window around a hint index.
HD.nearest = function (x, y, hint) {
  const c = HD.CENTRE, n = c.length;
  let best = hint || 0, bestD = Infinity;
  const span = hint === undefined ? n : 90;
  for (let k = -span; k <= span; k++) {
    const i = ((hint || 0) + k % n + n * 2) % n;
    const dx = x - c[i].x, dy = y - c[i].y, d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { idx: best, dist: Math.sqrt(bestD), point: c[best] };
};
HD.onTrack = function (x, y, hint) {
  const near = HD.nearest(x, y, hint);
  return near.dist <= HD.TRACK_WIDTH / 2 || HD.onShortcut(x, y);
};

// Item-box rows: three rows spanning the track, respawning after pickup.
HD.itemRows = function () {
  const rows = [];
  for (const frac of [0.205, 0.50, 0.81]) {
    const i = Math.floor(frac * HD.CENTRE.length), p = HD.CENTRE[i], boxes = [];
    for (const off of [-64, -32, 0, 32, 64]) {
      boxes.push({ x: p.x + p.nx * off, y: p.y + p.ny * off, taken: 0, spin: off });
    }
    rows.push(boxes);
  }
  return rows;
};

// ---- scenery drawing -------------------------------------------------------
function poly(ctx, pts, fill) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
HD.poly = poly;

HD.drawWorld = function (ctx, cam, view) {
  // harbour water with soft wave flecks (deterministic pattern, no RNG state)
  ctx.fillStyle = '#14607e'; ctx.fillRect(cam.x - view.w, cam.y - view.h, view.w * 2, view.h * 2);
  ctx.fillStyle = '#1a7191';
  for (let gx = Math.floor((cam.x - view.w) / 130); gx < (cam.x + view.w) / 130; gx++) {
    for (let gy = Math.floor((cam.y - view.h) / 130); gy < (cam.y + view.h) / 130; gy++) {
      const h = Math.sin(gx * 127.1 + gy * 311.7) * 43758.5453;
      const fx = gx * 130 + (h - Math.floor(h)) * 80, fy = gy * 130 + ((h * 7) % 1) * 80;
      ctx.fillRect(fx, fy, 26, 4); ctx.fillRect(fx + 8, fy + 8, 15, 3);
    }
  }
  // quay island the circuit sits on
  const S = v => v * SCALE;
  poly(ctx, [[140, 1080], [260, 420], [560, 90], [1120, 60], [1780, 300], [2280, 620], [2260, 1180], [1700, 1400], [620, 1400], [220, 1300]].map(([x,y])=>[S(x),S(y)]), '#c9b18c');
  poly(ctx, [[190, 1060], [310, 460], [590, 140], [1100, 110], [1720, 340], [2210, 640], [2190, 1130], [1660, 1340], [640, 1340], [270, 1250]].map(([x,y])=>[S(x),S(y)]), '#d8c29c');

  // quay paving: large soft slabs so the infield is not a flat wash
  for (let gx = 0; gx < 12; gx++) for (let gy = 0; gy < 8; gy++) {
    ctx.fillStyle = (gx + gy) % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(120,90,50,0.06)';
    ctx.fillRect(180 + gx * 340, 120 + gy * 320, 340, 320);
  }
  HD.drawProps(ctx);
  const c = HD.CENTRE, n = c.length, hw = HD.TRACK_WIDTH / 2;
  const ribbon = (half, fill) => {
    ctx.beginPath();
    for (let i = 0; i <= n; i++) { const p = c[i % n]; const x = p.x + p.nx * half, y = p.y + p.ny * half; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    for (let i = n; i >= 0; i--) { const p = c[i % n]; ctx.lineTo(p.x - p.nx * half, p.y - p.ny * half); }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  };
  ribbon(hw + 26, '#8a6f4d');            // dock apron under the road
  ribbon(hw + 14, '#e8e3d8');            // pale edge line
  // red/white kerbs in alternating blocks
  for (let i = 0; i < n; i += 6) {
    const a = c[i], b = c[(i + 6) % n], fill = (i / 6) % 2 ? '#d64541' : '#f4f1e8';
    for (const side of [1, -1]) {
      poly(ctx, [
        [a.x + a.nx * hw * side, a.y + a.ny * hw * side],
        [b.x + b.nx * hw * side, b.y + b.ny * hw * side],
        [b.x + b.nx * (hw + 13) * side, b.y + b.ny * (hw + 13) * side],
        [a.x + a.nx * (hw + 13) * side, a.y + a.ny * (hw + 13) * side]
      ], fill);
    }
  }
  ribbon(hw, '#3d4653');                 // asphalt
  ribbon(hw - 34, '#454f5c');            // worn racing surface
  // centre dashes
  ctx.fillStyle = '#f7d154';
  for (let i = 0; i < n; i += 14) {
    const p = c[i];
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle); ctx.fillRect(-16, -3, 32, 6); ctx.restore();
  }
  // shortcut plank bridge over the water gap
  const s = HD.SHORTCUT, ang = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
  ctx.save(); ctx.translate((s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2); ctx.rotate(ang);
  const bl = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
  ctx.fillStyle = '#9c7648'; ctx.fillRect(-bl / 2, -s.halfWidth, bl, s.halfWidth * 2);
  ctx.fillStyle = '#b08654';
  for (let x = -bl / 2; x < bl / 2; x += 26) ctx.fillRect(x, -s.halfWidth, 12, s.halfWidth * 2);
  ctx.fillStyle = '#f7d154'; ctx.fillRect(-bl / 2, -s.halfWidth, bl, 6); ctx.fillRect(-bl / 2, s.halfWidth - 6, bl, 6);
  ctx.restore();

  // start/finish chequer line at sample 0
  const p0 = HD.START;
  ctx.save(); ctx.translate(p0.x, p0.y); ctx.rotate(p0.angle);
  for (let r = 0; r < 8; r++) for (let col = 0; col < 2; col++) {
    ctx.fillStyle = (r + col) % 2 ? '#16181d' : '#ffffff';
    ctx.fillRect(-14 + col * 14, -hw + r * (HD.TRACK_WIDTH / 8), 14, HD.TRACK_WIDTH / 8);
  }
  ctx.restore();

};

// Containers, cranes, lighthouse, boats — placed clear of the racing surface.
HD.drawProps = function (ctx) {
  ctx.save(); ctx.scale(SCALE, SCALE);
  const box = (x, y, w, h, ang, fill, label) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(-w / 2 + 6, -h / 2 + 8, w, h);
    ctx.fillStyle = fill; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 3; ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    for (let i = -w / 2 + 12; i < w / 2 - 6; i += 18) ctx.fillRect(i, -h / 2 + 5, 6, h - 10);
    if (label) { ctx.fillStyle = '#ffffff'; ctx.font = 'bold 20px Arial'; ctx.textAlign = 'center'; ctx.fillText(label, 0, 7); }
    ctx.restore();
  };
  box(760, 760, 190, 74, 0.12, '#c94f42', 'HARBOR');
  box(980, 860, 190, 74, -0.08, '#2e7fb8', 'DRIFT');
  box(760, 880, 170, 70, 0.05, '#e0a32e', 'KART-8');
  box(1500, 820, 200, 76, 0.3, '#3f9e6e', 'QUAY 7');
  box(1700, 950, 180, 72, -0.15, '#7a5fb0', 'TURBO');
  box(560, 620, 160, 66, 0.5, '#2e7fb8', 'PIER');
  box(1320, 950, 180, 72, 0.02, '#c94f42', 'OIL? NO');
  // gantry crane over the infield
  ctx.strokeStyle = '#274b63'; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(1020, 900); ctx.lineTo(1020, 660); ctx.lineTo(1480, 660); ctx.lineTo(1480, 900); ctx.stroke();
  ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(1330, 660); ctx.lineTo(1330, 740); ctx.stroke();
  box(1330, 778, 130, 56, 0, '#e0a32e', 'LIFT');
  // lighthouse on the north point
  ctx.save(); ctx.translate(820, 130);
  ctx.fillStyle = '#f4f1e8'; ctx.beginPath(); ctx.arc(0, 0, 44, 0, 7); ctx.fill();
  ctx.fillStyle = '#d64541'; ctx.beginPath(); ctx.arc(0, 0, 32, 0, 7); ctx.fill();
  ctx.fillStyle = '#f4f1e8'; ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.fill();
  ctx.fillStyle = '#f7d154'; ctx.beginPath(); ctx.arc(0, 0, 10, 0, 7); ctx.fill();
  ctx.restore();
  // moored boats in the water
  for (const [x, y, a, col] of [[180, 760, 0.4, '#e8e3d8'], [2280, 420, -0.5, '#f7d154'], [1200, 1440, 0.1, '#e8e3d8'], [240, 180, 0.9, '#d64541']]) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    poly(ctx, [[-70, 0], [-40, -22], [55, -18], [78, 0], [55, 18], [-40, 22]], col);
    ctx.fillStyle = '#274b63'; ctx.fillRect(-18, -13, 36, 26);
    ctx.restore();
  }
  // tyres stacks at corner exits
  for (const [x, y] of [[2180, 760], [420, 300], [1960, 1240], [260, 1080]]) {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i % 2 ? '#f4f1e8' : '#d64541';
      ctx.beginPath(); ctx.arc(x + i * 30 - 30, y, 17, 0, 7); ctx.fill();
      ctx.fillStyle = '#22262e'; ctx.beginPath(); ctx.arc(x + i * 30 - 30, y, 8, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
};
