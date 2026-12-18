/*
 * Shared realism toolkit for Oligarchy component art.
 *
 * Everything here is additive: existing primitives stay untouched, while the
 * component sprites can use gradients, material tones, vents, hazard bands,
 * pipes, glass, labels and contact shadows without repeating boilerplate.
 *
 * Coordinates are map tiles (x, y) and tile-height units (z), matching
 * `project()` and the rest of `src/map`.
 */

import { project, HEIGHT_UNIT, type Vec2 } from '../projection';
import { C, shade, alpha, mix } from '../palette';
import { pts3, fillPoly, strokePoly, tracePoly, type P3 } from '../primitives';

/** Material palette tuned for bright daylight with realistic local colors. */
export const M = {
  graphite: '#2B333C',
  graphiteDark: '#1B2128',
  graphiteMid: '#3A444F',
  graphiteLight: '#566370',
  rackBlack: '#1D2228',
  rackPanel: '#2A323B',
  rackTrim: '#46515D',
  rackRail: '#6B7885',

  steel: '#C7D1D9',
  steelLight: '#E8EEF2',
  steelMid: '#AEBBC5',
  steelDark: '#84939F',
  galvanized: '#B9C5CE',
  aluminum: '#DCE3E8',
  aluminumDark: '#A6B3BD',
  stainless: '#D7DEE3',

  concrete: '#E6E1D6',
  concreteLight: '#F4F1E9',
  concreteDark: '#C7C0B2',
  concreteEdge: '#AFA797',
  asphalt: '#8B9197',
  asphaltDark: '#6F767D',

  transformer: '#D8D2C0',
  transformerLight: '#EFEBDD',
  transformerDark: '#B5AE9B',
  transformerGreen: '#8E9C8A',
  porcelain: '#F1E9DA',
  porcelainShade: '#CFC3AE',
  porcelainBrown: '#8B5B3D',
  copper: '#C77A48',
  copperLight: '#E8A77A',
  brass: '#D8A84A',

  safetyYellow: '#F4C33F',
  safetyYellowDeep: '#D99E1F',
  safetyOrange: '#EF8B2C',
  safetyRed: '#D94B4B',
  safetyRedDeep: '#B33636',
  safetyGreen: '#3FA66B',

  water: '#2F9BD6',
  waterLight: '#7FD3F0',
  waterDeep: '#1B6E9F',
  coolant: '#2CB6D8',
  coolantLight: '#8BE2F2',
  coolantWarm: '#EF8B5D',
  coolantWarmLight: '#FFC0A0',

  glass: '#8FD3EA',
  glassLight: '#C9EEF9',
  glassDark: '#4A9FC4',
  glassDeep: '#2E7FA6',
  glassHighlight: '#E4F8FF',

  rubber: '#3A4148',
  cable: '#2E353D',
  fiber: '#6A5CFF',
  fiberMagenta: '#D95BFF',
  ledGreen: '#4FE08F',
  ledBlue: '#4FB6FF',
  ledAmber: '#FFB13B',
  ledRed: '#FF5D5D',
  ledWhite: '#F2FBFF',

  white: '#FFFFFF',
  offWhite: '#F7F5EF',
  cream: '#FBF4E6',
  warmWall: '#F6EFE2',
  coolWall: '#EEF4F7',
  roof: '#F1F3F2',
  roofDark: '#D6DCDD',
  soil: '#D8B98A',
} as const;

export interface FaceOpts {
  /** Top color of the vertical gradient. */
  top?: string;
  /** Bottom color of the vertical gradient. */
  bottom?: string;
  outline?: string;
  lw?: number;
  /** Draw a thin bright edge along the top. */
  highlight?: boolean;
  /** Draw a soft dark line along the bottom. */
  contact?: boolean;
}

