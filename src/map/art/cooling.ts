/* Cooling, water & heat-reuse yard sprites: realistic plant equipment in bright daylight. */

import { project } from '../projection';
import { C, shade, alpha } from '../palette';
import {
  drawBox,
  drawCylinder,
  drawHorizontalCylinder,
  drawFan,
  quadY,
  quadX,
  line3,
  pts3,
  fillPoly,
  strokePoly,
  worldChip,
  drawCap,
} from '../primitives';
import { drawGhost, drawBuildBits, objRect, type ObjectDrawFn } from './shared';
import {
  M,
  faceY,
  faceX,
  faceTop,
  metalBox,
  ventY,
  ventX,
  radiatorY,
  radiatorX,
  hazardBandY,
  stencil,
  nameplate,
  glassY,
  pipe,
  doorY,
  concretePad,
  groundShadow,
  warningDiamond,
  gauge,
  roofVent,
  statusLed,
  roofPipe,
  chevron,
} from './detail';

/* ------------------------------------------------------------------ */
/* Shared cooling helpers                                             */
/* ------------------------------------------------------------------ */

function circlePts(cx: number, cy: number, z: number, r: number, seg = 24): Array<{ x: number; y: number }> {
  const out: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    out.push(project(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z));
  }
  return out;
}

/** Top-mounted fan with a dark shroud, blades and optional wire guard. */
function fanDeck(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  z: number,
  r: number,
  angle: number,
  opts: { blades?: string; inner?: string; ring?: string; guard?: boolean; shroud?: string } = {},
): void {
  const shroud = opts.shroud ?? '#2B3640';
  const outer = circlePts(cx, cy, z, r * 1.08, 24);
  fillPoly(ctx, outer, shroud);
  strokePoly(ctx, outer, 'rgba(18,28,38,0.55)', 1.0);
  const inner = circlePts(cx, cy, z + 0.004, r * 0.96, 24);
  fillPoly(ctx, inner, '#1D262E');
  drawFan(ctx, cx, cy, z + 0.012, r * 0.9, angle, {
    ring: opts.ring ?? '#DCE5EA',
    inner: opts.inner ?? '#26323C',
    blades: opts.blades ?? '#6FD0E4',
    hub: '#EEF3F6',
    lw: 0.9,
  });
  if (opts.guard !== false) {
    const p = project(cx, cy, z + 0.03);
    const rx = r * 90.5;
    const ry = r * 45.25;
    ctx.save();
    ctx.strokeStyle = 'rgba(230,240,246,0.42)';
    ctx.lineWidth = 0.8;
    for (const k of [0.72, 0.46, 0.22]) {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx * k, ry * k, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(p.x - rx * 0.86, p.y);
    ctx.lineTo(p.x + rx * 0.86, p.y);
    ctx.moveTo(p.x, p.y - ry * 0.86);
    ctx.lineTo(p.x, p.y + ry * 0.86);
    ctx.stroke();
    ctx.restore();
  }
}

/** Compact pump skid: steel base, motor, volute and pipe stubs. */
function pumpSkid(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  accent: string,
  pumps = 2,
): void {
  metalBox(ctx, x, y, z, w, d, 0.1, M.steelDark, { shadow: true, outline: 'rgba(20,32,44,0.4)' });
  const step = w / pumps;
  for (let i = 0; i < pumps; i++) {
    const cx = x + step * (i + 0.5);
    const cy = y + d * 0.5;
    // motor body
    drawHorizontalCylinder(ctx, cx - step * 0.28, cx + step * 0.12, cy, z + 0.22, 0.1, '#3A7FA6', {
      segments: 12,
      capColor: '#7FC7E4',
      outline: 'rgba(18,30,42,0.45)',
      lw: 0.8,
    });
    // volute / pump casing
    drawCylinder(ctx, cx + step * 0.2, cy, z + 0.1, 0.13, 0.22, accent, {
      segments: 14,
      topColor: shade(accent, 0.28),
      outline: 'rgba(18,30,42,0.45)',
      lw: 0.8,
      highlight: false,
    });
    // coupling guard
    drawBox(ctx, cx + step * 0.08, cy - 0.06, z + 0.16, 0.08, 0.12, 0.12, M.safetyYellow, {
      highlight: false,
      outlineWidth: 0.5,
    });
    statusLed(ctx, cx + step * 0.2, cy + 0.08, z + 0.34, M.ledGreen, 1.6, false);
  }
}

/** Small electrical / control cabinet with screen, LEDs and vents. */
function controlCabinet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  accent: string,
  label?: string,
): void {
  metalBox(ctx, x, y, z, w, d, h, '#E6ECEF', {
    seams: 2,
    bolts: true,
    shadow: true,
    outline: 'rgba(22,36,50,0.4)',
  });
  const yF = y + d;
  const zTop = z + h;
  // accent header
  faceY(ctx, x + 0.03, x + w - 0.03, yF + 0.003, zTop - 0.13, zTop - 0.05, accent, { highlight: false, lw: 0.5 });
  // screen
  faceY(ctx, x + w * 0.16, x + w * 0.84, yF + 0.004, z + h * 0.48, z + h * 0.8, '#17384A', {
    highlight: false,
    outline: 'rgba(10,24,34,0.6)',
    lw: 0.7,
  });
  faceY(ctx, x + w * 0.2, x + w * 0.8, yF + 0.006, z + h * 0.52, z + h * 0.76, '#6FD9EE', { highlight: false });
  // tiny chart bars
  for (let i = 0; i < 4; i++) {
    const bx = x + w * 0.24 + i * w * 0.13;
    const bh = h * (0.06 + (i % 3) * 0.04);
    faceY(ctx, bx, bx + w * 0.07, yF + 0.008, z + h * 0.54, z + h * 0.54 + bh, i === 1 ? M.safetyYellow : '#FFFFFF', { highlight: false });
  }
  // status LEDs
  for (let i = 0; i < 3; i++) {
    statusLed(ctx, x + w * 0.22 + i * w * 0.14, yF + 0.01, z + h * 0.38, i === 0 ? M.ledGreen : i === 1 ? M.ledBlue : M.ledAmber, 1.5, false);
  }
  // louvres
  ventY(ctx, x + w * 0.14, x + w * 0.86, yF + 0.004, z + 0.08, z + h * 0.28, { slats: 4, dark: '#2A343D', lw: 0.6 });
  if (label) {
    nameplate(ctx, label, x + w * 0.5, yF + 0.012, zTop - 0.09, { size: 6.5, padX: 2.5, padY: 1.2 });
  }
}

/** Ribbed steel storage tank with ladder, level gauge, top vent and pipe stub. */
function steelTank(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  z: number,
  radius: number,
  height: number,
  opts: {
    color?: string;
    accent?: string;
    time?: number;
    reduceMotion?: boolean;
    label?: string;
    gaugeLevel?: number;
    ladder?: boolean;
    ribs?: number;
  } = {},
): void {
  const color = opts.color ?? '#F1EEE3';
  const accent = opts.accent ?? M.coolant;
  const topZ = z + height;
  // concrete ring
  drawCylinder(ctx, cx, cy, z, radius * 1.12, 0.07, M.concrete, {
    segments: 24,
    topColor: M.concreteLight,
    outline: 'rgba(24,38,52,0.3)',
    lw: 0.8,
    highlight: false,
  });
  // tank shell
  drawCylinder(ctx, cx, cy, z + 0.07, radius, height, color, {
    segments: 26,
    topColor: shade(color, 0.18),
    outline: 'rgba(22,36,50,0.42)',
    lw: 1.0,
    bandColor: alpha(accent, 0.92),
    bandZ: [z + 0.07 + height * 0.2, z + 0.07 + height * 0.32],
  });
  // vertical cladding seams
  const seamCount = Math.max(4, Math.round(radius * 14));
  for (let i = 0; i < seamCount; i++) {
    const a = -0.15 + (i / (seamCount - 1)) * (Math.PI + 0.3);
    const nx = Math.cos(a);
    const ny = Math.sin(a);
    if (nx + ny < -0.15) continue;
    const p0 = project(cx + nx * radius * 1.003, cy + ny * radius * 1.003, z + 0.12);
    const p1 = project(cx + nx * radius * 1.003, cy + ny * radius * 1.003, topZ - 0.05);
    ctx.save();
    ctx.strokeStyle = 'rgba(40,56,70,0.16)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
    ctx.restore();
  }
  // horizontal stiffening ribs
  const ribs = opts.ribs ?? 3;
  for (let i = 1; i <= ribs; i++) {
    const rz = z + 0.07 + (height * i) / (ribs + 1);
    const p = project(cx, cy, rz);
    ctx.save();
    ctx.strokeStyle = 'rgba(34,50,64,0.28)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, radius * 90.5, radius * 45.25, 0, 0.06, Math.PI - 0.06);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 1.2, radius * 90.5, radius * 45.25, 0, 0.12, Math.PI - 0.12);
    ctx.stroke();
    ctx.restore();
  }
  // top lid and vent
  drawCylinder(ctx, cx, cy, topZ, radius * 0.72, 0.07, shade(color, 0.08), {
    segments: 18,
    topColor: shade(color, 0.24),
    outline: 'rgba(22,36,50,0.35)',
    lw: 0.8,
    highlight: false,
  });
  roofVent(ctx, cx + radius * 0.18, cy - radius * 0.1, topZ + 0.07, radius * 0.16, 0.18, M.steel);
  // front level gauge
  const gy = cy + radius * 0.93;
  const gx = cx + radius * 0.26;
  faceY(ctx, gx - 0.055, gx + 0.055, gy + 0.008, z + 0.22, topZ - 0.16, '#E4EDF2', {
    highlight: false,
    outline: 'rgba(22,36,50,0.4)',
    lw: 0.6,
  });
  const level = opts.gaugeLevel ?? 0.72;
  faceY(ctx, gx - 0.036, gx + 0.036, gy + 0.011, z + 0.25, z + 0.25 + (height - 0.48) * level, accent, { highlight: false });
  for (let k = 1; k < 4; k++) {
    const zz = z + 0.25 + ((height - 0.48) * k) / 4;
    line3(ctx, gx - 0.05, gy + 0.014, zz, gx + 0.05, gy + 0.014, zz, 'rgba(22,36,50,0.35)', 0.7);
  }
  // ladder
  if (opts.ladder !== false) {
    const lx = cx - radius * 0.46;
    const ly = cy + radius * 0.96;
    const lz0 = z + 0.16;
    const lz1 = topZ - 0.04;
    line3(ctx, lx, ly, lz0, lx, ly, lz1, M.steelDark, 1.6);
    line3(ctx, lx + radius * 0.18, ly, lz0, lx + radius * 0.18, ly, lz1, M.steelDark, 1.6);
    const rungs = Math.max(4, Math.round(height / 0.16));
    for (let r = 0; r < rungs; r++) {
      const rz = lz0 + ((r + 0.5) / rungs) * (lz1 - lz0);
      line3(ctx, lx, ly, rz, lx + radius * 0.18, ly, rz, M.steelLight, 1.2);
    }
  }
  // base pipe stub
  pipe(ctx, [[cx + radius * 0.5, cy + radius * 0.72, z + 0.16], [cx + radius * 0.5, cy + radius * 1.18, z + 0.16]], accent, 0.035, { joints: true });
  if (opts.label) {
    nameplate(ctx, opts.label, cx - radius * 0.1, gy + 0.012, z + height * 0.62, { size: 6.5, padX: 2.5, padY: 1.2 });
  }
}

