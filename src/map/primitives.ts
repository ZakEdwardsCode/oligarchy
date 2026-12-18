/* Isometric vector primitives shared by every map sprite. All coordinates are map tiles (x, y) and tile-height units (z). */

import { project, HEIGHT_UNIT, type Vec2 } from './projection';
import { C, shade, alpha, mix } from './palette';

export type P3 = [number, number, number];

export function p3(x: number, y: number, z = 0): Vec2 {
  return project(x, y, z);
}

export function pts3(points: P3[]): Vec2[] {
  return points.map(([x, y, z]) => project(x, y, z));
}

export function tracePoly(ctx: CanvasRenderingContext2D, pts: Vec2[], close = true): void {
  if (!pts.length) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  if (close) ctx.closePath();
}

export function fillPoly(ctx: CanvasRenderingContext2D, pts: Vec2[], fill: string | CanvasGradient): void {
  tracePoly(ctx, pts);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function strokePoly(
  ctx: CanvasRenderingContext2D,
  pts: Vec2[],
  stroke: string,
  lw = 1.2,
  close = true,
  dash?: number[],
): void {
  tracePoly(ctx, pts, close);
  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.stroke();
  ctx.restore();
}

export function drawPoly3(
  ctx: CanvasRenderingContext2D,
  points: P3[],
  fill: string,
  stroke?: string,
  lw = 1,
): void {
  const pts = pts3(points);
  fillPoly(ctx, pts, fill);
  if (stroke) strokePoly(ctx, pts, stroke, lw);
}

/** Ground-plane rectangle (z constant). */
export function groundQuad(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  z: number,
  fill: string,
  stroke?: string,
  lw = 1,
): void {
  drawPoly3(
    ctx,
    [
      [x0, y0, z],
      [x1, y0, z],
      [x1, y1, z],
      [x0, y1, z],
    ],
    fill,
    stroke,
    lw,
  );
}

/** Rectangle on a constant-y vertical face. */
export function quadY(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  z0: number,
  z1: number,
  fill: string,
  stroke?: string,
  lw = 1,
): void {
  if (x1 <= x0 || z1 <= z0) return;
  drawPoly3(
    ctx,
    [
      [x0, y, z0],
      [x1, y, z0],
      [x1, y, z1],
      [x0, y, z1],
    ],
    fill,
    stroke,
    lw,
  );
}

/** Rectangle on a constant-x vertical face. */
export function quadX(
  ctx: CanvasRenderingContext2D,
  x: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  fill: string,
  stroke?: string,
  lw = 1,
): void {
  if (y1 <= y0 || z1 <= z0) return;
  drawPoly3(
    ctx,
    [
      [x, y0, z0],
      [x, y1, z0],
      [x, y1, z1],
      [x, y0, z1],
    ],
    fill,
    stroke,
    lw,
  );
}

export function line3(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  color: string,
  lw = 1.5,
  dash?: number[],
): void {
  const a = project(x0, y0, z0);
  const b = project(x1, y1, z1);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();
}

export interface BoxOptions {
  /** Custom top / front-left (+y) / front-right (+x) faces. */
  top?: string;
  left?: string;
  right?: string;
  /** Draw a subtle warm highlight on top-left edges. */
  highlight?: boolean;
  outline?: string;
  outlineWidth?: number;
  /** Corner radius rounding hint is cosmetic: draws inner bevel lines. */
  bevel?: number;
  alpha?: number;
  shadow?: boolean;
  dash?: number[];
}

/**
 * Core three-tone iso box. +y face is the mid (lit) face, +x face is the shaded face, top is lightest.
 * The same shading direction is used for every sprite in the scene.
 */
export function drawBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  color: string,
  opts: BoxOptions = {},
): void {
  if (w <= 0 || d <= 0 || h <= 0) return;
  const topC = opts.top ?? shade(color, 0.18);
  const leftC = opts.left ?? shade(color, -0.02);
  const rightC = opts.right ?? shade(color, -0.17);
  const outline = opts.outline ?? C.edge;
  const lw = opts.outlineWidth ?? 0.9;

  ctx.save();
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;

  if (opts.shadow) {
    const sh = pts3([
      [x + 0.12, y + d, z],
      [x + w + 0.14, y + d, z],
      [x + w + 0.22, y + d + 0.16, z],
      [x + 0.2, y + d + 0.16, z],
    ]);
    fillPoly(ctx, sh, C.shadow);
  }

  const p = pts3([
    [x, y, z],
    [x + w, y, z],
    [x + w, y + d, z],
    [x, y + d, z],
  ]);
  const pt = pts3([
    [x, y, z + h],
    [x + w, y, z + h],
    [x + w, y + d, z + h],
    [x, y + d, z + h],
  ]);

  // front-left face (+y plane)
  const faceA = [p[3], p[2], pt[2], pt[3]];
  // front-right face (+x plane)
  const faceB = [p[2], p[1], pt[1], pt[2]];

  fillPoly(ctx, faceA, leftC);
  fillPoly(ctx, faceB, rightC);
  fillPoly(ctx, pt, topC);

  if (opts.dash) {
    strokePoly(ctx, faceA, outline, lw, true, opts.dash);
    strokePoly(ctx, faceB, outline, lw, true, opts.dash);
    strokePoly(ctx, pt, outline, lw, true, opts.dash);
  } else {
    // subtle seams, never heavy black outlines
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt[0].x, pt[0].y);
    ctx.lineTo(pt[1].x, pt[1].y);
    ctx.lineTo(pt[2].x, pt[2].y);
    ctx.lineTo(pt[3].x, pt[3].y);
    ctx.lineTo(pt[0].x, pt[0].y);
    ctx.lineTo(p[0].x, p[0].y);
    ctx.moveTo(pt[3].x, pt[3].y);
    ctx.lineTo(p[3].x, p[3].y);
    ctx.lineTo(p[2].x, p[2].y);
    ctx.moveTo(pt[2].x, pt[2].y);
    ctx.lineTo(p[2].x, p[2].y);
    ctx.lineTo(p[1].x, p[1].y);
    ctx.moveTo(pt[1].x, pt[1].y);
    ctx.lineTo(p[1].x, p[1].y);
    ctx.stroke();
  }

  if (opts.highlight !== false) {
    ctx.strokeStyle = 'rgba(255,255,255,0.62)';
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p[3].x, p[3].y);
    ctx.lineTo(pt[3].x, pt[3].y);
    ctx.lineTo(pt[2].x, pt[2].y);
    ctx.stroke();
  }
  ctx.restore();
}

