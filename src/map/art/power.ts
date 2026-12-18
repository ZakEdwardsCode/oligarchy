/* Power & electrical yard sprites: grid, substation, switchgear, transformers, generators, fuel, UPS, BESS, 800 VDC, fabric. */

import { project } from '../projection';
import { C, shade, alpha, mix } from '../palette';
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
  tracePoly,
  worldChip,
  drawPad,
  chamferPath,
  drawCap,
} from '../primitives';
import { drawGhost, drawBuildBits, objRect, beacon, type ObjectDrawFn } from './shared';
import {
  M,
  metalBox,
  faceY,
  faceX,
  faceTop,
  lineY,
  lineX,
  dot,
  seamsY,
  seamsHorizontalY,
  seamsX,
  ventY,
  ventX,
  stencil,
  nameplate,
  glassY,
  glassX,
  radiatorY,
  radiatorX,
  insulator,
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
} from './detail';

/* ------------------------------------------------------------------ */
/* Shared helpers                                                     */
/* ------------------------------------------------------------------ */

/** Diagonal hazard band on a +y face (local version with a correct clip box). */
function stripeBandY(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  z0: number,
  z1: number,
  opts: { color1?: string; color2?: string; stripes?: number; lw?: number } = {},
): void {
  if (x1 <= x0 || z1 <= z0) return;
  const c1 = opts.color1 ?? M.safetyYellow;
  const c2 = opts.color2 ?? '#252B31';
  const p = pts3([
    [x0, y, z0],
    [x1, y, z0],
    [x1, y, z1],
    [x0, y, z1],
  ]);
  const xs = p.map((q) => q.x);
  const ys = p.map((q) => q.y);
  const minX = Math.min(...xs) - 12;
  const maxX = Math.max(...xs) + 12;
  const minY = Math.min(...ys) - 12;
  const maxY = Math.max(...ys) + 12;
  const span = Math.max(maxX - minX, maxY - minY) + 40;
  const n = opts.stripes ?? Math.max(3, Math.round((x1 - x0 + (z1 - z0)) / 0.16));
  ctx.save();
  tracePoly(ctx, p);
  ctx.clip();
  ctx.fillStyle = c1;
  ctx.fillRect(minX, minY, maxX - minX, maxY - minY);
  ctx.strokeStyle = c2;
  ctx.lineWidth = opts.lw ?? 4.2;
  const a = project(x0, y, z0);
  const b = project(x1, y, z1);
  for (let i = -n; i < n * 2; i++) {
    const off = (i / n) * span;
    ctx.beginPath();
    ctx.moveTo(a.x + off, a.y + span);
    ctx.lineTo(b.x + off, b.y - span);
    ctx.stroke();
  }
  ctx.restore();
  strokePoly(ctx, p, 'rgba(20,30,40,0.35)', 0.7);
}

/** Diagonal hazard band on a +x face. */
function stripeBandX(
  ctx: CanvasRenderingContext2D,
  x: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  opts: { color1?: string; color2?: string; stripes?: number; lw?: number } = {},
): void {
  if (y1 <= y0 || z1 <= z0) return;
  const c1 = opts.color1 ?? M.safetyYellow;
  const c2 = opts.color2 ?? '#252B31';
  const p = pts3([
    [x, y0, z0],
    [x, y1, z0],
    [x, y1, z1],
    [x, y0, z1],
  ]);
  const xs = p.map((q) => q.x);
  const ys = p.map((q) => q.y);
  const minX = Math.min(...xs) - 12;
  const maxX = Math.max(...xs) + 12;
  const minY = Math.min(...ys) - 12;
  const maxY = Math.max(...ys) + 12;
  const span = Math.max(maxX - minX, maxY - minY) + 40;
  const n = opts.stripes ?? Math.max(3, Math.round((y1 - y0 + (z1 - z0)) / 0.16));
  ctx.save();
  tracePoly(ctx, p);
  ctx.clip();
  ctx.fillStyle = c1;
  ctx.fillRect(minX, minY, maxX - minX, maxY - minY);
  ctx.strokeStyle = c2;
  ctx.lineWidth = opts.lw ?? 4.2;
  const a = project(x, y0, z0);
  const b = project(x, y1, z1);
  for (let i = -n; i < n * 2; i++) {
    const off = (i / n) * span;
    ctx.beginPath();
    ctx.moveTo(a.x + off, a.y + span);
    ctx.lineTo(b.x + off, b.y - span);
    ctx.stroke();
  }
  ctx.restore();
  strokePoly(ctx, p, 'rgba(20,30,40,0.35)', 0.7);
}

/** Steel lattice tower with tapered legs, X-bracing, concrete footing and accent bands. */
function latticePost(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  h: number,
  color: string = M.steelLight,
  accent: string = M.safetyYellow,
  spread = 0.13,
): void {
  const baseZ = z;
  const topZ = z + h;
  const legs: Array<[number, number]> = [
    [x - spread, y - spread],
    [x + spread, y - spread],
    [x + spread, y + spread],
    [x - spread, y + spread],
  ];
  // concrete footing
  metalBox(ctx, x - spread - 0.07, y - spread - 0.07, baseZ, spread * 2 + 0.14, spread * 2 + 0.14, 0.09, M.concrete, {
    lw: 0.6,
    outline: 'rgba(40,46,50,0.3)',
  });
  // legs: dark underlay + light steel core
  for (const [lx, ly] of legs) {
    const tx = x + (lx - x) * 0.42;
    const ty = y + (ly - y) * 0.42;
    line3(ctx, lx, ly, baseZ + 0.08, tx, ty, topZ, 'rgba(30,42,52,0.55)', 3.6);
    line3(ctx, lx, ly, baseZ + 0.08, tx, ty, topZ, color, 2.1);
    line3(ctx, lx - 0.01, ly - 0.01, baseZ + 0.08, tx - 0.01, ty - 0.01, topZ, 'rgba(255,255,255,0.55)', 0.7);
  }
  const levels = Math.max(4, Math.round(h / 0.55));
  for (let i = 0; i <= levels; i++) {
    const t = i / levels;
    const zz = baseZ + h * t;
    const sp = spread * (1 - 0.58 * t);
    const isBand = i === 0 || i === levels;
    const wcol = isBand ? accent : M.steelMid;
    line3(ctx, x - sp, y - sp, zz, x + sp, y - sp, zz, wcol, isBand ? 2.2 : 1.2);
    line3(ctx, x - sp, y + sp, zz, x + sp, y + sp, zz, wcol, isBand ? 2.2 : 1.2);
    line3(ctx, x - sp, y - sp, zz, x - sp, y + sp, zz, M.steelMid, 1.3);
    line3(ctx, x + sp, y - sp, zz, x + sp, y + sp, zz, M.steelMid, 1.3);
    if (i < levels) {
      const zz2 = baseZ + h * ((i + 1) / levels);
      const sp2 = spread * (1 - 0.58 * ((i + 1) / levels));
      line3(ctx, x - sp, y + sp, zz, x + sp2, y + sp2, zz2, 'rgba(84,102,118,0.85)', 1.0);
      line3(ctx, x + sp, y - sp, zz, x - sp2, y - sp2, zz2, 'rgba(84,102,118,0.85)', 1.0);
      line3(ctx, x - sp, y - sp, zz, x - sp2, y + sp2, zz2, 'rgba(84,102,118,0.7)', 0.9);
      line3(ctx, x + sp, y + sp, zz, x + sp2, y - sp2, zz2, 'rgba(84,102,118,0.7)', 0.9);
    }
  }
  // top cap
  metalBox(ctx, x - 0.055, y - 0.055, topZ, 0.11, 0.11, 0.09, accent, { lw: 0.5 });
}

/** Sagging overhead conductor with dark underlay, colored core and highlight. */
function wireCurve(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  color: string,
  sag = 0.45,
  lw = 1.8,
): void {
  const a = project(x0, y0, z0);
  const b = project(x1, y1, z1);
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2 + sag * 60;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(24,34,44,0.5)';
  ctx.lineWidth = lw + 1.4;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(mx, my, b.x, b.y);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(mx, my, b.x, b.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = Math.max(0.6, lw * 0.3);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y - 0.9);
  ctx.quadraticCurveTo(mx, my - 0.9, b.x, b.y - 0.9);
  ctx.stroke();
  ctx.restore();
}

/** Cross-arm with three hanging ceramic insulators. Returns attachment points. */
function crossArm(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  z: number,
  span: number,
  accent: string = M.safetyYellow,
): Array<[number, number, number]> {
  metalBox(ctx, px - span, py - 0.045, z, span * 2, 0.09, 0.08, M.steelLight, {
    lw: 0.6,
    outline: 'rgba(30,42,52,0.45)',
  });
  line3(ctx, px - span, py, z - 0.01, px, py, z - 0.22, accent, 1.8);
  line3(ctx, px + span, py, z - 0.01, px, py, z - 0.22, accent, 1.8);
  const pts: Array<[number, number, number]> = [];
  for (const dx of [-span, 0, span]) {
    insulator(ctx, px + dx, py, z + 0.06, 0.2, { color: M.porcelain, sheds: 3, r: 0.04, cap: M.brass });
    pts.push([px + dx, py, z + 0.27]);
  }
  return pts;
}

