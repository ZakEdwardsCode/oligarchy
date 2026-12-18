/* Static ground, sky, slab, roads, pads, landscaping and ground shadows. */

import { OBJECTS, OBJECT_BY_ID } from '../game/catalog';
import type { GameState, ObjectDef } from '../game/types';
import { project, type Vec2 } from './projection';
import { C, shade, alpha, mix, zoneTint } from './palette';
import {
  drawBox,
  drawCylinder,
  fillPoly,
  strokePoly,
  pts3,
  worldChip,
  groundQuad,
  chamferPath,
  line3,
  drawPoly3,
  quadY,
  quadX,
} from './primitives';
import { drawFlatRoofPanel, tinyPerson } from './art/shared';
import {
  SLAB,
  ROADS,
  SIDEWALKS,
  FLOW_EDGES,
  getDecorTrees,
  getFlowerPatches,
  objectCenter,
  zoneColorsFor,
  isHallId,
  type DecorTree,
} from './layout';
import { estimateObjectHeight } from './art';

/* ------------------------------------------------------------------ */
/* Sky                                                                */
/* ------------------------------------------------------------------ */

export function drawSky(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, reduceMotion: boolean): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#BDE8FF');
  g.addColorStop(0.48, '#E2F5FF');
  g.addColorStop(1, '#FFF3DD');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // soft sun glow, top-left
  const sun = ctx.createRadialGradient(w * 0.12, h * 0.05, 10, w * 0.12, h * 0.05, Math.max(w, h) * 0.56);
  sun.addColorStop(0, 'rgba(255, 251, 229, 0.92)');
  sun.addColorStop(0.35, 'rgba(255, 246, 214, 0.32)');
  sun.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  // drifting soft clouds (parallax screen layer)
  const drift = reduceMotion ? 0 : t;
  const clouds: Array<{ x: number; y: number; s: number; v: number; a: number }> = [
    { x: w * 0.08, y: h * 0.16, s: 1.05, v: 5.2, a: 0.62 },
    { x: w * 0.62, y: h * 0.09, s: 0.8, v: 3.1, a: 0.58 },
    { x: w * 0.86, y: h * 0.26, s: 1.25, v: 6.4, a: 0.46 },
    { x: w * 0.32, y: h * 0.36, s: 0.62, v: 2.1, a: 0.38 },
  ];
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i];
    const cx = ((c.x + drift * c.v + 260) % (w + 520)) - 260;
    const cy = c.y + Math.sin(drift * 0.08 + i * 1.7) * 5;
    drawCloud(ctx, cx, cy, c.s, c.a);
  }
  // two tiny birds gliding
  if (!reduceMotion) {
    const bt = (t * 0.018 + 0.22) % 1;
    const bx = w * (0.35 + bt * 0.6);
    const by = h * 0.17 + Math.sin(t * 0.3) * 12;
    ctx.strokeStyle = 'rgba(72, 105, 128, 0.46)';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (const [dx, dy] of [[0, 0], [22, 9]]) {
      const flap = Math.sin(t * 3.2 + dx) * 3.2;
      ctx.beginPath();
      ctx.moveTo(bx + dx - 8, by + dy - flap);
      ctx.quadraticCurveTo(bx + dx - 2, by + dy - 2, bx + dx, by + dy);
      ctx.quadraticCurveTo(bx + dx + 3, by + dy - 2, bx + dx + 9, by + dy - flap);
      ctx.stroke();
    }
  }
}

