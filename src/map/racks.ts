/* Realistic GPU rack sprites for the cutaway halls.
 *
 * Real AI racks are dark graphite/black cabinets packed with dense compute
 * trays, power shelves, cable management and liquid manifolds. Model identity
 * comes from the accent trim, tray layout and vendor-specific details rather
 * than a white cabinet body.
 */

import { GPU_SPECS } from '../game/gpus';
import type { GpuSpec, RackState } from '../game/types';
import { project } from './projection';
import { C, shade, alpha } from './palette';
import {
  fillPoly,
  strokePoly,
  pts3,
  drawBarrier,
  progressRingWorld,
  worldChip,
} from './primitives';
import {
  M,
  faceY,
  faceX,
  faceTop,
  metalBox,
  lineY,
  ventX,
  stencil,
  pipe,
  groundShadow,
  statusLed,
  dot,
} from './art/detail';

export interface RackSpriteCtx {
  ctx: CanvasRenderingContext2D;
  rack: RackState;
  cx: number;
  cy: number;
  row: number;
  col: number;
  pitchX: number;
  pitchY: number;
  time: number;
  zoom: number;
  detail: number;
  throttled: boolean;
  selected: boolean;
  hovered: boolean;
  dlc: boolean;
  rdhx: boolean;
  warmWater: boolean;
  reduceMotion: boolean;
  /** Extra height (in tile units) for the hall floor. */
  floorZ?: number;
}

export interface RackSpriteResult {
  width: number;
  depth: number;
  height: number;
  /** True if a real or pending rack exists; false for an empty slot. */
  occupied: boolean;
}

const RACK_HEIGHT: Record<string, number> = {
  H100: 1.04,
  H200: 1.04,
  MI300X: 0.94,
  B200: 1.15,
  GB200: 1.34,
  GB300: 1.4,
  VR: 1.52,
};

const RACK_LABEL: Record<string, string> = {
  H100: 'H100',
  H200: 'H200',
  MI300X: 'MI300',
  B200: 'B200',
  GB200: 'GB200',
  GB300: 'GB300',
  VR: 'RUBIN',
};

export function rackDimensions(pitchX: number, pitchY: number, model: string | null): { rw: number; rd: number; h: number } {
  const rw = Math.max(0.46, Math.min(0.68, pitchX * 0.82));
  const rd = Math.max(0.34, Math.min(0.5, pitchY * 0.56));
  const h = model ? RACK_HEIGHT[model] ?? 1.1 : 0.5;
  return { rw, rd, h };
}

/* ------------------------------------------------------------------ */
/* Static sprite cache (browser only; falls back to direct vector draw) */
/* ------------------------------------------------------------------ */

interface RackCacheEntry {
  canvas: HTMLCanvasElement;
  xMin: number;
  yMin: number;
  wWorld: number;
  hWorld: number;
}

const rackCache = new Map<string, RackCacheEntry>();
const RACK_CACHE_LIMIT = 160;

function createOffscreen(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || !document.createElement) return null;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/**
 * Draw a rack using a cached high-resolution sprite for the static cabinet art,
 * then add cheap dynamic overlays (selection, hover, throttle pulse, LED shimmer).
 * Empty slots and racks with pending work are drawn live.
 */
export function drawRackCached(c: RackSpriteCtx): RackSpriteResult {
  const { ctx, rack, cx, cy, time, zoom } = c;
  const floorZ = c.floorZ ?? 0.16;
  const hasPending = rack.queue.length > 0;
  if (!rack.model || hasPending) return drawRackSprite(c);

  const dims = rackDimensions(c.pitchX, c.pitchY, rack.model);
  const { rw, rd, h } = dims;
  const key = `${rack.model}|${rack.units}|${c.pitchX.toFixed(2)}|${c.pitchY.toFixed(2)}|${c.dlc ? 1 : 0}|${c.rdhx ? 1 : 0}|${c.warmWater ? 1 : 0}`;
  let entry = rackCache.get(key);
  if (!entry) {
    const S = 1.6;
    const half = rw / 2 + rd / 2;
    const xMin = -(half + 0.3) * 64;
    const xMax = (half + 0.3) * 64;
    const yMin = -(h + floorZ + 0.34) * 60 - 18;
    const yMax = (half + 0.38) * 32 + 18;
    const wWorld = xMax - xMin;
    const hWorld = yMax - yMin;
    const off = createOffscreen(wWorld * S, hWorld * S);
    if (!off) return drawRackSprite(c);
    const octx = off.getContext('2d');
    if (!octx) return drawRackSprite(c);
    octx.scale(S, S);
    octx.translate(-xMin, -yMin);
    drawRackSprite({
      ...c,
      ctx: octx,
      rack: { ...rack, slotIndex: 0 },
      cx: 0,
      cy: 0,
      row: 0,
      col: 0,
      time: 0,
      zoom: 1,
      detail: 1,
      throttled: false,
      selected: false,
      hovered: false,
      reduceMotion: true,
      floorZ,
    });
    entry = { canvas: off, xMin, yMin, wWorld, hWorld };
    if (rackCache.size >= RACK_CACHE_LIMIT) {
      const first = rackCache.keys().next().value;
      if (first !== undefined) rackCache.delete(first);
    }
    rackCache.set(key, entry);
  }

  const base = project(cx, cy, 0);
  ctx.drawImage(entry.canvas, base.x + entry.xMin, base.y + entry.yMin, entry.wWorld, entry.hWorld);

  const x0 = cx - rw / 2;
  const y0 = cy - rd / 2;
  const yF = y0 + rd;
  const xR = x0 + rw;
  const spec = GPU_SPECS[rack.model];
  const accent = spec?.accent ?? C.gold;
  const accentSoft = spec?.accentSoft ?? '#FFE39B';

  // selection / hover halo on the floor
  if (c.selected || c.hovered) {
    const ring = pts3([
      [x0 - 0.12, y0 - 0.08, floorZ + 0.004],
      [xR + 0.12, y0 - 0.08, floorZ + 0.004],
      [xR + 0.2, yF + 0.18, floorZ + 0.004],
      [x0 - 0.04, yF + 0.18, floorZ + 0.004],
    ]);
    fillPoly(ctx, ring, c.selected ? alpha(accent, 0.34) : 'rgba(255,255,255,0.42)');
    strokePoly(ctx, ring, c.selected ? accent : 'rgba(255,255,255,0.95)', c.selected ? 3 / zoom : 2 / zoom);
  }

  // throttle pulse
  if (c.throttled) {
    const pulse = c.reduceMotion ? 0.7 : 0.55 + 0.4 * Math.sin(time * 3.2 + (rack.slotIndex % 7));
    strokePoly(
      ctx,
      pts3([
        [x0 - 0.04, y0 - 0.02, floorZ + 0.02],
        [xR + 0.05, y0 - 0.02, floorZ + 0.02],
        [xR + 0.1, yF + 0.07, floorZ + 0.02],
        [x0 + 0.02, yF + 0.07, floorZ + 0.02],
      ]),
      alpha(C.amber, 0.55 + 0.35 * pulse),
      2.2 / zoom,
    );
  }

  // gentle LED shimmer near the top front (cheap, adds life without redrawing the rack)
  const blink = c.reduceMotion ? 0.8 : 0.5 + 0.5 * Math.sin(time * 1.7 + (rack.slotIndex % 11) * 0.8);
  const lp = project(cx, yF + 0.012, floorZ + h - 0.16);
  ctx.fillStyle = alpha(c.throttled ? C.amber : accentSoft, 0.16 + 0.24 * blink);
  ctx.beginPath();
  ctx.arc(lp.x, lp.y, 6.5, 0, Math.PI * 2);
  ctx.fill();

  return { width: rw, depth: rd, height: h, occupied: true };
}