/* ------------------------------------------------------------------ */
/* 1. Thermal plant (air-cooled chillers + centrifugal chiller hall)  */
/* ------------------------------------------------------------------ */

function airChiller(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  time: number,
  reduceMotion: boolean,
  accent: string,
  fanRows: number,
  fanCols: number,
  seed: number,
): void {
  concretePad(ctx, x - 0.1, y - 0.1, w + 0.2, d + 0.2, 0.04, { color: M.concrete, joints: 2 });
  // steel base rails
  metalBox(ctx, x + 0.04, y + 0.04, 0.08, w - 0.08, d - 0.08, 0.14, M.steelDark, {
    shadow: true,
    outline: 'rgba(20,32,44,0.45)',
  });
  const z0 = 0.22;
  const casingH = h * 0.6;
  const zTop = z0 + casingH;
  // main casing
  metalBox(ctx, x, y, z0, w, d, casingH, '#E3E8E6', {
    seams: Math.max(2, Math.round(w / 0.72)),
    bolts: true,
    outline: 'rgba(22,36,50,0.42)',
    lw: 0.95,
  });
  const yF = y + d;
  // accent band + front details
  faceY(ctx, x + 0.04, x + w - 0.04, yF + 0.003, zTop - 0.15, zTop - 0.055, accent, { highlight: false, lw: 0.5 });
  // large louvered condenser intake on the left
  ventY(ctx, x + 0.12, x + w * 0.56, yF + 0.004, z0 + 0.12, zTop - 0.22, {
    slats: 9,
    dark: '#28333C',
    frame: M.steelDark,
    lw: 0.7,
  });
  // control / electrical panel on the right
  const px0 = x + w * 0.62;
  const px1 = x + w - 0.1;
  faceY(ctx, px0, px1, yF + 0.004, z0 + 0.1, zTop - 0.2, '#D8E0E4', {
    highlight: false,
    outline: 'rgba(22,36,50,0.38)',
    lw: 0.7,
  });
  faceY(ctx, px0 + 0.06, px1 - 0.06, yF + 0.007, z0 + casingH * 0.52, zTop - 0.28, '#17384A', { highlight: false });
  faceY(ctx, px0 + 0.1, px1 - 0.1, yF + 0.009, z0 + casingH * 0.56, zTop - 0.32, '#6FD9EE', { highlight: false });
  for (let i = 0; i < 3; i++) {
    statusLed(ctx, px0 + 0.12 + i * 0.12, yF + 0.012, z0 + casingH * 0.42, i === 0 ? M.ledGreen : i === 1 ? M.ledBlue : M.ledAmber, 1.5, false);
  }
  ventY(ctx, px0 + 0.06, px1 - 0.06, yF + 0.007, z0 + 0.08, z0 + casingH * 0.34, { slats: 4, dark: '#2A343D', lw: 0.55 });
  // copper / fin coil on the +x side
  radiatorX(ctx, x + w + 0.003, y + 0.12, y + d - 0.12, z0 + 0.12, zTop - 0.18, {
    fins: Math.max(8, Math.round(d / 0.07)),
    color: '#9FB6C2',
    header: M.steelDark,
  });
  // top fan deck
  faceTop(ctx, x + 0.05, y + 0.05, zTop + 0.004, w - 0.1, d - 0.1, '#D2DADD', {
    outline: 'rgba(22,36,50,0.35)',
    lw: 0.8,
  });
  // dark recessed fan bays
  const r = Math.min((w - 0.34) / (fanCols * 2.25), (d - 0.3) / (fanRows * 2.25), 0.34);
  for (let rr = 0; rr < fanRows; rr++) {
    for (let cc = 0; cc < fanCols; cc++) {
      const fx = x + 0.17 + ((cc + 0.5) / fanCols) * (w - 0.34);
      const fy = y + 0.16 + ((rr + 0.5) / fanRows) * (d - 0.32);
      fanDeck(ctx, fx, fy, zTop + 0.02, r, reduceMotion ? 0.3 + cc : time * (0.85 + rr * 0.12) + seed + cc * 1.1 + rr * 0.6, {
        blades: '#6FD0E4',
        inner: '#26323C',
      });
    }
  }
  // copper refrigerant lines on the front corner
  pipe(ctx, [[x + w - 0.08, yF + 0.03, z0 + 0.14], [x + w - 0.08, yF + 0.03, z0 + 0.4], [x + w + 0.08, yF + 0.03, z0 + 0.4]], M.copper, 0.025, { joints: true });
  // nameplate
  nameplate(ctx, 'CHILLER', x + w * 0.3, yF + 0.012, zTop - 0.1, { size: 6.5, padX: 2.5, padY: 1.2 });
  // small compressor dome at rear edge
  drawCylinder(ctx, x + w * 0.86, y + 0.2, zTop + 0.02, 0.11, 0.18, '#DCE4E8', {
    segments: 12,
    topColor: '#F4F8FA',
    outline: 'rgba(22,36,50,0.4)',
    lw: 0.7,
    highlight: false,
  });
}

function centrifugalChiller(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  cy: number,
  z: number,
  scale: number,
  time: number,
  reduceMotion: boolean,
): void {
  const len = x1 - x0;
  const r1 = 0.27 * scale;
  const r2 = 0.21 * scale;
  // support skids
  for (const sx of [x0 + 0.16, x1 - 0.3]) {
    metalBox(ctx, sx, cy - r1 - 0.02, z, 0.14, r1 * 2 + 0.04, Math.max(0.08, 0.34 - r1 * 0.2), M.steelDark, {
      outline: 'rgba(18,30,42,0.45)',
    });
  }
  // condenser barrel (upper / rear)
  drawHorizontalCylinder(ctx, x0 + 0.08, x1 - 0.08, cy - r1 * 0.55, z + 0.62 * scale, r2, '#3AA9CB', {
    segments: 18,
    capColor: '#8ADFF0',
    outline: 'rgba(16,34,48,0.5)',
    lw: 0.95,
  });
  // evaporator barrel (lower / front)
  drawHorizontalCylinder(ctx, x0, x1, cy + r1 * 0.35, z + 0.36 * scale, r1, '#2B94B9', {
    segments: 20,
    capColor: '#7FD3E8',
    outline: 'rgba(16,34,48,0.55)',
    lw: 1.0,
  });
  // gold service band near the front cap
  const bandX = x1 - 0.22;
  line3(ctx, bandX, cy + r1 * 0.35, z + 0.36 * scale + r1 * 0.86, bandX, cy + r1 * 0.35, z + 0.36 * scale - r1 * 0.86, M.safetyYellow, 2.8);
  // compressor dome on top
  const domeX = x0 + len * 0.32;
  drawCylinder(ctx, domeX, cy - r1 * 0.2, z + 0.62 * scale + r2 * 0.7, 0.17 * scale, 0.26 * scale, '#DDE5E9', {
    segments: 14,
    topColor: '#F7FAFB',
    outline: 'rgba(18,30,42,0.45)',
    lw: 0.8,
    highlight: false,
  });
  drawCylinder(ctx, domeX, cy - r1 * 0.2, z + 0.62 * scale + r2 * 0.7 + 0.26 * scale, 0.09 * scale, 0.07 * scale, '#3AA9CB', {
    segments: 10,
    topColor: '#8ADFF0',
    outline: 'rgba(18,30,42,0.4)',
    lw: 0.6,
    highlight: false,
  });
  // control box / VFD on the front right
  const cbx = x1 - 0.42;
  metalBox(ctx, cbx, cy + r1 * 0.7, z + 0.08, 0.34, 0.2, 0.36, '#E4EAED', {
    outline: 'rgba(18,30,42,0.42)',
    lw: 0.7,
  });
  faceY(ctx, cbx + 0.05, cbx + 0.29, cy + r1 * 0.7 + 0.203, z + 0.24, z + 0.36, '#17384A', { highlight: false });
  faceY(ctx, cbx + 0.08, cbx + 0.26, cy + r1 * 0.7 + 0.206, z + 0.27, z + 0.33, '#6FD9EE', { highlight: false });
  statusLed(ctx, cbx + 0.1, cy + r1 * 0.7 + 0.21, z + 0.16, M.ledGreen, 1.5, false);
  // gauges on the barrel front
  gauge(ctx, x0 + len * 0.62, cy + r1 * 0.35 + r1 * 0.82, z + 0.36 * scale + 0.02, 0.055, reduceMotion ? 0.55 : 0.5 + 0.12 * Math.sin(time * 1.1 + x0));
  // small pipe elbow
  pipe(ctx, [[x0 + 0.12, cy - r1 * 0.55, z + 0.62 * scale + r2 * 0.8], [x0 + 0.12, cy - r1 * 0.55, z + 0.62 * scale + r2 + 0.22], [x0 - 0.06, cy - r1 * 0.55, z + 0.62 * scale + r2 + 0.22]], M.coolant, 0.035, { joints: true });
}