interface LatticeOpts {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

/** Two-post steel gantry with beams and hanging insulators. */
function gantry(
  ctx: CanvasRenderingContext2D,
  o: LatticeOpts,
  color: string = M.steelLight,
  accent: string = M.safetyYellow,
): void {
  const { x, y, w, d, h, z } = o;
  latticePost(ctx, x, y, z, h, color, accent, 0.11);
  latticePost(ctx, x + w, y + d, z, h, color, accent, 0.11);
  // top beam
  metalBox(ctx, x - 0.12, y + d * 0.3, z + h, w + 0.24, 0.12, 0.12, color, {
    lw: 0.7,
    outline: 'rgba(30,42,52,0.4)',
  });
  // lower accent beam
  metalBox(ctx, x - 0.08, y + d * 0.3 + 0.01, z + h - 0.34, w + 0.16, 0.09, 0.08, accent, {
    lw: 0.5,
    outline: 'rgba(30,42,52,0.35)',
  });
  // hanging insulators
  for (let i = 1; i <= 3; i++) {
    const ix = x + (i / 4) * w;
    const iy = y + d * 0.3 + 0.06;
    insulator(ctx, ix, iy, z + h - 0.34, 0.26, { color: M.porcelain, sheds: 4, r: 0.045, cap: M.brass });
    const pp = project(ix, iy, z + h - 0.38);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(pp.x, pp.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

interface TransformerOpts {
  compact?: boolean;
  label?: string;
  fins?: number;
  bushings?: number;
  conservator?: boolean;
}

/** Oil-filled power transformer: cream tank, radiator banks, conservator, porcelain bushings. */
function transformerUnit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  opts: TransformerOpts = {},
): void {
  const compact = opts.compact ?? false;
  const bodyH = h * 0.72;
  const topZ = z + 0.08 + bodyH;
  // steel skid
  metalBox(ctx, x - 0.04, y - 0.04, z, w + 0.08, d + 0.08, 0.08, M.steelDark, {
    lw: 0.6,
    outline: 'rgba(24,34,44,0.4)',
  });
  // main cream tank
  metalBox(ctx, x, y, z + 0.08, w, d, bodyH, M.transformer, {
    top: M.transformerLight,
    left: M.transformer,
    right: M.transformerDark,
    outline: 'rgba(40,46,50,0.42)',
    lw: 1.0,
    seams: Math.max(2, Math.round(w / 0.42)),
    bolts: true,
  });
  // top lid
  metalBox(ctx, x + 0.03, y + 0.03, topZ, w - 0.06, d - 0.06, 0.07, M.transformerLight, {
    lw: 0.7,
    outline: 'rgba(40,46,50,0.35)',
  });
  // hazard band at base
  stripeBandY(ctx, x + 0.04, x + w - 0.04, y + d + 0.004, z + 0.12, z + 0.2, {
    stripes: Math.max(4, Math.round(w * 6)),
    lw: 3.4,
  });
  const rz0 = z + 0.24;
  const rz1 = z + 0.08 + bodyH * 0.86;
  if (compact || w < 0.85) {
    radiatorY(ctx, x + 0.07, x + w - 0.07, y + d + 0.004, rz0, rz1, {
      fins: opts.fins ?? Math.max(4, Math.round(w / 0.09)),
      color: M.steel,
      header: M.steelDark,
    });
  } else {
    radiatorY(ctx, x + 0.08, x + w * 0.36, y + d + 0.004, rz0, rz1, {
      fins: opts.fins ?? 6,
      color: M.steel,
      header: M.steelDark,
    });
    radiatorY(ctx, x + w * 0.64, x + w - 0.08, y + d + 0.004, rz0, rz1, {
      fins: opts.fins ?? 6,
      color: M.steel,
      header: M.steelDark,
    });
    // center instrument plate
    faceY(ctx, x + w * 0.39, x + w * 0.61, y + d + 0.005, z + 0.24, z + 0.08 + bodyH * 0.86, shade(M.transformer, -0.08), {
      outline: 'rgba(40,46,50,0.35)',
      lw: 0.6,
    });
    gauge(ctx, x + w * 0.5, y + d + 0.012, z + 0.08 + bodyH * 0.64, 0.055, 0.58, M.steelLight);
    warningDiamond(ctx, x + w * 0.5, y + d + 0.012, z + 0.08 + bodyH * 0.43, 5.5);
    nameplate(ctx, opts.label ?? '2,500 kVA', x + w * 0.5, y + d + 0.012, z + 0.08 + bodyH * 0.27, {
      size: w < 1 ? 5.2 : 6.2,
      padX: w < 1 ? 1.8 : 2.5,
      padY: 1.2,
    });
  }
  // side radiator bank
  radiatorX(ctx, x + w + 0.004, y + 0.1, y + d - 0.1, rz0, rz1, {
    fins: compact ? 4 : 6,
    color: shade(M.steel, -0.06),
    header: M.steelDark,
  });
  // conservator cylinder on top
  if (!compact && opts.conservator !== false) {
    const cy = y + d * 0.26;
    const cz = topZ + 0.26;
    drawHorizontalCylinder(ctx, x + 0.18, x + w - 0.18, cy, cz, 0.13, M.transformerLight, {
      segments: 14,
      capColor: M.transformer,
      outline: 'rgba(40,46,50,0.42)',
      lw: 0.8,
    });
    line3(ctx, x + 0.3, cy, topZ + 0.07, x + 0.3, cy, cz - 0.1, M.steelDark, 2.0);
    line3(ctx, x + w - 0.3, cy, topZ + 0.07, x + w - 0.3, cy, cz - 0.1, M.steelDark, 2.0);
    pipe(
      ctx,
      [
        [x + w - 0.24, cy, cz - 0.08],
        [x + w - 0.24, cy + 0.12, topZ + 0.12],
        [x + w - 0.24, cy + 0.12, topZ + 0.02],
      ],
      M.steelDark,
      0.022,
      { joints: false },
    );
    gauge(ctx, x + w - 0.18, cy, cz + 0.02, 0.04, 0.5, M.steelLight);
  }
  // porcelain bushings
  const nb = opts.bushings ?? 3;
  const bz = topZ + 0.07;
  const bh = Math.max(0.24, h * 0.25);
  for (let i = 0; i < nb; i++) {
    const bx = x + w * (0.24 + (i / Math.max(1, nb - 1)) * 0.52);
    const by = y + d * 0.48;
    insulator(ctx, bx, by, bz, bh, { color: M.porcelain, sheds: 4, r: 0.055, cap: M.brass });
  }
  // lifting lugs
  for (const lx of [x + 0.08, x + w - 0.12]) {
    metalBox(ctx, lx, y + 0.08, topZ + 0.07, 0.05, 0.05, 0.08, M.steelDark, { lw: 0.4 });
  }
}

/** Metal-clad MV switchgear lineup with breaker doors, mimic bus, LEDs and vents. */
function switchLineup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  doors: number,
  label: string,
  offset: number,
): void {
  // plinth
  metalBox(ctx, x - 0.02, y - 0.02, z, w + 0.04, d + 0.04, 0.1, '#6F7C87', { lw: 0.6 });
  // main grey enclosure
  metalBox(ctx, x, y, z + 0.08, w, d, h, '#B9C4CC', {
    top: '#DCE3E8',
    left: '#BEC9D0',
    right: '#8E9DA9',
    shadow: true,
    outline: 'rgba(24,38,52,0.42)',
    lw: 1.0,
    seams: doors,
    bolts: true,
  });
  const yF = y + d;
  const z0 = z + 0.08;
  const z1 = z0 + h;
  // top cap
  metalBox(ctx, x - 0.03, y - 0.03, z1, w + 0.06, d + 0.06, 0.08, '#DCE3E8', { lw: 0.7 });
  // mimic bus across the top
  lineY(ctx, x + 0.06, yF + 0.006, z1 - 0.16, z1 - 0.16, M.safetyYellow, 2.4);
  lineY(ctx, x + 0.06, yF + 0.007, z1 - 0.16, z1 - 0.16, 'rgba(255,255,255,0.55)', 0.8);
  const doorW = (w - 0.12) / doors;
  for (let i = 0; i < doors; i++) {
    const dx0 = x + 0.06 + i * doorW + 0.015;
    const dx1 = x + 0.06 + (i + 1) * doorW - 0.015;
    // recessed door leaf
    faceY(ctx, dx0, dx1, yF + 0.004, z0 + 0.08, z1 - 0.1, '#AEBAC3', {
      outline: 'rgba(20,34,48,0.38)',
      lw: 0.7,
    });
    faceY(ctx, dx0 + 0.02, dx1 - 0.02, yF + 0.006, z0 + 0.14, z1 - 0.18, '#C4CED5', {
      highlight: false,
      outline: 'rgba(20,34,48,0.2)',
      lw: 0.5,
    });
    // breaker window
    faceY(ctx, dx0 + doorW * 0.2, dx1 - doorW * 0.2, yF + 0.008, z1 - 0.46, z1 - 0.25, '#1E2A34', {
      outline: 'rgba(255,255,255,0.28)',
      lw: 0.5,
    });
    // status lights
    const isAmber = (i + offset) % 4 === 1;
    statusLed(ctx, dx0 + doorW * 0.32, yF + 0.012, z1 - 0.355, isAmber ? M.ledAmber : M.ledGreen, 1.7, true);
    statusLed(ctx, dx0 + doorW * 0.68, yF + 0.012, z1 - 0.355, M.ledBlue, 1.3, false);
    // handle
    const hp = project(dx1 - 0.035, yF + 0.012, z0 + 0.52);
    ctx.save();
    ctx.fillStyle = M.graphite;
    ctx.beginPath();
    ctx.roundRect(hp.x - 1.6, hp.y - 5, 3.2, 10, 1.4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.arc(hp.x - 0.4, hp.y - 2.5, 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // warning label
    faceY(ctx, dx0 + doorW * 0.3, dx1 - doorW * 0.3, yF + 0.009, z0 + 0.36, z0 + 0.43, M.safetyYellow, {
      highlight: false,
      lw: 0.4,
    });
    // lower vent
    ventY(ctx, dx0 + 0.03, dx1 - 0.03, yF + 0.007, z0 + 0.14, z0 + 0.3, {
      slats: 3,
      raised: false,
      frame: 'rgba(0,0,0,0)',
      dark: '#7E8C97',
      light: 'rgba(255,255,255,0.25)',
    });
  }
  // hazard base band
  stripeBandY(ctx, x + 0.03, x + w - 0.03, yF + 0.005, z0 + 0.02, z0 + 0.1, { stripes: 6, lw: 3 });
  // side vents
  for (let k = 0; k < 3; k++) {
    ventX(ctx, x + w + 0.003, y + 0.1 + k * 0.2, y + 0.26 + k * 0.2, z0 + 0.3, z1 - 0.2, {
      slats: 4,
      raised: false,
      frame: 'rgba(0,0,0,0)',
      dark: '#6F7C87',
      light: 'rgba(255,255,255,0.16)',
    });
  }
  // roof vents
  roofVent(ctx, x + w * 0.25, y + d * 0.5, z1 + 0.08, 0.08, 0.13, M.steel);
  roofVent(ctx, x + w * 0.75, y + d * 0.5, z1 + 0.08, 0.08, 0.13, M.steel);
  // nameplate
  nameplate(ctx, label, x + w / 2, yF + 0.012, z1 - 0.055, { size: 6.4, padX: 3, padY: 1.4 });
}

/** UPS cabinet with amber band, display, status LEDs, vents and handle. */
function upsCabinet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  time: number,
  reduceMotion: boolean,
  seed: number,
): void {
  metalBox(ctx, x, y, z, w, d, h, '#E7EBEE', {
    top: '#F8FAFB',
    left: '#E9EDF0',
    right: '#C4CED5',
    shadow: true,
    outline: 'rgba(24,38,52,0.4)',
    lw: 0.9,
    bolts: true,
  });
  const yF = y + d;
  // amber top band
  faceY(ctx, x + 0.03, x + w - 0.03, yF + 0.004, z + h - 0.14, z + h - 0.07, M.safetyYellow, { highlight: false, lw: 0.5 });
  // front inset panel
  faceY(ctx, x + 0.055, x + w - 0.055, yF + 0.005, z + 0.14, z + h - 0.2, '#D2DADF', {
    outline: 'rgba(20,34,48,0.3)',
    lw: 0.6,
  });
  // display screen
  faceY(ctx, x + w * 0.2, x + w * 0.8, yF + 0.008, z + h * 0.58, z + h * 0.82, '#173B52', {
    outline: 'rgba(255,255,255,0.4)',
    lw: 0.5,
  });
  faceY(ctx, x + w * 0.26, x + w * 0.44, yF + 0.011, z + h * 0.64, z + h * 0.76, M.ledGreen, { highlight: false });
  faceY(ctx, x + w * 0.5, x + w * 0.74, yF + 0.011, z + h * 0.64, z + h * 0.7, M.ledBlue, { highlight: false });
  // LEDs
  const blink = reduceMotion ? 0.85 : 0.55 + 0.45 * Math.sin(time * 1.7 + seed);
  statusLed(ctx, x + w * 0.3, yF + 0.012, z + h * 0.5, M.ledGreen, 1.5, true);
  statusLed(ctx, x + w * 0.7, yF + 0.012, z + h * 0.5, alpha(M.ledAmber, 0.55 + 0.45 * blink), 1.4, false);
  // lower vent
  ventY(ctx, x + 0.075, x + w - 0.075, yF + 0.007, z + 0.16, z + 0.42, {
    slats: 4,
    raised: false,
    frame: 'rgba(0,0,0,0)',
    dark: '#6F7C87',
    light: 'rgba(255,255,255,0.25)',
  });
  // handle
  const hp = project(x + w - 0.075, yF + 0.012, z + h * 0.46);
  ctx.save();
  ctx.fillStyle = M.graphite;
  ctx.beginPath();
  ctx.roundRect(hp.x - 1.5, hp.y - 5, 3, 10, 1.4);
  ctx.fill();
  ctx.restore();
  // side vents
  ventX(ctx, x + w + 0.003, y + 0.12, y + d - 0.12, z + 0.3, z + h - 0.25, {
    slats: 5,
    raised: false,
    frame: 'rgba(0,0,0,0)',
    dark: '#6F7C87',
    light: 'rgba(255,255,255,0.16)',
  });
  // roof vent
  roofVent(ctx, x + w * 0.5, y + d * 0.5, z + h + 0.01, 0.065, 0.11, M.steel);
}

/** Open battery rack with stacked battery modules and blue/green LEDs. */
function batteryRack(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  time: number,
  reduceMotion: boolean,
  seed: number,
): void {
  metalBox(ctx, x, y, z, w, d, h, '#D9E0E5', {
    top: '#EEF2F4',
    left: '#DDE4E8',
    right: '#B8C4CC',
    shadow: true,
    outline: 'rgba(24,38,52,0.4)',
    lw: 0.85,
  });
  const yF = y + d;
  // amber top band
  faceY(ctx, x + 0.025, x + w - 0.025, yF + 0.004, z + h - 0.12, z + h - 0.06, M.safetyYellow, { highlight: false, lw: 0.45 });
  // dark open front
  faceY(ctx, x + 0.05, x + w - 0.05, yF + 0.005, z + 0.1, z + h - 0.16, '#252E36', {
    outline: 'rgba(10,18,24,0.55)',
    lw: 0.6,
  });
  const rows = Math.max(3, Math.floor((h - 0.28) / 0.115));
  for (let k = 0; k < rows; k++) {
    const z0 = z + 0.14 + k * ((h - 0.34) / rows);
    const z1 = z0 + (h - 0.34) / rows - 0.025;
    // battery module
    faceY(ctx, x + 0.075, x + w - 0.075, yF + 0.008, z0, z1, k % 2 === 0 ? '#4B5D6D' : '#40505F', {
      highlight: false,
      outline: 'rgba(10,18,24,0.4)',
      lw: 0.4,
    });
    const blink = reduceMotion ? 0.8 : 0.5 + 0.5 * Math.sin(time * 2 + seed + k * 0.6);
    faceY(ctx, x + 0.1, x + w * 0.42, yF + 0.011, z0 + 0.02, z1 - 0.02, alpha(M.ledBlue, 0.45 + 0.4 * blink), { highlight: false });
    faceY(ctx, x + w * 0.5, x + w - 0.1, yF + 0.011, z0 + 0.02, z1 - 0.02, alpha('#B6DDF0', 0.7), { highlight: false });
    statusLed(ctx, x + w - 0.13, yF + 0.013, (z0 + z1) / 2, k % 3 === 0 ? M.ledGreen : M.ledBlue, 1.1, false);
  }
  // side vents
  ventX(ctx, x + w + 0.003, y + 0.1, y + d - 0.1, z + 0.2, z + h - 0.2, {
    slats: 4,
    raised: false,
    frame: 'rgba(0,0,0,0)',
    dark: '#6F7C87',
    light: 'rgba(255,255,255,0.16)',
  });
}

/** 800 VDC rectifier cabinet: blue AC side, orange DC side, display, vents, side fins. */
function vdcCabinet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  time: number,
  reduceMotion: boolean,
  seed: number,
): void {
  metalBox(ctx, x, y, z, w, d, h, '#E6EAED', {
    top: '#F8FAFB',
    left: '#E8ECEF',
    right: '#C2CCD3',
    shadow: true,
    outline: 'rgba(24,38,52,0.42)',
    lw: 0.95,
    bolts: true,
  });
  const yF = y + d;
  // dark front inset
  faceY(ctx, x + 0.05, x + w - 0.05, yF + 0.005, z + 0.12, z + h - 0.12, '#2A323A', {
    outline: 'rgba(10,18,24,0.55)',
    lw: 0.6,
  });
  // blue AC input stripe and orange DC output stripe
  faceY(ctx, x + 0.065, x + 0.135, yF + 0.008, z + 0.16, z + h - 0.16, M.water, { highlight: false, lw: 0.4 });
  faceY(ctx, x + w - 0.135, x + w - 0.065, yF + 0.008, z + 0.16, z + h - 0.16, M.safetyOrange, { highlight: false, lw: 0.4 });
  // display
  faceY(ctx, x + w * 0.25, x + w * 0.75, yF + 0.009, z + h * 0.55, z + h * 0.8, '#14384F', {
    outline: 'rgba(255,255,255,0.35)',
    lw: 0.5,
  });
  faceY(ctx, x + w * 0.3, x + w * 0.48, yF + 0.012, z + h * 0.62, z + h * 0.74, M.water, { highlight: false });
  faceY(ctx, x + w * 0.52, x + w * 0.7, yF + 0.012, z + h * 0.62, z + h * 0.74, M.safetyOrange, { highlight: false });
  stencil(ctx, 'AC→DC', x + w * 0.5, yF + 0.014, z + h * 0.59, { size: 5.2, color: 'rgba(255,255,255,0.9)', bold: true });
  // LEDs
  for (let k = 0; k < 3; k++) {
    const blink = reduceMotion ? 0.8 : 0.5 + 0.5 * Math.sin(time * 2.2 + seed + k);
    statusLed(ctx, x + w * (0.3 + k * 0.2), yF + 0.013, z + h * 0.46, alpha(k === 1 ? M.ledAmber : M.ledBlue, 0.55 + 0.45 * blink), 1.3, k === 1);
  }
  // lower vent
  ventY(ctx, x + 0.16, x + w - 0.16, yF + 0.008, z + 0.16, z + 0.38, {
    slats: 4,
    raised: false,
    frame: 'rgba(0,0,0,0)',
    dark: '#1B2228',
    light: 'rgba(255,255,255,0.18)',
  });
  // handle
  const hp = project(x + w - 0.085, yF + 0.012, z + h * 0.44);
  ctx.save();
  ctx.fillStyle = M.steelLight;
  ctx.beginPath();
  ctx.roundRect(hp.x - 1.4, hp.y - 5, 2.8, 10, 1.3);
  ctx.fill();
  ctx.restore();
  // side cooling fins
  radiatorX(ctx, x + w + 0.004, y + 0.12, y + d - 0.12, z + 0.25, z + h - 0.25, {
    fins: 5,
    color: shade(M.steel, -0.05),
    header: M.steelDark,
  });
  // top cap and cable entry
  metalBox(ctx, x - 0.02, y - 0.02, z + h, w + 0.04, d + 0.04, 0.06, '#DCE3E8', { lw: 0.6 });
  roofVent(ctx, x + w * 0.5, y + d * 0.5, z + h + 0.06, 0.06, 0.1, M.steel);
}

/** Dark graphite network switch rack with dense ports, magenta/indigo LEDs and fiber entry. */
function fabricRack(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  time: number,
  reduceMotion: boolean,
  seed: number,
): void {
  metalBox(ctx, x, y, z, w, d, h, M.graphite, {
    top: M.graphiteMid,
    left: M.graphiteMid,
    right: M.graphiteDark,
    shadow: true,
    outline: 'rgba(8,14,20,0.65)',
    lw: 0.9,
    bolts: true,
  });
  const yF = y + d;
  // dark front bay
  faceY(ctx, x + 0.035, x + w - 0.035, yF + 0.004, z + 0.1, z + h - 0.12, '#141A20', {
    outline: 'rgba(255,255,255,0.14)',
    lw: 0.5,
  });
  // indigo fascia and magenta pinstripe
  faceY(ctx, x + 0.03, x + w - 0.03, yF + 0.006, z + h - 0.2, z + h - 0.09, M.fiber, { highlight: false, lw: 0.45 });
  faceY(ctx, x + 0.03, x + w - 0.03, yF + 0.007, z + h - 0.245, z + h - 0.225, M.fiberMagenta, { highlight: false });
  // top-of-rack switch strip
  faceY(ctx, x + 0.06, x + w - 0.06, yF + 0.008, z + h - 0.36, z + h - 0.27, '#222C36', { highlight: false, outline: 'rgba(255,255,255,0.12)', lw: 0.4 });
  for (let k = 0; k < 6; k++) {
    const blink = reduceMotion ? 0.85 : 0.5 + 0.5 * Math.sin(time * 2.4 + seed + k * 0.7);
    faceY(ctx, x + 0.085 + k * 0.055, x + 0.115 + k * 0.055, yF + 0.011, z + h - 0.335, z + h - 0.295, alpha(k % 2 === 0 ? M.ledGreen : M.fiberMagenta, 0.55 + 0.45 * blink), { highlight: false });
  }
  // port rows
  const portRows = Math.max(4, Math.floor((h - 0.46) / 0.105));
  const cols = 6;
  const portW = (w - 0.16) / cols;
  for (let k = 0; k < portRows; k++) {
    const z0 = z + 0.14 + k * ((h - 0.52) / portRows);
    const z1 = z0 + Math.min(0.055, (h - 0.52) / portRows - 0.022);
    for (let col = 0; col < cols; col++) {
      const px = x + 0.08 + col * portW;
      const active = (seed * 3 + k * 2 + col) % 4 !== 0;
      const blink = reduceMotion ? 0.8 : 0.45 + 0.55 * Math.sin(time * 2.1 + k * 0.9 + seed * 1.4 + col * 0.5);
      const color = (k + col) % 3 === 0 ? M.fiberMagenta : (k + col) % 3 === 1 ? M.fiber : M.coolant;
      faceY(ctx, px, px + portW * 0.72, yF + 0.008, z0, z1, active ? alpha(color, 0.5 + 0.45 * blink) : '#2B3642', {
        highlight: false,
        outline: 'rgba(0,0,0,0.35)',
        lw: 0.3,
      });
      if (active) {
        faceY(ctx, px + 0.008, px + portW * 0.2, yF + 0.011, z0 + 0.012, z1 - 0.012, 'rgba(255,255,255,0.65)', { highlight: false });
      }
    }
  }
  // vertical cable managers
  for (const cx of [x + 0.055, x + w - 0.075]) {
    faceY(ctx, cx, cx + 0.02, yF + 0.012, z + 0.12, z + h - 0.3, '#3B4652', { highlight: false, outline: 'rgba(0,0,0,0.4)', lw: 0.4 });
  }
  // base vent
  ventY(ctx, x + 0.07, x + w - 0.07, yF + 0.008, z + 0.04, z + 0.1, {
    slats: 2,
    raised: false,
    frame: 'rgba(0,0,0,0)',
    dark: '#0E1318',
    light: 'rgba(255,255,255,0.14)',
  });
  // side vents
  ventX(ctx, x + w + 0.003, y + 0.12, y + d - 0.12, z + 0.25, z + h - 0.25, {
    slats: 5,
    raised: false,
    frame: 'rgba(0,0,0,0)',
    dark: '#151B21',
    light: 'rgba(255,255,255,0.12)',
  });
  // roof fiber entry
  metalBox(ctx, x + 0.08, y + 0.12, z + h, w - 0.16, d * 0.5, 0.045, '#2F3842', { lw: 0.5 });
  for (let k = 0; k < 3; k++) {
    const p = project(x + w * (0.3 + k * 0.2), y + d * 0.37, z + h + 0.05);
    ctx.save();
    ctx.fillStyle = k === 0 ? M.fiberMagenta : k === 1 ? M.fiber : M.coolant;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** Battery energy storage container with HVAC roof unit, vents, door and status display. */
function bessContainer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  index: number,
  time: number,
  reduceMotion: boolean,
): void {
  containerBox(ctx, x, y, z, w, d, h, '#EEF1EF', {
    ribs: 5,
    accent: M.safetyGreen,
    shadow: true,
    outline: 'rgba(24,38,52,0.4)',
  });
  const yF = y + d;
  // hazard base
  stripeBandY(ctx, x + 0.03, x + w - 0.03, yF + 0.005, z + 0.04, z + 0.11, { stripes: 4, lw: 2.6 });
  // louver vent
  ventY(ctx, x + 0.07, x + 0.34, yF + 0.006, z + 0.16, z + 0.42, {
    slats: 4,
    raised: true,
    frame: M.steelDark,
    dark: '#3A444C',
    light: 'rgba(255,255,255,0.2)',
  });
  // personnel door
  doorY(ctx, x + 0.4, x + w - 0.08, yF + 0.004, z + 0.12, z + h - 0.12, {
    color: '#E2E6E4',
    frame: '#8B99A3',
    label: `B${index + 1}`,
  });
  // status display
  faceY(ctx, x + 0.09, x + 0.32, yF + 0.008, z + 0.56, z + 0.7, '#173B52', { outline: 'rgba(255,255,255,0.35)', lw: 0.4 });
  faceY(ctx, x + 0.12, x + 0.24, yF + 0.011, z + 0.6, z + 0.66, M.ledGreen, { highlight: false });
  // LED column
  for (let k = 0; k < 3; k++) {
    const blink = reduceMotion ? 0.8 : 0.5 + 0.5 * Math.sin(time * 1.6 + index * 0.8 + k);
    statusLed(ctx, x + 0.3, yF + 0.012, z + 0.52 + k * 0.075, alpha(k === 1 ? M.ledBlue : M.ledGreen, 0.55 + 0.45 * blink), 1.2, k === 0);
  }
  // side radiator
  radiatorX(ctx, x + w + 0.004, y + 0.16, y + d - 0.16, z + 0.22, z + h - 0.2, {
    fins: 5,
    color: shade(M.steel, -0.04),
    header: M.steelDark,
  });
  // roof HVAC unit with fan
  metalBox(ctx, x + 0.1, y + 0.14, z + h, w - 0.2, 0.46, 0.14, '#E2E8E6', {
    top: '#F8FAF9',
    left: '#E4EAE8',
    right: '#C2CEC9',
    lw: 0.6,
    seams: 2,
  });
  drawFan(ctx, x + w * 0.5, y + 0.37, z + h + 0.145, 0.15, reduceMotion ? 0.4 + index : time * 0.55 + index * 0.8, {
    ring: '#FFFFFF',
    inner: '#DDF3EA',
    blades: '#7FD3B4',
    lw: 0.8,
  });
  roofVent(ctx, x + w * 0.5, y + d * 0.78, z + h, 0.06, 0.1, M.steel);
}

/** Bulk diesel storage tank with weld seams, hazard band, ladder, level gauge and vent. */
function fuelTank(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  z: number,
  radius: number,
  height: number,
  index: number,
): void {
  const baseZ = z;
  const topZ = z + height;
  // contact shadow
  const sp = project(cx, cy, baseZ);
  ctx.save();
  ctx.fillStyle = 'rgba(34,58,80,0.2)';
  ctx.beginPath();
  ctx.ellipse(sp.x + 4, sp.y + 3, radius * 70, radius * 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // main tank shell
  drawCylinder(ctx, cx, cy, baseZ, radius, height, '#F4F0E4', {
    segments: 22,
    topColor: '#FFFDF7',
    outline: 'rgba(40,46,50,0.42)',
    lw: 1.0,
    bandColor: alpha(M.safetyYellow, 0.95),
    bandZ: [baseZ + height * 0.3, baseZ + height * 0.44],
  });
  // weld seams / ribs
  for (const t of [0.18, 0.62, 0.8]) {
    const p = project(cx, cy, baseZ + height * t);
    ctx.save();
    ctx.strokeStyle = 'rgba(70,78,84,0.28)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, radius * 64, radius * 32, 0, 0.08, Math.PI - 0.08);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 1.2, radius * 64, radius * 32, 0, 0.08, Math.PI - 0.08);
    ctx.stroke();
    ctx.restore();
  }
  // top dome and fittings
  drawCylinder(ctx, cx, cy, topZ, radius * 0.62, 0.08, '#EFEADF', {
    segments: 16,
    topColor: '#FFFFFF',
    outline: 'rgba(40,46,50,0.3)',
    lw: 0.7,
    highlight: false,
  });
  roofVent(ctx, cx, cy, topZ + 0.08, 0.07, 0.14, M.steel);
  metalBox(ctx, cx - 0.14, cy - 0.1, topZ + 0.08, 0.16, 0.14, 0.06, M.steelDark, { lw: 0.5 });
  // ladder on the front-left
  const lx = cx - radius * 0.52;
  const ly = cy + radius * 0.82;
  line3(ctx, lx, ly, baseZ + 0.12, lx, ly, topZ - 0.04, M.steelDark, 1.3);
  line3(ctx, lx + 0.09, ly, baseZ + 0.12, lx + 0.09, ly, topZ - 0.04, M.steelDark, 1.3);
  for (let r = 0; r < 5; r++) {
    const zz = baseZ + 0.2 + r * ((height - 0.3) / 5);
    line3(ctx, lx, ly, zz, lx + 0.09, ly, zz, M.steelDark, 1.0);
  }
  // level gauge on the front
  const gy = cy + radius * 0.86;
  faceY(ctx, cx - 0.07, cx + 0.07, gy + 0.012, baseZ + 0.2, baseZ + height - 0.2, '#E9EEF1', {
    outline: 'rgba(20,34,48,0.45)',
    lw: 0.6,
  });
  faceY(ctx, cx - 0.045, cx + 0.045, gy + 0.018, baseZ + 0.23, baseZ + 0.23 + (height - 0.5) * (0.62 + index * 0.1), M.safetyOrange, { highlight: false });
  for (let t = 0; t < 4; t++) {
    lineY(ctx, cx - 0.07, gy + 0.02, baseZ + 0.26 + t * ((height - 0.5) / 4), baseZ + 0.26 + t * ((height - 0.5) / 4), 'rgba(20,34,48,0.35)', 0.6);
  }
  // tank label and hazard diamond
  stencil(ctx, 'DIESEL', cx, gy + 0.014, baseZ + height * 0.62, {
    size: 6.4,
    color: '#3A3F44',
    bg: 'rgba(255,255,255,0.82)',
    padX: 2.4,
    padY: 1.2,
    sub: `TANK ${index + 1}`,
  });
  warningDiamond(ctx, cx + radius * 0.45, gy + 0.014, baseZ + height * 0.78, 5.2);
}

/* ------------------------------------------------------------------ */
/* 1. Grid interconnect                                               */
/* ------------------------------------------------------------------ */

export const drawUtilityFeed: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy } = objRect(e);
  const tier = e.tier;
  // concrete yard pad
  concretePad(ctx, ox + 0.14, oy + 0.22, 1.72, 1.64, 0.02, {
    color: M.concrete,
    joints: 2,
    cut: 0.12,
    thickness: 0.06,
  });

  // metering cabinet
  const mx = ox + 0.22;
  const my = oy + 0.28;
  const mw = 0.74;
  const md = 0.58;
  const mh = 0.86;
  metalBox(ctx, mx, my, 0.05, mw, md, mh, '#F1EEE5', {
    top: '#FFFFFF',
    left: '#F5F1E8',
    right: '#D8D0C0',
    shadow: true,
    outline: 'rgba(40,46,50,0.38)',
    lw: 0.9,
    seams: 2,
    bolts: true,
  });
  const myF = my + md;
  stripeBandY(ctx, mx + 0.03, mx + mw - 0.03, myF + 0.004, 0.09, 0.17, { stripes: 5, lw: 2.8 });
  doorY(ctx, mx + 0.08, mx + mw - 0.08, myF + 0.004, 0.2, 0.82, {
    color: '#E7E2D6',
    frame: '#8E9AA3',
    window: true,
    label: 'METER',
  });
  // meter display and status LEDs
  faceY(ctx, mx + 0.2, mx + 0.54, myF + 0.014, 0.56, 0.7, '#173B52', { outline: 'rgba(255,255,255,0.35)', lw: 0.4 });
  faceY(ctx, mx + 0.24, mx + 0.36, myF + 0.017, 0.6, 0.66, M.ledGreen, { highlight: false });
  faceY(ctx, mx + 0.4, mx + 0.5, myF + 0.017, 0.6, 0.66, M.ledAmber, { highlight: false });
  statusLed(ctx, mx + 0.18, myF + 0.018, 0.44, M.ledGreen, 1.6, true);
  statusLed(ctx, mx + 0.56, myF + 0.018, 0.44, M.ledAmber, 1.4, false);
  warningDiamond(ctx, mx + mw - 0.12, myF + 0.016, 0.42, 4.8);
  metalBox(ctx, mx - 0.04, my - 0.04, 0.05 + mh, mw + 0.08, md + 0.08, 0.07, '#E7DFCF', { lw: 0.7 });
  roofVent(ctx, mx + 0.18, my + 0.2, 0.05 + mh + 0.07, 0.055, 0.1, M.steel);
  // conduit from meter cabinet to pylon
  pipe(
    ctx,
    [
      [mx + mw, my + md * 0.55, 0.16],
      [ox + 1.02, oy + 0.72, 0.16],
      [ox + 0.78, oy + 1.02, 0.16],
    ],
    M.steelDark,
    0.022,
    { joints: true },
  );

  // pylon positions
  const px1 = ox + 0.62;
  const py1 = oy + 1.18;
  const px2 = ox + 1.38;
  const py2 = oy + 1.5;
  const h1 = tier >= 3 ? 3.3 : 2.65;
  const h2 = tier >= 3 ? 3.05 : tier >= 1 ? 2.4 : 1.9;
  latticePost(ctx, px1, py1, 0.02, h1, M.steelLight, M.safetyYellow, 0.13);
  latticePost(ctx, px2, py2, 0.02, h2, M.steelLight, tier >= 2 ? M.safetyOrange : M.safetyYellow, tier >= 1 ? 0.11 : 0.08);

  // cross-arms and insulator attachment points
  const a1Top = crossArm(ctx, px1, py1, h1 - 0.34, 0.55, M.safetyYellow);
  const a1Low = crossArm(ctx, px1, py1, h1 - 0.74, 0.42, M.safetyYellow);
  const a2Top = crossArm(ctx, px2, py2, h2 - 0.34, 0.48, tier >= 2 ? M.safetyOrange : M.safetyYellow);
  const a2Low = crossArm(ctx, px2, py2, h2 - 0.74, 0.36, tier >= 2 ? M.safetyOrange : M.safetyYellow);

  // conductors from off-map west into pylon 1
  const wireCols = ['#3D4A56', '#4B5864', '#2F3B46'];
  for (let i = 0; i < 3; i++) {
    wireCurve(ctx, -2.5, 2.55 + i * 0.25, 2.0 + (i === 1 ? 0.2 : 0.05), a1Top[i][0], a1Top[i][1], a1Top[i][2], wireCols[i], 0.34, 2.0);
  }
  // pylon 1 to pylon 2
  for (let i = 0; i < 3; i++) {
    wireCurve(ctx, a1Top[i][0], a1Top[i][1], a1Top[i][2], a2Top[i][0], a2Top[i][1], a2Top[i][2], wireCols[i], 0.22, 1.8);
    wireCurve(ctx, a1Low[i][0], a1Low[i][1], a1Low[i][2], a2Low[i][0], a2Low[i][1], a2Low[i][2], wireCols[(i + 1) % 3], 0.2, 1.6);
  }
  // pylon 2 toward main substation
  for (let i = 0; i < 3; i++) {
    wireCurve(ctx, a2Top[i][0], a2Top[i][1], a2Top[i][2], ox + 1.85 + i * 0.14, oy - 0.95, 1.62, wireCols[i], 0.18, 1.8);
  }
  // phase marker rings at pylon 1 top arm
  for (let i = 0; i < 3; i++) {
    statusLed(ctx, a1Top[i][0], a1Top[i][1] + 0.02, a1Top[i][2] - 0.06, i === 0 ? M.ledAmber : i === 1 ? M.ledGreen : M.ledBlue, 1.8, false);
  }

  // 115 kV extra gantry and control cabinet for top tier
  if (tier >= 3) {
    gantry(ctx, { x: ox + 0.28, y: oy + 1.52, z: 0.04, w: 1.22, d: 0.26, h: 2.35 }, M.steelLight, M.safetyYellow);
    metalBox(ctx, ox + 0.08, oy + 1.72, 0.04, 0.46, 0.34, 0.46, '#F1EEE5', {
      top: '#FFFFFF',
      left: '#F5F1E8',
      right: '#D8D0C0',
      shadow: true,
      outline: 'rgba(40,46,50,0.38)',
      lw: 0.8,
    });
    faceY(ctx, ox + 0.14, ox + 0.48, oy + 2.063, 0.14, 0.22, M.safetyYellow, { highlight: false, lw: 0.4 });
    faceY(ctx, ox + 0.18, ox + 0.38, oy + 2.066, 0.28, 0.38, '#173B52', { highlight: false });
    faceY(ctx, ox + 0.21, ox + 0.3, oy + 2.069, 0.31, 0.35, M.ledGreen, { highlight: false });
    nameplate(ctx, '115 kV', ox + 0.31, oy + 2.07, 0.09, { size: 6.2, padX: 2.4, padY: 1.2 });
  }

  drawBuildBits(e, ox + 0.3, oy + 1.45, 1.2, 0.3, 2.0);
  return tier >= 3 ? 3.55 : 2.95;
};

/* ------------------------------------------------------------------ */
/* 2. Main substation                                                 */
/* ------------------------------------------------------------------ */

export const drawMainSubstation: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy, w, d } = objRect(e);
  const tier = e.tier;