/** Vertical face on a constant-y plane with a top-to-bottom gradient. */
export function faceY(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  z0: number,
  z1: number,
  color: string,
  opts: FaceOpts = {},
): void {
  if (x1 <= x0 || z1 <= z0) return;
  const p = pts3([
    [x0, y, z0],
    [x1, y, z0],
    [x1, y, z1],
    [x0, y, z1],
  ]);
  const top = opts.top ?? shade(color, 0.14);
  const bottom = opts.bottom ?? shade(color, -0.12);
  const g = ctx.createLinearGradient(p[3].x, p[3].y, p[0].x, p[0].y);
  g.addColorStop(0, top);
  g.addColorStop(0.55, color);
  g.addColorStop(1, bottom);
  fillPoly(ctx, p, g);
  if (opts.outline) strokePoly(ctx, p, opts.outline, opts.lw ?? 0.8);
  if (opts.highlight !== false) {
    const a = project(x0, y, z1);
    const b = project(x1, y, z1);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = opts.lw ?? 0.8;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }
  if (opts.contact) {
    const a = project(x0, y, z0);
    const b = project(x1, y, z0);
    ctx.save();
    ctx.strokeStyle = 'rgba(24,38,52,0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }
}

/** Vertical face on a constant-x plane with a top-to-bottom gradient. */
export function faceX(
  ctx: CanvasRenderingContext2D,
  x: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  color: string,
  opts: FaceOpts = {},
): void {
  if (y1 <= y0 || z1 <= z0) return;
  const p = pts3([
    [x, y0, z0],
    [x, y1, z0],
    [x, y1, z1],
    [x, y0, z1],
  ]);
  const top = opts.top ?? shade(color, 0.06);
  const bottom = opts.bottom ?? shade(color, -0.2);
  const g = ctx.createLinearGradient(p[3].x, p[3].y, p[0].x, p[0].y);
  g.addColorStop(0, top);
  g.addColorStop(0.55, color);
  g.addColorStop(1, bottom);
  fillPoly(ctx, p, g);
  if (opts.outline) strokePoly(ctx, p, opts.outline, opts.lw ?? 0.8);
  if (opts.highlight !== false) {
    const a = project(x, y0, z1);
    const b = project(x, y1, z1);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = opts.lw ?? 0.8;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }
  if (opts.contact) {
    const a = project(x, y0, z0);
    const b = project(x, y1, z0);
    ctx.save();
    ctx.strokeStyle = 'rgba(24,38,52,0.3)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }
}

/** Horizontal top face with a subtle diagonal sheen. */
export function faceTop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  color: string,
  opts: { outline?: string; lw?: number; sheen?: boolean } = {},
): void {
  if (w <= 0 || d <= 0) return;
  const p = pts3([
    [x, y, z],
    [x + w, y, z],
    [x + w, y + d, z],
    [x, y + d, z],
  ]);
  const g = ctx.createLinearGradient(p[0].x, p[0].y, p[2].x, p[2].y);
  g.addColorStop(0, shade(color, 0.16));
  g.addColorStop(0.55, color);
  g.addColorStop(1, shade(color, -0.05));
  fillPoly(ctx, p, g);
  if (opts.sheen !== false) {
    const a = project(x + w * 0.08, y + d * 0.12, z + 0.002);
    const b = project(x + w * 0.92, y + d * 0.12, z + 0.002);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }
  if (opts.outline) strokePoly(ctx, p, opts.outline, opts.lw ?? 0.8);
}

export interface MetalBoxOpts {
  top?: string;
  left?: string;
  right?: string;
  outline?: string;
  lw?: number;
  /** Add a soft contact shadow on the ground. */
  shadow?: boolean;
  /** Add a bright edge on the top-left corner. */
  bevel?: boolean;
  /** Alias for bevel; accepted for compatibility with drawBox-style callers. */
  highlight?: boolean;
  /** Vertical panel seams on the +y face. */
  seams?: number;
  /** Corner bolts on the +y face. */
  bolts?: boolean;
  /** Slight top inset panel. */
  roofInset?: boolean;
}

/**
 * Realistic three-tone box: gradient faces, soft contact shadow, bevel and
 * optional panel seams / corner bolts. Use this instead of flat `drawBox` for
 * equipment cabinets, containers, transformers and buildings.
 */
export function metalBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  color: string,
  opts: MetalBoxOpts = {},
): void {
  if (w <= 0 || d <= 0 || h <= 0) return;
  const outline = opts.outline ?? 'rgba(28,44,60,0.32)';
  const lw = opts.lw ?? 0.9;
  if (opts.shadow) {
    fillPoly(
      ctx,
      pts3([
        [x + 0.08, y + d - 0.02, z],
        [x + w + 0.12, y + d - 0.02, z],
        [x + w + 0.2, y + d + 0.14, z],
        [x + 0.16, y + d + 0.14, z],
      ]),
      'rgba(38,62,84,0.2)',
    );
  }
  const left = opts.left ?? shade(color, -0.04);
  const right = opts.right ?? shade(color, -0.2);
  const top = opts.top ?? shade(color, 0.14);
  faceY(ctx, x, x + w, y + d, z, z + h, left, {
    outline,
    lw,
    highlight: opts.highlight ?? opts.bevel !== false,
    contact: true,
  });
  faceX(ctx, x + w, y, y + d, z, z + h, right, { outline, lw, highlight: false, contact: true });
  faceTop(ctx, x, y, z + h, w, d, top, { outline, lw });
  if (opts.seams && opts.seams > 1) {
    for (let i = 1; i < opts.seams; i++) {
      const sx = x + (i / opts.seams) * w;
      lineY(ctx, sx, y + d + 0.002, z + 0.04, z + h - 0.04, 'rgba(20,34,48,0.2)', 0.7);
    }
  }
  if (opts.bolts) {
    const inset = 0.045;
    for (const bx of [x + inset, x + w - inset]) {
      for (const bz of [z + inset, z + h - inset]) {
        dot(ctx, bx, y + d + 0.004, bz, 1.1, 'rgba(255,255,255,0.55)');
      }
    }
  }
  if (opts.roofInset) {
    faceTop(ctx, x + 0.06, y + 0.06, z + h + 0.004, w - 0.12, d - 0.12, shade(top, -0.04), {
      outline: 'rgba(30,46,60,0.16)',
      lw: 0.6,
      sheen: false,
    });
  }
}

/** Thin line on a +y face. */
export function lineY(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z0: number,
  z1: number,
  color: string,
  lw = 0.8,
): void {
  const a = project(x, y, z0);
  const b = project(x, y, z1);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();
}

/** Thin line on a +x face. */
export function lineX(
  ctx: CanvasRenderingContext2D,
  x: number,
  y0: number,
  y1: number,
  z: number,
  color: string,
  lw = 0.8,
): void {
  const a = project(x, y0, z);
  const b = project(x, y1, z);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();
}

