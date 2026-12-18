/* Operations, community, landscape & R&D sprites — rebuilt with the realism toolkit. */

import { project } from '../projection';
import { C, shade, alpha } from '../palette';
import {
  drawBox,
  drawCylinder,
  drawFan,
  quadY,
  quadX,
  line3,
  pts3,
  fillPoly,
  strokePoly,
  worldChip,
  drawCap,
  drawCar,
} from '../primitives';
import { drawGhost, drawBuildBits, objRect, beacon, roofUnit, tinyPerson, type ArtCtx, type ObjectDrawFn } from './shared';
import {
  M,
  metalBox,
  faceY,
  faceX,
  faceTop,
  ventY,
  ventX,
  hazardBandY,
  hazardBandX,
  stencil,
  nameplate,
  glassY,
  glassX,
  pipe,
  cableTray,
  doorY,
  doorX,
  containerBox,
  concretePad,
  groundShadow,
  warningDiamond,
  gauge,
  exhaustStack,
  roofVent,
  statusLed,
  roofPipe,
  chevron,
  lineY,
  type P3,
} from './detail';

const FONT = '"Manrope", "DM Sans", "Segoe UI", system-ui, sans-serif';

/* ------------------------------------------------------------------ */
/* Local helpers                                                      */
/* ------------------------------------------------------------------ */