  // gravel / concrete yard pad
  concretePad(ctx, ox + 0.12, oy + 0.16, w - 0.24, d - 0.28, 0.02, {
    color: M.concreteLight,
    joints: 3,
    cut: 0.18,
    thickness: 0.07,
  });

  // oil containment curb (back and sides first)
  const curbH = 0.16;
  const curbY0 = oy + 0.62;
  const curbY1 = oy + d - 0.42;
  metalBox(ctx, ox + 0.22, curbY0, 0.03, w - 0.44, 0.09, curbH, M.concrete, { lw: 0.6, outline: 'rgba(40,46,50,0.3)' });
  metalBox(ctx, ox + 0.22, curbY0, 0.03, 0.09, curbY1 - curbY0, curbH, M.concrete, { lw: 0.6, outline: 'rgba(40,46,50,0.3)' });
  metalBox(ctx, ox + w - 0.31, curbY0, 0.03, 0.09, curbY1 - curbY0, curbH, M.concrete, { lw: 0.6, outline: 'rgba(40,46,50,0.3)' });

  // transformer layout per tier
  interface Bay { x: number; y: number; w: number; d: number; h: number; label: string }
  const bays: Bay[] = [];
  if (tier === 0) {
    bays.push({ x: ox + 1.15, y: oy + 0.95, w: 1.65, d: 1.35, h: 1.2, label: '5 MVA' });
  } else if (tier === 1) {
    bays.push({ x: ox + 0.45, y: oy + 0.9, w: 1.35, d: 1.3, h: 1.2, label: '20 MVA' });
    bays.push({ x: ox + 2.05, y: oy + 0.9, w: 1.35, d: 1.3, h: 1.2, label: '20 MVA' });
  } else if (tier === 2) {
    bays.push({ x: ox + 0.3, y: oy + 0.9, w: 0.95, d: 1.3, h: 1.15, label: '20 MVA' });
    bays.push({ x: ox + 1.45, y: oy + 0.9, w: 0.95, d: 1.3, h: 1.15, label: '20 MVA' });
    bays.push({ x: ox + 2.6, y: oy + 0.9, w: 0.95, d: 1.3, h: 1.15, label: '20 MVA' });
  } else {
    bays.push({ x: ox + 0.45, y: oy + 0.95, w: 1.35, d: 1.35, h: 1.38, label: '50 MVA' });
    bays.push({ x: ox + 2.1, y: oy + 0.95, w: 1.35, d: 1.35, h: 1.38, label: '50 MVA' });
  }