function drawCloud(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, alphaMul: number): void {
  ctx.save();
  const blobs: Array<[number, number, number, number]> = [
    [-56, 8, 46, 24],
    [-18, -8, 52, 32],
    [26, -2, 56, 30],
    [68, 10, 42, 22],
    [4, 16, 82, 22],
  ];
  for (const [dx, dy, rx, ry] of blobs) {
    const g = ctx.createRadialGradient(cx + dx * s, cy + dy * s, 2, cx + dx * s, cy + dy * s, rx * s);
    g.addColorStop(0, `rgba(255,255,255,${0.86 * alphaMul})`);
    g.addColorStop(0.62, `rgba(255,255,255,${0.6 * alphaMul})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx + dx * s, cy + dy * s, rx * s, ry * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // cool-blue underside
  const ug = ctx.createRadialGradient(cx + 8 * s, cy + 26 * s, 4, cx + 8 * s, cy + 26 * s, 76 * s);
  ug.addColorStop(0, `rgba(166, 215, 238, ${0.24 * alphaMul})`);
  ug.addColorStop(1, 'rgba(166, 215, 238, 0)');
  ctx.fillStyle = ug;
  ctx.beginPath();
  ctx.ellipse(cx + 8 * s, cy + 26 * s, 76 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Slab & ground                                                      */
/* ------------------------------------------------------------------ */

function chamferPts(x0: number, y0: number, x1: number, y1: number, c: number): Array<[number, number]> {
  return [
    [x0 + c, y0],
    [x1 - c, y0],
    [x1, y0 + c],
    [x1, y1 - c],
    [x1 - c, y1],
    [x0 + c, y1],
    [x0, y1 - c],
    [x0, y0 + c],
  ];
}

function groundPoly(
  ctx: CanvasRenderingContext2D,
  ptsTile: Array<[number, number]>,
  z: number,
  fill: string,
  stroke?: string,
  lw = 1.2,
  dash?: number[],
): void {
  const pts = ptsTile.map(([x, y]) => project(x, y, z));
  fillPoly(ctx, pts, fill);
  if (stroke) strokePoly(ctx, pts, stroke, lw, true, dash);
}

function drawSlab(ctx: CanvasRenderingContext2D): void {
  const { x0, y0, x1, y1, corner } = SLAB;
  const top = chamferPts(x0, y0, x1, y1, corner);
  const depth = 1.86; // tile-height units of visible cutaway soil

  // ground drop shadow on the sky backdrop (soft stacked outlines)
  for (let k = 3; k >= 1; k--) {
    const spread = k * 0.16;
    const shadow = chamferPts(x0 + 0.55 + spread, y0 + 0.7 + spread, x1 + 0.8 + spread, y1 + 1.05 + spread, corner + 0.3).map(([x, y]) =>
      project(x, y, -depth),
    );
    fillPoly(ctx, shadow, `rgba(52, 86, 110, ${0.05 + (3 - k) * 0.03})`);
  }

  // front-facing slab boundary, left corner → bottom corner → right corner
  const frontEdge: Array<[number, number]> = [
    [x0, y1 - corner],
    [x0 + corner, y1],
    [x1 - corner, y1],
    [x1, y1 - corner],
    [x1, y0 + corner],
  ];
  const soilLayers: Array<{ z0: number; z1: number; lit: string; shade: string }> = [
    { z0: 0.0, z1: -0.34, lit: '#EBD0A3', shade: '#D5B586' },
    { z0: -0.34, z1: -0.82, lit: '#E2C18D', shade: '#CAA575' },
    { z0: -0.82, z1: -1.3, lit: '#D6B27D', shade: '#BE9867' },
    { z0: -1.3, z1: -depth, lit: '#C6A16D', shade: '#AD8758' },
  ];
  for (let li = 0; li < soilLayers.length; li++) {
    const layer = soilLayers[li];
    for (let i = 0; i < frontEdge.length - 1; i++) {
      const a = frontEdge[i];
      const b = frontEdge[i + 1];
      const isLeftFace = Math.abs(a[1] - b[1]) < 0.001; // runs along +x → lit face
      const fill = isLeftFace ? layer.lit : layer.shade;
      drawPoly3(
        ctx,
        [
          [a[0], a[1], layer.z0],
          [b[0], b[1], layer.z0],
          [b[0], b[1], layer.z1],
          [a[0], a[1], layer.z1],
        ],
        fill,
      );
    }
    // soft layer separation line
    const sep: Vec2[] = frontEdge.map(([x, y]) => project(x, y, layer.z1));
    strokePoly(ctx, sep, 'rgba(94, 67, 38, 0.14)', 1.4, false);
  }
  // deeper dark base rim
  const basePts = frontEdge.map(([x, y]) => project(x, y, -depth));
  strokePoly(ctx, basePts, 'rgba(94, 67, 38, 0.28)', 2.0, false);
  // grass lip highlight along front edge
  const lipPts = frontEdge.map(([x, y]) => project(x, y, 0.005));
  strokePoly(ctx, lipPts, 'rgba(255,255,255,0.5)', 2.4, false);
  // few embedded pebbles & roots on soil faces
  const pebbles: Array<[number, number, number]> = [
    [x0 + 2.6, y1, -0.6], [x1 - 3.2, y1, -1.05], [x0 + 8.4, y1, -1.45], [x1 - 0.0, y1 - 3.5, -0.55],
    [x1 - 12.5, y1, -0.45], [x0 + 18.5, y1, -1.2], [x1, y1 - 8.2, -1.15], [x0 + 0.0, y1 - 5.6, -0.92],
    [x1 - 24.0, y1, -0.75], [x1, y1 - 15.5, -0.5],
  ];
  pebbles.forEach(([px, py, pz], i) => {
    const p = project(px, py, pz);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,244,224,0.55)' : i % 3 === 1 ? 'rgba(150,113,71,0.32)' : 'rgba(255,233,203,0.38)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 7 - (i % 3), 3.4, 0.1, 0, Math.PI * 2);
    ctx.fill();
  });

  // lawn top with a gentle warm-to-cool gradient
  const topPts = top.map(([x, y]) => project(x, y, 0));
  const grad = ctx.createLinearGradient(-1700, -100, 1900, 1800);
  grad.addColorStop(0, '#C9EEA3');
  grad.addColorStop(0.4, '#B4E58F');
  grad.addColorStop(1, '#9DDB85');
  fillPoly(ctx, topPts, grad);
  // inner bright rim
  strokePoly(ctx, topPts, 'rgba(255,255,255,0.4)', 1.8);

  // subtle mown lawn bands
  for (let x = x0 + 1; x < x1; x += 4) {
    const band = [
      [x, y0 + 0.4],
      [x + 2, y0 + 0.4],
      [x + 2, y1 - 0.4],
      [x, y1 - 0.4],
    ].map(([px, py]) => project(px, py, 0.001));
    fillPoly(ctx, band, 'rgba(255,255,255,0.045)');
  }
}

function drawZoneWashes(ctx: CanvasRenderingContext2D): void {
  // Utility yard (warm sand)
  groundPoly(
    ctx,
    chamferPts(0.12, 0.1, 22.12, 6.38, 0.32),
    0.006,
    'rgba(244, 233, 211, 0.88)',
    'rgba(255,255,255,0.55)',
    1.6,
  );
  // Cooling & water yard (pale aqua)
  groundPoly(
    ctx,
    chamferPts(22.42, 0.1, 35.92, 6.38, 0.32),
    0.006,
    'rgba(224, 246, 249, 0.9)',
    'rgba(255,255,255,0.6)',
    1.6,
  );
  // White-space & network band (warm cream)
  groundPoly(
    ctx,
    chamferPts(5.34, 8.92, 35.94, 19.72, 0.34),
    0.005,
    'rgba(248, 244, 235, 0.76)',
    'rgba(255,255,255,0.55)',
    1.6,
  );
  // soft circular community heart wash
  const heart = chamferPts(0.3, 22.08, 35.7, 24.92, 0.3).map(([x, y]) => project(x, y, 0.006));
  fillPoly(ctx, heart, 'rgba(255, 247, 233, 0.42)');
  // R&D side wash
  groundPoly(
    ctx,
    chamferPts(0.1, 9.0, 4.9, 19.7, 0.25),
    0.006,
    'rgba(236, 247, 238, 0.58)',
    'rgba(255,255,255,0.45)',
    1.3,
  );
  // entry meadow
  groundPoly(
    ctx,
    chamferPts(19.7, 26.9, 25.7, 31.2, 0.7),
    0.006,
    'rgba(205, 239, 169, 0.72)',
    'rgba(255,255,255,0.3)',
    1.2,
  );
}

function drawPads(ctx: CanvasRenderingContext2D, state: GameState): void {
  for (const def of OBJECTS) {
    const os = state.objects[def.id];
    const built = os ? os.built : def.initiallyBuilt;
    const z = zoneColorsFor(def);
    const [x, y] = def.origin;
    const [w, d] = def.size;
    const pad = isHallId(def.id) ? 0.19 : 0.15;
    const padColor = def.id === 'retention-pond' ? '#CDEFAC' : def.id === 'parking' || def.id === 'plaza' ? '#FBF4E8' : z.soft;
    const cut = Math.min(0.26, (w + d) * 0.05);
    const pts = chamferPath(ctx, x - pad, y - pad, w + pad * 2, d + pad * 2, 0.012, cut);
    if (built) {
      // soft drop rim to make pads feel set into the lawn
      const rim = chamferPath(ctx, x - pad + 0.05, y - pad + 0.08, w + pad * 2, d + pad * 2, 0.009, cut);
      fillPoly(ctx, rim, 'rgba(84, 120, 92, 0.16)');
      fillPoly(ctx, pts, padColor);
      strokePoly(ctx, pts, 'rgba(255,255,255,0.82)', 1.5);
      // thin accent strip at the front-left corner of the pad
      const ap = project(x - pad + cut * 0.5, y + d + pad, 0.014);
      ctx.fillStyle = alpha(z.accent, 0.75);
      ctx.beginPath();
      ctx.arc(ap.x, ap.y, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(ap.x - 1, ap.y - 1, 1.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // planned future plot: pale, dashed, still inviting
      fillPoly(ctx, pts, alpha(z.soft, 0.5));
      strokePoly(ctx, pts, alpha(z.accent, 0.6), 1.5, true, [7, 5]);
      // inner plot line
      const inner = chamferPath(ctx, x + 0.15, y + 0.15, w - 0.3, d - 0.3, 0.012, Math.max(0.1, cut - 0.08));
      strokePoly(ctx, inner, 'rgba(255,255,255,0.6)', 1.0);
    }
  }
}

function drawRoads(ctx: CanvasRenderingContext2D): void {
  // sidewalks (cream) first
  for (const s of SIDEWALKS) {
    groundPoly(
      ctx,
      [
        [s.x, s.y],
        [s.x + s.w, s.y],
        [s.x + s.w, s.y + s.d],
        [s.x, s.y + s.d],
      ],
      0.02,
      '#FAF5EB',
      'rgba(255,255,255,0.7)',
      0.8,
    );
  }
  // soft curbs on road edges
  for (const r of ROADS) {
    // drop rim
    groundPoly(
      ctx,
      [
        [r.x, r.y + r.d],
        [r.x + r.w, r.y + r.d],
        [r.x + r.w, r.y + r.d + 0.09],
        [r.x, r.y + r.d + 0.09],
      ],
      0.018,
      'rgba(90, 110, 124, 0.14)',
    );
    groundPoly(
      ctx,
      [
        [r.x, r.y],
        [r.x + r.w, r.y],
        [r.x + r.w, r.y + r.d],
        [r.x, r.y + r.d],
      ],
      0.026,
      C.road,
      'rgba(255,255,255,0.45)',
      1.1,
    );
    // subtle lighter center sheen
    if (r.kind === 'road') {
      groundPoly(
        ctx,
        [
          [r.x, r.y + 0.55],
          [r.x + r.w, r.y + 0.55],
          [r.x + r.w, r.y + 1.45],
          [r.x, r.y + 1.45],
        ],
        0.028,
        'rgba(255,255,255,0.11)',
      );
    }
  }
  // entry lane extends down to slab edge
  groundPoly(ctx, [[17, 26.9], [19, 26.9], [19, 31.7], [17, 31.7]], 0.026, C.road, 'rgba(255,255,255,0.45)', 1.0);
  // lane dashes: horizontal roads
  const laneColor = 'rgba(255,255,255,0.9)';
  for (const yc of [8.0, 21.0, 26.0]) {
    for (let x = -1.4; x < 36.8; x += 2.3) {
      const nearEntry = yc !== 8 && x > 15.8 && x < 20.2;
      if (nearEntry) continue;
      groundPoly(
        ctx,
        [
          [x, yc - 0.055],
          [x + 1.1, yc - 0.055],
          [x + 1.1, yc + 0.055],
          [x, yc + 0.055],
        ],
        0.031,
        laneColor,
      );
    }
  }
  // entry lane center dashes
  for (let y = 27.9; y < 31.1; y += 1.15) {
    groundPoly(ctx, [[17.94, y], [18.06, y], [18.06, y + 0.58], [17.94, y + 0.58]], 0.031, laneColor);
  }
  // small warm-yellow curb accents near corners of crosswalks
  for (const [cx, cy] of [[16.5, 7.06], [19.5, 7.06], [16.5, 8.94], [19.5, 8.94], [16.5, 20.06], [19.5, 20.06], [16.5, 24.55], [19.5, 24.55]]) {
    const p = project(cx, cy, 0.032);
    ctx.fillStyle = 'rgba(255,209,92,0.85)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 4.5, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // crosswalk bars across entry lane in front of gate
  for (let i = 0; i < 5; i++) {
    const bx = 17.12 + i * 0.38;
    groundPoly(ctx, [[bx, 27.52], [bx + 0.2, 27.52], [bx + 0.2, 28.08], [bx, 28.08]], 0.033, 'rgba(255,255,255,0.78)');
  }
  // trees leave the road corridor: tiny drain grates
  for (const [gx, gy] of [[5.6, 8.72], [20.4, 8.72], [5.6, 21.72], [20.4, 21.72], [5.6, 26.72], [20.4, 26.72]]) {
    groundPoly(ctx, [[gx, gy], [gx + 0.36, gy], [gx + 0.36, gy + 0.13], [gx, gy + 0.13]], 0.034, 'rgba(125, 144, 156, 0.55)');
  }
}

function drawFlowersAndGroundLife(ctx: CanvasRenderingContext2D, time: number, reduceMotion: boolean): void {
  for (const patch of getFlowerPatches()) {
    const n = 14;
    for (let i = 0; i < n; i++) {
      const h1 = ((patch.seed * 37 + i * 53) % 97) / 97;
      const h2 = ((patch.seed * 71 + i * 29) % 89) / 89;
      const fx = patch.x + h1 * patch.w;
      const fy = patch.y + h2 * patch.d;
      const p = project(fx, fy, 0.035);
      // leafy tuft
      ctx.fillStyle = i % 3 === 0 ? '#75C97B' : '#8CD68C';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 1.5, 5.2, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      // tiny flower cluster
      const col = i % 4 === 3 ? '#FFFFFF' : patch.hue;
      ctx.fillStyle = col;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(p.x - 3 + k * 3, p.y - 2 - (k % 2) * 2, 2.1, 0, Math.PI * 2);
        ctx.fill();
      }
      if (i % 5 === 0) {
        ctx.fillStyle = '#FFE38A';
        ctx.beginPath();
        ctx.arc(p.x, p.y - 3, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // stepping stone path to the monument sign & pond overlook
  const steps: Array<[number, number, number]> = [
    [19.55, 27.2, 0.3], [20.15, 27.65, 0.28], [20.75, 28.12, 0.32], [21.5, 28.2, 0.27], [22.25, 27.92, 0.28],
    [25.05, 28.42, 0.28], [25.28, 29.0, 0.28], [25.6, 29.55, 0.28], [27.8, 30.25, 0.28], [29.1, 30.42, 0.28],
  ];
  for (let i = 0; i < steps.length; i++) {
    const [sx, sy, ss] = steps[i];
    const p = project(sx, sy, 0.034);
    ctx.fillStyle = 'rgba(250,245,235,0.95)';
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, ss * 62, ss * 31, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // tiny decorative grass tufts along lawn edges
  const tufts: Array<[number, number]> = [
    [22.5, 30.6], [24.4, 26.7], [19.9, 29.9], [33.2, 26.6], [34.6, 24.2], [0.2, 21.9], [35.2, 20.3],
    [14.8, 19.2], [4.2, 14.6], [4.1, 9.5], [22.6, 13.4], [15.9, 13.7],
  ];
  for (let i = 0; i < tufts.length; i++) {
    const [tx, ty] = tufts[i];
    const p = project(tx, ty, 0.035);
    const sway = reduceMotion ? 0 : Math.sin(time * 1.1 + i) * 1.2;
    ctx.strokeStyle = i % 2 === 0 ? '#6FC378' : '#8BD68D';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(p.x + k * 3, p.y);
      ctx.quadraticCurveTo(p.x + k * 4 + sway, p.y - 5, p.x + k * 6 + sway, p.y - 10 - Math.abs(k) * 2);
      ctx.stroke();
    }
  }
}

function drawGroundConduits(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const edge of FLOW_EDGES) {
    const pts = edge.points.map(([x, y]) => project(x, y, 0.04));
    if (pts.length < 2) continue;
    ctx.strokeStyle = alpha(edge.color, 0.2);
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.strokeStyle = alpha(mix(edge.color, '#FFFFFF', 0.35), 0.4);
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 8]);
    ctx.lineDashOffset = 0;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

export function drawGroundBase(ctx: CanvasRenderingContext2D, state: GameState, time: number, reduceMotion: boolean): void {
  drawSlab(ctx);
  drawZoneWashes(ctx);
  drawPads(ctx, state);
  drawRoads(ctx);
  drawFlowersAndGroundLife(ctx, time, reduceMotion);
  drawGroundConduits(ctx);
}

/* ------------------------------------------------------------------ */
/* Ground shadows                                                     */
/* ------------------------------------------------------------------ */

export function drawGroundShadows(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.save();
  for (const def of OBJECTS) {
    const os = state.objects[def.id];
    if (!os) continue;
    if (!os.built) continue;
    if (def.id === 'retention-pond' || def.id === 'parking' || def.id === 'plaza') continue;
    const [x, y] = def.origin;
    const [w, d] = def.size;
    const h = estimateObjectHeight(def.id);
    if (isHallId(def.id)) {
      const pts = chamferPath(ctx, x + 0.2, y + 0.22, w - 0.1, d - 0.1, 0.02, 0.22);
      fillPoly(ctx, pts, 'rgba(52, 86, 112, 0.2)');
      continue;
    }
    const shadow = chamferPath(ctx, x + 0.06 + h * 0.035, y + 0.1 + h * 0.045, w - 0.12 + h * 0.03, d - 0.12 + h * 0.04, 0.018, 0.18);
    fillPoly(ctx, shadow, 'rgba(52, 86, 112, 0.17)');
  }
  ctx.restore();
}

/** Accent ground ring around the selected/hovered non-hall object. */
export function drawObjectGroundHighlight(ctx: CanvasRenderingContext2D, def: ObjectDef, color: string, strong: boolean, zoom: number): void {
  if (isHallId(def.id)) return;
  const [x, y] = def.origin;
  const [w, d] = def.size;
  const pts = chamferPath(ctx, x - 0.08, y - 0.08, w + 0.16, d + 0.16, 0.024, Math.min(0.26, (w + d) * 0.05));
  if (strong) {
    strokePoly(ctx, pts, 'rgba(255,255,255,0.95)', 5 / zoom);
    strokePoly(ctx, pts, color, 3 / zoom);
  } else {
    strokePoly(ctx, pts, 'rgba(255,255,255,0.85)', 2.2 / zoom);
  }
}

/* ------------------------------------------------------------------ */
/* Trees                                                              */
/* ------------------------------------------------------------------ */

export function drawTree(ctx: CanvasRenderingContext2D, tree: DecorTree, time: number, reduceMotion: boolean, zoom: number): void {
  const p = project(tree.x, tree.y, 0.03);
  const s = tree.scale;
  const seed = tree.seed;
  const sway = reduceMotion ? 0 : Math.sin(time * 0.85 + seed * 0.13) * 1.6 * s;
  const isBlossom = tree.variant === 'blossom';
  const isBush = tree.variant === 'bush';
  const isTall = tree.variant === 'tall';

  // ground shadow
  ctx.fillStyle = 'rgba(52, 86, 112, 0.18)';
  ctx.beginPath();
  ctx.ellipse(p.x + 7 * s, p.y + 2.5 * s, (isBush ? 13 : 21) * s, (isBush ? 6 : 9) * s, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isBush) {
    drawCanopyBlob(ctx, p.x + sway * 0.3, p.y - 12 * s, 19 * s, isBlossom, seed, 0.7);
    ctx.fillStyle = '#FFB2C8';
    ctx.beginPath();
    ctx.arc(p.x - 6 * s + sway * 0.3, p.y - 16 * s, 3 * s, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // trunk
  const trunkH = (isTall ? 46 : 32) * s;
  ctx.fillStyle = '#B98F69';
  ctx.strokeStyle = 'rgba(87, 58, 36, 0.35)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(p.x - 3.6 * s, p.y - trunkH * 0.72, 7.2 * s, trunkH * 0.78, 3 * s);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(p.x - 2.4 * s, p.y - trunkH * 0.68, 2.2 * s, trunkH * 0.58);

  // canopy: cluster of overlapping leafy circles
  const cy = p.y - trunkH - (isTall ? 12 * s : 6 * s);
  const spread = isTall ? 0.76 : 1;
  const count = isTall ? 4 : 5;
  const blobs: Array<[number, number, number]> = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + seed * 0.07;
    const rr = i === 0 ? 0 : 15 * s * spread;
    blobs.push([Math.cos(a) * rr, Math.sin(a) * rr * 0.62, (i === 0 ? 22 : 16) * s * (0.9 + ((seed + i * 7) % 5) * 0.04)]);
  }
  // back dark layer
  const dark = isBlossom ? ['#FFB6CC', '#FFC4D6', '#F79FBD'] : ['#55B466', '#63BD6F', '#4EAA62'];
  const mid = isBlossom ? ['#FFC7D8', '#FFD4E2', '#FFB9CF'] : ['#75C97A', '#86D486', '#6EC576'];
  const light = isBlossom ? ['#FFDCE7', '#FFE7EF', '#FFD0DF'] : ['#A7E18F', '#B9E99E', '#9ADC87'];
  // soft base shadow blob
  ctx.fillStyle = dark[0];
  ctx.beginPath();
  ctx.ellipse(p.x + sway, cy + 10 * s, 22 * s * spread, 16 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < blobs.length; i++) {
    const [dx, dy, r] = blobs[i];
    const bx = p.x + dx * spread + sway * (0.7 + (i % 3) * 0.15);
    const by = cy + dy;
    ctx.fillStyle = mid[(i + seed) % mid.length];
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
    // sunlit top-left lobe
    ctx.fillStyle = light[(i + seed) % light.length];
    ctx.beginPath();
    ctx.arc(bx - r * 0.26, by - r * 0.3, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    // deep underside crescent
    ctx.fillStyle = alpha(dark[(i + 1) % dark.length], 0.55);
    ctx.beginPath();
    ctx.arc(bx + r * 0.28, by + r * 0.36, r * 0.44, 0, Math.PI * 2);
    ctx.fill();
  }
  // tiny highlights / blossoms
  const dots = isBlossom ? 6 : 4;
  for (let i = 0; i < dots; i++) {
    const hx = ((seed * 13 + i * 41) % 100) / 100 - 0.5;
    const hy = ((seed * 29 + i * 23) % 100) / 100 - 0.5;
    ctx.fillStyle = isBlossom ? 'rgba(255,255,255,0.8)' : 'rgba(225,250,196,0.65)';
    ctx.beginPath();
    ctx.arc(p.x + hx * 32 * s * spread + sway, cy + hy * 24 * s, 2.1 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  void zoom;
}

function drawCanopyBlob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, blossom: boolean, seed: number, scale: number): void {
  const cols = blossom ? ['#FFB4CA', '#FFC8D8', '#FFDCE8'] : ['#67C174', '#7DCE80', '#A3E08F'];
  ctx.fillStyle = cols[0];
  ctx.beginPath();
  ctx.arc(x, y, r * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = cols[1];
  ctx.beginPath();
  ctx.arc(x - r * 0.22, y - r * 0.25, r * 0.68 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = cols[2];
  ctx.beginPath();
  ctx.arc(x - r * 0.35, y - r * 0.4, r * 0.38 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = alpha('#4B9A5C', 0.35);
  ctx.beginPath();
  ctx.arc(x + r * 0.3, y + r * 0.3, r * 0.45 * scale, 0, Math.PI * 2);
  ctx.fill();
  void seed;
}

/* ------------------------------------------------------------------ */
/* Campus monument sign (decorative, near entry)                      */
/* ------------------------------------------------------------------ */

export function drawMonumentSign(ctx: CanvasRenderingContext2D, zoom: number): void {
  const x = 21.05, y = 27.55, w = 2.15, d = 0.34, h = 0.62;
  // small cream base
  const base = chamferPath(ctx, x - 0.25, y - 0.2, w + 0.5, d + 0.5, 0.022, 0.18);
  fillPoly(ctx, base, 'rgba(255,255,255,0.55)');
  strokePoly(ctx, base, 'rgba(255,255,255,0.8)', 1.2);
  // wall
  drawBox(ctx, x, y, 0.02, w, d, h, '#FDFBF6', {
    top: '#FFFFFF', left: '#F5EFE2', right: '#DED5C4', outline: alpha(C.ink, 0.2), outlineWidth: 0.85,
  });
  // gold top accent
  quadY(ctx, x + 0.02, x + w - 0.02, y + d + 0.003, 0.48, 0.58, alpha(C.gold, 0.95));
  quadX(ctx, x + w + 0.003, y + 0.02, y + d - 0.02, 0.48, 0.58, alpha(C.gold, 0.8));
  // small hex/crown emblem on sign
  const ep = project(x + 0.32, y + d + 0.006, 0.3);
  ctx.fillStyle = C.gold;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const px = ep.x + Math.cos(a) * 11;
    const py = ep.y + Math.sin(a) * 11;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(ep.x, ep.y, 3.4, 0, Math.PI * 2);
  ctx.fill();
  // two flower box edges
  for (const fx of [x + 0.18, x + w - 0.46]) {
    drawBox(ctx, fx, y + d + 0.03, 0.01, 0.28, 0.16, 0.1, '#F5E9D9', { outlineWidth: 0.45, highlight: false });
    const fp = project(fx + 0.14, y + d + 0.11, 0.15);
    ctx.fillStyle = '#FFB3C7';
    ctx.beginPath();
    ctx.arc(fp.x - 4, fp.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFE38A';
    ctx.beginPath();
    ctx.arc(fp.x + 3, fp.y - 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  if (zoom > 0.7) {
    const p = project(x + w * 0.58, y + d + 0.02, 0.32);
    worldChip(ctx, p.x + 10, p.y + 3, 'OLIGARCHY', {
      zoom, size: 8.5, bg: 'rgba(255,255,255,0.92)', color: C.ink, bold: true, icon: '⬢', border: alpha(C.gold, 0.6),
    });
    if (zoom > 1.15) {
      const p2 = project(x + w * 0.58, y + d + 0.02, 0.16);
      ctx.save();
      ctx.font = `600 ${6.4 / zoom}px "Manrope", "Segoe UI", system-ui, sans-serif`;
      ctx.fillStyle = C.muted;
      ctx.textAlign = 'center';
      ctx.fillText('LUMEN VALLEY · CAMPUS 01', p2.x + 10, p2.y + 10);
      ctx.restore();
    }
  }
}

/* ------------------------------------------------------------------ */
/* Ambient ground actors                                              */
/* ------------------------------------------------------------------ */

const PEOPLE_PATHS: Array<{ pts: Array<[number, number]>; speed: number; offset: number; body: string; hat: string; mode: 'loop' | 'ping' }> = [
  // entry promenade between the gate, monument sign and pond overlook
  { pts: [[19.55, 27.22], [22.6, 27.22], [25.35, 27.22], [25.35, 28.5]], speed: 0.014, offset: 0.05, body: '#FF8E72', hat: '#FFD15C', mode: 'ping' },
  // corridor between NOC and loading dock
  { pts: [[10.5, 22.35], [10.5, 24.85]], speed: 0.022, offset: 0.42, body: '#FFFFFF', hat: '#FF9F2E', mode: 'ping' },
  // corridor between loading dock and security gate
  { pts: [[16.5, 22.35], [16.5, 24.85]], speed: 0.024, offset: 0.68, body: '#5B6CFF', hat: '#FFD15C', mode: 'ping' },
  // corridor between security gate and meet-me room
  { pts: [[19.5, 22.35], [19.5, 24.85]], speed: 0.02, offset: 0.22, body: '#FFD15C', hat: '#FFFFFF', mode: 'ping' },
  // central hall walkway between Atlas/Boreal and Cascade/Sovereign
  { pts: [[12.35, 14.5], [17.0, 14.5], [22.0, 14.5], [27.55, 14.5]], speed: 0.017, offset: 0.55, body: '#3FC1D7', hat: '#FFD15C', mode: 'ping' },
  // corridor between Pilot Hall and Atlas/Cascade
  { pts: [[11.5, 10.35], [11.5, 14.6], [11.5, 19.55]], speed: 0.016, offset: 0.8, body: '#FFB76B', hat: '#FFFFFF', mode: 'ping' },
  // north service road shoulder in front of Atlas and Boreal
  { pts: [[12.5, 8.86], [18.0, 8.86], [23.5, 8.86], [27.4, 8.86]], speed: 0.015, offset: 0.3, body: '#8B6CFF', hat: '#FFD15C', mode: 'ping' },
];

function samplePath(pts: Array<[number, number]>, t: number): { x: number; y: number; dx: number; dy: number } {
  const segs: Array<{ a: [number, number]; b: [number, number]; len: number }> = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segs.push({ a: pts[i], b: pts[i + 1], len });
    total += len;
  }
  let d = Math.max(0, Math.min(1, t)) * total;
  for (const s of segs) {
    if (d <= s.len || s === segs[segs.length - 1]) {
      const k = s.len > 0 ? d / s.len : 0;
      return { x: s.a[0] + (s.b[0] - s.a[0]) * k, y: s.a[1] + (s.b[1] - s.a[1]) * k, dx: s.b[0] - s.a[0], dy: s.b[1] - s.a[1] };
    }
    d -= s.len;
  }
  return { x: pts[0][0], y: pts[0][1], dx: 0, dy: 0 };
}

function pingPong(v: number): number {
  const m = ((v % 2) + 2) % 2;
  return m <= 1 ? m : 2 - m;
}

function tinyRoadTruck(ctx: CanvasRenderingContext2D, x: number, y: number, vertical: boolean, forward: boolean, bodyColor: string): void {
  const z = 0.035;
  // footprint dims: along x if horizontal, along y if vertical
  const l = 0.82, w = 0.4;
  const dir = forward ? 1 : -1;
  if (!vertical) {
    const x0 = x - l / 2, y0 = y - w / 2;
    drawBox(ctx, x0, y0, z + 0.1, l * 0.68, w, 0.58, bodyColor, { top: shade(bodyColor, 0.26), left: bodyColor, right: shade(bodyColor, -0.14), outline: alpha(C.ink, 0.24), outlineWidth: 0.8 });
    drawBox(ctx, dir > 0 ? x0 + l * 0.68 + 0.02 : x0 - 0.02 - l * 0.26, y0 + 0.04, z + 0.1, l * 0.26, w - 0.08, 0.42, '#FF9074', { top: '#FFB29E', left: '#FF9074', right: '#E2765D', outlineWidth: 0.7 });
    for (const dx of [x0 + 0.12, x0 + l - 0.2]) drawBox(ctx, dx, y0 + 0.01, z, 0.12, w - 0.02, 0.12, '#5C6F7C', { highlight: false, outlineWidth: 0.4 });
  } else {
    const x0 = x - w / 2, y0 = y - l / 2;
    drawBox(ctx, x0, y0, z + 0.1, w, l * 0.68, 0.58, bodyColor, { top: shade(bodyColor, 0.26), left: bodyColor, right: shade(bodyColor, -0.14), outline: alpha(C.ink, 0.24), outlineWidth: 0.8 });
    drawBox(ctx, x0 + 0.04, dir > 0 ? y0 + l * 0.68 + 0.02 : y0 - 0.02 - l * 0.26, z + 0.1, w - 0.08, l * 0.26, 0.42, '#FF9074', { top: '#FFB29E', left: '#FF9074', right: '#E2765D', outlineWidth: 0.7 });
    for (const dy of [y0 + 0.12, y0 + l - 0.2]) drawBox(ctx, x0 + 0.01, dy, z, w - 0.02, 0.12, 0.12, '#5C6F7C', { highlight: false, outlineWidth: 0.4 });
  }
}

export function drawAmbientActors(ctx: CanvasRenderingContext2D, state: GameState, time: number, reduceMotion: boolean): void {
  const t = reduceMotion ? 0.37 : time;
  // technicians & visitors on sidewalk paths
  for (let i = 0; i < PEOPLE_PATHS.length; i++) {
    const person = PEOPLE_PATHS[i];
    const raw = t * person.speed + person.offset;
    const k = person.mode === 'ping' ? pingPong(raw) : raw % 1;
    const pt = samplePath(person.pts, k);
    // tiny walking bob
    const bob = reduceMotion ? 0 : Math.abs(Math.sin(t * 6 + i * 1.7)) * 1.4;
    ctx.save();
    const pp = project(pt.x, pt.y, 0.035);
    ctx.translate(pp.x, pp.y - bob);
    // body capsule + head (drawn relative in screen-world px)
    ctx.fillStyle = 'rgba(52,86,110,0.2)';
    ctx.beginPath();
    ctx.ellipse(0, bob + 1, 5.2, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = person.body;
    ctx.strokeStyle = 'rgba(31,42,55,0.2)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.roundRect(-3.3, -13.5, 6.6, 10.5, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFDDC0';
    ctx.beginPath();
    ctx.arc(0, -16.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = person.hat;
    ctx.beginPath();
    ctx.arc(0, -17.8, 3.3, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-4.4, -18.2, 8.8, 1.5);
    ctx.restore();
  }

  // delivery truck doing a calm loop: south road → entry lane
  const raw = reduceMotion ? 0.6 : (t * 0.055) % 2;
  const s = pingPong(raw) * 2;
  const forward = raw <= 1;
  if (s < 1) {
    const tx = 12.7 + s * 5.3;
    tinyRoadTruck(ctx, tx, 26.0, false, forward, '#FFE08A');
  } else {
    const ty = 26.0 + (s - 1) * 4.6;
    tinyRoadTruck(ctx, 18.0, ty, true, forward, '#FFE08A');
  }

  // small vehicle on north service road (staff shuttle)
  if (!reduceMotion) {
    const vx = ((t * 0.045 + 0.35) % 1) * 38 - 1;
    tinyRoadTruck(ctx, vx, 8.0, false, true, '#8BE0EC');
  }
  void state;
}