export const drawThermalPlant: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy, w, d } = objRect(e);
  const tier = e.tier;
  if (!e.built) return drawGhost(e, C.aqua, 0.8, 'Thermal plant');

  if (tier === 0) {
    airChiller(ctx, ox + 0.42, oy + 0.5, 2.5, 1.45, 1.15, e.time, e.reduceMotion, C.aqua, 1, 2, 0.3);
    pumpSkid(ctx, ox + 3.05, oy + 1.5, 0.04, 0.72, 0.5, C.aqua, 1);
    // headers from chiller to pump skid
    pipe(ctx, [[ox + 2.92, oy + 1.55, 0.2], [ox + 3.05, oy + 1.55, 0.2]], M.coolant, 0.04, { joints: true });
    pipe(ctx, [[ox + 2.92, oy + 1.82, 0.2], [ox + 3.05, oy + 1.82, 0.2]], M.coolantWarm, 0.035, { joints: true });
    pipe(ctx, [[ox + 0.55, oy + 2.02, 0.16], [ox + 2.9, oy + 2.02, 0.16]], M.coolant, 0.04, { joints: true });
    pipe(ctx, [[ox + 0.55, oy + 2.16, 0.16], [ox + 2.9, oy + 2.16, 0.16]], M.coolantWarm, 0.032, { joints: true });
    drawBuildBits(e, ox + 0.4, oy + 2.3, 2.2, 0.08, 1.2);
    return 1.55;
  }

  if (tier === 1) {
    airChiller(ctx, ox + 0.24, oy + 0.38, 1.72, 1.5, 1.25, e.time, e.reduceMotion, '#5FC9B0', 1, 2, 0.2);
    airChiller(ctx, ox + 2.06, oy + 0.48, 1.68, 1.42, 1.25, e.time, e.reduceMotion, '#5FC9B0', 1, 2, 1.4);
    pumpSkid(ctx, ox + 0.48, oy + 2.2, 0.04, 1.55, 0.48, C.aqua, 2);
    // front headers
    pipe(ctx, [[ox + 0.42, oy + 2.42, 0.2], [ox + 3.68, oy + 2.42, 0.2]], M.coolant, 0.04, { joints: true });
    pipe(ctx, [[ox + 0.42, oy + 2.56, 0.2], [ox + 3.68, oy + 2.56, 0.2]], M.coolantWarm, 0.032, { joints: true });
    pipe(ctx, [[ox + 1.1, oy + 2.2, 0.2], [ox + 1.1, oy + 1.9, 0.2]], M.coolant, 0.035, { joints: true });
    pipe(ctx, [[ox + 2.9, oy + 2.2, 0.2], [ox + 2.9, oy + 1.92, 0.2]], M.coolant, 0.035, { joints: true });
    drawBuildBits(e, ox + 0.4, oy + 2.62, 2.4, 0.08, 1.4);
    return 1.7;
  }

  // Water-cooled centrifugal chiller hall (cutaway plant room)
  const grow = Math.min(2, tier - 2);
  const frameH = 1.82 + grow * 0.16;
  concretePad(ctx, ox + 0.14, oy + 0.2, 3.72, 2.6, 0.04, { color: M.concrete, joints: 3 });
  // raised floor slab
  metalBox(ctx, ox + 0.18, oy + 0.24, 0.04, 3.64, 2.52, 0.12, '#D9E1E5', {
    shadow: true,
    outline: 'rgba(22,36,50,0.35)',
    lw: 0.8,
  });
  const floorZ = 0.16;
  // back wall
  metalBox(ctx, ox + 0.2, oy + 0.24, floorZ, 3.6, 0.13, frameH, '#EDF1F2', {
    seams: 4,
    outline: 'rgba(22,36,50,0.3)',
    lw: 0.85,
  });
  // west wall
  metalBox(ctx, ox + 0.2, oy + 0.37, floorZ, 0.13, 2.36, frameH, '#E5ECEF', {
    seams: 3,
    outline: 'rgba(22,36,50,0.3)',
    lw: 0.85,
  });
  // acoustic / insulated wall panels on the back wall
  for (let i = 0; i < 4; i++) {
    const px0 = ox + 0.42 + i * 0.82;
    faceY(ctx, px0, px0 + 0.66, oy + 0.373, floorZ + 0.34, floorZ + frameH - 0.34, '#D7E0E4', {
      highlight: false,
      outline: 'rgba(22,36,50,0.2)',
      lw: 0.6,
    });
    for (let k = 0; k < 4; k++) {
      line3(ctx, px0 + 0.06, oy + 0.376, floorZ + 0.48 + k * 0.22, px0 + 0.6, oy + 0.376, floorZ + 0.48 + k * 0.22, 'rgba(70,90,104,0.22)', 0.8);
    }
  }
  // aqua fascia band + top beam
  faceY(ctx, ox + 0.26, ox + 3.74, oy + 0.376, floorZ + frameH - 0.26, floorZ + frameH - 0.12, C.aqua, { highlight: false, lw: 0.6 });
  faceX(ctx, ox + 0.334, oy + 0.42, oy + 2.68, floorZ + frameH - 0.26, floorZ + frameH - 0.12, shade(C.aqua, -0.12), { highlight: false, lw: 0.6 });
  metalBox(ctx, ox + 0.08, oy + 0.18, floorZ + frameH, 3.84, 0.18, 0.1, '#F4F7F8', {
    outline: 'rgba(22,36,50,0.3)',
    lw: 0.8,
  });
  faceY(ctx, ox + 0.22, ox + 3.76, oy + 0.363, floorZ + frameH + 0.035, floorZ + frameH + 0.075, C.aqua, { highlight: false, lw: 0.5 });
  // wall-mounted control panel + gauges
  metalBox(ctx, ox + 2.86, oy + 0.39, floorZ + 0.78, 0.62, 0.08, 0.62, '#DDE5E9', {
    outline: 'rgba(22,36,50,0.4)',
    lw: 0.7,
  });
  faceY(ctx, ox + 2.92, ox + 3.42, oy + 0.473, floorZ + 1.08, floorZ + 1.3, '#17384A', { highlight: false });
  faceY(ctx, ox + 2.96, ox + 3.38, oy + 0.476, floorZ + 1.11, floorZ + 1.27, '#6FD9EE', { highlight: false });
  for (let i = 0; i < 3; i++) statusLed(ctx, ox + 2.98 + i * 0.14, oy + 0.48, floorZ + 0.94, i === 0 ? M.ledGreen : i === 1 ? M.ledBlue : M.ledAmber, 1.6, false);
  gauge(ctx, ox + 0.62, oy + 0.38, floorZ + 1.42, 0.07, 0.62);
  gauge(ctx, ox + 0.86, oy + 0.38, floorZ + 1.42, 0.07, 0.38);
  nameplate(ctx, 'CHILLER HALL', ox + 1.75, oy + 0.38, floorZ + frameH - 0.19, { size: 7, padX: 3, padY: 1.4 });

  // chiller barrels
  const chillerY1 = oy + 1.02;
  const scale = 0.92 + grow * 0.04;
  if (tier === 2) {
    centrifugalChiller(ctx, ox + 0.42, ox + 1.9, chillerY1, floorZ, scale, e.time, e.reduceMotion);
    centrifugalChiller(ctx, ox + 1.98, ox + 3.46, chillerY1, floorZ, scale, e.time, e.reduceMotion);
  } else if (tier === 3) {
    centrifugalChiller(ctx, ox + 0.4, ox + 1.82, oy + 0.92, floorZ, scale, e.time, e.reduceMotion);
    centrifugalChiller(ctx, ox + 1.92, ox + 3.34, oy + 0.92, floorZ, scale, e.time, e.reduceMotion);
    centrifugalChiller(ctx, ox + 0.62, ox + 2.12, oy + 1.98, floorZ, scale * 0.92, e.time, e.reduceMotion);
  } else {
    // Four centrifugal machines in a single row for the largest plant.
    const rowY = oy + 1.14;
    const rowScale = 0.72;
    centrifugalChiller(ctx, ox + 0.32, ox + 1.14, rowY, floorZ, rowScale, e.time, e.reduceMotion);
    centrifugalChiller(ctx, ox + 1.2, ox + 2.02, rowY, floorZ, rowScale, e.time, e.reduceMotion);
    centrifugalChiller(ctx, ox + 2.08, ox + 2.9, rowY, floorZ, rowScale, e.time, e.reduceMotion);
    centrifugalChiller(ctx, ox + 2.96, ox + 3.78, rowY, floorZ, rowScale, e.time, e.reduceMotion);
  }

  // pump skid at the front
  if (tier === 2) {
    pumpSkid(ctx, ox + 0.42, oy + 2.16, floorZ, 1.5, 0.46, C.aqua, 2);
  } else if (tier === 3) {
    pumpSkid(ctx, ox + 2.36, oy + 2.16, floorZ, 1.25, 0.44, C.aqua, 2);
  } else {
    pumpSkid(ctx, ox + 0.42, oy + 2.0, floorZ, 1.7, 0.4, C.aqua, 3);
  }

  // chilled-water supply and warm return headers along the front
  const hy = oy + 2.62;
  pipe(ctx, [[ox + 0.3, hy, floorZ + 0.12], [ox + 3.72, hy, floorZ + 0.12]], M.coolant, 0.055, { joints: true });
  pipe(ctx, [[ox + 0.3, hy + 0.12, floorZ + 0.12], [ox + 3.72, hy + 0.12, floorZ + 0.12]], M.coolantWarm, 0.045, { joints: true });
  // branches from headers to chillers
  const branchXs = tier === 2 ? [ox + 0.95, ox + 2.55] : tier === 3 ? [ox + 0.95, ox + 2.55, ox + 1.35] : [ox + 0.73, ox + 1.61, ox + 2.49, ox + 3.37];
  for (const bx of branchXs) {
    pipe(ctx, [[bx, hy, floorZ + 0.12], [bx, hy - 0.28, floorZ + 0.12]], M.coolant, 0.035, { joints: true });
  }
  // overhead pipe rack along the back wall
  const rz = floorZ + frameH + 0.22;
  pipe(ctx, [[ox + 0.34, oy + 0.42, rz], [ox + 3.68, oy + 0.42, rz]], M.coolant, 0.045, { joints: true });
  pipe(ctx, [[ox + 0.34, oy + 0.54, rz + 0.08], [ox + 3.68, oy + 0.54, rz + 0.08]], M.coolantWarm, 0.038, { joints: true });
  for (const px of [ox + 0.36, ox + 2.0, ox + 3.66]) {
    line3(ctx, px, oy + 0.42, floorZ + frameH + 0.1, px, oy + 0.42, rz + 0.1, M.steelDark, 1.6);
  }
  // floor safety line
  line3(ctx, ox + 0.34, oy + 2.08, floorZ + 0.005, ox + 3.66, oy + 2.08, floorZ + 0.005, alpha(M.safetyYellow, 0.8), 2.2, [7, 5]);

  drawBuildBits(e, ox + 0.35, oy + 2.68, 2.4, 0.08, 1.8);
  return frameH + 0.55;
};