  // concrete blast walls between transformer bays at higher tiers
  if (tier >= 2) {
    const wallH = tier >= 3 ? 1.55 : 1.42;
    const wallXs = tier >= 3 ? [ox + 1.9] : [ox + 1.3, ox + 2.45];
    for (const wx of wallXs) {
      metalBox(ctx, wx, oy + 0.86, 0.04, 0.08, 1.36, wallH, M.concrete, {
        top: M.concreteLight,
        left: M.concrete,
        right: M.concreteDark,
        outline: 'rgba(40,46,50,0.32)',
        lw: 0.7,
      });
    }
  }

  // transformers (back to front)
  for (const b of bays) {
    transformerUnit(ctx, b.x, b.y, 0.05, b.w, b.d, b.h, { label: b.label, conservator: true });
  }

  // front containment curb
  metalBox(ctx, ox + 0.22, curbY1, 0.03, w - 0.44, 0.09, curbH, M.concrete, { lw: 0.6, outline: 'rgba(40,46,50,0.3)' });

  // gantry / busbar frame at the back
  const gh = tier >= 3 ? 2.9 : tier === 2 ? 2.25 : tier === 1 ? 2.0 : 1.55;
  const gy = oy + 0.2;
  if (tier >= 1) {
    gantry(ctx, { x: ox + 0.25, y: gy, z: 0.04, w: w - 0.5, d: 0.18, h: gh }, M.steelLight, M.safetyYellow);
    if (tier >= 3) {
      gantry(ctx, { x: ox + 0.5, y: oy + 0.46, z: 0.04, w: w - 1.0, d: 0.16, h: gh - 0.35 }, M.steelLight, M.coolant);
    }
  } else {
    // simple two-post busbar frame for the first tier
    latticePost(ctx, ox + 0.5, oy + 0.3, 0.04, gh, M.steelLight, M.safetyYellow, 0.08);
    latticePost(ctx, ox + w - 0.5, oy + 0.3, 0.04, gh, M.steelLight, M.safetyYellow, 0.08);
    metalBox(ctx, ox + 0.38, oy + 0.26, 0.04 + gh, w - 0.76, 0.1, 0.1, M.steelLight, { lw: 0.6 });
    for (let i = 0; i < 3; i++) {
      insulator(ctx, ox + 0.8 + i * 1.2, oy + 0.31, 0.04 + gh + 0.1, 0.24, { color: M.porcelain, sheds: 4, r: 0.045, cap: M.brass });
    }
  }