/** Small iso roof prop / cap slab. */
export function drawCap(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  color: string,
  opts: BoxOptions = {},
): void {
  drawBox(ctx, x, y, z, w, d, h, color, { ...opts, highlight: true });
}

export interface CylinderOptions {
  segments?: number;
  topColor?: string;
  outline?: string;
  lw?: number;
  outlineWidth?: number;
  alpha?: number;
  highlight?: boolean;
  bandColor?: string;
  bandZ?: number[];
}

/** Vertical cylinder built from shaded side quads and a light top cap. */
export function drawCylinder(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  z: number,
  radius: number,
  height: number,
  color: string,
  opts: CylinderOptions = {},
): void {
  const seg = opts.segments ?? 20;
  const outline = opts.outline ?? C.edge;
  const lw = opts.lw ?? opts.outlineWidth ?? 0.9;
  const ring: Array<{ wx: number; wy: number; top: Vec2; bot: Vec2; nx: number; ny: number }> = [];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    const nx = Math.cos(a);
    const ny = Math.sin(a);
    const wx = cx + nx * radius;
    const wy = cy + ny * radius;
    ring.push({
      wx,
      wy,
      nx,
      ny,
      top: project(wx, wy, z + height),
      bot: project(wx, wy, z),
    });
  }
  ctx.save();
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;

  const quads: Array<{ depth: number; i: number; shadeAmt: number }> = [];
  for (let i = 0; i < seg; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % seg];
    const nx = (a.nx + b.nx) / 2;
    const ny = (a.ny + b.ny) / 2;
    // viewer sits toward +x,+y; skip fully back-facing quads
    if (nx + ny < -0.55) continue;
    // light comes from -x: -x-facing sides lighter, +x-facing darker
    const light = 0.52 + 0.34 * -nx + 0.14 * -ny;
    quads.push({ depth: (a.wx + a.wy + b.wx + b.wy) / 2, i, shadeAmt: (light - 0.56) * 0.45 });
  }
  quads.sort((q1, q2) => q1.depth - q2.depth);
  for (const q of quads) {
    const a = ring[q.i];
    const b = ring[(q.i + 1) % seg];
    const c = shade(color, q.shadeAmt);
    fillPoly(ctx, [a.bot, b.bot, b.top, a.top], c);
    ctx.strokeStyle = c;
    ctx.lineWidth = 0.6;
    ctx.stroke();
  }

  if (opts.bandColor) {
    const zs = opts.bandZ ?? [z + height * 0.38, z + height * 0.56];
    const bands: Vec2[] = [];
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      if (nx + ny < -0.35) continue;
      bands.push(project(cx + nx * radius, cy + ny * radius, zs[1]));
    }
    if (bands.length > 2) {
      const lower = bands.map((_, idx) => {
        const i = idx;
        return i;
      });
      void lower;
      const ptsLow = bands.map((p) => ({ x: p.x, y: p.y + (zs[1] - zs[0]) * HEIGHT_UNIT }));
      ctx.save();
      ctx.globalAlpha = (opts.alpha ?? 1) * 0.82;
      // build a contiguous front band strip from sampled angles
      const strip: Vec2[] = [];
      const angles: number[] = [];
      for (let i = 0; i <= 10; i++) {
        const a = -Math.PI * 0.25 + (i / 10) * Math.PI * 1.5;
        const nx = Math.cos(a);
        const ny = Math.sin(a);
        angles.push(a);
        strip.push(project(cx + nx * (radius + 0.005), cy + ny * (radius + 0.005), zs[1]));
      }
      for (let i = angles.length - 1; i >= 0; i--) {
        const a = angles[i];
        strip.push(project(cx + Math.cos(a) * (radius + 0.005), cy + Math.sin(a) * (radius + 0.005), zs[0]));
      }
      fillPoly(ctx, strip, opts.bandColor);
      ctx.restore();
      void ptsLow;
    }
  }

  // top cap
  const topPts = ring.map((r) => r.top);
  fillPoly(ctx, topPts, opts.topColor ?? shade(color, 0.2));
  strokePoly(ctx, topPts, outline, lw);
  if (opts.highlight !== false) {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = lw;
    ctx.beginPath();
    const start = Math.floor(seg * 0.52);
    const end = Math.floor(seg * 0.92);
    for (let i = start; i <= end; i++) {
      const p = ring[i % seg].top;
      if (i === start) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
  // base contact line
  ctx.strokeStyle = alpha('#34546A', 0.16);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  const frontStart = Math.floor(seg * 0.05);
  for (let i = 0; i <= seg * 0.42; i++) {
    const p = ring[(frontStart + i) % seg].bot;
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.restore();
}

/** Horizontal cylinder along the +x axis, between x0 and x1, centered at (cy, cz) with radius in tiles. */
export function drawHorizontalCylinder(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  cy: number,
  cz: number,
  radius: number,
  color: string,
  opts: { segments?: number; outline?: string; lw?: number; capColor?: string } = {},
): void {
  const seg = opts.segments ?? 14;
  const outline = opts.outline ?? C.edge;
  const lw = opts.lw ?? 0.9;
  const ring: Array<{ y: number; z: number; ny: number; nz: number; a: Vec2; b: Vec2 }> = [];
  for (let i = 0; i < seg; i++) {
    const ang = (i / seg) * Math.PI * 2;
    const ny = Math.cos(ang);
    const nz = Math.sin(ang);
    const y = cy + ny * radius;
    const z = cz + nz * radius;
    ring.push({ y, z, ny, nz, a: project(x0, y, z), b: project(x1, y, z) });
  }
  ctx.save();
  // close the side surface seamlessly: draw all side quads sorted by depth, back to front
  for (let i = 0; i < seg; i++) {
    const A = ring[i];
    const B = ring[(i + 1) % seg];
    const nx = (A.ny + B.ny) / 2;
    const nz = (A.nz + B.nz) / 2;
    if (nx * 0.55 + nz * 0.85 < -0.72) continue;
    const light = 0.55 + 0.26 * -nx + 0.30 * nz;
    const fill = shade(color, (light - 0.58) * 0.5);
    fillPoly(ctx, [A.a, B.a, B.b, A.b], fill);
    ctx.strokeStyle = fill;
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }
  // front end cap at x1
  const capPts = ring.map((r) => project(x1, r.y, r.z));
  fillPoly(ctx, capPts, opts.capColor ?? shade(color, 0.16));
  strokePoly(ctx, capPts, outline, lw);
  // inner cap ring detail
  ctx.strokeStyle = alpha('#FFFFFF', 0.55);
  ctx.lineWidth = lw;
  const inner: Vec2[] = [];
  for (let i = 0; i < seg; i++) {
    const ang = (i / seg) * Math.PI * 2;
    inner.push(project(x1 + 0.004, cy + Math.cos(ang) * radius * 0.62, cz + Math.sin(ang) * radius * 0.62));
  }
  strokePoly(ctx, inner, alpha('#FFFFFF', 0.55), lw);
  // highlight stripe
  const hiA = project(x0 + 0.02, cy - radius * 0.35, cz + radius * 0.72);
  const hiB = project(x1 - 0.02, cy - radius * 0.35, cz + radius * 0.72);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = Math.max(1.4, radius * 14);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hiA.x, hiA.y);
  ctx.lineTo(hiB.x, hiB.y);
  ctx.stroke();
  ctx.restore();
}

/** Circular fan viewed in the iso plane. */
export function drawFan(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  z: number,
  radius: number,
  angle: number,
  opts: { ring?: string; inner?: string; blades?: string; hub?: string; lw?: number; bladesCount?: number } = {},
): void {
  const seg = 24;
  const ring: Vec2[] = [];
  const innerRing: Vec2[] = [];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    ring.push(project(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, z));
    innerRing.push(project(cx + Math.cos(a) * radius * 0.86, cy + Math.sin(a) * radius * 0.86, z + 0.014));
  }
  fillPoly(ctx, ring, opts.ring ?? '#F4F8FA');
  strokePoly(ctx, ring, alpha('#34546A', 0.22), opts.lw ?? 1);
  fillPoly(ctx, innerRing, opts.inner ?? '#BFEFF7');
  const count = opts.bladesCount ?? 4;
  const bladeColor = opts.blades ?? '#5AC6DE';
  const c = project(cx, cy, z + 0.03);
  for (let b = 0; b < count; b++) {
    const a0 = angle + (b / count) * Math.PI * 2;
    const a1 = a0 + 0.42;
    const a2 = a0 + 0.78;
    const pts = [
      project(cx + Math.cos(a0) * radius * 0.14, cy + Math.sin(a0) * radius * 0.14, z + 0.025),
      project(cx + Math.cos(a1) * radius * 0.78, cy + Math.sin(a1) * radius * 0.72, z + 0.025),
      project(cx + Math.cos(a2) * radius * 0.8, cy + Math.sin(a2) * radius * 0.74, z + 0.025),
      project(cx + Math.cos(a2 + 0.35) * radius * 0.25, cy + Math.sin(a2 + 0.35) * radius * 0.25, z + 0.025),
    ];
    fillPoly(ctx, pts, bladeColor);
  }
  // hub
  const hub: Vec2[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    hub.push(project(cx + Math.cos(a) * radius * 0.2, cy + Math.sin(a) * radius * 0.2, z + 0.04));
  }
  fillPoly(ctx, hub, opts.hub ?? '#FFFFFF');
  strokePoly(ctx, hub, alpha('#34546A', 0.25), 0.8);
  void c;
}