/* ------------------------------------------------------------------ */
/* 2. Cooling towers                                                  */
/* ------------------------------------------------------------------ */

export const drawCoolingTowers: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  if (!e.built) return drawGhost(e, C.aqua, 0.8, 'Cooling towers · Stage 1');
  const { ox, oy, w } = objRect(e);
  const tier = e.tier;
  const cells = tier <= 1 ? 2 : tier === 2 ? 4 : 6;
  const cellW = (w - 0.3) / cells;
  const gap = cells === 2 ? 0.18 : 0.08;
  const cw = cellW - gap;
  const cellD = 1.08;
  const cellH = 1.12 + (tier - 1) * 0.2;
  const z0 = 0.2;
  const cy = oy + 0.42;

  concretePad(ctx, ox + 0.1, oy + 0.3, w - 0.2, 1.68, 0.04, { color: M.concrete, joints: 4 });
  // basin with visible water at the front
  metalBox(ctx, ox + 0.14, oy + 0.36, 0.04, w - 0.28, 1.54, 0.16, '#B8C6CB', {
    top: '#C9D7DB',
    shadow: true,
    outline: 'rgba(22,36,50,0.4)',
    lw: 0.85,
  });
  faceTop(ctx, ox + 0.22, oy + 1.48, 0.205, w - 0.44, 0.32, M.water, {
    outline: 'rgba(20,60,86,0.35)',
    lw: 0.7,
  });
  // water ripples
  for (let i = 0; i < 7; i++) {
    const rx = ox + 0.5 + i * ((w - 1.0) / 6);
    const ry = oy + 1.6 + (i % 2) * 0.08;
    const p = project(rx, ry, 0.212);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 8 + (i % 3) * 3, 3.2 + (i % 2), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // basin front accent
  faceY(ctx, ox + 0.2, ox + w - 0.2, oy + 1.903, 0.07, 0.14, alpha(M.coolant, 0.85), { highlight: false, lw: 0.5 });

  for (let i = 0; i < cells; i++) {
    const x = ox + 0.15 + i * cellW + gap / 2;
    const y = cy;
    const xc = x + cw / 2;
    const yF = y + cellD;
    // fiberglass casing
    metalBox(ctx, x, y, z0, cw, cellD, cellH, '#DCD8C8', {
      top: '#ECE9DC',
      left: '#D6D1BF',
      right: '#B9B4A2',
      seams: 2,
      bolts: true,
      outline: 'rgba(22,36,50,0.42)',
      lw: 0.95,
    });
    // lower louvered air intake
    ventY(ctx, x + 0.07, x + cw - 0.07, yF + 0.003, z0 + 0.08, z0 + cellH * 0.58, {
      slats: 8,
      dark: '#26323A',
      frame: M.steelDark,
      lw: 0.7,
    });
    // side louver
    ventX(ctx, x + cw + 0.003, y + 0.12, y + cellD - 0.12, z0 + 0.1, z0 + cellH * 0.54, {
      slats: 6,
      dark: '#26323A',
      frame: M.steelDark,
      lw: 0.65,
    });
    // teal accent band and upper service panel
    faceY(ctx, x + 0.03, x + cw - 0.03, yF + 0.004, z0 + cellH * 0.66, z0 + cellH * 0.76, C.teal, { highlight: false, lw: 0.5 });
    faceY(ctx, x + 0.08, x + cw - 0.08, yF + 0.004, z0 + cellH * 0.8, z0 + cellH - 0.08, '#E6E3D7', {
      highlight: false,
      outline: 'rgba(22,36,50,0.25)',
      lw: 0.6,
    });
    nameplate(ctx, 'NC8412', xc, yF + 0.012, z0 + cellH * 0.86, { size: 6, padX: 2.2, padY: 1.1 });
    statusLed(ctx, x + cw - 0.13, yF + 0.012, z0 + cellH * 0.71, M.ledGreen, 1.7, false);
    // vertical corner trim
    line3(ctx, x + 0.035, yF + 0.006, z0, x + 0.035, yF + 0.006, z0 + cellH, 'rgba(255,255,255,0.55)', 1.2);
    line3(ctx, x + cw - 0.035, yF + 0.006, z0, x + cw - 0.035, yF + 0.006, z0 + cellH, 'rgba(30,46,60,0.3)', 1.2);
    // top shoulder
    metalBox(ctx, x + 0.04, y + 0.04, z0 + cellH, cw - 0.08, cellD - 0.08, 0.1, '#E9E6DA', {
      outline: 'rgba(22,36,50,0.35)',
      lw: 0.8,
    });
    // fan stack
    const stackR = Math.min(cw, cellD) * 0.34;
    drawCylinder(ctx, xc, y + cellD / 2, z0 + cellH + 0.1, stackR * 1.08, 0.16, '#C9C5B5', {
      segments: 22,
      topColor: '#2A343C',
      outline: 'rgba(22,36,50,0.45)',
      lw: 0.9,
      highlight: false,
    });
    fanDeck(ctx, xc, y + cellD / 2, z0 + cellH + 0.27, stackR * 0.88, e.reduceMotion ? 0.4 + i : e.time * 0.55 + i * 0.8, {
      blades: '#4FC4DA',
      inner: '#26323C',
      ring: '#DCE5EA',
    });
    // small access hatch on the upper panel
    faceY(ctx, x + cw * 0.2, x + cw * 0.42, yF + 0.006, z0 + cellH * 0.8, z0 + cellH - 0.12, '#C9C4B3', {
      highlight: false,
      outline: 'rgba(22,36,50,0.35)',
      lw: 0.5,
    });
  }

  // access stairs on the right end
  const stairX = ox + w - 0.14;
  for (let s = 0; s < 6; s++) {
    metalBox(ctx, stairX, oy + 1.18 + s * 0.085, 0.16 + s * 0.19, 0.22, 0.1, 0.05, M.steel, {
      outline: 'rgba(22,36,50,0.35)',
      lw: 0.5,
    });
  }
  line3(ctx, stairX + 0.2, oy + 1.18, 0.62, stairX + 0.2, oy + 1.6, 1.55, M.steelDark, 1.5);
  // front handrail
  for (let i = 0; i < 5; i++) {
    const px = ox + 0.25 + i * ((w - 0.5) / 4);
    line3(ctx, px, oy + 1.88, 0.2, px, oy + 1.88, 0.52, M.steelDark, 1.4);
  }
  line3(ctx, ox + 0.25, oy + 1.88, 0.52, ox + w - 0.25, oy + 1.88, 0.52, M.steelLight, 1.6);

  if (e.zoom > 1.02) {
    const p = project(ox + w * 0.5, oy + 0.3, z0 + cellH + 0.72);
    worldChip(ctx, p.x, p.y, tier === 1 ? '2 × NC8412 cells' : tier === 2 ? '4 × 5.3 MW cells' : '6 × 5.3 MW cells', {
      zoom: e.zoom,
      size: 8,
      bg: 'rgba(255,255,255,0.93)',
      color: C.inkSoft,
      border: alpha(C.aqua, 0.55),
    });
  }
  drawBuildBits(e, ox + 0.3, oy + 1.96, w - 0.6, 0.08, 1.8);
  return z0 + cellH + 0.62;
};

/* ------------------------------------------------------------------ */
/* 3. Water connection                                                */
/* ------------------------------------------------------------------ */