  // overhead conductors from gantry down to each transformer's bushings
  const wireCols = ['#3D4A56', '#4B5864', '#2F3B46'];
  const beamZ = 0.04 + gh - 0.1;
  const beamY = gy + 0.18 * 0.3 + 0.06;
  for (const b of bays) {
    const busTopZ = 0.05 + 0.08 + b.h * 0.72 + 0.07 + Math.max(0.24, b.h * 0.25);
    for (let i = 0; i < 3; i++) {
      const bx = b.x + b.w * (0.24 + i * 0.26);
      const by = b.y + b.d * 0.48;
      const gx = ox + 0.25 + ((i + 1) / 4) * (w - 0.5);
      wireCurve(ctx, gx, beamY, beamZ, bx, by, busTopZ, wireCols[i], 0.16, 1.5);
    }
  }
  // incoming / outgoing high-voltage lines
  if (tier >= 2) {
    wireCurve(ctx, ox - 0.7, oy + 0.42, 2.25, ox + 0.25, beamY, beamZ, wireCols[0], 0.24, 2.0);
    wireCurve(ctx, ox - 0.7, oy + 0.55, 2.1, ox + 0.25, beamY, beamZ - 0.1, wireCols[1], 0.24, 1.8);
    wireCurve(ctx, ox + w - 0.25, beamY, beamZ, ox + w + 0.7, oy + 0.42, 2.25, wireCols[0], 0.24, 2.0);
    wireCurve(ctx, ox + w - 0.25, beamY, beamZ - 0.1, ox + w + 0.7, oy + 0.55, 2.1, wireCols[1], 0.24, 1.8);
  }
  if (tier >= 3) {
    // second gantry phase lines
    for (let i = 0; i < 3; i++) {
      wireCurve(ctx, ox + 0.9 + i * 0.9, oy + 0.52, gh - 0.35, ox + 0.9 + i * 0.95, oy + 1.15, 1.55, i === 1 ? '#7A4A3A' : wireCols[i], 0.28, 1.4);
    }
  }

  // control cabinet at front right for L2+
  if (tier >= 2) {
    const cx = ox + w - 0.86;
    const cy = oy + d - 0.64;
    metalBox(ctx, cx, cy, 0.05, 0.56, 0.38, 0.72, '#E9EDF0', {
      top: '#FFFFFF',
      left: '#EEF2F4',
      right: '#C8D2D9',
      shadow: true,
      outline: 'rgba(24,38,52,0.4)',
      lw: 0.8,
      seams: 2,
    });
    const cyF = cy + 0.38;
    stripeBandY(ctx, cx + 0.03, cx + 0.53, cyF + 0.004, 0.09, 0.15, { stripes: 4, lw: 2.4 });
    doorY(ctx, cx + 0.07, cx + 0.49, cyF + 0.004, 0.19, 0.7, { color: '#DDE4E8', frame: '#8B99A3', window: true, label: 'CTRL' });
    faceY(ctx, cx + 0.14, cx + 0.42, cyF + 0.014, 0.42, 0.54, '#173B52', { highlight: false, outline: 'rgba(255,255,255,0.3)', lw: 0.4 });
    faceY(ctx, cx + 0.18, cx + 0.3, cyF + 0.017, 0.45, 0.51, M.ledGreen, { highlight: false });
    roofVent(ctx, cx + 0.28, cy + 0.18, 0.05 + 0.72, 0.055, 0.1, M.steel);
  }

  // warning bollards along the front edge
  for (let i = 0; i < 4; i++) {
    const bx = ox + 0.35 + i * 0.88;
    const by = oy + d - 0.2;
    metalBox(ctx, bx, by, 0.04, 0.08, 0.08, 0.3, M.safetyYellow, { lw: 0.5, outline: 'rgba(40,46,50,0.4)' });
    faceY(ctx, bx + 0.005, bx + 0.075, by + 0.084, 0.14, 0.2, '#2B3238', { highlight: false });
  }
  warningDiamond(ctx, ox + w * 0.5, curbY1 + 0.1, 0.22, 6.2);
  if (tier >= 1) beacon(ctx, ox + w - 0.3, oy + 0.3, 0.04 + gh + 0.1, M.ledAmber, e.time);

  drawBuildBits(e, ox + 0.2, oy + d - 0.35, w - 0.4, 0.25, 1.8);
  return tier >= 3 ? 3.25 : tier >= 1 ? 2.5 : 1.7;
};

/* ------------------------------------------------------------------ */
/* 3. MV switchgear                                                   */
/* ------------------------------------------------------------------ */

export const drawMvSwitchgear: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy } = objRect(e);
  const tier = e.tier;

  // concrete equipment pad
  concretePad(ctx, ox + 0.12, oy + 0.22, 1.76, 1.56, 0.02, {
    color: M.concreteLight,
    joints: 2,
    cut: 0.12,
    thickness: 0.06,
  });

  // cable trench along the front edge
  fillPoly(
    ctx,
    pts3([
      [ox + 0.24, oy + 1.62, 0.035],
      [ox + 1.76, oy + 1.62, 0.035],
      [ox + 1.76, oy + 1.8, 0.035],
      [ox + 0.24, oy + 1.8, 0.035],
    ]),
    '#4A555F',
  );
  stripeBandY(ctx, ox + 0.24, ox + 1.76, oy + 1.8, 0.03, 0.055, { stripes: 10, lw: 2.2 });
  for (let i = 0; i < 3; i++) {
    line3(ctx, ox + 0.3, oy + 1.67 + i * 0.035, 0.04, ox + 1.7, oy + 1.67 + i * 0.035, 0.04, i === 0 ? M.copper : i === 1 ? '#3D4A56' : M.copperLight, 1.8);
  }

  if (tier >= 2) {
    // 2N duplicate A/B bus lineups
    switchLineup(ctx, ox + 0.22, oy + 0.32, 0.04, 1.56, 0.62, 1.2, 5, 'BUS A', 0);
    switchLineup(ctx, ox + 0.22, oy + 1.12, 0.04, 1.56, 0.56, 1.08, 5, 'BUS B', 2);
    // tie breaker bridge between the two buses
    metalBox(ctx, ox + 0.8, oy + 0.9, 0.12, 0.4, 0.24, 0.36, '#B9C4CC', {
      top: '#DCE3E8',
      left: '#BEC9D0',
      right: '#8E9DA9',
      shadow: true,
      outline: 'rgba(24,38,52,0.42)',
      lw: 0.8,
    });
    faceY(ctx, ox + 0.84, ox + 1.16, oy + 1.143, 0.18, 0.28, M.safetyYellow, { highlight: false, lw: 0.4 });
    statusLed(ctx, ox + 1.0, oy + 1.15, 0.38, M.ledGreen, 1.8, true);
    // roof cable duct / bus link
    metalBox(ctx, ox + 0.46, oy + 0.42, 0.04 + 1.2 + 0.08, 0.56, 0.22, 0.1, '#DCE3E8', { lw: 0.6 });
    pipe(ctx, [[ox + 0.74, oy + 0.53, 0.04 + 1.28 + 0.1], [ox + 0.74, oy + 0.53, 0.04 + 1.28 + 0.28], [ox + 0.74, oy + 1.3, 0.04 + 1.28 + 0.28]], M.copper, 0.028, { joints: true });
  } else {
    switchLineup(ctx, ox + 0.22, oy + 0.42, 0.04, 1.56, 0.78, 1.25, 5, tier >= 1 ? '15 kV · 2N' : '15 kV', 0);
    // roof cable entry box
    metalBox(ctx, ox + 0.46, oy + 0.5, 0.04 + 1.25 + 0.08, 0.52, 0.24, 0.1, '#DCE3E8', { lw: 0.6 });
    roofPipe(ctx, [[ox + 0.52, oy + 0.62, 0.04 + 1.25 + 0.18], [ox + 0.52, oy + 0.62, 0.04 + 1.25 + 0.32], [ox + 0.95, oy + 0.62, 0.04 + 1.25 + 0.32]], M.copper, 0.022, false);
  }

  // outgoing cable markers toward unit transformers
  line3(ctx, ox + 0.9, oy + 1.78, 0.02, ox + 0.7, oy + 2.0, 0.02, alpha(M.safetyYellow, 0.8), 3.2, [6, 5]);
  drawBuildBits(e, ox + 0.25, oy + 1.7, 1.5, 0.15, 1.2);
  return 1.6;
};

/* ------------------------------------------------------------------ */
/* 4. Unit substations                                                */
/* ------------------------------------------------------------------ */

export const drawUnitTransformers: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy, w } = objRect(e);
  const tier = e.tier;
  const count = tier === 0 ? 1 : tier === 1 ? 3 : tier === 2 ? 4 : 5;

  // concrete pad
  concretePad(ctx, ox + 0.12, oy + 0.25, w - 0.24, 1.56, 0.02, {
    color: M.concreteLight,
    joints: 3,
    cut: 0.12,
    thickness: 0.06,
  });

  // cable trench along the front
  fillPoly(
    ctx,
    pts3([
      [ox + 0.24, oy + 1.62, 0.035],
      [ox + w - 0.24, oy + 1.62, 0.035],
      [ox + w - 0.24, oy + 1.82, 0.035],
      [ox + 0.24, oy + 1.82, 0.035],
    ]),
    '#4A555F',
  );
  stripeBandY(ctx, ox + 0.24, ox + w - 0.24, oy + 1.82, 0.03, 0.055, { stripes: 12, lw: 2.2 });
  for (let i = 0; i < 3; i++) {
    line3(ctx, ox + 0.3, oy + 1.67 + i * 0.035, 0.04, ox + w - 0.3, oy + 1.67 + i * 0.035, 0.04, i === 0 ? M.copper : i === 1 ? '#3D4A56' : M.copperLight, 1.8);
  }

  const zoneW = w - 0.4;
  const tw = count === 1 ? 1.05 : count === 3 ? 0.72 : count === 4 ? 0.58 : 0.48;
  const gap = count === 1 ? 0 : (zoneW - count * tw) / (count - 1);
  const positions: number[] = [];
  for (let i = 0; i < count; i++) positions.push(ox + 0.2 + i * (tw + gap));
  const th = tier >= 2 ? 1.12 : 1.04;

  for (const x of positions) {
    transformerUnit(ctx, x, oy + 0.42, 0.05, tw, 1.05, th, {
      compact: true,
      fins: count > 3 ? 4 : 5,
      bushings: 3,
    });
    // cable drop into the trench
    pipe(ctx, [[x + tw / 2, oy + 1.47, 0.12], [x + tw / 2, oy + 1.7, 0.08]], M.copper, 0.022, { joints: false });
    metalBox(ctx, x + tw / 2 - 0.06, oy + 1.56, 0.04, 0.12, 0.12, 0.1, M.steelDark, { lw: 0.45 });
  }

  // overhead busbar frame for L1+
  if (tier >= 1) {
    const px = ox + 0.12;
    const py = oy + 0.24;
    const bh = tier >= 3 ? 1.9 : 1.62;
    latticePost(ctx, px, py, 0.04, bh, M.steelLight, M.safetyYellow, 0.08);
    latticePost(ctx, ox + w - 0.15, py, 0.04, bh, M.steelLight, M.safetyYellow, 0.08);
    metalBox(ctx, px - 0.06, py - 0.03, 0.04 + bh, w - 0.1, 0.09, 0.09, M.steelLight, { lw: 0.6 });
    const wireCols = ['#3D4A56', '#4B5864', '#2F3B46'];
    for (let i = 0; i < 3; i++) {
      const ix = px + ((i + 1) / 4) * (w - 0.27);
      insulator(ctx, ix, py + 0.03, 0.04 + bh + 0.09, 0.22, { color: M.porcelain, sheds: 3, r: 0.04, cap: M.brass });
      for (const x of positions) {
        const busX = x + tw * (0.24 + i * 0.26);
        const busZ = 0.05 + 0.08 + th * 0.72 + 0.07 + Math.max(0.24, th * 0.25);
        wireCurve(ctx, ix, py + 0.03, 0.04 + bh + 0.3, busX, oy + 0.42 + 1.05 * 0.48, busZ, wireCols[i], 0.12, 1.2);
      }
    }
  }

  nameplate(ctx, `${count} × 2.5 MVA`, ox + w * 0.5, oy + 1.86, 0.08, { size: 6.2, padX: 3, padY: 1.4 });
  drawBuildBits(e, ox + 0.15, oy + 1.85, w - 0.3, 0.1, 1.0);
  return tier >= 3 ? 1.95 : 1.6;
};

/* ------------------------------------------------------------------ */
/* 5. EPMS / control house                                            */
/* ------------------------------------------------------------------ */

