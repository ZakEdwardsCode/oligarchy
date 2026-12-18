/* Cutaway data halls: realistic white-space rooms built to show off dark GPU racks. */

import type { RackState } from '../../game/types';
import { rackSlotPos, hallMeta, isHallId } from '../layout';
import {
  drawFan,
  quadY,
  quadX,
  line3,
  groundQuad,
  worldChip,
  fillPoly,
  pts3,
  strokePoly,
} from '../primitives';
import { drawRackCached } from '../racks';
import { drawBuildBits, type ArtCtx } from './shared';
import {
  M,
  C,
  shade,
  alpha,
  project,
  faceY,
  faceX,
  metalBox,
  ventY,
  hazardBandY,
  hazardBandX,
  stencil,
  nameplate,
  glassX,
  pipe,
  cableTray,
  groundShadow,
  statusLed,
  lineY,
} from './detail';

export interface HallDrawOpts {
  racks: RackState[];
  selectedRackId: string | null;
  hoveredRackId: string | null;
  throttled: boolean;
}

const HALL_TITLES: Record<string, { small: string; full: string }> = {
  'pilot-hall': { small: 'PILOT HALL', full: 'Pilot Hall' },
  'hall-a': { small: 'HALL A', full: 'Atlas Hall' },
  'hall-b': { small: 'HALL B', full: 'Boreal Hall' },
  'hall-c': { small: 'HALL C', full: 'Cascade Hall' },
  'hall-d': { small: 'HALL D', full: 'Sovereign Hall' },
};

const HALL_CODES: Record<string, string> = {
  'pilot-hall': 'WS-00',
  'hall-a': 'WS-01',
  'hall-b': 'WS-02',
  'hall-c': 'WS-03',
  'hall-d': 'WS-04',
};

/* ------------------------------------------------------------------ */
/* Floor: raised access-floor tile grid                               */
/* ------------------------------------------------------------------ */