export const drawWaterMain: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy } = objRect(e);
  const tier = e.tier;
  if (!e.built) return drawGhost(e, C.blue, 0.65, 'Water connection');

  concretePad(ctx, ox + 0.16, oy + 0.3, 1.68, 1.42, 0.04, { color: M.concrete, joints: 2 });
  // municipal blue pipe entering from the east edge
  const pipeY = oy + 1.34;
  pipe(ctx, [[ox + 0.08, pipeY, 0.16], [ox + 1.92, pipeY, 0.16]], M.water, 0.075, { joints: true });
  // flanges
  for (const fx of [ox + 0.42, ox + 1.1, ox + 1.62]) {
    faceY(ctx, fx - 0.035, fx + 0.035, pipeY + 0.085, 0.08, 0.25, M.steel, { highlight: false, outline: 'rgba(18,30,42,0.4)', lw: 0.6 });
  }
  // gate valve with handwheel
  const vx = ox + 1.34;
  drawCylinder(ctx, vx, pipeY, 0.2, 0.085, 0.16, '#2C78C9', {
    segments: 12,
    topColor: '#7FC0FF',
    outline: 'rgba(18,30,42,0.45)',
    lw: 0.7,
    highlight: false,
  });
  const vp = project(vx, pipeY, 0.4);
  ctx.save();
  ctx.strokeStyle = M.safetyRed;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(vp.x, vp.y, 8, 4.2, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(vp.x - 7, vp.y);
  ctx.lineTo(vp.x + 7, vp.y);
  ctx.moveTo(vp.x, vp.y - 3.6);
  ctx.lineTo(vp.x, vp.y + 3.6);
  ctx.stroke();
  ctx.restore();
  line3(ctx, vx, pipeY, 0.36, vx, pipeY, 0.42, M.steelDark, 2.0);

  // meter cabinet
  metalBox(ctx, ox + 0.28, oy + 0.38, 0.06, 0.78, 0.62, 0.84, '#E7ECEF', {
    seams: 2,
    bolts: true,
    shadow: true,
    outline: 'rgba(22,36,50,0.42)',
  });
  const yF = oy + 1.0;
  faceY(ctx, ox + 0.32, ox + 1.02, yF + 0.003, 0.76, 0.86, M.water, { highlight: false, lw: 0.5 });
  faceY(ctx, ox + 0.46, ox + 0.88, yF + 0.004, 0.44, 0.68, '#17384A', { highlight: false, outline: 'rgba(10,24,34,0.6)', lw: 0.7 });
  faceY(ctx, ox + 0.5, ox + 0.84, yF + 0.006, 0.48, 0.64, '#7FE0F2', { highlight: false });
  for (let i = 0; i < 3; i++) {
    const bx = ox + 0.54 + i * 0.09;
    faceY(ctx, bx, bx + 0.05, yF + 0.008, 0.5, 0.5 + 0.04 + (i % 2) * 0.04, i === 1 ? M.safetyYellow : '#FFFFFF', { highlight: false });
  }
  gauge(ctx, ox + 0.38, yF + 0.008, 0.58, 0.055, 0.62);
  ventY(ctx, ox + 0.38, ox + 0.94, yF + 0.004, 0.12, 0.34, { slats: 4, dark: '#2A343D', lw: 0.55 });
  statusLed(ctx, ox + 0.94, yF + 0.01, 0.72, M.ledGreen, 1.7, false);
  nameplate(ctx, 'WATER METER', ox + 0.67, yF + 0.012, 0.8, { size: 6, padX: 2.2, padY: 1.1 });
  warningDiamond(ctx, ox + 0.36, yF + 0.012, 0.3, 5.5);

  if (tier >= 1) {
    // backflow preventer + second metering cabinet
    metalBox(ctx, ox + 1.16, oy + 0.42, 0.06, 0.5, 0.7, 0.96, '#E2E9EC', {
      seams: 2,
      bolts: true,
      shadow: true,
      outline: 'rgba(22,36,50,0.42)',
    });
    const yF2 = oy + 1.12;
    faceY(ctx, ox + 1.2, ox + 1.62, yF2 + 0.003, 0.88, 0.98, M.water, { highlight: false, lw: 0.5 });
    faceY(ctx, ox + 1.28, ox + 1.54, yF2 + 0.004, 0.56, 0.8, '#17384A', { highlight: false });
    faceY(ctx, ox + 1.31, ox + 1.51, yF2 + 0.006, 0.6, 0.76, '#7FE0F2', { highlight: false });
    ventY(ctx, ox + 1.24, ox + 1.58, yF2 + 0.004, 0.14, 0.4, { slats: 4, dark: '#2A343D', lw: 0.55 });
    // valve bonnet on top
    drawCylinder(ctx, ox + 1.41, oy + 0.78, 1.02, 0.14, 0.22, '#D5E4EC', {
      segments: 12,
      topColor: M.water,
      outline: 'rgba(18,30,42,0.4)',
      lw: 0.7,
      highlight: false,
    });
  }

  if (tier >= 2) {
    // reclaimed-water mint line
    const rY = oy + 1.66;
    pipe(ctx, [[ox + 0.14, rY, 0.12], [ox + 1.86, rY, 0.12]], M.safetyGreen, 0.055, { joints: true });
    metalBox(ctx, ox + 0.84, rY - 0.12, 0.06, 0.24, 0.24, 0.24, '#E9EEF1', {
      outline: 'rgba(22,36,50,0.4)',
      lw: 0.6,
    });
    faceY(ctx, ox + 0.88, ox + 1.04, rY + 0.123, 0.14, 0.24, M.safetyGreen, { highlight: false });
    nameplate(ctx, 'RECLAIMED', ox + 1.45, rY + 0.06, 0.2, { size: 5.5, padX: 2, padY: 1 });
  }

  if (tier >= 3) {
    // raw-water header rising along the west side
    pipe(ctx, [[ox + 0.12, oy + 0.28, 0.56], [ox + 0.12, oy + 1.56, 0.56]], M.waterDeep, 0.07, { joints: true });
    pipe(ctx, [[ox + 0.12, oy + 0.3, 0.56], [ox + 0.12, oy + 0.3, 0.2]], M.waterDeep, 0.07, { joints: true });
    metalBox(ctx, ox + 0.02, oy + 0.26, 0.62, 0.22, 0.26, 0.34, '#E7ECEF', {
      outline: 'rgba(22,36,50,0.4)',
      lw: 0.6,
    });
    faceY(ctx, ox + 0.06, ox + 0.2, oy + 0.523, 0.72, 0.86, M.water, { highlight: false });
  }

  drawBuildBits(e, ox + 0.3, oy + 1.78, 1.4, 0.08, 1.0);
  return tier >= 2 ? 1.55 : 1.35;
};

/* ------------------------------------------------------------------ */
/* 4. Water storage                                                   */
/* ------------------------------------------------------------------ */

export const drawWaterStorage: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy } = objRect(e);
  const tier = e.tier;
  if (!e.built) return drawGhost(e, C.aqua, 0.7, 'Water storage');

  concretePad(ctx, ox + 0.16, oy + 0.4, 1.68, 1.16, 0.04, { color: M.concrete, joints: 2 });
  const count = tier === 0 ? 1 : tier === 1 ? 2 : 3;
  const positions: Array<[number, number]> =
    count === 1
      ? [[ox + 1.0, oy + 0.98]]
      : count === 2
        ? [[ox + 0.62, oy + 0.98], [ox + 1.4, oy + 1.04]]
        : [[ox + 0.44, oy + 0.96], [ox + 1.0, oy + 1.06], [ox + 1.56, oy + 0.98]];
  const radius = count === 1 ? 0.4 : count === 2 ? 0.34 : 0.27;
  const height = tier === 0 ? 0.95 : tier === 1 ? 1.38 : tier === 2 ? 1.68 : 1.9;

  for (let i = 0; i < positions.length; i++) {
    const [cx, cy] = positions[i];
    steelTank(ctx, cx, cy, 0.06, radius, height, {
      color: '#F0EDE2',
      accent: M.water,
      time: e.time,
      reduceMotion: e.reduceMotion,
      gaugeLevel: 0.68 + i * 0.08,
      ribs: tier >= 2 ? 4 : 3,
      label: i === 0 && tier >= 1 ? 'RAW WATER' : undefined,
    });
  }
  // header pipe along the front
  const hy = oy + 1.72;
  pipe(ctx, [[ox + 0.28, hy, 0.14], [ox + 1.72, hy, 0.14]], M.water, 0.045, { joints: true });
  pipe(ctx, [[ox + 0.28, hy + 0.1, 0.14], [ox + 1.72, hy + 0.1, 0.14]], M.coolant, 0.035, { joints: true });
  if (tier >= 3) {
    // pump shed + rainwater capture gutter
    metalBox(ctx, ox + 1.44, oy + 1.42, 0.04, 0.38, 0.32, 0.44, '#E6ECEF', {
      shadow: true,
      outline: 'rgba(22,36,50,0.4)',
      lw: 0.7,
    });
    faceY(ctx, ox + 1.48, ox + 1.78, oy + 1.743, 0.16, 0.3, M.water, { highlight: false });
    statusLed(ctx, ox + 1.52, oy + 1.75, 0.36, M.ledGreen, 1.5, false);
    // roof gutter pipe
    pipe(ctx, [[ox + 0.3, oy + 0.46, 0.3], [ox + 0.3, oy + 0.46, 0.62], [ox + 1.4, oy + 0.46, 0.62]], M.steel, 0.03, { joints: true });
  }
  drawBuildBits(e, ox + 0.3, oy + 1.82, 1.4, 0.08, 1.4);
  return height + 0.45;
};

/* ------------------------------------------------------------------ */
/* 5. Water treatment                                                 */
/* ------------------------------------------------------------------ */