export const drawEpms: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy } = objRect(e);
  const tier = e.tier;

  concretePad(ctx, ox + 0.15, oy + 0.25, 1.7, 1.55, 0.02, {
    color: M.concreteLight,
    joints: 2,
    cut: 0.12,
    thickness: 0.06,
  });

  const bx = ox + 0.28;
  const by = oy + 0.42;
  const bw = 1.44;
  const bd = 1.05;
  const bh = 1.12;
  const z0 = 0.05;
  const yF = by + bd;

  // control house shell
  metalBox(ctx, bx, by, z0, bw, bd, bh, '#EEF2F4', {
    top: '#FFFFFF',
    left: '#F4F7F9',
    right: '#D4DEE4',
    shadow: true,
    outline: 'rgba(24,38,52,0.38)',
    lw: 1.0,
    seams: 3,
    bolts: true,
  });

  // roof slab with overhang
  metalBox(ctx, bx - 0.08, by - 0.06, z0 + bh, bw + 0.16, bd + 0.12, 0.09, '#FFFFFF', {
    lw: 0.8,
    outline: 'rgba(24,38,52,0.32)',
  });
  const roofZ = z0 + bh + 0.09;

  // upper glass control-room band
  glassY(ctx, bx + 0.12, bx + bw - 0.12, yF + 0.004, z0 + bh * 0.52, z0 + bh - 0.12, {
    cols: 4,
    rows: 1,
    frame: 'rgba(245,250,252,0.95)',
    tint: M.glass,
    dark: M.glassDeep,
  });
  // video wall visible behind the glass
  faceY(ctx, bx + 0.2, bx + bw * 0.68, yF + 0.009, z0 + bh * 0.58, z0 + bh - 0.18, '#12344C', {
    outline: 'rgba(255,255,255,0.4)',
    lw: 0.5,
  });
  const bars = [0.3, 0.52, 0.4, 0.7, 0.46, 0.62];
  for (let i = 0; i < bars.length; i++) {
    const bwBar = (bw * 0.48 - 0.12) / 9;
    const bxx = bx + 0.26 + i * bwBar * 1.15;
    faceY(ctx, bxx, bxx + bwBar * 0.8, yF + 0.013, z0 + bh * 0.63, z0 + bh * 0.63 + bars[i] * bh * 0.24, i % 2 === 0 ? M.ledAmber : M.ledBlue, { highlight: false });
  }
  // rack map block on the video wall
  faceY(ctx, bx + 0.78, bx + bw * 0.66, yF + 0.013, z0 + bh * 0.62, z0 + bh - 0.22, '#DDF6FF', { highlight: false });
  for (let rr = 0; rr < 2; rr++) {
    for (let cc = 0; cc < 3; cc++) {
      faceY(ctx, bx + 0.82 + cc * 0.09, bx + 0.88 + cc * 0.09, yF + 0.016, z0 + bh * 0.68 + rr * 0.1, z0 + bh * 0.74 + rr * 0.1, (rr + cc) % 2 === 0 ? M.ledGreen : M.fiber, { highlight: false });
    }
  }
  // second small screen
  faceY(ctx, bx + bw * 0.72, bx + bw - 0.18, yF + 0.009, z0 + bh * 0.62, z0 + bh - 0.2, '#1B4A66', { outline: 'rgba(255,255,255,0.35)', lw: 0.4 });
  faceY(ctx, bx + bw * 0.76, bx + bw - 0.24, yF + 0.012, z0 + bh * 0.68, z0 + bh * 0.74, M.ledGreen, { highlight: false });
  faceY(ctx, bx + bw * 0.76, bx + bw - 0.3, yF + 0.012, z0 + bh * 0.78, z0 + bh * 0.82, M.ledAmber, { highlight: false });
  // restore glass mullions over the screens
  for (let i = 0; i <= 4; i++) {
    lineY(ctx, bx + 0.12 + (i / 4) * (bw - 0.24), yF + 0.018, z0 + bh * 0.52, z0 + bh - 0.12, 'rgba(245,250,252,0.95)', 1.1);
  }

  // ground floor: accent stripe, door, meter panel
  faceY(ctx, bx + 0.04, bx + bw - 0.04, yF + 0.004, z0 + bh * 0.36, z0 + bh * 0.4, M.water, { highlight: false, lw: 0.4 });
  doorY(ctx, bx + 0.42, bx + 0.68, yF + 0.004, z0, z0 + 0.52, {
    color: '#DDE5EA',
    frame: '#8B99A3',
    window: true,
    label: 'EPMS',
  });
  // wall-mounted meter panel
  metalBox(ctx, bx + 0.82, yF - 0.02, z0 + 0.2, 0.3, 0.06, 0.38, '#DCE3E8', { lw: 0.5 });
  gauge(ctx, bx + 0.91, yF + 0.05, z0 + 0.42, 0.045, 0.62, M.steelLight);
  statusLed(ctx, bx + 1.02, yF + 0.052, z0 + 0.44, M.ledGreen, 1.5, true);
  statusLed(ctx, bx + 1.02, yF + 0.052, z0 + 0.36, M.ledAmber, 1.3, false);
  // cable conduits into the base
  pipe(ctx, [[bx + 0.2, yF + 0.02, 0.08], [bx + 0.2, yF + 0.02, z0 + 0.16], [bx + 0.3, yF + 0.02, z0 + 0.16]], M.steelDark, 0.022, { joints: true });
  pipe(ctx, [[bx + bw - 0.24, yF + 0.02, 0.08], [bx + bw - 0.24, yF + 0.02, z0 + 0.16], [bx + bw - 0.34, yF + 0.02, z0 + 0.16]], M.steelDark, 0.022, { joints: true });

  // side glass on +x face
  glassX(ctx, bx + bw + 0.004, by + 0.18, by + bd - 0.18, z0 + bh * 0.52, z0 + bh - 0.12, {
    cols: 2,
    rows: 1,
    frame: 'rgba(235,244,248,0.9)',
    tint: shade(M.glass, -0.08),
    dark: M.glassDeep,
  });
  ventX(ctx, bx + bw + 0.004, by + 0.22, by + bd - 0.22, z0 + 0.16, z0 + 0.42, {
    slats: 4,
    raised: false,
    frame: 'rgba(0,0,0,0)',
    dark: '#6F7C87',
    light: 'rgba(255,255,255,0.16)',
  });

  // roof HVAC unit
  metalBox(ctx, bx + 0.2, by + 0.2, roofZ, 0.46, 0.34, 0.16, '#E4E9EC', {
    top: '#FFFFFF',
    left: '#E8EDF0',
    right: '#C6D1D8',
    lw: 0.6,
    seams: 2,
  });
  drawFan(ctx, bx + 0.43, by + 0.37, roofZ + 0.165, 0.15, e.reduceMotion ? 0.4 : e.time * 0.7, {
    ring: '#FFFFFF', inner: '#D9F2F8', blades: '#77CEDF', lw: 0.8,
  });
  // antenna mast
  const mastX = bx + bw - 0.34;
  const mastY = by + 0.24;
  const mastH = tier >= 3 ? 0.95 : 0.62;
  line3(ctx, mastX, mastY, roofZ, mastX, mastY, roofZ + mastH, M.steelDark, 2.6);
  line3(ctx, mastX, mastY, roofZ, mastX, mastY, roofZ + mastH, M.steelLight, 1.4);
  line3(ctx, mastX - 0.12, mastY, roofZ + mastH * 0.72, mastX + 0.12, mastY, roofZ + mastH * 0.72, M.steelLight, 1.5);
  line3(ctx, mastX, mastY - 0.1, roofZ + mastH * 0.55, mastX, mastY + 0.1, roofZ + mastH * 0.55, M.steelLight, 1.5);
  beacon(ctx, mastX, mastY, roofZ + mastH + 0.04, tier >= 3 ? M.ledRed : M.ledBlue, e.time);

  // satellite dish at L2+
  if (tier >= 2) {
    const dp = project(bx + 0.36, by + 0.62, roofZ + 0.22);
    ctx.save();
    ctx.fillStyle = '#E9F0F4';
    ctx.strokeStyle = 'rgba(24,38,52,0.35)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(dp.x, dp.y - 14, 17, 10, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(dp.x - 2, dp.y - 15, 11, 6, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = M.fiber;
    ctx.beginPath();
    ctx.arc(dp.x + 3, dp.y - 10, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    line3(ctx, bx + 0.36, by + 0.62, roofZ, bx + 0.36, by + 0.62, roofZ + 0.2, M.steelDark, 2.0);
    // second roof unit
    metalBox(ctx, bx + 0.84, by + 0.24, roofZ, 0.36, 0.28, 0.13, '#E4E9EC', { lw: 0.55 });
  }
  roofPipe(ctx, [[bx + 0.66, by + 0.3, roofZ + 0.06], [bx + 0.84, by + 0.3, roofZ + 0.06]], M.steelDark, 0.02, false);

  drawBuildBits(e, ox + 0.25, oy + 1.55, 1.4, 0.1, 1.0);
  return 1.6;
};

/* ------------------------------------------------------------------ */
/* 6. Generator bank                                                  */
/* ------------------------------------------------------------------ */