/** Small projected dot / bolt / rivet. */
export function dot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  r = 1.2,
  color = 'rgba(255,255,255,0.6)',
): void {
  const p = project(x, y, z);
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Vertical panel seams on a +y face. */
export function seamsY(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  z0: number,
  z1: number,
  cols: number,
  color = 'rgba(20,34,48,0.2)',
  lw = 0.7,
): void {
  for (let i = 1; i < cols; i++) {
    lineY(ctx, x0 + ((x1 - x0) * i) / cols, y, z0, z1, color, lw);
  }
}

/** Horizontal panel seams on a +y face. */
export function seamsHorizontalY(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  z0: number,
  z1: number,
  rows: number,
  color = 'rgba(20,34,48,0.2)',
  lw = 0.7,
): void {
  for (let i = 1; i < rows; i++) {
    const z = z0 + ((z1 - z0) * i) / rows;
    const a = project(x0, y, z);
    const b = project(x1, y, z);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }
}

/** Panel seams on a +x face. */
export function seamsX(
  ctx: CanvasRenderingContext2D,
  x: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  cols: number,
  color = 'rgba(20,34,48,0.24)',
  lw = 0.7,
): void {
  for (let i = 1; i < cols; i++) {
    lineY(ctx, x, y0 + ((y1 - y0) * i) / cols, z0, z1, color, lw);
  }
}

export interface VentOpts {
  slats?: number;
  frame?: string;
  dark?: string;
  light?: string;
  lw?: number;
  /** Draw a raised metal frame around the grille. */
  raised?: boolean;
}

/** Recessed louvered grille on a +y face. */
export function ventY(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  z0: number,
  z1: number,
  opts: VentOpts = {},
): void {
  if (x1 <= x0 || z1 <= z0) return;
  const frame = opts.frame ?? M.steelDark;
  const dark = opts.dark ?? '#2B343D';
  const light = opts.light ?? 'rgba(255,255,255,0.22)';
  const lw = opts.lw ?? 0.7;
  const p = pts3([
    [x0, y, z0],
    [x1, y, z0],
    [x1, y, z1],
    [x0, y, z1],
  ]);
  const g = ctx.createLinearGradient(p[3].x, p[3].y, p[0].x, p[0].y);
  g.addColorStop(0, shade(dark, 0.12));
  g.addColorStop(1, shade(dark, -0.1));
  fillPoly(ctx, p, g);
  if (opts.raised !== false) {
    strokePoly(ctx, p, frame, lw + 0.5);
    strokePoly(ctx, p, 'rgba(255,255,255,0.35)', lw * 0.7);
  }
  const n = opts.slats ?? Math.max(3, Math.round((z1 - z0) / 0.055));
  for (let i = 0; i < n; i++) {
    const z = z0 + ((i + 0.5) / n) * (z1 - z0);
    const a = project(x0 + 0.02, y + 0.002, z);
    const b = project(x1 - 0.02, y + 0.002, z);
    ctx.save();
    ctx.strokeStyle = light;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }
}

/** Recessed louvered grille on a +x face. */
export function ventX(
  ctx: CanvasRenderingContext2D,
  x: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  opts: VentOpts = {},
): void {
  if (y1 <= y0 || z1 <= z0) return;
  const frame = opts.frame ?? M.steelDark;
  const dark = opts.dark ?? '#2B343D';
  const light = opts.light ?? 'rgba(255,255,255,0.16)';
  const lw = opts.lw ?? 0.7;
  const p = pts3([
    [x, y0, z0],
    [x, y1, z0],
    [x, y1, z1],
    [x, y0, z1],
  ]);
  const g = ctx.createLinearGradient(p[3].x, p[3].y, p[0].x, p[0].y);
  g.addColorStop(0, shade(dark, 0.06));
  g.addColorStop(1, shade(dark, -0.16));
  fillPoly(ctx, p, g);
  if (opts.raised !== false) {
    strokePoly(ctx, p, frame, lw + 0.5);
  }
  const n = opts.slats ?? Math.max(3, Math.round((z1 - z0) / 0.055));
  for (let i = 0; i < n; i++) {
    const z = z0 + ((i + 0.5) / n) * (z1 - z0);
    const a = project(x + 0.002, y0 + 0.02, z);
    const b = project(x + 0.002, y1 - 0.02, z);
    ctx.save();
    ctx.strokeStyle = light;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }
}

/** Diagonal yellow/black hazard band on a +y face. */
export function hazardBandY(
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
  ctx.save();
  tracePoly(ctx, p);
  ctx.clip();
  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, 4096, 4096);
  const n = opts.stripes ?? Math.max(3, Math.round((x1 - x0 + (z1 - z0)) / 0.16));
  ctx.strokeStyle = c2;
  ctx.lineWidth = opts.lw ?? 0.075 * 64;
  const a = project(x0, y, z0);
  const b = project(x1, y, z1);
  const span = 900;
  for (let i = -n; i < n * 2; i++) {
    const off = (i / n) * span;
    ctx.beginPath();
    ctx.moveTo(a.x + off, a.y + 120);
    ctx.lineTo(b.x + off, b.y - 120);
    ctx.stroke();
  }
  ctx.restore();
  strokePoly(ctx, p, 'rgba(20,30,40,0.35)', 0.7);
}

/** Diagonal hazard band on a +x face. */
export function hazardBandX(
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
  ctx.save();
  tracePoly(ctx, p);
  ctx.clip();
  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, 4096, 4096);
  const n = opts.stripes ?? Math.max(3, Math.round((y1 - y0 + (z1 - z0)) / 0.16));
  ctx.strokeStyle = c2;
  ctx.lineWidth = opts.lw ?? 0.075 * 64;
  const a = project(x, y0, z0);
  const b = project(x, y1, z1);
  const span = 900;
  for (let i = -n; i < n * 2; i++) {
    const off = (i / n) * span;
    ctx.beginPath();
    ctx.moveTo(a.x + off, a.y + 120);
    ctx.lineTo(b.x + off, b.y - 120);
    ctx.stroke();
  }
  ctx.restore();
  strokePoly(ctx, p, 'rgba(20,30,40,0.35)', 0.7);
}

export interface StencilOpts {
  size?: number;
  color?: string;
  bold?: boolean;
  align?: 'left' | 'center' | 'right';
  bg?: string;
  border?: string;
  padX?: number;
  padY?: number;
  font?: string;
  /** Optional small second line under the main text. */
  sub?: string;
}

/**
 * Crisp label / stencil text placed at a 3D point. Text stays screen-aligned
 * (not skewed) so it stays readable at every zoom, like a real nameplate.
 */