function drawFloorGrid(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  w: number,
  d: number,
  floorZ: number,
  zoom: number,
): void {
  const fz = floorZ + 0.004;
  const x1 = ox + w - 0.1;
  const y1 = oy + d - 0.1;

  ctx.save();
  // Fine 0.5-tile grid (600 mm access-floor scale) at closer zooms.
  if (zoom > 0.55) {
    ctx.strokeStyle = 'rgba(120,150,170,0.20)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    for (let gx = ox + 0.5; gx < x1; gx += 0.5) {
      const a = project(gx, oy + 0.2, fz);
      const b = project(gx, oy + d - 0.2, fz);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    for (let gy = oy + 0.5; gy < y1; gy += 0.5) {
      const a = project(ox + 0.2, gy, fz);
      const b = project(ox + w - 0.2, gy, fz);
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
  }

  // Stronger 1-tile grid so the room reads as a tiled white space at overview.
  ctx.strokeStyle = 'rgba(100,132,154,0.26)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  for (let gx = ox + 0.5; gx < x1; gx += 1.0) {
    const a = project(gx, oy + 0.2, fz);
    const b = project(gx, oy + d - 0.2, fz);
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }
  for (let gy = oy + 0.5; gy < y1; gy += 1.0) {
    const a = project(ox + 0.2, gy, fz);
    const b = project(ox + w - 0.2, gy, fz);
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();
  ctx.restore();

  // A few lighter replacement tiles break up the floor without a heavy loop.
  const lightTiles = Math.min(10, Math.round(w * d * 0.25));
  for (let i = 0; i < lightTiles; i++) {
    const tx = ox + 0.5 + (((i * 37 + 11) % 97) / 97) * (w - 1.2);
    const ty = oy + 0.5 + (((i * 53 + 7) % 89) / 89) * (d - 1.2);
    groundQuad(ctx, tx, ty, tx + 0.5, ty + 0.5, fz + 0.001, 'rgba(255,255,255,0.16)');
  }

  // Perimeter trim around the raised floor.
  strokePoly(
    ctx,
    pts3([
      [ox + 0.12, oy + 0.12, fz + 0.002],
      [ox + w - 0.12, oy + 0.12, fz + 0.002],
      [ox + w - 0.12, oy + d - 0.12, fz + 0.002],
      [ox + 0.12, oy + d - 0.12, fz + 0.002],
    ]),
    'rgba(70,95,112,0.32)',
    1.0,
  );
}

/* ------------------------------------------------------------------ */
/* Hot / cold aisles with perforated tiles and return grilles         */
/* ------------------------------------------------------------------ */

interface AisleResult {
  coldAisles: Array<{ yA: number; yB: number }>;
  rackDepth: number;
}

function drawAisles(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  w: number,
  meta: ReturnType<typeof hallMeta>,
  floorZ: number,
  zoom: number,
): AisleResult {
  const fz = floorZ + 0.004;
  const rackDepth = Math.max(0.34, Math.min(0.5, meta.pitchY * 0.56));
  const coldAisles: Array<{ yA: number; yB: number }> = [];
  if (meta.rows <= 1) return { coldAisles, rackDepth };

  const stripX0 = ox + 0.42;
  const stripX1 = ox + w - 0.28;

  for (let r = 0; r < meta.rows - 1; r++) {
    const yA = oy + meta.marginY + meta.pitchY * (r + 0.5) + rackDepth / 2 + 0.025;
    const yB = oy + meta.marginY + meta.pitchY * (r + 1.5) - rackDepth / 2 - 0.025;
    if (yB - yA < 0.035) continue;
    const isCold = r % 2 === 0 || meta.rows === 2;

    const p0 = project(stripX0, yA, fz + 0.002);
    const p1 = project(stripX1, yB, fz + 0.002);
    const g = ctx.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
    if (isCold) {
      g.addColorStop(0, alpha(C.aqua, 0.28));
      g.addColorStop(0.5, 'rgba(224,248,252,0.72)');
      g.addColorStop(1, alpha(C.aqua, 0.24));
    } else {
      g.addColorStop(0, alpha(C.coral, 0.20));
      g.addColorStop(0.5, 'rgba(255,238,228,0.62)');
      g.addColorStop(1, alpha(C.coral, 0.16));
    }
    const strip = pts3([
      [stripX0, yA, fz + 0.002],
      [stripX1, yA, fz + 0.002],
      [stripX1, yB, fz + 0.002],
      [stripX0, yB, fz + 0.002],
    ]);
    fillPoly(ctx, strip, g);
    strokePoly(ctx, strip, 'rgba(255,255,255,0.62)', 0.8);

    const tileH = yB - yA;
    if (isCold) {
      coldAisles.push({ yA, yB });
      for (let c = 0; c < meta.cols; c++) {
        const cx = ox + meta.marginX + meta.pitchX * (c + 0.5);
        const tx0 = cx - meta.pitchX * 0.4;
        const tx1 = cx + meta.pitchX * 0.4;
        const ty0 = yA + 0.025;
        const ty1 = yB - 0.025;
        if (ty1 - ty0 < 0.03) continue;
        groundQuad(ctx, tx0, ty0, tx1, ty1, fz + 0.003, 'rgba(255,255,255,0.22)', 'rgba(255,255,255,0.55)', 0.6);
        if (zoom > 0.72) {
          const dotsY = tileH > 0.28 ? 2 : 1;
          ctx.fillStyle = alpha(C.aqua, 0.42);
          for (let dx = 0; dx < 2; dx++) {
            for (let dy = 0; dy < dotsY; dy++) {
              const px = tx0 + ((dx + 0.5) / 2) * (tx1 - tx0);
              const py = ty0 + ((dy + 0.5) / dotsY) * (ty1 - ty0);
              const p = project(px, py, fz + 0.005);
              ctx.beginPath();
              ctx.ellipse(p.x, p.y, 1.7, 0.9, 0, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }
    } else {
      // Hot aisle: return-air grilles in the floor.
      for (let c = 0; c < meta.cols; c++) {
        const cx = ox + meta.marginX + meta.pitchX * (c + 0.5);
        const gx0 = cx - meta.pitchX * 0.28;
        const gx1 = cx + meta.pitchX * 0.28;
        const gy0 = yA + 0.04;
        const gy1 = yB - 0.04;
        if (gy1 - gy0 < 0.03) continue;
        groundQuad(ctx, gx0, gy0, gx1, gy1, fz + 0.003, 'rgba(70,90,105,0.16)', 'rgba(255,255,255,0.45)', 0.5);
        if (zoom > 0.72) {
          for (let k = 1; k <= 2; k++) {
            const gy = gy0 + (k / 3) * (gy1 - gy0);
            const a = project(gx0 + 0.02, gy, fz + 0.005);
            const b = project(gx1 - 0.02, gy, fz + 0.005);
            ctx.save();
            ctx.strokeStyle = 'rgba(50,70,85,0.28)';
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    }
  }
  return { coldAisles, rackDepth };
}

/* ------------------------------------------------------------------ */
/* CRAH: computer-room air handler                                    */
/* ------------------------------------------------------------------ */

function drawCrah(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  floorZ: number,
  time: number,
  reduceMotion: boolean,
  seed: number,
  zoom: number,
): void {
  const yF = y + d;
  metalBox(ctx, x, y, floorZ, w, d, h, '#F2F6F8', {
    top: '#FFFFFF',
    left: '#EAF0F3',
    right: '#D2DEE5',
    outline: 'rgba(26,42,56,0.32)',
    lw: 0.85,
    shadow: true,
  });

  // Lower return-air louvre.
  ventY(ctx, x + 0.045, x + w - 0.045, yF + 0.003, floorZ + 0.07, floorZ + 0.34, {
    slats: 5,
    frame: M.steelDark,
    dark: '#3A4650',
    light: 'rgba(255,255,255,0.18)',
    lw: 0.6,
  });

  // Chilled-water coil / filter bank.
  const coilZ0 = floorZ + 0.39;
  const coilZ1 = floorZ + h - 0.19;
  quadY(ctx, x + 0.045, x + w - 0.045, yF + 0.004, coilZ0, coilZ1, '#B7E4EE');
  line3(ctx, x + 0.045, yF + 0.006, coilZ1, x + w - 0.045, yF + 0.006, coilZ1, 'rgba(255,255,255,0.65)', 0.8);
  line3(ctx, x + 0.045, yF + 0.006, coilZ0, x + w - 0.045, yF + 0.006, coilZ0, 'rgba(24,42,56,0.3)', 0.7);
  for (let k = 1; k <= 4; k++) {
    const z = coilZ0 + (k / 5) * (coilZ1 - coilZ0);
    line3(ctx, x + 0.06, yF + 0.007, z, x + w - 0.06, yF + 0.007, z, 'rgba(255,255,255,0.55)', 0.8);
    line3(ctx, x + 0.06, yF + 0.007, z - 0.018, x + w - 0.06, yF + 0.007, z - 0.018, 'rgba(30,80,100,0.22)', 0.7);
  }

  // Control panel and status light.
  quadY(ctx, x + w - 0.14, x + w - 0.05, yF + 0.006, floorZ + h - 0.17, floorZ + h - 0.09, '#2C3A45');
  quadY(ctx, x + w - 0.125, x + w - 0.065, yF + 0.008, floorZ + h - 0.145, floorZ + h - 0.115, '#7FE0F2');
  statusLed(ctx, x + w - 0.06, yF + 0.009, floorZ + h - 0.13, M.ledGreen, 1.3, false);
  if (zoom > 1.15) {
    stencil(ctx, 'CRAH', x + w / 2, yF + 0.009, floorZ + h - 0.05, { size: 5.2, color: '#4B5E6D', bold: true });
  }

  // Top fan deck.
  const fanR = Math.min(w * 0.34, 0.14);
  const angle = reduceMotion ? 0.4 + seed : time * 0.8 + seed * 1.1;
  drawFan(ctx, x + w / 2, y + d / 2, floorZ + h + 0.004, fanR, angle, {
    ring: '#FFFFFF',
    inner: '#C9EEF7',
    blades: '#5CC7DD',
    hub: '#FFFFFF',
    lw: 0.8,
  });

  // Side chilled-water stub.
  if (zoom > 0.65) {
    pipe(
      ctx,
      [
        [x + w + 0.01, y + d * 0.55, floorZ + 0.42],
        [x + w + 0.055, y + d * 0.55, floorZ + 0.42],
        [x + w + 0.055, y + d * 0.55, floorZ + h - 0.08],
      ],
      M.coolant,
      0.014,
      { shadow: false, highlight: true, joints: false },
    );
  }
}

/* ------------------------------------------------------------------ */
/* In-row CDU cabinet                                                 */
/* ------------------------------------------------------------------ */

function drawCdu(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  d: number,
  h: number,
  floorZ: number,
  warm: boolean,
  time: number,
  reduceMotion: boolean,
  seed: number,
  zoom: number,
): void {
  const yF = y + d;
  const supply = warm ? M.coolantWarm : M.coolant;
  const ret = '#F07A5E';

  metalBox(ctx, x, y, floorZ, w, d, h, '#E8EEF2', {
    top: '#FFFFFF',
    left: '#DFE7EC',
    right: '#C2D0DA',
    outline: 'rgba(22,36,50,0.42)',
    lw: 0.9,
    shadow: true,
  });

  // Dark front fascia.
  quadY(ctx, x + 0.03, x + w - 0.03, yF + 0.003, floorZ + 0.07, floorZ + h - 0.07, '#2D3943');
  line3(ctx, x + 0.03, yF + 0.005, floorZ + h - 0.07, x + w - 0.03, yF + 0.005, floorZ + h - 0.07, 'rgba(255,255,255,0.22)', 0.7);
  line3(ctx, x + 0.03, yF + 0.005, floorZ + 0.07, x + w - 0.03, yF + 0.005, floorZ + 0.07, 'rgba(8,16,22,0.5)', 0.7);

  // Touchscreen.
  quadY(ctx, x + 0.06, x + w - 0.06, yF + 0.006, floorZ + h - 0.31, floorZ + h - 0.15, '#4FA9D8');
  line3(ctx, x + 0.06, yF + 0.008, floorZ + h - 0.15, x + w - 0.06, yF + 0.008, floorZ + h - 0.15, 'rgba(214,246,255,0.7)', 0.7);
  quadY(ctx, x + 0.075, x + w - 0.075, yF + 0.008, floorZ + h - 0.285, floorZ + h - 0.245, 'rgba(214,246,255,0.75)');
  quadY(ctx, x + 0.075, x + 0.14, yF + 0.008, floorZ + h - 0.225, floorZ + h - 0.18, 'rgba(214,246,255,0.55)');

  // Dual pumps.
  for (let i = 0; i < 2; i++) {
    const px = x + w * (0.32 + i * 0.36);
    const pz = floorZ + h * 0.42;
    const pp = project(px, yF + 0.01, pz);
    ctx.save();
    ctx.fillStyle = '#DCE6EC';
    ctx.strokeStyle = 'rgba(8,16,22,0.6)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.ellipse(pp.x, pp.y, 5.2, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = M.brass;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(pp.x, pp.y, 3.2, 2.0, 0, 0, Math.PI * 2);
    ctx.stroke();
    const blink = reduceMotion ? 0.8 : 0.55 + 0.45 * Math.sin(time * 1.8 + seed + i);
    ctx.fillStyle = alpha(M.ledGreen, 0.6 + 0.4 * blink);
    ctx.beginPath();
    ctx.arc(pp.x, pp.y, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Supply and return strips.
  faceY(ctx, x + 0.012, x + 0.032, yF + 0.005, floorZ + 0.09, floorZ + h - 0.09, supply, {
    highlight: false,
    lw: 0.4,
  });
  faceY(ctx, x + w - 0.032, x + w - 0.012, yF + 0.005, floorZ + 0.09, floorZ + h - 0.09, ret, {
    highlight: false,
    lw: 0.4,
  });

  // Bottom louvre.
  ventY(ctx, x + 0.05, x + w - 0.05, yF + 0.004, floorZ + 0.055, floorZ + 0.15, {
    slats: 3,
    frame: M.steelDark,
    dark: '#26313A',
    light: 'rgba(255,255,255,0.16)',
    lw: 0.5,
  });

  // Top pipe stubs into the overhead headers.
  pipe(ctx, [[x + 0.07, y + d * 0.5, floorZ + h], [x + 0.07, y + d * 0.5, floorZ + h + 0.16]], supply, 0.014, {
    shadow: false,
    highlight: true,
  });
  pipe(ctx, [[x + w - 0.07, y + d * 0.5, floorZ + h], [x + w - 0.07, y + d * 0.5, floorZ + h + 0.16]], ret, 0.014, {
    shadow: false,
    highlight: true,
  });

  if (zoom > 1.0) {
    stencil(ctx, 'CDU', x + w / 2, yF + 0.01, floorZ + h - 0.105, { size: 5.5, color: '#E8F4FA', bold: true });
  }
  statusLed(ctx, x + w - 0.055, yF + 0.01, floorZ + h - 0.105, M.ledGreen, 1.3, false);
}

/* ------------------------------------------------------------------ */
/* Contained cold-aisle glass end door                                */
/* ------------------------------------------------------------------ */

function drawContainmentDoor(
  ctx: CanvasRenderingContext2D,
  x: number,
  yA: number,
  yB: number,
  floorZ: number,
  h: number,
  fascia: string,
  zoom: number,
): void {
  const y0 = yA + 0.02;
  const y1 = yB - 0.02;
  if (y1 - y0 < 0.04) return;

  glassX(ctx, x, y0, y1, floorZ + 0.025, floorZ + h, {
    cols: 1,
    rows: 1,
    frame: 'rgba(238,246,250,0.95)',
    tint: '#C3ECF6',
    dark: '#7FC9DF',
    lw: 1.0,
  });

  // Frame posts, header and bottom rail.
  quadX(ctx, x - 0.012, yA, yA + 0.025, floorZ, floorZ + h + 0.045, M.steel);
  quadX(ctx, x - 0.012, yB - 0.025, yB, floorZ, floorZ + h + 0.045, M.steel);
  quadX(ctx, x - 0.012, yA, yB, floorZ + h, floorZ + h + 0.045, fascia);
  quadX(ctx, x - 0.008, yA, yB, floorZ, floorZ + 0.035, M.steelDark);
  line3(ctx, x - 0.012, yA, floorZ + h + 0.045, x - 0.012, yB, floorZ + h + 0.045, 'rgba(255,255,255,0.55)', 0.6);
  line3(ctx, x - 0.012, yA, floorZ + h, x - 0.012, yB, floorZ + h, 'rgba(20,34,48,0.3)', 0.6);

  // Handle and glass reflection.
  lineY(ctx, x + 0.006, y1 - 0.07, floorZ + h * 0.42, floorZ + h * 0.58, M.graphite, 2.0);
  lineY(ctx, x + 0.007, y1 - 0.07, floorZ + h * 0.44, floorZ + h * 0.56, 'rgba(255,255,255,0.45)', 0.7);
  const a = project(x + 0.004, y0 + (y1 - y0) * 0.25, floorZ + h * 0.82);
  const b = project(x + 0.004, y0 + (y1 - y0) * 0.55, floorZ + h * 0.18);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();

  if (zoom > 1.05 && yB - yA > 0.3) {
    stencil(ctx, 'COLD AISLE', x + 0.008, (yA + yB) / 2, floorZ + h + 0.022, {
      size: 5.2,
      color: '#FFFFFF',
      bold: true,
    });
  }
  statusLed(ctx, x + 0.006, yA + 0.055, floorZ + h + 0.022, M.ledGreen, 1.2, false);
}

/* ------------------------------------------------------------------ */
/* Overhead power busway, fiber tray and coolant headers              */
/* ------------------------------------------------------------------ */

function drawOverhead(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  w: number,
  floorZ: number,
  wallH: number,
  dlc: boolean,
  warm: boolean,
  vdc: boolean,
): void {
  const hz = floorZ + wallH + 0.34;
  const x0 = ox + 0.35;
  const x1 = ox + w - 0.3;

  // Hanger frame from the rear wall up to the overhead tray level.
  const hangers = Math.max(2, Math.round(w / 2.2));
  ctx.save();
  for (let i = 0; i <= hangers; i++) {
    const hx = ox + 0.5 + (i / hangers) * (w - 1.0);
    line3(ctx, hx, oy + 0.3, floorZ + wallH, hx, oy + 0.3, hz + 0.2, M.steelDark, 1.5);
    line3(ctx, hx, oy + 0.3, hz + 0.2, hx, oy + 0.56, hz + 0.2, M.steelDark, 1.2);
    line3(ctx, hx, oy + 0.3, hz + 0.2, hx, oy + 0.84, hz + 0.2, M.steelDark, 1.1);
  }
  ctx.restore();

  // Yellow power busway with joint collars.
  metalBox(ctx, x0, oy + 0.3, hz + 0.12, x1 - x0, 0.08, 0.07, M.safetyYellow, {
    top: '#FFE08A',
    left: M.safetyYellow,
    right: M.safetyYellowDeep,
    outline: 'rgba(60,44,0,0.4)',
    lw: 0.6,
    bevel: true,
  });
  const joints = Math.max(2, Math.round((x1 - x0) / 1.2));
  for (let i = 1; i < joints; i++) {
    const jx = x0 + (i / joints) * (x1 - x0);
    lineY(ctx, jx, oy + 0.382, hz + 0.12, hz + 0.19, 'rgba(90,64,0,0.4)', 0.7);
  }

  // Fiber ladder tray.
  cableTray(ctx, ox + 0.4, oy + 0.56, hz + 0.02, ox + w - 0.32, oy + 0.56, hz + 0.02, {
    color: M.steelDark,
    width: 0.18,
    rungs: Math.max(4, Math.round(w / 0.5)),
    cables: [M.fiber, M.fiberMagenta, M.cable, M.coolant],
  });

  // Coolant supply and warm return headers.
  if (dlc) {
    const supply = warm ? M.coolantWarm : M.coolant;
    const ret = warm ? '#E8784A' : '#F07A5E';
    pipe(ctx, [[ox + 0.38, oy + 0.48, hz + 0.16], [ox + w - 0.3, oy + 0.48, hz + 0.16]], supply, 0.022, {
      joints: true,
      shadow: true,
    });
    pipe(ctx, [[ox + 0.38, oy + 0.66, hz + 0.2], [ox + w - 0.3, oy + 0.66, hz + 0.2]], ret, 0.022, {
      joints: true,
      shadow: true,
    });
    const drops = Math.max(1, Math.min(3, Math.round(w / 4)));
    for (let i = 1; i <= drops; i++) {
      const tx = ox + (i / (drops + 1)) * w;
      pipe(ctx, [[tx, oy + 0.48, hz + 0.16], [tx, oy + 0.48, floorZ + 0.72]], supply, 0.011, {
        shadow: false,
        highlight: false,
      });
      pipe(ctx, [[tx, oy + 0.66, hz + 0.2], [tx, oy + 0.66, floorZ + 0.72]], ret, 0.011, {
        shadow: false,
        highlight: false,
      });
    }
  }

  // 800 VDC orange busbar when active.
  if (vdc) {
    pipe(ctx, [[ox + 0.36, oy + 0.84, hz + 0.24], [ox + w - 0.3, oy + 0.84, hz + 0.24]], M.safetyOrange, 0.026, {
      joints: true,
      shadow: true,
    });
  }
}

/* ------------------------------------------------------------------ */
/* Hall                                                               */
/* ------------------------------------------------------------------ */

export function drawHall(e: ArtCtx, opts: HallDrawOpts): number {
  const ctx = e.ctx;
  const { state, time, zoom } = e;
  const def = e.obj;
  if (!isHallId(def.id)) return 1.3;
  const hallId = def.id;
  const meta = hallMeta(hallId);
  const fascia = meta.fascia || def.accent || C.gold;
  const ox = def.origin[0];
  const oy = def.origin[1];
  const w = def.size[0];
  const d = def.size[1];
  const floorZ = 0.15;
  const wallH = 1.18 + (def.id === 'hall-d' ? 0.06 : 0);
  const dlc = !!state.globalCards.dlc;
  const warm = !!state.globalCards.warmWater45;
  const rdhx = !!state.globalCards.rdhx;
  const vdc = !!state.globalCards.warmWater45 && !!state.objects['vdc-800']?.built;
  const fz = floorZ + 0.004;

  /* 1. Ground shadow, concrete plinth and raised floor slab. */
  groundShadow(ctx, ox, oy, w, d, 0.02, 0.16);
  metalBox(ctx, ox + 0.02, oy + 0.02, 0, w - 0.04, d - 0.04, 0.09, M.concreteLight, {
    top: '#FFFFFF',
    left: '#F0F2F2',
    right: '#D8DEE0',
    outline: 'rgba(30,46,60,0.28)',
    lw: 0.9,
    bevel: true,
  });
  const plinthJoints = Math.max(2, Math.round(w / 1.5));
  for (let i = 1; i < plinthJoints; i++) {
    const jx = ox + 0.02 + (i / plinthJoints) * (w - 0.04);
    lineY(ctx, jx, oy + d - 0.018, 0.01, 0.085, 'rgba(90,100,108,0.22)', 0.7);
  }

  metalBox(ctx, ox + 0.1, oy + 0.1, 0.03, w - 0.2, d - 0.2, floorZ - 0.03, '#E8EEF1', {
    top: '#FBFDFE',
    left: '#E4EBEF',
    right: '#CBD8E0',
    outline: 'rgba(30,46,60,0.24)',
    lw: 0.9,
  });
  drawFloorGrid(ctx, ox, oy, w, d, floorZ, zoom);

  // Soft ambient-occlusion strips where the walls meet the raised floor.
  groundQuad(ctx, ox + 0.14, oy + 0.14, ox + w - 0.02, oy + 0.34, fz + 0.001, 'rgba(30,48,64,0.08)');
  groundQuad(ctx, ox + 0.14, oy + 0.14, ox + 0.34, oy + d - 0.02, fz + 0.001, 'rgba(30,48,64,0.07)');

  /* 2. Hot and cold aisles. */
  const { coldAisles, rackDepth } = drawAisles(ctx, ox, oy, w, meta, floorZ, zoom);

  /* 3. Rack field geometry, row shadows and safety markings. */
  const rackW = Math.max(0.46, Math.min(0.68, meta.pitchX * 0.82));
  const fieldX0 = ox + meta.marginX + meta.pitchX * 0.5 - rackW / 2 - 0.1;
  const fieldX1 = ox + meta.marginX + meta.pitchX * (meta.cols - 0.5) + rackW / 2 + 0.1;
  const firstRowY = oy + meta.marginY + meta.pitchY * 0.5 - rackDepth / 2;
  const lastRowY = oy + meta.marginY + meta.pitchY * (meta.rows - 0.5) + rackDepth / 2;

  for (let r = 0; r < meta.rows; r++) {
    const cy = oy + meta.marginY + meta.pitchY * (r + 0.5);
    groundQuad(ctx, fieldX0, cy - rackDepth / 2 - 0.03, fieldX1, cy + rackDepth / 2 + 0.04, fz + 0.003, 'rgba(28,46,62,0.09)');
  }
  strokePoly(
    ctx,
    pts3([
      [fieldX0 - 0.04, firstRowY - 0.05, fz + 0.004],
      [fieldX1 + 0.04, firstRowY - 0.05, fz + 0.004],
      [fieldX1 + 0.04, lastRowY + 0.05, fz + 0.004],
      [fieldX0 - 0.04, lastRowY + 0.05, fz + 0.004],
    ]),
    'rgba(244,195,63,0.55)',
    1.2,
  );
  for (const [cx, cy] of [
    [fieldX0 - 0.04, firstRowY - 0.05],
    [fieldX1 + 0.04, firstRowY - 0.05],
    [fieldX1 + 0.04, lastRowY + 0.05],
    [fieldX0 - 0.04, lastRowY + 0.05],
  ]) {
    groundQuad(ctx, cx - 0.05, cy - 0.05, cx + 0.05, cy + 0.05, fz + 0.005, 'rgba(244,195,63,0.75)');
  }

  /* 4. Rear and west walls with base skirting. */
  metalBox(ctx, ox, oy, floorZ, w, 0.14, wallH, '#F7FAFB', {
    top: '#FFFFFF',
    left: '#F1F6F8',
    right: '#DCE8EE',
    outline: 'rgba(28,44,58,0.26)',
    lw: 1.0,
  });
  metalBox(ctx, ox, oy + 0.14, floorZ, 0.14, d - 0.14, wallH, '#F4F8FA', {
    top: '#FFFFFF',
    left: '#EDF3F6',
    right: '#D4E1E8',
    outline: 'rgba(28,44,58,0.26)',
    lw: 1.0,
  });

  quadY(ctx, ox + 0.14, ox + w - 0.02, oy + 0.145, floorZ, floorZ + 0.12, '#B9C6CF');
  line3(ctx, ox + 0.14, oy + 0.147, floorZ + 0.12, ox + w - 0.02, oy + 0.147, floorZ + 0.12, 'rgba(255,255,255,0.5)', 0.6);
  quadX(ctx, ox + 0.145, oy + 0.14, oy + d - 0.02, floorZ, floorZ + 0.12, '#A9B8C2');
  line3(ctx, ox + 0.147, oy + 0.14, floorZ + 0.12, ox + 0.147, oy + d - 0.02, floorZ + 0.12, 'rgba(255,255,255,0.35)', 0.6);

  /* 5. Acoustic wall panels and wall-wash light strips. */
  const fz0 = floorZ + wallH - 0.34;
  const fz1 = floorZ + wallH - 0.12;
  const panelZ0 = floorZ + 0.14;
  const panelZ1 = fz0 - 0.06;

  const rearPanels = Math.max(4, Math.round(w / 1.1));
  const rearPanelW = (w - 0.36) / rearPanels;
  for (let i = 0; i < rearPanels; i++) {
    const px0 = ox + 0.18 + i * rearPanelW + 0.015;
    const px1 = ox + 0.18 + (i + 1) * rearPanelW - 0.015;
    quadY(ctx, px0, px1, oy + 0.146, panelZ0, panelZ1, i % 2 === 0 ? '#EEF3F6' : '#E4ECF0');
    for (let k = 1; k <= 2; k++) {
      const z = panelZ0 + (k / 3) * (panelZ1 - panelZ0);
      line3(ctx, px0 + 0.03, oy + 0.148, z, px1 - 0.03, oy + 0.148, z, 'rgba(90,112,128,0.14)', 0.7);
    }
    lineY(ctx, px0, oy + 0.148, panelZ0, panelZ1, 'rgba(255,255,255,0.55)', 0.6);
  }

  const sidePanels = Math.max(3, Math.round(d / 1.1));
  const sidePanelD = (d - 0.34) / sidePanels;
  for (let i = 0; i < sidePanels; i++) {
    const py0 = oy + 0.18 + i * sidePanelD + 0.015;
    const py1 = oy + 0.18 + (i + 1) * sidePanelD - 0.015;
    quadX(ctx, ox + 0.146, py0, py1, panelZ0, panelZ1, i % 2 === 0 ? '#E8EFF3' : '#DDE7EC');
    for (let k = 1; k <= 2; k++) {
      const z = panelZ0 + (k / 3) * (panelZ1 - panelZ0);
      line3(ctx, ox + 0.148, py0 + 0.03, z, ox + 0.148, py1 - 0.03, z, 'rgba(80,102,118,0.14)', 0.7);
    }
    lineY(ctx, ox + 0.148, py0, panelZ0, panelZ1, 'rgba(255,255,255,0.4)', 0.6);
  }

  quadY(ctx, ox + 0.3, ox + w - 0.3, oy + 0.149, fz0 - 0.035, fz0 - 0.015, '#FFF7DE');
  line3(ctx, ox + 0.3, oy + 0.151, fz0 - 0.015, ox + w - 0.3, oy + 0.151, fz0 - 0.015, 'rgba(255,255,255,0.9)', 0.6);
  quadX(ctx, ox + 0.149, oy + 0.4, oy + d - 0.3, fz0 - 0.035, fz0 - 0.015, '#FFF7DE');
  line3(ctx, ox + 0.151, oy + 0.4, fz0 - 0.015, ox + 0.151, oy + d - 0.3, fz0 - 0.015, 'rgba(255,255,255,0.7)', 0.6);

  // Red pre-action fire-suppression main along the rear wall with sprinkler drops.
  const fireZ = fz0 - 0.075;
  pipe(ctx, [[ox + 0.3, oy + 0.155, fireZ], [ox + w - 0.3, oy + 0.155, fireZ]], '#D94B4B', 0.011, {
    shadow: false,
    highlight: true,
    joints: true,
  });
  const sprinklers = Math.max(2, Math.round(w / 1.5));
  for (let i = 0; i < sprinklers; i++) {
    const sx = ox + 0.4 + (i / Math.max(1, sprinklers - 1)) * (w - 0.8);
    line3(ctx, sx, oy + 0.155, fireZ, sx, oy + 0.155, fireZ - 0.045, '#D94B4B', 1.2);
    const sp = project(sx, oy + 0.155, fireZ - 0.05);
    ctx.fillStyle = '#F4C33F';
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  /* 6. Colored fascia bands. */
  faceY(ctx, ox + 0.02, ox + w - 0.02, oy + 0.144, fz0, fz1, fascia, {
    top: shade(fascia, 0.16),
    bottom: shade(fascia, -0.12),
    highlight: true,
    lw: 0.6,
  });
  faceY(ctx, ox + 0.02, ox + w - 0.02, oy + 0.146, fz1 - 0.045, fz1 - 0.01, 'rgba(255,255,255,0.42)', {
    highlight: false,
  });
  faceX(ctx, ox + 0.144, oy + 0.16, oy + d - 0.05, fz0, fz1, shade(fascia, -0.1), {
    top: shade(fascia, 0.04),
    bottom: shade(fascia, -0.22),
    highlight: false,
    lw: 0.6,
  });
  faceX(ctx, ox + 0.146, oy + 0.16, oy + d - 0.05, fz1 - 0.045, fz1 - 0.01, 'rgba(255,255,255,0.3)', {
    highlight: false,
  });
  faceY(ctx, ox + 0.02, ox + w - 0.02, oy + 0.1455, fz0 - 0.04, fz0, alpha(fascia, 0.16), { highlight: false });

  if (zoom > 1.0) {
    nameplate(ctx, `${HALL_CODES[hallId]} · ${meta.rows}×${meta.cols} RACK GRID`, ox + w * 0.5, oy + 0.148, (fz0 + fz1) / 2, {
      size: 5.8,
      padX: 3,
      padY: 1.5,
    });
  }

  /* 7. Top portal frame and roof trusses. */
  metalBox(ctx, ox - 0.07, oy, floorZ + wallH, w + 0.14, 0.2, 0.1, '#FFFFFF', {
    top: '#FFFFFF',
    left: '#F6FAFC',
    right: '#E2ECF1',
    outline: 'rgba(28,44,58,0.22)',
    lw: 0.85,
  });
  quadY(ctx, ox - 0.04, ox + w + 0.04, oy + 0.201, floorZ + wallH + 0.03, floorZ + wallH + 0.07, alpha(fascia, 0.9));
  line3(ctx, ox - 0.04, oy + 0.203, floorZ + wallH + 0.07, ox + w + 0.04, oy + 0.203, floorZ + wallH + 0.07, 'rgba(255,255,255,0.55)', 0.6);
  const struts = Math.max(2, Math.round(w / 2.2));
  for (let i = 0; i < struts; i++) {
    const sx = ox + 0.4 + (i / Math.max(1, struts - 1)) * (w - 0.8);
    line3(ctx, sx, oy + 0.17, fz0, sx, oy + 0.56, floorZ + wallH - 0.02, 'rgba(150,170,184,0.7)', 1.2);
    line3(ctx, sx, oy + 0.17, fz0, sx, oy + 0.17, floorZ + wallH - 0.02, 'rgba(150,170,184,0.5)', 1.0);
  }

  /* 8. West-wall windows for the larger halls. */
  if (def.id !== 'pilot-hall') {
    const winCount = def.id === 'hall-d' ? 4 : 2;
    const winSpan = (d - 1.35) / winCount;
    for (let i = 0; i < winCount; i++) {
      const wy0 = oy + 0.75 + i * winSpan;
      const wy1 = wy0 + winSpan * 0.62;
      glassX(ctx, ox + 0.146, wy0, wy1, floorZ + 0.42, floorZ + 0.82, {
        cols: 1,
        rows: 1,
        frame: 'rgba(240,247,250,0.95)',
        tint: '#BFEAF5',
        dark: '#7FC9DF',
        lw: 1.0,
      });
      quadX(ctx, ox + 0.148, wy0 - 0.02, wy1 + 0.02, floorZ + 0.39, floorZ + 0.42, '#FFFFFF');
      line3(ctx, ox + 0.15, wy0 - 0.02, floorZ + 0.42, ox + 0.15, wy1 + 0.02, floorZ + 0.42, 'rgba(255,255,255,0.8)', 0.6);
    }
  }

  /* 9. Contained cold-aisle glass end doors. */
  const doorH = 0.92;
  for (const aisle of coldAisles) {
    drawContainmentDoor(ctx, fieldX0, aisle.yA, aisle.yB, floorZ, doorH, fascia, zoom);
    drawContainmentDoor(ctx, fieldX1, aisle.yA, aisle.yB, floorZ, doorH, fascia, zoom);
  }

  /* 10. Rear CRAH fan-wall units. */
  const crahCount =
    def.id === 'pilot-hall' ? 2 : def.id === 'hall-a' ? 6 : def.id === 'hall-b' ? 3 : def.id === 'hall-c' ? 3 : 4;
  const crahY = oy + 0.2;
  const crahW = 0.42;
  const spanStart = ox + (def.id === 'pilot-hall' ? 2.72 : 0.62);
  const spanEnd = ox + w - 0.3;
  const crahH = def.id === 'pilot-hall' ? 1.12 : 0.94;
  for (let i = 0; i < crahCount; i++) {
    const t = i / Math.max(1, crahCount - 1);
    const cx = spanStart + t * (spanEnd - spanStart - crahW);
    drawCrah(ctx, cx, crahY, crahW, 0.24, crahH, floorZ, time, e.reduceMotion, i, zoom);
  }

  /* 11. In-row CDUs when direct-to-chip liquid cooling is active. */
  if (dlc && def.id !== 'pilot-hall') {
    const cduY = oy + meta.marginY + meta.pitchY * (Math.floor(meta.rows / 2) - 0.5) + 0.1;
    const cduLeftX = ox + 0.3;
    const cduRightX = Math.min(ox + w - 0.61, fieldX1 + 0.12);
    drawCdu(ctx, cduLeftX, cduY, 0.32, 0.42, 1.12, floorZ, warm, time, e.reduceMotion, 1, zoom);
    drawCdu(ctx, cduRightX, cduY, 0.32, 0.42, 1.12, floorZ, warm, time, e.reduceMotion, 2, zoom);
  }

  /* 12. GPU racks (cached sprites). */
  ctx.save();
  for (const rack of opts.racks) {
    const pos = rackSlotPos(hallId, rack.slotIndex);
    drawRackCached({
      ctx,
      rack,
      cx: pos.x,
      cy: pos.y,
      row: pos.row,
      col: pos.col,
      pitchX: meta.pitchX,
      pitchY: meta.pitchY,
      time,
      zoom,
      detail: e.detail,
      throttled: opts.throttled,
      selected: opts.selectedRackId === rack.id,
      hovered: opts.hoveredRackId === rack.id,
      dlc,
      rdhx,
      warmWater: warm,
      reduceMotion: e.reduceMotion,
      floorZ: floorZ + 0.01,
    });
  }
  ctx.restore();

  /* 13. Overhead power, fiber and coolant infrastructure. */
  drawOverhead(ctx, ox, oy, w, floorZ, wallH, dlc, warm, vdc);

  /* 14. Front and right cutaway curbs with hazard corners. */
  metalBox(ctx, ox, oy + d - 0.13, 0, w, 0.13, 0.2, '#FFFFFF', {
    top: '#FFFFFF',
    left: '#F1F6F8',
    right: '#DCE8EE',
    outline: 'rgba(28,44,58,0.22)',
    lw: 0.85,
  });
  quadY(ctx, ox + 0.02, ox + w - 0.02, oy + d + 0.002, 0.06, 0.135, fascia);
  line3(ctx, ox + 0.02, oy + d + 0.004, 0.135, ox + w - 0.02, oy + d + 0.004, 0.135, 'rgba(255,255,255,0.45)', 0.6);
  metalBox(ctx, ox + w - 0.13, oy + 0.14, 0, 0.13, d - 0.27, 0.2, '#FFFFFF', {
    top: '#FFFFFF',
    left: '#F1F6F8',
    right: '#D8E5EC',
    outline: 'rgba(28,44,58,0.22)',
    lw: 0.85,
  });
  quadX(ctx, ox + w + 0.002, oy + 0.17, oy + d - 0.16, 0.06, 0.135, shade(fascia, -0.08));
  line3(ctx, ox + w + 0.004, oy + 0.17, 0.135, ox + w + 0.004, oy + d - 0.16, 0.135, 'rgba(255,255,255,0.3)', 0.6);
  hazardBandY(ctx, ox + 0.02, ox + 0.34, oy + d + 0.003, 0.06, 0.135, { stripes: 3, lw: 2.0 });
  hazardBandY(ctx, ox + w - 0.34, ox + w - 0.02, oy + d + 0.003, 0.06, 0.135, { stripes: 3, lw: 2.0 });
  hazardBandX(ctx, ox + w + 0.003, oy + d - 0.34, oy + d - 0.16, 0.06, 0.135, { stripes: 3, lw: 2.0 });
  line3(ctx, ox + 0.02, oy + d - 0.02, 0.202, ox + w - 0.02, oy + d - 0.02, 0.202, 'rgba(255,255,255,0.8)', 0.8);

  /* 15. Hall chip and status LED. */
  if (zoom > 0.7) {
    const title = zoom > 0.95 ? HALL_TITLES[hallId].full : HALL_TITLES[hallId].small;
    const cpos = project(ox + w * 0.5, oy + 0.16, floorZ + wallH + 0.22);
    worldChip(ctx, cpos.x, cpos.y, title.toUpperCase(), {
      zoom,
      bg: 'rgba(255,255,255,0.95)',
      color: C.ink,
      icon: '●',
      size: hallId === 'hall-d' ? 9.5 : 9,
      bold: true,
      border: alpha(fascia, 0.62),
    });
  }
  metalBox(ctx, ox + w - 0.38, oy + 0.14, floorZ + wallH + 0.005, 0.18, 0.12, 0.05, '#FFFFFF', {
    top: '#FFFFFF',
    left: '#F0F5F8',
    right: '#D8E4EA',
    outline: 'rgba(28,44,58,0.2)',
    lw: 0.5,
  });
  statusLed(ctx, ox + w - 0.29, oy + 0.2, floorZ + wallH + 0.065, opts.throttled ? M.ledAmber : M.ledGreen, 2.2, true);

  /* 16. Construction overlay and selection ring. */
  if (e.os.build) {
    drawBuildBits(e, ox + 0.4, oy + d - 0.5, w - 0.8, 0.3, 1.5);
  }
  if (e.isSelected) {
    const ring = pts3([
      [ox - 0.05, oy - 0.05, 0.02],
      [ox + w + 0.05, oy - 0.05, 0.02],
      [ox + w + 0.05, oy + d + 0.05, 0.02],
      [ox - 0.05, oy + d + 0.05, 0.02],
    ]);
    strokePoly(ctx, ring, alpha(C.white, 0.95), 5 / zoom);
    strokePoly(ctx, ring, fascia, 3 / zoom);
  }

  return wallH + 0.55;
}
