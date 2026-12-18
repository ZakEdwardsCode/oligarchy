/* Shared context & helpers for procedural object art. */

import type { DerivedState, GameState, GlobalCardId, ObjectDef, ObjectId, ObjectState } from '../../game/types';
import { project, HEIGHT_UNIT, type Vec2 } from '../projection';
import { C, shade, alpha } from '../palette';
import {
  drawBox,
  drawBarrier,
  drawCrane,
  pts3,
  fillPoly,
  strokePoly,
  worldChip,
  drawCap,
  quadY,
  quadX,
  drawPoly3,
} from '../primitives';

export interface ArtCtx {
  ctx: CanvasRenderingContext2D;
  state: GameState;
  derived: DerivedState;
  obj: ObjectDef;
  os: ObjectState;
  tier: number;
  built: boolean;
  time: number;
  zoom: number;
  reduceMotion: boolean;
  /** 0 at far overview, 1 at close zoom. */
  detail: number;
  isSelected: boolean;
  isHovered: boolean;
  flows: boolean;
}

export type ObjectDrawFn = (e: ArtCtx) => number;

export function objRect(e: ArtCtx): { ox: number; oy: number; w: number; d: number } {
  return { ox: e.obj.origin[0], oy: e.obj.origin[1], w: e.obj.size[0], d: e.obj.size[1] };
}

export function cardOn(e: ArtCtx, id: GlobalCardId): boolean {
  return !!e.state.globalCards[id];
}

export function objTier(e: ArtCtx, id: ObjectId): number {
  return e.state.objects[id]?.tier ?? 0;
}

export function objBuilt(e: ArtCtx, id: ObjectId): boolean {
  return !!e.state.objects[id]?.built;
}

export function objBuilding(e: ArtCtx, id: ObjectId): BuildAware {
  const o = e.state.objects[id];
  return { building: !!o?.build, progress: o?.build ? 1 - o.build.remainingSec / Math.max(0.1, o.build.totalSec) : 0 };
}

interface BuildAware {
  building: boolean;
  progress: number;
}

/** A pale, dashed, still-clickable future plot ghost. */
export function drawGhost(e: ArtCtx, accent: string, h = 0.62, label?: string): number {
  const ctx = e.ctx;
  const { ox, oy, w, d } = objRect(e);
  const pad = 0.38;
  // low ghost plinth
  ctx.save();
  const base = pts3([
    [ox + pad, oy + pad, 0.03],
    [ox + w - pad, oy + pad, 0.03],
    [ox + w - pad, oy + d - pad, 0.03],
    [ox + pad, oy + d - pad, 0.03],
  ]);
  fillPoly(ctx, base, 'rgba(255,255,255,0.22)');
  strokePoly(ctx, base, alpha(accent, 0.55), 1.2 / e.zoom, true, [5 / e.zoom, 5 / e.zoom]);
  // ghost silhouette
  const insetX = Math.min(0.55, w * 0.14);
  const insetY = Math.min(0.45, d * 0.14);
  drawBox(ctx, ox + insetX, oy + insetY, 0.04, w - insetX * 2, d - insetY * 2, h * 0.74, accent, {
    top: alpha(accent, 0.1),
    left: alpha(accent, 0.08),
    right: alpha(accent, 0.05),
    outline: alpha(accent, 0.5),
    outlineWidth: 1.2 / e.zoom,
    dash: [5 / e.zoom, 4 / e.zoom],
    highlight: false,
  });
  // corner markers
  const c = project(ox + w / 2, oy + d / 2, h * 0.55);
  ctx.strokeStyle = alpha(accent, 0.8);
  ctx.lineWidth = 2 / e.zoom;
  ctx.lineCap = 'round';
  const s = 7 / e.zoom;
  ctx.beginPath();
  ctx.moveTo(c.x - s, c.y);
  ctx.lineTo(c.x + s, c.y);
  ctx.moveTo(c.x, c.y - s);
  ctx.lineTo(c.x, c.y + s);
  ctx.stroke();
  if (label && e.zoom > 0.72) {
    worldChip(ctx, c.x, c.y + 24 / e.zoom, label, {
      zoom: e.zoom,
      bg: 'rgba(255,255,255,0.88)',
      color: C.inkSoft,
      size: 9.5,
      border: alpha(accent, 0.35),
    });
  }
  ctx.restore();
  return h * 0.74;
}