/** Tilted photovoltaic panel with silver frame, cells, busbars and sheen. */
function pvPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  tilt = 0.26,
  cols = 4,
  rows = 2,
  shadow = true,
): void {
  // ground shadow
  if (shadow) {
    fillPoly(
      ctx,
      pts3([
        [x + 0.05, y + d + 0.02, z],
        [x + w + 0.09, y + d + 0.02, z],
        [x + w + 0.14, y + d + 0.16, z],
        [x + 0.1, y + d + 0.16, z],
      ]),
      'rgba(34,58,80,0.16)',
    );
  }
  // steel legs
  for (const lx of [x + 0.07, x + w - 0.07]) {
    line3(ctx, lx, y + d - 0.06, z, lx, y + d - 0.06, z + 0.12, M.steelDark, 2.2);
    line3(ctx, lx, y + 0.06, z, lx, y + 0.06, z + 0.12 + tilt, M.steelDark, 2.2);
  }
  const base: P3[] = [
    [x, y + d, z + 0.12],
    [x + w, y + d, z + 0.12],
    [x + w, y, z + 0.12 + tilt],
    [x, y, z + 0.12 + tilt],
  ];
  const pts = pts3(base);
  const g = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[2].x, pts[2].y);
  g.addColorStop(0, '#1E4C98');
  g.addColorStop(0.45, '#2F73D4');
  g.addColorStop(1, '#66B4F5');
  fillPoly(ctx, pts, g);
  const lerp = (u: number, v: number) => project(x + u * w, y + d * (1 - v), z + 0.12 + v * tilt + 0.002);
  ctx.save();
  ctx.strokeStyle = 'rgba(190,225,255,0.5)';
  ctx.lineWidth = 0.8;
  for (let c = 1; c < cols; c++) {
    const a = lerp(c / cols, 0.04);
    const b = lerp(c / cols, 0.96);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  for (let r = 1; r < rows; r++) {
    const a = lerp(0.03, r / rows);
    const b = lerp(0.97, r / rows);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(230,245,255,0.24)';
  ctx.lineWidth = 0.6;
  for (let r = 0; r < rows; r++) {
    const v = (r + 0.5) / rows;
    const a = lerp(0.03, v);
    const b = lerp(0.97, v);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  fillPoly(ctx, [lerp(0.08, 0.06), lerp(0.32, 0.06), lerp(0.54, 0.94), lerp(0.3, 0.94)], 'rgba(255,255,255,0.15)');
  ctx.restore();
  strokePoly(ctx, pts, '#E9EFF3', 2.2);
  strokePoly(ctx, pts, 'rgba(32,62,94,0.38)', 0.8);
  const a = project(x + 0.02, y, z + 0.12 + tilt + 0.004);
  const b = project(x + w - 0.02, y, z + 0.12 + tilt + 0.004);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();
}

function bush(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, r = 0.18, tone: string = '#6FC276'): void {
  const p = project(x, y, z);
  ctx.save();
  ctx.fillStyle = 'rgba(34,58,80,0.15)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + 2.5, r * 64, r * 28, 0, 0, Math.PI * 2);
  ctx.fill();
  const blobs: Array<[number, number, number]> = [
    [-0.55, 0.1, 0.62],
    [0.1, -0.22, 0.82],
    [0.55, 0.12, 0.6],
    [-0.12, 0.26, 0.56],
  ];
  for (const [dx, dy, s] of blobs) {
    const q = project(x + dx * r, y + dy * r, z + r * (0.56 + dy * 0.2));
    ctx.fillStyle = shade(tone, dy < 0 ? 0.14 : -0.08);
    ctx.beginPath();
    ctx.arc(q.x, q.y, r * 64 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.arc(q.x - r * 18 * s, q.y - r * 18 * s, r * 24 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function flowerClump(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, color: string, n = 5): void {
  const p = project(x, y, z);
  ctx.save();
  ctx.fillStyle = '#6FC276';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 1, 8, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < n; i++) {
    const dx = ((i * 7 + 3) % 15) - 7;
    const dy = ((i * 5 + 1) % 7) - 4;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x + dx, p.y + dy - 2, 2.3, 0, Math.PI * 2);
    ctx.fill();
    if (i % 2 === 0) {
      ctx.fillStyle = '#FFE38A';
      ctx.beginPath();
      ctx.arc(p.x + dx, p.y + dy - 2, 1.0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function bench(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  len = 0.68,
  along: 'x' | 'y' = 'x',
): void {
  const w = along === 'x' ? len : 0.16;
  const d = along === 'x' ? 0.16 : len;
  groundShadow(ctx, x + 0.02, y + 0.02, w, d, z, 0.16);
  // legs
  for (const t of [0.12, 0.88]) {
    const lx = along === 'x' ? x + len * t : x + 0.03;
    const ly = along === 'x' ? y + 0.03 : y + len * t;
    metalBox(ctx, lx, ly, z + 0.01, along === 'x' ? 0.07 : 0.1, along === 'x' ? 0.1 : 0.07, 0.14, M.graphiteMid, { lw: 0.5 });
  }
  // seat slats
  const seatColor = '#D9A066';
  for (let i = 0; i < 3; i++) {
    if (along === 'x') {
      faceTop(ctx, x, y + 0.02 + i * 0.055, z + 0.16, len, 0.045, shade(seatColor, i * 0.05), { sheen: false });
      faceY(ctx, x, x + len, y + 0.065 + i * 0.055, z + 0.13, z + 0.16, shade(seatColor, -0.1), { highlight: false });
    } else {
      faceTop(ctx, x + 0.02 + i * 0.055, y, z + 0.16, 0.045, len, shade(seatColor, i * 0.05), { sheen: false });
      faceX(ctx, x + 0.065 + i * 0.055, y, y + len, z + 0.13, z + 0.16, shade(seatColor, -0.12), { highlight: false });
    }
  }
  // back rest slats
  for (let i = 0; i < 3; i++) {
    if (along === 'x') {
      faceY(ctx, x, x + len, y - 0.02, z + 0.24 + i * 0.055, z + 0.275 + i * 0.055, shade(seatColor, 0.08 - i * 0.04), {
        outline: 'rgba(60,40,20,0.25)',
        lw: 0.5,
        highlight: false,
      });
    } else {
      faceX(ctx, x - 0.02, y, y + len, z + 0.24 + i * 0.055, z + 0.275 + i * 0.055, shade(seatColor, 0.02 - i * 0.04), {
        outline: 'rgba(60,40,20,0.25)',
        lw: 0.5,
        highlight: false,
      });
    }
  }
}

function umbrella(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, r: number, color: string): void {
  metalBox(ctx, x - 0.025, y - 0.025, z, 0.05, 0.05, 0.68, M.steel, { lw: 0.5 });
  // table under it
  drawCylinder(ctx, x, y, z + 0.01, 0.21, 0.045, M.offWhite, { segments: 14, topColor: '#FFFFFF', outline: 'rgba(24,38,52,0.32)', lw: 0.7, highlight: false });
  drawCylinder(ctx, x, y, z, 0.035, 0.2, M.steelDark, { segments: 8, topColor: M.steel, outlineWidth: 0.4, highlight: false });
  for (const [sx, sy] of [[-0.28, 0.08], [0.28, 0.08], [0.02, -0.27]] as Array<[number, number]>) {
    const p = project(x + sx, y + sy, z + 0.14);
    ctx.fillStyle = M.graphiteMid;
    ctx.strokeStyle = M.steel;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(p.x - 4, p.y - 4, 8, 7, 2);
    ctx.fill();
    ctx.stroke();
  }
  const topZ = z + 0.68;
  const seg = 10;
  const rim: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    rim.push(project(x + Math.cos(a) * r, y + Math.sin(a) * r, topZ - 0.03));
  }
  const apex = project(x, y, topZ + 0.15);
  for (let i = 0; i < seg; i++) {
    const a = rim[i];
    const b = rim[(i + 1) % seg];
    fillPoly(ctx, [a, b, apex], i % 2 === 0 ? color : shade(color, 0.24));
    ctx.strokeStyle = 'rgba(255,255,255,0.38)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(apex.x, apex.y);
    ctx.stroke();
  }
  // scalloped rim
  ctx.strokeStyle = alpha(shade(color, -0.22), 0.95);
  ctx.lineWidth = 2;
  ctx.beginPath();
  rim.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = M.steel;
  ctx.beginPath();
  ctx.arc(apex.x, apex.y, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function truck(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  z: number,
  trailerColor: string,
  cabColor: string,
): void {
  const w = 0.92;
  const d = 1.32;
  const x = cx - w / 2;
  const y = cy - d / 2;
  groundShadow(ctx, x, y + 0.02, w, d, z, 0.22);
  // chassis rails
  metalBox(ctx, x + 0.08, y + 0.16, z + 0.05, w - 0.16, d - 0.2, 0.08, M.graphite, { lw: 0.5 });
  // wheels
  for (const [wx, wy] of [
    [x + 0.02, y + 0.35],
    [x + w - 0.04, y + 0.35],
    [x + 0.02, y + 0.95],
    [x + w - 0.04, y + 0.95],
    [x + 0.03, y + 1.13],
    [x + w - 0.05, y + 1.13],
  ] as Array<[number, number]>) {
    ctx.fillStyle = M.rubber;
    ctx.beginPath();
    ctx.ellipse(project(wx + 0.03, wy + 0.08, z + 0.07).x, project(wx + 0.03, wy + 0.08, z + 0.07).y, 4.2, 5.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = M.steelMid;
    ctx.beginPath();
    ctx.ellipse(project(wx + 0.03, wy + 0.08, z + 0.07).x, project(wx + 0.03, wy + 0.08, z + 0.07).y, 1.8, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // trailer box
  const tw = w;
  const td = d * 0.64;
  metalBox(ctx, x, y, z + 0.14, tw, td, 0.68, trailerColor, { lw: 0.9, seams: 1, outline: 'rgba(24,38,52,0.4)' });
  // trailer side ribs and logo stripe
  faceY(ctx, x + 0.04, x + tw - 0.04, y + td + 0.004, z + 0.68, z + 0.76, cabColor, { highlight: false, lw: 0.5 });
  faceY(ctx, x + 0.1, x + tw - 0.1, y + td + 0.005, z + 0.5, z + 0.58, alpha(cabColor, 0.75), { highlight: false });
  for (let i = 0; i < 4; i++) {
    lineY(ctx, x + 0.12 + i * 0.22, y + td + 0.006, z + 0.24, z + 0.46, 'rgba(24,38,52,0.14)', 0.9);
  }
  // rear doors
  faceY(ctx, x + 0.03, x + tw - 0.03, y + 0.004, z + 0.2, z + 0.78, shade(trailerColor, -0.14), { highlight: false, outline: 'rgba(24,38,52,0.4)', lw: 0.7 });
  lineY(ctx, x + tw / 2, y + 0.006, z + 0.2, z + 0.78, 'rgba(24,38,52,0.4)', 1.0);
  // cab
  const cd = d * 0.27;
  const cy0 = y + td + 0.025;
  metalBox(ctx, x + 0.05, cy0, z + 0.12, w - 0.1, cd, 0.52, cabColor, { lw: 0.9, outline: 'rgba(24,38,52,0.4)' });
  // windshield
  faceY(ctx, x + 0.12, x + w - 0.12, cy0 + cd + 0.004, z + 0.42, z + 0.58, M.glassDeep, { highlight: false, outline: 'rgba(255,255,255,0.5)', lw: 0.6 });
  faceY(ctx, x + 0.15, x + 0.36, cy0 + cd + 0.006, z + 0.45, z + 0.56, 'rgba(255,255,255,0.35)', { highlight: false });
  // grille, headlights, bumper
  faceY(ctx, x + 0.2, x + w - 0.2, cy0 + cd + 0.005, z + 0.28, z + 0.38, shade(cabColor, -0.34), { highlight: false });
  for (const hx of [x + 0.12, x + w - 0.18]) {
    faceY(ctx, hx, hx + 0.06, cy0 + cd + 0.006, z + 0.3, z + 0.36, '#FFF4C2', { highlight: false });
  }
  faceY(ctx, x + 0.03, x + w - 0.03, cy0 + cd + 0.008, z + 0.16, z + 0.22, M.graphite, { highlight: false });
}

function cameraPole(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, h: number, color: string = M.steel, accent: string = C.indigo): void {
  metalBox(ctx, x - 0.035, y - 0.035, z, 0.07, 0.07, h, color, { lw: 0.6 });
  // arm
  line3(ctx, x, y, z + h - 0.08, x + 0.2, y + 0.12, z + h - 0.08, color, 2.0);
  // camera housing
  const cx = x + 0.24;
  const cy = y + 0.15;
  metalBox(ctx, cx - 0.08, cy - 0.05, z + h - 0.12, 0.2, 0.13, 0.1, M.offWhite, { lw: 0.6, outline: 'rgba(24,38,52,0.45)' });
  faceY(ctx, cx - 0.03, cx + 0.07, cy + 0.082, z + h - 0.095, z + h - 0.045, '#1E2832', { highlight: false, lw: 0.5 });
  statusLed(ctx, cx + 0.02, cy + 0.085, z + h - 0.06, accent, 1.5, true);
}

function fenceSegment(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  z: number,
  h = 0.76,
  posts = 4,
): void {
  // posts
  for (let i = 0; i <= posts; i++) {
    const t = i / posts;
    const px = x0 + (x1 - x0) * t;
    const py = y0 + (y1 - y0) * t;
    line3(ctx, px, py, z, px, py, z + h, M.steelDark, 2.4);
    line3(ctx, px, py, z, px, py, z + h, 'rgba(255,255,255,0.45)', 0.8);
    const top = project(px, py, z + h);
    ctx.fillStyle = M.steel;
    ctx.beginPath();
    ctx.arc(top.x, top.y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  // chain-link mesh
  ctx.save();
  const a = project(x0, y0, z + 0.06);
  const b = project(x1, y1, z + h - 0.04);
  const top0 = project(x0, y0, z + h - 0.04);
  const top1 = project(x1, y1, z + h - 0.04);
  ctx.strokeStyle = 'rgba(112,132,148,0.62)';
  ctx.lineWidth = 0.8;
  const steps = 16;
  for (let i = -steps; i < steps; i++) {
    const t0 = i / steps;
    const t1 = t0 + 0.5;
    const p0 = project(x0 + (x1 - x0) * Math.max(0, Math.min(1, t0)), y0 + (y1 - y0) * Math.max(0, Math.min(1, t0)), z + 0.06);
    const p1 = project(x0 + (x1 - x0) * Math.max(0, Math.min(1, t1)), y0 + (y1 - y0) * Math.max(0, Math.min(1, t1)), z + h - 0.04);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  // Top and bottom rails
  ctx.strokeStyle = 'rgba(112,132,148,0.85)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(top0.x, top0.y);
  ctx.lineTo(top1.x, top1.y);
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  // barbed wire
  ctx.strokeStyle = 'rgba(84,104,120,0.75)';
  ctx.lineWidth = 1.0;
  for (const dz of [0.06, 0.12]) {
    const p0 = project(x0, y0, z + h + dz);
    const p1 = project(x1, y1, z + h + dz);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  ctx.restore();
}

function bollard(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, h = 0.34, color: string = M.safetyYellow): void {
  metalBox(ctx, x - 0.045, y - 0.045, z, 0.09, 0.09, h, color, { lw: 0.6, outline: 'rgba(24,38,52,0.4)' });
  faceY(ctx, x - 0.041, x + 0.041, y + 0.046, z + h * 0.58, z + h * 0.7, M.graphite, { highlight: false });
  faceX(ctx, x + 0.046, y - 0.041, y + 0.041, z + h * 0.58, z + h * 0.7, M.graphite, { highlight: false });
  const top = project(x, y, z + h + 0.004);
  ctx.fillStyle = shade(color, 0.14);
  ctx.beginPath();
  ctx.arc(top.x, top.y, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

function planter(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, w = 0.4, d = 0.24, flower: string = C.coral): void {
  metalBox(ctx, x, y, z, w, d, 0.17, M.offWhite, { lw: 0.6, outline: 'rgba(24,38,52,0.35)' });
  faceTop(ctx, x + 0.03, y + 0.03, z + 0.17, w - 0.06, d - 0.06, '#8CCB78', { sheen: false, outline: 'rgba(40,80,40,0.25)', lw: 0.5 });
  bush(ctx, x + w * 0.38, y + d * 0.5, z + 0.17, Math.min(w, d) * 0.34, '#77C77C');
  flowerClump(ctx, x + w * 0.72, y + d * 0.55, z + 0.2, flower, 4);
}

function roofGarden(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, w: number, d: number): void {
  faceTop(ctx, x, y, z, w, d, '#9ED88A', { outline: 'rgba(48,92,54,0.3)', lw: 0.7, sheen: false });
  // low parapet lip
  const n = Math.max(5, Math.round(w * 2.2));
  for (let i = 0; i < n; i++) {
    const px = x + 0.08 + ((i * 37) % 100) / 100 * (w - 0.16);
    const py = y + 0.08 + ((i * 53 + 11) % 100) / 100 * (d - 0.12);
    const r = 0.07 + (i % 3) * 0.02;
    bush(ctx, px, py, z + 0.01, r, i % 3 === 0 ? '#6FBF78' : i % 3 === 1 ? '#83CE82' : '#5FB270');
  }
  for (let i = 0; i < 4; i++) {
    flowerClump(ctx, x + 0.25 + i * (w / 4.4), y + d - 0.1, z + 0.03, i % 2 === 0 ? '#FFB3C7' : '#FFE38A', 3);
  }
}

/* ------------------------------------------------------------------ */
/* 1. Immersion R&D lab                                               */
/* ------------------------------------------------------------------ */

export const drawImmersionLab: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy } = objRect(e);
  if (!e.built) {
    const gh = drawGhost(e, C.teal, 0.75, e.state.stage >= 4 ? 'Immersion lab · ready to build' : 'Immersion R&D · Stage 4');
    // small glass greenhouse silhouette as a hint of what will come
    const gx = ox + 1.0, gy = oy + 0.5, gw = 1.9, gd = 0.95, ghH = 0.78;
    metalBox(ctx, gx, gy, 0.04, gw, gd, ghH, '#CFEFEA', {
      top: 'rgba(225,250,248,0.8)',
      left: 'rgba(172,232,226,0.55)',
      right: 'rgba(139,218,214,0.55)',
      outline: 'rgba(255,255,255,0.85)',
      lw: 1.2,
      bevel: false,
    });
    for (let i = 0; i <= 4; i++) line3(ctx, gx + (i / 4) * gw, gy, 0.04 + ghH, gx + (i / 4) * gw, gy + gd, 0.04 + ghH, '#FFFFFF', 2.0);
    return Math.max(gh, 0.95);
  }

  const tier = Math.max(1, e.tier);
  concretePad(ctx, ox + 0.18, oy + 0.24, 3.65, 1.52, 0.04, { color: M.concreteLight, cut: 0.14, joints: 3 });
  // epoxy floor accent
  faceTop(ctx, ox + 0.28, oy + 0.34, 0.045, 3.42, 1.3, '#E9F3F4', { sheen: false });
  faceY(ctx, ox + 1.95, ox + 2.05, oy + 1.64, 0.045, 0.055, alpha(M.coolant, 0.8), { highlight: false });

  // Rear lab wall with glazed observation strip and violet/teal science band
  const wallX = ox + 0.26, wallY = oy + 0.3, wallW = 3.48, wallH = 1.12;
  metalBox(ctx, wallX, wallY, 0.04, wallW, 0.12, wallH, M.offWhite, { seams: 4, lw: 0.9, outline: 'rgba(24,38,52,0.28)' });
  faceY(ctx, wallX + 0.02, wallX + wallW - 0.02, wallY + 0.123, 0.04 + wallH - 0.22, 0.04 + wallH - 0.08, M.fiber, { highlight: false });
  faceY(ctx, wallX + 0.02, wallX + wallW - 0.02, wallY + 0.124, 0.04 + wallH - 0.255, 0.04 + wallH - 0.225, M.coolant, { highlight: false });
  // lab windows on rear wall
  for (let i = 0; i < 3; i++) {
    const wx0 = wallX + 0.35 + i * 1.02;
    glassY(ctx, wx0, wx0 + 0.72, wallY + 0.125, 0.38, 0.82, { cols: 2, rows: 1, frame: 'rgba(255,255,255,0.92)', lw: 0.9 });
  }
  // West cutaway wall
  metalBox(ctx, ox + 0.26, oy + 0.42, 0.04, 0.12, 1.18, 1.05, M.offWhite, { lw: 0.9, outline: 'rgba(24,38,52,0.28)' });
  faceX(ctx, ox + 0.265, oy + 0.45, oy + 1.58, 0.86, 0.98, M.fiber, { highlight: false });
  faceX(ctx, ox + 0.266, oy + 0.45, oy + 1.58, 0.99, 1.01, M.coolant, { highlight: false });

  // Main immersion tank: stainless frame, glass sides, dielectric fluid and boards
  const tank = (tx: number, ty: number, tw: number, td: number, th: number, boards: number, seed: number) => {
    metalBox(ctx, tx - 0.04, ty - 0.04, 0.045, tw + 0.08, td + 0.08, 0.12, M.graphiteMid, { lw: 0.7 });
    // dark interior back + fluid body
    faceY(ctx, tx, tx + tw, ty + td, 0.165, 0.165 + th - 0.1, '#1E4A59', { highlight: false, outline: 'rgba(18,36,46,0.4)', lw: 0.8 });
    faceX(ctx, tx + tw, ty, ty + td, 0.165, 0.165 + th - 0.1, '#173D4B', { highlight: false, outline: 'rgba(18,36,46,0.4)', lw: 0.8 });
    // fluid volume gradient on front
    const p = pts3([
      [tx + 0.03, ty + td + 0.002, 0.2],
      [tx + tw - 0.03, ty + td + 0.002, 0.2],
      [tx + tw - 0.03, ty + td + 0.002, 0.165 + th - 0.07],
      [tx + 0.03, ty + td + 0.002, 0.165 + th - 0.07],
    ]);
    const g = ctx.createLinearGradient(p[3].x, p[3].y, p[0].x, p[0].y);
    g.addColorStop(0, 'rgba(150,238,244,0.82)');
    g.addColorStop(0.45, 'rgba(77,196,214,0.8)');
    g.addColorStop(1, 'rgba(46,118,148,0.92)');
    fillPoly(ctx, p, g);
    // submerged server boards with chips and gold traces
    for (let i = 0; i < boards; i++) {
      const bx = tx + 0.16 + i * ((tw - 0.36) / Math.max(1, boards - 1 || 1));
      const bw = Math.min(0.26, (tw - 0.36) / Math.max(1, boards));
      faceY(ctx, bx, bx + bw, ty + td + 0.006, 0.27, 0.165 + th - 0.17, 'rgba(24,64,70,0.9)', {
        highlight: false,
        outline: 'rgba(180,255,245,0.35)',
        lw: 0.6,
      });
      // GPU chips
      for (let k = 0; k < 2; k++) {
        faceY(ctx, bx + 0.035, bx + bw - 0.035, ty + td + 0.009, 0.35 + k * 0.17, 0.46 + k * 0.17, 'rgba(216,226,228,0.9)', { highlight: false });
        faceY(ctx, bx + 0.06, bx + bw - 0.06, ty + td + 0.012, 0.365 + k * 0.17, 0.445 + k * 0.17, 'rgba(242,196,74,0.92)', { highlight: false });
        faceY(ctx, bx + 0.075, bx + bw - 0.075, ty + td + 0.014, 0.38 + k * 0.17, 0.43 + k * 0.17, 'rgba(70,90,100,0.9)', { highlight: false });
      }
      // gold PCB edge and status LED
      faceY(ctx, bx + 0.06, bx + bw - 0.06, ty + td + 0.01, 0.24, 0.255, 'rgba(236,192,92,0.95)', { highlight: false });
      statusLed(ctx, bx + bw - 0.07, ty + td + 0.016, 0.58 + (i % 2) * 0.05, i % 2 === 0 ? M.ledGreen : M.ledBlue, 1.6, true);
    }
    // fluid surface
    faceTop(ctx, tx + 0.035, ty + 0.035, 0.165 + th - 0.06, tw - 0.07, td - 0.07, '#57C9DE', { outline: 'rgba(220,255,255,0.65)', lw: 0.9 });
    // surface ripples
    for (let i = 0; i < 3; i++) {
      const rp = project(tx + 0.3 + i * (tw - 0.6) / 2, ty + td * 0.55, 0.165 + th - 0.055);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, 9 + i * 2, 4.2 + i, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // glass front with reflections and stainless frame
    faceY(ctx, tx, tx + tw, ty + td + 0.002, 0.165 + th - 0.1, 0.165 + th, 'rgba(210,244,250,0.25)', { highlight: false });
    ctx.save();
    const pp = pts3([
      [tx + 0.03, ty + td + 0.015, 0.22],
      [tx + tw - 0.03, ty + td + 0.015, 0.22],
      [tx + tw - 0.03, ty + td + 0.015, 0.165 + th - 0.08],
      [tx + 0.03, ty + td + 0.015, 0.165 + th - 0.08],
    ]);
    ctx.beginPath();
    pp.forEach((q, i) => (i === 0 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y)));
    ctx.closePath();
    ctx.clip();
    for (let i = 0; i < 2; i++) {
      const a = project(tx + 0.16 + i * tw * 0.44, ty + td + 0.016, 0.165 + th - 0.08);
      const b = project(tx + 0.36 + i * tw * 0.44, ty + td + 0.016, 0.22);
      ctx.strokeStyle = 'rgba(255,255,255,0.36)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
    // bubbles
    if (!e.reduceMotion) {
      for (let i = 0; i < 6; i++) {
        const bx = tx + 0.16 + (((i * 47 + seed * 13) % 100) / 100) * (tw - 0.32);
        const t = (e.time * 0.36 + i * 0.19 + seed * 0.11) % 1;
        const by = ty + td * (0.35 + ((i * 13) % 10) / 28);
        const bp = project(bx, by, 0.24 + t * (th - 0.2));
        ctx.strokeStyle = alpha('#FFFFFF', 0.78 * (1 - t * 0.45));
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, 1.8 + (i % 3) * 0.9, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    // stainless frame edges
    const fr = 0.035;
    for (const [px, py] of [
      [tx, ty],
      [tx + tw - fr, ty],
      [tx, ty + td - fr],
      [tx + tw - fr, ty + td - fr],
    ] as Array<[number, number]>) {
      metalBox(ctx, px, py, 0.045, fr, fr, th + 0.08, M.stainless, { lw: 0.6, outline: 'rgba(24,38,52,0.3)' });
    }
    // top rim rails
    metalBox(ctx, tx - 0.03, ty + td - 0.04, 0.045 + th + 0.06, tw + 0.06, 0.06, 0.055, M.stainless, { lw: 0.6 });
    metalBox(ctx, tx - 0.03, ty, 0.045 + th + 0.06, tw + 0.06, 0.06, 0.055, M.stainless, { lw: 0.6 });
    // side glass highlight
    faceX(ctx, tx + tw + 0.003, ty + 0.08, ty + td - 0.08, 0.24, 0.165 + th - 0.12, 'rgba(154,236,244,0.3)', { highlight: false });
    return 0.165 + th + 0.12;
  };

  tank(ox + 0.58, oy + 0.65, 1.55, 0.72, 0.66, 3, 1);
  tank(ox + 2.28, oy + 0.66, 0.78, 0.68, 0.56, 2, 2);

  // Heat exchanger + pump skid at right rear
  const hx = ox + 3.18, hy = oy + 0.48;
  metalBox(ctx, hx, hy, 0.045, 0.5, 0.68, 0.86, M.steel, { lw: 0.8, outline: 'rgba(24,38,52,0.32)', seams: 1 });
  faceY(ctx, hx + 0.06, hx + 0.44, hy + 0.684, 0.22, 0.74, '#DDE4E8', { highlight: false, outline: 'rgba(24,38,52,0.28)', lw: 0.6 });
  for (let i = 0; i < 5; i++) {
    faceY(ctx, hx + 0.09, hx + 0.41, hy + 0.688, 0.27 + i * 0.085, 0.3 + i * 0.085, M.coolantWarm, { highlight: false });
  }
  gauge(ctx, hx + 0.25, hy + 0.695, 0.62, 0.055, 0.68);
  roofVent(ctx, hx + 0.2, hy + 0.25, 0.045 + 0.86, 0.075, 0.16, M.steel);

  // Pipes from tanks to heat exchanger
  pipe(ctx, [[ox + 2.13, oy + 0.86, 0.51], [ox + 2.85, oy + 0.86, 0.51], [ox + 3.3, oy + 0.86, 0.51]], M.coolant, 0.035, { joints: true });
  pipe(ctx, [[ox + 2.13, oy + 1.12, 0.66], [ox + 2.92, oy + 1.12, 0.66], [ox + 3.42, oy + 1.12, 0.66]], M.coolantWarm, 0.032, { joints: true });
  pipe(ctx, [[ox + 1.28, oy + 1.36, 0.36], [ox + 1.85, oy + 1.36, 0.36], [ox + 2.28, oy + 1.34, 0.36]], M.coolant, 0.03, { joints: true });

  // Control console with glowing screens
  const cx = ox + 2.68, cy = oy + 1.22;
  metalBox(ctx, cx, cy, 0.045, 0.62, 0.38, 0.62, M.offWhite, { lw: 0.8, outline: 'rgba(24,38,52,0.35)' });
  faceY(ctx, cx + 0.06, cx + 0.56, cy + 0.384, 0.38, 0.58, '#BDEAF6', { highlight: false, outline: 'rgba(24,38,52,0.3)', lw: 0.6 });
  faceY(ctx, cx + 0.1, cx + 0.32, cy + 0.388, 0.43, 0.52, alpha(M.coolant, 0.95), { highlight: false });
  faceY(ctx, cx + 0.36, cx + 0.5, cy + 0.388, 0.44, 0.5, alpha(M.fiber, 0.9), { highlight: false });
  statusLed(ctx, cx + 0.12, cy + 0.39, 0.33, M.ledGreen, 1.7);
  statusLed(ctx, cx + 0.2, cy + 0.39, 0.33, M.ledAmber, 1.7);

  // Overhead service pipes and gantry light
  pipe(ctx, [[ox + 0.42, oy + 0.42, 1.36], [ox + 3.7, oy + 0.42, 1.36]], M.coolant, 0.034, { joints: true });
  pipe(ctx, [[ox + 0.42, oy + 0.54, 1.28], [ox + 3.7, oy + 0.54, 1.28]], M.coolantWarm, 0.03, { joints: true });
  for (const px of [ox + 0.42, ox + 2.05, ox + 3.68]) {
    line3(ctx, px, oy + 0.42, 1.2, px, oy + 0.42, 1.4, M.steelDark, 1.6);
  }

  tinyPerson(ctx, ox + 2.2, oy + 1.42, 0.05, '#FFFFFF', C.aqua);
  tinyPerson(ctx, ox + 3.45, oy + 1.35, 0.05, M.fiber, '#FFFFFF');

  if (e.zoom > 1.05) {
    worldChip(ctx, project(ox + 1.9, oy + 0.22, 1.58).x, project(ox + 1.9, oy + 0.22, 1.58).y, tier >= 2 ? 'Immersion R&D · 2-phase' : 'Immersion R&D basin', {
      zoom: e.zoom,
      size: 8,
      bg: 'rgba(255,255,255,0.93)',
      color: C.inkSoft,
      border: alpha(C.teal, 0.55),
    });
  }
  drawBuildBits(e, ox + 0.45, oy + 1.55, 1.5, 0.08, 1.0);
  return 1.42;
};

/* ------------------------------------------------------------------ */
/* 2. Fab Lab (burn-in / R&D)                                         */
/* ------------------------------------------------------------------ */

export const drawFabLab: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy } = objRect(e);
  const tier = e.tier;
  if (!e.built) {
    const gh = drawGhost(e, C.mint, 0.75, 'Fab Lab · burn-in & R&D');
    // ghost workshop hint
    metalBox(ctx, ox + 0.4, oy + 0.55, 0.04, 2.0, 1.3, 0.78, C.mint, {
      top: alpha(C.mint, 0.12),
      left: alpha(C.mint, 0.09),
      right: alpha(C.mint, 0.06),
      outline: alpha(C.mint, 0.45),
      lw: 1.0,
      bevel: false,
    });
    return Math.max(gh, 1.05);
  }

  concretePad(ctx, ox + 0.18, oy + 0.28, 3.65, 2.44, 0.04, { color: M.concreteLight, cut: 0.14, joints: 3 });
  // stained workshop apron
  faceTop(ctx, ox + 0.35, oy + 1.82, 0.045, 3.25, 0.74, '#DDE2E2', { sheen: false });
  const bx = ox + 0.32, by = oy + 0.44, bw = 2.24, bd = 1.52, bh = 1.04 + (tier >= 3 ? 0.18 : 0);
  groundShadow(ctx, bx, by, bw, bd, 0.045, 0.22);

  // Main workshop shell: white insulated panel walls with green industrial band
  metalBox(ctx, bx, by, 0.045, bw, bd, bh, M.offWhite, { seams: 4, lw: 0.95, outline: 'rgba(24,38,52,0.22)', shadow: false });
  // green fascia + thin dark line
  faceY(ctx, bx + 0.02, bx + bw - 0.02, by + bd + 0.003, 0.045 + bh - 0.24, 0.045 + bh - 0.09, M.safetyGreen, { highlight: false });
  faceY(ctx, bx + 0.02, bx + bw - 0.02, by + bd + 0.004, 0.045 + bh - 0.275, 0.045 + bh - 0.245, M.graphite, { highlight: false });
  faceX(ctx, bx + bw + 0.003, by + 0.02, by + bd - 0.02, 0.045 + bh - 0.24, 0.045 + bh - 0.09, shade(M.safetyGreen, -0.14), { highlight: false });

  // Parapet + roof equipment
  drawCap(ctx, bx - 0.06, by - 0.05, 0.045 + bh, bw + 0.12, bd + 0.1, 0.075, M.roof, { outlineWidth: 0.7 });
  roofUnit(ctx, bx + 0.26, by + 0.25, 0.045 + bh + 0.08, 0.46, 0.34, 0.18, M.aluminum);
  roofVent(ctx, bx + 1.05, by + 0.3, 0.045 + bh + 0.08, 0.09, 0.2, M.steel);
  roofVent(ctx, bx + 1.35, by + 0.32, 0.045 + bh + 0.08, 0.08, 0.16, M.steel);
  roofPipe(ctx, [[bx + 0.32, by + 0.72, 0.045 + bh + 0.1], [bx + 1.85, by + 0.72, 0.045 + bh + 0.1], [bx + 1.95, by + 0.5, 0.045 + bh + 0.1]], M.steelDark, 0.022, true);
  // roof hatch and safety rails
  metalBox(ctx, bx + 1.66, by + 0.22, 0.045 + bh + 0.075, 0.34, 0.28, 0.1, M.steel, { lw: 0.6 });
  for (let i = 0; i < 3; i++) {
    line3(ctx, bx + 0.1 + i * 0.98, by + 1.38, 0.045 + bh + 0.08, bx + 0.1 + i * 0.98, by + 1.38, 0.045 + bh + 0.32, M.safetyYellowDeep, 1.8);
  }
  line3(ctx, bx + 0.1, by + 1.38, 0.045 + bh + 0.32, bx + 2.06, by + 1.38, 0.045 + bh + 0.32, M.safetyYellowDeep, 1.8);

  const yF = by + bd;
  // Large roll-up bay door, half open, with lit workshop interior
  const dx0 = bx + 0.18, dx1 = bx + 1.26, dz0 = 0.09, dz1 = 0.045 + bh - 0.16;
  // door frame and hazard stripes
  faceY(ctx, dx0 - 0.05, dx1 + 0.05, yF + 0.004, dz0 - 0.035, dz1 + 0.055, M.graphiteMid, { highlight: false, outline: 'rgba(18,28,36,0.45)', lw: 0.7 });
  hazardBandY(ctx, dx0 - 0.045, dx0 - 0.01, yF + 0.007, dz0, dz1 + 0.04, { stripes: 5, lw: 5 });
  hazardBandY(ctx, dx1 + 0.01, dx1 + 0.045, yF + 0.007, dz0, dz1 + 0.04, { stripes: 5, lw: 5 });
  // interior: warm workshop glow
  faceY(ctx, dx0, dx1, yF + 0.006, dz0, dz1, '#3D4B55', { top: '#5A6972', bottom: '#2A343C', highlight: false });
  // back wall shelves with GPU boxes
  faceY(ctx, dx0 + 0.06, dx1 - 0.06, yF + 0.008, dz0 + 0.08, dz0 + 0.55, '#2F3C45', { highlight: false });
  for (let i = 0; i < 4; i++) {
    faceY(ctx, dx0 + 0.1 + i * 0.25, dx0 + 0.27 + i * 0.25, yF + 0.01, dz0 + 0.2 + (i % 2) * 0.16, dz0 + 0.34 + (i % 2) * 0.16, i % 2 === 0 ? M.safetyYellow : M.steel, { highlight: false, outline: 'rgba(18,28,36,0.4)', lw: 0.5 });
  }
  // workbench and bench-mounted burn-in rack inside
  faceY(ctx, dx0 + 0.08, dx1 - 0.3, yF + 0.011, dz0 + 0.02, dz0 + 0.17, '#C99A63', { highlight: false, outline: 'rgba(30,20,10,0.4)', lw: 0.6 });
  faceY(ctx, dx0 + 0.14, dx0 + 0.42, yF + 0.013, dz0 + 0.17, dz0 + 0.36, '#1F272E', { highlight: false, outline: 'rgba(200,230,240,0.35)', lw: 0.5 });
  for (let i = 0; i < 3; i++) {
    faceY(ctx, dx0 + 0.17 + i * 0.075, dx0 + 0.21 + i * 0.075, yF + 0.015, dz0 + 0.2, dz0 + 0.34, '#DCE6EA', { highlight: false });
    statusLed(ctx, dx0 + 0.195 + i * 0.075, yF + 0.016, dz0 + 0.31, i === 1 ? M.ledGreen : M.ledBlue, 1.3, true);
  }
  faceY(ctx, dx0 + 0.68, dx0 + 0.94, yF + 0.012, dz0 + 0.1, dz0 + 0.2, '#C8D8E2', { highlight: false });
  faceY(ctx, dx0 + 0.72, dx0 + 0.9, yF + 0.014, dz0 + 0.13, dz0 + 0.18, '#8CCCE8', { highlight: false });
  // technician silhouette inside
  faceY(ctx, dx0 + 0.48, dx0 + 0.58, yF + 0.014, dz0 + 0.05, dz0 + 0.32, alpha(M.safetyOrange, 0.95), { highlight: false });
  // half-lowered slatted door
  const doorBottom = dz0 + 0.56;
  faceY(ctx, dx0, dx1, yF + 0.016, doorBottom, dz1, '#D6DEE2', { highlight: false, outline: 'rgba(24,38,52,0.35)', lw: 0.7 });
  const slats = 7;
  for (let i = 0; i < slats; i++) {
    const z = doorBottom + ((i + 0.5) / slats) * (dz1 - doorBottom);
    faceY(ctx, dx0 + 0.03, dx1 - 0.03, yF + 0.019, z - 0.012, z + 0.012, i % 2 === 0 ? 'rgba(255,255,255,0.35)' : 'rgba(60,78,92,0.22)', { highlight: false });
  }
  faceY(ctx, dx0 - 0.02, dx1 + 0.02, yF + 0.02, doorBottom - 0.025, doorBottom, M.graphiteMid, { highlight: false });

  // green cross + burn-in status board on front wall right of door
  const gx = bx + 1.52, gz = 0.045 + bh - 0.38;
  faceY(ctx, gx - 0.15, gx + 0.15, yF + 0.005, gz - 0.15, gz + 0.15, '#FFFFFF', { highlight: false, outline: 'rgba(24,38,52,0.3)', lw: 0.7 });
  faceY(ctx, gx - 0.045, gx + 0.045, yF + 0.009, gz - 0.115, gz + 0.115, M.safetyGreen, { highlight: false });
  faceY(ctx, gx - 0.115, gx + 0.115, yF + 0.009, gz - 0.045, gz + 0.045, M.safetyGreen, { highlight: false });
  for (let k = 0; k < 4; k++) {
    const blink = e.reduceMotion ? 0.8 : 0.5 + 0.5 * Math.sin(e.time * 2.2 + k);
    statusLed(ctx, bx + 1.82 + (k % 2) * 0.12, yF + 0.012, 0.62 - Math.floor(k / 2) * 0.13, k === 3 ? M.ledAmber : M.ledGreen, 1.8, true);
    void blink;
  }
  // personnel door on right
  doorY(ctx, bx + 1.74, bx + 2.06, yF + 0.004, 0.09, 0.045 + bh - 0.42, { color: M.steel, label: 'LAB', window: true });

  // side face windows, vents and equipment door
  glassX(ctx, bx + bw + 0.004, by + 0.2, by + 0.72, 0.58, 0.045 + bh - 0.26, { cols: 2, rows: 1, frame: 'rgba(245,250,252,0.9)', lw: 0.9 });
  ventX(ctx, bx + bw + 0.005, by + 0.86, by + 1.34, 0.26, 0.6, { slats: 6, frame: M.steelDark });
  doorX(ctx, bx + bw + 0.005, by + 0.88, by + 1.28, 0.09, 0.045 + bh - 0.38, { color: shade(M.steel, -0.05) });
  faceY(ctx, bx + 0.02, bx + bw - 0.02, yF + 0.006, 0.045 + 0.03, 0.045 + 0.09, '#B7C3CB', { highlight: false });

  // Burn-in rack outside (dark cabinet with green LEDs) — signature object
  const rx = ox + 2.86, ry = oy + 0.6, rw = 0.42, rd = 0.6, rh = 1.1;
  metalBox(ctx, rx, ry, 0.045, rw, rd, rh, M.graphiteMid, { lw: 0.8, outline: 'rgba(18,28,36,0.5)', shadow: true });
  faceY(ctx, rx + 0.04, rx + rw - 0.04, ry + rd + 0.004, 0.15, 0.045 + rh - 0.12, '#141A20', { highlight: false, outline: 'rgba(200,230,240,0.22)', lw: 0.6 });
  for (let i = 0; i < 5; i++) {
    const z = 0.22 + i * 0.15;
    faceY(ctx, rx + 0.07, rx + rw - 0.07, ry + rd + 0.008, z, z + 0.085, i % 2 === 0 ? '#27323C' : '#202932', { highlight: false, outline: 'rgba(180,215,230,0.2)', lw: 0.5 });
    faceY(ctx, rx + 0.09, rx + rw * 0.5, ry + rd + 0.011, z + 0.03, z + 0.055, alpha(i === 3 ? M.safetyOrange : M.safetyGreen, 0.85), { highlight: false });
    statusLed(ctx, rx + rw - 0.11, ry + rd + 0.012, z + 0.045, i === 3 ? M.ledAmber : M.ledGreen, 1.4, true);
  }
  ventY(ctx, rx + 0.08, rx + rw - 0.08, ry + rd + 0.006, 0.045 + rh - 0.14, 0.045 + rh - 0.04, { slats: 3, frame: M.steelDark });
  roofVent(ctx, rx + rw / 2, ry + rd / 2, 0.045 + rh, 0.08, 0.16, M.steel);
  // cable from rack to building
  pipe(ctx, [[rx + 0.02, ry + rd * 0.6, 0.14], [bx + bw + 0.02, ry + rd * 0.6, 0.14]], M.cable, 0.025, { joints: false });

  // Spare GPU crates on a pallet in the foreground
  const px = ox + 2.96, py = oy + 1.55;
  faceTop(ctx, px, py + 0.28, 0.05, 0.9, 0.5, '#C79A66', { sheen: false, outline: 'rgba(70,45,20,0.4)', lw: 0.6 });
  for (let i = 0; i < 4; i++) faceY(ctx, px + i * 0.24, px + i * 0.24 + 0.075, py + 0.78, 0.045, 0.09, '#8B6337', { highlight: false });
  for (let i = 0; i < 2; i++) {
    const cxp = px + 0.05 + i * 0.42;
    metalBox(ctx, cxp, py + 0.06, 0.09, 0.36, 0.36, 0.34, '#E9D7B8', { lw: 0.7, outline: 'rgba(70,45,20,0.35)' });
    faceY(ctx, cxp + 0.06, cxp + 0.3, py + 0.424, 0.19, 0.3, alpha(i === 0 ? M.safetyGreen : C.gold, 0.95), { highlight: false });
    stencil(ctx, i === 0 ? 'GPU' : 'RMA', cxp + 0.18, py + 0.43, 0.25, { size: 6.5, color: '#24313D', bold: true });
  }
  // tool cart
  metalBox(ctx, ox + 0.42, oy + 2.18, 0.045, 0.5, 0.3, 0.44, M.safetyOrange, { lw: 0.7, outline: 'rgba(24,38,52,0.4)', seams: 2 });
  faceY(ctx, ox + 0.46, ox + 0.88, oy + 2.484, 0.08, 0.15, M.graphiteMid, { highlight: false });
  faceY(ctx, ox + 0.46, ox + 0.88, oy + 2.486, 0.25, 0.32, M.graphiteMid, { highlight: false });
  for (const wx of [ox + 0.52, ox + 0.82]) {
    for (const wy of [oy + 2.2, oy + 2.44]) {
      ctx.fillStyle = M.rubber;
      ctx.beginPath();
      ctx.arc(project(wx, wy, 0.06).x, project(wx, wy, 0.06).y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Tier 1: open rack on a lift near the corner
  if (tier >= 1) {
    const lx = ox + 3.4, ly = oy + 1.0;
    metalBox(ctx, lx, ly, 0.045, 0.44, 0.38, 0.12, M.safetyYellow, { lw: 0.6 });
    metalBox(ctx, lx + 0.06, ly + 0.06, 0.16, 0.32, 0.26, 0.66, M.graphiteMid, { lw: 0.7 });
    faceY(ctx, lx + 0.1, lx + 0.34, ly + 0.324, 0.26, 0.72, '#161C22', { highlight: false, outline: 'rgba(200,230,240,0.25)', lw: 0.5 });
    for (let k = 0; k < 4; k++) {
      faceY(ctx, lx + 0.13, lx + 0.31, ly + 0.328, 0.33 + k * 0.085, 0.375 + k * 0.085, k % 2 === 0 ? M.safetyGreen : '#3A4752', { highlight: false });
    }
    line3(ctx, lx + 0.2, ly + 0.2, 0.82, lx - 0.05, ly + 0.2, 1.05, M.steelDark, 2.0);
  }

  // Tier 2+: glass liquid-cooling test-loop annex
  if (tier >= 2) {
    const ax = ox + 2.8, ay = oy + 0.42, aw = 0.98, ad = 0.86, ah = 1.16;
    groundShadow(ctx, ax, ay, aw, ad, 0.045, 0.18);
    metalBox(ctx, ax, ay, 0.045, aw, ad, 0.12, M.graphiteMid, { lw: 0.6 });
    // glass enclosure
    glassY(ctx, ax + 0.04, ax + aw - 0.04, ay + ad, 0.16, 0.045 + ah, { cols: 2, rows: 2, frame: 'rgba(245,250,252,0.95)', lw: 1.2 });
    glassX(ctx, ax + aw, ay + 0.04, ay + ad - 0.04, 0.16, 0.045 + ah, { cols: 2, rows: 2, frame: 'rgba(245,250,252,0.9)', lw: 1.1 });
    // corner frame posts
    for (const [fx, fy] of [[ax, ay], [ax + aw, ay], [ax + aw, ay + ad], [ax, ay + ad]] as Array<[number, number]>) {
      line3(ctx, fx, fy, 0.045, fx, fy, 0.045 + ah + 0.04, M.steelLight, 2.2);
    }
    // test loop: aqua supply, coral return, pump, plate exchanger
    pipe(ctx, [[ax + 0.2, ay + 0.5, 0.24], [ax + 0.78, ay + 0.5, 0.24], [ax + 0.78, ay + 0.5, 0.92], [ax + 0.28, ay + 0.5, 0.92]], M.coolant, 0.03, { joints: true });
    pipe(ctx, [[ax + 0.28, ay + 0.5, 0.92], [ax + 0.28, ay + 0.5, 0.36], [ax + 0.2, ay + 0.5, 0.36]], M.coolantWarm, 0.026, { joints: true });
    metalBox(ctx, ax + 0.52, ay + 0.28, 0.16, 0.2, 0.24, 0.28, M.steelLight, { lw: 0.6 });
    faceY(ctx, ax + 0.55, ax + 0.69, ay + 0.524, 0.22, 0.38, M.coolant, { highlight: false });
    roofVent(ctx, ax + 0.62, ay + 0.4, 0.44, 0.06, 0.1, M.steel);
    drawCylinder(ctx, ax + 0.26, ay + 0.62, 0.16, 0.11, 0.24, M.coolant, { segments: 10, topColor: M.coolantLight, outlineWidth: 0.5, highlight: false });
    // robot arm or glass coil detail
    if (tier < 3) {
      line3(ctx, ax + 0.68, ay + 0.3, 0.3, ax + 0.48, ay + 0.44, 0.72, M.safetyOrange, 2.8);
      line3(ctx, ax + 0.48, ay + 0.44, 0.72, ax + 0.78, ay + 0.66, 0.64, M.steel, 2.4);
      drawCylinder(ctx, ax + 0.68, ay + 0.3, 0.16, 0.07, 0.14, M.safetyOrange, { segments: 8, topColor: '#FFB76B', outlineWidth: 0.4, highlight: false });
    }
    // annex roof: white slab and green edge
    drawCap(ctx, ax - 0.05, ay - 0.04, 0.045 + ah + 0.045, aw + 0.1, ad + 0.08, 0.07, M.roof, { outlineWidth: 0.7 });
    faceY(ctx, ax - 0.04, ax + aw + 0.04, ay + ad + 0.043, 0.045 + ah + 0.07, 0.045 + ah + 0.1, M.safetyGreen, { highlight: false });
    if (tier >= 3) {
      // model foundry: dark GPU towers on the roof
      for (let i = 0; i < 3; i++) {
        metalBox(ctx, ax + 0.14 + i * 0.25, ay + 0.2, 0.045 + ah + 0.115, 0.2, 0.3, 0.36, M.graphite, { lw: 0.6 });
        faceY(ctx, ax + 0.18 + i * 0.25, ax + 0.3 + i * 0.25, ay + 0.504, 0.045 + ah + 0.2, 0.045 + ah + 0.32, alpha(M.fiber, 0.95), { highlight: false });
        statusLed(ctx, ax + 0.24 + i * 0.25, ay + 0.508, 0.045 + ah + 0.38, M.ledBlue, 1.4);
      }
    }
  }

  tinyPerson(ctx, ox + 3.26, oy + 2.12, 0.045, M.safetyOrange, M.safetyYellow);
  tinyPerson(ctx, ox + 1.7, oy + 2.28, 0.045, M.offWhite, M.safetyGreen);
  if (e.zoom > 1.08) {
    const p = project(bx + bw * 0.42, by + 0.12, 0.045 + bh + 0.5);
    worldChip(ctx, p.x, p.y, tier >= 3 ? 'Fab Lab · model foundry' : tier >= 2 ? 'Fab Lab · liquid R&D' : tier >= 1 ? 'Fab Lab · burn-in' : 'Fab Lab', {
      zoom: e.zoom,
      size: 8,
      bg: 'rgba(255,255,255,0.93)',
      color: C.inkSoft,
      border: alpha(C.mint, 0.5),
    });
  }
  drawBuildBits(e, ox + 0.4, oy + 2.24, 2.1, 0.08, 1.2);
  return 1.55 + (tier >= 3 ? 0.35 : 0);
};

/* ------------------------------------------------------------------ */
/* 3. Solar field                                                     */
/* ------------------------------------------------------------------ */

export const drawSolarField: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy } = objRect(e);
  if (!e.built) return drawGhost(e, C.leaf, 0.55, 'Solar field · Stage 1');
  const tier = e.tier;
  const big = tier >= 2;

  // meadow base with mown stripes and a gravel service strip
  const meadow = pts3([
    [ox + 0.2, oy + 0.26, 0.02],
    [ox + 3.82, oy + 0.26, 0.02],
    [ox + 3.82, oy + 2.76, 0.02],
    [ox + 0.2, oy + 2.76, 0.02],
  ]);
  const mg = ctx.createLinearGradient(project(ox + 0.2, oy + 0.26, 0.02).x, project(ox + 0.2, oy + 0.26, 0.02).y, project(ox + 3.8, oy + 2.7, 0.02).x, project(ox + 3.8, oy + 2.7, 0.02).y);
  mg.addColorStop(0, '#B9E59B');
  mg.addColorStop(1, '#9AD783');
  fillPoly(ctx, meadow, mg);
  strokePoly(ctx, meadow, 'rgba(255,255,255,0.55)', 1.2);
  for (let i = 0; i < 5; i++) {
    const sx = ox + 0.42 + i * 0.72;
    line3(ctx, sx, oy + 0.34, 0.024, sx + 0.18, oy + 2.68, 0.024, 'rgba(255,255,255,0.14)', 5);
  }
  // gravel service path along the front
  faceTop(ctx, ox + 0.28, oy + 2.28, 0.03, 3.44, 0.34, '#D9D3C4', { sheen: false, outline: 'rgba(120,110,95,0.25)', lw: 0.6 });

  // PV arrays — three rows kept clear of the front service strip
  const pd = 0.48, gapY = 0.14, startY = oy + 0.38;
  if (!big) {
    const pw = 1.6, gapX = 0.16;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 2; c++) {
        pvPanel(ctx, ox + 0.34 + c * (pw + gapX), startY + r * (pd + gapY), 0.04, pw, pd, 0.28, 5, 2);
      }
    }
  } else {
    const pw = 1.04, gapX = 0.13;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        pvPanel(ctx, ox + 0.34 + c * (pw + gapX), startY + r * (pd + gapY), 0.04, pw, pd, 0.28, 4, 2);
      }
    }
  }
  // DC cable trench between rows (dark with yellow markers)
  for (let r = 0; r < 3; r++) {
    const ty = startY + r * (pd + gapY) + pd + 0.05;
    line3(ctx, ox + 0.42, ty, 0.032, ox + 3.58, ty, 0.032, 'rgba(54,66,78,0.5)', 2.0, [7, 5]);
  }

  // Inverter + battery cabinets at front right
  const cabX = ox + (big ? 2.86 : 2.98), cabY = oy + 2.16;
  const cabW = big ? 0.72 : 0.56, cabD = big ? 0.42 : 0.36, cabH = big ? 0.72 : 0.58;
  groundShadow(ctx, cabX, cabY, cabW, cabD, 0.04, 0.18);
  metalBox(ctx, cabX, cabY, 0.04, cabW, cabD, cabH, M.offWhite, { lw: 0.8, outline: 'rgba(24,38,52,0.35)', seams: 2 });
  faceY(ctx, cabX + 0.04, cabX + cabW - 0.04, cabY + cabD + 0.004, 0.04 + cabH - 0.16, 0.04 + cabH - 0.07, M.water, { highlight: false });
  faceY(ctx, cabX + 0.09, cabX + cabW * 0.56, cabY + cabD + 0.006, 0.04 + cabH - 0.42, 0.04 + cabH - 0.24, '#BDE8F8', { highlight: false, outline: 'rgba(24,38,52,0.3)', lw: 0.5 });
  faceY(ctx, cabX + 0.12, cabX + 0.24, cabY + cabD + 0.009, 0.04 + cabH - 0.37, 0.04 + cabH - 0.29, M.safetyGreen, { highlight: false });
  ventY(ctx, cabX + cabW * 0.62, cabX + cabW - 0.07, cabY + cabD + 0.006, 0.1, 0.04 + cabH - 0.2, { slats: 5, frame: M.steelDark });
  statusLed(ctx, cabX + 0.12, cabY + cabD + 0.012, 0.04 + cabH - 0.2, M.ledGreen, 1.7, true);
  statusLed(ctx, cabX + 0.2, cabY + cabD + 0.012, 0.04 + cabH - 0.2, M.ledBlue, 1.7, true);
  roofVent(ctx, cabX + cabW * 0.5, cabY + cabD * 0.5, 0.04 + cabH, 0.07, 0.12, M.steel);
  if (big) {
    // second battery container
    containerBox(ctx, ox + 2.08, oy + 2.12, 0.04, 0.66, 0.44, 0.52, '#EAF2F4', { ribs: 5, doors: true, accent: M.water, shadow: true });
    faceY(ctx, ox + 2.12, ox + 2.7, oy + 2.564, 0.14, 0.2, M.safetyGreen, { highlight: false });
  }
  // small transformer / junction box near left front
  metalBox(ctx, ox + 0.38, oy + 2.14, 0.04, 0.36, 0.26, 0.34, M.steel, { lw: 0.6, outline: 'rgba(24,38,52,0.35)' });
  faceY(ctx, ox + 0.43, ox + 0.69, oy + 2.404, 0.14, 0.26, M.water, { highlight: false });
  pipe(ctx, [[ox + 0.56, oy + 2.14, 0.14], [ox + 0.56, oy + 1.92, 0.14], [ox + 1.1, oy + 1.92, 0.14]], M.cable, 0.022, { joints: false });

  // grass tufts and wildflowers along the edges
  for (let i = 0; i < 8; i++) {
    const gx = ox + 0.3 + ((i * 53 + 7) % 100) / 100 * 3.4;
    const gy = oy + 0.3 + ((i * 31 + 19) % 100) / 100 * 2.3;
    if (gy > oy + 2.0 && gx > ox + 2.0) continue;
    flowerClump(ctx, gx, gy, 0.035, i % 3 === 0 ? '#FFE38A' : i % 3 === 1 ? '#FFB3C7' : '#FFFFFF', 3);
  }
  for (const [bx, by] of [[ox + 0.28, oy + 0.34], [ox + 3.74, oy + 0.36], [ox + 3.72, oy + 2.62]] as Array<[number, number]>) {
    bush(ctx, bx, by, 0.03, 0.14, '#6FC276');
  }

  // sun glints on panel glass
  if (!e.reduceMotion) {
    for (let i = 0; i < 3; i++) {
      const sp = project(ox + 0.9 + i * 1.05, oy + 0.8 + i * 0.5, 0.58);
      const a = 0.25 + 0.25 * Math.sin(e.time * 1.3 + i * 2.4);
      ctx.strokeStyle = alpha('#FFFFFF', a);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sp.x - 4, sp.y);
      ctx.lineTo(sp.x + 4, sp.y);
      ctx.moveTo(sp.x, sp.y - 4);
      ctx.lineTo(sp.x, sp.y + 4);
      ctx.stroke();
    }
  }
  if (e.zoom > 1.05) {
    const p = project(ox + 1.9, oy + 0.22, 1.15);
    worldChip(ctx, p.x, p.y, big ? '6 MW solar + 12 MWh' : '2 MW solar + 4 MWh', {
      zoom: e.zoom,
      size: 8,
      bg: 'rgba(255,255,255,0.93)',
      color: C.inkSoft,
      border: alpha(C.leaf, 0.55),
    });
  }
  drawBuildBits(e, ox + 0.4, oy + 2.2, 1.6, 0.08, 0.9);
  return big ? 1.08 : 0.95;
};

/* ------------------------------------------------------------------ */
/* 4. Training center                                                 */
/* ------------------------------------------------------------------ */

export const drawTrainingCenter: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy } = objRect(e);
  if (!e.built) return drawGhost(e, C.coral, 0.8, 'Training Center');
  const tier = e.tier;
  const hasAtrium = tier >= 2;
  const mainW = hasAtrium ? 2.18 : 2.55;
  const bx = ox + 0.4, by = oy + 0.5, bd = 1.52;
  const bh = 1.54 + (tier >= 3 ? 0.26 : 0);

  // warm paved forecourt with planters and steps
  concretePad(ctx, ox + 0.2, oy + 0.32, 3.62, 2.38, 0.035, { color: '#F1E4D0', cut: 0.16, joints: 3 });
  faceTop(ctx, bx + 0.42, by + bd + 0.02, 0.04, mainW - 0.7, 0.42, '#E8D6BD', { sheen: false, outline: 'rgba(120,90,60,0.25)', lw: 0.6 });
  for (let i = 0; i < 3; i++) {
    faceY(ctx, bx + 0.5, bx + mainW - 0.28, by + bd + 0.44 - i * 0.07, 0.035, 0.035 + 0.03, shade('#E8D6BD', -0.06 - i * 0.04), { highlight: false });
  }

  groundShadow(ctx, bx, by, mainW, bd, 0.04, 0.22);
  // Main academy building: warm cream stone with terracotta accents
  metalBox(ctx, bx, by, 0.04, mainW, bd, bh, '#F8ECDB', {
    top: '#FFF8EC',
    left: '#F5E7D3',
    right: '#E2CDB2',
    outline: 'rgba(70,48,28,0.28)',
    lw: 0.95,
    seams: 4,
  });
  const yF = by + bd;
  // stone base course
  faceY(ctx, bx + 0.02, bx + mainW - 0.02, yF + 0.003, 0.04, 0.2, '#D9BFA0', { highlight: false, outline: 'rgba(70,48,28,0.22)', lw: 0.6 });
  faceX(ctx, bx + mainW + 0.003, by + 0.02, by + bd - 0.02, 0.04, 0.2, '#C9AE8E', { highlight: false });

  // Two-storey glass curtain wall with warm interior light
  glassY(ctx, bx + 0.14, bx + mainW - 0.14, yF + 0.004, 0.24, 0.88, { cols: 4, rows: 1, frame: 'rgba(255,250,242,0.95)', tint: '#9DD8EA', dark: '#4E9BBE', lw: 1.2 });
  glassY(ctx, bx + 0.14, bx + mainW - 0.14, yF + 0.004, 0.98, 0.04 + bh - 0.18, { cols: 4, rows: 1, frame: 'rgba(255,250,242,0.95)', tint: '#A6DDEC', dark: '#4E9BBE', lw: 1.2 });
  // warm interior glow behind upper glass
  faceY(ctx, bx + 0.22, bx + mainW - 0.22, yF + 0.008, 1.04, 0.04 + bh - 0.26, 'rgba(255,236,196,0.2)', { highlight: false });
  // people / desks silhouettes in the upper studio
  for (let i = 0; i < 4; i++) {
    const px = bx + 0.42 + i * ((mainW - 0.84) / 3);
    faceY(ctx, px - 0.09, px + 0.09, yF + 0.011, 1.12, 1.2, alpha(i % 2 === 0 ? C.coral : C.amber, 0.75), { highlight: false });
    faceY(ctx, px - 0.055, px + 0.055, yF + 0.012, 1.2, 1.32, alpha('#FFD7B5', 0.95), { highlight: false });
    faceY(ctx, px - 0.11, px + 0.11, yF + 0.013, 1.32, 1.37, alpha(i % 2 === 0 ? '#5A3A2A' : '#3A2A22', 0.9), { highlight: false });
    // desk line
    faceY(ctx, px - 0.2, px + 0.2, yF + 0.01, 1.08, 1.1, 'rgba(255,255,255,0.55)', { highlight: false });
  }
  // re-draw mullions over silhouettes
  for (let i = 0; i <= 4; i++) {
    const mx = bx + 0.14 + (i / 4) * (mainW - 0.28);
    lineY(ctx, mx, yF - 0.004, 0.98, 0.04 + bh - 0.18, 'rgba(255,250,242,0.95)', 1.3);
  }
  // spandrel band between floors
  faceY(ctx, bx + 0.03, bx + mainW - 0.03, yF + 0.01, 0.86, 1.0, '#FBF1E2', { highlight: false, outline: 'rgba(70,48,28,0.2)', lw: 0.6 });
  faceY(ctx, bx + 0.03, bx + mainW - 0.03, yF + 0.012, 0.86, 0.895, C.coral, { highlight: false });
  // vertical fins
  for (let i = 0; i <= 5; i++) {
    const fx = bx + 0.12 + (i / 5) * (mainW - 0.24);
    faceY(ctx, fx - 0.022, fx + 0.022, yF + 0.018, 0.2, 0.04 + bh - 0.14, '#FFF8EE', { highlight: false, outline: 'rgba(70,48,28,0.18)', lw: 0.5 });
  }
  // side glass on +x face
  glassX(ctx, bx + mainW + 0.004, by + 0.2, by + bd - 0.18, 0.24, 0.86, { cols: 2, rows: 1, frame: 'rgba(255,250,242,0.9)', lw: 1.0 });
  glassX(ctx, bx + mainW + 0.004, by + 0.2, by + bd - 0.18, 0.98, 0.04 + bh - 0.16, { cols: 2, rows: 1, frame: 'rgba(255,250,242,0.9)', lw: 1.0 });
  faceX(ctx, bx + mainW + 0.005, by + 0.02, by + bd - 0.02, 0.86, 0.98, '#EAD8C0', { highlight: false });

  // Terracotta roof slab, parapet and rooftop garden
  drawCap(ctx, bx - 0.13, by - 0.1, 0.04 + bh, mainW + 0.26, bd + 0.24, 0.11, '#E98B6E', {
    top: '#FFC0A6',
    left: '#F29A7D',
    right: '#D97559',
    outline: 'rgba(80,40,24,0.3)',
    outlineWidth: 0.8,
  });
  faceY(ctx, bx + 0.02, bx + mainW - 0.02, yF + 0.004, 0.04 + bh - 0.3, 0.04 + bh - 0.18, C.coral, { highlight: false });
  const roofZ = 0.04 + bh + 0.115;
  roofGarden(ctx, bx + 0.16, by + 0.16, roofZ, mainW - 0.32, 0.42);
  roofUnit(ctx, bx + 0.38, by + 0.86, roofZ, 0.46, 0.34, 0.17, M.offWhite);
  roofVent(ctx, bx + 1.0, by + 0.98, roofZ, 0.08, 0.18, M.steel);
  // small solar array on roof
  pvPanel(ctx, bx + mainW - 1.12, by + 0.82, roofZ, 0.9, 0.42, 0.12, 3, 1, false);

  // Entrance canopy with coral fascia, posts and glass doors
  const canX0 = bx + 0.52, canX1 = bx + mainW - 0.42;
  const canY = yF + 0.02;
  metalBox(ctx, canX0, canY, 0.86, canX1 - canX0, 0.42, 0.075, '#FFF7EC', { lw: 0.7, outline: 'rgba(70,48,28,0.3)' });
  faceY(ctx, canX0 + 0.01, canX1 - 0.01, canY + 0.424, 0.86, 0.925, C.coral, { highlight: false });
  faceY(ctx, canX0 + 0.01, canX1 - 0.01, canY + 0.426, 0.86, 0.875, 'rgba(255,255,255,0.35)', { highlight: false });
  for (const px of [canX0 + 0.06, canX1 - 0.06]) {
    metalBox(ctx, px - 0.03, canY + 0.32, 0.04, 0.06, 0.06, 0.84, M.steel, { lw: 0.5 });
  }
  // glass entrance doors
  glassY(ctx, bx + mainW * 0.36, bx + mainW * 0.64, yF + 0.008, 0.06, 0.8, { cols: 2, rows: 1, frame: 'rgba(255,250,242,0.95)', lw: 1.2 });
  lineY(ctx, bx + mainW * 0.5, yF + 0.012, 0.1, 0.76, 'rgba(255,250,242,0.95)', 1.6);
  for (const hx of [bx + mainW * 0.46, bx + mainW * 0.54]) {
    const hp = project(hx, yF + 0.016, 0.42);
    ctx.fillStyle = M.brass;
    ctx.beginPath();
    ctx.roundRect(hp.x - 1.4, hp.y - 5, 2.8, 10, 1.4);
    ctx.fill();
  }

  // People medallion sign on the upper facade
  const sp = project(bx + mainW * 0.8, yF + 0.02, 0.04 + bh - 0.42);
  ctx.save();
  ctx.fillStyle = '#FFF9F0';
  ctx.strokeStyle = alpha(C.coral, 0.8);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(sp.x, sp.y, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.coral;
  for (const dx of [-5, 5]) {
    ctx.beginPath();
    ctx.arc(sp.x + dx, sp.y - 5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(sp.x + dx - 4, sp.y - 1, 8, 9, 3);
    ctx.fill();
  }
  ctx.restore();

  // Tier 2+: glass atrium wing with a neural-network mobile
  if (hasAtrium) {
    const ax = ox + 2.72, ay = oy + 0.54, aw = 0.96, ad = 1.24, ah = 1.3;
    groundShadow(ctx, ax, ay, aw, ad, 0.04, 0.2);
    metalBox(ctx, ax, ay, 0.04, aw, ad, 0.16, '#E8D6BD', { lw: 0.7 });
    glassY(ctx, ax + 0.04, ax + aw - 0.04, ay + ad, 0.2, 0.04 + ah, { cols: 2, rows: 2, frame: 'rgba(255,250,242,0.95)', tint: '#A9E1F0', dark: '#4E9BBE', lw: 1.3 });
    glassX(ctx, ax + aw, ay + 0.04, ay + ad - 0.04, 0.2, 0.04 + ah, { cols: 2, rows: 2, frame: 'rgba(255,250,242,0.9)', lw: 1.2 });
    for (const [fx, fy] of [[ax, ay], [ax + aw, ay], [ax + aw, ay + ad], [ax, ay + ad]] as Array<[number, number]>) {
      line3(ctx, fx, fy, 0.04, fx, fy, 0.04 + ah + 0.04, '#FFF8EE', 2.4);
    }
    // neural mobile inside
    const nodes: Array<[number, number, number]> = [
      [ax + 0.3, ay + 0.55, 0.58],
      [ax + 0.62, ay + 0.72, 0.84],
      [ax + 0.46, ay + 0.46, 1.06],
      [ax + 0.68, ay + 0.98, 0.54],
    ];
    for (let i = 0; i < nodes.length - 1; i++) {
      line3(ctx, nodes[i][0], nodes[i][1], nodes[i][2], nodes[i + 1][0], nodes[i + 1][1], nodes[i + 1][2], alpha(C.coral, 0.85), 1.9);
    }
    for (let i = 0; i < nodes.length; i++) {
      const np = project(nodes[i][0], nodes[i][1], nodes[i][2]);
      ctx.fillStyle = i % 2 === 0 ? C.coral : C.gold;
      ctx.beginPath();
      ctx.arc(np.x, np.y, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(np.x - 1.2, np.y - 1.2, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    drawCap(ctx, ax - 0.06, ay - 0.05, 0.04 + ah + 0.04, aw + 0.12, ad + 0.1, 0.085, '#FFF8EE', { outlineWidth: 0.7 });
    faceY(ctx, ax - 0.04, ax + aw + 0.04, ay + ad + 0.048, 0.04 + ah + 0.07, 0.04 + ah + 0.1, C.coral, { highlight: false });
    roofGarden(ctx, ax + 0.08, ay + 0.1, 0.04 + ah + 0.13, aw - 0.16, ad - 0.2);
  }

  // Tier 3: flagpole with golden pennant
  if (tier >= 3) {
    const fx = ox + 0.34, fy = oy + 0.4;
    line3(ctx, fx, fy, 0.04 + bh + 0.12, fx, fy, 0.04 + bh + 1.0, M.steelLight, 2.4);
    fillPoly(ctx, pts3([[fx, fy, 0.04 + bh + 0.94], [fx, fy + 0.48, 0.04 + bh + 0.84], [fx, fy, 0.04 + bh + 0.72]]), C.gold);
    beacon(ctx, fx, fy, 0.04 + bh + 1.02, C.gold, e.time);
  }

  // Forecourt life: planters, benches, people
  planter(ctx, ox + 0.34, oy + 2.18, 0.04, 0.46, 0.26, C.coral);
  planter(ctx, ox + 3.18, oy + 2.2, 0.04, 0.42, 0.24, C.gold);
  bench(ctx, ox + 1.25, oy + 2.36, 0.04, 0.62, 'x');
  tinyPerson(ctx, ox + 1.95, oy + 2.42, 0.04, C.orange, C.gold);
  tinyPerson(ctx, ox + 2.48, oy + 2.5, 0.04, '#FFFFFF', C.coral);
  tinyPerson(ctx, ox + 2.86, oy + 2.32, 0.04, C.indigo, '#FFFFFF');

  if (e.zoom > 1.06) {
    const p = project(bx + mainW * 0.5, by + 0.16, 0.04 + bh + 0.55);
    worldChip(ctx, p.x, p.y, tier >= 3 ? 'Global Talent Hub' : tier >= 2 ? 'AI & DC Institute' : tier >= 1 ? 'Critical Facilities Academy' : 'Training Center', {
      zoom: e.zoom,
      size: 8,
      bg: 'rgba(255,255,255,0.93)',
      color: C.inkSoft,
      border: alpha(C.coral, 0.52),
    });
  }
  drawBuildBits(e, ox + 0.4, oy + 2.2, 2.6, 0.08, 1.6);
  return 1.95 + (tier >= 3 ? 0.35 : 0);
};

/* ------------------------------------------------------------------ */
/* 5. NOC & Admin                                                     */
/* ------------------------------------------------------------------ */

export const drawNocAdmin: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy } = objRect(e);
  if (!e.built) return drawGhost(e, C.aqua, 0.85, 'NOC & Admin');
  const tier = e.tier;
  const mainW = tier >= 3 ? 3.24 : 3.4;
  const bx = ox + 0.38, by = oy + 0.46, bd = 1.58;
  const bh = 1.84 + (tier >= 3 ? 0.16 : 0);

  // pale concrete forecourt with steps and planters
  concretePad(ctx, ox + 0.2, oy + 0.3, 4.62, 2.4, 0.035, { color: M.concreteLight, cut: 0.16, joints: 4 });
  faceTop(ctx, bx + 0.6, by + bd + 0.02, 0.04, mainW - 0.9, 0.4, '#E3E8EA', { sheen: false, outline: 'rgba(60,80,95,0.25)', lw: 0.6 });
  for (let i = 0; i < 3; i++) {
    faceY(ctx, bx + 0.66, bx + mainW - 0.36, by + bd + 0.42 - i * 0.07, 0.035, 0.035 + 0.03, shade('#E3E8EA', -0.05 - i * 0.04), { highlight: false });
  }

  groundShadow(ctx, bx, by, mainW, bd, 0.04, 0.24);
  // Main NOC pavilion: cool white stone and glass
  metalBox(ctx, bx, by, 0.04, mainW, bd, bh, '#F4F8FA', {
    top: '#FFFFFF',
    left: '#EDF3F6',
    right: '#D5E1E8',
    outline: 'rgba(28,48,64,0.28)',
    lw: 1.0,
    seams: 5,
  });
  const yF = by + bd;
  // dark stone plinth
  faceY(ctx, bx + 0.02, bx + mainW - 0.02, yF + 0.003, 0.04, 0.2, '#B9C5CC', { highlight: false, outline: 'rgba(28,48,64,0.25)', lw: 0.6 });
  faceX(ctx, bx + mainW + 0.003, by + 0.02, by + bd - 0.02, 0.04, 0.2, '#A7B5BE', { highlight: false });

  // Two-storey glass curtain wall
  glassY(ctx, bx + 0.12, bx + mainW - 0.12, yF + 0.004, 0.22, 0.9, { cols: 5, rows: 1, frame: 'rgba(250,253,255,0.96)', tint: '#8FD3EA', dark: '#3E8FB8', lw: 1.2 });
  glassY(ctx, bx + 0.12, bx + mainW - 0.12, yF + 0.004, 0.98, 0.04 + bh - 0.16, { cols: 5, rows: 1, frame: 'rgba(250,253,255,0.96)', tint: '#9AD8ED', dark: '#3E8FB8', lw: 1.2 });

  // Video wall visible through the upper glass
  const vx0 = bx + 0.52, vx1 = bx + 1.96, vz0 = 0.04 + bh * 0.56, vz1 = 0.04 + bh * 0.88;
  faceY(ctx, vx0 - 0.04, vx1 + 0.04, yF + 0.008, vz0 - 0.04, vz1 + 0.04, '#1D2B36', { highlight: false, outline: 'rgba(10,18,24,0.6)', lw: 0.8 });
  const vg = ctx.createLinearGradient(project(vx0, yF + 0.01, vz1).x, project(vx0, yF + 0.01, vz1).y, project(vx1, yF + 0.01, vz0).x, project(vx1, yF + 0.01, vz0).y);
  vg.addColorStop(0, '#1F6E96');
  vg.addColorStop(0.55, '#2A8FB8');
  vg.addColorStop(1, '#1B5E82');
  faceY(ctx, vx0, vx1, yF + 0.01, vz0, vz1, '#2A8FB8', { top: '#3FA8CE', bottom: '#1B5E82', highlight: false });
  // chart bars
  const bars = [0.3, 0.52, 0.4, 0.72, 0.46, 0.64, 0.36];
  for (let i = 0; i < bars.length; i++) {
    const bw = (vx1 - vx0 - 0.14) / 11;
    const bxx = vx0 + 0.07 + i * bw * 1.45;
    faceY(ctx, bxx, bxx + bw, yF + 0.014, vz0 + 0.05, vz0 + 0.05 + bars[i] * (vz1 - vz0 - 0.14), i % 2 === 0 ? '#FFD15C' : '#E8FBFF', { highlight: false });
  }
  // rack map block on the right of the video wall
  faceY(ctx, vx0 + 1.0, vx1 - 0.06, yF + 0.014, vz0 + 0.08, vz1 - 0.08, '#DDF7FF', { highlight: false });
  for (let rr = 0; rr < 3; rr++) {
    for (let cc = 0; cc < 4; cc++) {
      faceY(ctx, vx0 + 1.06 + cc * 0.105, vx0 + 1.14 + cc * 0.105, yF + 0.018, vz0 + 0.16 + rr * 0.105, vz0 + 0.24 + rr * 0.105, (rr + cc) % 3 === 0 ? C.coral : (rr + cc) % 2 === 0 ? C.mint : C.indigo, { highlight: false });
    }
  }
  // line graph overlay
  ctx.save();
  ctx.strokeStyle = '#FFE38A';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  const pts: Array<[number, number]> = [[0.08, 0.2], [0.2, 0.32], [0.32, 0.26], [0.44, 0.42], [0.56, 0.36], [0.68, 0.5], [0.8, 0.44], [0.92, 0.58]];
  pts.forEach(([u, v], i) => {
    const p = project(vx0 + u * (vx1 - vx0), yF + 0.02, vz0 + v * (vz1 - vz0));
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.restore();

  // Ground-floor operations room: desks, monitors and operators
  faceY(ctx, bx + 0.3, bx + mainW - 0.3, yF + 0.008, 0.26, 0.62, 'rgba(255,255,255,0.14)', { highlight: false });
  for (let i = 0; i < 4; i++) {
    const dx = bx + 0.42 + i * 0.48;
    faceY(ctx, dx, dx + 0.3, yF + 0.011, 0.28, 0.34, '#D9E3E8', { highlight: false });
    faceY(ctx, dx + 0.04, dx + 0.26, yF + 0.013, 0.34, 0.52, i % 2 === 0 ? '#8FD3EA' : '#BDE8F8', { highlight: false, outline: 'rgba(24,38,52,0.3)', lw: 0.5 });
    faceY(ctx, dx + 0.08, dx + 0.22, yF + 0.015, 0.38, 0.47, i % 2 === 0 ? C.aqua : C.mint, { highlight: false });
  }
  for (let i = 0; i < 3; i++) {
    const px = bx + 0.62 + i * 0.62;
    faceY(ctx, px - 0.07, px + 0.07, yF + 0.016, 0.24, 0.52, alpha(i % 2 === 0 ? C.aqua : C.indigo, 0.75), { highlight: false });
    faceY(ctx, px - 0.05, px + 0.05, yF + 0.017, 0.52, 0.62, alpha('#FFD7B5', 0.95), { highlight: false });
  }
  // re-draw mullions over the interior
  for (let i = 0; i <= 5; i++) {
    const mx = bx + 0.12 + (i / 5) * (mainW - 0.24);
    lineY(ctx, mx, yF - 0.004, 0.22, 0.9, 'rgba(250,253,255,0.96)', 1.3);
    lineY(ctx, mx, yF - 0.004, 0.98, 0.04 + bh - 0.16, 'rgba(250,253,255,0.96)', 1.3);
  }
  // white spandrel band + aqua accent line
  faceY(ctx, bx + 0.03, bx + mainW - 0.03, yF + 0.01, 0.88, 1.0, '#FBFDFE', { highlight: false, outline: 'rgba(28,48,64,0.2)', lw: 0.6 });
  faceY(ctx, bx + 0.03, bx + mainW - 0.03, yF + 0.012, 0.88, 0.915, C.aqua, { highlight: false });
  // vertical white fins
  for (let i = 0; i <= 6; i++) {
    const fx = bx + 0.12 + (i / 6) * (mainW - 0.24);
    faceY(ctx, fx - 0.026, fx + 0.026, yF + 0.018, 0.18, 0.04 + bh - 0.12, '#FFFFFF', { highlight: false, outline: 'rgba(28,48,64,0.18)', lw: 0.5 });
  }
  // side glass on +x face
  glassX(ctx, bx + mainW + 0.004, by + 0.22, by + bd - 0.2, 0.22, 0.86, { cols: 2, rows: 1, frame: 'rgba(250,253,255,0.9)', lw: 1.0 });
  glassX(ctx, bx + mainW + 0.004, by + 0.22, by + bd - 0.2, 0.98, 0.04 + bh - 0.16, { cols: 3, rows: 1, frame: 'rgba(250,253,255,0.9)', lw: 1.0 });
  faceX(ctx, bx + mainW + 0.005, by + 0.02, by + bd - 0.02, 0.88, 1.0, '#E7EEF2', { highlight: false });

  // Roof: parapet, green roof, solar panels, HVAC and comms mast
  drawCap(ctx, bx - 0.09, by - 0.06, 0.04 + bh, mainW + 0.18, bd + 0.16, 0.1, M.roof, { outlineWidth: 0.8 });
  const roofZ = 0.04 + bh + 0.105;
  roofGarden(ctx, bx + 0.12, by + 0.14, roofZ, mainW - 0.24, 0.44);
  pvPanel(ctx, bx + 0.24, by + 0.78, roofZ, 1.05, 0.48, 0.12, 3, 1, false);
  pvPanel(ctx, bx + 1.42, by + 0.78, roofZ, 1.05, 0.48, 0.12, 3, 1, false);
  roofUnit(ctx, bx + mainW - 0.62, by + 1.02, roofZ, 0.44, 0.32, 0.16, M.offWhite);
  roofVent(ctx, bx + 0.32, by + 1.28, roofZ, 0.08, 0.18, M.steel);
  roofPipe(ctx, [[bx + 0.5, by + 1.3, roofZ + 0.02], [bx + 1.2, by + 1.3, roofZ + 0.02], [bx + 1.3, by + 1.12, roofZ + 0.02]], M.steelDark, 0.022, true);

  // Comms mast with crossbars and beacon
  const mastX = bx + mainW - 0.42, mastY = by + 0.58;
  const mastTop = roofZ + 0.96 + (tier >= 1 ? 0.26 : 0);
  line3(ctx, mastX, mastY, roofZ, mastX, mastY, mastTop, M.steel, 2.6);
  line3(ctx, mastX - 0.15, mastY, roofZ + 0.62, mastX + 0.15, mastY, roofZ + 0.62, M.steel, 1.8);
  line3(ctx, mastX, mastY - 0.14, roofZ + 0.78, mastX, mastY + 0.14, roofZ + 0.78, M.steel, 1.8);
  line3(ctx, mastX - 0.1, mastY, roofZ + 0.92, mastX + 0.1, mastY, roofZ + 0.92, M.steel, 1.6);
  beacon(ctx, mastX, mastY, mastTop + 0.02, tier >= 1 ? C.aqua : C.gold, e.time);
  if (tier >= 1) {
    faceY(ctx, bx + 0.16, bx + mainW - 0.16, yF + 0.024, 0.04 + bh - 0.065, 0.04 + bh - 0.04, alpha(C.aqua, 0.9), { highlight: false });
  }

  // Tier 2+: second glass control room wing with satellite dish
  if (tier >= 2) {
    const ax = ox + 3.86, ay = oy + 0.62, aw = 0.9, ad = 1.26, ah = 1.56;
    groundShadow(ctx, ax, ay, aw, ad, 0.04, 0.2);
    metalBox(ctx, ax, ay, 0.04, aw, ad, ah, '#F4F8FA', { lw: 0.9, outline: 'rgba(28,48,64,0.28)' });
    glassY(ctx, ax + 0.1, ax + aw - 0.1, ay + ad + 0.004, 0.2, 0.04 + ah - 0.16, { cols: 2, rows: 1, frame: 'rgba(250,253,255,0.9)', lw: 1.0 });
    glassY(ctx, ax + 0.1, ax + aw - 0.1, ay + ad + 0.004, 0.92, 0.04 + ah - 0.14, { cols: 2, rows: 1, frame: 'rgba(250,253,255,0.9)', lw: 1.0 });
    for (let i = 0; i < 3; i++) faceY(ctx, ax + 0.08 + i * 0.3, ax + 0.12 + i * 0.3, ay + ad + 0.02, 0.18, 0.04 + ah - 0.12, '#FFFFFF', { highlight: false });
    faceY(ctx, ax + 0.14, ax + aw - 0.14, ay + ad + 0.024, 1.15, 1.34, alpha(C.aqua, 0.85), { highlight: false });
    drawCap(ctx, ax - 0.06, ay - 0.05, 0.04 + ah, aw + 0.12, ad + 0.1, 0.09, M.roof, { outlineWidth: 0.7 });
    roofGarden(ctx, ax + 0.06, ay + 0.08, 0.04 + ah + 0.095, aw - 0.12, ad - 0.16);
    // satellite dish
    const dp = project(ax + 0.4, ay + 0.42, 0.04 + ah + 0.4);
    ctx.save();
    ctx.fillStyle = '#F2F7FA';
    ctx.strokeStyle = 'rgba(24,38,52,0.35)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(dp.x, dp.y, 18, 10.5, 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(dp.x - 1, dp.y - 1, 12, 6.5, 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.indigo;
    ctx.beginPath();
    ctx.arc(dp.x + 3, dp.y + 4, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    line3(ctx, ax + 0.4, ay + 0.42, 0.04 + ah + 0.1, ax + 0.4, ay + 0.42, 0.04 + ah + 0.34, M.steel, 2.2);
  }

  // Tier 3: taller command wing at left-back
  if (tier >= 3) {
    const wx = ox + 0.18, wy = oy + 0.32, ww = 0.62, wd = 0.98, wh = 2.48;
    groundShadow(ctx, wx, wy, ww, wd, 0.04, 0.2);
    metalBox(ctx, wx, wy, 0.04, ww, wd, wh, '#F4F8FA', { lw: 0.9, outline: 'rgba(28,48,64,0.28)' });
    glassY(ctx, wx + 0.08, wx + ww - 0.08, wy + wd + 0.004, 0.2, 0.04 + wh - 0.16, { cols: 1, rows: 4, frame: 'rgba(250,253,255,0.9)', lw: 0.9 });
    faceY(ctx, wx + 0.02, wx + ww - 0.02, wy + wd + 0.006, 0.04 + wh - 0.2, 0.04 + wh - 0.08, C.aqua, { highlight: false });
    line3(ctx, wx + ww * 0.5, wy + wd * 0.5, 0.04 + wh, wx + ww * 0.5, wy + wd * 0.5, 0.04 + wh + 0.62, M.steel, 2.2);
    beacon(ctx, wx + ww * 0.5, wy + wd * 0.5, 0.04 + wh + 0.64, C.coral, e.time);
  }

  // Entrance canopy with aqua fascia
  const canX0 = bx + 2.06, canX1 = bx + 3.02;
  const canY = yF + 0.02;
  metalBox(ctx, canX0, canY, 0.86, canX1 - canX0, 0.38, 0.07, '#FFFFFF', { lw: 0.7, outline: 'rgba(28,48,64,0.3)' });
  faceY(ctx, canX0 + 0.01, canX1 - 0.01, canY + 0.384, 0.86, 0.925, C.aqua, { highlight: false });
  for (const px of [canX0 + 0.06, canX1 - 0.06]) {
    metalBox(ctx, px - 0.03, canY + 0.28, 0.04, 0.06, 0.06, 0.84, M.steel, { lw: 0.5 });
  }
  // glass entrance doors
  glassY(ctx, bx + mainW * 0.62, bx + mainW * 0.82, yF + 0.008, 0.06, 0.8, { cols: 2, rows: 1, frame: 'rgba(250,253,255,0.95)', lw: 1.2 });
  lineY(ctx, bx + mainW * 0.72, yF + 0.012, 0.1, 0.76, 'rgba(250,253,255,0.95)', 1.6);

  // Forecourt: planters, benches, people
  planter(ctx, ox + 0.34, oy + 2.16, 0.04, 0.46, 0.26, C.aqua);
  planter(ctx, ox + 4.14, oy + 2.16, 0.04, 0.42, 0.24, C.coral);
  bench(ctx, ox + 1.42, oy + 2.38, 0.04, 0.62, 'x');
  tinyPerson(ctx, ox + 1.35, oy + 2.52, 0.04, '#FFFFFF', C.gold);
  tinyPerson(ctx, ox + 3.25, oy + 2.56, 0.04, C.coral, '#FFFFFF');
  tinyPerson(ctx, ox + 2.3, oy + 2.62, 0.04, C.indigo, C.gold);
  tinyPerson(ctx, ox + 2.82, oy + 2.46, 0.04, M.safetyGreen, '#FFFFFF');

  if (e.zoom > 1.02) {
    const p = project(bx + mainW * 0.48, by + 0.1, 0.04 + bh + 0.62);
    worldChip(ctx, p.x, p.y, tier >= 3 ? 'NOC · Campus command' : tier >= 2 ? 'NOC · AI DCIM' : tier >= 1 ? 'NOC · 24/7' : 'NOC & Admin', {
      zoom: e.zoom,
      size: 8.5,
      bg: 'rgba(255,255,255,0.94)',
      color: C.ink,
      bold: true,
      border: alpha(C.aqua, 0.58),
    });
  }
  drawBuildBits(e, ox + 0.3, oy + 2.25, 3.6, 0.08, 1.8);
  return 2.3 + (tier >= 3 ? 0.25 : 0);
};

/* ------------------------------------------------------------------ */
/* 6. Loading dock                                                    */
/* ------------------------------------------------------------------ */

export const drawLoadingDock: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy } = objRect(e);
  if (!e.built) return drawGhost(e, C.orange, 0.75, 'Loading dock');
  const tier = e.tier;

  // concrete dock apron with yellow safety lane and bay markings
  concretePad(ctx, ox + 0.14, oy + 0.28, 4.72, 2.46, 0.035, { color: '#D7D8D4', cut: 0.12, joints: 4 });
  faceTop(ctx, ox + 0.3, oy + 1.34, 0.04, 4.4, 1.24, '#C9CBC8', { sheen: false });
  hazardBandY(ctx, ox + 0.28, ox + 4.72, oy + 1.35, 0.04, 0.065, { stripes: 18, lw: 3.5 });
  for (let i = 0; i < 3; i++) {
    const bx = ox + 0.42 + i * 1.42;
    line3(ctx, bx, oy + 1.42, 0.045, bx, oy + 2.56, 0.045, 'rgba(255,255,255,0.72)', 2.2);
    line3(ctx, bx + 1.24, oy + 1.42, 0.045, bx + 1.24, oy + 2.56, 0.045, 'rgba(255,255,255,0.72)', 2.2);
  }
  // dock edge bumpers
  for (let i = 0; i < 3; i++) {
    const bx = ox + 0.42 + i * 1.42;
    metalBox(ctx, bx + 0.06, oy + 1.24, 0.04, 0.12, 0.1, 0.2, M.rubber, { lw: 0.5 });
    metalBox(ctx, bx + 1.06, oy + 1.24, 0.04, 0.12, 0.1, 0.2, M.rubber, { lw: 0.5 });
  }

  // Dock building at the back
  const bx = ox + 0.3, by = oy + 0.34, bw = 4.4, bd = 0.92, bh = 1.02;
  groundShadow(ctx, bx, by, bw, bd, 0.04, 0.22);
  metalBox(ctx, bx, by, 0.04, bw, bd, bh, '#F2EFE7', {
    top: '#FCFAF5',
    left: '#ECE8DE',
    right: '#D2CEC2',
    outline: 'rgba(40,44,48,0.3)',
    lw: 0.95,
    seams: 5,
  });
  const yF = by + bd;
  // coral fascia band and dark base
  faceY(ctx, bx + 0.02, bx + bw - 0.02, yF + 0.003, 0.04 + bh - 0.22, 0.04 + bh - 0.08, C.coral, { highlight: false });
  faceY(ctx, bx + 0.02, bx + bw - 0.02, yF + 0.004, 0.04, 0.13, '#9AA3A8', { highlight: false });
  faceX(ctx, bx + bw + 0.003, by + 0.02, by + bd - 0.02, 0.04 + bh - 0.22, 0.04 + bh - 0.08, shade(C.coral, -0.14), { highlight: false });
  // roof slab, HVAC, vents and conduit
  drawCap(ctx, bx - 0.06, by - 0.05, 0.04 + bh, bw + 0.12, bd + 0.1, 0.075, M.roof, { outlineWidth: 0.7 });
  roofUnit(ctx, bx + 0.4, by + 0.24, 0.04 + bh + 0.08, 0.48, 0.34, 0.18, M.aluminum);
  roofUnit(ctx, bx + 2.1, by + 0.24, 0.04 + bh + 0.08, 0.48, 0.34, 0.18, M.aluminum);
  roofVent(ctx, bx + 1.2, by + 0.3, 0.04 + bh + 0.08, 0.09, 0.2, M.steel);
  roofVent(ctx, bx + 3.1, by + 0.3, 0.04 + bh + 0.08, 0.09, 0.18, M.steel);
  roofPipe(ctx, [[bx + 0.9, by + 0.6, 0.04 + bh + 0.1], [bx + 2.0, by + 0.6, 0.04 + bh + 0.1], [bx + 2.1, by + 0.46, 0.04 + bh + 0.1]], M.steelDark, 0.022, true);
  if (tier >= 2) {
    pvPanel(ctx, bx + 2.8, by + 0.2, 0.04 + bh + 0.08, 1.1, 0.46, 0.12, 3, 1, false);
  }

  // Roll-up bay doors (2 at L0, 3 at L1+)
  const doorCount = tier >= 1 ? 3 : 2;
  for (let i = 0; i < doorCount; i++) {
    const dx0 = bx + 0.3 + i * 1.38;
    const dx1 = dx0 + 1.12;
    const dz0 = 0.09, dz1 = 0.04 + bh - 0.16;
    // frame + hazard edges
    faceY(ctx, dx0 - 0.05, dx1 + 0.05, yF + 0.004, dz0 - 0.03, dz1 + 0.05, M.graphiteMid, { highlight: false, outline: 'rgba(18,28,36,0.45)', lw: 0.7 });
    hazardBandY(ctx, dx0 - 0.045, dx0 - 0.01, yF + 0.007, dz0, dz1 + 0.04, { stripes: 5, lw: 5 });
    hazardBandY(ctx, dx1 + 0.01, dx1 + 0.045, yF + 0.007, dz0, dz1 + 0.04, { stripes: 5, lw: 5 });
    if (i === 1) {
      // open bay with dark interior and staged GPU crates
      faceY(ctx, dx0, dx1, yF + 0.006, dz0, dz1, '#2C363E', { top: '#46525B', bottom: '#1E262D', highlight: false });
      for (let k = 0; k < 3; k++) {
        metalBox(ctx, dx0 + 0.12 + k * 0.3, yF - 0.02, dz0 + 0.02, 0.24, 0.16, 0.24 + (k % 2) * 0.1, k % 2 === 0 ? '#D9C6A4' : '#C7D4DA', { lw: 0.5 });
        faceY(ctx, dx0 + 0.16 + k * 0.3, dx0 + 0.32 + k * 0.3, yF + 0.146, dz0 + 0.1, dz0 + 0.18 + (k % 2) * 0.1, k % 2 === 0 ? C.gold : C.aqua, { highlight: false });
      }
      // half-raised slatted door
      faceY(ctx, dx0, dx1, yF + 0.016, dz0 + 0.56, dz1, '#D6DEE2', { highlight: false, outline: 'rgba(24,38,52,0.35)', lw: 0.7 });
      for (let k = 0; k < 6; k++) {
        const z = dz0 + 0.56 + ((k + 0.5) / 6) * (dz1 - dz0 - 0.56);
        faceY(ctx, dx0 + 0.03, dx1 - 0.03, yF + 0.019, z - 0.012, z + 0.012, k % 2 === 0 ? 'rgba(255,255,255,0.35)' : 'rgba(60,78,92,0.22)', { highlight: false });
      }
    } else {
      // closed slatted door
      faceY(ctx, dx0, dx1, yF + 0.006, dz0, dz1, '#D6DEE2', { top: '#EDF2F4', bottom: '#B9C5CC', highlight: false, outline: 'rgba(24,38,52,0.35)', lw: 0.7 });
      for (let k = 0; k < 9; k++) {
        const z = dz0 + ((k + 0.5) / 9) * (dz1 - dz0);
        faceY(ctx, dx0 + 0.03, dx1 - 0.03, yF + 0.009, z - 0.012, z + 0.012, k % 2 === 0 ? 'rgba(255,255,255,0.4)' : 'rgba(60,78,92,0.22)', { highlight: false });
      }
      // small vision windows
      for (const wx of [dx0 + 0.2, dx0 + 0.72]) {
        faceY(ctx, wx, wx + 0.2, yF + 0.012, dz0 + 0.42, dz0 + 0.56, '#6E8FA3', { highlight: false, outline: 'rgba(24,38,52,0.4)', lw: 0.5 });
      }
    }
    // bay number plate
    nameplate(ctx, `DOCK ${i + 1}`, dx0 + 0.56, yF + 0.022, dz1 + 0.03, { size: 6.5, padX: 3, padY: 1.5 });
  }

  // Parked delivery truck in front of bay 2
  truck(ctx, ox + 2.52, oy + 1.72, 0.04, tier >= 1 ? '#E8F1F4' : '#FFD262', tier >= 1 ? '#3F8CFF' : '#FF8B70');

  // GPU crates on pallets near bay 1
  const px = ox + 0.48, py = oy + 1.62;
  faceTop(ctx, px, py + 0.26, 0.05, 0.86, 0.48, '#C79A66', { sheen: false, outline: 'rgba(70,45,20,0.4)', lw: 0.6 });
  for (let i = 0; i < 4; i++) faceY(ctx, px + i * 0.23, px + i * 0.23 + 0.07, py + 0.74, 0.045, 0.09, '#8B6337', { highlight: false });
  for (let i = 0; i < 2; i++) {
    const cxp = px + 0.05 + i * 0.4;
    metalBox(ctx, cxp, py + 0.05, 0.09, 0.34, 0.34, 0.32, '#E9D7B8', { lw: 0.7, outline: 'rgba(70,45,20,0.35)' });
    faceY(ctx, cxp + 0.05, cxp + 0.29, py + 0.394, 0.18, 0.29, alpha(i === 0 ? C.gold : C.aqua, 0.95), { highlight: false });
    stencil(ctx, i === 0 ? 'GPU' : 'RACK', cxp + 0.17, py + 0.4, 0.235, { size: 6, color: '#24313D', bold: true });
  }
  // stacked crates behind
  metalBox(ctx, px + 0.52, py - 0.12, 0.09, 0.3, 0.3, 0.28, '#D9C6A4', { lw: 0.6 });
  faceY(ctx, px + 0.57, px + 0.77, py + 0.184, 0.18, 0.27, alpha(C.coral, 0.9), { highlight: false });

  // Forklift at L1+
  if (tier >= 1) {
    const fx = ox + 3.96, fy = oy + 1.82;
    groundShadow(ctx, fx, fy, 0.42, 0.5, 0.04, 0.2);
    metalBox(ctx, fx, fy, 0.06, 0.36, 0.44, 0.3, M.safetyYellow, { lw: 0.7, outline: 'rgba(24,38,52,0.4)' });
    metalBox(ctx, fx + 0.04, fy + 0.06, 0.36, 0.28, 0.3, 0.05, M.graphiteMid, { lw: 0.5 });
    // overhead guard
    for (const [gx, gy] of [[fx + 0.03, fy + 0.05], [fx + 0.33, fy + 0.05], [fx + 0.03, fy + 0.38], [fx + 0.33, fy + 0.38]] as Array<[number, number]>) {
      line3(ctx, gx, gy, 0.36, gx, gy, 0.82, M.graphiteMid, 2.0);
    }
    line3(ctx, fx + 0.03, fy + 0.05, 0.82, fx + 0.33, fy + 0.05, 0.82, M.graphiteMid, 2.0);
    line3(ctx, fx + 0.03, fy + 0.38, 0.82, fx + 0.33, fy + 0.38, 0.82, M.graphiteMid, 2.0);
    // mast and forks
    line3(ctx, fx + 0.02, fy + 0.02, 0.06, fx + 0.02, fy + 0.02, 0.98, M.steelDark, 2.8);
    line3(ctx, fx + 0.02, fy + 0.12, 0.06, fx + 0.02, fy + 0.12, 0.98, M.steelDark, 2.8);
    metalBox(ctx, fx - 0.16, fy + 0.03, 0.06, 0.18, 0.34, 0.04, M.steel, { lw: 0.5 });
    // wheels
    for (const [wx, wy] of [[fx + 0.02, fy + 0.1], [fx + 0.34, fy + 0.1], [fx + 0.02, fy + 0.38], [fx + 0.34, fy + 0.38]] as Array<[number, number]>) {
      ctx.fillStyle = M.rubber;
      ctx.beginPath();
      ctx.arc(project(wx, wy, 0.08).x, project(wx, wy, 0.08).y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    statusLed(ctx, fx + 0.3, fy + 0.45, 0.5, M.ledAmber, 1.6);
  }

  // Canopy over the dock, extended at L1+
  const canopyW = tier >= 1 ? 4.55 : 3.05;
  const zc = 0.04 + bh + 0.2;
  for (const px2 of [bx + 0.28, bx + canopyW - 0.24]) {
    metalBox(ctx, px2, oy + 2.12, 0.04, 0.09, 0.09, zc - 0.04, M.steel, { lw: 0.55 });
  }
  metalBox(ctx, bx + 0.16, oy + 1.26, zc, canopyW, 0.98, 0.09, M.roof, { lw: 0.8, outline: 'rgba(24,38,52,0.25)' });
  faceY(ctx, bx + 0.2, bx + 0.16 + canopyW, oy + 2.243, zc + 0.015, zc + 0.07, C.coral, { highlight: false });
  for (let i = 1; i < 5; i++) {
    const rx = bx + 0.16 + (i / 5) * canopyW;
    line3(ctx, rx, oy + 1.3, zc + 0.1, rx, oy + 2.2, zc + 0.1, 'rgba(160,178,190,0.6)', 1.0);
  }
  // canopy lights
  for (let i = 0; i < 3; i++) {
    const lx = bx + 0.6 + i * 1.2;
    const lp = project(lx, oy + 1.78, zc - 0.02);
    ctx.fillStyle = 'rgba(255,244,200,0.9)';
    ctx.beginPath();
    ctx.ellipse(lp.x, lp.y, 5, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tier 2: spare-parts cage at right front
  if (tier >= 2) {
    const cgx = ox + 3.4, cgy = oy + 2.1;
    for (let i = 0; i <= 2; i++) {
      line3(ctx, cgx + i * 0.26, cgy, 0.04, cgx + i * 0.26, cgy, 0.74, M.steelDark, 1.6);
      line3(ctx, cgx, cgy + i * 0.2, 0.04, cgx, cgy + i * 0.2, 0.74, M.steelDark, 1.6);
      line3(ctx, cgx + i * 0.26, cgy + 0.4, 0.04, cgx + i * 0.26, cgy + 0.4, 0.74, M.steelDark, 1.6);
    }
    for (const z of [0.3, 0.52, 0.74]) {
      line3(ctx, cgx, cgy, z, cgx + 0.52, cgy, z, M.steelDark, 1.4);
      line3(ctx, cgx, cgy + 0.4, z, cgx + 0.52, cgy + 0.4, z, M.steelDark, 1.4);
    }
    metalBox(ctx, cgx + 0.05, cgy + 0.06, 0.05, 0.2, 0.18, 0.22, '#FFF7E8', { lw: 0.6 });
    metalBox(ctx, cgx + 0.28, cgy + 0.16, 0.05, 0.18, 0.2, 0.26, '#E6F5FA', { lw: 0.6 });
    faceY(ctx, cgx + 0.09, cgx + 0.21, cgy + 0.243, 0.12, 0.2, C.gold, { highlight: false });
    statusLed(ctx, cgx + 0.48, cgy + 0.42, 0.62, M.ledGreen, 1.5);
  }

  // Bollards along the apron edge
  for (let i = 0; i < 5; i++) bollard(ctx, ox + 0.34 + i * 1.06, oy + 2.58, 0.04, 0.3, i % 2 === 0 ? M.safetyYellow : M.steel);

  tinyPerson(ctx, ox + 1.72, oy + 2.36, 0.04, M.safetyOrange, M.safetyYellow);
  if (e.zoom > 1.06) {
    const p = project(ox + 2.2, oy + 0.22, 1.62);
    worldChip(ctx, p.x, p.y, tier >= 2 ? 'Loading dock · cross-dock' : tier >= 1 ? 'Loading dock · automated' : 'Loading dock', {
      zoom: e.zoom,
      size: 8,
      bg: 'rgba(255,255,255,0.93)',
      color: C.inkSoft,
      border: alpha(C.coral, 0.5),
    });
  }
  drawBuildBits(e, ox + 0.35, oy + 2.35, 1.8, 0.08, 1.2);
  return 1.72;
};

/* ------------------------------------------------------------------ */
/* 7. Security gate                                                   */
/* ------------------------------------------------------------------ */

export const drawSecurityGate: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy } = objRect(e);
  if (!e.built) return drawGhost(e, C.coral, 0.75, 'Security gate');
  const tier = e.tier;

  // paved gate apron with lane markings and a speed bump
  concretePad(ctx, ox + 0.08, oy + 0.16, 1.84, 1.72, 0.035, { color: '#D5D7D5', cut: 0.1, joints: 2 });
  faceTop(ctx, ox + 0.18, oy + 1.06, 0.04, 1.66, 0.72, '#C5C8C6', { sheen: false });
  for (let i = 0; i < 4; i++) {
    line3(ctx, ox + 0.24 + i * 0.44, oy + 1.14, 0.045, ox + 0.24 + i * 0.44, oy + 1.7, 0.045, 'rgba(255,255,255,0.75)', 2.0);
  }
  // yellow hatched keep-clear box
  hazardBandY(ctx, ox + 0.2, ox + 1.8, oy + 1.04, 0.04, 0.06, { stripes: 9, lw: 3.5 });
  // speed bump
  metalBox(ctx, ox + 0.24, oy + 1.78, 0.04, 1.52, 0.09, 0.06, M.safetyYellow, { lw: 0.5 });

  // Perimeter fence along back and right edges, with a gate opening
  fenceSegment(ctx, ox + 0.06, oy + 0.22, ox + 0.62, oy + 0.22, 0.04, 0.78, 3);
  fenceSegment(ctx, ox + 1.38, oy + 0.22, ox + 1.94, oy + 0.22, 0.04, 0.78, 3);
  fenceSegment(ctx, ox + 1.94, oy + 0.22, ox + 1.94, oy + 1.02, 0.04, 0.78, 4);
  fenceSegment(ctx, ox + 0.06, oy + 0.22, ox + 0.06, oy + 1.02, 0.04, 0.78, 4);

  // Guardhouse
  const gx = ox + 0.16, gy = oy + 0.38, gw = 0.96, gd = 0.82, gh = 1.0;
  groundShadow(ctx, gx, gy, gw, gd, 0.04, 0.22);
  metalBox(ctx, gx, gy, 0.04, gw, gd, gh, '#F5F1E8', {
    top: '#FFFDF8',
    left: '#EFEADF',
    right: '#D6CFC1',
    outline: 'rgba(40,44,48,0.32)',
    lw: 0.9,
    seams: 2,
  });
  const yF = gy + gd;
  // stone base
  faceY(ctx, gx + 0.02, gx + gw - 0.02, yF + 0.003, 0.04, 0.16, '#B7B2A6', { highlight: false });
  // large guard window
  glassY(ctx, gx + 0.12, gx + gw - 0.12, yF + 0.004, 0.42, 0.04 + gh - 0.2, { cols: 2, rows: 1, frame: 'rgba(255,252,246,0.95)', tint: '#9DD8EA', dark: '#4A94B8', lw: 1.1 });
  // guard silhouette inside
  const gp = project(gx + 0.42, yF + 0.012, 0.7);
  ctx.fillStyle = '#FFD7B5';
  ctx.beginPath();
  ctx.arc(gp.x, gp.y - 4, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2C4B63';
  ctx.beginPath();
  ctx.arc(gp.x, gp.y - 5.6, 3.5, Math.PI, Math.PI * 2);
  ctx.fill();
  faceY(ctx, gx + 0.3, gx + 0.54, yF + 0.013, 0.44, 0.62, alpha('#2C4B63', 0.85), { highlight: false });
  // red fascia band and roof slab
  faceY(ctx, gx + 0.02, gx + gw - 0.02, yF + 0.004, 0.04 + gh - 0.22, 0.04 + gh - 0.08, C.coral, { highlight: false });
  faceY(ctx, gx + 0.02, gx + gw - 0.02, yF + 0.005, 0.04 + gh - 0.25, 0.04 + gh - 0.225, '#FFFFFF', { highlight: false });
  drawCap(ctx, gx - 0.08, gy - 0.06, 0.04 + gh, gw + 0.16, gd + 0.13, 0.09, M.roof, { outlineWidth: 0.75 });
  faceY(ctx, gx - 0.06, gx + gw + 0.06, gy + gd + 0.073, 0.04 + gh + 0.03, 0.04 + gh + 0.07, C.coral, { highlight: false });
  // roof AC and camera
  roofUnit(ctx, gx + 0.56, gy + 0.2, 0.04 + gh + 0.095, 0.3, 0.24, 0.12, M.aluminum);
  cameraPole(ctx, gx + 0.12, gy + 0.16, 0.04 + gh + 0.09, 0.42, M.steel, C.coral);
  // side door and window
  doorX(ctx, gx + gw + 0.004, gy + 0.5, gy + 0.74, 0.09, 0.04 + gh - 0.38, { color: M.steel, label: 'SEC' });
  glassX(ctx, gx + gw + 0.004, gy + 0.14, gy + 0.42, 0.46, 0.04 + gh - 0.2, { cols: 1, rows: 1, frame: 'rgba(255,252,246,0.9)', lw: 0.9 });

  // Boom barrier across the entry lane
  const armY = oy + 1.18;
  const armX0 = gx + gw * 0.9, armX1 = ox + 1.88;
  metalBox(ctx, armX0 - 0.06, armY - 0.08, 0.04, 0.18, 0.18, 0.52, M.safetyYellow, { lw: 0.7, outline: 'rgba(24,38,52,0.4)' });
  faceY(ctx, armX0 - 0.02, armX0 + 0.08, armY + 0.104, 0.36, 0.44, M.graphite, { highlight: false });
  const segs = 5;
  const armLen = armX1 - armX0;
  for (let i = 0; i < segs; i++) {
    const sx = armX0 + 0.08 + (i / segs) * (armLen - 0.08);
    metalBox(ctx, sx, armY - 0.045, 0.62, (armLen - 0.08) / segs + 0.005, 0.09, 0.11, i % 2 === 0 ? M.safetyRed : '#FFFFFF', { lw: 0.5, bevel: false });
  }
  metalBox(ctx, armX1 - 0.04, armY - 0.05, 0.62, 0.09, 0.1, 0.11, M.safetyRed, { lw: 0.5 });
  // barrier warning light
  statusLed(ctx, armX0 + 0.03, armY + 0.12, 0.6, M.ledRed, 2.2, true);

  // Card reader / intercom post
  metalBox(ctx, ox + 1.72, oy + 0.52, 0.04, 0.12, 0.12, 0.62, M.steel, { lw: 0.6, outline: 'rgba(24,38,52,0.4)' });
  faceY(ctx, ox + 1.74, ox + 1.82, oy + 0.644, 0.44, 0.56, '#BDEBF7', { highlight: false, outline: 'rgba(24,38,52,0.35)', lw: 0.5 });
  faceY(ctx, ox + 1.75, ox + 1.81, oy + 0.647, 0.47, 0.53, M.safetyGreen, { highlight: false });
  statusLed(ctx, ox + 1.78, oy + 0.65, 0.36, M.ledGreen, 1.6, true);

  // Bollards along the lane edges
  for (let i = 0; i < 4; i++) bollard(ctx, ox + 1.02 + i * 0.26, oy + 1.62, 0.04, 0.32, i % 2 === 0 ? M.safetyYellow : M.graphiteMid);

  // Tier 1: glass mantrap vestibule, biometric screen, extra cameras, patrol EV
  if (tier >= 1) {
    const mx = ox + 0.2, my = oy + 1.34, mw = 0.66, md = 0.46, mh = 0.8;
    groundShadow(ctx, mx, my, mw, md, 0.04, 0.18);
    metalBox(ctx, mx, my, 0.04, mw, md, 0.1, M.graphiteMid, { lw: 0.5 });
    glassY(ctx, mx + 0.03, mx + mw - 0.03, my + md, 0.14, 0.04 + mh, { cols: 2, rows: 2, frame: 'rgba(250,253,255,0.95)', tint: '#A6DFEF', dark: '#4A94B8', lw: 1.1 });
    glassX(ctx, mx + mw, my + 0.03, my + md - 0.03, 0.14, 0.04 + mh, { cols: 1, rows: 2, frame: 'rgba(250,253,255,0.9)', lw: 1.0 });
    for (const [fx, fy] of [[mx, my], [mx + mw, my], [mx + mw, my + md], [mx, my + md]] as Array<[number, number]>) {
      line3(ctx, fx, fy, 0.04, fx, fy, 0.04 + mh + 0.04, M.steelLight, 2.2);
    }
    drawCap(ctx, mx - 0.04, my - 0.03, 0.04 + mh + 0.04, mw + 0.08, md + 0.06, 0.06, M.roof, { outlineWidth: 0.6 });
    faceY(ctx, mx + 0.04, mx + mw - 0.04, my + md + 0.048, 0.04 + mh + 0.055, 0.04 + mh + 0.08, C.coral, { highlight: false });
    // biometric scanner beside the mantrap
    metalBox(ctx, ox + 1.42, oy + 1.42, 0.04, 0.1, 0.1, 0.56, M.steel, { lw: 0.5 });
    faceY(ctx, ox + 1.435, ox + 1.505, oy + 1.524, 0.38, 0.5, '#BDEBF7', { highlight: false });
    // extra camera pole
    cameraPole(ctx, ox + 1.86, oy + 0.34, 0.04, 1.1, M.steel, C.coral);
    // patrol EV
    drawCar(ctx, ox + 0.72, oy + 2.02, 0.04, '#EAF4F6', 'x', 0.78);
    // roof light bar on the patrol car
    const cp = project(ox + 0.72, oy + 2.02, 0.4);
    ctx.fillStyle = C.coral;
    ctx.fillRect(cp.x - 5, cp.y - 2, 5, 3);
    ctx.fillStyle = C.aqua;
    ctx.fillRect(cp.x, cp.y - 2, 5, 3);
  }

  // Tier 2: extra bollards, analytics camera and warning sign
  if (tier >= 2) {
    for (let i = 0; i < 3; i++) bollard(ctx, ox + 1.0 + i * 0.28, oy + 1.84, 0.04, 0.3, M.safetyYellow);
    cameraPole(ctx, ox + 0.14, oy + 1.82, 0.04, 1.22, M.steel, C.indigo);
    warningDiamond(ctx, ox + 1.62, oy + 0.7, 0.72, 6.5);
  }

  // Tier 3: drone pad on the guardhouse roof
  if (tier >= 3) {
    const dp = project(gx + gw * 0.5, gy + gd * 0.45, 0.04 + gh + 0.13);
    ctx.save();
    ctx.fillStyle = '#E9F0F4';
    ctx.strokeStyle = alpha(C.coral, 0.8);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(dp.x, dp.y, 24, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = alpha(C.coral, 0.55);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(dp.x, dp.y, 15, 7.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    // drone body and rotors
    ctx.fillStyle = M.graphiteMid;
    ctx.beginPath();
    ctx.ellipse(dp.x, dp.y - 3, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const dx of [-13, 13]) {
      ctx.fillStyle = C.coral;
      ctx.beginPath();
      ctx.arc(dp.x + dx, dp.y - 5, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(dp.x + dx, dp.y - 5, 7, 2.6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(dp.x, dp.y - 2, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (e.zoom > 1.12) {
    worldChip(ctx, project(gx + gw * 0.45, gy + 0.2, 1.55).x, project(gx + gw * 0.45, gy + 0.2, 1.55).y, tier >= 1 ? `Security L${tier}` : 'Security gate', {
      zoom: e.zoom,
      size: 8,
      bg: 'rgba(255,255,255,0.93)',
      color: C.inkSoft,
      border: alpha(C.coral, 0.5),
    });
  }
  drawBuildBits(e, ox + 0.2, oy + 1.92, 1.7, 0.08, 1.1);
  return 1.78;
};

/* ------------------------------------------------------------------ */
/* 8. Meet-me room                                                    */
/* ------------------------------------------------------------------ */

export const drawMeetMeRoom: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy } = objRect(e);
  if (!e.built) return drawGhost(e, C.indigo, 0.75, 'Meet-me room');
  const tier = e.tier;

  concretePad(ctx, ox + 0.18, oy + 0.28, 3.64, 1.48, 0.035, { color: M.concreteLight, cut: 0.14, joints: 3 });
  // fiber duct entry strip from the front-right
  faceTop(ctx, ox + 2.86, oy + 1.42, 0.04, 0.86, 0.34, '#D2D6D8', { sheen: false, outline: 'rgba(60,70,80,0.25)', lw: 0.6 });
  hazardBandY(ctx, ox + 2.9, ox + 3.68, oy + 1.76, 0.04, 0.065, { stripes: 7, lw: 3.5 });

  const bx = ox + 0.32, by = oy + 0.4, bw = 3.36, bd = 1.18, bh = 1.06;
  groundShadow(ctx, bx, by, bw, bd, 0.04, 0.22);
  // Carrier hotel shell
  metalBox(ctx, bx, by, 0.04, bw, bd, bh, '#F2F5F8', {
    top: '#FFFFFF',
    left: '#EAF0F4',
    right: '#D0DBE4',
    outline: 'rgba(28,40,64,0.32)',
    lw: 0.95,
    seams: 4,
  });
  const yF = by + bd;
  // indigo fascia band + magenta pinstripe
  faceY(ctx, bx + 0.02, bx + bw - 0.02, yF + 0.003, 0.04 + bh - 0.28, 0.04 + bh - 0.1, C.indigo, { highlight: false });
  faceY(ctx, bx + 0.02, bx + bw - 0.02, yF + 0.004, 0.04 + bh - 0.2, 0.04 + bh - 0.17, alpha(C.white, 0.45), { highlight: false });
  faceY(ctx, bx + 0.02, bx + bw - 0.02, yF + 0.004, 0.04 + bh - 0.315, 0.04 + bh - 0.285, M.fiberMagenta, { highlight: false });
  faceX(ctx, bx + bw + 0.003, by + 0.02, by + bd - 0.02, 0.04 + bh - 0.28, 0.04 + bh - 0.1, shade(C.indigo, -0.14), { highlight: false });
  faceX(ctx, bx + bw + 0.003, by + 0.02, by + bd - 0.02, 0.04 + bh - 0.315, 0.04 + bh - 0.285, shade(M.fiberMagenta, -0.1), { highlight: false });

  // Roof slab, HVAC, antennas and cable entry
  drawCap(ctx, bx - 0.06, by - 0.05, 0.04 + bh, bw + 0.12, bd + 0.1, 0.08, M.roof, { outlineWidth: 0.75 });
  roofUnit(ctx, bx + 1.9, by + 0.34, 0.04 + bh + 0.085, 0.44, 0.3, 0.15, M.aluminum);
  roofVent(ctx, bx + 1.5, by + 0.42, 0.04 + bh + 0.085, 0.08, 0.18, M.steel);
  roofPipe(ctx, [[bx + 0.5, by + 0.82, 0.04 + bh + 0.1], [bx + 1.4, by + 0.82, 0.04 + bh + 0.1], [bx + 1.5, by + 0.64, 0.04 + bh + 0.1]], M.steelDark, 0.022, true);

  // Front glazed equipment bay: patch panels, ports, LEDs and fiber bundles
  const gx0 = bx + 0.2, gx1 = bx + 1.72, gz0 = 0.16, gz1 = 0.04 + bh - 0.38;
  faceY(ctx, gx0 - 0.04, gx1 + 0.04, yF + 0.004, gz0 - 0.04, gz1 + 0.04, '#1E2738', { highlight: false, outline: 'rgba(12,18,30,0.6)', lw: 0.8 });
  faceY(ctx, gx0, gx1, yF + 0.007, gz0, gz1, '#28344B', { top: '#34435E', bottom: '#1B2436', highlight: false });
  // rack rails
  for (const rx of [gx0 + 0.04, gx1 - 0.04]) {
    faceY(ctx, rx - 0.025, rx + 0.025, yF + 0.01, gz0 + 0.02, gz1 - 0.02, '#111824', { highlight: false });
  }
  // patch panel rows with port blocks and blinking LEDs
  const rows = 4;
  const cols = 7;
  for (let r = 0; r < rows; r++) {
    const z0 = gz0 + 0.08 + r * ((gz1 - gz0 - 0.14) / rows);
    const z1 = z0 + 0.11;
    faceY(ctx, gx0 + 0.08, gx1 - 0.08, yF + 0.012, z0, z1, '#131B28', { highlight: false, outline: 'rgba(150,180,220,0.22)', lw: 0.5 });
    for (let c = 0; c < cols; c++) {
      const px = gx0 + 0.12 + c * ((gx1 - gx0 - 0.24) / cols);
      const blink = e.reduceMotion ? 0.8 : 0.45 + 0.55 * Math.sin(e.time * 2.0 + c * 0.8 + r * 1.3);
      const col = (c + r) % 3 === 0 ? M.fiberMagenta : (c + r) % 3 === 1 ? M.fiber : M.ledBlue;
      faceY(ctx, px, px + 0.1, yF + 0.015, z0 + 0.025, z0 + 0.075, alpha(col, 0.5 + 0.45 * blink), { highlight: false });
      faceY(ctx, px + 0.015, px + 0.085, yF + 0.017, z0 + 0.042, z0 + 0.058, alpha('#FFFFFF', 0.55), { highlight: false });
    }
  }
  // fiber bundles sweeping down the bay
  pipe(ctx, [[gx0 + 0.14, yF + 0.02, gz1 - 0.04], [gx0 + 0.3, yF + 0.02, gz0 + 0.16], [gx0 + 0.62, yF + 0.02, gz0 + 0.1]], M.fiberMagenta, 0.02, { joints: false });
  pipe(ctx, [[gx0 + 0.2, yF + 0.022, gz1 - 0.06], [gx0 + 0.4, yF + 0.022, gz0 + 0.2], [gx0 + 0.8, yF + 0.022, gz0 + 0.12]], M.safetyYellow, 0.018, { joints: false });
  pipe(ctx, [[gx0 + 0.26, yF + 0.024, gz1 - 0.08], [gx0 + 0.5, yF + 0.024, gz0 + 0.24], [gx0 + 0.98, yF + 0.024, gz0 + 0.14]], M.coolant, 0.018, { joints: false });
  // glass sheen over the bay
  ctx.save();
  const gp = pts3([[gx0, yF + 0.03, gz0], [gx1, yF + 0.03, gz0], [gx1, yF + 0.03, gz1], [gx0, yF + 0.03, gz1]]);
  ctx.beginPath();
  gp.forEach((q, i) => (i === 0 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y)));
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i < 2; i++) {
    const a = project(gx0 + 0.2 + i * 0.7, yF + 0.032, gz1);
    const b = project(gx0 + 0.5 + i * 0.7, yF + 0.032, gz0);
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
  strokePoly(ctx, gp, 'rgba(210,235,250,0.65)', 1.2);
  // mullions over the bay
  for (const mx of [gx0 + (gx1 - gx0) / 3, gx0 + ((gx1 - gx0) * 2) / 3]) {
    lineY(ctx, mx, yF + 0.034, gz0, gz1, 'rgba(230,242,250,0.8)', 1.2);
  }

  // Glass entrance door with white frame and gold handle
  const dx0 = bx + 1.9, dx1 = bx + 2.34;
  glassY(ctx, dx0, dx1, yF + 0.005, 0.1, 0.04 + bh - 0.36, { cols: 2, rows: 1, frame: 'rgba(250,253,255,0.95)', tint: '#9DD8EA', dark: '#4A94B8', lw: 1.2 });
  lineY(ctx, (dx0 + dx1) / 2, yF + 0.01, 0.12, 0.04 + bh - 0.38, 'rgba(250,253,255,0.95)', 1.6);
  for (const hx of [dx0 + 0.12, dx1 - 0.12]) {
    const hp = project(hx, yF + 0.014, 0.46);
    ctx.fillStyle = M.brass;
    ctx.beginPath();
    ctx.roundRect(hp.x - 1.4, hp.y - 5, 2.8, 10, 1.4);
    ctx.fill();
  }
  // small sign above the door
  nameplate(ctx, 'MEET-ME', (dx0 + dx1) / 2, yF + 0.02, 0.04 + bh - 0.3, { size: 6.5, padX: 3, padY: 1.5, color: '#FFFFFF', bg: alpha(C.indigo, 0.95), border: 'rgba(255,255,255,0.35)' });

  // Right side: glass window showing carrier racks, vents and cable entry
  glassX(ctx, bx + bw + 0.004, by + 0.2, by + 0.72, 0.3, 0.04 + bh - 0.22, { cols: 2, rows: 1, frame: 'rgba(250,253,255,0.9)', tint: '#9DD8EA', dark: '#4A94B8', lw: 1.0 });
  ventX(ctx, bx + bw + 0.005, by + 0.82, by + 1.06, 0.2, 0.62, { slats: 6, frame: M.steelDark });
  // fiber conduits entering from the front-right duct
  pipe(ctx, [[ox + 3.56, oy + 1.72, 0.1], [ox + 3.56, oy + 1.5, 0.1], [bx + bw - 0.2, by + bd + 0.02, 0.1]], M.fiberMagenta, 0.03, { joints: true });
  pipe(ctx, [[ox + 3.44, oy + 1.72, 0.1], [ox + 3.44, oy + 1.5, 0.1], [bx + bw - 0.34, by + bd + 0.02, 0.1]], M.safetyYellow, 0.026, { joints: true });
  pipe(ctx, [[ox + 3.32, oy + 1.72, 0.1], [ox + 3.32, oy + 1.5, 0.1], [bx + bw - 0.48, by + bd + 0.02, 0.1]], M.coolant, 0.026, { joints: true });

  // Roof antennas / masts
  const masts: Array<[number, number, number]> = [
    [bx + 0.5, by + 0.48, 0.62],
    [bx + 1.18, by + 0.68, 0.86],
    [bx + 2.72, by + 0.46, 0.56],
  ];
  if (tier >= 2) masts.push([bx + 2.24, by + 0.42, 0.72]);
  if (tier >= 1) masts.push([bx + 3.02, by + 0.86, 0.48]);
  masts.forEach(([mx, my, mh], i) => {
    const rz = 0.04 + bh + 0.085;
    line3(ctx, mx, my, rz, mx, my, rz + mh, M.steel, 2.3);
    line3(ctx, mx - 0.12, my, rz + mh * 0.72, mx + 0.12, my, rz + mh * 0.72, M.steel, 1.7);
    line3(ctx, mx, my - 0.1, rz + mh * 0.55, mx, my + 0.1, rz + mh * 0.55, M.steel, 1.7);
    const blink = e.reduceMotion ? 0.8 : 0.5 + 0.5 * Math.sin(e.time * 2.4 + i);
    const bp = project(mx, my, rz + mh + 0.02);
    ctx.fillStyle = alpha(i % 2 === 0 ? M.fiberMagenta : M.coolant, 0.65 + 0.35 * blink);
    ctx.beginPath();
    ctx.arc(bp.x, bp.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(bp.x - 0.9, bp.y - 0.9, 1.1, 0, Math.PI * 2);
    ctx.fill();
  });

  // Tier 1: roof carrier cage
  if (tier >= 1) {
    const cx = bx + 0.18, cy = by + 0.16, cw = 0.34, cd = 0.42, ch = 0.22;
    for (let i = 0; i <= 2; i++) {
      line3(ctx, cx + i * (cw / 2), cy, 0.04 + bh + 0.085, cx + i * (cw / 2), cy, 0.04 + bh + 0.085 + ch, M.steelDark, 1.4);
      line3(ctx, cx + i * (cw / 2), cy + cd, 0.04 + bh + 0.085, cx + i * (cw / 2), cy + cd, 0.04 + bh + 0.085 + ch, M.steelDark, 1.4);
    }
    line3(ctx, cx, cy, 0.04 + bh + 0.085 + ch, cx + cw, cy, 0.04 + bh + 0.085 + ch, M.steelDark, 1.4);
    line3(ctx, cx, cy + cd, 0.04 + bh + 0.085 + ch, cx + cw, cy + cd, 0.04 + bh + 0.085 + ch, M.steelDark, 1.4);
    metalBox(ctx, cx + 0.06, cy + 0.08, 0.04 + bh + 0.09, 0.22, 0.26, 0.16, '#E8EEF2', { lw: 0.5 });
    faceY(ctx, cx + 0.09, cx + 0.25, cy + 0.344, 0.04 + bh + 0.15, 0.04 + bh + 0.2, alpha(M.fiberMagenta, 0.85), { highlight: false });
  }

  // Tier 2: four-path low-latency LED strip on the fascia
  if (tier >= 2) {
    for (let i = 0; i < 4; i++) {
      faceY(ctx, bx + 2.46 + i * 0.16, bx + 2.56 + i * 0.16, yF + 0.007, 0.04 + bh - 0.26, 0.04 + bh - 0.12, alpha(i % 2 === 0 ? M.coolant : M.fiberMagenta, 0.92), { highlight: false });
    }
  }

  // Tier 3: dark-fiber ring ornament on the roof
  if (tier >= 3) {
    const rp = project(bx + 2.95, by + 0.78, 0.04 + bh + 0.5);
    ctx.save();
    ctx.strokeStyle = C.indigo;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(rp.x, rp.y, 20, 10, -0.25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = M.fiberMagenta;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(rp.x, rp.y, 20, 10, -0.25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    line3(ctx, bx + 2.95, by + 0.78, 0.04 + bh + 0.085, bx + 2.95, by + 0.78, 0.04 + bh + 0.4, M.steel, 2.0);
  }

  tinyPerson(ctx, ox + 2.12, oy + 1.82, 0.04, C.indigo, '#FFFFFF');
  tinyPerson(ctx, ox + 2.62, oy + 1.9, 0.04, M.offWhite, M.fiberMagenta);

  if (e.zoom > 1.05) {
    const p = project(bx + bw * 0.55, by + 0.2, 0.04 + bh + 0.6);
    worldChip(ctx, p.x, p.y, tier >= 3 ? 'Meet-me · IX dark fiber' : tier >= 2 ? 'Meet-me · 4 × 400G' : tier >= 1 ? 'Meet-me · dual carrier' : 'Meet-me room', {
      zoom: e.zoom,
      size: 8,
      bg: 'rgba(255,255,255,0.93)',
      color: C.inkSoft,
      border: alpha(C.indigo, 0.55),
    });
  }
  drawBuildBits(e, ox + 0.35, oy + 1.72, 3.2, 0.08, 1.2);
  return 1.72;
};

/* ------------------------------------------------------------------ */
/* 9. Parking & solar canopy                                          */
/* ------------------------------------------------------------------ */

export const drawParking: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy } = objRect(e);
  if (!e.built) return drawGhost(e, C.leaf, 0.55, 'Staff parking');
  const tier = e.tier;
  const gz = 0.035;

  // asphalt lot with aggregate speckles and a pale concrete curb
  concretePad(ctx, ox + 0.14, oy + 0.28, 6.72, 1.56, gz, { color: M.asphalt, cut: 0.14, joints: 6, shadow: false });
  faceTop(ctx, ox + 0.22, oy + 0.36, gz + 0.004, 6.56, 1.4, '#858C92', { sheen: false });
  // white stall lines
  const bays = 6;
  const bayW = 6.36 / bays;
  for (let i = 0; i <= bays; i++) {
    const lx = ox + 0.32 + i * bayW;
    line3(ctx, lx, oy + 0.46, gz + 0.008, lx, oy + 1.66, gz + 0.008, 'rgba(255,255,255,0.9)', 2.0);
  }
  line3(ctx, ox + 0.32, oy + 0.46, gz + 0.008, ox + 6.68, oy + 0.46, gz + 0.008, 'rgba(255,255,255,0.85)', 1.8);
  line3(ctx, ox + 0.32, oy + 1.66, gz + 0.008, ox + 6.68, oy + 1.66, gz + 0.008, 'rgba(255,255,255,0.85)', 1.8);
  // lane arrows and wheel stops
  for (let i = 0; i < 2; i++) {
    const ax = ox + 0.9 + i * 3.5;
    chevron(ctx, ax, oy + 1.86, gz + 0.01, 'x', 0.16, M.safetyYellow);
  }
  for (let i = 0; i < bays; i++) {
    const wx = ox + 0.32 + (i + 0.5) * bayW;
    metalBox(ctx, wx - 0.16, oy + 1.5, gz + 0.006, 0.32, 0.07, 0.055, M.concreteLight, { lw: 0.4, bevel: false });
  }
  // planted islands at both ends
  planter(ctx, ox + 0.16, oy + 0.36, gz + 0.01, 0.2, 1.34, C.gold);
  planter(ctx, ox + 6.62, oy + 0.36, gz + 0.01, 0.2, 1.34, C.coral);

  // parked cars (leave bay 3 open for EV chargers at L1+)
  const carColors: Array<string | null> = ['#FFD15C', '#FF8E72', null, '#63D4C9', '#B39CFF', '#F5F7F8'];
  for (let i = 0; i < bays; i++) {
    const isEmptyForCharger = tier >= 1 && i === 2;
    if (isEmptyForCharger || carColors[i] === null) continue;
    const cx = ox + 0.32 + (i + 0.5) * bayW;
    const cy = oy + 1.08 + (i % 2) * 0.03;
    groundShadow(ctx, cx - 0.16, cy - 0.26, 0.32, 0.52, gz + 0.008, 0.2);
    drawCar(ctx, cx, cy, gz + 0.01, carColors[i] as string, 'y', 0.94);
    // windshield glint
    const gp = project(cx, cy - 0.02, gz + 0.28);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(gp.x - 2, gp.y - 1, 3.2, 1.8, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // EV chargers at L1+
  if (tier >= 1) {
    const ccx = ox + 0.32 + 2.5 * bayW;
    for (const dx of [-0.34, 0.34]) {
      metalBox(ctx, ccx + dx - 0.07, oy + 0.62, gz + 0.01, 0.14, 0.14, 0.64, M.offWhite, { lw: 0.6, outline: 'rgba(24,38,52,0.35)' });
      faceY(ctx, ccx + dx - 0.045, ccx + dx + 0.035, oy + 0.764, gz + 0.44, gz + 0.56, '#BDEBF7', { highlight: false, outline: 'rgba(24,38,52,0.3)', lw: 0.5 });
      faceY(ctx, ccx + dx - 0.03, ccx + dx + 0.02, oy + 0.768, gz + 0.47, gz + 0.53, M.safetyGreen, { highlight: false });
      statusLed(ctx, ccx + dx, oy + 0.77, gz + 0.38, M.ledGreen, 1.6, true);
      // charging cable
      pipe(ctx, [[ccx + dx, oy + 0.78, gz + 0.24], [ccx + dx * 1.5, oy + 1.12, gz + 0.16], [ccx + dx * 1.2, oy + 1.34, gz + 0.14]], M.cable, 0.018, { joints: false });
    }
    // solar canopy: steel posts, beams and tilted PV arrays
    const posts = [ox + 0.42, ox + 2.55, ox + 4.7, ox + 6.62];
    for (const px of posts) {
      metalBox(ctx, px - 0.045, oy + 0.38, gz, 0.09, 0.09, 1.22, M.steel, { lw: 0.55 });
      metalBox(ctx, px - 0.045, oy + 1.64, gz, 0.09, 0.09, 1.22, M.steel, { lw: 0.55 });
    }
    for (const by of [oy + 0.4, oy + 1.66]) {
      line3(ctx, ox + 0.36, by, gz + 1.24, ox + 6.7, by, gz + 1.24, M.steelDark, 3.2);
      line3(ctx, ox + 0.36, by, gz + 1.26, ox + 6.7, by, gz + 1.26, 'rgba(255,255,255,0.55)', 1.0);
    }
    const segs = 3;
    const segW = 6.12 / segs;
    for (let s = 0; s < segs; s++) {
      const px = ox + 0.44 + s * (segW + 0.06);
      pvPanel(ctx, px, oy + 0.42, gz + 1.24, segW - 0.06, 1.34, 0.06, 5, 2, false);
    }
    // canopy fascia and inverter cabinet
    faceY(ctx, ox + 0.36, ox + 6.7, oy + 1.76, gz + 1.22, gz + 1.3, M.safetyGreen, { highlight: false });
    metalBox(ctx, ox + 6.34, oy + 1.72, gz + 0.01, 0.34, 0.28, 0.46, M.offWhite, { lw: 0.6 });
    faceY(ctx, ox + 6.38, ox + 6.64, oy + 2.004, gz + 0.2, gz + 0.34, M.water, { highlight: false });
    statusLed(ctx, ox + 6.42, oy + 2.01, gz + 0.14, M.ledGreen, 1.5);
  }

  if (e.zoom > 1.06) {
    const p = project(ox + 3.5, oy + 0.12, tier >= 1 ? 1.95 : 1.0);
    worldChip(ctx, p.x, p.y, tier >= 1 ? 'Solar canopy + EV charging' : 'Staff parking', {
      zoom: e.zoom,
      size: 8,
      bg: 'rgba(255,255,255,0.93)',
      color: C.inkSoft,
      border: alpha(C.leaf, 0.5),
    });
  }
  return tier >= 1 ? 1.55 : 0.55;
};

/* ------------------------------------------------------------------ */
/* 10. Community plaza & café                                         */
/* ------------------------------------------------------------------ */

export const drawPlaza: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy } = objRect(e);
  if (!e.built) return drawGhost(e, C.orange, 0.65, 'Community plaza');
  const tier = e.tier;
  const gz = 0.035;

  // warm stone plaza with decorative bands and a circular medallion
  concretePad(ctx, ox + 0.14, oy + 0.28, 3.72, 1.5, gz, { color: '#F2E4CF', cut: 0.18, joints: 4 });
  faceTop(ctx, ox + 0.26, oy + 0.4, gz + 0.004, 3.48, 1.26, '#F7ECDB', { sheen: false });
  for (let i = 0; i < 4; i++) {
    const px = ox + 0.55 + i * 0.82;
    line3(ctx, px, oy + 0.5, gz + 0.008, px + 0.22, oy + 1.5, gz + 0.008, 'rgba(255,170,140,0.35)', 3.0);
  }
  const med = project(ox + 2.18, oy + 1.02, gz + 0.01);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,160,130,0.55)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(med.x, med.y, 28, 14, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(med.x, med.y, 19, 9.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Café pavilion on the left
  const cx = ox + 0.3, cy = oy + 0.34, cw = 1.3, cd = 0.9, ch = 0.94;
  groundShadow(ctx, cx, cy, cw, cd, gz + 0.01, 0.22);
  metalBox(ctx, cx, cy, gz + 0.01, cw, cd, ch, '#FBF2E4', {
    top: '#FFFDF8',
    left: '#F8EBD8',
    right: '#E2CDB2',
    outline: 'rgba(70,48,28,0.3)',
    lw: 0.9,
    seams: 3,
  });
  const cyF = cy + cd;
  // terracotta base
  faceY(ctx, cx + 0.02, cx + cw - 0.02, cyF + 0.003, gz + 0.01, gz + 0.2, '#D9A47C', { highlight: false });
  // serving window with interior glow and espresso bar
  faceY(ctx, cx + 0.2, cx + 1.02, cyF + 0.004, gz + 0.42, gz + 0.82, '#3A2C22', { highlight: false, outline: 'rgba(50,30,18,0.5)', lw: 0.7 });
  faceY(ctx, cx + 0.24, cx + 0.98, cyF + 0.008, gz + 0.46, gz + 0.78, 'rgba(255,214,150,0.42)', { highlight: false });
  // counter, espresso machine, cups and menu board
  faceY(ctx, cx + 0.16, cx + 1.06, cyF + 0.012, gz + 0.34, gz + 0.42, '#C98A5A', { highlight: false, outline: 'rgba(50,30,18,0.4)', lw: 0.6 });
  faceY(ctx, cx + 0.28, cx + 0.52, cyF + 0.014, gz + 0.46, gz + 0.62, M.steel, { highlight: false, outline: 'rgba(24,38,52,0.4)', lw: 0.5 });
  faceY(ctx, cx + 0.32, cx + 0.48, cyF + 0.016, gz + 0.5, gz + 0.56, M.graphiteMid, { highlight: false });
  for (let i = 0; i < 3; i++) faceY(ctx, cx + 0.62 + i * 0.1, cx + 0.68 + i * 0.1, cyF + 0.014, gz + 0.46, gz + 0.54, i === 1 ? C.coral : '#FFFFFF', { highlight: false });
  faceY(ctx, cx + 0.74, cx + 0.98, cyF + 0.014, gz + 0.66, gz + 0.78, '#2F3A42', { highlight: false });
  faceY(ctx, cx + 0.78, cx + 0.94, cyF + 0.016, gz + 0.69, gz + 0.75, '#FFE38A', { highlight: false });
  // striped coral/cream awning with valance
  const awY0 = cyF + 0.02, awY1 = cyF + 0.44;
  const stripes = 8;
  for (let s = 0; s < stripes; s++) {
    const x0 = cx - 0.06 + (s / stripes) * (cw + 0.12);
    const x1 = cx - 0.06 + ((s + 1) / stripes) * (cw + 0.12);
    const pts = pts3([[x0, awY0, gz + 1.0], [x1, awY0, gz + 1.0], [x1, awY1, gz + 0.82], [x0, awY1, gz + 0.82]]);
    fillPoly(ctx, pts, s % 2 === 0 ? '#FF8C70' : '#FFF4E4');
    strokePoly(ctx, pts, 'rgba(120,60,40,0.18)', 0.6);
  }
  faceY(ctx, cx - 0.06, cx + cw + 0.06, awY1, gz + 0.74, gz + 0.82, '#FF8C70', { highlight: false });
  // scalloped valance
  for (let s = 0; s < stripes; s++) {
    const x0 = cx - 0.06 + (s / stripes) * (cw + 0.12);
    const x1 = cx - 0.06 + ((s + 1) / stripes) * (cw + 0.12);
    const mid = (x0 + x1) / 2;
    const p0 = project(x0, awY1, gz + 0.74);
    const p1 = project(mid, awY1, gz + 0.7);
    const p2 = project(x1, awY1, gz + 0.74);
    ctx.fillStyle = s % 2 === 0 ? '#FF8C70' : '#FFF4E4';
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.closePath();
    ctx.fill();
  }
  // roof slab with green roof and café medallion
  drawCap(ctx, cx - 0.05, cy - 0.04, gz + 0.01 + ch, cw + 0.1, cd + 0.08, 0.07, M.roof, { outlineWidth: 0.7 });
  roofGarden(ctx, cx + 0.1, cy + 0.1, gz + 0.01 + ch + 0.075, cw - 0.2, cd - 0.26);
  const sp = project(cx + cw * 0.5, cy + 0.12, gz + 0.74);
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = alpha(C.coral, 0.8);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(sp.x, sp.y, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.coral;
  ctx.beginPath();
  ctx.roundRect(sp.x - 6, sp.y - 5, 11, 9, 3);
  ctx.fill();
  ctx.strokeStyle = C.coral;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(sp.x + 6, sp.y - 1, 3, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();
  // steam wisps
  if (!e.reduceMotion) {
    for (let i = 0; i < 2; i++) {
      const t = (e.time * 0.4 + i * 0.5) % 1;
      const wp = project(cx + 0.4 + i * 0.12, cyF + 0.06, gz + 0.7 + t * 0.22);
      ctx.strokeStyle = alpha('#FFFFFF', 0.55 * (1 - t));
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(wp.x, wp.y);
      ctx.quadraticCurveTo(wp.x + 4, wp.y - 4, wp.x, wp.y - 8);
      ctx.stroke();
    }
  }

  // Outdoor seating: umbrellas, tables, people
  umbrella(ctx, ox + 2.02, oy + 0.78, gz + 0.01, 0.34, tier >= 1 ? C.coral : C.gold);
  umbrella(ctx, ox + 2.92, oy + 1.22, gz + 0.01, 0.3, tier >= 1 ? C.gold : C.coral);
  if (tier >= 1) umbrella(ctx, ox + 1.86, oy + 1.36, gz + 0.01, 0.26, C.aqua);
  // flower planters along the front edge
  planter(ctx, ox + 1.72, oy + 1.58, gz + 0.01, 0.38, 0.2, C.coral);
  planter(ctx, ox + 2.24, oy + 1.58, gz + 0.01, 0.38, 0.2, C.gold);
  planter(ctx, ox + 2.76, oy + 1.58, gz + 0.01, 0.38, 0.2, '#FFB3C7');
  bench(ctx, ox + 1.5, oy + 0.38, gz + 0.01, 0.5, 'x');
  tinyPerson(ctx, ox + 2.42, oy + 0.66, gz + 0.02, C.indigo, '#FFFFFF');
  tinyPerson(ctx, ox + 2.76, oy + 1.46, gz + 0.02, C.gold, C.coral);
  tinyPerson(ctx, ox + 2.06, oy + 1.24, gz + 0.02, '#FFFFFF', C.gold);
  tinyPerson(ctx, ox + 1.68, oy + 1.02, gz + 0.02, C.coral, '#FFFFFF');

  // Tier 2: glass visitor pavilion with green roof and warm-water heat display
  if (tier >= 2) {
    const px = ox + 2.64, py = oy + 0.32, pw = 1.04, pd = 0.82, ph = 1.12;
    groundShadow(ctx, px, py, pw, pd, gz + 0.01, 0.2);
    metalBox(ctx, px, py, gz + 0.01, pw, pd, 0.12, '#D9C2A4', { lw: 0.6 });
    glassY(ctx, px + 0.04, px + pw - 0.04, py + pd, gz + 0.13, gz + 0.01 + ph, { cols: 2, rows: 2, frame: 'rgba(255,252,246,0.95)', tint: '#A6DFEF', dark: '#4A94B8', lw: 1.2 });
    glassX(ctx, px + pw, py + 0.04, py + pd - 0.04, gz + 0.13, gz + 0.01 + ph, { cols: 2, rows: 2, frame: 'rgba(255,252,246,0.9)', lw: 1.1 });
    for (const [fx, fy] of [[px, py], [px + pw, py], [px + pw, py + pd], [px, py + pd]] as Array<[number, number]>) {
      line3(ctx, fx, fy, gz + 0.01, fx, fy, gz + 0.01 + ph + 0.04, '#FFF8EE', 2.2);
    }
    // warm-water heat display inside: coral tank, pipes and info screen
    metalBox(ctx, px + 0.16, py + 0.36, gz + 0.14, 0.3, 0.3, 0.46, M.coolantWarm, { lw: 0.6 });
    faceY(ctx, px + 0.2, px + 0.42, py + 0.664, gz + 0.3, gz + 0.5, '#FFD4BE', { highlight: false });
    pipe(ctx, [[px + 0.46, py + 0.5, gz + 0.3], [px + 0.72, py + 0.5, gz + 0.3], [px + 0.72, py + 0.5, gz + 0.76]], M.coolantWarm, 0.028, { joints: true });
    pipe(ctx, [[px + 0.72, py + 0.5, gz + 0.76], [px + 0.56, py + 0.5, gz + 0.76]], M.coolant, 0.024, { joints: true });
    faceY(ctx, px + 0.62, px + 0.9, py + 0.66, gz + 0.48, gz + 0.72, '#BDEBF7', { highlight: false, outline: 'rgba(24,38,52,0.3)', lw: 0.5 });
    faceY(ctx, px + 0.66, px + 0.86, py + 0.664, gz + 0.54, gz + 0.66, alpha(C.coral, 0.9), { highlight: false });
    drawCap(ctx, px - 0.05, py - 0.04, gz + 0.01 + ph + 0.04, pw + 0.1, pd + 0.08, 0.085, M.roof, { outlineWidth: 0.7 });
    roofGarden(ctx, px + 0.08, py + 0.08, gz + 0.01 + ph + 0.125, pw - 0.16, pd - 0.16);
    faceY(ctx, px - 0.04, px + pw + 0.04, py + pd + 0.048, gz + 0.01 + ph + 0.06, gz + 0.01 + ph + 0.09, C.coral, { highlight: false });
  }

  if (e.zoom > 1.1) {
    const p = project(ox + 2.0, oy + 0.15, 1.55);
    worldChip(ctx, p.x, p.y, tier >= 2 ? 'Plaza · visitor pavilion' : tier >= 1 ? 'Community plaza & café' : 'Community plaza', {
      zoom: e.zoom,
      size: 8,
      bg: 'rgba(255,255,255,0.93)',
      color: C.inkSoft,
      border: alpha(C.orange, 0.5),
    });
  }
  drawBuildBits(e, ox + 0.35, oy + 1.62, 1.2, 0.08, 1.0);
  return 1.55;
};

/* ------------------------------------------------------------------ */
/* 11. Retention pond & biodiversity park                             */
/* ------------------------------------------------------------------ */

export const drawRetentionPond: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy } = objRect(e);
  if (!e.built) return drawGhost(e, C.mint, 0.45, 'Retention pond');
  const tier = e.tier;
  const cx = ox + 3.5;
  const cy = oy + 1.04;

  // walking path ring around the pond
  const pathPts: Array<[number, number]> = [];
  for (let i = 0; i <= 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const px = cx + Math.cos(a) * 3.34;
    const py = cy + Math.sin(a) * 0.88;
    pathPts.push([px, Math.max(oy + 0.12, Math.min(oy + 1.9, py))]);
  }
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 19;
  ctx.beginPath();
  pathPts.forEach(([px, py], i) => {
    const p = project(px, py, 0.03);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#F3E4C9';
  ctx.lineWidth = 15;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([10, 12]);
  ctx.stroke();
  ctx.restore();

  // sandy rim, shallow shelf and deep water polygons
  const rimPts: Array<{ x: number; y: number }> = [];
  const waterPts: Array<{ x: number; y: number }> = [];
  const shallowPts: Array<{ x: number; y: number }> = [];
  const deepPts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const wob = 1 + 0.07 * Math.sin(a * 3 + 0.8) + 0.05 * Math.cos(a * 5 + 0.3);
    const rx = 3.02 * wob;
    const ry = 0.68 * wob;
    const px = cx + Math.cos(a) * rx;
    const py = cy + Math.sin(a) * ry * (Math.sin(a) > 0 ? 1.0 : 0.92);
    rimPts.push(project(px, py, 0.035));
    waterPts.push(project(cx + Math.cos(a) * rx * 0.93, cy + Math.sin(a) * ry * 0.9, 0.04));
    shallowPts.push(project(cx + Math.cos(a) * rx * 0.82, cy + Math.sin(a) * ry * 0.78, 0.043));
    deepPts.push(project(cx + Math.cos(a) * rx * 0.58, cy + Math.sin(a) * ry * 0.52, 0.046));
  }
  fillPoly(ctx, rimPts, '#F1DFC0');
  strokePoly(ctx, rimPts, 'rgba(255,255,255,0.85)', 2.2);
  // water gradient: deep teal center, light aqua edges
  const w0 = project(ox + 1.4, oy + 0.3, 0.04);
  const w1 = project(ox + 5.6, oy + 1.8, 0.04);
  const grad = ctx.createLinearGradient(w0.x, w0.y, w1.x, w1.y);
  grad.addColorStop(0, '#8CE8F7');
  grad.addColorStop(0.45, '#4FD0EC');
  grad.addColorStop(1, '#259FCB');
  fillPoly(ctx, waterPts, grad);
  strokePoly(ctx, waterPts, 'rgba(255,255,255,0.72)', 1.4);
  fillPoly(ctx, shallowPts, 'rgba(150,238,250,0.32)');
  fillPoly(ctx, deepPts, 'rgba(22,118,166,0.28)');
  // shoreline highlight
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  shallowPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // animated ripples
  const ripplePhase = e.reduceMotion ? 0 : e.time;
  for (let i = 0; i < 6; i++) {
    const rx = ox + 1.35 + i * 0.82;
    const ry = oy + 0.68 + (i % 3) * 0.28;
    const rp = project(rx, ry, 0.047);
    const tw = (ripplePhase * 0.35 + i * 0.21) % 1;
    ctx.strokeStyle = alpha('#FFFFFF', 0.5 * (1 - tw * 0.65));
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(rp.x, rp.y, 10 + tw * 18, 5 + tw * 8.5, -0.02, 0, Math.PI * 2);
    ctx.stroke();
  }

  // fountain: stone basin, central jet and arcing spray
  const fp = project(ox + 4.5, oy + 0.94, 0.05);
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.ellipse(fp.x, fp.y, 19, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#D9D2C2';
  ctx.beginPath();
  ctx.ellipse(fp.x, fp.y, 16, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = alpha(C.waterLight, 0.95);
  ctx.beginPath();
  ctx.ellipse(fp.x, fp.y, 11, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = M.steel;
  ctx.beginPath();
  ctx.ellipse(fp.x, fp.y - 3, 3.4, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const fa = e.reduceMotion ? 0.7 : 0.6 + 0.4 * Math.sin(e.time * 2.2);
  ctx.save();
  ctx.strokeStyle = alpha('#FFFFFF', 0.9 * fa);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const t = e.reduceMotion ? 0.5 : ((e.time * 0.7 + i * 0.2) % 1);
    const dir = (i - 2) / 2;
    const sx = fp.x + dir * 18 * t;
    const sy = fp.y - 4 - Math.sin(t * Math.PI) * (22 + (2 - Math.abs(i - 2)) * 4);
    ctx.beginPath();
    ctx.moveTo(fp.x + dir * 3, fp.y - 5);
    ctx.quadraticCurveTo(fp.x + dir * 10, fp.y - 26, sx, sy);
    ctx.stroke();
  }
  // central jet
  ctx.strokeStyle = alpha('#FFFFFF', 0.85 * fa);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(fp.x, fp.y - 5);
  ctx.lineTo(fp.x, fp.y - 32);
  ctx.stroke();
  ctx.restore();

  // lily pads and blossoms
  const pads: Array<[number, number, number, string]> = [
    [ox + 1.86, oy + 0.86, 0.17, '#69CB7A'],
    [ox + 2.22, oy + 1.42, 0.14, '#7DD68B'],
    [ox + 3.12, oy + 1.25, 0.15, '#60C374'],
    [ox + 5.22, oy + 1.28, 0.16, '#6FD181'],
    [ox + 4.0, oy + 1.5, 0.12, '#83DA90'],
    [ox + 2.72, oy + 0.74, 0.11, '#79D388'],
  ];
  for (let i = 0; i < (tier >= 1 ? pads.length : 4); i++) {
    const [px, py, pr, col] = pads[i];
    const pp = project(px, py, 0.05);
    ctx.fillStyle = 'rgba(20,80,90,0.18)';
    ctx.beginPath();
    ctx.ellipse(pp.x + 1.5, pp.y + 1.5, pr * 128, pr * 64, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(pp.x, pp.y, pr * 128, pr * 64, 0, 0.4, Math.PI * 2 - 0.1);
    ctx.lineTo(pp.x, pp.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    if (i % 2 === 0) {
      ctx.fillStyle = '#FFB2CC';
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(pp.x - 3 + Math.cos(a) * 3.2, pp.y - 4 + Math.sin(a) * 2.2, 2.4, 1.8, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FFE38A';
      ctx.beginPath();
      ctx.arc(pp.x - 3, pp.y - 4, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // rocks around the shoreline
  const rocks: Array<[number, number, number]> = [
    [ox + 0.62, oy + 0.78, 0.12], [ox + 0.86, oy + 1.3, 0.1], [ox + 1.5, oy + 1.72, 0.11],
    [ox + 2.6, oy + 1.8, 0.09], [ox + 4.1, oy + 1.82, 0.12], [ox + 5.5, oy + 1.72, 0.1],
    [ox + 6.3, oy + 1.28, 0.13], [ox + 6.18, oy + 0.66, 0.1], [ox + 5.1, oy + 0.34, 0.11], [ox + 3.0, oy + 0.28, 0.09],
  ];
  for (let i = 0; i < rocks.length; i++) {
    const [rx, ry, rr] = rocks[i];
    const rp = project(rx, ry, 0.04);
    ctx.fillStyle = 'rgba(34,58,80,0.18)';
    ctx.beginPath();
    ctx.ellipse(rp.x + 2, rp.y + 2, rr * 64, rr * 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i % 2 === 0 ? '#B9B8B0' : '#A6A8A4';
    ctx.beginPath();
    ctx.ellipse(rp.x, rp.y, rr * 64, rr * 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(rp.x - rr * 18, rp.y - rr * 10, rr * 28, rr * 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // reeds and cattails at the banks
  const reedSpots: Array<[number, number]> = [
    [ox + 0.72, oy + 0.92], [ox + 6.28, oy + 1.02], [ox + 1.12, oy + 1.58], [ox + 5.82, oy + 1.68], [ox + 4.92, oy + 0.44],
  ];
  const reedCount = tier >= 1 ? reedSpots.length : 3;
  for (let i = 0; i < reedCount; i++) {
    const [rx, ry] = reedSpots[i];
    for (let k = 0; k < 5; k++) {
      const base = project(rx + k * 0.055, ry + (k % 2) * 0.04, 0.04);
      const sway = e.reduceMotion ? 0 : Math.sin(e.time * 1.2 + k + i) * 2.2;
      const topX = base.x + 3 + sway + k * 2;
      const topY = base.y - 22 - k * 4;
      ctx.strokeStyle = k % 2 === 0 ? '#4FAE65' : '#7BCE7C';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.quadraticCurveTo(base.x + sway * 0.5, (base.y + topY) / 2, topX, topY);
      ctx.stroke();
      if (k % 2 === 0) {
        ctx.fillStyle = '#B98552';
        ctx.beginPath();
        ctx.ellipse(topX, topY, 2.6, 5.8, 0.15, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // pollinator meadow flowers on the banks
  const flowers: Array<[number, number, string]> = [
    [ox + 1.2, oy + 0.3, '#FFB3C7'], [ox + 2.2, oy + 0.22, '#FFE38A'], [ox + 3.4, oy + 1.86, '#FFB76B'],
    [ox + 4.8, oy + 1.86, '#FF9EBB'], [ox + 5.9, oy + 0.52, '#C7A6FF'], [ox + 2.9, oy + 0.3, '#FFE38A'],
    [ox + 0.5, oy + 1.5, '#FFB3C7'], [ox + 6.5, oy + 1.5, '#FFE38A'],
  ];
  for (let i = 0; i < (tier >= 1 ? flowers.length : 5); i++) {
    const [fx, fy, col] = flowers[i];
    flowerClump(ctx, fx, fy, 0.05, col, 5);
  }

  // small ornamental trees and bushes at the ends
  bush(ctx, ox + 0.46, oy + 0.42, 0.04, 0.2, '#6FC276');
  bush(ctx, ox + 6.5, oy + 0.46, 0.04, 0.22, '#66BB74');
  bush(ctx, ox + 6.56, oy + 1.62, 0.04, 0.18, '#7BCB80');
  bush(ctx, ox + 0.44, oy + 1.68, 0.04, 0.17, '#72C47A');
  // little tree at left end
  const tp = project(ox + 0.34, oy + 0.34, 0.04);
  ctx.fillStyle = '#9A6B42';
  ctx.fillRect(tp.x - 2, tp.y - 26, 4, 26);
  for (const [dx, dy, r, col] of [[-8, -34, 13, '#5DBB70'], [7, -38, 15, '#6FC77A'], [0, -48, 14, '#86D48A'], [-3, -30, 10, '#4FAE65']] as Array<[number, number, number, string]>) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(tp.x + dx, tp.y + dy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(tp.x + dx - r * 0.3, tp.y + dy - r * 0.3, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // benches and a small wooden viewing deck
  bench(ctx, ox + 3.05, oy + 1.82, 0.04, 0.68, 'x');
  if (tier >= 1) {
    bench(ctx, ox + 1.28, oy + 0.26, 0.04, 0.56, 'x');
    // wooden boardwalk strip at the front-right
    faceTop(ctx, ox + 4.72, oy + 1.72, 0.045, 0.9, 0.24, '#D9A066', { sheen: false, outline: 'rgba(70,45,20,0.35)', lw: 0.6 });
    for (let i = 1; i < 5; i++) line3(ctx, ox + 4.72 + i * 0.18, oy + 1.72, 0.048, ox + 4.72 + i * 0.18, oy + 1.96, 0.048, 'rgba(70,45,20,0.3)', 0.8);
    // pollinator sign
    const sp = project(ox + 0.62, oy + 0.62, 0.06);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = alpha(C.gold, 0.85);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y - 14, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.gold;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y - 14, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y - 14, 1.6, 0, Math.PI * 2);
    ctx.fill();
    // butterflies
    if (!e.reduceMotion) {
      for (let i = 0; i < 3; i++) {
        const t = e.time * 0.45 + i * 1.8;
        const bxp = ox + 2.8 + Math.cos(t) * 1.9 + i * 0.9;
        const byp = oy + 0.7 + Math.sin(t * 1.4) * 0.55;
        const pp = project(bxp, byp, 0.54 + Math.sin(t * 2.3) * 0.14);
        const flap = 0.55 + 0.45 * Math.abs(Math.sin(e.time * 9 + i));
        ctx.fillStyle = i === 0 ? '#FFB3C7' : i === 1 ? '#FFD15C' : '#C7A6FF';
        ctx.beginPath();
        ctx.ellipse(pp.x - 4 * flap, pp.y - 2, 4.8 * flap, 3.6, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(pp.x + 4 * flap, pp.y - 2, 4.8 * flap, 3.6, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#5B6C7E';
        ctx.beginPath();
        ctx.ellipse(pp.x, pp.y - 1.5, 1.4, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  if (e.zoom > 1.1) {
    const p = project(ox + 3.6, oy + 0.04, 0.55);
    worldChip(ctx, p.x, p.y, tier >= 1 ? 'Biodiversity park · stormwater' : 'Retention pond', {
      zoom: e.zoom,
      size: 8,
      bg: 'rgba(255,255,255,0.93)',
      color: C.inkSoft,
      border: alpha(C.aqua, 0.55),
    });
  }
  drawBuildBits(e, ox + 2.6, oy + 1.84, 1.6, 0.06, 0.8);
  return 0.42;
};

export const SUPPORT_DRAWERS: Record<string, ObjectDrawFn> = {
  'immersion-lab': drawImmersionLab,
  'fab-lab': drawFabLab,
  'solar-field': drawSolarField,
  'training-center': drawTrainingCenter,
  'noc-admin': drawNocAdmin,
  'loading-dock': drawLoadingDock,
  'security-gate': drawSecurityGate,
  'meet-me-room': drawMeetMeRoom,
  parking: drawParking,
  plaza: drawPlaza,
  'retention-pond': drawRetentionPond,
};

void drawBox;
void drawFan;
void quadY;
void quadX;
void drawCylinder;
void drawCap;
void drawCar;
void drawGhost;
void faceY;
void faceX;
void faceTop;
void ventY;
void ventX;
void hazardBandY;
void hazardBandX;
void stencil;
void nameplate;
void glassY;
void glassX;
void pipe;
void cableTray;
void doorY;
void doorX;
void containerBox;
void concretePad;
void groundShadow;
void warningDiamond;
void gauge;
void exhaustStack;
void roofVent;
void statusLed;
void roofPipe;
void chevron;
void lineY;
void FONT;