export function stencil(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  z: number,
  opts: StencilOpts = {},
): void {
  const p = project(x, y, z);
  const size = opts.size ?? 8;
  const weight = opts.bold === false ? 600 : 800;
  const family = opts.font ?? '"Manrope", "DM Sans", "Segoe UI", system-ui, sans-serif';
  ctx.save();
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(text).width;
  const subSize = Math.max(5.5, size * 0.72);
  let sw = 0;
  if (opts.sub) {
    ctx.font = `700 ${subSize}px ${family}`;
    sw = ctx.measureText(opts.sub).width;
  }
  const w = Math.max(tw, sw);
  const padX = opts.padX ?? 0;
  const padY = opts.padY ?? 0;
  const boxW = w + padX * 2;
  const boxH = size + (opts.sub ? subSize + 2 : 0) + padY * 2;
  let left = p.x - boxW / 2;
  if (opts.align === 'left') left = p.x - padX;
  else if (opts.align === 'right') left = p.x - boxW + padX;
  const top = p.y - boxH / 2;
  if (opts.bg) {
    ctx.fillStyle = opts.bg;
    ctx.beginPath();
    ctx.roundRect(left, top, boxW, boxH, Math.min(3, boxH / 3));
    ctx.fill();
    if (opts.border) {
      ctx.strokeStyle = opts.border;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }
  ctx.fillStyle = opts.color ?? '#FFFFFF';
  ctx.textAlign = opts.align === 'left' ? 'left' : opts.align === 'right' ? 'right' : 'center';
  const tx = opts.align === 'left' ? left + padX : opts.align === 'right' ? left + boxW - padX : left + boxW / 2;
  ctx.font = `${weight} ${size}px ${family}`;
  ctx.fillText(text, tx, top + padY + size * 0.52);
  if (opts.sub) {
    ctx.font = `700 ${subSize}px ${family}`;
    ctx.fillStyle = opts.color ? alpha(opts.color, 0.82) : 'rgba(255,255,255,0.82)';
    ctx.fillText(opts.sub, tx, top + padY + size + subSize * 0.62 + 1);
  }
  ctx.restore();
}

/** A small white/colored nameplate with text on a face. */
export function nameplate(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  z: number,
  opts: StencilOpts = {},
): void {
  stencil(ctx, text, x, y, z, {
    size: 7.5,
    color: '#24313D',
    bg: 'rgba(255,255,255,0.94)',
    border: 'rgba(30,46,60,0.25)',
    padX: 4,
    padY: 2.5,
    ...opts,
  });
}

/** Glass curtain wall on a +y face with gradient, diagonal reflections and mullions. */
export function glassY(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  z0: number,
  z1: number,
  opts: { cols?: number; rows?: number; frame?: string; tint?: string; dark?: string; lw?: number } = {},
): void {
  if (x1 <= x0 || z1 <= z0) return;
  const cols = opts.cols ?? Math.max(1, Math.round((x1 - x0) / 0.55));
  const rows = opts.rows ?? 1;
  const frame = opts.frame ?? 'rgba(245,250,252,0.95)';
  const tint = opts.tint ?? M.glass;
  const dark = opts.dark ?? M.glassDeep;
  const lw = opts.lw ?? 1.1;
  const p = pts3([
    [x0, y, z0],
    [x1, y, z0],
    [x1, y, z1],
    [x0, y, z1],
  ]);
  const g = ctx.createLinearGradient(p[3].x, p[3].y, p[0].x, p[0].y);
  g.addColorStop(0, shade(tint, 0.34));
  g.addColorStop(0.45, tint);
  g.addColorStop(1, dark);
  fillPoly(ctx, p, g);
  ctx.save();
  tracePoly(ctx, p);
  ctx.clip();
  // diagonal sky reflections
  const cw = (x1 - x0) / cols;
  const ch = (z1 - z0) / rows;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const bx = x0 + c * cw;
      const bz = z0 + r * ch;
      const shadeAmt = (c + r) % 2 === 0 ? 0.1 : -0.06;
      const cell = pts3([
        [bx + cw * 0.05, y - 0.001, bz + ch * 0.06],
        [bx + cw * 0.95, y - 0.001, bz + ch * 0.06],
        [bx + cw * 0.95, y - 0.001, bz + ch * 0.94],
        [bx + cw * 0.05, y - 0.001, bz + ch * 0.94],
      ]);
      fillPoly(ctx, cell, alpha(shadeAmt > 0 ? '#FFFFFF' : '#1D5E82', Math.abs(shadeAmt)));
      if ((c * 3 + r) % 3 !== 1) {
        const a = project(bx + cw * 0.12, y - 0.002, bz + ch * 0.92);
        const b = project(bx + cw * 0.42, y - 0.002, bz + ch * 0.08);
        const c2 = project(bx + cw * 0.58, y - 0.002, bz + ch * 0.08);
        const d2 = project(bx + cw * 0.28, y - 0.002, bz + ch * 0.92);
        fillPoly(ctx, [a, b, c2, d2], 'rgba(255,255,255,0.22)');
      }
    }
  }
  ctx.restore();
  // mullions
  for (let c = 0; c <= cols; c++) {
    lineY(ctx, x0 + (c / cols) * (x1 - x0), y - 0.004, z0, z1, frame, lw);
  }
  for (let r = 0; r <= rows; r++) {
    const z = z0 + (r / rows) * (z1 - z0);
    const a = project(x0, y - 0.004, z);
    const b = project(x1, y - 0.004, z);
    ctx.save();
    ctx.strokeStyle = frame;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }
  strokePoly(ctx, p, 'rgba(28,50,68,0.28)', 0.8);
}

/** Glass curtain wall on a +x face. */
export function glassX(
  ctx: CanvasRenderingContext2D,
  x: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  opts: { cols?: number; rows?: number; frame?: string; tint?: string; dark?: string; lw?: number } = {},
): void {
  if (y1 <= y0 || z1 <= z0) return;
  const cols = opts.cols ?? Math.max(1, Math.round((y1 - y0) / 0.55));
  const rows = opts.rows ?? 1;
  const frame = opts.frame ?? 'rgba(235,244,248,0.9)';
  const tint = opts.tint ?? shade(M.glass, -0.08);
  const dark = opts.dark ?? M.glassDeep;
  const lw = opts.lw ?? 1.0;
  const p = pts3([
    [x, y0, z0],
    [x, y1, z0],
    [x, y1, z1],
    [x, y0, z1],
  ]);
  const g = ctx.createLinearGradient(p[3].x, p[3].y, p[0].x, p[0].y);
  g.addColorStop(0, shade(tint, 0.18));
  g.addColorStop(0.5, tint);
  g.addColorStop(1, dark);
  fillPoly(ctx, p, g);
  ctx.save();
  tracePoly(ctx, p);
  ctx.clip();
  const cw = (y1 - y0) / cols;
  const ch = (z1 - z0) / rows;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const by = y0 + c * cw;
      const bz = z0 + r * ch;
      if ((c + r) % 2 === 0) {
        const cell = pts3([
          [x - 0.001, by + cw * 0.06, bz + ch * 0.08],
          [x - 0.001, by + cw * 0.94, bz + ch * 0.08],
          [x - 0.001, by + cw * 0.94, bz + ch * 0.92],
          [x - 0.001, by + cw * 0.06, bz + ch * 0.92],
        ]);
        fillPoly(ctx, cell, 'rgba(255,255,255,0.1)');
      }
    }
  }
  ctx.restore();
  for (let c = 0; c <= cols; c++) {
    lineY(ctx, x - 0.004, y0 + (c / cols) * (y1 - y0), z0, z1, frame, lw);
  }
  for (let r = 0; r <= rows; r++) {
    const z = z0 + (r / rows) * (z1 - z0);
    const a = project(x - 0.004, y0, z);
    const b = project(x - 0.004, y1, z);
    ctx.save();
    ctx.strokeStyle = frame;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }
  strokePoly(ctx, p, 'rgba(24,44,62,0.32)', 0.8);
}