/** Construction barriers, crane & striped tape for an object being built or upgraded. */
export function drawBuildBits(e: ArtCtx, x: number, y: number, w: number, d: number, height = 1.1): void {
  if (!e.os.build) return;
  const ctx = e.ctx;
  const isBig = w >= 4;
  drawBarrier(ctx, x + 0.22, y + d + 0.08, 0, 0.7, Math.min(1.6, w * 0.32), 'x');
  drawBarrier(ctx, x + w - Math.min(1.5, w * 0.34) - 0.2, y + d + 0.08, 0, 0.7, Math.min(1.2, w * 0.28), 'x');
  if (w >= 1.8 || d >= 1.6) {
    drawCrane(ctx, x + w - 0.45, y + 0.35, 0.05, height + 0.8, C.gold);
  } else {
    // small cone marker
    drawBox(ctx, x + 0.28, y + d - 0.15, 0.02, 0.11, 0.11, 0.24, C.orange, { highlight: false, outlineWidth: 0.5 });
  }
  if (isBig && e.zoom > 1.15) {
    // striped tape along front edge
    ctx.save();
    const yF = y + d + 0.11;
    const p1 = project(x + 0.2, yF, 0.12);
    const p2 = project(x + w - 0.2, yF, 0.12);
    ctx.strokeStyle = alpha(C.gold, 0.88);
    ctx.lineWidth = 2.2 / e.zoom;
    ctx.setLineDash([6 / e.zoom, 6 / e.zoom]);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    ctx.restore();
  }
}

/** Row of thin fins / louvre lines on the +y face. */
export function louversY(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  z0: number,
  z1: number,
  count: number,
  color: string,
  lw = 0.8,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  for (let i = 0; i < count; i++) {
    const z = z0 + ((i + 0.5) / count) * (z1 - z0);
    quadYLine(ctx, x0, x1, y, z, color, lw);
  }
  ctx.restore();
  void z0;
  void z1;
}