export const drawGenerators: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy } = objRect(e);
  const tier = e.tier;
  const total = 12;
  const padW = total / 4;

  for (let i = 0; i < 4; i++) {
    const px = ox + i * padW;
    const cx = px + padW / 2;
    const cy = oy + 1.05;
    const active = tier >= 1 || i === 0;

    // concrete equipment pad for every bay
    concretePad(ctx, px + 0.2, oy + 0.28, padW - 0.4, 1.52, 0.02, {
      color: M.concrete,
      joints: 1,
      cut: 0.12,
      thickness: 0.06,
    });

    if (!active) {
      // planned generator bay ghost
      const pad = chamferPath(ctx, px + 0.34, oy + 0.42, padW - 0.68, 1.24, 0.035, 0.14);
      fillPoly(ctx, pad, 'rgba(255,255,255,0.18)');
      strokePoly(ctx, pad, alpha(M.safetyYellow, 0.65), 1 / e.zoom, true, [5 / e.zoom, 4 / e.zoom]);
      drawBox(ctx, px + 0.78, oy + 0.62, 0.035, padW - 1.56, 0.92, 0.42, M.safetyYellow, {
        top: alpha(M.safetyYellow, 0.06),
        left: alpha(M.safetyYellow, 0.05),
        right: alpha(M.safetyYellow, 0.03),
        outline: alpha(M.safetyYellow, 0.5),
        outlineWidth: 1 / e.zoom,
        dash: [4 / e.zoom, 4 / e.zoom],
        highlight: false,
      });
      if (e.zoom > 1.15) {
        const p = project(cx, cy, 0.5);
        worldChip(ctx, p.x, p.y, `G${i + 1} · planned`, { zoom: e.zoom, size: 8, bg: 'rgba(255,255,255,0.86)', color: C.muted });
      }
      continue;
    }

    if (tier === 0) {
      // one small 500 kW standby genset on the first pad
      const gx = cx - 0.8;
      const gy = cy - 0.43;
      const gw = 1.6;
      const gd = 0.86;
      const gh = 0.78;
      const z = 0.04;
      containerBox(ctx, gx, gy, z, gw, gd, gh, '#F2F1EC', {
        ribs: 6,
        accent: M.safetyYellow,
        shadow: true,
        outline: 'rgba(24,38,52,0.42)',
      });
      const yF = gy + gd;
      stripeBandY(ctx, gx + 0.03, gx + gw - 0.03, yF + 0.005, z + 0.04, z + 0.11, { stripes: 6, lw: 2.6 });
      ventY(ctx, gx + 0.12, gx + 0.72, yF + 0.006, z + 0.16, z + gh - 0.14, {
        slats: 6, raised: true, frame: M.steelDark, dark: '#3A444C', light: 'rgba(255,255,255,0.2)',
      });
      doorY(ctx, gx + 0.86, gx + gw - 0.12, yF + 0.004, z + 0.12, z + gh - 0.12, {
        color: '#E3E6E4', frame: '#8B99A3', window: true, label: 'G1',
      });
      faceY(ctx, gx + 0.16, gx + 0.42, yF + 0.008, z + gh - 0.28, z + gh - 0.17, '#173B52', { outline: 'rgba(255,255,255,0.35)', lw: 0.4 });
      faceY(ctx, gx + 0.2, gx + 0.3, yF + 0.011, z + gh - 0.25, z + gh - 0.2, M.ledGreen, { highlight: false });
      statusLed(ctx, gx + 0.5, yF + 0.012, z + gh - 0.22, M.ledAmber, 1.4, true);
      warningDiamond(ctx, gx + 0.62, yF + 0.012, z + 0.3, 4.8);
      // roof radiator + fan + exhaust
      metalBox(ctx, gx + 0.18, gy + 0.18, z + gh, gw * 0.46, gd * 0.5, 0.14, '#E6EAEB', {
        top: '#FFFFFF', left: '#E8ECEE', right: '#C6D0D5', lw: 0.65, seams: 2,
      });
      drawFan(ctx, gx + 0.46, gy + 0.4, z + gh + 0.145, 0.15, e.reduceMotion ? 0.5 : e.time * 1.2, {
        ring: '#FFFFFF', inner: '#E1F4FA', blades: '#83CEE0', lw: 0.8,
      });
      exhaustStack(ctx, gx + gw - 0.3, gy + 0.3, z + gh, 0.42, 0.08, M.steel);
      roofVent(ctx, gx + gw - 0.32, gy + gd - 0.24, z + gh, 0.06, 0.1, M.steel);
      beacon(ctx, gx + gw - 0.3, gy + 0.3, z + gh + 0.48, M.ledAmber, e.time);
      if (e.zoom > 1.05) {
        worldChip(ctx, project(cx, cy, 1.35).x, project(cx, cy, 1.35).y, '500 kW', { zoom: e.zoom, size: 8, bg: 'rgba(255,255,255,0.92)', color: C.inkSoft });
      }
      continue;
    }

    // 40 ft acoustic generator container (Cat 3516B class)
    const grow = Math.min(3, tier - 1);
    const gw = padW - 0.62;
    const gd = 1.18;
    const gh = 1.02 + grow * 0.04;
    const gx = cx - gw / 2;
    const gy = cy - gd / 2;
    const z = 0.04;
    const yF = gy + gd;
    containerBox(ctx, gx, gy, z, gw, gd, gh, '#F1F0EB', {
      ribs: 10,
      accent: M.safetyYellow,
      shadow: true,
      roofRibs: true,
      outline: 'rgba(24,38,52,0.42)',
    });
    // hazard base
    stripeBandY(ctx, gx + 0.04, gx + gw - 0.04, yF + 0.005, z + 0.04, z + 0.12, { stripes: 10, lw: 3 });
    // large louvered radiator intake
    ventY(ctx, gx + 0.14, gx + gw * 0.4, yF + 0.006, z + 0.18, z + gh - 0.16, {
      slats: 8, raised: true, frame: M.steelDark, dark: '#3A444C', light: 'rgba(255,255,255,0.2)',
    });
    // second louver bay
    ventY(ctx, gx + gw * 0.44, gx + gw * 0.66, yF + 0.006, z + 0.18, z + gh - 0.16, {
      slats: 8, raised: true, frame: M.steelDark, dark: '#3A444C', light: 'rgba(255,255,255,0.2)',
    });
    // personnel / control door
    doorY(ctx, gx + gw * 0.7, gx + gw - 0.12, yF + 0.004, z + 0.12, z + gh - 0.12, {
      color: '#E3E6E4', frame: '#8B99A3', window: true, label: `G${i + 1}`,
    });
    // control display above the left vent
    faceY(ctx, gx + 0.18, gx + 0.44, yF + 0.008, z + gh - 0.3, z + gh - 0.18, '#173B52', { outline: 'rgba(255,255,255,0.35)', lw: 0.4 });
    faceY(ctx, gx + 0.22, gx + 0.32, yF + 0.011, z + gh - 0.27, z + gh - 0.21, M.ledGreen, { highlight: false });
    faceY(ctx, gx + 0.35, gx + 0.41, yF + 0.011, z + gh - 0.27, z + gh - 0.21, M.ledAmber, { highlight: false });
    statusLed(ctx, gx + 0.52, yF + 0.012, z + gh - 0.24, M.ledGreen, 1.5, true);
    statusLed(ctx, gx + 0.6, yF + 0.012, z + gh - 0.24, M.ledAmber, 1.3, false);
    warningDiamond(ctx, gx + gw * 0.55, yF + 0.012, z + 0.32, 5.0);
    // +x side: radiator bank and vent
    radiatorX(ctx, gx + gw + 0.004, gy + 0.12, gy + gd * 0.56, z + 0.2, z + gh - 0.16, {
      fins: 5, color: shade(M.steel, -0.05), header: M.steelDark,
    });
    ventX(ctx, gx + gw + 0.004, gy + gd * 0.62, gy + gd - 0.14, z + 0.2, z + gh - 0.2, {
      slats: 5, raised: false, frame: 'rgba(0,0,0,0)', dark: '#3A444C', light: 'rgba(255,255,255,0.16)',
    });
    // roof slab
    const roofZ = z + gh;
    metalBox(ctx, gx + 0.08, gy + 0.08, roofZ, gw - 0.16, gd - 0.16, 0.06, '#FFFFFF', { lw: 0.7 });
    const roofTop = roofZ + 0.06;
    // roof radiator housing with twin fans
    metalBox(ctx, gx + 0.2, gy + 0.2, roofTop, gw * 0.46, gd * 0.5, 0.16 + grow * 0.03, '#E6EAEB', {
      top: '#FFFFFF', left: '#E8ECEE', right: '#C6D0D5', lw: 0.7, seams: 3,
    });
    const fanZ = roofTop + 0.17 + grow * 0.03;
    const fanAngle = e.reduceMotion ? 0.4 + i : e.time * (0.75 + i * 0.07) + i * 0.7;
    drawFan(ctx, gx + 0.42, gy + 0.44, fanZ, 0.15, fanAngle, { ring: '#FFFFFF', inner: '#E1F4FA', blades: '#83CEE0', lw: 0.8 });
    drawFan(ctx, gx + gw * 0.5, gy + 0.44, fanZ, 0.15, fanAngle + 1.2, { ring: '#FFFFFF', inner: '#E1F4FA', blades: '#83CEE0', lw: 0.8 });
    // exhaust stack(s)
    const stacks = tier >= 3 ? 2 : 1;
    for (let s = 0; s < stacks; s++) {
      const sx = gx + gw - 0.32 - s * 0.24;
      const sy = gy + 0.34;
      const sh = 0.42 + grow * 0.1 + (tier >= 4 ? 0.22 : 0);
      exhaustStack(ctx, sx, sy, roofTop, sh, 0.085, M.steel);
      if (!e.reduceMotion) {
        const sp = project(sx, sy, roofTop + sh + 0.1 + 0.06 * Math.sin(e.time * 1.3 + i + s));
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // roof day tank with yellow band
    const dtX = gx + gw - 0.3;
    const dtY = gy + gd - 0.28;
    drawCylinder(ctx, dtX, dtY, roofTop, 0.11, 0.28, '#F4F0E4', {
      segments: 10, topColor: '#FFFFFF', outline: 'rgba(40,46,50,0.35)', lw: 0.6, highlight: false,
      bandColor: alpha(M.safetyYellow, 0.95), bandZ: [roofTop + 0.1, roofTop + 0.17],
    });
    pipe(ctx, [[dtX, dtY, roofTop + 0.14], [dtX, gy + 0.5, roofTop + 0.14]], M.safetyYellowDeep, 0.018, { joints: false });
    roofVent(ctx, gx + 0.3, gy + gd - 0.25, roofTop, 0.06, 0.1, M.steel);
    beacon(ctx, gx + gw - 0.32, gy + 0.34, roofTop + 0.42 + grow * 0.1 + (tier >= 4 ? 0.22 : 0) + 0.06, M.ledAmber, e.time);
  }

  drawBuildBits(e, ox + 0.2, oy + 1.8, total - 0.4, 0.1, 1.4);
  return tier === 0 ? 1.25 : 1.85;
};

/* ------------------------------------------------------------------ */
/* 7. Fuel farm                                                       */
/* ------------------------------------------------------------------ */

export const drawFuelFarm: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy } = objRect(e);
  const tier = e.tier;
  const tankCount = tier === 0 ? 1 : tier === 1 ? 2 : 3;
  const txList = tankCount === 1 ? [ox + 2.35] : tankCount === 2 ? [ox + 1.55, ox + 3.0] : [ox + 1.2, ox + 2.55, ox + 3.9];
  const ty = oy + 0.86;
  const radius = tier === 0 ? 0.34 : 0.4;
  const height = tier === 0 ? 0.85 : tier === 1 ? 1.1 : tier === 2 ? 1.25 : 1.4;

  // concrete pad
  concretePad(ctx, ox + 0.15, oy + 0.22, 4.7, 1.58, 0.02, {
    color: M.concreteLight,
    joints: 4,
    cut: 0.14,
    thickness: 0.06,
  });

  // containment bund: back and side walls first
  const bundH = 0.2;
  metalBox(ctx, ox + 0.25, oy + 0.3, 0.03, 4.5, 0.1, bundH, M.concrete, { lw: 0.65, outline: 'rgba(40,46,50,0.3)' });
  metalBox(ctx, ox + 0.25, oy + 0.4, 0.03, 0.1, 1.15, bundH, M.concrete, { lw: 0.65, outline: 'rgba(40,46,50,0.3)' });
  metalBox(ctx, ox + 4.65, oy + 0.4, 0.03, 0.1, 1.15, bundH, M.concrete, { lw: 0.65, outline: 'rgba(40,46,50,0.3)' });
  faceTop(ctx, ox + 0.35, oy + 0.4, 0.035, 4.3, 1.15, shade(M.concrete, -0.05), { sheen: false });

  // tanks
  for (let i = 0; i < txList.length; i++) {
    fuelTank(ctx, txList[i], ty, 0.05, radius, height, i);
  }

  // front bund wall
  metalBox(ctx, ox + 0.25, oy + 1.55, 0.03, 4.5, 0.1, bundH, M.concrete, { lw: 0.65, outline: 'rgba(40,46,50,0.3)' });
  stripeBandY(ctx, ox + 0.3, ox + 4.7, oy + 1.65, 0.08, 0.16, { stripes: 16, lw: 2.6 });

  // yellow pipe manifold and valves
  const py = oy + 1.42;
  pipe(ctx, [[txList[0], py, 0.16], [ox + 4.45, py, 0.16], [ox + 4.6, oy + 1.1, 0.24], [ox + 4.6, oy + 0.7, 0.24]], M.safetyYellow, 0.035, { joints: true });
  for (const tx of txList) {
    pipe(ctx, [[tx, ty + radius * 0.72, 0.16], [tx, py, 0.16]], M.safetyYellowDeep, 0.028, { joints: false });
    // valve body and handwheel
    metalBox(ctx, tx - 0.06, py - 0.05, 0.16, 0.12, 0.12, 0.12, M.safetyOrange, { lw: 0.5 });
    const vp = project(tx, py, 0.31);
    ctx.save();
    ctx.strokeStyle = M.safetyYellowDeep;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(vp.x, vp.y, 6, 3.2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = M.safetyYellow;
    ctx.beginPath();
    ctx.arc(vp.x, vp.y, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // polishing / pump skid at L2+
  if (tier >= 2) {
    const sx = ox + 0.3;
    const sy = oy + 0.38;
    const sw = 0.46;
    const sd = 0.42;
    metalBox(ctx, sx, sy, 0.05, sw, sd, 0.48, '#E8ECEF', {
      top: '#FFFFFF', left: '#EEF2F4', right: '#C8D2D9', shadow: true, outline: 'rgba(24,38,52,0.4)', lw: 0.8, seams: 2,
    });
    const syF = sy + sd;
    stripeBandY(ctx, sx + 0.03, sx + sw - 0.03, syF + 0.004, 0.09, 0.15, { stripes: 4, lw: 2.4 });
    faceY(ctx, sx + 0.06, sx + 0.26, syF + 0.008, 0.24, 0.42, '#173B52', { outline: 'rgba(255,255,255,0.35)', lw: 0.4 });
    faceY(ctx, sx + 0.09, sx + 0.19, syF + 0.011, 0.3, 0.36, M.ledGreen, { highlight: false });
    gauge(ctx, sx + 0.36, syF + 0.012, 0.36, 0.045, 0.6, M.steelLight);
    drawCylinder(ctx, sx + 0.2, sy + 0.2, 0.53, 0.1, 0.16, M.steel, { segments: 10, topColor: M.steelLight, outline: 'rgba(24,38,52,0.4)', lw: 0.6, highlight: false });
    pipe(ctx, [[sx + 0.2, sy + 0.2, 0.62], [sx + 0.2, sy + 0.2, 0.72], [sx + sw + 0.1, sy + 0.2, 0.72], [sx + sw + 0.1, sy + 0.2, 0.3]], M.safetyYellow, 0.022, { joints: true });
  }

  // hazard diamond and bollards
  warningDiamond(ctx, ox + 0.55, oy + 1.66, 0.24, 6.2);
  for (const bx of [ox + 0.38, ox + 4.62]) {
    metalBox(ctx, bx, oy + 1.7, 0.04, 0.08, 0.08, 0.3, M.safetyYellow, { lw: 0.5, outline: 'rgba(40,46,50,0.4)' });
    faceY(ctx, bx + 0.005, bx + 0.075, oy + 1.784, 0.14, 0.2, '#2B3238', { highlight: false });
  }

  drawBuildBits(e, ox + 0.25, oy + 1.6, 4.5, 0.1, 1.3);
  return 1.85;
};

/* ------------------------------------------------------------------ */
/* 8. BESS                                                            */
/* ------------------------------------------------------------------ */

export const drawBess: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  if (!e.built) return drawGhost(e, C.mintDeep, 0.75, 'BESS · 20 MWh');
  const { ox, oy } = objRect(e);
  const tier = e.tier;

  concretePad(ctx, ox + 0.12, oy + 0.22, 4.76, 1.58, 0.02, {
    color: M.concreteLight,
    joints: 4,
    cut: 0.14,
    thickness: 0.06,
  });

  const count = 5;
  const bw = 0.78;
  const bd = 1.12;
  const gap = 0.12;
  const h = tier >= 2 ? 1.12 : 0.95;
  for (let i = 0; i < count; i++) {
    const x = ox + 0.28 + i * (bw + gap);
    bessContainer(ctx, x, oy + 0.38, 0.05, bw, bd, h, i, e.time, e.reduceMotion);
  }

  // inverter skid along the front at L2+
  if (tier >= 2) {
    const sx = ox + 0.3;
    const sy = oy + 1.56;
    metalBox(ctx, sx, sy, 0.04, 4.4, 0.2, 0.26, '#E8ECEF', {
      top: '#FFFFFF', left: '#EEF2F4', right: '#C8D2D9', shadow: true, outline: 'rgba(24,38,52,0.4)', lw: 0.75, seams: 5,
    });
    for (let i = 0; i < 5; i++) {
      const ix = sx + 0.2 + i * 0.86;
      ventY(ctx, ix, ix + 0.36, sy + 0.204, 0.1, 0.22, {
        slats: 3, raised: false, frame: 'rgba(0,0,0,0)', dark: '#6F7C87', light: 'rgba(255,255,255,0.22)',
      });
      statusLed(ctx, ix + 0.48, sy + 0.208, 0.17, M.ledGreen, 1.4, true);
    }
    for (let i = 0; i < count; i++) {
      const cx = ox + 0.28 + i * (bw + gap) + bw * 0.5;
      pipe(ctx, [[cx, oy + 1.5, 0.12], [cx, sy + 0.02, 0.12]], M.cable, 0.02, { joints: false });
    }
  }

  drawBuildBits(e, ox + 0.2, oy + 1.75, 4.6, 0.1, 1.2);
  return tier >= 2 ? 1.65 : 1.5;
};

/* ------------------------------------------------------------------ */
/* 9. UPS & battery farm                                              */
/* ------------------------------------------------------------------ */

export const drawUpsFarm: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  const { ox, oy, w } = objRect(e);
  const tier = e.tier;

  concretePad(ctx, ox + 0.12, oy + 0.22, 3.76, 1.58, 0.02, {
    color: M.concreteLight,
    joints: 3,
    cut: 0.14,
    thickness: 0.06,
  });

  const cabCount = tier === 0 ? 1 : tier === 1 ? 2 : tier === 2 ? 4 : tier === 3 ? 6 : 8;
  const totalW = w - 0.35;

  if (tier <= 1) {
    // single row: UPS cabinets on the left, battery racks on the right
    const n = cabCount;
    const batN = tier === 0 ? 1 : 2;
    for (let i = 0; i < n; i++) {
      upsCabinet(ctx, ox + 0.3 + i * 0.62, oy + 0.38, 0.05, 0.52, 0.85, 1.22, e.time, e.reduceMotion, i);
    }
    for (let i = 0; i < batN; i++) {
      batteryRack(ctx, ox + 1.75 + i * 0.6, oy + 0.48, 0.05, 0.5, 0.72, 0.95, e.time, e.reduceMotion, i + 4);
    }
    // overhead copper busbar with drops
    pipe(ctx, [[ox + 0.3, oy + 0.42, 1.5], [ox + 3.55, oy + 0.42, 1.5]], M.copper, 0.028, { joints: true });
    for (let i = 0; i < n; i++) {
      const bx = ox + 0.3 + i * 0.62 + 0.26;
      pipe(ctx, [[bx, oy + 0.42, 1.5], [bx, oy + 0.42, 0.05 + 1.22 + 0.06]], M.copper, 0.02, { joints: false });
    }
    pipe(ctx, [[ox + 0.4, oy + 1.62, 0.16], [ox + 3.5, oy + 1.62, 0.16]], M.copper, 0.022, { joints: true });
    drawBuildBits(e, ox + 0.2, oy + 1.65, w - 0.4, 0.1, 1.2);
    return 1.6;
  }

  // L2+: back row of 4 UPS cabinets, front row of batteries / extra UPS
  const step = totalW / 4;
  const cw = 0.48;
  const cd = 0.72;
  for (let i = 0; i < 4; i++) {
    upsCabinet(ctx, ox + 0.25 + i * step + (step - cw) / 2, oy + 0.28, 0.05, cw, cd, 1.28, e.time, e.reduceMotion, i);
  }
  const frontCount = tier === 3 ? 2 : tier >= 4 ? 4 : 0;
  for (let i = 0; i < 4; i++) {
    if (i < frontCount) {
      upsCabinet(ctx, ox + 0.25 + i * step + (step - cw) / 2, oy + 1.12, 0.05, cw, 0.58, 0.92, e.time, e.reduceMotion, i + 11);
    } else {
      batteryRack(ctx, ox + 0.25 + i * step + (step - 0.46) / 2, oy + 1.16, 0.05, 0.46, 0.54, 0.78, e.time, e.reduceMotion, i + 7);
    }
  }
  // overhead copper busbar and drops
  pipe(ctx, [[ox + 0.25, oy + 0.32, 1.62], [ox + w - 0.2, oy + 0.32, 1.62]], M.copper, 0.03, { joints: true });
  for (let i = 0; i < 4; i++) {
    const bx = ox + 0.25 + i * step + step / 2;
    pipe(ctx, [[bx, oy + 0.32, 1.62], [bx, oy + 0.32, 0.05 + 1.28 + 0.06]], M.copper, 0.02, { joints: false });
  }
  pipe(ctx, [[ox + 0.3, oy + 1.78, 0.16], [ox + w - 0.3, oy + 1.78, 0.16]], M.copper, 0.024, { joints: true });
  // support posts
  for (const px of [ox + 0.25, ox + w - 0.25]) {
    line3(ctx, px, oy + 0.32, 0.05, px, oy + 0.32, 1.62, M.steelDark, 1.8);
  }
  drawBuildBits(e, ox + 0.2, oy + 1.86, w - 0.4, 0.1, 1.3);
  return 1.7;
};