export const drawWaterTreatment: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy } = objRect(e);
  const tier = e.tier;
  if (!e.built) return drawGhost(e, C.mint, 0.7, 'Water treatment');

  concretePad(ctx, ox + 0.16, oy + 0.34, 2.68, 1.32, 0.04, { color: M.concrete, joints: 3 });
  const vesselCount = tier === 0 ? 2 : tier === 1 ? 3 : 4;
  const vh = 0.86 + Math.min(2, tier) * 0.11;
  const radius = tier >= 2 ? 0.14 : 0.17;
  // pressure vessels / media filters
  for (let i = 0; i < vesselCount; i++) {
    const cx = ox + 0.46 + i * 0.43;
    const cy = oy + 0.78 - (i % 2) * 0.12;
    drawCylinder(ctx, cx, cy, 0.08, radius, vh, i % 2 === 0 ? '#E9EEF0' : '#D6EEF0', {
      segments: 16,
      topColor: '#FFFFFF',
      outline: 'rgba(22,36,50,0.42)',
      lw: 0.85,
      bandColor: alpha(i === 2 ? M.safetyGreen : M.coolant, 0.92),
      bandZ: [0.28, 0.42],
    });
    // top valve head
    drawCylinder(ctx, cx, cy, 0.08 + vh, radius * 0.55, 0.12, '#D3E2E9', {
      segments: 10,
      topColor: i % 2 === 0 ? M.coolant : M.safetyGreen,
      outline: 'rgba(22,36,50,0.4)',
      lw: 0.6,
      highlight: false,
    });
    // small gauge on the vessel front
    gauge(ctx, cx + radius * 0.2, cy + radius * 0.9, 0.08 + vh * 0.62, 0.045, 0.45 + i * 0.1);
  }
  // top feed header connecting vessels
  pipe(ctx, [[ox + 0.3, oy + 0.56, 0.08 + vh + 0.16], [ox + 0.46 + (vesselCount - 1) * 0.43, oy + 0.56, 0.08 + vh + 0.16]], M.coolant, 0.035, { joints: true });
  for (let i = 0; i < vesselCount; i++) {
    const cx = ox + 0.46 + i * 0.43;
    pipe(ctx, [[cx, oy + 0.56, 0.08 + vh + 0.16], [cx, oy + 0.78 - (i % 2) * 0.12, 0.08 + vh + 0.12]], M.coolant, 0.025, { joints: false });
  }

  // controller cabinet
  controlCabinet(ctx, ox + 1.86, oy + 0.96, 0.06, 0.56, 0.42, 0.8, M.safetyGreen, 'TREAT');
  // mint reclaim pipe from cabinet toward front
  pipe(ctx, [[ox + 2.14, oy + 1.38, 0.16], [ox + 2.14, oy + 1.72, 0.16], [ox + 1.62, oy + 1.72, 0.16]], M.safetyGreen, 0.04, { joints: true });

  if (tier >= 2) {
    // RO membrane tubes on a skid at the front
    metalBox(ctx, ox + 0.3, oy + 1.46, 0.04, 1.36, 0.32, 0.08, M.steelDark, {
      outline: 'rgba(22,36,50,0.4)',
      lw: 0.6,
    });
    for (let i = 0; i < 3; i++) {
      const tx = ox + 0.36 + i * 0.42;
      drawHorizontalCylinder(ctx, tx, tx + 0.36, oy + 1.62, 0.2, 0.075, '#F1F6F8', {
        segments: 12,
        capColor: i % 2 === 0 ? M.coolant : M.safetyGreen,
        outline: 'rgba(22,36,50,0.4)',
        lw: 0.65,
      });
    }
    pipe(ctx, [[ox + 0.34, oy + 1.62, 0.3], [ox + 1.64, oy + 1.62, 0.3]], M.safetyGreen, 0.03, { joints: true });
  }

  if (tier >= 3) {
    // clarifier basin at the back right
    drawCylinder(ctx, ox + 2.42, oy + 0.62, 0.04, 0.3, 0.18, M.concrete, {
      segments: 20,
      topColor: M.concreteLight,
      outline: 'rgba(22,36,50,0.4)',
      lw: 0.8,
      highlight: false,
    });
    const wp = circlePts(ox + 2.42, oy + 0.62, 0.225, 0.24, 20);
    fillPoly(ctx, wp, M.waterLight);
    strokePoly(ctx, wp, 'rgba(255,255,255,0.7)', 0.9);
    // rotating bridge
    line3(ctx, ox + 2.2, oy + 0.62, 0.3, ox + 2.64, oy + 0.62, 0.3, M.steelDark, 2.0);
    drawCylinder(ctx, ox + 2.42, oy + 0.62, 0.22, 0.045, 0.18, M.steel, { segments: 8, topColor: '#FFFFFF', highlight: false, outlineWidth: 0.5 });
    // recycling tank
    steelTank(ctx, ox + 2.62, oy + 1.62, 0.06, 0.2, 0.85, {
      color: '#F0F3EC',
      accent: M.safetyGreen,
      time: e.time,
      reduceMotion: e.reduceMotion,
      ribs: 2,
      ladder: false,
      gaugeLevel: 0.6,
    });
  }

  drawBuildBits(e, ox + 0.3, oy + 1.8, 1.9, 0.08, 0.95);
  return 1.6;
};

/* ------------------------------------------------------------------ */
/* 6. Adiabatic / dry fluid coolers                                   */
/* ------------------------------------------------------------------ */

export const drawFluidCoolers: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  if (!e.built) return drawGhost(e, C.aqua, 0.8, 'Fluid coolers · Stage 2');
  const { ox, oy, w } = objRect(e);
  const tier = e.tier;
  const count = tier <= 1 ? 2 : tier === 2 ? 3 : 4;
  const cw = 0.86;
  const gap = (w - 0.34 - count * cw) / Math.max(1, count - 1);
  const cd = 1.12;
  const ch = tier === 1 ? 1.02 : tier === 2 ? 1.14 : 1.26;

  concretePad(ctx, ox + 0.14, oy + 0.3, w - 0.28, 1.46, 0.04, { color: M.concrete, joints: 4 });

  for (let i = 0; i < count; i++) {
    const x = ox + 0.17 + i * (cw + gap);
    const y = oy + 0.38;
    const z = 0.08;
    const yF = y + cd;
    const xc = x + cw / 2;
    // cooler casing
    metalBox(ctx, x, y, z, cw, cd, ch, '#E2E7E5', {
      seams: 2,
      bolts: true,
      shadow: true,
      outline: 'rgba(22,36,50,0.42)',
      lw: 0.9,
    });
    // dark louvered base
    ventY(ctx, x + 0.07, x + cw - 0.07, yF + 0.003, z + 0.08, z + 0.28, { slats: 4, dark: '#26323A', lw: 0.6 });
    // V-shaped coil bank on the front: two sloped fin fields meeting at the centre
    const coilTop = z + ch - 0.16;
    const coilBot = z + 0.34;
    const midX = xc;
    const leftPts = pts3([
      [x + 0.07, yF + 0.004, coilBot],
      [midX, yF + 0.004, coilBot + 0.08],
      [midX, yF + 0.004, coilTop],
      [x + 0.07, yF + 0.004, coilTop - 0.06],
    ]);
    const rightPts = pts3([
      [midX, yF + 0.004, coilBot + 0.08],
      [x + cw - 0.07, yF + 0.004, coilBot],
      [x + cw - 0.07, yF + 0.004, coilTop - 0.06],
      [midX, yF + 0.004, coilTop],
    ]);
    fillPoly(ctx, leftPts, '#7FA9BC');
    fillPoly(ctx, rightPts, '#6B97AC');
    // fin lines on both halves
    const fins = 8;
    for (let k = 0; k < fins; k++) {
      const t = (k + 0.5) / fins;
      const lx0 = x + 0.07 + (midX - x - 0.07) * t;
      const lz0 = coilBot + 0.08 * t;
      const lz1 = coilTop - 0.06 + 0.06 * t;
      line3(ctx, lx0, yF + 0.006, lz0, lx0, yF + 0.006, lz1, 'rgba(230,246,252,0.55)', 0.9);
      const rx0 = midX + (x + cw - 0.07 - midX) * t;
      const rz0 = coilBot + 0.08 * (1 - t);
      const rz1 = coilTop - 0.06 * (1 - t);
      line3(ctx, rx0, yF + 0.006, rz0, rx0, yF + 0.006, rz1, 'rgba(230,246,252,0.42)', 0.9);
    }
    // V ridge
    line3(ctx, midX, yF + 0.008, coilBot + 0.08, midX, yF + 0.008, coilTop, M.steelLight, 1.8);
    strokePoly(ctx, leftPts, 'rgba(22,36,50,0.35)', 0.7);
    strokePoly(ctx, rightPts, 'rgba(22,36,50,0.35)', 0.7);
    // side coil fins
    radiatorX(ctx, x + cw + 0.003, y + 0.12, y + cd - 0.12, z + 0.32, z + ch - 0.14, {
      fins: 10,
      color: '#8FB3C2',
      header: M.steelDark,
    });
    // orange adiabatic spray manifold strip
    faceY(ctx, x + 0.04, x + cw - 0.04, yF + 0.01, z + ch - 0.12, z + ch - 0.06, M.safetyOrange, { highlight: false, lw: 0.5 });
    // top fan deck
    faceTop(ctx, x + 0.04, y + 0.04, z + ch + 0.004, cw - 0.08, cd - 0.08, '#D0D8DB', {
      outline: 'rgba(22,36,50,0.35)',
      lw: 0.75,
    });
    const fanR = Math.min(cw * 0.34, 0.3);
    fanDeck(ctx, xc, y + cd / 2, z + ch + 0.02, fanR, e.reduceMotion ? 0.3 + i : e.time * (0.55 + tier * 0.05) + i * 0.9, {
      blades: '#5FC8DF',
      inner: '#26323C',
    });
    // small status strip + nameplate
    statusLed(ctx, x + cw - 0.12, yF + 0.012, z + 0.34, M.ledGreen, 1.6, false);
    nameplate(ctx, 'DRY COOLER', xc, yF + 0.012, z + ch - 0.09, { size: 5.5, padX: 2, padY: 1 });
    // spray line down the side
    pipe(ctx, [[x + cw + 0.03, y + 0.2, z + 0.18], [x + cw + 0.03, y + 0.86, z + 0.18], [x + cw + 0.03, y + 0.86, z + ch - 0.08]], M.coolant, 0.025, { joints: true });
  }

  // ground headers
  const hy = oy + 1.72;
  pipe(ctx, [[ox + 0.26, hy, 0.14], [ox + w - 0.26, hy, 0.14]], M.coolant, 0.05, { joints: true });
  pipe(ctx, [[ox + 0.26, hy + 0.1, 0.14], [ox + w - 0.26, hy + 0.1, 0.14]], M.coolantWarm, 0.04, { joints: true });
  for (let i = 0; i < count; i++) {
    const bx = ox + 0.17 + i * (cw + gap) + cw / 2;
    pipe(ctx, [[bx, hy, 0.14], [bx, hy - 0.16, 0.14]], M.coolant, 0.03, { joints: false });
  }
  if (tier >= 3) {
    // adiabatic spray pump cabinet at the right front
    metalBox(ctx, ox + w - 0.42, oy + 1.56, 0.04, 0.3, 0.24, 0.4, '#E6ECEF', {
      shadow: true,
      outline: 'rgba(22,36,50,0.4)',
      lw: 0.65,
    });
    faceY(ctx, ox + w - 0.38, ox + w - 0.16, oy + 1.803, 0.16, 0.28, M.safetyOrange, { highlight: false });
  }
  drawBuildBits(e, ox + 0.25, oy + 1.82, w - 0.5, 0.08, 1.3);
  return 1.75;
};