/* ------------------------------------------------------------------ */
/* Shared cabinet shell                                               */
/* ------------------------------------------------------------------ */

function drawCabinetShell(
  ctx: CanvasRenderingContext2D,
  c: RackSpriteCtx,
  x0: number,
  y0: number,
  z0: number,
  rw: number,
  rd: number,
  h: number,
  accent: string,
  spec: GpuSpec,
): void {
  const xR = x0 + rw;
  const yF = y0 + rd;
  const zTop = z0 + h;
  const detail = c.detail;

  // soft contact shadow
  groundShadow(ctx, x0, y0, rw, rd, z0, 0.3);

  // dark plinth / leveling feet
  faceY(ctx, x0 + 0.025, xR - 0.025, yF - 0.005, z0, z0 + 0.05, '#14191E', {
    top: '#20272E',
    bottom: '#0C1014',
    outline: 'rgba(0,0,0,0.65)',
    lw: 0.6,
    highlight: false,
  });
  faceX(ctx, xR - 0.005, y0 + 0.025, yF - 0.03, z0, z0 + 0.05, '#0E1216', {
    top: '#171C22',
    bottom: '#080B0E',
    outline: 'rgba(0,0,0,0.65)',
    lw: 0.6,
    highlight: false,
  });
  faceTop(ctx, x0 + 0.025, y0 + 0.025, z0 + 0.05, rw - 0.05, rd - 0.05, '#1A2026', {
    sheen: false,
    outline: 'rgba(0,0,0,0.5)',
    lw: 0.5,
  });
  // leveling feet
  for (const fx of [x0 + 0.05, xR - 0.07]) {
    faceY(ctx, fx, fx + 0.025, yF + 0.004, z0, z0 + 0.022, '#2A323A', { highlight: false, lw: 0.3 });
  }

  // main graphite cabinet body
  metalBox(ctx, x0, y0, z0 + 0.045, rw, rd, h - 0.045, M.rackBlack, {
    top: '#3A444F',
    left: '#2B333C',
    right: '#171C22',
    outline: 'rgba(5,8,12,0.88)',
    lw: 1.0,
    bevel: true,
  });

  // ---- side panel (+x face) ----
  faceX(ctx, xR + 0.002, y0 + 0.06, yF - 0.06, z0 + 0.09, zTop - 0.08, '#222A32', {
    top: '#2F3842',
    bottom: '#171D23',
    outline: 'rgba(0,0,0,0.5)',
    lw: 0.6,
    highlight: false,
  });
  // model accent stripe near the front edge of the side panel
  faceX(ctx, xR + 0.004, yF - 0.085, yF - 0.06, z0 + 0.1, zTop - 0.09, accent, {
    top: shade(accent, 0.16),
    bottom: shade(accent, -0.18),
    highlight: false,
    lw: 0.4,
  });
  // side vent groups
  const sideVentTop = z0 + h * 0.62;
  const sideVentBottom = z0 + h * 0.3;
  ventX(ctx, xR + 0.003, y0 + 0.13, yF - 0.13, sideVentBottom, sideVentBottom + 0.15, {
    slats: 4,
    raised: false,
    dark: '#12171C',
    light: 'rgba(255,255,255,0.12)',
    lw: 0.55,
  });
  ventX(ctx, xR + 0.003, y0 + 0.13, yF - 0.13, sideVentTop, sideVentTop + 0.15, {
    slats: 4,
    raised: false,
    dark: '#12171C',
    light: 'rgba(255,255,255,0.1)',
    lw: 0.55,
  });
  // side handle
  lineY(ctx, xR + 0.006, yF - 0.12, z0 + h * 0.46, z0 + h * 0.56, 'rgba(0,0,0,0.55)', 3.2);
  lineY(ctx, xR + 0.006, yF - 0.12, z0 + h * 0.46, z0 + h * 0.56, M.steelMid, 1.8);
  // horizontal side seams
  for (const t of [0.34, 0.67]) {
    const a = project(xR + 0.004, y0 + 0.06, z0 + h * t);
    const b = project(xR + 0.004, yF - 0.06, z0 + h * t);
    ctx.save();
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }
  // rack-scale side cable channel
  if (spec.kind === 'rackscale') {
    pipe(
      ctx,
      [
        [xR + 0.018, y0 + 0.11, z0 + 0.12],
        [xR + 0.018, y0 + 0.11, zTop - 0.12],
      ],
      M.cable,
      0.012,
      { shadow: false, highlight: true },
    );
    pipe(
      ctx,
      [
        [xR + 0.018, y0 + 0.16, z0 + 0.12],
        [xR + 0.018, y0 + 0.16, zTop - 0.12],
      ],
      M.fiber,
      0.009,
      { shadow: false, highlight: false },
    );
  }

  // ---- top cap ----
  faceTop(ctx, x0 + 0.045, y0 + 0.045, zTop + 0.003, rw - 0.09, rd - 0.09, '#2A323B', {
    outline: 'rgba(0,0,0,0.45)',
    lw: 0.6,
    sheen: false,
  });
  // bold model accent band along the front edge of the roof (reads at overview zoom)
  faceTop(ctx, x0 + 0.035, yF - 0.085, zTop + 0.006, rw - 0.07, 0.07, accent, {
    outline: 'rgba(0,0,0,0.4)',
    lw: 0.5,
    sheen: false,
  });
  const bandA = project(x0 + 0.045, yF - 0.085, zTop + 0.008);
  const bandB = project(xR - 0.045, yF - 0.085, zTop + 0.008);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(bandA.x, bandA.y);
  ctx.lineTo(bandB.x, bandB.y);
  ctx.stroke();
  ctx.restore();
  // roof seams
  for (const t of [0.36, 0.68]) {
    const a = project(x0 + 0.05, y0 + rd * t, zTop + 0.005);
    const b = project(xR - 0.05, y0 + rd * t, zTop + 0.005);
    ctx.save();
    ctx.strokeStyle = 'rgba(0,0,0,0.24)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }
  // lifting eyes
  for (const [lx, ly] of [
    [x0 + 0.08, y0 + 0.08],
    [xR - 0.08, y0 + 0.08],
    [x0 + 0.08, yF - 0.12],
    [xR - 0.08, yF - 0.12],
  ]) {
    dot(ctx, lx, ly, zTop + 0.008, 1.25, 'rgba(180,200,215,0.5)');
  }
  // small roof vent slots on air racks
  if (spec.kind === 'node') {
    for (let i = 0; i < 3; i++) {
      const vy = y0 + 0.16 + i * 0.045;
      const a = project(x0 + rw * 0.32, vy, zTop + 0.008);
      const b = project(xR - rw * 0.32, vy, zTop + 0.008);
      ctx.save();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // liquid manifold ports on the roof
    for (const px of [x0 + rw * 0.3, x0 + rw * 0.7]) {
      const p = project(px, y0 + 0.13, zTop + 0.01);
      ctx.save();
      ctx.fillStyle = '#14191E';
      ctx.strokeStyle = alpha(accent, 0.8);
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 4.2, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
  // small top status LED
  statusLed(ctx, xR - 0.075, yF - 0.115, zTop + 0.012, c.throttled ? M.ledAmber : M.ledGreen, 1.2, false);

  // subtle detail-only roof label
  if (detail > 0.7) {
    const label = RACK_LABEL[spec.id] ?? spec.shortName;
    stencil(ctx, label, x0 + rw * 0.5, y0 + 0.1, zTop + 0.012, {
      size: 4.0,
      color: alpha(accent, 0.9),
      bold: true,
    });
  }
}

/* ------------------------------------------------------------------ */
/* Front frame, PDU strip and top-of-rack switch                      */
/* ------------------------------------------------------------------ */

interface FrontBounds {
  fx0: number;
  fx1: number;
  zBay0: number;
  zBay1: number;
  zBase: number;
  zTop: number;
  yF: number;
}

function drawFrontFrame(
  ctx: CanvasRenderingContext2D,
  c: RackSpriteCtx,
  x0: number,
  y0: number,
  z0: number,
  rw: number,
  rd: number,
  h: number,
  accent: string,
  accentSoft: string,
  spec: GpuSpec,
): FrontBounds {
  const xR = x0 + rw;
  const yF = y0 + rd;
  const detail = c.detail;

  // outer dark bezel
  faceY(ctx, x0 + 0.012, xR - 0.012, yF + 0.002, z0 + 0.055, z0 + h - 0.012, '#161B21', {
    top: '#242C34',
    bottom: '#0E1217',
    outline: 'rgba(0,0,0,0.7)',
    lw: 0.8,
    highlight: false,
  });

  // model accent vertical rails
  faceY(ctx, x0 + 0.018, x0 + 0.04, yF + 0.005, z0 + 0.075, z0 + h - 0.03, accent, {
    top: shade(accent, 0.2),
    bottom: shade(accent, -0.2),
    highlight: false,
    lw: 0.4,
  });
  faceY(ctx, xR - 0.04, xR - 0.018, yF + 0.005, z0 + 0.075, z0 + h - 0.03, accent, {
    top: shade(accent, 0.2),
    bottom: shade(accent, -0.2),
    highlight: false,
    lw: 0.4,
  });

  const fx0 = x0 + 0.055;
  const fx1 = xR - 0.055;
  const zBase = z0 + 0.085;
  const zTop = z0 + h - 0.045;

  // recessed bay background
  faceY(ctx, fx0, fx1, yF + 0.004, zBase, zTop, '#0D1115', {
    top: '#161C22',
    bottom: '#080B0E',
    outline: 'rgba(0,0,0,0.75)',
    lw: 0.7,
    highlight: false,
  });

  // inner mounting rails
  faceY(ctx, fx0, fx0 + 0.012, yF + 0.007, zBase + 0.04, zTop - 0.045, '#252D35', {
    highlight: false,
    lw: 0.3,
  });
  faceY(ctx, fx1 - 0.012, fx1, yF + 0.007, zBase + 0.04, zTop - 0.045, '#252D35', {
    highlight: false,
    lw: 0.3,
  });
  if (detail > 0.45) {
    const holes = Math.max(4, Math.round((zTop - zBase) / 0.07));
    for (let i = 0; i < holes; i++) {
      const hz = zBase + 0.06 + (i / Math.max(1, holes - 1)) * (zTop - zBase - 0.12);
      dot(ctx, fx0 + 0.006, yF + 0.01, hz, 0.7, 'rgba(150,175,195,0.35)');
      dot(ctx, fx1 - 0.006, yF + 0.01, hz, 0.7, 'rgba(150,175,195,0.35)');
    }
  }

  // ---- bottom PDU strip ----
  const pduZ0 = zBase + 0.004;
  const pduZ1 = zBase + 0.038;
  faceY(ctx, fx0 + 0.006, fx1 - 0.006, yF + 0.008, pduZ0, pduZ1, '#1B2128', {
    top: '#2A323B',
    bottom: '#12171C',
    outline: 'rgba(0,0,0,0.55)',
    lw: 0.45,
    highlight: false,
  });
  const outlets = 6;
  for (let i = 0; i < outlets; i++) {
    const ox = fx0 + 0.018 + (i / outlets) * (fx1 - fx0 - 0.07);
    faceY(ctx, ox, ox + 0.018, yF + 0.011, pduZ0 + 0.009, pduZ1 - 0.009, '#0D1115', {
      highlight: false,
      lw: 0.25,
    });
  }
  statusLed(ctx, fx1 - 0.024, yF + 0.012, (pduZ0 + pduZ1) / 2, c.throttled ? M.ledAmber : M.ledGreen, 1.0, false);

  // ---- top-of-rack switch strip ----
  const torZ0 = zTop - 0.043;
  const torZ1 = zTop - 0.004;
  faceY(ctx, fx0 + 0.006, fx1 - 0.006, yF + 0.008, torZ0, torZ1, '#232B33', {
    top: '#343F4B',
    bottom: '#171C22',
    outline: 'rgba(0,0,0,0.6)',
    lw: 0.45,
    highlight: false,
  });
  // thin accent line along the switch top
  faceY(ctx, fx0 + 0.01, fx1 - 0.01, yF + 0.011, torZ1 - 0.008, torZ1 - 0.003, accent, {
    highlight: false,
    lw: 0.2,
  });
  // switch ports
  const portCount = 7;
  for (let i = 0; i < portCount; i++) {
    const px = fx0 + 0.016 + i * 0.017;
    faceY(ctx, px, px + 0.011, yF + 0.011, torZ0 + 0.009, torZ1 - 0.012, '#0B0F13', {
      highlight: false,
      lw: 0.2,
    });
    if (i % 2 === 0) {
      dot(ctx, px + 0.0055, yF + 0.013, torZ0 + 0.007, 0.7, i % 4 === 0 ? M.ledGreen : M.ledAmber);
    }
  }
  // model nameplate on the right of the ToR strip
  const label = RACK_LABEL[spec.id] ?? spec.shortName;
  stencil(ctx, label, fx1 - 0.012, yF + 0.014, (torZ0 + torZ1) / 2, {
    size: spec.kind === 'rackscale' ? 4.4 : 4.0,
    color: accentSoft,
    bold: true,
    align: 'right',
    bg: 'rgba(8,12,16,0.78)',
    border: alpha(accent, 0.5),
    padX: 1.5,
    padY: 0.8,
  });

  return {
    fx0,
    fx1,
    zBay0: pduZ1 + 0.01,
    zBay1: torZ0 - 0.01,
    zBase,
    zTop,
    yF,
  };
}

/* ------------------------------------------------------------------ */
/* Node racks: 4 chunky 8-GPU server bays                             */
/* ------------------------------------------------------------------ */

function drawNodeBays(
  ctx: CanvasRenderingContext2D,
  c: RackSpriteCtx,
  b: FrontBounds,
  spec: GpuSpec,
  accent: string,
  accentSoft: string,
): void {
  const { fx0, fx1, zBay0, zBay1, yF } = b;
  const detail = c.detail;
  const bays = 4;
  const gap = 0.016;
  const bayH = (zBay1 - zBay0 - gap * (bays - 1)) / bays;
  const installed = Math.max(0, Math.min(bays, c.rack.units));
  const pendingAdd = c.rack.queue.some((q) => q.action === 'addNode');

  for (let i = 0; i < bays; i++) {
    const zb1 = zBay1 - i * (bayH + gap);
    const zb0 = zb1 - bayH;
    if (i < installed) {
      // recessed bay
      faceY(ctx, fx0 + 0.004, fx1 - 0.004, yF + 0.006, zb0 + 0.004, zb1 - 0.004, '#151A20', {
        top: '#1D242B',
        bottom: '#0C1014',
        outline: 'rgba(0,0,0,0.65)',
        lw: 0.45,
        highlight: false,
      });
      // dark server faceplate
      faceY(ctx, fx0 + 0.012, fx1 - 0.012, yF + 0.009, zb0 + 0.01, zb1 - 0.01, '#2D3640', {
        top: '#434F5C',
        bottom: '#1E252C',
        outline: 'rgba(0,0,0,0.6)',
        lw: 0.5,
        highlight: true,
      });
      // model accent top trim
      faceY(ctx, fx0 + 0.016, fx1 - 0.016, yF + 0.012, zb1 - 0.028, zb1 - 0.017, accent, {
        top: shade(accent, 0.18),
        bottom: shade(accent, -0.12),
        highlight: false,
        lw: 0.3,
      });
      // bottom accent line
      faceY(ctx, fx0 + 0.016, fx1 - 0.016, yF + 0.012, zb0 + 0.012, zb0 + 0.018, shade(accent, -0.12), {
        highlight: false,
        lw: 0.2,
      });

      // rack ears / handles
      const handleZ0 = zb0 + 0.03;
      const handleZ1 = zb1 - 0.036;
      for (const hx of [fx0 + 0.018, fx1 - 0.03]) {
        faceY(ctx, hx, hx + 0.012, yF + 0.013, handleZ0, handleZ1, M.steelLight, {
          top: '#FFFFFF',
          bottom: '#AEBBC5',
          outline: 'rgba(0,0,0,0.55)',
          lw: 0.35,
          highlight: false,
        });
      }

      // GPU module bank
      const modX0 = fx0 + 0.04;
      const modX1 = fx1 - 0.075;
      const modCount = 4;
      const modGap = 0.008;
      const modW = (modX1 - modX0 - modGap * (modCount - 1)) / modCount;
      const modZ0 = zb0 + 0.026;
      const modZ1 = zb1 - 0.036;

      for (let m = 0; m < modCount; m++) {
        const mx0 = modX0 + m * (modW + modGap);
        const mx1 = mx0 + modW;
        // module base
        faceY(ctx, mx0, mx1, yF + 0.013, modZ0, modZ1, '#1B2229', {
          top: '#262F38',
          bottom: '#11161B',
          outline: 'rgba(0,0,0,0.55)',
          lw: 0.35,
          highlight: false,
        });

        if (spec.id === 'MI300X') {
          // ruby module with 2x2 white chiplet dots
          faceY(ctx, mx0 + 0.006, mx1 - 0.006, yF + 0.016, modZ0 + 0.008, modZ1 - 0.008, '#4A2028', {
            top: '#6A2C38',
            bottom: '#2E1319',
            outline: 'rgba(0,0,0,0.5)',
            lw: 0.3,
            highlight: false,
          });
          const dotW = Math.max(0.008, modW * 0.2);
          const dotH = Math.max(0.012, (modZ1 - modZ0) * 0.2);
          for (let dx = 0; dx < 2; dx++) {
            for (let dz = 0; dz < 2; dz++) {
              const qx = mx0 + modW * (0.28 + dx * 0.32);
              const qz = modZ0 + (modZ1 - modZ0) * (0.3 + dz * 0.3);
              faceY(ctx, qx, qx + dotW, yF + 0.019, qz, qz + dotH, '#F2F6F8', {
                highlight: false,
                lw: 0.2,
              });
            }
          }
          // ruby trim strip
          faceY(ctx, mx0 + 0.006, mx1 - 0.006, yF + 0.02, modZ1 - 0.012, modZ1 - 0.006, accent, {
            highlight: false,
            lw: 0.2,
          });
        } else if (spec.id === 'B200') {
          // dense leaf-green heatsink fins
          const fins = 5;
          for (let f = 0; f < fins; f++) {
            const fx = mx0 + modW * (0.14 + f * 0.16);
            faceY(ctx, fx, fx + modW * 0.075, yF + 0.016, modZ0 + 0.008, modZ1 - 0.008, f % 2 === 0 ? accent : shade(accent, -0.18), {
              top: shade(accent, 0.18),
              bottom: shade(accent, -0.25),
              highlight: false,
              lw: 0.25,
            });
          }
          // dark center spine
          faceY(ctx, mx0 + modW * 0.44, mx0 + modW * 0.56, yF + 0.018, modZ0 + 0.006, modZ1 - 0.006, '#10151A', {
            highlight: false,
            lw: 0.2,
          });
        } else {
          // H100 / H200: gold or orange heatsink fins
          const fins = 4;
          for (let f = 0; f < fins; f++) {
            const fx = mx0 + modW * (0.14 + f * 0.2);
            faceY(ctx, fx, fx + modW * 0.1, yF + 0.016, modZ0 + 0.008, modZ1 - 0.008, f % 2 === 0 ? accent : shade(accent, -0.14), {
              top: shade(accent, 0.2),
              bottom: shade(accent, -0.22),
              highlight: false,
              lw: 0.25,
            });
          }
          // H200 gets a thin white double stripe; H100 gets a bright gold edge
          if (spec.id === 'H200') {
            faceY(ctx, mx0 + modW * 0.12, mx0 + modW * 0.88, yF + 0.018, modZ1 - 0.018, modZ1 - 0.014, '#F2F6F8', {
              highlight: false,
              lw: 0.2,
            });
            faceY(ctx, mx0 + modW * 0.12, mx0 + modW * 0.88, yF + 0.018, modZ1 - 0.026, modZ1 - 0.022, '#C9D3DB', {
              highlight: false,
              lw: 0.2,
            });
          } else {
            faceY(ctx, mx0 + modW * 0.12, mx0 + modW * 0.88, yF + 0.018, modZ1 - 0.016, modZ1 - 0.011, '#FFE9B0', {
              highlight: false,
              lw: 0.2,
            });
          }
        }

        // tiny module LED
        const ledColor = c.throttled ? M.ledAmber : m % 2 === 0 ? M.ledGreen : accentSoft;
        faceY(ctx, mx0 + 0.006, mx0 + 0.014, yF + 0.02, modZ1 - 0.022, modZ1 - 0.014, ledColor, {
          highlight: false,
          lw: 0.2,
        });
      }

      // right-hand PSU / drive bay column
      const rx0 = modX1 + 0.012;
      const rx1 = fx1 - 0.034;
      if (rx1 > rx0 + 0.01) {
        const psuCount = 2;
        const psuGap = 0.008;
        const psuH = (modZ1 - modZ0 - psuGap * (psuCount - 1)) / psuCount;
        for (let p = 0; p < psuCount; p++) {
          const pz0 = modZ0 + p * (psuH + psuGap);
          const pz1 = pz0 + psuH;
          faceY(ctx, rx0, rx1, yF + 0.014, pz0, pz1, '#20272E', {
            top: '#2F3842',
            bottom: '#14191E',
            outline: 'rgba(0,0,0,0.5)',
            lw: 0.3,
            highlight: false,
          });
          // PSU handle
          faceY(ctx, rx0 + 0.008, rx1 - 0.008, yF + 0.017, pz0 + psuH * 0.42, pz0 + psuH * 0.56, M.steelMid, {
            highlight: false,
            lw: 0.2,
          });
          // PSU LED
          faceY(ctx, rx0 + 0.008, rx0 + 0.016, yF + 0.018, pz1 - 0.016, pz1 - 0.008, p % 2 === 0 ? M.ledGreen : M.ledBlue, {
            highlight: false,
            lw: 0.2,
          });
        }
        // small asset-tag plate on the right column
        if (detail > 0.55) {
          faceY(ctx, rx0, rx1, yF + 0.019, modZ1 - 0.034, modZ1 - 0.016, '#DCE3E8', {
            top: '#FFFFFF',
            bottom: '#AEBBC5',
            outline: 'rgba(0,0,0,0.45)',
            lw: 0.25,
            highlight: false,
          });
          faceY(ctx, rx0 + 0.004, rx1 - 0.004, yF + 0.021, modZ1 - 0.028, modZ1 - 0.024, accent, {
            highlight: false,
            lw: 0.15,
          });
        }
      }

      // bottom vent slats
      if (detail > 0.35) {
        for (let k = 0; k < 2; k++) {
          const vz = zb0 + 0.024 + k * 0.008;
          const a = project(fx0 + 0.04, yF + 0.014, vz);
          const b = project(fx1 - 0.04, yF + 0.014, vz);
          ctx.save();
          ctx.strokeStyle = 'rgba(0,0,0,0.35)';
          ctx.lineWidth = 0.55;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
          ctx.restore();
        }
      }
    } else {
      // empty recessed node bay
      faceY(ctx, fx0 + 0.004, fx1 - 0.004, yF + 0.006, zb0 + 0.004, zb1 - 0.004, '#0D1115', {
        top: '#12171C',
        bottom: '#080B0E',
        outline: 'rgba(0,0,0,0.7)',
        lw: 0.45,
        highlight: false,
      });
      // inner shadow panel
      faceY(ctx, fx0 + 0.02, fx1 - 0.02, yF + 0.008, zb0 + 0.02, zb1 - 0.02, '#0A0D11', {
        highlight: false,
        lw: 0.25,
      });
      // mounting rails
      faceY(ctx, fx0 + 0.008, fx0 + 0.018, yF + 0.01, zb0 + 0.012, zb1 - 0.012, '#242C34', {
        highlight: false,
        lw: 0.25,
      });
      faceY(ctx, fx1 - 0.018, fx1 - 0.008, yF + 0.01, zb0 + 0.012, zb1 - 0.012, '#242C34', {
        highlight: false,
        lw: 0.25,
      });
      // shelf line
      const shelf = project(fx0 + 0.02, yF + 0.012, zb0 + 0.022);
      const shelfB = project(fx1 - 0.02, yF + 0.012, zb0 + 0.022);
      ctx.save();
      ctx.strokeStyle = 'rgba(120,145,165,0.24)';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(shelf.x, shelf.y);
      ctx.lineTo(shelfB.x, shelfB.y);
      ctx.stroke();
      ctx.restore();
      // plus sign
      const cp = project((fx0 + fx1) / 2, yF + 0.013, (zb0 + zb1) / 2);
      const s = 3.2;
      ctx.save();
      ctx.strokeStyle = pendingAdd && i === installed ? accent : 'rgba(140,165,185,0.42)';
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cp.x - s, cp.y);
      ctx.lineTo(cp.x + s, cp.y);
      ctx.moveTo(cp.x, cp.y - s);
      ctx.lineTo(cp.x, cp.y + s);
      ctx.stroke();
      ctx.restore();
      if (pendingAdd && i === installed) {
        faceY(ctx, fx0 + 0.004, fx1 - 0.004, yF + 0.012, zb0 + 0.004, zb1 - 0.004, shade(accent, -0.55), {
          highlight: false,
          lw: 0.3,
        });
        strokePoly(
          ctx,
          pts3([
            [fx0 + 0.004, yF + 0.014, zb0 + 0.004],
            [fx1 - 0.004, yF + 0.014, zb0 + 0.004],
            [fx1 - 0.004, yF + 0.014, zb1 - 0.004],
            [fx0 + 0.004, yF + 0.014, zb1 - 0.004],
          ]),
          accent,
          1.1 / Math.max(0.6, c.zoom),
          true,
          [4 / Math.max(0.6, c.zoom), 3 / Math.max(0.6, c.zoom)],
        );
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* Rack-scale systems: GB200 / GB300 / Vera Rubin NVL72               */
/* ------------------------------------------------------------------ */

function drawRackScaleFront(
  ctx: CanvasRenderingContext2D,
  c: RackSpriteCtx,
  b: FrontBounds,
  spec: GpuSpec,
  accent: string,
  accentSoft: string,
): void {
  const { fx0, fx1, zBay0, zBay1, yF } = b;
  const detail = c.detail;
  const isVR = spec.id === 'VR';
  const isGB300 = spec.id === 'GB300';

  // recessed dark interior
  faceY(ctx, fx0, fx1, yF + 0.006, zBay0, zBay1, '#0C1014', {
    top: '#151B21',
    bottom: '#070A0D',
    outline: 'rgba(0,0,0,0.75)',
    lw: 0.6,
    highlight: false,
  });

  // ---- power shelves at the bottom ----
  const shelfH = isVR ? 0.16 : 0.13;
  const shelfZ0 = zBay0 + 0.008;
  const shelfZ1 = shelfZ0 + shelfH;
  const shelves = isVR ? 4 : isGB300 ? 8 : 6;
  const shelfGap = 0.008;
  const shelfW = (fx1 - fx0 - 0.02 - shelfGap * (shelves - 1)) / shelves;

  for (let i = 0; i < shelves; i++) {
    const sx0 = fx0 + 0.01 + i * (shelfW + shelfGap);
    const sx1 = sx0 + shelfW;
    if (isVR) {
      // orange power shelves
      faceY(ctx, sx0, sx1, yF + 0.01, shelfZ0, shelfZ1, i % 2 === 0 ? M.safetyOrange : shade(M.safetyOrange, 0.08), {
        top: '#FFB36B',
        bottom: '#C86A1E',
        outline: 'rgba(0,0,0,0.55)',
        lw: 0.45,
        highlight: true,
      });
      faceY(ctx, sx0 + 0.012, sx1 - 0.012, yF + 0.013, shelfZ0 + shelfH * 0.42, shelfZ0 + shelfH * 0.56, '#FFE0C2', {
        highlight: false,
        lw: 0.25,
      });
      faceY(ctx, sx0 + 0.012, sx0 + 0.024, yF + 0.014, shelfZ0 + 0.02, shelfZ1 - 0.02, '#2A1A10', {
        highlight: false,
        lw: 0.2,
      });
      statusLed(ctx, sx1 - 0.018, yF + 0.014, shelfZ1 - 0.028, M.ledGreen, 0.9, false);
    } else {
      // dark power shelves with accent trim
      faceY(ctx, sx0, sx1, yF + 0.01, shelfZ0, shelfZ1, '#252D35', {
        top: '#3A4552',
        bottom: '#161B21',
        outline: 'rgba(0,0,0,0.6)',
        lw: 0.45,
        highlight: true,
      });
      faceY(ctx, sx0 + 0.008, sx1 - 0.008, yF + 0.013, shelfZ1 - 0.026, shelfZ1 - 0.014, accent, {
        top: shade(accent, 0.18),
        bottom: shade(accent, -0.12),
        highlight: false,
        lw: 0.25,
      });
      faceY(ctx, sx0 + 0.012, sx0 + 0.024, yF + 0.014, shelfZ0 + 0.018, shelfZ1 - 0.018, '#11161B', {
        highlight: false,
        lw: 0.2,
      });
      faceY(ctx, sx0 + 0.03, sx1 - 0.012, yF + 0.014, shelfZ0 + shelfH * 0.44, shelfZ0 + shelfH * 0.56, '#4A5560', {
        highlight: false,
        lw: 0.2,
      });
      statusLed(ctx, sx1 - 0.016, yF + 0.014, shelfZ1 - 0.03, i % 2 === 0 ? M.ledGreen : M.ledBlue, 0.85, false);
    }
  }

  // ---- compute trays / blades ----
  const trayZ0 = shelfZ1 + 0.018;
  const trayZ1 = zBay1 - 0.008;

  if (isVR) {
    // Vera Rubin: vertical blade / silver fin look, fanless
    const bladeCount = 9;
    const bladeGap = 0.006;
    const bladeW = (fx1 - fx0 - 0.02 - bladeGap * (bladeCount - 1)) / bladeCount;
    for (let j = 0; j < bladeCount; j++) {
      const bx0 = fx0 + 0.01 + j * (bladeW + bladeGap);
      const bx1 = bx0 + bladeW;
      faceY(ctx, bx0, bx1, yF + 0.01, trayZ0, trayZ1, j % 2 === 0 ? '#2A2438' : '#231E30', {
        top: '#3D3354',
        bottom: '#17131F',
        outline: 'rgba(0,0,0,0.55)',
        lw: 0.4,
        highlight: false,
      });
      // silver fin stack
      faceY(ctx, bx0 + bladeW * 0.22, bx0 + bladeW * 0.44, yF + 0.013, trayZ0 + 0.025, trayZ1 - 0.025, '#C9D3DB', {
        top: '#F2F6F8',
        bottom: '#8E9CA8',
        outline: 'rgba(0,0,0,0.35)',
        lw: 0.25,
        highlight: false,
      });
      faceY(ctx, bx0 + bladeW * 0.56, bx0 + bladeW * 0.72, yF + 0.013, trayZ0 + 0.025, trayZ1 - 0.025, '#AEBBC5', {
        top: '#E8EEF2',
        bottom: '#7E8D99',
        outline: 'rgba(0,0,0,0.3)',
        lw: 0.25,
        highlight: false,
      });
      // violet blade edge
      faceY(ctx, bx0 + 0.004, bx0 + bladeW * 0.14, yF + 0.014, trayZ0 + 0.012, trayZ1 - 0.012, accent, {
        top: shade(accent, 0.22),
        bottom: shade(accent, -0.2),
        highlight: false,
        lw: 0.2,
      });
      // blade LEDs
      if (detail > 0.3) {
        const leds = 4;
        for (let k = 0; k < leds; k++) {
          const lz = trayZ0 + 0.08 + (k / Math.max(1, leds - 1)) * (trayZ1 - trayZ0 - 0.16);
          faceY(ctx, bx1 - 0.016, bx1 - 0.008, yF + 0.015, lz, lz + 0.012, k % 2 === 0 ? M.ledGreen : accentSoft, {
            highlight: false,
            lw: 0.15,
          });
        }
      }
    }
    // central silver/violet NVLink spine
    const midX = (fx0 + fx1) / 2;
    faceY(ctx, midX - 0.016, midX + 0.016, yF + 0.016, trayZ0, trayZ1, '#DCE3E8', {
      top: '#FFFFFF',
      bottom: '#9AA8B3',
      outline: 'rgba(0,0,0,0.55)',
      lw: 0.45,
      highlight: true,
    });
    faceY(ctx, midX - 0.005, midX + 0.005, yF + 0.018, trayZ0 + 0.02, trayZ1 - 0.02, accent, {
      highlight: false,
      lw: 0.2,
    });
    // spine connector blocks
    for (let k = 0; k < 6; k++) {
      const cz = trayZ0 + 0.06 + (k / 5) * (trayZ1 - trayZ0 - 0.12);
      faceY(ctx, midX - 0.012, midX + 0.012, yF + 0.02, cz - 0.012, cz + 0.012, '#1A2026', {
        highlight: false,
        lw: 0.2,
      });
    }
    // prominent warm manifold strips on the front edges
    faceY(ctx, fx0 + 0.002, fx0 + 0.026, yF + 0.02, shelfZ0, trayZ1, '#FF8A5C', {
      top: '#FFC0A0',
      bottom: '#C25F35',
      outline: 'rgba(0,0,0,0.45)',
      lw: 0.35,
      highlight: true,
    });
    faceY(ctx, fx1 - 0.026, fx1 - 0.002, yF + 0.02, shelfZ0, trayZ1, '#FFA36F', {
      top: '#FFD0B4',
      bottom: '#C97745',
      outline: 'rgba(0,0,0,0.45)',
      lw: 0.35,
      highlight: true,
    });
  } else {
    // GB200 / GB300: 18 thin compute trays
    const trays = 18;
    const trayGap = 0.006;
    const trayH = (trayZ1 - trayZ0 - trayGap * (trays - 1)) / trays;
    const spineColor = isGB300 ? '#F5E8C2' : '#E8F1F5';
    const midX = (fx0 + fx1) / 2;

    for (let i = 0; i < trays; i++) {
      const tz0 = trayZ0 + i * (trayH + trayGap);
      const tz1 = tz0 + trayH;
      const bright = i % 3 === 0;
      faceY(ctx, fx0 + 0.008, fx1 - 0.008, yF + 0.009, tz0, tz1, bright ? '#2C3540' : '#242C35', {
        top: '#3A4552',
        bottom: '#1A2027',
        outline: 'rgba(0,0,0,0.5)',
        lw: 0.3,
        highlight: false,
      });
      // accent top edge
      faceY(ctx, fx0 + 0.012, fx1 - 0.012, yF + 0.011, tz1 - 0.008, tz1 - 0.003, bright ? accent : shade(accent, -0.2), {
        highlight: false,
        lw: 0.2,
      });
      if (detail > 0.25) {
        // vent slots on the left side of each tray
        for (let k = 0; k < 3; k++) {
          const vx = fx0 + 0.018 + k * 0.014;
          faceY(ctx, vx, vx + 0.008, yF + 0.012, tz0 + trayH * 0.28, tz1 - trayH * 0.28, '#0E1216', {
            highlight: false,
            lw: 0.15,
          });
        }
        // tray LED
        const ledColor = i % 4 === 0 ? M.ledAmber : i % 3 === 0 ? M.ledBlue : M.ledGreen;
        faceY(ctx, fx1 - 0.022, fx1 - 0.014, yF + 0.012, tz0 + trayH * 0.32, tz1 - trayH * 0.32, ledColor, {
          highlight: false,
          lw: 0.15,
        });
      }
      // group divider every 6 trays
      if ((i + 1) % 6 === 0 && i < trays - 1) {
        const a = project(fx0 + 0.008, yF + 0.013, tz1 + trayGap * 0.5);
        const b = project(fx1 - 0.008, yF + 0.013, tz1 + trayGap * 0.5);
        ctx.save();
        ctx.strokeStyle = 'rgba(0,0,0,0.65)';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    // central NVLink spine
    faceY(ctx, midX - 0.018, midX + 0.018, yF + 0.013, trayZ0, trayZ1, spineColor, {
      top: shade(spineColor, 0.2),
      bottom: shade(spineColor, -0.2),
      outline: 'rgba(0,0,0,0.55)',
      lw: 0.45,
      highlight: true,
    });
    faceY(ctx, midX - 0.006, midX + 0.006, yF + 0.015, trayZ0 + 0.02, trayZ1 - 0.02, accent, {
      highlight: false,
      lw: 0.2,
    });
    // spine connector blocks
    for (let k = 0; k < 6; k++) {
      const cz = trayZ0 + 0.06 + (k / 5) * (trayZ1 - trayZ0 - 0.12);
      faceY(ctx, midX - 0.013, midX + 0.013, yF + 0.017, cz - 0.012, cz + 0.012, '#1A2026', {
        highlight: false,
        lw: 0.2,
      });
    }

    // GB300 gold DC busbar strip
    if (isGB300) {
      faceY(ctx, fx0 + 0.014, fx0 + 0.03, yF + 0.014, trayZ0, trayZ1, '#FFD15C', {
        top: '#FFE9A6',
        bottom: '#D9A62A',
        outline: 'rgba(0,0,0,0.45)',
        lw: 0.35,
        highlight: true,
      });
    }

    // liquid manifolds on the front edges (aqua supply / coral return)
    const supply = c.warmWater ? '#FF9A6E' : M.coolant;
    const ret = '#FF8066';
    faceY(ctx, fx0 + 0.002, fx0 + 0.024, yF + 0.018, shelfZ0, trayZ1, supply, {
      top: shade(supply, 0.24),
      bottom: shade(supply, -0.22),
      outline: 'rgba(0,0,0,0.45)',
      lw: 0.35,
      highlight: true,
    });
    faceY(ctx, fx1 - 0.024, fx1 - 0.002, yF + 0.018, shelfZ0, trayZ1, ret, {
      top: shade(ret, 0.24),
      bottom: shade(ret, -0.22),
      outline: 'rgba(0,0,0,0.45)',
      lw: 0.35,
      highlight: true,
    });
  }
}

/* ------------------------------------------------------------------ */
/* Liquid manifolds, hoses and rear-door heat exchangers              */
/* ------------------------------------------------------------------ */

function drawManifolds(
  ctx: CanvasRenderingContext2D,
  x0: number,
  xR: number,
  y0: number,
  yF: number,
  z0: number,
  h: number,
  supply: string,
  ret: string,
): void {
  const topZ = z0 + h + 0.022;
  const pipeR = 0.016;

  // vertical supply / return pipes on the front edges
  pipe(
    ctx,
    [
      [x0 - 0.012, yF + 0.018, z0 + 0.08],
      [x0 - 0.012, yF + 0.018, topZ],
    ],
    supply,
    pipeR,
    { shadow: true, highlight: true },
  );
  pipe(
    ctx,
    [
      [xR + 0.012, yF + 0.018, z0 + 0.08],
      [xR + 0.012, yF + 0.018, topZ],
    ],
    ret,
    pipeR,
    { shadow: true, highlight: true },
  );
  // top crossover pipe
  pipe(
    ctx,
    [
      [x0 - 0.012, yF + 0.018, topZ],
      [xR + 0.012, yF + 0.018, topZ],
    ],
    supply,
    pipeR,
    { shadow: true, highlight: true },
  );

  // clamps along the front edges
  for (const t of [0.2, 0.5, 0.8]) {
    const cz = z0 + 0.08 + t * (h - 0.08);
    faceY(ctx, x0 - 0.026, x0 + 0.004, yF + 0.02, cz - 0.012, cz + 0.012, '#1A2026', {
      highlight: false,
      lw: 0.3,
    });
    faceY(ctx, xR - 0.004, xR + 0.026, yF + 0.02, cz - 0.012, cz + 0.012, '#1A2026', {
      highlight: false,
      lw: 0.3,
    });
  }

  // manifold valve block at the top center
  const midX = (x0 + xR) / 2;
  faceY(ctx, midX - 0.032, midX + 0.032, yF + 0.022, topZ - 0.026, topZ + 0.018, '#2A323B', {
    top: '#3D4854',
    bottom: '#171C22',
    outline: 'rgba(0,0,0,0.55)',
    lw: 0.4,
    highlight: false,
  });
  statusLed(ctx, midX, yF + 0.026, topZ - 0.004, M.ledGreen, 1.1, false);

  // short CDU hoses curving down the sides
  pipe(
    ctx,
    [
      [xR + 0.012, yF + 0.018, topZ - 0.02],
      [xR + 0.052, yF + 0.018, topZ - 0.08],
      [xR + 0.052, y0 + 0.12, topZ - 0.16],
      [xR + 0.02, y0 + 0.1, z0 + h - 0.26],
    ],
    ret,
    0.011,
    { shadow: true, highlight: true },
  );
  pipe(
    ctx,
    [
      [x0 - 0.012, yF + 0.018, topZ - 0.02],
      [x0 - 0.05, yF + 0.018, topZ - 0.08],
      [x0 - 0.05, y0 + 0.12, topZ - 0.16],
      [x0 - 0.02, y0 + 0.1, z0 + h - 0.26],
    ],
    supply,
    0.011,
    { shadow: true, highlight: true },
  );
}

function drawRdhx(
  ctx: CanvasRenderingContext2D,
  xR: number,
  y0: number,
  yF: number,
  z0: number,
  h: number,
): void {
  const rd = yF - y0;
  // silver rear-door heat exchanger on the +x face
  faceX(ctx, xR + 0.004, y0 + 0.07, yF - 0.05, z0 + 0.08, z0 + h - 0.07, '#B9C5CE', {
    top: '#E8EEF2',
    bottom: '#8E9CA8',
    outline: 'rgba(20,30,40,0.55)',
    lw: 0.7,
    highlight: true,
  });
  // vertical fins
  const fins = 5;
  for (let i = 1; i < fins; i++) {
    const fy = y0 + 0.07 + (i / fins) * (rd - 0.12);
    lineY(ctx, xR + 0.006, fy, z0 + 0.1, z0 + h - 0.09, 'rgba(40,55,70,0.35)', 0.7);
  }
  // hoses
  pipe(
    ctx,
    [
      [xR + 0.02, y0 + 0.1, z0 + h - 0.08],
      [xR + 0.05, y0 + 0.1, z0 + h - 0.16],
      [xR + 0.05, y0 + 0.1, z0 + 0.2],
      [xR + 0.02, y0 + 0.1, z0 + 0.12],
    ],
    M.coolant,
    0.012,
    { shadow: true, highlight: true },
  );
  pipe(
    ctx,
    [
      [xR + 0.02, yF - 0.08, z0 + h - 0.08],
      [xR + 0.05, yF - 0.08, z0 + h - 0.16],
      [xR + 0.05, yF - 0.08, z0 + 0.2],
      [xR + 0.02, yF - 0.08, z0 + 0.12],
    ],
    '#FF8066',
    0.012,
    { shadow: true, highlight: true },
  );
}

/* ------------------------------------------------------------------ */
/* Empty rack slot: dark ghost frame, not a white block               */
/* ------------------------------------------------------------------ */

function drawEmptySlot(
  ctx: CanvasRenderingContext2D,
  c: RackSpriteCtx,
  x0: number,
  y0: number,
  z0: number,
  rw: number,
  rd: number,
  h: number,
  accent: string,
  pending: boolean,
): void {
  const xR = x0 + rw;
  const yF = y0 + rd;
  const zoom = Math.max(0.6, c.zoom);
  const gh = h;

  groundShadow(ctx, x0, y0, rw, rd, z0, 0.16);

  // low dark plinth
  ctx.save();
  ctx.globalAlpha = 0.78;
  faceY(ctx, x0 + 0.03, xR - 0.03, yF - 0.01, z0, z0 + 0.045, '#1A2128', {
    top: '#2C3640',
    bottom: '#0E1216',
    outline: 'rgba(90,115,135,0.45)',
    lw: 0.6,
    highlight: false,
  });
  faceX(ctx, xR - 0.01, y0 + 0.03, yF - 0.04, z0, z0 + 0.045, '#10151A', {
    top: '#1E262E',
    bottom: '#080B0E',
    outline: 'rgba(90,115,135,0.4)',
    lw: 0.6,
    highlight: false,
  });
  faceTop(ctx, x0 + 0.03, y0 + 0.03, z0 + 0.045, rw - 0.06, rd - 0.06, '#222A32', {
    outline: 'rgba(90,115,135,0.4)',
    lw: 0.5,
    sheen: false,
  });
  ctx.restore();

  // translucent dark ghost cabinet
  ctx.save();
  ctx.globalAlpha = 0.62;
  faceY(ctx, x0 + 0.025, xR - 0.025, yF, z0 + 0.045, z0 + gh - 0.02, '#1B2229', {
    top: '#2A333D',
    bottom: '#11161B',
    outline: 'rgba(120,150,175,0.5)',
    lw: 0.8,
    highlight: false,
  });
  faceX(ctx, xR, y0 + 0.025, yF - 0.025, z0 + 0.045, z0 + gh - 0.02, '#12171C', {
    top: '#1D242B',
    bottom: '#0B0E12',
    outline: 'rgba(120,150,175,0.4)',
    lw: 0.8,
    highlight: false,
  });
  faceTop(ctx, x0 + 0.025, y0 + 0.025, z0 + gh - 0.02, rw - 0.05, rd - 0.05, '#232B33', {
    outline: 'rgba(120,150,175,0.45)',
    lw: 0.6,
    sheen: false,
  });
  ctx.restore();

  // dashed front outline
  const dash = [4 / zoom, 3.5 / zoom];
  const front = pts3([
    [x0 + 0.025, yF + 0.003, z0 + 0.045],
    [xR - 0.025, yF + 0.003, z0 + 0.045],
    [xR - 0.025, yF + 0.003, z0 + gh - 0.02],
    [x0 + 0.025, yF + 0.003, z0 + gh - 0.02],
  ]);
  strokePoly(ctx, front, pending ? accent : 'rgba(150,180,200,0.75)', 1.3 / zoom, true, dash);

  // corner posts
  for (const px of [x0 + 0.025, xR - 0.045]) {
    faceY(ctx, px, px + 0.02, yF + 0.006, z0 + 0.045, z0 + gh - 0.02, '#2A323B', {
      top: '#3A4552',
      bottom: '#171C22',
      outline: 'rgba(0,0,0,0.5)',
      lw: 0.4,
      highlight: false,
    });
  }

  // plus sign on the front face
  const cp = project((x0 + xR) / 2, yF + 0.012, z0 + gh * 0.52);
  const s = 6 / Math.max(0.65, zoom);
  ctx.save();
  ctx.strokeStyle = pending ? accent : 'rgba(170,198,218,0.85)';
  ctx.lineWidth = 2.2 / Math.max(0.65, zoom);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cp.x - s, cp.y);
  ctx.lineTo(cp.x + s, cp.y);
  ctx.moveTo(cp.x, cp.y - s);
  ctx.lineTo(cp.x, cp.y + s);
  ctx.stroke();
  ctx.restore();

  // small accent marker on the roof front edge
  faceTop(ctx, x0 + 0.04, yF - 0.09, z0 + gh - 0.015, rw - 0.08, 0.05, pending ? accent : '#5A6B7A', {
    sheen: false,
    outline: 'rgba(0,0,0,0.3)',
    lw: 0.4,
  });
}

/* ------------------------------------------------------------------ */
/* Live rack draw                                                     */
/* ------------------------------------------------------------------ */

export function drawRackSprite(c: RackSpriteCtx): RackSpriteResult {
  const { ctx, rack, cx, cy, time, zoom, detail } = c;
  const floorZ = c.floorZ ?? 0.16;
  const hasPending = rack.queue.length > 0;
  const dims = rackDimensions(c.pitchX, c.pitchY, rack.model);
  const { rw, rd, h } = dims;
  const x0 = cx - rw / 2;
  const y0 = cy - rd / 2;
  const yF = y0 + rd;
  const xR = x0 + rw;
  const slotSeed = (rack.slotIndex * 37 + rack.hallId.length * 11) % 17;

  const spec = rack.model ? GPU_SPECS[rack.model] : null;
  const accent = spec?.accent ?? C.gold;
  const accentSoft = spec?.accentSoft ?? '#FFE39B';

  // Empty slot, or a first node queued into an empty slot
  if (!rack.model) {
    const pending = hasPending;
    const progress = pending ? 1 - rack.queue[0].remainingSec / Math.max(0.1, rack.queue[0].totalSec) : 0;
    drawEmptySlot(ctx, c, x0, y0, floorZ, rw, rd, h, accent, pending);
    if (pending) {
      const topP = project(cx, cy, floorZ + 0.9);
      progressRingWorld(ctx, topP.x, topP.y - 20, 10, progress, accent, zoom);
      if (zoom > 0.85) {
        worldChip(ctx, topP.x, topP.y - 38, 'Installing', { zoom, size: 9, bg: 'rgba(255,255,255,0.94)' });
      }
    }
    return { width: rw, depth: rd, height: h + (pending ? 0.35 : 0), occupied: pending };
  }

  // selection / hover ground halo behind the cabinet
  if (c.selected || c.hovered) {
    const ring = pts3([
      [x0 - 0.12, y0 - 0.08, floorZ + 0.004],
      [xR + 0.12, y0 - 0.08, floorZ + 0.004],
      [xR + 0.2, yF + 0.18, floorZ + 0.004],
      [x0 - 0.04, yF + 0.18, floorZ + 0.004],
    ]);
    fillPoly(ctx, ring, c.selected ? alpha(accent, 0.34) : 'rgba(255,255,255,0.42)');
    strokePoly(ctx, ring, c.selected ? accent : 'rgba(255,255,255,0.95)', c.selected ? 3 / zoom : 2 / zoom);
  }

  // cabinet body, side panel and roof
  drawCabinetShell(ctx, c, x0, y0, floorZ, rw, rd, h, accent, spec!);

  // front frame, PDU strip, top-of-rack switch and nameplate
  const bounds = drawFrontFrame(ctx, c, x0, y0, floorZ, rw, rd, h, accent, accentSoft, spec!);

  // model-specific front contents
  if (spec!.kind === 'rackscale') {
    drawRackScaleFront(ctx, c, bounds, spec!, accent, accentSoft);
  } else {
    drawNodeBays(ctx, c, bounds, spec!, accent, accentSoft);
  }

  // liquid manifolds for rack-scale systems and DLC-cooled B200 racks
  if (spec!.kind === 'rackscale' || (rack.model === 'B200' && c.dlc)) {
    const supply = spec!.id === 'VR' ? '#FF8A5C' : c.warmWater ? '#FF9A6E' : M.coolant;
    const ret = spec!.id === 'VR' ? '#FFA36F' : '#FF8066';
    drawManifolds(ctx, x0, xR, y0, yF, floorZ, h, supply, ret);
  }

  // rear-door heat exchanger for air racks
  if (c.rdhx && spec!.kind !== 'rackscale' && spec!.cooling !== 'dlc') {
    drawRdhx(ctx, xR, y0, yF, floorZ, h);
  }

  // throttle amber pulse
  if (c.throttled) {
    const pulse = c.reduceMotion ? 0.7 : 0.55 + 0.4 * Math.sin(time * 3.2);
    ctx.save();
    ctx.strokeStyle = alpha(C.amber, 0.5 + 0.4 * pulse);
    ctx.lineWidth = 2 / zoom;
    strokePoly(
      ctx,
      pts3([
        [x0 - 0.04, y0 - 0.02, floorZ + 0.02],
        [xR + 0.05, y0 - 0.02, floorZ + 0.02],
        [xR + 0.1, yF + 0.07, floorZ + 0.02],
        [x0 + 0.02, yF + 0.07, floorZ + 0.02],
      ]),
      alpha(C.amber, 0.55 + 0.35 * pulse),
      2.2 / zoom,
    );
    ctx.restore();
  }

  // pending construction: barrier + progress ring
  if (hasPending) {
    const q = rack.queue[0];
    const progress = 1 - q.remainingSec / Math.max(0.1, q.totalSec);
    drawBarrier(ctx, x0 + 0.05, yF + 0.05, floorZ, 0.5, Math.max(0.5, rw * 0.9), 'x');
    const topP = project(cx, cy, floorZ + h + 0.12);
    progressRingWorld(ctx, topP.x, topP.y - 16, 9, progress, accent, zoom);
    if (zoom > 1.05) {
      worldChip(
        ctx,
        topP.x,
        topP.y - 30,
        q.action === 'addNode' ? '+1 node' : q.action === 'retrofit' ? 'Retrofit' : q.action === 'installRackScale' ? 'Installing' : 'Removing',
        {
          zoom,
          size: 8.5,
          bg: 'rgba(255,255,255,0.94)',
        },
      );
    }
  } else if (detail > 0.55) {
    // tiny subtle LED shimmer in overview (no text)
    const blink = c.reduceMotion ? 0.8 : 0.55 + 0.45 * Math.sin(time * 1.4 + slotSeed);
    const p = project(cx, yF + 0.01, floorZ + h - 0.2);
    ctx.fillStyle = alpha(accentSoft, 0.3 * blink);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  return { width: rw, depth: rd, height: h, occupied: true };
}