/** Bank of radiator / cooling fins on a +y face. */
export function radiatorY(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  z0: number,
  z1: number,
  opts: { fins?: number; color?: string; header?: string; lw?: number } = {},
): void {
  if (x1 <= x0 || z1 <= z0) return;
  const color = opts.color ?? M.steel;
  const header = opts.header ?? M.steelDark;
  const n = opts.fins ?? Math.max(4, Math.round((x1 - x0) / 0.055));
  const fw = (x1 - x0) / n;
  // recessed dark background
  const bg = pts3([
    [x0, y, z0],
    [x1, y, z0],
    [x1, y, z1],
    [x0, y, z1],
  ]);
  fillPoly(ctx, bg, shade(color, -0.34));
  for (let i = 0; i < n; i++) {
    const fx0 = x0 + i * fw + fw * 0.12;
    const fx1 = x0 + i * fw + fw * 0.72;
    const g = ctx.createLinearGradient(project(fx0, y, z1).x, 0, project(fx1, y, z1).x, 0);
    g.addColorStop(0, shade(color, 0.22));
    g.addColorStop(0.55, color);
    g.addColorStop(1, shade(color, -0.2));
    fillPoly(
      ctx,
      pts3([
        [fx0, y + 0.002, z0 + 0.02],
        [fx1, y + 0.002, z0 + 0.02],
        [fx1, y + 0.002, z1 - 0.02],
        [fx0, y + 0.002, z1 - 0.02],
      ]),
      g,
    );
  }
  // top and bottom headers
  faceY(ctx, x0, x1, y + 0.004, z1 - 0.035, z1, header, { highlight: true, lw: 0.6 });
  faceY(ctx, x0, x1, y + 0.004, z0, z0 + 0.035, header, { highlight: false, lw: 0.6 });
  strokePoly(ctx, bg, 'rgba(24,38,52,0.3)', opts.lw ?? 0.8);
}

/** Bank of radiator fins on a +x face. */
export function radiatorX(
  ctx: CanvasRenderingContext2D,
  x: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  opts: { fins?: number; color?: string; header?: string; lw?: number } = {},
): void {
  if (y1 <= y0 || z1 <= z0) return;
  const color = opts.color ?? shade(M.steel, -0.08);
  const header = opts.header ?? M.steelDark;
  const n = opts.fins ?? Math.max(4, Math.round((y1 - y0) / 0.055));
  const fw = (y1 - y0) / n;
  const bg = pts3([
    [x, y0, z0],
    [x, y1, z0],
    [x, y1, z1],
    [x, y0, z1],
  ]);
  fillPoly(ctx, bg, shade(color, -0.4));
  for (let i = 0; i < n; i++) {
    const fy0 = y0 + i * fw + fw * 0.12;
    const fy1 = y0 + i * fw + fw * 0.72;
    fillPoly(
      ctx,
      pts3([
        [x + 0.002, fy0, z0 + 0.02],
        [x + 0.002, fy1, z0 + 0.02],
        [x + 0.002, fy1, z1 - 0.02],
        [x + 0.002, fy0, z1 - 0.02],
      ]),
      shade(color, i % 2 === 0 ? 0.06 : -0.12),
    );
  }
  faceX(ctx, x + 0.004, y0, y1, z1 - 0.035, z1, header, { highlight: false, lw: 0.6 });
  faceX(ctx, x + 0.004, y0, y1, z0, z0 + 0.035, header, { highlight: false, lw: 0.6 });
  strokePoly(ctx, bg, 'rgba(24,38,52,0.34)', opts.lw ?? 0.8);
}