/* ------------------------------------------------------------------ */
/* 7. Heat reuse plant                                                */
/* ------------------------------------------------------------------ */

export const drawHeatReuse: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  if (!e.built) return drawGhost(e, C.orange, 0.7, 'Heat reuse · Stage 3');
  const { ox, oy } = objRect(e);
  const tier = e.tier;
  const large = tier >= 2;

  concretePad(ctx, ox + 0.18, oy + 0.34, 3.64, 1.34, 0.04, { color: M.concrete, joints: 3 });

  // heat pump house
  const hx = ox + 0.3;
  const hy = oy + 0.4;
  const hw = large ? 1.9 : 1.66;
  const hd = 1.18;
  const hh = large ? 1.2 : 1.06;
  metalBox(ctx, hx, hy, 0.06, hw, hd, hh, '#F0EDE5', {
    seams: 3,
    bolts: true,
    shadow: true,
    outline: 'rgba(22,36,50,0.42)',
    lw: 0.95,
  });
  const yF = hy + hd;
  const zTop = 0.06 + hh;
  // coral fascia band
  faceY(ctx, hx + 0.03, hx + hw - 0.03, yF + 0.003, zTop - 0.2, zTop - 0.07, C.coral, { highlight: false, lw: 0.5 });
  // glass service window with warm glow
  glassY(ctx, hx + hw * 0.34, hx + hw * 0.76, yF + 0.004, 0.34, zTop - 0.3, {
    cols: 2,
    rows: 1,
    frame: 'rgba(255,255,255,0.9)',
    tint: '#FFC7A6',
    dark: '#E58A5E',
    lw: 1.0,
  });
  // warm display inside
  faceY(ctx, hx + hw * 0.4, hx + hw * 0.7, yF + 0.008, 0.48, zTop - 0.42, alpha(C.orange, 0.9), { highlight: false });
  faceY(ctx, hx + hw * 0.44, hx + hw * 0.5, yF + 0.01, 0.54, zTop - 0.48, 'rgba(255,255,255,0.8)', { highlight: false });
  // warm inlet / outlet pipes on the front
  pipe(ctx, [[hx + 0.2, yF + 0.03, 0.26], [hx + 0.2, yF + 0.03, zTop - 0.3], [hx + 0.32, yF + 0.03, zTop - 0.3]], M.coolantWarm, 0.04, { joints: true });
  pipe(ctx, [[hx + hw - 0.2, yF + 0.03, 0.26], [hx + hw - 0.2, yF + 0.03, zTop - 0.3], [hx + hw - 0.32, yF + 0.03, zTop - 0.3]], '#FFB083', 0.034, { joints: true });
  gauge(ctx, hx + 0.42, yF + 0.012, 0.62, 0.055, 0.72);
  gauge(ctx, hx + 0.6, yF + 0.012, 0.62, 0.055, 0.42);
  nameplate(ctx, 'HEAT PUMP', hx + hw * 0.5, yF + 0.012, zTop - 0.135, { size: 6.5, padX: 2.5, padY: 1.2 });
  // roof units
  metalBox(ctx, hx + 0.2, hy + 0.22, zTop, 0.48, 0.36, 0.18, '#E4EAED', {
    outline: 'rgba(22,36,50,0.35)',
    lw: 0.7,
  });
  fanDeck(ctx, hx + 0.44, hy + 0.4, zTop + 0.2, 0.14, e.reduceMotion ? 0.4 : e.time * 0.9, { blades: '#FFB083', inner: '#26323C', guard: false });
  metalBox(ctx, hx + hw - 0.72, hy + 0.24, zTop, 0.48, 0.36, 0.18, '#E4EAED', {
    outline: 'rgba(22,36,50,0.35)',
    lw: 0.7,
  });
  fanDeck(ctx, hx + hw - 0.48, hy + 0.42, zTop + 0.2, 0.14, e.reduceMotion ? 0.2 : e.time * 0.8 + 1.1, { blades: '#FFB083', inner: '#26323C', guard: false });

  // plate heat exchangers
  const exchCount = large ? 3 : 2;
  for (let i = 0; i < exchCount; i++) {
    const ex = ox + (large ? 2.42 : 2.16) + i * 0.48;
    const ey = oy + 0.46 + (i % 2) * 0.14;
    const ew = 0.4;
    const ed = 0.82;
    const eh = large ? 1.06 : 0.94;
    metalBox(ctx, ex, ey, 0.06, ew, ed, eh, '#D5DDE2', {
      shadow: true,
      outline: 'rgba(22,36,50,0.42)',
      lw: 0.85,
    });
    // plate pack: stacked warm/cool strips on the front
    const fy = ey + ed;
    for (let k = 0; k < 7; k++) {
      const zz = 0.18 + k * 0.105;
      faceY(ctx, ex + 0.06, ex + ew - 0.06, fy + 0.004, zz, zz + 0.05, k % 2 === 0 ? M.coolantWarm : '#FFD0B4', { highlight: false, lw: 0.4 });
    }
    faceY(ctx, ex + 0.04, ex + ew - 0.04, fy + 0.006, 0.06 + eh - 0.14, 0.06 + eh - 0.06, C.coral, { highlight: false, lw: 0.5 });
    // top pipe elbow
    pipe(ctx, [[ex + ew * 0.5, ey + ed * 0.4, 0.06 + eh], [ex + ew * 0.5, ey + ed * 0.4, 0.06 + eh + 0.2], [ex + ew * 0.5, ey + ed * 0.4 - 0.12, 0.06 + eh + 0.2]], M.coolantWarm, 0.035, { joints: true });
    gauge(ctx, ex + ew * 0.5, fy + 0.012, 0.06 + eh * 0.52, 0.045, 0.55 + i * 0.1);
  }
  // district heat header along the front
  const outY = oy + 1.62;
  pipe(ctx, [[ox + 0.42, outY, 0.14], [ox + 3.72, outY, 0.14]], M.coolantWarm, 0.055, { joints: true });
  pipe(ctx, [[ox + 0.42, outY + 0.1, 0.14], [ox + 3.72, outY + 0.1, 0.14]], '#FFB083', 0.04, { joints: true });
  // pump skid
  pumpSkid(ctx, ox + 2.42, oy + 1.44, 0.04, 0.8, 0.26, C.coral, 1);
  // warm shimmer
  if (!e.reduceMotion) {
    for (let i = 0; i < 3; i++) {
      const bx = ox + 0.8 + i * 0.65;
      const bp = project(bx, oy + 0.7, zTop + 0.42 + 0.06 * Math.sin(e.time * 1.3 + i));
      ctx.save();
      ctx.strokeStyle = alpha(C.coral, 0.42);
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bp.x - 5, bp.y + 4);
      ctx.quadraticCurveTo(bp.x + 5, bp.y - 2, bp.x - 2, bp.y - 9);
      ctx.quadraticCurveTo(bp.x - 7, bp.y - 14, bp.x + 2, bp.y - 20);
      ctx.stroke();
      ctx.restore();
    }
  }
  if (e.zoom > 1.08) {
    const p = project(ox + 2.35, oy + 0.25, 1.7);
    worldChip(ctx, p.x, p.y, large ? '10 MWth heat reuse' : '1.5 MWth heat reuse', {
      zoom: e.zoom,
      size: 8,
      bg: 'rgba(255,255,255,0.93)',
      color: C.inkSoft,
      border: alpha(C.orange, 0.55),
    });
  }
  drawBuildBits(e, ox + 0.35, oy + 1.74, 1.8, 0.08, 1.2);
  return 1.75;
};

/* ------------------------------------------------------------------ */
/* 8. CDU plant                                                       */
/* ------------------------------------------------------------------ */