export function quadYLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  z: number,
  color: string,
  lw = 0.8,
): void {
  const a = project(x0, y, z);
  const b = project(x1, y, z);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

/** Louvres on the +x face. */
export function louversX(
  ctx: CanvasRenderingContext2D,
  x: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  count: number,
  color: string,
  lw = 0.8,
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  for (let i = 0; i < count; i++) {
    const z = z0 + ((i + 0.5) / count) * (z1 - z0);
    const a = project(x, y0, z);
    const b = project(x, y1, z);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

/** Glass curtain wall panels on +y or +x face. */
export function glassFaceY(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  z0: number,
  z1: number,
  cols: number,
  rows = 1,
  frame = 'rgba(255,255,255,0.85)',
): void {
  quadY(ctx, x0, x1, y - 0.004, z0, z1, C.glass);
  // reflection stripes
  ctx.save();
  const cw = (x1 - x0) / cols;
  const ch = (z1 - z0) / rows;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const px0 = x0 + c * cw + cw * 0.08;
      const px1 = x0 + (c + 1) * cw - cw * 0.08;
      const pz0 = z0 + r * ch + ch * 0.12;
      const pz1 = z0 + (r + 1) * ch - ch * 0.12;
      quadY(ctx, px0, px1, y - 0.006, pz0, pz1, (c + r) % 2 === 0 ? 'rgba(185,240,252,0.9)' : 'rgba(139,225,246,0.92)');
      // diagonal shine
      if ((c + r) % 3 !== 1) {
        drawPoly3(
          ctx,
          [
            [px0 + cw * 0.08, y - 0.008, pz0 + ch * 0.1],
            [px0 + cw * 0.3, y - 0.008, pz0 + ch * 0.1],
            [px0 + cw * 0.5, y - 0.008, pz1 - ch * 0.12],
            [px0 + cw * 0.28, y - 0.008, pz1 - ch * 0.12],
          ],
          'rgba(255,255,255,0.28)',
        );
      }
    }
  }
  // mullions
  for (let c = 0; c <= cols; c++) {
    const x = x0 + c * cw;
    lineOnY(ctx, x, y, z0, z1, frame, 1.4);
  }
  for (let r = 0; r <= rows; r++) {
    quadYLine(ctx, x0, x1, y - 0.008, z0 + r * ch, frame, 1.2);
  }
  ctx.restore();
}

export function glassFaceX(
  ctx: CanvasRenderingContext2D,
  x: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  cols: number,
  rows = 1,
  frame = 'rgba(255,255,255,0.7)',
): void {
  quadX(ctx, x + 0.004, y0, y1, z0, z1, shade(C.glass, -0.06));
  const cw = (y1 - y0) / cols;
  const ch = (z1 - z0) / rows;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      quadX(
        ctx,
        x + 0.007,
        y0 + c * cw + cw * 0.09,
        y0 + (c + 1) * cw - cw * 0.09,
        z0 + r * ch + ch * 0.13,
        z0 + (r + 1) * ch - ch * 0.13,
        (c + r) % 2 === 0 ? 'rgba(139,225,246,0.9)' : 'rgba(111,205,235,0.92)',
      );
    }
  }
  for (let c = 0; c <= cols; c++) {
    lineOnX(ctx, x + 0.01, y0 + c * cw, z0, z1, frame, 1.3);
  }
  for (let r = 0; r <= rows; r++) {
    lineOnX(ctx, x + 0.01, y0, z0 + (r / rows) * (z1 - z0), z0 + (r / rows) * (z1 - z0) + 0.001, frame, 0.01);
    const a = project(x + 0.01, y0, z0 + (r / rows) * (z1 - z0));
    const b = project(x + 0.01, y1, z0 + (r / rows) * (z1 - z0));
    ctx.strokeStyle = frame;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

export function lineOnY(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z0: number,
  z1: number,
  color: string,
  lw = 1.2,
): void {
  const a = project(x, y, z0);
  const b = project(x, y, z1);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

export function lineOnX(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z0: number,
  z1: number,
  color: string,
  lw = 1.2,
): void {
  lineOnY(ctx, x, y, z0, z1, color, lw);
}

/** Rooftop parapet: thin white border cap. */
export function parapet(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  color = '#FFFFFF',
  thickness = 0.1,
  h = 0.1,
): void {
  drawBox(ctx, x, y, z, w, thickness, h, color, { highlight: false, outlineWidth: 0.6 });
  drawBox(ctx, x, y + d - thickness, z, w, thickness, h, color, { highlight: false, outlineWidth: 0.6 });
  drawBox(ctx, x, y + thickness, z, thickness, d - thickness * 2, h, color, { highlight: false, outlineWidth: 0.6 });
  drawBox(ctx, x + w - thickness, y + thickness, z, thickness, d - thickness * 2, h, color, { highlight: false, outlineWidth: 0.6 });
}

/** Little warn/status beacon light on a roof. */
export function beacon(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, color: string, time: number, radius = 0.12): void {
  const p = project(x, y, z);
  const pulse = 0.65 + 0.35 * Math.sin(time * 2.2);
  ctx.save();
  ctx.fillStyle = alpha(color, 0.22 * pulse);
  ctx.beginPath();
  ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(p.x - 1, p.y - 1, 1.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  void radius;
}

/** Small roof AC unit / vent box, a reliable city-builder roof detail. */
export function roofUnit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w = 0.42,
  d = 0.34,
  h = 0.2,
  color = '#E7EEF2',
): void {
  drawBox(ctx, x, y, z, w, d, h, color, { highlight: false, outlineWidth: 0.7 });
  const p = project(x + w * 0.5, y + d * 0.5, z + h + 0.005);
  ctx.fillStyle = 'rgba(120,140,155,0.35)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, w * 20, w * 10, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function shaderTone(p: Vec2, z: number): string {
  void p;
  void z;
  return C.whiteSoft;
}

/** Convenience: world position of the back-top corner for labels. */
export function objLabelAnchor(def: ObjectDef, heightTiles: number): Vec2 {
  const cx = def.origin[0] + def.size[0] * 0.5;
  const cy = def.origin[1] + def.size[1] * 0.5;
  const p = project(cx, cy, heightTiles);
  return { x: p.x, y: p.y - 10 };
}

export function drawFlatRoofPanel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  fill: string,
  stroke?: string,
): void {
  drawPoly3(
    ctx,
    [
      [x, y, z],
      [x + w, y, z],
      [x + w, y + d, z],
      [x, y + d, z],
    ],
    fill,
    stroke,
    1,
  );
}

/** Tiny worker figure on a roof or apron. */
export function tinyPerson(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  body: string = C.orange,
  hat: string = C.gold,
): void {
  const p = project(x, y, z);
  const s = 1;
  ctx.save();
  ctx.fillStyle = alpha(C.shadow, 0.55);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, 4.2 * s, 2.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.roundRect(p.x - 2.8 * s, p.y - 12 * s, 5.6 * s, 9.5 * s, 2.4 * s);
  ctx.fill();
  ctx.fillStyle = '#FFE0C2';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 14.2 * s, 2.7 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hat;
  ctx.beginPath();
  ctx.arc(p.x, p.y - 15.4 * s, 2.8 * s, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(p.x - 3.8 * s, p.y - 15.6 * s, 7.6 * s, 1.3 * s);
  ctx.restore();
}

/** Rounded glass tank / basin with visible water top. */
export function waterTank(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  opts: { wall?: string; water?: string; highlight?: string } = {},
): void {
  const wall = opts.wall ?? '#F7FAFB';
  drawBox(ctx, x, y, z, w, d, h, wall, { top: '#DDF5FA', left: shade(wall, -0.03), right: shade(wall, -0.16) });
  // water surface inset
  const inset = 0.08;
  drawFlatRoofPanel(ctx, x + inset, y + inset, z + h - 0.04, w - inset * 2, d - inset * 2, alpha(opts.water ?? C.water, 0.85));
  // front glass strip
  quadY(ctx, x + 0.06, x + w - 0.06, y + d + 0.003, z + h * 0.3, z + h * 0.74, alpha(opts.water ?? C.aqua, 0.6));
  quadYLine(ctx, x + 0.07, x + w - 0.07, y + d + 0.006, z + h * 0.74, alpha(opts.highlight ?? C.white, 0.85), 1.2);
  drawCap(ctx, x - 0.02, y - 0.02, z + h, w + 0.04, d + 0.04, 0.08, C.white, { outlineWidth: 0.6, highlight: false });
}

export function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

export function mod(a: number, n: number): number {
  return ((a % n) + n) % n;
}

export function zOf(px: number, py: number, wz: number): Vec2 {
  return project(px, py, wz);
}

export function heightPx(z: number): number {
  return z * HEIGHT_UNIT;
}