/** Ground pad with chamfered corners in tile space. */
export function chamferPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  d: number,
  z: number,
  cut = 0.22,
): Vec2[] {
  const c = Math.min(cut, w / 3, d / 3);
  return pts3([
    [x + c, y, z],
    [x + w - c, y, z],
    [x + w, y + c, z],
    [x + w, y + d - c, z],
    [x + w - c, y + d, z],
    [x + c, y + d, z],
    [x, y + d - c, z],
    [x, y + c, z],
  ]);
}

export function drawPad(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  d: number,
  z: number,
  fill: string,
  stroke?: string,
  opts: { cut?: number; pad?: number; dash?: number[]; lw?: number; alpha?: number } = {},
): void {
  const pad = opts.pad ?? 0.14;
  const pts = chamferPath(ctx, x - pad, y - pad, w + pad * 2, d + pad * 2, z, opts.cut ?? 0.24);
  ctx.save();
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  fillPoly(ctx, pts, fill);
  if (stroke) strokePoly(ctx, pts, stroke, opts.lw ?? 1.2, true, opts.dash);
  ctx.restore();
}

/** Tilted solar panel array (back edge lifted). */
export function drawSolarPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  tilt = 0.22,
  opts: { cols?: number; rows?: number; frame?: boolean } = {},
): void {
  const frame = '#F8FBFC';
  const base: P3[] = [
    [x, y + d, z + 0.06],
    [x + w, y + d, z + 0.06],
    [x + w, y, z + 0.06 + tilt],
    [x, y, z + 0.06 + tilt],
  ];
  // thin support legs
  line3(ctx, x + 0.04, y + d - 0.04, z, x + 0.04, y + d - 0.04, z + 0.07, '#D8E0E4', 1.4);
  line3(ctx, x + w - 0.04, y + 0.04, z, x + w - 0.04, y + 0.04, z + 0.06 + tilt, '#C9D4DB', 1.6);
  drawPoly3(ctx, base, C.solar, frame, 1.4);
  const pts = pts3(base);
  // gradient sheen
  const grad = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[2].x, pts[2].y);
  grad.addColorStop(0, alpha(C.solarLight, 0.95));
  grad.addColorStop(0.45, alpha(C.solar, 0.92));
  grad.addColorStop(1, alpha(C.solarDeep, 0.95));
  fillPoly(ctx, pts, grad);
  // inner cells
  const cols = opts.cols ?? Math.max(2, Math.round(w / 0.24));
  const rows = opts.rows ?? 2;
  ctx.save();
  const lerpP = (u: number, v: number): Vec2 => {
    // bilinear on the tilted quad: u along x, v from front (+y) to back (-y)
    const xw = x + u * w;
    const yw = y + d * (1 - v);
    const zw = z + 0.06 + v * tilt;
    return project(xw, yw, zw);
  };
  const gridColor = 'rgba(255,255,255,0.45)';
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 0.8;
  for (let c = 1; c < cols; c++) {
    const p1 = lerpP(c / cols, 0.06);
    const p2 = lerpP(c / cols, 0.94);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }
  for (let r = 1; r < rows; r++) {
    const p1 = lerpP(0.05, r / rows);
    const p2 = lerpP(0.95, r / rows);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }
  // diagonal sheen
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  fillPoly(
    ctx,
    [lerpP(0.08, 0.08), lerpP(0.38, 0.08), lerpP(0.58, 0.92), lerpP(0.28, 0.92)],
    'rgba(255,255,255,0.13)',
  );
  ctx.restore();
  drawPoly3(ctx, base, 'rgba(0,0,0,0)', frame, 1.6);
}