function cduUnit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  warm: boolean,
  time: number,
  reduceMotion: boolean,
  seed: number,
): void {
  const supply = warm ? M.coolantWarm : M.coolant;
  const yF = y + d;
  const zTop = z + h;
  metalBox(ctx, x, y, z, w, d, h, '#E3E9EC', {
    seams: 2,
    bolts: true,
    shadow: true,
    outline: 'rgba(22,36,50,0.42)',
    lw: 0.85,
  });
  // supply / return edge strips
  faceY(ctx, x + 0.025, x + 0.07, yF + 0.003, z + 0.1, zTop - 0.08, supply, { highlight: false, lw: 0.4 });
  faceY(ctx, x + w - 0.07, x + w - 0.025, yF + 0.003, z + 0.1, zTop - 0.08, M.coolantWarm, { highlight: false, lw: 0.4 });
  // touchscreen
  faceY(ctx, x + w * 0.2, x + w * 0.8, yF + 0.004, zTop - 0.28, zTop - 0.12, '#17384A', {
    highlight: false,
    outline: 'rgba(10,24,34,0.6)',
    lw: 0.6,
  });
  faceY(ctx, x + w * 0.24, x + w * 0.76, yF + 0.006, zTop - 0.25, zTop - 0.15, '#6FD9EE', { highlight: false });
  for (let i = 0; i < 3; i++) {
    faceY(ctx, x + w * 0.28 + i * w * 0.15, x + w * 0.36 + i * w * 0.15, yF + 0.008, zTop - 0.23, zTop - 0.23 + 0.03 + (i % 2) * 0.025, i === 1 ? M.safetyYellow : '#FFFFFF', { highlight: false });
  }
  // plate heat exchanger pack (lower left)
  const hx0 = x + 0.1;
  const hx1 = x + w * 0.56;
  faceY(ctx, hx0, hx1, yF + 0.004, z + 0.14, z + h * 0.52, '#C9D5DC', { highlight: false, outline: 'rgba(22,36,50,0.35)', lw: 0.6 });
  for (let k = 0; k < 6; k++) {
    const zz = z + 0.17 + k * ((h * 0.52 - 0.2) / 6);
    faceY(ctx, hx0 + 0.03, hx1 - 0.03, yF + 0.006, zz, zz + 0.028, k % 2 === 0 ? supply : '#FFD0B4', { highlight: false });
  }
  // dual pumps (round indicators)
  for (let i = 0; i < 2; i++) {
    const px = x + w * (0.68 + i * 0.0);
    const pz = z + h * (0.3 + i * 0.24);
    const pp = project(px, yF + 0.01, pz);
    ctx.save();
    ctx.fillStyle = '#F4F8FA';
    ctx.strokeStyle = 'rgba(22,36,50,0.5)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.ellipse(pp.x, pp.y, 7.5, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = M.safetyYellowDeep;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(pp.x, pp.y, 4.4, 2.7, 0, 0, Math.PI * 2);
    ctx.stroke();
    const blink = reduceMotion ? 0.8 : 0.55 + 0.45 * Math.sin(time * 1.8 + seed + i);
    ctx.fillStyle = alpha(M.ledGreen, 0.55 + 0.45 * blink);
    ctx.beginPath();
    ctx.arc(pp.x, pp.y, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // louvres at base
  ventY(ctx, x + 0.1, x + w - 0.1, yF + 0.004, z + 0.06, z + 0.13, { slats: 2, dark: '#2A343D', lw: 0.45, raised: false });
  // top pipe stubs
  pipe(ctx, [[x + w * 0.28, y + d * 0.4, zTop], [x + w * 0.28, y + d * 0.4, zTop + 0.16]], supply, 0.028, { joints: false });
  pipe(ctx, [[x + w * 0.72, y + d * 0.4, zTop], [x + w * 0.72, y + d * 0.4, zTop + 0.16]], M.coolantWarm, 0.028, { joints: false });
  statusLed(ctx, x + w - 0.12, yF + 0.012, z + h * 0.62, M.ledGreen, 1.5, false);
  nameplate(ctx, 'CDU', x + w * 0.5, yF + 0.012, zTop - 0.06, { size: 5.5, padX: 2, padY: 0.9 });
}

export const drawCduPlant: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  if (!e.built) return drawGhost(e, C.aqua, 0.75, 'CDU plant · Stage 1');
  const { ox, oy, w } = objRect(e);
  const tier = e.tier;
  const warm = !!e.state.globalCards.warmWater45;
  const count = tier <= 1 ? 2 : tier === 2 ? 4 : tier === 3 ? 6 : 8;
  const cw = 0.5;
  const cd = 0.78;
  const ch = 1.26;
  const perRow = Math.min(4, count);
  const totalW = w - 0.38;
  const step = totalW / 4;

  concretePad(ctx, ox + 0.16, oy + 0.28, w - 0.32, 1.46, 0.04, { color: M.concrete, joints: 4 });

  // back row
  for (let i = 0; i < perRow; i++) {
    const x = ox + 0.2 + i * step + (step - cw) / 2;
    cduUnit(ctx, x, oy + 0.34, 0.08, cw, cd, ch, warm, e.time, e.reduceMotion, i);
  }
  // front row
  const front = count - perRow;
  for (let i = 0; i < front; i++) {
    const x = ox + 0.2 + i * step + (step - cw) / 2;
    cduUnit(ctx, x, oy + 1.14, 0.08, cw, 0.56, 0.94, warm, e.time, e.reduceMotion, i + 5);
  }

  // overhead pipe rack heading west into the halls
  const supply = warm ? M.coolantWarm : M.coolant;
  const rz = 0.08 + ch + 0.3;
  pipe(ctx, [[ox - 0.4, oy + 0.48, rz], [ox + w - 0.2, oy + 0.48, rz]], supply, 0.055, { joints: true });
  pipe(ctx, [[ox - 0.4, oy + 0.62, rz + 0.08], [ox + w - 0.2, oy + 0.62, rz + 0.08]], M.coolantWarm, 0.045, { joints: true });
  // hanger posts
  for (const px of [ox + 0.34, ox + w * 0.5, ox + w - 0.34]) {
    line3(ctx, px, oy + 0.48, 0.08, px, oy + 0.48, rz + 0.08, M.steelDark, 1.8);
  }
  // branch drops into the back row
  for (let i = 0; i < perRow; i++) {
    const bx = ox + 0.2 + i * step + step / 2;
    pipe(ctx, [[bx, oy + 0.48, rz], [bx, oy + 0.48, 0.08 + ch + 0.16]], supply, 0.025, { joints: false });
  }
  // leak-detection sensor posts at the front corners
  for (const sx of [ox + 0.26, ox + w - 0.36]) {
    metalBox(ctx, sx, oy + 1.78, 0.04, 0.1, 0.1, 0.34, '#E7ECEF', {
      outline: 'rgba(22,36,50,0.4)',
      lw: 0.55,
    });
    statusLed(ctx, sx + 0.05, oy + 1.885, 0.3, M.ledGreen, 1.7, false);
  }
  nameplate(ctx, 'CDU PLANT', ox + w * 0.5, oy + 1.86, 0.2, { size: 6.5, padX: 2.5, padY: 1.2 });
  drawBuildBits(e, ox + 0.25, oy + 1.84, w - 0.5, 0.08, 1.45);
  return 1.95;
};

/* ------------------------------------------------------------------ */
/* 9. Thermal storage                                                 */
/* ------------------------------------------------------------------ */

export const drawThermalStore: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  if (!e.built) return drawGhost(e, C.aqua, 0.75, 'Thermal storage · Stage 3');
  const { ox, oy } = objRect(e);
  const tier = e.tier;
  const count = tier >= 2 ? 4 : 2;
  const radius = count === 2 ? 0.5 : 0.37;
  const height = tier >= 2 ? 1.82 : 1.62;
  const xs = count === 2 ? [ox + 1.02, ox + 2.86] : [ox + 0.55, ox + 1.48, ox + 2.48, ox + 3.42];
  const cy = oy + 1.0;

  concretePad(ctx, ox + 0.18, oy + 0.4, 3.64, 1.22, 0.04, { color: M.concrete, joints: 4 });

  for (let i = 0; i < xs.length; i++) {
    const cx = xs[i];
    steelTank(ctx, cx, cy, 0.06, radius, height, {
      color: '#EFEBDF',
      accent: i % 2 === 0 ? M.coolant : M.water,
      time: e.time,
      reduceMotion: e.reduceMotion,
      gaugeLevel: 0.62 + i * 0.06,
      ribs: 4,
      label: i === 0 ? 'TES' : undefined,
    });
    // insulated cladding band at the top
    const p = project(cx, cy, 0.06 + height - 0.18);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, radius * 90.5, radius * 45.25, 0, 0.08, Math.PI - 0.08);
    ctx.stroke();
    ctx.restore();
  }
  // shared front headers
  const hy = oy + 1.74;
  pipe(ctx, [[ox + 0.28, hy, 0.14], [ox + 3.72, hy, 0.14]], M.coolant, 0.055, { joints: true });
  pipe(ctx, [[ox + 0.28, hy + 0.1, 0.14], [ox + 3.72, hy + 0.1, 0.14]], M.coolantWarm, 0.042, { joints: true });
  for (const cx of xs) {
    pipe(ctx, [[cx, hy, 0.14], [cx, cy + radius * 0.7, 0.14]], M.coolant, 0.032, { joints: false });
  }
  // control cabinet at the right front
  controlCabinet(ctx, ox + 3.46, oy + 1.42, 0.04, 0.38, 0.28, 0.56, M.coolant, 'TES');
  if (e.zoom > 1.05) {
    const p = project(ox + 2.0, oy + 0.28, 0.06 + height + 0.5);
    worldChip(ctx, p.x, p.y, tier >= 2 ? 'Chilled-water store · 25 MWh' : 'Chilled-water store · 10 MWh', {
      zoom: e.zoom,
      size: 8,
      bg: 'rgba(255,255,255,0.93)',
      color: C.inkSoft,
      border: alpha(C.aqua, 0.55),
    });
  }
  drawBuildBits(e, ox + 0.3, oy + 1.84, 3.4, 0.08, 1.7);
  return height + 0.55;
};

export const COOLING_DRAWERS: Record<string, ObjectDrawFn> = {
  'thermal-plant': drawThermalPlant,
  'cooling-towers': drawCoolingTowers,
  'water-main': drawWaterMain,
  'water-storage': drawWaterStorage,
  'water-treatment': drawWaterTreatment,
  'fluid-coolers': drawFluidCoolers,
  'heat-reuse': drawHeatReuse,
  'cdu-plant': drawCduPlant,
  'thermal-store': drawThermalStore,
};

/* Keep helper imports available for future tuning without changing the public API. */
void drawBox;
void drawCap;
void quadY;
void quadX;
void hazardBandY;
void doorY;
void groundShadow;
void roofPipe;
void chevron;
void stencil;
