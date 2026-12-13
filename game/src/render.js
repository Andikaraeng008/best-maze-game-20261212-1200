// Canvas rendering: a premium dusk-conservatory hedge maze wound by brass gears.
// Painted backdrop arches and lanterns, beveled stone slabs, clustered topiary
// hedges with real depth, a stone EXIT portal, a large lantern gardener, a
// parchment map that fills as you walk, and illustrated overlay cards.
// The static floor + hedges are cached offscreen; only light, trail, items,
// gates and the gardener redraw each frame, so big gardens stay smooth.
import { LEVELS, PHASE_NAMES, VIEW, formatClock } from './config.js';
import { cellKey, edgeKey, gearPhase, gateIsOpen } from './maze.js';
import { gearStatusText, mapFillPercent, objectiveText, runSummary } from './rules.js';

const ART = {};
for (const name of ['backdrop', 'gardener', 'portal']) {
  const img = new Image(); img.src = `art/${name}.webp`; ART[name] = img;
}
const artReady = (img) => img && img.complete && img.naturalWidth > 0;
export const BOARD = { x: 34, y: 118, size: 652 };
export const PANEL = { x: 716, y: 118, width: 530, height: 652 };
export const BUTTONS = [
  { id: 'wait', label: 'Wait  [Space]', x: 740, y: 618, w: 150, h: 46 },
  { id: 'lever', label: 'Lever  [E]', x: 902, y: 618, w: 150, h: 46 },
  { id: 'retry', label: 'Retry  [R]', x: 1064, y: 618, w: 150, h: 46 },
  { id: 'pause', label: 'Pause  [P]', x: 740, y: 676, w: 150, h: 46 },
  { id: 'mute', label: 'Sound  [M]', x: 902, y: 676, w: 150, h: 46 },
  { id: 'confirm', label: 'Next  [Enter]', x: 1064, y: 676, w: 150, h: 46 },
];
export function buttonAtPoint(x, y) {
  return BUTTONS.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) || null;
}
export function levelPillAtPoint(x, y) {
  for (let i = 0; i < LEVELS.length; i += 1) {
    const px = 740 + i * 68;
    if (x >= px && x <= px + 56 && y >= 548 && y <= 592) return i;
  }
  return -1;
}
export function cellAtPoint(run, x, y) {
  const cell = BOARD.size / run.maze.size;
  const cx = Math.floor((x - BOARD.x) / cell); const cy = Math.floor((y - BOARD.y) / cell);
  return cx >= 0 && cy >= 0 && cx < run.maze.size && cy < run.maze.size ? { x: cx, y: cy } : null;
}
function hash(x, y) { let h = (x * 374761393 + y * 668265263) >>> 0; h = (h ^ (h >> 13)) * 1274126177 >>> 0; return ((h ^ (h >> 16)) >>> 0) / 4294967296; }
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + rad, y); ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad); ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad); ctx.closePath();
}
function lin(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([t, c]) => g.addColorStop(t, c)); return g;
}
function glow(ctx, x, y, r, rgb, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`); g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
function shadow(ctx, blur, color, dy = 3) {
  ctx.shadowBlur = blur; ctx.shadowColor = color; ctx.shadowOffsetY = dy;
}
function noShadow(ctx) { ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; }
// Brass gear with beveled teeth, hub ring and rivets.
function drawGear(ctx, x, y, radius, angle, color, hole = '#10231f') {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.arc(radius * 0.08, radius * 0.14, radius * 1.18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color;
  for (let i = 0; i < 8; i += 1) {
    ctx.save(); ctx.rotate((i / 8) * Math.PI * 2);
    rr(ctx, -radius * 0.2, -radius * 1.3, radius * 0.4, radius * 0.58, radius * 0.14); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    rr(ctx, -radius * 0.2, -radius * 1.3, radius * 0.16, radius * 0.58, radius * 0.08); ctx.fill();
    ctx.fillStyle = color; ctx.restore();
  }
  const body = ctx.createRadialGradient(-radius * 0.35, -radius * 0.4, radius * 0.1, 0, 0, radius * 1.05);
  body.addColorStop(0, 'rgba(255,255,255,0.55)'); body.addColorStop(0.35, color); body.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = Math.max(1.5, radius * 0.07);
  ctx.beginPath(); ctx.arc(0, 0, radius * 0.72, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(Math.cos(a) * radius * 0.72, Math.sin(a) * radius * 0.72, radius * 0.07, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = hole; ctx.beginPath(); ctx.arc(0, 0, radius * 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = Math.max(1.2, radius * 0.05);
  ctx.beginPath(); ctx.arc(0, 0, radius * 0.4, Math.PI * 0.9, Math.PI * 1.7); ctx.stroke();
  ctx.restore();
}
function flower(ctx, x, y, r, petal, core = '#ffd34d') {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x, y + r * 0.7, r * 1.2, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const px = x + Math.cos(a) * r; const py = y + Math.sin(a) * r;
    const g = ctx.createRadialGradient(px - r * 0.3, py - r * 0.3, r * 0.1, px, py, r * 0.95);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, petal); g.addColorStop(1, petal);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, r * 0.82, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = core; ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(146,64,14,0.8)';
  ctx.beginPath(); ctx.arc(x, y, r * 0.28, 0, Math.PI * 2); ctx.fill();
}
const PETALS = ['#ff7fa5', '#c084fc', '#ffb14d', '#fff3f6', '#ff6b6b', '#7dd3fc'];
function leafBall(ctx, x, y, r, seed) {
  const tones = ['#0a3d24', '#115c34', '#177245', '#24965a', '#35b06e'];
  const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.15, x, y, r * 1.15);
  g.addColorStop(0, '#6fce8f'); g.addColorStop(0.45, tones[2 + Math.floor(seed * 2) % 3]); g.addColorStop(1, tones[0]);
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(190,242,200,0.5)';
  for (let i = 0; i < 3; i += 1) {
    const a = hash(x + i * 13, y - i * 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * r * 0.45, y - r * 0.3 + Math.sin(a) * r * 0.3, r * 0.22, r * 0.1, a, 0, Math.PI * 2);
    ctx.fill();
  }
}
function hangingLantern(ctx, x, y, scale, time, i) {
  const sway = Math.sin(time * 0.9 + i * 1.7) * 4;
  ctx.strokeStyle = 'rgba(232,179,75,0.5)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + sway * 0.4, y * 0.6, x + sway, y); ctx.stroke();
  glow(ctx, x + sway, y + 14 * scale, 52 * scale, '255,190,90', 0.4);
  ctx.fillStyle = '#7c4a12'; rr(ctx, x + sway - 11 * scale, y, 22 * scale, 7 * scale, 3); ctx.fill();
  ctx.fillStyle = lin(ctx, x, y, x, y + 30 * scale, [[0, '#fff3b0'], [1, '#f59e0b']]);
  rr(ctx, x + sway - 9 * scale, y + 6 * scale, 18 * scale, 24 * scale, 6 * scale); ctx.fill();
  ctx.strokeStyle = '#92400e'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = '#b45309'; rr(ctx, x + sway - 11 * scale, y + 29 * scale, 22 * scale, 6 * scale, 3); ctx.fill();
}
function drawBackdrop(ctx, run, anim) {
  ctx.fillStyle = lin(ctx, 0, 0, 0, VIEW.height, [[0, '#0e2f2b'], [0.4, '#0a2426'], [0.75, '#101a33'], [1, '#1b1533']]);
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (artReady(ART.backdrop)) {
    ctx.drawImage(ART.backdrop, 0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = 'rgba(6,24,26,0.26)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const shade = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    shade.addColorStop(0, 'rgba(4,18,22,0.35)'); shade.addColorStop(0.5, 'rgba(4,18,22,0)');
    shade.addColorStop(1, 'rgba(8,10,30,0.45)');
    ctx.fillStyle = shade; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  glow(ctx, 240, 40, 460, '255,183,77', 0.15);
  glow(ctx, 1130, 730, 500, '124,58,237', 0.16);
  glow(ctx, 640, 820, 560, '45,212,191', 0.09);
  // conservatory glass arches, barely-there silhouettes
  ctx.strokeStyle = 'rgba(167,243,208,0.10)'; ctx.lineWidth = 3;
  for (let i = 0; i < 5; i += 1) {
    const ax = 90 + i * 280;
    ctx.beginPath(); ctx.moveTo(ax - 110, VIEW.height);
    ctx.lineTo(ax - 110, 240); ctx.arc(ax, 240, 110, Math.PI, 0);
    ctx.lineTo(ax + 110, VIEW.height); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ax, 130); ctx.lineTo(ax, VIEW.height); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(232,179,75,0.12)'; ctx.lineWidth = 2;
  [150, 235, 330].forEach((r) => { ctx.beginPath(); ctx.arc(1200, -50, r, 0, Math.PI * 2); ctx.stroke(); });
  drawGear(ctx, 1246, 40, 32, anim.time * 0.22 + run.steps * 0.2, 'rgba(232,179,75,0.38)', '#0e2b28');
  drawGear(ctx, -24, 770, 62, anim.time * 0.1, 'rgba(87,230,169,0.12)', '#14102c');
  drawGear(ctx, 1300, 480, 50, -anim.time * 0.09, 'rgba(232,179,75,0.10)', '#10182e');
  // fireflies
  for (let i = 0; i < 64; i += 1) {
    const x = hash(i, 7) * VIEW.width; const y = hash(3, i) * VIEW.height;
    const tw = 0.2 + 0.55 * Math.abs(Math.sin(anim.time * 1.4 + i * 1.7));
    ctx.fillStyle = i % 3 ? `rgba(255,236,170,${tw})` : `rgba(167,243,208,${tw})`;
    ctx.beginPath(); ctx.arc(x, y, i % 5 ? 1.5 : 2.4, 0, Math.PI * 2); ctx.fill();
  }
  // corner vines
  ctx.strokeStyle = 'rgba(46,139,74,0.55)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  [[0, 0, 1, 1], [VIEW.width, 0, -1, 1]].forEach(([ox, oy, dx]) => {
    ctx.beginPath(); ctx.moveTo(ox, oy);
    ctx.quadraticCurveTo(ox + dx * 90, oy + 30, ox + dx * 130, oy + 110); ctx.stroke();
    for (let i = 0; i < 6; i += 1) {
      const t = i / 5; const vx = ox + dx * (20 + t * 105); const vy = oy + 12 + t * 92;
      leafBall(ctx, vx, vy, 9 - t * 3, hash(i, ox));
      if (i % 2 === 0) flower(ctx, vx + dx * 8, vy + 6, 4.5, PETALS[i % PETALS.length]);
    }
  });
}
function drawHud(ctx, run, anim) {
  drawBackdrop(ctx, run, anim);
  drawGear(ctx, 54, 42, 22, anim.time * 0.55, '#e8b34b', '#0e2f2b');
  const titleGrad = lin(ctx, 88, 16, 480, 66, [[0, '#fff7dd'], [0.5, '#ffd34d'], [1, '#ff9d5c']]);
  ctx.fillStyle = titleGrad; ctx.font = 'bold 44px Georgia, "Times New Roman", serif'; ctx.textBaseline = 'middle';
  shadow(ctx, 8, 'rgba(0,0,0,0.55)', 3);
  ctx.fillText('Clockwork Garden', 88, 40);
  noShadow(ctx);
  ctx.fillStyle = 'rgba(8,32,29,0.78)'; rr(ctx, 34, 68, 614, 34, 17); ctx.fill();
  ctx.strokeStyle = 'rgba(232,179,75,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.font = '600 16.5px system-ui, sans-serif'; ctx.fillStyle = '#e6f2dc';
  ctx.fillText('Gear gates turn every 4 steps — time your route, find the key, escape.', 54, 86);
  const phase = gearPhase(run.steps, run.shift);
  const chips = [
    ['GARDEN', `${run.levelIndex + 1}/7 · ${LEVELS[run.levelIndex].name.replace(/^The /, '')}`, '#57e6a9'],
    ['TIME', formatClock(run.seconds), '#7dd3fc'],
    ['STEPS / PAR', `${run.steps} / ${run.maze.par}`, '#ffb14d'],
    ['KEY', run.hasKey ? 'YES ✓' : 'not yet', '#ffd34d'],
    ['STAR SEEDS', `${run.starsTaken.size}/${run.maze.stars.length}`, '#ff7fa5'],
    ['PHASE', PHASE_NAMES[phase], '#c084fc'],
  ];
  chips.forEach(([label, value, accent], i) => {
    const x = 716 + (i % 3) * 178; const y = 12 + Math.floor(i / 3) * 50;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, x + 2, y + 4, 166, 44, 13); ctx.fill();
    ctx.fillStyle = lin(ctx, x, y, x, y + 44, [[0, '#1d5443'], [1, '#0e2f33']]);
    rr(ctx, x, y, 166, 44, 13); ctx.fill();
    ctx.strokeStyle = 'rgba(232,179,75,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.10)'; rr(ctx, x + 4, y + 3, 158, 15, 8); ctx.fill();
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(x + 16, y + 14, 4, 0, Math.PI * 2); ctx.fill();
    ctx.font = 'bold 11px system-ui, sans-serif'; ctx.fillText(label, x + 26, y + 14);
    ctx.font = `bold ${String(value).length > 17 ? 13 : String(value).length > 14 ? 14.5 : 19}px system-ui, sans-serif`;
    ctx.fillStyle = '#fff7dd'; ctx.fillText(String(value), x + 14, y + 33);
  });
}
function labelPill(ctx, text, cx, cy, cell, bg, fg) {
  ctx.font = `bold ${clamp(cell * 0.32, 11.5, 16)}px system-ui, sans-serif`;
  const w = ctx.measureText(text).width + 20; const h = clamp(cell * 0.5, 20, 27);
  const x = clamp(cx - w / 2, BOARD.x + 5, BOARD.x + BOARD.size - w - 5);
  const y = clamp(cy - h / 2, BOARD.y + 5, BOARD.y + BOARD.size - h - 5);
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; rr(ctx, x + 2, y + 3, w, h, h / 2); ctx.fill();
  ctx.fillStyle = bg; rr(ctx, x, y, w, h, h / 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.fillText(text, x + w / 2, y + h / 2 + 1); ctx.textAlign = 'left';
}
// ---- static board layer (floor + hedges), cached per maze ----
let boardCache = { maze: null, canvas: null };
function paintFloor(ctx, maze, cell) {
  // deep moss grout under the stone slabs
  ctx.fillStyle = lin(ctx, 0, 0, 0, BOARD.size, [[0, '#17452e'], [1, '#0d2f1f']]);
  ctx.fillRect(0, 0, BOARD.size, BOARD.size);
  for (let y = 0; y < maze.size; y += 1) for (let x = 0; x < maze.size; x += 1) {
    const px = x * cell; const py = y * cell; const v = hash(x * 3, y * 5);
    const inset = Math.max(1.5, cell * 0.045);
    // slab shadow, body, bevel light
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    rr(ctx, px + inset, py + inset + cell * 0.05, cell - inset * 2, cell - inset * 2, cell * 0.14); ctx.fill();
    const warm = (x + y) % 2 === 0;
    ctx.fillStyle = lin(ctx, px, py, px + cell, py + cell, warm
      ? [[0, `rgb(${216 + v * 12},${170 + v * 10},${106 + v * 10})`], [1, `rgb(${190 + v * 10},${142 + v * 10},${84 + v * 10})`]]
      : [[0, `rgb(${206 + v * 12},${160 + v * 10},${98 + v * 10})`], [1, `rgb(${180 + v * 10},${134 + v * 10},${78 + v * 10})`]]);
    rr(ctx, px + inset, py + inset, cell - inset * 2, cell - inset * 2, cell * 0.14); ctx.fill();
    ctx.strokeStyle = 'rgba(255,252,235,0.65)'; ctx.lineWidth = Math.max(1.2, cell * 0.035);
    ctx.beginPath(); ctx.moveTo(px + cell * 0.16, py + inset + 1.5); ctx.lineTo(px + cell * 0.84, py + inset + 1.5); ctx.stroke();
    ctx.strokeStyle = 'rgba(120,84,32,0.35)';
    ctx.beginPath(); ctx.moveTo(px + cell * 0.16, py + cell - inset - 1.5); ctx.lineTo(px + cell * 0.84, py + cell - inset - 1.5); ctx.stroke();
    // diamond inlay on some slabs, speckles on all
    if (v > 0.62) {
      ctx.save(); ctx.translate(px + cell / 2, py + cell / 2); ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = 'rgba(154,107,31,0.4)'; ctx.lineWidth = Math.max(1.2, cell * 0.04);
      const d = cell * 0.2; ctx.strokeRect(-d, -d, d * 2, d * 2); ctx.restore();
    }
    ctx.fillStyle = 'rgba(120,84,32,0.28)';
    for (let s = 0; s < 3; s += 1) {
      ctx.beginPath();
      ctx.arc(px + cell * (0.2 + hash(x * 9 + s, y) * 0.6), py + cell * (0.2 + hash(x, y * 9 + s) * 0.6),
        Math.max(0.9, cell * 0.022), 0, Math.PI * 2); ctx.fill();
    }
    // moss in a corner + grass tufts + occasional flower medallion
    const h = hash(x, y);
    if (h > 0.45) {
      ctx.fillStyle = 'rgba(46,139,74,0.5)';
      ctx.beginPath(); ctx.ellipse(px + cell * 0.16, py + cell * 0.86, cell * 0.17, cell * 0.09, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(34,120,64,0.9)'; ctx.lineWidth = Math.max(1.6, cell * 0.045); ctx.lineCap = 'round';
      const gx = px + cell * (0.14 + hash(y, x) * 0.7); const gy = py + cell * 0.94;
      [-0.1, 0, 0.1].forEach((o) => {
        ctx.beginPath(); ctx.moveTo(gx, gy);
        ctx.quadraticCurveTo(gx + o * cell, gy - cell * 0.17, gx + o * cell * 1.8, gy - cell * 0.28); ctx.stroke();
      });
    }
    if (h > 0.82) {
      const fx = px + cell * (0.24 + hash(y * 9, x) * 0.52); const fy = py + cell * (0.24 + hash(x, y * 9) * 0.45);
      flower(ctx, fx, fy, clamp(cell * 0.11, 3.2, 6.5), PETALS[Math.floor(hash(x * 7, y * 7) * PETALS.length)]);
      flower(ctx, fx + cell * 0.26, fy + cell * 0.2, clamp(cell * 0.085, 2.6, 5), PETALS[Math.floor(hash(y, x * 3) * PETALS.length)]);
      leafBall(ctx, fx - cell * 0.16, fy + cell * 0.16, clamp(cell * 0.13, 3.5, 7), h);
    }
  }
}
function paintHedges(ctx, maze, cell) {
  const segments = [];
  for (let y = 0; y < maze.size; y += 1) for (let x = 0; x < maze.size; x += 1) {
    if (x + 1 < maze.size && maze.walls.has(edgeKey(x, y, x + 1, y))) segments.push([(x + 1) * cell, y * cell, (x + 1) * cell, (y + 1) * cell]);
    if (y + 1 < maze.size && maze.walls.has(edgeKey(x, y, x, y + 1))) segments.push([x * cell, (y + 1) * cell, (x + 1) * cell, (y + 1) * cell]);
  }
  ctx.lineCap = 'round';
  // cast shadow, then deep body, then sunlit core
  const passes = [
    ['rgba(30,20,8,0.45)', Math.max(11, cell * 0.44), cell * 0.07, cell * 0.1],
    ['#07291a', Math.max(11, cell * 0.44), 0, 0],
    ['#0d4a2a', Math.max(9.5, cell * 0.38), 0, -cell * 0.03],
    ['#177245', Math.max(7, cell * 0.29), 0, -cell * 0.07],
  ];
  passes.forEach(([style, width, ox, oy]) => {
    ctx.strokeStyle = style; ctx.lineWidth = width; ctx.beginPath();
    segments.forEach(([x1, y1, x2, y2]) => { ctx.moveTo(x1 + ox, y1 + oy); ctx.lineTo(x2 + ox, y2 + oy); });
    ctx.stroke();
  });
  // clustered topiary leaves along every hedge + junction balls
  const junctions = new Set();
  segments.forEach(([x1, y1, x2, y2]) => {
    junctions.add(`${x1},${y1}`); junctions.add(`${x2},${y2}`);
    const n = Math.max(5, Math.round(cell / 5));
    for (let i = 0; i <= n; i += 1) {
      const t = i / n; const hx = x1 + (x2 - x1) * t; const hy = y1 + (y2 - y1) * t;
      const hv = hash(Math.round(hx * 2), Math.round(hy * 2));
      leafBall(ctx, hx + (hv - 0.5) * cell * 0.14, hy - cell * 0.06 + (hash(hy, hx) - 0.5) * cell * 0.1,
        Math.max(5, cell * (0.19 + hv * 0.09)), hv);
      if (hv > 0.86) flower(ctx, hx, hy - cell * 0.13, clamp(cell * 0.075, 2.4, 4.8), PETALS[Math.floor(hv * 41) % PETALS.length]);
    }
  });
  junctions.forEach((key) => {
    const [jx, jy] = key.split(',').map(Number);
    leafBall(ctx, jx, jy - cell * 0.05, Math.max(5.5, cell * 0.22), hash(jx, jy));
  });
  // rim light along hedge tops
  ctx.strokeStyle = 'rgba(205,250,215,0.4)'; ctx.lineWidth = Math.max(1.6, cell * 0.05); ctx.beginPath();
  segments.forEach(([x1, y1, x2, y2]) => { ctx.moveTo(x1, y1 - cell * 0.15); ctx.lineTo(x2, y2 - cell * 0.15); });
  ctx.stroke();
  // outer hedge frame
  ctx.strokeStyle = '#0c3d24'; ctx.lineWidth = Math.max(12, cell * 0.42);
  ctx.strokeRect(0, 0, BOARD.size, BOARD.size);
  ctx.strokeStyle = '#1e7a45'; ctx.lineWidth = Math.max(8, cell * 0.28);
  ctx.strokeRect(0, -cell * 0.04, BOARD.size, BOARD.size);
  for (let i = 0; i <= maze.size * 2; i += 1) {
    const t = (i / (maze.size * 2)) * BOARD.size; const hv = hash(i, 31);
    leafBall(ctx, t, 0, Math.max(5, cell * 0.17), hv);
    leafBall(ctx, t, BOARD.size, Math.max(5, cell * 0.17), hash(i, 47));
    leafBall(ctx, 0, t, Math.max(5, cell * 0.17), hash(53, i));
    leafBall(ctx, BOARD.size, t, Math.max(5, cell * 0.17), hash(59, i));
    if (hv > 0.9) flower(ctx, t, -cell * 0.05, clamp(cell * 0.08, 2.6, 5), PETALS[i % PETALS.length]);
  }
}
function boardLayer(maze, cell) {
  if (boardCache.maze === maze && boardCache.canvas) return boardCache.canvas;
  const canvas = document.createElement('canvas');
  canvas.width = BOARD.size; canvas.height = BOARD.size;
  const c = canvas.getContext('2d');
  paintFloor(c, maze, cell);
  paintHedges(c, maze, cell);
  boardCache = { maze, canvas };
  return canvas;
}
function drawMaze(ctx, run, anim) {
  const { maze } = run; const cell = BOARD.size / maze.size;
  // timber-and-brass frame
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, BOARD.x - 12, BOARD.y - 2, BOARD.size + 24, BOARD.size + 24, 24); ctx.fill();
  ctx.fillStyle = lin(ctx, BOARD.x, BOARD.y - 14, BOARD.x, BOARD.y + BOARD.size + 14,
    [[0, '#9a6a35'], [0.45, '#6b4423'], [1, '#3f2712']]);
  rr(ctx, BOARD.x - 14, BOARD.y - 14, BOARD.size + 28, BOARD.size + 28, 24); ctx.fill();
  ctx.strokeStyle = '#e8b34b'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,243,200,0.35)'; ctx.lineWidth = 1.2;
  rr(ctx, BOARD.x - 8, BOARD.y - 8, BOARD.size + 16, BOARD.size + 16, 19); ctx.stroke();
  // brass rivets on the frame
  ctx.fillStyle = '#f2c14e';
  for (let i = 0; i < 9; i += 1) {
    const t = BOARD.x + (i / 8) * BOARD.size;
    [BOARD.y - 9, BOARD.y + BOARD.size + 9].forEach((ry) => {
      ctx.beginPath(); ctx.arc(t, ry, 3, 0, Math.PI * 2); ctx.fill();
    });
    const u = BOARD.y + (i / 8) * BOARD.size;
    [BOARD.x - 9, BOARD.x + BOARD.size + 9].forEach((rx) => {
      ctx.beginPath(); ctx.arc(rx, u, 3, 0, Math.PI * 2); ctx.fill();
    });
  }
  ctx.save();
  rr(ctx, BOARD.x, BOARD.y, BOARD.size, BOARD.size, 12); ctx.clip();
  ctx.drawImage(boardLayer(maze, cell), BOARD.x, BOARD.y);
  // explored cells glow gold (inset, so hedges stay crisp)
  ctx.fillStyle = 'rgba(255,190,64,0.30)';
  run.explored.forEach((key) => {
    const [ex, ey] = key.split(',').map(Number);
    rr(ctx, BOARD.x + ex * cell + cell * 0.14, BOARD.y + ey * cell + cell * 0.14, cell * 0.72, cell * 0.72, cell * 0.16);
    ctx.fill();
  });
  // walked trail: amber ribbon with glowing beads
  if (run.trail.length > 1) {
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const path = () => {
      ctx.beginPath();
      run.trail.forEach((p, i) => {
        const px = BOARD.x + (p.x + 0.5) * cell; const py = BOARD.y + (p.y + 0.5) * cell;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      });
    };
    ctx.strokeStyle = 'rgba(255,170,40,0.32)'; ctx.lineWidth = Math.max(9, cell * 0.4); path(); ctx.stroke();
    ctx.strokeStyle = 'rgba(180,105,20,0.9)'; ctx.lineWidth = Math.max(3.5, cell * 0.16); path(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,236,170,0.95)'; ctx.lineWidth = Math.max(1.6, cell * 0.06); path(); ctx.stroke();
  }
  const centre = (c) => [BOARD.x + (c.x + 0.5) * cell, BOARD.y + (c.y + 0.5) * cell];
  const pulse = 0.5 + 0.5 * Math.sin(anim.time * 3);
  // START medallion
  const [rawSx, rawSy] = centre(maze.start);
  const sx = clamp(rawSx, BOARD.x + cell * 0.58, BOARD.x + BOARD.size - cell * 0.58);
  const sy = clamp(rawSy, BOARD.y + cell * 0.58, BOARD.y + BOARD.size - cell * 0.58);
  glow(ctx, sx, sy, cell * 1.05, '125,211,252', 0.4);
  ctx.fillStyle = lin(ctx, sx, sy - cell * 0.4, sx, sy + cell * 0.4, [[0, '#60a5fa'], [1, '#1d4ed8']]);
  ctx.beginPath(); ctx.arc(sx, sy, cell * 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#dbeafe'; ctx.lineWidth = Math.max(2.5, cell * 0.07); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.beginPath();
  ctx.moveTo(sx + cell * 0.18, sy); ctx.lineTo(sx - cell * 0.13, sy - cell * 0.19); ctx.lineTo(sx - cell * 0.13, sy + cell * 0.19);
  ctx.closePath(); ctx.fill();
  labelPill(ctx, 'START', sx, sy + cell * 0.62, cell, '#1d4ed8', '#ffffff');
  drawExit(ctx, run, anim, cell * 1.14, pulse);
  if (!run.hasKey) drawKey(ctx, run, anim, cell * 1.12, pulse);
  // star seeds: glowing crystals
  maze.stars.forEach((star, i) => {
    if (run.starsTaken.has(i)) return;
    const [px, py] = centre(star); const r = cell * (0.3 + 0.045 * Math.sin(anim.time * 3 + i * 1.3));
    glow(ctx, px, py, cell * 0.9, '255,177,77', 0.55);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(px, py + r * 0.95, r * 0.8, r * 0.28, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = lin(ctx, px, py - r, px, py + r, [[0, '#fff3c4'], [0.55, '#ffd34d'], [1, '#f59e0b']]);
    ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.8; ctx.beginPath();
    for (let k = 0; k < 10; k += 1) {
      const a = -Math.PI / 2 + k * Math.PI / 5; const rr2 = k % 2 ? r * 0.48 : r;
      const vx = px + Math.cos(a) * rr2; const vy = py + Math.sin(a) * rr2;
      if (k === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fffbeb'; ctx.beginPath(); ctx.arc(px - r * 0.18, py - r * 0.3, r * 0.14, 0, Math.PI * 2); ctx.fill();
  });
  // brass lever machines
  maze.levers.forEach((lever) => {
    const [px, py] = centre(lever);
    glow(ctx, px + cell * 0.26, py - cell * 0.34, cell * 0.62, '255,107,107', 0.45);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(px, py + cell * 0.42, cell * 0.42, cell * 0.13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = lin(ctx, px, py + cell * 0.05, px, py + cell * 0.44, [[0, '#c98a2d'], [1, '#713f12']]);
    rr(ctx, px - cell * 0.38, py + cell * 0.08, cell * 0.76, cell * 0.34, cell * 0.1); ctx.fill();
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = Math.max(2, cell * 0.05); ctx.stroke();
    drawGear(ctx, px - cell * 0.18, py + cell * 0.25, cell * 0.13, anim.time * 1.2, '#f2c14e', '#713f12');
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = Math.max(4, cell * 0.12); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px + cell * 0.05, py + cell * 0.12); ctx.lineTo(px + cell * 0.27, py - cell * 0.3); ctx.stroke();
    const knob = ctx.createRadialGradient(px + cell * 0.2, py - cell * 0.38, 1, px + cell * 0.28, py - cell * 0.32, cell * 0.2);
    knob.addColorStop(0, '#fecaca'); knob.addColorStop(0.5, '#ef4444'); knob.addColorStop(1, '#991b1b');
    ctx.fillStyle = knob; ctx.beginPath(); ctx.arc(px + cell * 0.28, py - cell * 0.32, cell * 0.17, 0, Math.PI * 2); ctx.fill();
  });
  // one-way vine arrows
  maze.oneWay.forEach((vine) => {
    const [fx, fy] = centre(vine.from); const [tx, ty] = centre(vine.to);
    const mx = (fx + tx) / 2; const my = (fy + ty) / 2;
    const a = Math.atan2(ty - fy, tx - fx);
    glow(ctx, mx, my, cell * 0.68, '192,132,252', 0.5);
    ctx.save(); ctx.translate(mx, my); ctx.rotate(a);
    ctx.fillStyle = lin(ctx, -cell * 0.25, 0, cell * 0.35, 0, [[0, '#a855f7'], [1, '#6d28d9']]);
    ctx.strokeStyle = '#ede9fe'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cell * 0.36, 0); ctx.lineTo(-cell * 0.05, -cell * 0.27); ctx.lineTo(-cell * 0.22, 0);
    ctx.lineTo(-cell * 0.05, cell * 0.27); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    leafBall(ctx, mx - Math.cos(a) * cell * 0.3, my - Math.sin(a) * cell * 0.3, cell * 0.13, hash(mx, my));
  });
  // gear gates in stone rings
  maze.gates.forEach((gate) => {
    const mx = BOARD.x + ((gate.ax + gate.bx) / 2 + 0.5) * cell;
    const my = BOARD.y + ((gate.ay + gate.by) / 2 + 0.5) * cell;
    const open = gateIsOpen(gate, run.steps, run.shift);
    glow(ctx, mx, my, cell * 0.95, open ? '87,230,169' : '255,107,107', 0.55);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(mx, my + cell * 0.48, cell * 0.46, cell * 0.14, 0, 0, Math.PI * 2); ctx.fill();
    const ring = ctx.createRadialGradient(mx - cell * 0.15, my - cell * 0.2, cell * 0.1, mx, my, cell * 0.55);
    ring.addColorStop(0, '#3d5a4c'); ring.addColorStop(0.75, '#1c332a'); ring.addColorStop(1, '#0f2019');
    ctx.fillStyle = ring; ctx.beginPath(); ctx.arc(mx, my, cell * 0.5, 0, Math.PI * 2); ctx.fill();
    drawGear(ctx, mx, my, cell * 0.34, anim.time * (open ? 1.1 : 0.16) + gate.closedPhase,
      open ? '#f2c14e' : '#a97c46', '#14201c');
    ctx.strokeStyle = open ? '#34d399' : '#f87171'; ctx.lineWidth = Math.max(4, cell * 0.11);
    ctx.beginPath(); ctx.arc(mx, my, cell * 0.5, 0, Math.PI * 2); ctx.stroke();
    if (!open) {
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = Math.max(4, cell * 0.12); ctx.lineCap = 'round';
      const vertical = gate.ax !== gate.bx;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        if (vertical) { ctx.moveTo(mx + i * cell * 0.18, my - cell * 0.46); ctx.lineTo(mx + i * cell * 0.18, my + cell * 0.46); }
        else { ctx.moveTo(mx - cell * 0.46, my + i * cell * 0.18); ctx.lineTo(mx + cell * 0.46, my + i * cell * 0.18); }
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#ecfdf5'; ctx.font = `bold ${clamp(cell * 0.36, 13, 19)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.fillText('✓', mx, my + 1); ctx.textAlign = 'left';
    }
  });
  drawGardener(ctx, BOARD.x + (anim.playerX + 0.5) * cell, BOARD.y + (anim.playerY + 0.5) * cell,
    Math.max(cell * 1.5, 56), run.facing, anim.time);
  // phase tint + vignette + soft top light
  const tints = ['rgba(255,190,90,0.06)', 'rgba(255,240,180,0.02)', 'rgba(255,110,70,0.10)', 'rgba(50,50,170,0.15)'];
  ctx.fillStyle = tints[gearPhase(run.steps, run.shift)];
  ctx.fillRect(BOARD.x, BOARD.y, BOARD.size, BOARD.size);
  const vig = ctx.createRadialGradient(BOARD.x + BOARD.size / 2, BOARD.y + BOARD.size / 2, BOARD.size * 0.42,
    BOARD.x + BOARD.size / 2, BOARD.y + BOARD.size / 2, BOARD.size * 0.78);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(6,20,16,0.34)');
  ctx.fillStyle = vig; ctx.fillRect(BOARD.x, BOARD.y, BOARD.size, BOARD.size);
  glow(ctx, BOARD.x + BOARD.size * 0.22, BOARD.y + BOARD.size * 0.1, BOARD.size * 0.55, '255,196,100', 0.13);
  glow(ctx, BOARD.x + BOARD.size * 0.85, BOARD.y + BOARD.size * 0.9, BOARD.size * 0.5, '124,58,237', 0.10);
  for (let i = 0; i < 42; i += 1) {
    const fx = BOARD.x + hash(i, 91) * BOARD.size;
    const fy = BOARD.y + hash(97, i) * BOARD.size + Math.sin(anim.time * 1.3 + i * 2.1) * 5;
    const tw = 0.15 + 0.6 * Math.abs(Math.sin(anim.time * 1.7 + i * 1.9));
    ctx.fillStyle = `rgba(255,236,170,${tw})`;
    ctx.beginPath(); ctx.arc(fx, fy, i % 4 ? 1.6 : 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  drawGear(ctx, BOARD.x - 12, BOARD.y - 12, 18, anim.time * 0.5, '#e8b34b', '#4a2e18');
  drawGear(ctx, BOARD.x + BOARD.size + 12, BOARD.y - 12, 18, -anim.time * 0.5, '#57e6a9', '#4a2e18');
  drawGear(ctx, BOARD.x - 12, BOARD.y + BOARD.size + 12, 18, -anim.time * 0.5, '#57e6a9', '#4a2e18');
  drawGear(ctx, BOARD.x + BOARD.size + 12, BOARD.y + BOARD.size + 12, 18, anim.time * 0.5, '#e8b34b', '#4a2e18');
}
function drawExit(ctx, run, anim, cell, pulse) {
  const ex = clamp(BOARD.x + (run.maze.exit.x + 0.5) * (cell / 1.14), BOARD.x + cell * 0.62, BOARD.x + BOARD.size - cell * 0.62);
  const ey = clamp(BOARD.y + (run.maze.exit.y + 0.5) * (cell / 1.14), BOARD.y + cell * 0.98, BOARD.y + BOARD.size - cell * 0.8);
  glow(ctx, ex, ey, cell * (1.5 + pulse * 0.3), '87,230,169', 0.6);
  if (artReady(ART.portal)) {
    const ph = cell * 2.6; const pw = ph * (ART.portal.naturalWidth / ART.portal.naturalHeight);
    const px = clamp(ex, BOARD.x + pw / 2 + 2, BOARD.x + BOARD.size - pw / 2 - 2);
    const py = clamp(ey + cell * 0.55, BOARD.y + ph + 2, BOARD.y + BOARD.size - 2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(px, py - 2, pw * 0.42, cell * 0.16, 0, 0, Math.PI * 2); ctx.fill();
    glow(ctx, px, py - ph * 0.45, ph * 0.62, '255,214,120', 0.35 + pulse * 0.15);
    ctx.drawImage(ART.portal, px - pw / 2, py - ph, pw, ph);
    if (!run.hasKey) {
      ctx.fillStyle = lin(ctx, px, py - cell * 0.5, px, py - cell * 0.05, [[0, '#b45309'], [1, '#78350f']]);
      rr(ctx, px - cell * 0.21, py - cell * 0.42, cell * 0.42, cell * 0.36, 6); ctx.fill();
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = Math.max(3, cell * 0.08);
      ctx.beginPath(); ctx.arc(px, py - cell * 0.42, cell * 0.15, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#fff7dd'; ctx.beginPath(); ctx.arc(px, py - cell * 0.27, cell * 0.065, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(px - cell * 0.028, py - cell * 0.27, cell * 0.056, cell * 0.11);
    }
    labelPill(ctx, run.hasKey ? 'EXIT OPEN' : 'EXIT', px, py - ph - cell * 0.18, cell, '#047857', '#ecfdf5');
    return;
  }
  // light rays
  ctx.save(); ctx.translate(ex, ey); ctx.rotate(anim.time * 0.3);
  ctx.fillStyle = 'rgba(255,243,180,0.4)';
  for (let i = 0; i < 8; i += 1) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath(); ctx.moveTo(0, -cell * 0.42); ctx.lineTo(cell * 0.1, -cell * 0.78); ctx.lineTo(-cell * 0.1, -cell * 0.78);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // stone steps + columns + arch
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(ex, ey + cell * 0.52, cell * 0.55, cell * 0.15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = lin(ctx, ex, ey + cell * 0.3, ex, ey + cell * 0.56, [[0, '#d6c9a8'], [1, '#a08c62']]);
  rr(ctx, ex - cell * 0.52, ey + cell * 0.4, cell * 1.04, cell * 0.16, 4); ctx.fill();
  rr(ctx, ex - cell * 0.42, ey + cell * 0.28, cell * 0.84, cell * 0.14, 4); ctx.fill();
  [-1, 1].forEach((side) => {
    const cx = ex + side * cell * 0.42;
    ctx.fillStyle = lin(ctx, cx - cell * 0.11, ey, cx + cell * 0.11, ey, [[0, '#e8dcc0'], [0.5, '#cbbd97'], [1, '#96835c']]);
    rr(ctx, cx - cell * 0.11, ey - cell * 0.34, cell * 0.22, cell * 0.68, 5); ctx.fill();
    ctx.fillStyle = '#e8b34b'; rr(ctx, cx - cell * 0.15, ey - cell * 0.42, cell * 0.3, cell * 0.12, 4); ctx.fill();
    rr(ctx, cx - cell * 0.15, ey + cell * 0.3, cell * 0.3, cell * 0.1, 4); ctx.fill();
    leafBall(ctx, cx, ey - cell * 0.48, cell * 0.16, side);
    flower(ctx, cx + side * cell * 0.1, ey - cell * 0.2, clamp(cell * 0.1, 3, 6), side < 0 ? '#ff7fa5' : '#c084fc');
  });
  // glowing portal with swirl
  const portal = ctx.createRadialGradient(ex, ey - cell * 0.05, cell * 0.05, ex, ey, cell * 0.62);
  portal.addColorStop(0, '#ecfdf5'); portal.addColorStop(0.45, '#6ee7b7'); portal.addColorStop(1, '#047857');
  ctx.fillStyle = portal;
  ctx.beginPath(); ctx.arc(ex, ey - cell * 0.08, cell * 0.36, Math.PI, 0);
  ctx.lineTo(ex + cell * 0.36, ey + cell * 0.34); ctx.lineTo(ex - cell * 0.36, ey + cell * 0.34);
  ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(ex, ey - cell * 0.08, cell * 0.36, Math.PI, 0);
  ctx.lineTo(ex + cell * 0.36, ey + cell * 0.34); ctx.lineTo(ex - cell * 0.36, ey + cell * 0.34);
  ctx.closePath(); ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = Math.max(2, cell * 0.05);
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    ctx.arc(ex, ey + cell * 0.05, cell * (0.13 + i * 0.1), anim.time * 1.6 + i * 2.1, anim.time * 1.6 + i * 2.1 + Math.PI * 1.25);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#065f46'; ctx.lineWidth = Math.max(3, cell * 0.08);
  ctx.beginPath(); ctx.arc(ex, ey - cell * 0.08, cell * 0.44, Math.PI, 0); ctx.stroke();
  drawGear(ctx, ex, ey - cell * 0.56, cell * 0.17, anim.time * 0.9, '#e8b34b', '#065f46');
  if (!run.hasKey) {
    ctx.fillStyle = lin(ctx, ex, ey, ex, ey + cell * 0.34, [[0, '#b45309'], [1, '#78350f']]);
    rr(ctx, ex - cell * 0.19, ey + cell * 0.04, cell * 0.38, cell * 0.32, 5); ctx.fill();
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = Math.max(3, cell * 0.08);
    ctx.beginPath(); ctx.arc(ex, ey + cell * 0.05, cell * 0.14, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#fff7dd'; ctx.beginPath(); ctx.arc(ex, ey + cell * 0.18, cell * 0.06, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(ex - cell * 0.025, ey + cell * 0.18, cell * 0.05, cell * 0.1);
  }
  labelPill(ctx, run.hasKey ? 'EXIT OPEN' : 'EXIT', ex, ey - cell * 0.82, cell, '#047857', '#ecfdf5');
}
function drawKey(ctx, run, anim, cell, pulse) {
  const kx = clamp(BOARD.x + (run.maze.key.x + 0.5) * (cell / 1.12), BOARD.x + cell * 0.62, BOARD.x + BOARD.size - cell * 0.62);
  const ky = clamp(BOARD.y + (run.maze.key.y + 0.5) * (cell / 1.12), BOARD.y + cell * 0.98, BOARD.y + BOARD.size - cell * 0.8);
  glow(ctx, kx, ky, cell * (1.2 + pulse * 0.25), '255,211,77', 0.65);
  // pedestal ring
  ctx.strokeStyle = 'rgba(180,105,20,0.85)'; ctx.lineWidth = Math.max(3, cell * 0.08);
  ctx.beginPath(); ctx.ellipse(kx, ky + cell * 0.4, cell * 0.42, cell * 0.15, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,211,77,0.9)'; ctx.lineWidth = Math.max(1.8, cell * 0.045);
  ctx.beginPath(); ctx.ellipse(kx, ky + cell * 0.4, cell * 0.32, cell * 0.11, 0, 0, Math.PI * 2); ctx.stroke();
  const bob = Math.sin(anim.time * 2.4) * cell * 0.05;
  ctx.save(); ctx.translate(kx, ky + bob); ctx.rotate(-0.45 + Math.sin(anim.time * 2.2) * 0.1);
  shadow(ctx, 6, 'rgba(0,0,0,0.4)', 4);
  ctx.strokeStyle = '#b45309'; ctx.lineWidth = Math.max(5, cell * 0.17); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-cell * 0.26, 0, cell * 0.23, 0, Math.PI * 2); ctx.stroke();
  noShadow(ctx);
  ctx.strokeStyle = lin(ctx, -cell * 0.5, 0, cell * 0.55, 0, [[0, '#fbbf24'], [0.6, '#f59e0b'], [1, '#d97706']]);
  ctx.lineWidth = Math.max(4, cell * 0.12);
  ctx.beginPath(); ctx.arc(-cell * 0.26, 0, cell * 0.23, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-cell * 0.05, 0); ctx.lineTo(cell * 0.5, 0);
  ctx.moveTo(cell * 0.34, 0); ctx.lineTo(cell * 0.34, cell * 0.24);
  ctx.moveTo(cell * 0.5, 0); ctx.lineTo(cell * 0.5, cell * 0.31);
  ctx.stroke();
  ctx.fillStyle = '#fffbeb'; ctx.beginPath(); ctx.arc(-cell * 0.36, -cell * 0.12, cell * 0.05, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  labelPill(ctx, 'KEY', kx, ky - cell * 0.66, cell, '#b45309', '#fffbeb');
}
function drawGardener(ctx, x, y, s, facing, time) {
  if (artReady(ART.gardener)) {
    const bob = Math.abs(Math.sin(time * 6)) * s * 0.045;
    const gh = s * 1.42; const gw = gh * (ART.gardener.naturalWidth / ART.gardener.naturalHeight);
    const gx = clamp(x, BOARD.x + gw / 2 + 2, BOARD.x + BOARD.size - gw / 2 - 2);
    const gy = clamp(y + s * 0.5, BOARD.y + gh + 2, BOARD.y + BOARD.size - 2);
    glow(ctx, gx, gy - gh * 0.42, s * 1.05, '255,200,90', 0.42);
    ctx.strokeStyle = 'rgba(255,211,77,0.95)'; ctx.lineWidth = Math.max(3, s * 0.055);
    ctx.beginPath(); ctx.ellipse(gx, gy - 2, s * 0.44, s * 0.16, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(gx, gy - 2, s * 0.34, s * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    if (facing === 'west') { ctx.translate(gx * 2, 0); ctx.scale(-1, 1); }
    ctx.drawImage(ART.gardener, gx - gw / 2, gy - gh - bob, gw, gh);
    ctx.restore();
    return;
  }
  drawGardenerVector(ctx, x, y, s, facing, time);
}
function drawGardenerVector(ctx, x, y, s, facing, time) {
  const bob = Math.sin(time * 6) * s * 0.025;
  // hero ring + lantern light pool
  glow(ctx, x, y + s * 0.3, s * 0.95, '255,200,90', 0.4);
  ctx.strokeStyle = 'rgba(255,211,77,0.95)'; ctx.lineWidth = Math.max(3, s * 0.055);
  ctx.beginPath(); ctx.ellipse(x, y + s * 0.44, s * 0.42, s * 0.16, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = Math.max(1.6, s * 0.03);
  ctx.beginPath(); ctx.ellipse(x, y + s * 0.44, s * 0.34, s * 0.125, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(x, y + s * 0.45, s * 0.34, s * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  const dir = facing === 'west' ? -1 : 1;
  // boots
  ctx.fillStyle = '#4a2c14';
  rr(ctx, x - s * 0.26, y + s * 0.34 + bob, s * 0.22, s * 0.14, 5); ctx.fill();
  rr(ctx, x + s * 0.05, y + s * 0.34 + bob, s * 0.22, s * 0.14, 5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  rr(ctx, x - s * 0.26, y + s * 0.34 + bob, s * 0.22, s * 0.05, 3); ctx.fill();
  rr(ctx, x + s * 0.05, y + s * 0.34 + bob, s * 0.22, s * 0.05, 3); ctx.fill();
  // coat with tails, belt, satchel
  ctx.fillStyle = lin(ctx, x, y - s * 0.12, x, y + s * 0.44, [[0, '#14b8a6'], [0.55, '#0d9488'], [1, '#155e75']]);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.3, y - s * 0.08 + bob);
  ctx.quadraticCurveTo(x - s * 0.36, y + s * 0.3 + bob, x - s * 0.24, y + s * 0.44 + bob);
  ctx.lineTo(x - s * 0.05, y + s * 0.34 + bob); ctx.lineTo(x + s * 0.05, y + s * 0.44 + bob);
  ctx.lineTo(x + s * 0.24, y + s * 0.44 + bob);
  ctx.quadraticCurveTo(x + s * 0.36, y + s * 0.3 + bob, x + s * 0.3, y - s * 0.08 + bob);
  ctx.quadraticCurveTo(x, y - s * 0.2 + bob, x - s * 0.3, y - s * 0.08 + bob);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#063f3a'; ctx.lineWidth = Math.max(2, s * 0.04); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  rr(ctx, x - s * 0.28, y - s * 0.06 + bob, s * 0.14, s * 0.42, s * 0.07); ctx.fill();
  ctx.fillStyle = '#7c4a12'; ctx.fillRect(x - s * 0.29, y + s * 0.2 + bob, s * 0.58, s * 0.09);
  ctx.fillStyle = '#f2c14e'; rr(ctx, x - s * 0.08, y + s * 0.19 + bob, s * 0.16, s * 0.11, 3); ctx.fill();
  ctx.fillStyle = '#ffd34d';
  [-0.02, 0.1].forEach((o) => { ctx.beginPath(); ctx.arc(x, y + s * o + bob, s * 0.042, 0, Math.PI * 2); ctx.fill(); });
  ctx.fillStyle = '#92400e'; rr(ctx, x - dir * s * 0.42, y + s * 0.14 + bob, s * 0.24, s * 0.26, s * 0.06); ctx.fill();
  ctx.fillStyle = '#b45309'; rr(ctx, x - dir * s * 0.42, y + s * 0.14 + bob, s * 0.24, s * 0.1, s * 0.05); ctx.fill();
  flower(ctx, x - dir * s * 0.3, y + s * 0.3 + bob, s * 0.055, '#ff7fa5');
  // scarf flowing behind
  ctx.fillStyle = lin(ctx, x, y - s * 0.16, x, y + s * 0.1, [[0, '#fb923c'], [1, '#ea580c']]);
  rr(ctx, x - s * 0.26, y - s * 0.16 + bob, s * 0.52, s * 0.15, s * 0.07); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - dir * s * 0.1, y - s * 0.02 + bob);
  ctx.quadraticCurveTo(x - dir * s * 0.42, y + s * 0.08 + bob, x - dir * s * 0.38, y + s * 0.3 + bob);
  ctx.lineTo(x - dir * s * 0.14, y + s * 0.26 + bob);
  ctx.quadraticCurveTo(x - dir * s * 0.2, y + s * 0.1 + bob, x - dir * s * 0.02, y + s * 0.02 + bob);
  ctx.closePath(); ctx.fill();
  // hair + face
  ctx.fillStyle = '#6b4423';
  ctx.beginPath(); ctx.arc(x, y - s * 0.27 + bob, s * 0.27, 0, Math.PI * 2); ctx.fill();
  const skin = ctx.createRadialGradient(x - s * 0.08, y - s * 0.36 + bob, s * 0.05, x, y - s * 0.26 + bob, s * 0.3);
  skin.addColorStop(0, '#ffe3c2'); skin.addColorStop(1, '#f0b98a');
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(x, y - s * 0.26 + bob, s * 0.245, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,127,165,0.8)';
  ctx.beginPath(); ctx.arc(x - s * 0.15, y - s * 0.18 + bob, s * 0.065, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + s * 0.15, y - s * 0.18 + bob, s * 0.065, 0, Math.PI * 2); ctx.fill();
  const eye = { east: [0.09, 0], west: [-0.09, 0], north: [0, -0.05], south: [0, 0.05] }[facing] || [0, 0];
  ctx.fillStyle = '#1f2937';
  [-0.085, 0.085].forEach((o) => {
    ctx.beginPath(); ctx.ellipse(x + (eye[0] + o) * s, y - s * 0.27 + bob + eye[1] * s, s * 0.038, s * 0.052, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x + (eye[0] + o - 0.014) * s, y - s * 0.29 + bob + eye[1] * s, s * 0.014, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f2937';
  });
  ctx.strokeStyle = '#9a3412'; ctx.lineWidth = Math.max(2, s * 0.038); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x + eye[0] * s, y - s * 0.2 + bob, s * 0.095, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  // straw hat with band, flower and gear pin
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y - s * 0.4 + bob, s * 0.44, s * 0.15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = lin(ctx, x - s * 0.44, y, x + s * 0.44, y, [[0, '#e8a93d'], [0.5, '#ffd970'], [1, '#e8a93d']]);
  ctx.beginPath(); ctx.ellipse(x, y - s * 0.43 + bob, s * 0.44, s * 0.15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b45309'; ctx.lineWidth = Math.max(1.6, s * 0.03); ctx.stroke();
  ctx.fillStyle = lin(ctx, x, y - s * 0.7, x, y - s * 0.42, [[0, '#ffe29a'], [1, '#e8a93d']]);
  rr(ctx, x - s * 0.24, y - s * 0.68 + bob, s * 0.48, s * 0.28, s * 0.11); ctx.fill();
  ctx.strokeStyle = '#b45309'; ctx.stroke();
  ctx.fillStyle = '#0d9488'; ctx.fillRect(x - s * 0.24, y - s * 0.5 + bob, s * 0.48, s * 0.1);
  flower(ctx, x + s * 0.27, y - s * 0.48 + bob, s * 0.085, '#ff7fa5');
  drawGear(ctx, x - s * 0.27, y - s * 0.48 + bob, s * 0.07, time * 1.4, '#e8b34b', '#0d9488');
  // arm + glowing lantern
  const lx = x + dir * s * 0.5; const ly = y + s * 0.12 + bob;
  glow(ctx, lx, ly, s * 0.8, '255,200,90', 0.6);
  ctx.strokeStyle = '#0d9488'; ctx.lineWidth = Math.max(5, s * 0.13); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + dir * s * 0.26, y + s * 0.02 + bob);
  ctx.quadraticCurveTo(x + dir * s * 0.42, y + s * 0.1 + bob, lx - dir * s * 0.05, ly - s * 0.16); ctx.stroke();
  ctx.fillStyle = '#f6c99b'; ctx.beginPath(); ctx.arc(lx - dir * s * 0.05, ly - s * 0.16, s * 0.07, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7c4a12'; ctx.lineWidth = Math.max(2.5, s * 0.045);
  ctx.beginPath(); ctx.arc(lx, ly - s * 0.16, s * 0.09, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#7c4a12'; rr(ctx, lx - s * 0.13, ly - s * 0.17, s * 0.26, s * 0.07, 3); ctx.fill();
  ctx.fillStyle = lin(ctx, lx, ly - s * 0.1, lx, ly + s * 0.22, [[0, '#fff7cc'], [1, '#f59e0b']]);
  rr(ctx, lx - s * 0.12, ly - s * 0.1, s * 0.24, s * 0.32, s * 0.06); ctx.fill();
  ctx.strokeStyle = '#92400e'; ctx.lineWidth = Math.max(2, s * 0.04); ctx.stroke();
  ctx.fillStyle = '#f97316';
  ctx.beginPath(); ctx.ellipse(lx, ly + s * 0.07, s * 0.055, s * 0.1, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fffbeb';
  ctx.beginPath(); ctx.ellipse(lx, ly + s * 0.09, s * 0.028, s * 0.055, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7c4a12'; rr(ctx, lx - s * 0.13, ly + s * 0.21, s * 0.26, s * 0.07, 3); ctx.fill();
}
function wrapText(ctx, text, x, y, width, lineHeight, maxLines) {
  const words = text.split(' '); let line = ''; let lines = 0;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > width && line) {
      ctx.fillText(line, x, y + lines * lineHeight); lines += 1; line = word;
      if (lines >= maxLines) return;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}
function drawPanel(ctx, run, anim) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; rr(ctx, PANEL.x + 5, PANEL.y + 10, PANEL.width, PANEL.height, 22); ctx.fill();
  ctx.fillStyle = lin(ctx, PANEL.x, PANEL.y, PANEL.x, PANEL.y + PANEL.height,
    [[0, '#1a5240'], [0.5, '#10352f'], [1, '#1e1a42']]);
  rr(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 22); ctx.fill();
  ctx.strokeStyle = 'rgba(232,179,75,0.85)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,243,200,0.16)'; ctx.lineWidth = 1.4;
  rr(ctx, PANEL.x + 8, PANEL.y + 8, PANEL.width - 16, PANEL.height - 16, 17); ctx.stroke();
  drawGear(ctx, PANEL.x + 30, PANEL.y + 32, 14, anim.time * 0.6, '#e8b34b', '#17473a');
  ctx.fillStyle = lin(ctx, 756, 130, 1010, 164, [[0, '#fff3c4'], [1, '#ffb14d']]);
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('Garden Map', 772, 148);
  ctx.font = 'italic 15px Georgia, serif'; ctx.fillStyle = '#a7f3d0';
  ctx.fillText('fills as you walk', 772, 168);
  ctx.fillStyle = '#0b2e2a'; rr(ctx, 1050, 130, 174, 38, 19); ctx.fill();
  ctx.strokeStyle = '#57e6a9'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.font = 'bold 19px system-ui, sans-serif'; ctx.fillStyle = '#a7f3d0'; ctx.textAlign = 'center';
  ctx.fillText(`${mapFillPercent(run)}% explored`, 1137, 150); ctx.textAlign = 'left';
  // parchment minimap with explored walls
  const mapSize = 252; const mx = 740; const my = 186; const mc = mapSize / run.maze.size;
  ctx.fillStyle = '#5a3d1e'; rr(ctx, mx - 9, my - 9, mapSize + 18, mapSize + 18, 15); ctx.fill();
  ctx.strokeStyle = '#e8b34b'; ctx.lineWidth = 2; ctx.stroke();
  ctx.save(); rr(ctx, mx, my, mapSize, mapSize, 9); ctx.clip();
  ctx.fillStyle = lin(ctx, mx, my, mx, my + mapSize, [[0, '#14382f'], [1, '#0e2a26']]);
  ctx.fillRect(mx, my, mapSize, mapSize);
  for (let y = 0; y < run.maze.size; y += 1) for (let x = 0; x < run.maze.size; x += 1) {
    const seen = run.explored.has(cellKey(x, y));
    ctx.fillStyle = seen ? ((x + y) % 2 ? '#f6dfa8' : '#eccf8e') : ((x + y) % 2 ? '#173d33' : '#123129');
    ctx.fillRect(mx + x * mc, my + y * mc, mc - 0.5, mc - 0.5);
  }
  ctx.strokeStyle = 'rgba(20,83,45,0.95)'; ctx.lineWidth = Math.max(2, mc * 0.24); ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = 0; y < run.maze.size; y += 1) for (let x = 0; x < run.maze.size; x += 1) {
    if (!run.explored.has(cellKey(x, y))) continue;
    if (x + 1 < run.maze.size && run.maze.walls.has(edgeKey(x, y, x + 1, y))) {
      ctx.moveTo(mx + (x + 1) * mc, my + y * mc); ctx.lineTo(mx + (x + 1) * mc, my + (y + 1) * mc);
    }
    if (y + 1 < run.maze.size && run.maze.walls.has(edgeKey(x, y, x, y + 1))) {
      ctx.moveTo(mx + x * mc, my + (y + 1) * mc); ctx.lineTo(mx + (x + 1) * mc, my + (y + 1) * mc);
    }
  }
  ctx.stroke();
  const dot = (c, color, r) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(mx + (c.x + 0.5) * mc, my + (c.y + 0.5) * mc, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8; ctx.stroke();
  };
  dot(run.maze.start, '#3b82f6', 6);
  if (run.explored.has(cellKey(run.maze.exit.x, run.maze.exit.y))) dot(run.maze.exit, '#10b981', 8.5);
  if (!run.hasKey && run.explored.has(cellKey(run.maze.key.x, run.maze.key.y))) dot(run.maze.key, '#f59e0b', 7.5);
  ctx.strokeStyle = 'rgba(96,165,250,0.85)'; ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(mx + (run.player.x + 0.5) * mc, my + (run.player.y + 0.5) * mc, 10 + 3 * Math.sin(anim.time * 4), 0, Math.PI * 2);
  ctx.stroke();
  dot(run.player, '#2563eb', 8);
  ctx.restore();
  // objective card
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; rr(ctx, 1019, 191, 208, 142, 16); ctx.fill();
  ctx.fillStyle = lin(ctx, 1016, 186, 1016, 328, [[0, '#fffbe8'], [1, '#f6e3b4']]);
  rr(ctx, 1016, 186, 208, 142, 16); ctx.fill();
  ctx.strokeStyle = '#e8b34b'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#b45309'; ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('GOAL', 1034, 208);
  drawGear(ctx, 1196, 204, 11, anim.time * 0.8, '#e8b34b', '#fff3c4');
  ctx.fillStyle = '#274033'; ctx.font = 'bold 20.5px system-ui, sans-serif';
  wrapText(ctx, objectiveText(run), 1034, 236, 176, 27, 4);
  // gear countdown card with 4 phase pips
  ctx.fillStyle = lin(ctx, 1016, 342, 1224, 430, [[0, '#164e63'], [1, '#1e3a5f']]);
  rr(ctx, 1016, 342, 208, 100, 16); ctx.fill();
  ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 1.8; ctx.stroke();
  drawGear(ctx, 1044, 366, 15, anim.time * 0.9, '#ffd34d', '#164e63');
  ctx.font = 'bold 12.5px system-ui, sans-serif'; ctx.fillStyle = '#bae6fd';
  ctx.fillText('GEAR CYCLE', 1068, 367);
  const intoCycle = ((run.steps % 4) + 4) % 4;
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = i < intoCycle ? '#ffd34d' : 'rgba(224,242,254,0.3)';
    ctx.beginPath(); ctx.arc(1152 + i * 22, 366, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  ctx.fillStyle = '#e0f2fe'; ctx.font = 'bold 16.5px system-ui, sans-serif';
  wrapText(ctx, gearStatusText(run), 1032, 402, 182, 24, 2);
  // message card
  ctx.fillStyle = 'rgba(8,30,27,0.8)'; rr(ctx, 740, 452, 484, 54, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,211,77,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#ffe9a8'; ctx.font = 'italic 18px Georgia, serif';
  wrapText(ctx, `“${run.message}”`, 760, 474, 448, 23, 2);
  // legend
  ctx.font = 'bold 15.5px system-ui, sans-serif';
  const legend = [['#34d399', 'gate open'], ['#f87171', 'bars = shut'], ['#c084fc', 'one-way'], ['#ffd34d', 'star seed']];
  let lx = 740;
  legend.forEach(([color, text]) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(lx + 7, 530, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.fillStyle = '#e6f2dc'; ctx.fillText(text, lx + 20, 531);
    lx += 26 + ctx.measureText(text).width + 16;
  });
  // level pills
  LEVELS.forEach((level, i) => {
    const px = 740 + i * 68;
    const current = i === run.levelIndex; const done = Boolean(run.finished[i]);
    if (current) glow(ctx, px + 28, 570, 48, '255,211,77', 0.55);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, px + 2, 552, 56, 44, 14); ctx.fill();
    ctx.fillStyle = current
      ? lin(ctx, px, 548, px, 592, [[0, '#ffe29a'], [1, '#f59e0b']])
      : done ? lin(ctx, px, 548, px, 592, [[0, '#34d399'], [1, '#047857']])
        : lin(ctx, px, 548, px, 592, [[0, '#2a7a5f'], [1, '#17473a']]);
    rr(ctx, px, 548, 56, 44, 14); ctx.fill();
    ctx.strokeStyle = current ? '#fff3c4' : 'rgba(232,179,75,0.6)'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.2)'; rr(ctx, px + 4, 551, 48, 14, 8); ctx.fill();
    ctx.fillStyle = current ? '#4a2e05' : '#fff7dd';
    ctx.font = 'bold 22px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(done && !current ? '✓' : String(i + 1), px + 28, 571); ctx.textAlign = 'left';
  });
  ctx.font = '600 14.5px system-ui, sans-serif'; ctx.fillStyle = '#c4d8bc';
  ctx.fillText('Gardens 1–7 · WASD/arrows · click a neighbour', 740, 609);
  BUTTONS.forEach((b) => {
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; rr(ctx, b.x + 2, b.y + 4, b.w, b.h, 14); ctx.fill();
    ctx.fillStyle = lin(ctx, b.x, b.y, b.x, b.y + b.h, [[0, '#2a7a5f'], [1, '#123c33']]);
    rr(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(232,179,75,0.7)'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; rr(ctx, b.x + 4, b.y + 4, b.w - 8, 15, 9); ctx.fill();
    ctx.fillStyle = '#fff7dd'; ctx.font = 'bold 17px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1); ctx.textAlign = 'left';
  });
}
function overlayCard(ctx, anim) {
  ctx.fillStyle = 'rgba(6,16,24,0.68)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 864; const h = 552; const x = (VIEW.width - w) / 2; const y = (VIEW.height - h) / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; rr(ctx, x + 8, y + 16, w, h, 32); ctx.fill();
  ctx.fillStyle = lin(ctx, x, y, x, y + h, [[0, '#1a5240'], [0.55, '#0f352f'], [1, '#221b47']]);
  rr(ctx, x, y, w, h, 32); ctx.fill();
  ctx.strokeStyle = '#e8b34b'; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,243,200,0.25)'; ctx.lineWidth = 1.5;
  rr(ctx, x + 11, y + 11, w - 22, h - 22, 26); ctx.stroke();
  return { x, y, w, h };
}
function sceneBand(ctx, x, y, w, h, anim) {
  ctx.save(); rr(ctx, x, y, w, h, 24); ctx.clip();
  ctx.fillStyle = lin(ctx, x, y, x, y + h, [[0, '#134e4a'], [0.55, '#0f3a3a'], [1, '#2a1e4d']]);
  ctx.fillRect(x, y, w, h);
  glow(ctx, x + w * 0.5, y + h * 0.35, w * 0.42, '255,190,90', 0.35);
  glow(ctx, x + w * 0.85, y + h * 0.2, 150, '124,58,237', 0.35);
  // moon + stars
  ctx.fillStyle = '#fff7dd'; ctx.beginPath(); ctx.arc(x + w - 92, y + 48, 24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#134e4a'; ctx.beginPath(); ctx.arc(x + w - 80, y + 40, 21, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 36; i += 1) {
    ctx.fillStyle = `rgba(255,236,170,${0.35 + hash(i, 9) * 0.6})`;
    ctx.beginPath(); ctx.arc(x + hash(i, 3) * w, y + hash(5, i) * h * 0.7, hash(i, 11) > 0.8 ? 2.4 : 1.4, 0, Math.PI * 2); ctx.fill();
  }
  drawGear(ctx, x + 78, y + 66, 44, anim.time * 0.6, '#e8b34b', '#134e4a');
  drawGear(ctx, x + 150, y + 34, 24, -anim.time * 0.9, '#57e6a9', '#134e4a');
  drawGear(ctx, x + w - 170, y + 88, 30, -anim.time * 0.7, 'rgba(255,177,77,0.85)', '#123a3a');
  // hedge silhouette hills with flowers
  for (let layer = 0; layer < 2; layer += 1) {
    const base = y + h - 6 - layer * 26;
    ctx.fillStyle = layer ? '#14532d' : '#0c3d24';
    ctx.beginPath(); ctx.moveTo(x, y + h);
    for (let i = 0; i <= 12; i += 1) {
      const px = x + (i / 12) * w;
      const py = base - Math.abs(Math.sin(i * 1.7 + layer * 2)) * 34;
      ctx.quadraticCurveTo(px - w / 24, py - 18, px, py);
    }
    ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 14; i += 1) {
      const fx = x + 30 + hash(i, layer * 7) * (w - 60);
      const fy = base - 8 - hash(layer, i) * 26;
      leafBall(ctx, fx, fy, 11, hash(i, layer));
      if (i % 3 === 0) flower(ctx, fx + 12, fy - 8, 5.5, PETALS[i % PETALS.length]);
    }
  }
  // stone path to a glowing arch in the middle distance
  const ax = x + w * 0.5; const ay = y + h - 58;
  glow(ctx, ax, ay, 90, '87,230,169', 0.55);
  ctx.fillStyle = lin(ctx, ax, ay - 62, ax, ay + 40, [[0, '#a7f3d0'], [1, '#059669']]);
  ctx.beginPath(); ctx.arc(ax, ay - 18, 34, Math.PI, 0);
  ctx.lineTo(ax + 34, ay + 42); ctx.lineTo(ax - 34, ay + 42); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#065f46'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(ax, ay - 18, 42, Math.PI, 0); ctx.stroke();
  drawGear(ctx, ax, ay - 70, 16, anim.time * 0.9, '#e8b34b', '#0f3a3a');
  ctx.fillStyle = 'rgba(246,223,168,0.85)';
  ctx.beginPath();
  ctx.moveTo(ax - 16, ay + 42); ctx.lineTo(ax + 16, ay + 42);
  ctx.lineTo(ax + 44, y + h); ctx.lineTo(ax - 44, y + h); ctx.closePath(); ctx.fill();
  hangingLantern(ctx, x + 236, y + 2, 0.85, anim.time, 3);
  hangingLantern(ctx, x + w - 236, y + 2, 0.85, anim.time, 4);
  ctx.restore();
  ctx.strokeStyle = 'rgba(232,179,75,0.75)'; ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 24); ctx.stroke();
}
function ctaButton(ctx, cx, cy, w, label, gold) {
  glow(ctx, cx, cy, w * 0.42, gold ? '255,190,64' : '87,230,169', 0.4);
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; rr(ctx, cx - w / 2 + 3, cy - 24 + 5, w, 52, 26); ctx.fill();
  ctx.fillStyle = gold
    ? lin(ctx, cx, cy - 26, cx, cy + 26, [[0, '#ffe29a'], [1, '#f59e0b']])
    : lin(ctx, cx, cy - 26, cx, cy + 26, [[0, '#a7f3d0'], [1, '#10b981']]);
  rr(ctx, cx - w / 2, cy - 26, w, 52, 26); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)'; rr(ctx, cx - w / 2 + 6, cy - 21, w - 12, 16, 10); ctx.fill();
  ctx.fillStyle = gold ? '#4a2e05' : '#06351f';
  ctx.font = 'bold 24px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + 1); ctx.textAlign = 'left';
}
function drawOverlay(ctx, run, anim) {
  if (run.screen === 'play') return;
  const { x, y, w, h } = overlayCard(ctx, anim);
  ctx.textAlign = 'center';
  if (run.screen === 'title') {
    sceneBand(ctx, x + 28, y + 26, w - 56, 196, anim);
    drawGardener(ctx, x + 132, y + 148, 96, 'east', anim.time);
    shadow(ctx, 10, 'rgba(0,0,0,0.6)', 4);
    ctx.fillStyle = lin(ctx, x + 200, y + 70, x + w - 200, y + 150, [[0, '#fff7dd'], [0.55, '#ffd34d'], [1, '#ff9d5c']]);
    ctx.font = 'bold 66px Georgia, serif';
    ctx.fillText('Clockwork Garden', VIEW.width / 2 + 40, y + 112);
    noShadow(ctx);
    ctx.font = 'italic 25px Georgia, serif'; ctx.fillStyle = '#d9f7e3';
    ctx.fillText('Seven hedge mazes wound by brass gears.', VIEW.width / 2 + 40, y + 156);
    const lines = [
      ['KEY', '#f59e0b', 'Find the brass KEY, then reach the EXIT arch.'],
      ['GEARS', '#e8b34b', 'Gear gates rotate every 4 steps: some shut, some open.'],
      ['WAIT', '#7dd3fc', 'Wait with Space, or pull a lever (E) to turn them early.'],
      ['VINES', '#c084fc', 'Purple vines are one-way. Star seeds reward detours.'],
      ['MAP', '#57e6a9', 'Your map fills as you walk. Time + steps always counted.'],
    ];
    lines.forEach(([tag, color, line], i) => {
      const ly = y + 268 + i * 40;
      ctx.fillStyle = 'rgba(8,30,27,0.55)'; rr(ctx, x + 92, ly - 17, w - 184, 34, 17); ctx.fill();
      ctx.fillStyle = color; rr(ctx, x + 108, ly - 12, 76, 24, 12); ctx.fill();
      ctx.fillStyle = '#10231f'; ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(tag, x + 146, ly + 1);
      ctx.fillStyle = '#f4ecd8'; ctx.font = '600 20px system-ui, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(line, x + 204, ly + 1); ctx.textAlign = 'center';
    });
    ctx.font = '600 16.5px system-ui, sans-serif'; ctx.fillStyle = '#c4d8bc';
    ctx.fillText('WASD / arrows / click a neighbour · R retry · P pause · M sound · 1–7 gardens', VIEW.width / 2, y + 472);
    ctaButton(ctx, VIEW.width / 2, y + h - 42, 430, 'Enter — enter Garden 1', true);
  } else if (run.screen === 'paused') {
    sceneBand(ctx, x + 28, y + 26, w - 56, 196, anim);
    drawGardener(ctx, VIEW.width / 2, y + 176, 110, 'south', anim.time);
    ctx.fillStyle = '#fff7dd'; ctx.font = 'bold 62px Georgia, serif';
    ctx.fillText('Paused', VIEW.width / 2, y + 330);
    ctx.font = '25px system-ui, sans-serif'; ctx.fillStyle = '#c4d8bc';
    ctx.fillText('The gears hold their breath. Press P to keep walking.', VIEW.width / 2, y + 392);
    ctaButton(ctx, VIEW.width / 2, y + h - 62, 340, 'P — keep walking', false);
  } else {
    const summary = runSummary(run);
    const last = run.finished[run.levelIndex];
    sceneBand(ctx, x + 28, y + 26, w - 56, 168, anim);
    drawGardener(ctx, x + 126, y + 136, 88, 'east', anim.time);
    shadow(ctx, 10, 'rgba(0,0,0,0.6)', 4);
    ctx.fillStyle = lin(ctx, x + 220, y + 60, x + w - 160, y + 140, [[0, '#fff7dd'], [0.55, '#ffd34d'], [1, '#ff9d5c']]);
    ctx.font = 'bold 60px Georgia, serif';
    ctx.fillText(run.screen === 'complete' ? 'The Orrery Opens!' : 'Garden Complete!', VIEW.width / 2 + 52, y + 104);
    noShadow(ctx);
    ctx.font = 'italic 23px Georgia, serif'; ctx.fillStyle = '#d9f7e3';
    ctx.fillText(`Garden ${run.levelIndex + 1} · ${LEVELS[run.levelIndex].name}`, VIEW.width / 2 + 52, y + 148);
    const rating = last ? last.rating : 1;
    for (let i = 0; i < 3; i += 1) {
      const sx = VIEW.width / 2 + (i - 1) * 104; const sy = y + 250;
      if (i < rating) glow(ctx, sx, sy, 64, '255,211,77', 0.7);
      ctx.fillStyle = i < rating
        ? lin(ctx, sx, sy - 42, sx, sy + 42, [[0, '#fff3c4'], [0.55, '#ffd34d'], [1, '#f59e0b']])
        : 'rgba(255,247,221,0.22)';
      ctx.strokeStyle = i < rating ? '#b45309' : 'rgba(255,247,221,0.4)';
      ctx.lineWidth = 2.5; ctx.beginPath();
      for (let k = 0; k < 10; k += 1) {
        const a = -Math.PI / 2 + k * Math.PI / 5; const rad = k % 2 ? 21 : 44;
        const vx = sx + Math.cos(a) * rad; const vy = sy + Math.sin(a) * rad;
        if (k === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    const stats = [
      ['TIME', formatClock(run.seconds), '#7dd3fc'],
      ['STEPS', `${run.steps} / par ${run.maze.par}`, '#ffb14d'],
      ['STAR SEEDS', `${run.starsTaken.size}/${run.maze.stars.length}`, '#ff7fa5'],
      ['MAP', `${mapFillPercent(run)}% explored`, '#57e6a9'],
      ['WAITS', String(run.waits), '#c084fc'],
      ['LEVER PULLS', String(run.leverPulls), '#ffd34d'],
    ];
    stats.forEach(([label, value, accent], i) => {
      const cw = 244; const cx = x + 64 + (i % 3) * (cw + 18); const cy = y + 302 + Math.floor(i / 3) * 72;
      ctx.fillStyle = 'rgba(8,30,27,0.65)'; rr(ctx, cx, cy, cw, 62, 15); ctx.fill();
      ctx.strokeStyle = 'rgba(232,179,75,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(cx + 22, cy + 19, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.font = 'bold 12.5px system-ui, sans-serif'; ctx.textAlign = 'left';
      ctx.fillText(label, cx + 34, cy + 19);
      ctx.fillStyle = '#fff7dd'; ctx.font = 'bold 25px system-ui, sans-serif';
      ctx.fillText(value, cx + 18, cy + 47); ctx.textAlign = 'center';
    });
    ctx.font = '600 20px system-ui, sans-serif'; ctx.fillStyle = '#e6f2dc';
    ctx.fillText(
      `Run so far: ${summary.gardens}/7 gardens · ${summary.ratingStars} rating stars · ${summary.steps} steps · ${formatClock(summary.seconds)}`,
      VIEW.width / 2, y + 466);
    ctaButton(ctx, VIEW.width / 2, y + h - 40, 400,
      run.screen === 'complete' ? 'Enter — play again' : 'Enter — next garden', false);
  }
  ctx.textAlign = 'left';
}
export function drawGame(ctx, run, anim) {
  drawHud(ctx, run, anim);
  drawMaze(ctx, run, anim);
  drawPanel(ctx, run, anim);
  anim.particles.forEach((p) => {
    ctx.fillStyle = p.color; ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  });
  drawOverlay(ctx, run, anim);
}