/* ------------------------------------------------------------------ */
/* 10. 800 VDC station                                                */
/* ------------------------------------------------------------------ */

export const drawVdc800: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  if (!e.built) return drawGhost(e, C.amber, 0.75, '800 VDC · planned');
  const { ox, oy, w } = objRect(e);
  const tier = e.tier;

  concretePad(ctx, ox + 0.12, oy + 0.22, 3.76, 1.58, 0.02, {
    color: M.concreteLight,
    joints: 3,
    cut: 0.14,
    thickness: 0.06,
  });

  const count = tier >= 2 ? 4 : tier >= 1 ? 3 : 1;
  const startX = ox + 0.3;
  const step = 0.66;
  const cw = 0.56;
  const cd = 0.88;
  const ch = 1.3;
  for (let i = 0; i < count; i++) {
    vdcCabinet(ctx, startX + i * step, oy + 0.4, 0.05, cw, cd, ch, e.time, e.reduceMotion, i);
  }
  // planned cabinet outlines for empty slots
  for (let i = count; i < 4; i++) {
    const gx = startX + i * step;
    drawBox(ctx, gx, oy + 0.4, 0.05, cw, cd, ch, M.safetyOrange, {
      top: alpha(M.safetyOrange, 0.05),
      left: alpha(M.safetyOrange, 0.04),
      right: alpha(M.safetyOrange, 0.03),
      outline: alpha(M.safetyOrange, 0.4),
      outlineWidth: 1 / e.zoom,
      dash: [4 / e.zoom, 4 / e.zoom],
      highlight: false,
    });
  }

  // sidecar rectifier skids
  const sidecarCount = tier >= 2 ? 1 : 2;
  const sidecarX = tier >= 2 ? ox + 2.98 : ox + 2.45;
  for (let i = 0; i < sidecarCount; i++) {
    const sx = sidecarX + i * 0.5;
    const sy = oy + 0.42;
    const sw = 0.44;
    const sd = 0.84;
    const sh = 0.96;
    metalBox(ctx, sx, sy, 0.05, sw, sd, sh, '#E8ECEF', {
      top: '#FFFFFF', left: '#EEF2F4', right: '#C8D2D9', shadow: true, outline: 'rgba(24,38,52,0.4)', lw: 0.8, seams: 2,
    });
    const syF = sy + sd;
    faceY(ctx, sx + 0.04, sx + 0.12, syF + 0.005, 0.16, 0.05 + sh - 0.14, M.water, { highlight: false, lw: 0.4 });
    faceY(ctx, sx + sw - 0.12, sx + sw - 0.04, syF + 0.005, 0.16, 0.05 + sh - 0.14, M.safetyOrange, { highlight: false, lw: 0.4 });
    faceY(ctx, sx + 0.16, sx + sw - 0.16, syF + 0.007, 0.5, 0.78, '#173B52', { outline: 'rgba(255,255,255,0.35)', lw: 0.4 });
    faceY(ctx, sx + 0.2, sx + 0.3, syF + 0.01, 0.58, 0.7, M.safetyOrange, { highlight: false });
    ventY(ctx, sx + 0.1, sx + sw - 0.1, syF + 0.007, 0.14, 0.36, { slats: 4, raised: false, frame: 'rgba(0,0,0,0)', dark: '#6F7C87', light: 'rgba(255,255,255,0.2)' });
    statusLed(ctx, sx + sw * 0.5, syF + 0.012, 0.86, M.ledGreen, 1.4, true);
    roofVent(ctx, sx + sw * 0.5, sy + sd * 0.5, 0.05 + sh, 0.055, 0.1, M.steel);
  }

  // overhead orange DC busway heading toward the halls
  const busZ = 1.8;
  const busY = oy + 0.56;
  pipe(ctx, [[ox + 0.15, busY, busZ], [ox + w - 0.15, busY, busZ]], M.safetyOrange, 0.055, { joints: true });
  // blue AC feed pipe
  pipe(ctx, [[ox + 0.15, oy + 0.34, 1.56], [ox + 2.3, oy + 0.34, 1.56]], M.water, 0.035, { joints: true });
  // support posts and drops
  for (const px of [ox + 0.2, ox + 1.9, ox + w - 0.2]) {
    line3(ctx, px, busY, 0.05, px, busY, busZ, M.steelDark, 2.0);
  }
  for (let i = 0; i < count; i++) {
    const cx = startX + i * step + cw * 0.5;
    pipe(ctx, [[cx, busY, busZ], [cx, oy + 0.4 + cd * 0.5, 0.05 + ch + 0.06]], M.safetyOrange, 0.024, { joints: false });
    pipe(ctx, [[cx, oy + 0.34, 1.56], [cx, oy + 0.4 + cd * 0.5, 0.05 + ch + 0.06]], M.water, 0.02, { joints: false });
  }

  drawBuildBits(e, ox + 0.2, oy + 1.68, w - 0.4, 0.1, 1.3);
  return 1.95;
};

/* ------------------------------------------------------------------ */
/* 11. Network fabric core                                            */
/* ------------------------------------------------------------------ */

export const drawFabricCore: ObjectDrawFn = (e) => {
  const ctx = e.ctx;
  if (!e.built) return drawGhost(e, C.indigo, 0.75, 'Fabric core · planned');
  const { ox, oy, w } = objRect(e);
  const tier = e.tier;

  concretePad(ctx, ox + 0.12, oy + 0.22, 3.76, 1.58, 0.02, {
    color: M.concreteLight,
    joints: 3,
    cut: 0.14,
    thickness: 0.06,
  });

  const count = [1, 2, 4, 5, 8][Math.min(4, tier)];
  const cw = 0.48;
  const cd = 0.7;
  const ch = 1.25;
  const totalW = w - 0.35;
  const step = totalW / 4;
  const rows = count <= 4 ? 1 : 2;
  const perRow = Math.min(4, count);
  for (let r = 0; r < rows; r++) {
    const n = r === 0 ? perRow : count - perRow;
    for (let i = 0; i < n; i++) {
      const x = ox + 0.22 + i * step + (step - cw) / 2;
      const y = oy + 0.34 + r * 0.82;
      const h = ch - r * 0.22;
      fabricRack(ctx, x, y, 0.05, cw, cd, h, e.time, e.reduceMotion, i + r * 4);
    }
  }

  // overhead fiber trays
  const trayZ = 0.05 + ch + 0.12;
  cableTray(ctx, ox + 0.2, oy + 0.56, trayZ, ox + w - 0.2, oy + 0.56, trayZ, {
    color: M.steelDark,
    width: 0.16,
    cables: [M.fiberMagenta, M.fiber, M.coolant],
  });
  if (rows === 2) {
    cableTray(ctx, ox + 0.2, oy + 1.38, trayZ - 0.22, ox + w - 0.2, oy + 1.38, trayZ - 0.22, {
      color: M.steelDark,
      width: 0.16,
      cables: [M.fiber, M.fiberMagenta, M.coolant],
    });
  }
  // main fiber tray leaving toward the halls
  cableTray(ctx, ox + 0.2, oy + 0.56, trayZ, ox - 0.95, oy + 0.72, trayZ + 0.2, {
    color: M.steelDark,
    width: 0.18,
    cables: [M.fiberMagenta, M.fiber, M.coolant],
  });
  // support posts
  for (const px of [ox + 0.2, ox + w - 0.2]) {
    line3(ctx, px, oy + 0.56, 0.05, px, oy + 0.56, trayZ, M.steelDark, 2.0);
  }

  drawBuildBits(e, ox + 0.2, oy + 1.76, w - 0.4, 0.1, 1.3);
  return 1.65;
};

export const POWER_DRAWERS: Record<string, ObjectDrawFn> = {
  'utility-feed': drawUtilityFeed,
  'main-substation': drawMainSubstation,
  'mv-switchgear': drawMvSwitchgear,
  'unit-transformers': drawUnitTransformers,
  'epms': drawEpms,
  generators: drawGenerators,
  'fuel-farm': drawFuelFarm,
  bess: drawBess,
  'ups-farm': drawUpsFarm,
  'vdc-800': drawVdc800,
  'fabric-core': drawFabricCore,
};