/** Small rounded cap on a roof (skylight, tank lid etc.). */
export function skylight(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
): void {
  drawPoly3(
    ctx,
    [
      [x, y, z],
      [x + w, y, z],
      [x + w, y + d, z],
      [x, y + d, z],
    ],
    alpha(C.glass, 0.92),
    'rgba(255,255,255,0.85)',
    1.2,
  );
  line3(ctx, x + w * 0.28, y + d * 0.15, z + 0.002, x + w * 0.58, y + d * 0.85, z + 0.002, 'rgba(255,255,255,0.75)', 1.6);
}

/** LED dot in projected space. */
export function led(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  color: string,
  r = 2.2,
  glow = true,
): void {
  const p = project(x, y, z);
  if (glow) {
    ctx.fillStyle = alpha(color, 0.25);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Tiny isometric car. dir: 'x' or 'y' parking orientation. */
export function drawCar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  z: number,
  color: string,
  dir: 'x' | 'y' = 'x',
  scale = 1,
): void {
  const len = (dir === 'x' ? 0.56 : 0.34) * scale;
  const wid = (dir === 'x' ? 0.32 : 0.52) * scale;
  const x = cx - len / 2;
  const y = cy - wid / 2;
  // shadow
  fillPoly(
    ctx,
    pts3([
      [x + 0.06, y + 0.12, z],
      [x + len + 0.1, y + 0.12, z],
      [x + len + 0.14, y + wid + 0.14, z],
      [x + 0.1, y + wid + 0.14, z],
    ]),
    C.shadow,
  );
  drawBox(ctx, x, y, z, len, wid, 0.16 * scale, color, { outline: alpha(C.ink, 0.18) });
  // cabin
  drawBox(ctx, x + len * 0.24, y + wid * 0.12, z + 0.16 * scale, len * 0.5, wid * 0.76, 0.13 * scale, shade(color, 0.14), {
    top: C.glassHighlight,
    left: C.glass,
    right: C.glassDeep,
    outline: alpha(C.ink, 0.12),
    highlight: false,
  });
}

/** Draw a screen-readable pill label while in world transform. */
export function worldChip(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  text: string,
  opts: { zoom: number; bg?: string; color?: string; icon?: string; size?: number; bold?: boolean; border?: string },
): void {
  const size = opts.size ?? 10;
  const zoom = opts.zoom;
  ctx.save();
  ctx.font = `${opts.bold ? 700 : 600} ${size / zoom}px "Manrope", "DM Sans", "Segoe UI", system-ui, sans-serif`;
  const padding = 7 / zoom;
  const iconSpace = opts.icon ? 11 / zoom : 0;
  const textW = ctx.measureText(text).width;
  const h = (size + 9) / zoom;
  const w = textW + padding * 2 + iconSpace;
  const x = wx - w / 2;
  const y = wy - h;
  const r = Math.min(8 / zoom, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fillStyle = opts.bg ?? 'rgba(252,250,245,0.95)';
  ctx.fill();
  ctx.strokeStyle = opts.border ?? 'rgba(35,60,80,0.12)';
  ctx.lineWidth = 1 / zoom;
  ctx.stroke();
  ctx.fillStyle = opts.color ?? C.ink;
  ctx.textBaseline = 'middle';
  if (opts.icon) {
    ctx.font = `${size / zoom}px "Manrope", "Segoe UI", system-ui, sans-serif`;
    ctx.fillText(opts.icon, x + padding * 0.8, y + h / 2 + 0.5 / zoom);
    ctx.font = `${opts.bold ? 700 : 600} ${size / zoom}px "Manrope", "DM Sans", "Segoe UI", system-ui, sans-serif`;
  }
  ctx.fillText(text, x + padding + iconSpace, y + h / 2 + 0.5 / zoom);
  ctx.restore();
}

/** Progress ring drawn in world pixels while camera transform active. */
export function progressRingWorld(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  radius: number,
  progress: number,
  color: string,
  zoom: number,
): void {
  ctx.save();
  ctx.lineWidth = 3.2 / zoom;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(wx, wy, radius, -Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(wx, wy, radius, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.max(0.02, Math.min(1, progress)));
  ctx.stroke();
  ctx.restore();
}

/** Small hazard-striped barrier, reusable for construction sites. */
export function drawBarrier(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w = 0.7,
  length = 1.4,
  dir: 'x' | 'y' = 'x',
): void {
  const d = dir === 'x' ? 0.1 : length;
  const sw = dir === 'x' ? length : 0.1;
  // posts
  drawBox(ctx, x - 0.03, y, z, 0.06, 0.06, 0.36, '#DDE5EA');
  drawBox(ctx, x + (dir === 'x' ? length : 0) - 0.03, y + (dir === 'y' ? length : 0), z, 0.06, 0.06, 0.36, '#DDE5EA');
  const segs = 5;
  for (let i = 0; i < segs; i++) {
    const c = i % 2 === 0 ? C.gold : C.white;
    if (dir === 'x') {
      drawBox(ctx, x + (i / segs) * length, y, z + 0.2, length / segs + 0.015, 0.09, 0.12, c, { highlight: false, outlineWidth: 0.5 });
    } else {
      drawBox(ctx, x, y + (i / segs) * length, z + 0.2, 0.09, length / segs + 0.015, 0.12, c, { highlight: false, outlineWidth: 0.5 });
    }
  }
  void w;
  void d;
  void sw;
}

/** Little construction crane for upgrading sites. */
export function drawCrane(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  height: number,
  color = C.gold,
): void {
  // mast
  drawBox(ctx, x, y, z, 0.09, 0.09, height, '#E7ECEF');
  line3(ctx, x + 0.09, y + 0.09, z, x + 0.09, y + 0.09, z + height, alpha(color, 0.8), 1.2, [3, 3]);
  // jib
  drawBox(ctx, x - 0.9, y + 0.01, z + height, 1.75, 0.07, 0.09, color, { highlight: true });
  drawBox(ctx, x - 0.92, y - 0.04, z + height - 0.3, 0.28, 0.2, 0.26, '#F4F7F9');
  // cable + hook
  line3(ctx, x + 0.7, y + 0.04, z + height, x + 0.7, y + 0.04, z + height * 0.52, alpha(C.ink, 0.4), 0.9);
  drawBox(ctx, x + 0.62, y - 0.01, z + height * 0.52 - 0.16, 0.16, 0.14, 0.16, C.coral, { highlight: false });
}

/** Draw soft ellipse-ish puffs in world-projected space for steam. */
export function drawPuffWorld(ctx: CanvasRenderingContext2D, wx: number, wy: number, radius: number, a: number, tint = '#FFFFFF'): void {
  ctx.save();
  ctx.globalAlpha = a;
  const g = ctx.createRadialGradient(wx, wy, radius * 0.15, wx, wy, radius);
  g.addColorStop(0, tint);
  g.addColorStop(1, alpha(tint, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(wx, wy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