/** Ceramic high-voltage insulator / bushing with stacked sheds. */
export function insulator(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  h: number,
  opts: { color?: string; sheds?: number; cap?: string; r?: number } = {},
): void {
  const color = opts.color ?? M.porcelain;
  const sheds = opts.sheds ?? 4;
  const r = opts.r ?? 0.055;
  const p = project(x, y, z);
  const top = project(x, y, z + h);
  ctx.save();
  // central core
  ctx.strokeStyle = shade(color, -0.18);
  ctx.lineWidth = Math.max(2.2, r * 42);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(top.x, top.y);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.4, r * 30);
  ctx.beginPath();
  ctx.moveTo(p.x - 0.6, p.y);
  ctx.lineTo(top.x - 0.6, top.y);
  ctx.stroke();
  // sheds
  for (let i = 0; i < sheds; i++) {
    const t = (i + 0.5) / sheds;
    const sp = project(x, y, z + h * t);
    const rx = Math.max(3.2, r * 64);
    const ry = rx * 0.42;
    ctx.fillStyle = shade(color, i % 2 === 0 ? 0.08 : -0.06);
    ctx.strokeStyle = alpha('#5A4A3A', 0.32);
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(sp.x - rx * 0.2, sp.y - ry * 0.25, rx * 0.5, ry * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // metal cap
  const cap = opts.cap ?? M.brass;
  ctx.fillStyle = cap;
  ctx.beginPath();
  ctx.arc(top.x, top.y, Math.max(2, r * 36), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.arc(top.x - 0.8, top.y - 0.8, Math.max(0.8, r * 14), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 3D pipe run with shadow, body and highlight. Points are [x, y, z]. */
export function pipe(
  ctx: CanvasRenderingContext2D,
  points: P3[],
  color: string,
  radius = 0.035,
  opts: { shadow?: boolean; highlight?: boolean; joints?: boolean; alpha?: number } = {},
): void {
  if (points.length < 2) return;
  const pts = points.map(([x, y, z]) => project(x, y, z));
  const lw = Math.max(1.6, radius * 128);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  if (opts.shadow !== false) {
    ctx.strokeStyle = 'rgba(22,38,52,0.22)';
    ctx.lineWidth = lw + 2.2;
    ctx.beginPath();
    pts.forEach((p, i) => {
      if (i === 0) ctx.moveTo(p.x + 1.5, p.y + 2.4);
      else ctx.lineTo(p.x + 1.5, p.y + 2.4);
    });
    ctx.stroke();
  }
  ctx.strokeStyle = shade(color, -0.3);
  ctx.lineWidth = lw + 1.6;
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  if (opts.highlight !== false) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = Math.max(0.8, lw * 0.28);
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x - lw * 0.16, p.y - lw * 0.2) : ctx.lineTo(p.x - lw * 0.16, p.y - lw * 0.2)));
    ctx.stroke();
  }
  if (opts.joints) {
    for (const p of pts) {
      ctx.fillStyle = shade(color, -0.18);
      ctx.beginPath();
      ctx.arc(p.x, p.y, lw * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shade(color, 0.18);
      ctx.beginPath();
      ctx.arc(p.x - 0.6, p.y - 0.8, lw * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Ladder-style cable tray between two 3D points. */
export function cableTray(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  opts: { color?: string; width?: number; rungs?: number; cables?: string[] } = {},
): void {
  const color = opts.color ?? M.steelDark;
  const width = opts.width ?? 0.16;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * width * 0.5;
  const ny = (dx / len) * width * 0.5;
  const a0 = project(x0 + nx, y0 + ny, z0);
  const a1 = project(x1 + nx, y1 + ny, z1);
  const b0 = project(x0 - nx, y0 - ny, z0);
  const b1 = project(x1 - nx, y1 - ny, z1);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(a0.x, a0.y);
  ctx.lineTo(a1.x, a1.y);
  ctx.moveTo(b0.x, b0.y);
  ctx.lineTo(b1.x, b1.y);
  ctx.stroke();
  const rungs = opts.rungs ?? Math.max(3, Math.round(len / 0.22));
  ctx.strokeStyle = shade(color, 0.18);
  ctx.lineWidth = 1.1;
  for (let i = 0; i <= rungs; i++) {
    const t = i / rungs;
    const p0 = project(x0 + dx * t + nx, y0 + dy * t + ny, z0 + (z1 - z0) * t);
    const p1 = project(x0 + dx * t - nx, y0 + dy * t - ny, z0 + (z1 - z0) * t);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }
  const cables = opts.cables ?? [M.fiber, M.cable, M.coolant];
  cables.forEach((c, idx) => {
    const off = (idx - (cables.length - 1) / 2) * 0.035;
    const c0 = project(x0 + nx * off * 5, y0 + ny * off * 5, z0 + 0.02);
    const c1 = project(x1 + nx * off * 5, y1 + ny * off * 5, z1 + 0.02);
    ctx.strokeStyle = c;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(c0.x, c0.y);
    ctx.lineTo(c1.x, c1.y);
    ctx.stroke();
  });
  ctx.restore();
}

/** Industrial metal door on a +y face. */
export function doorY(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y: number,
  z0: number,
  z1: number,
  opts: { color?: string; frame?: string; handle?: string; window?: boolean; label?: string; hinges?: boolean } = {},
): void {
  if (x1 <= x0 || z1 <= z0) return;
  const color = opts.color ?? M.steel;
  const frame = opts.frame ?? shade(color, -0.28);
  const w = x1 - x0;
  const h = z1 - z0;
  // frame
  faceY(ctx, x0 - 0.025, x1 + 0.025, y + 0.001, z0, z1 + 0.025, frame, { highlight: false, lw: 0.6 });
  // door leaf
  faceY(ctx, x0, x1, y + 0.004, z0, z1, color, { outline: 'rgba(20,34,48,0.35)', lw: 0.7 });
  // inset panel
  faceY(ctx, x0 + w * 0.12, x1 - w * 0.12, y + 0.006, z0 + h * 0.12, z1 - h * 0.12, shade(color, -0.05), {
    highlight: false,
    outline: 'rgba(20,34,48,0.2)',
    lw: 0.5,
  });
  if (opts.window) {
    faceY(ctx, x0 + w * 0.24, x1 - w * 0.24, y + 0.008, z0 + h * 0.56, z1 - h * 0.2, M.glassDark, {
      highlight: false,
      outline: 'rgba(20,34,48,0.3)',
      lw: 0.5,
    });
    faceY(ctx, x0 + w * 0.3, x0 + w * 0.42, y + 0.01, z0 + h * 0.62, z1 - h * 0.26, 'rgba(255,255,255,0.35)', { highlight: false });
  }
  // handle
  const hx = x1 - w * 0.16;
  const hz = z0 + h * 0.48;
  const hp = project(hx, y + 0.012, hz);
  ctx.save();
  ctx.fillStyle = opts.handle ?? M.graphite;
  ctx.beginPath();
  ctx.roundRect(hp.x - 2.2, hp.y - 5, 4.4, 10, 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.arc(hp.x - 0.6, hp.y - 2.5, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (opts.hinges !== false) {
    for (const t of [0.18, 0.5, 0.82]) {
      const p = project(x0 + 0.012, y + 0.012, z0 + h * t);
      ctx.fillStyle = shade(frame, -0.1);
      ctx.fillRect(p.x - 1.6, p.y - 3, 3.2, 6);
    }
  }
  if (opts.label) {
    stencil(ctx, opts.label, (x0 + x1) / 2, y + 0.014, z1 - h * 0.1, {
      size: Math.min(7, h * 9),
      color: '#26333F',
      bg: 'rgba(255,255,255,0.88)',
      padX: 2.5,
      padY: 1.5,
    });
  }
}

/** Industrial metal door on a +x face. */
export function doorX(
  ctx: CanvasRenderingContext2D,
  x: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  opts: { color?: string; frame?: string; handle?: string; label?: string } = {},
): void {
  if (y1 <= y0 || z1 <= z0) return;
  const color = opts.color ?? shade(M.steel, -0.08);
  const frame = opts.frame ?? shade(color, -0.28);
  const w = y1 - y0;
  const h = z1 - z0;
  faceX(ctx, x + 0.001, y0 - 0.025, y1 + 0.025, z0, z1 + 0.025, frame, { highlight: false, lw: 0.6 });
  faceX(ctx, x + 0.004, y0, y1, z0, z1, color, { outline: 'rgba(20,34,48,0.35)', lw: 0.7 });
  faceX(ctx, x + 0.006, y0 + w * 0.12, y1 - w * 0.12, z0 + h * 0.12, z1 - h * 0.12, shade(color, -0.06), {
    highlight: false,
    outline: 'rgba(20,34,48,0.2)',
    lw: 0.5,
  });
  const hp = project(x + 0.012, y1 - w * 0.16, z0 + h * 0.48);
  ctx.save();
  ctx.fillStyle = opts.handle ?? M.graphite;
  ctx.beginPath();
  ctx.roundRect(hp.x - 2.2, hp.y - 5, 4.4, 10, 2);
  ctx.fill();
  ctx.restore();
  if (opts.label) {
    stencil(ctx, opts.label, x + 0.014, (y0 + y1) / 2, z1 - h * 0.1, {
      size: Math.min(7, h * 9),
      color: '#26333F',
      bg: 'rgba(255,255,255,0.88)',
      padX: 2.5,
      padY: 1.5,
    });
  }
}

/** Corrugated container / acoustic enclosure with ribs, corner castings and doors. */
export function containerBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  color: string,
  opts: {
    ribs?: number;
    roofRibs?: boolean;
    doors?: boolean;
    doorColor?: string;
    accent?: string;
    shadow?: boolean;
    outline?: string;
  } = {},
): void {
  metalBox(ctx, x, y, z, w, d, h, color, {
    shadow: opts.shadow,
    outline: opts.outline ?? 'rgba(24,38,52,0.36)',
    lw: 0.9,
  });
  const ribs = opts.ribs ?? Math.max(4, Math.round(w / 0.14));
  // vertical corrugation on +y face
  for (let i = 0; i < ribs; i++) {
    const rx = x + 0.05 + ((i + 0.5) / ribs) * (w - 0.1);
    lineY(ctx, rx, y + d + 0.002, z + 0.07, z + h - 0.07, 'rgba(20,34,48,0.16)', 1.2);
    lineY(ctx, rx + 0.022, y + d + 0.002, z + 0.07, z + h - 0.07, 'rgba(255,255,255,0.3)', 0.8);
  }
  // corrugation on +x face
  const sideRibs = Math.max(3, Math.round(d / 0.14));
  for (let i = 0; i < sideRibs; i++) {
    const ry = y + 0.05 + ((i + 0.5) / sideRibs) * (d - 0.1);
    lineY(ctx, x + w + 0.002, ry, z + 0.07, z + h - 0.07, 'rgba(18,30,42,0.2)', 1.1);
  }
  if (opts.roofRibs !== false) {
    const n = Math.max(3, Math.round(d / 0.16));
    for (let i = 1; i < n; i++) {
      const ry = y + (i / n) * d;
      const a = project(x + 0.05, ry, z + h + 0.003);
      const b = project(x + w - 0.05, ry, z + h + 0.003);
      ctx.save();
      ctx.strokeStyle = 'rgba(20,34,48,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
    }
  }
  // corner castings
  const cw = 0.07;
  for (const [cx, cy] of [
    [x, y + d - cw],
    [x + w - cw, y + d - cw],
  ]) {
    faceY(ctx, cx, cx + cw, y + d + 0.003, z, z + cw, shade(color, -0.28), { highlight: false, lw: 0.5 });
    faceY(ctx, cx, cx + cw, y + d + 0.003, z + h - cw, z + h, shade(color, -0.22), { highlight: false, lw: 0.5 });
  }
  if (opts.doors) {
    const dc = opts.doorColor ?? shade(color, -0.08);
    const dx0 = x + w * 0.58;
    const dx1 = x + w - 0.08;
    faceY(ctx, dx0, dx1, y + d + 0.004, z + 0.08, z + h - 0.08, dc, { outline: 'rgba(18,30,42,0.4)', lw: 0.7 });
    lineY(ctx, (dx0 + dx1) / 2, y + d + 0.006, z + 0.08, z + h - 0.08, 'rgba(18,30,42,0.45)', 1.0);
    for (const lx of [dx0 + 0.04, dx1 - 0.04]) {
      lineY(ctx, lx, y + d + 0.008, z + 0.22, z + h - 0.22, M.steelLight, 1.4);
    }
    for (const hz of [z + h * 0.38, z + h * 0.62]) {
      const p = project(dx0 + 0.06, y + d + 0.01, hz);
      ctx.fillStyle = M.graphite;
      ctx.fillRect(p.x - 2, p.y - 3, 4, 6);
    }
  }
  if (opts.accent) {
    faceY(ctx, x + 0.03, x + w - 0.03, y + d + 0.005, z + h - 0.12, z + h - 0.05, opts.accent, { highlight: false, lw: 0.5 });
  }
}

/** Concrete equipment pad with chamfered corners, expansion joints and speckles. */
export function concretePad(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  d: number,
  z: number,
  opts: { color?: string; cut?: number; joints?: number; shadow?: boolean; thickness?: number } = {},
): void {
  const color = opts.color ?? M.concrete;
  const cut = opts.cut ?? 0.16;
  const c = Math.min(cut, w / 4, d / 4);
  const topPts = pts3([
    [x + c, y, z],
    [x + w - c, y, z],
    [x + w, y + c, z],
    [x + w, y + d - c, z],
    [x + w - c, y + d, z],
    [x + c, y + d, z],
    [x, y + d - c, z],
    [x, y + c, z],
  ]);
  if (opts.shadow !== false) {
    fillPoly(
      ctx,
      pts3([
        [x + 0.06, y + d - 0.02, z - 0.01],
        [x + w + 0.1, y + d - 0.02, z - 0.01],
        [x + w + 0.16, y + d + 0.12, z - 0.01],
        [x + 0.12, y + d + 0.12, z - 0.01],
      ]),
      'rgba(38,62,84,0.16)',
    );
  }
  const g = ctx.createLinearGradient(project(x, y, z).x, project(x, y, z).y, project(x + w, y + d, z).x, project(x + w, y + d, z).y);
  g.addColorStop(0, shade(color, 0.12));
  g.addColorStop(0.6, color);
  g.addColorStop(1, shade(color, -0.08));
  fillPoly(ctx, topPts, g);
  strokePoly(ctx, topPts, 'rgba(255,255,255,0.55)', 1.0);
  // thickness lip on front edges
  const th = opts.thickness ?? 0.07;
  faceY(ctx, x + c, x + w - c, y + d, z - th, z, shade(color, -0.12), { highlight: false, lw: 0.6 });
  faceX(ctx, x + w, y + c, y + d - c, z - th, z, shade(color, -0.22), { highlight: false, lw: 0.6 });
  // expansion joints
  const joints = opts.joints ?? Math.max(1, Math.round(w / 1.2));
  for (let i = 1; i < joints; i++) {
    const jx = x + (i / joints) * w;
    const a = project(jx, y + c * 0.6, z + 0.002);
    const b = project(jx, y + d - c * 0.6, z + 0.002);
    ctx.save();
    ctx.strokeStyle = 'rgba(70,80,88,0.2)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }
  // speckles
  const n = Math.min(36, Math.round(w * d * 5));
  for (let i = 0; i < n; i++) {
    const sx = x + c + (((i * 37 + 13) % 97) / 97) * (w - c * 2);
    const sy = y + c + (((i * 53 + 7) % 89) / 89) * (d - c * 2);
    const p = project(sx, sy, z + 0.003);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.3)' : 'rgba(80,90,98,0.12)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 0.9 + (i % 2) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Soft ground shadow polygon under a rectangular object. */
export function groundShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  d: number,
  z: number,
  strength = 0.2,
): void {
  fillPoly(
    ctx,
    pts3([
      [x + 0.08, y + d - 0.04, z],
      [x + w + 0.14, y + d - 0.04, z],
      [x + w + 0.24, y + d + 0.16, z],
      [x + 0.16, y + d + 0.16, z],
    ]),
    `rgba(34,58,80,${strength})`,
  );
}

/** Small yellow warning diamond sign. */
export function warningDiamond(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  size = 7,
  color = M.safetyYellow,
): void {
  const p = project(x, y, z);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#2A2F34';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(-size, -size, size * 2, size * 2, 1.5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#2A2F34';
  ctx.font = `900 ${size * 1.5}px "Manrope", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', p.x, p.y + 0.5);
  ctx.restore();
}

/** Small round pressure/temperature gauge on a face. */
export function gauge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  r = 0.06,
  needle = 0.6,
  color = M.steelLight,
): void {
  const p = project(x, y, z);
  const rx = Math.max(3.5, r * 64);
  const ry = rx * 0.62;
  ctx.save();
  ctx.fillStyle = '#F8FAFB';
  ctx.strokeStyle = 'rgba(24,38,52,0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, rx * 0.72, ry * 0.72, 0, Math.PI * 0.9, Math.PI * 2.1);
  ctx.stroke();
  const ang = -Math.PI * 0.85 + needle * Math.PI * 1.7;
  ctx.strokeStyle = M.safetyRed;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + Math.cos(ang) * rx * 0.62, p.y + Math.sin(ang) * ry * 0.62);
  ctx.stroke();
  ctx.fillStyle = '#26333F';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Roof exhaust stack with cap. */
export function exhaustStack(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  h: number,
  r = 0.09,
  color = M.steel,
): void {
  const p = project(x, y, z);
  const top = project(x, y, z + h);
  const lw = Math.max(4, r * 128);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = shade(color, -0.32);
  ctx.lineWidth = lw + 1.6;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(top.x, top.y);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(top.x, top.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = Math.max(1, lw * 0.25);
  ctx.beginPath();
  ctx.moveTo(p.x - lw * 0.2, p.y);
  ctx.lineTo(top.x - lw * 0.2, top.y);
  ctx.stroke();
  // dark open top
  ctx.fillStyle = '#2A323A';
  ctx.beginPath();
  ctx.ellipse(top.x, top.y, lw * 0.5, lw * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = shade(color, -0.2);
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // rain cap
  ctx.fillStyle = shade(color, -0.12);
  ctx.beginPath();
  ctx.ellipse(top.x, top.y - lw * 0.42, lw * 0.72, lw * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Tiny roof vent / mushroom cap. */
export function roofVent(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  r = 0.1,
  h = 0.2,
  color = M.steel,
): void {
  const p = project(x, y, z);
  const top = project(x, y, z + h);
  const lw = Math.max(3, r * 110);
  ctx.save();
  ctx.strokeStyle = shade(color, -0.28);
  ctx.lineWidth = lw + 1.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(top.x, top.y);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(top.x, top.y);
  ctx.stroke();
  ctx.fillStyle = shade(color, 0.1);
  ctx.strokeStyle = 'rgba(24,38,52,0.35)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.ellipse(top.x, top.y - 1, lw * 0.9, lw * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Small glowing status LED with optional halo. */
export function statusLed(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  color: string,
  r = 2,
  glow = true,
): void {
  const p = project(x, y, z);
  ctx.save();
  if (glow) {
    ctx.fillStyle = alpha(color, 0.24);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.arc(p.x - r * 0.3, p.y - r * 0.3, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Rooftop pipe / conduit run with small supports. */
export function roofPipe(
  ctx: CanvasRenderingContext2D,
  points: P3[],
  color: string,
  radius = 0.025,
  supports = true,
): void {
  pipe(ctx, points, color, radius, { shadow: true, highlight: true, joints: true });
  if (!supports) return;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    const mz = (a[2] + b[2]) / 2;
    const p = project(mx, my, mz);
    ctx.save();
    ctx.fillStyle = M.steelDark;
    ctx.fillRect(p.x - 1.5, p.y + 1, 3, 5);
    ctx.restore();
  }
}

/** Tiny projected arrow / flow chevron on a face or roof. */
export function chevron(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  dir: 'x' | 'y' | 'up' = 'x',
  size = 0.12,
  color = M.safetyYellow,
): void {
  const p = project(x, y, z);
  const s = size * 64;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (dir === 'up') {
    ctx.moveTo(p.x - s * 0.6, p.y + s * 0.3);
    ctx.lineTo(p.x, p.y - s * 0.5);
    ctx.lineTo(p.x + s * 0.6, p.y + s * 0.3);
  } else if (dir === 'x') {
    ctx.moveTo(p.x - s * 0.6, p.y - s * 0.3);
    ctx.lineTo(p.x + s * 0.4, p.y);
    ctx.lineTo(p.x - s * 0.6, p.y + s * 0.3);
  } else {
    ctx.moveTo(p.x - s * 0.3, p.y - s * 0.5);
    ctx.lineTo(p.x, p.y + s * 0.4);
    ctx.lineTo(p.x + s * 0.3, p.y - s * 0.5);
  }
  ctx.stroke();
  ctx.restore();
}

/** Helper: convert tile-height units to projected pixels (for callers that need it). */
export function zPx(z: number): number {
  return z * HEIGHT_UNIT;
}

/** Re-export a few palette helpers so component files need one import. */
export { C, shade, alpha, mix, project };
export type { Vec2, P3 };
