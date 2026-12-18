/* Masterplan layout helpers: roads, pads, hall slots, trees, flow paths and camera presets. */

import { OBJECTS, OBJECT_BY_ID } from '../game/catalog';
import type { GameState, HallId, ObjectDef, ObjectId, Selection } from '../game/types';
import { project, type Camera, type Viewport, clampZoom } from './projection';
import { C, zoneTint } from './palette';

export interface HallMeta {
  rows: number;
  cols: number;
  slotCount: number;
  fascia: string;
  pitchX: number;
  pitchY: number;
  marginX: number;
  marginY: number;
}

const HALL_FALLBACK: Record<HallId, HallMeta> = {
  'pilot-hall': { rows: 2, cols: 2, slotCount: 4, fascia: '#FFC13B', pitchX: 1.0, pitchY: 1.4, marginX: 0.75, marginY: 0.65 },
  'hall-a': { rows: 2, cols: 6, slotCount: 12, fascia: '#FF8B3D', pitchX: 0.95, pitchY: 1.5, marginX: 1.0, marginY: 0.75 },
  'hall-b': { rows: 4, cols: 6, slotCount: 24, fascia: '#56C271', pitchX: 0.92, pitchY: 0.78, marginX: 1.0, marginY: 0.6 },
  'hall-c': { rows: 6, cols: 8, slotCount: 48, fascia: '#3F8CFF', pitchX: 0.78, pitchY: 0.56, marginX: 1.1, marginY: 0.55 },
  'hall-d': { rows: 6, cols: 12, slotCount: 72, fascia: '#8B6CFF', pitchX: 0.62, pitchY: 0.55, marginX: 1.0, marginY: 0.5 },
};

export const HALL_ORDER: HallId[] = ['pilot-hall', 'hall-a', 'hall-b', 'hall-c', 'hall-d'];

export function hallMeta(hallId: HallId): HallMeta {
  const def = OBJECT_BY_ID[hallId];
  const m = def?.hall;
  const fb = HALL_FALLBACK[hallId];
  if (!m) return fb;
  return {
    rows: m.rows || fb.rows,
    cols: m.cols || fb.cols,
    slotCount: m.slotCount || fb.slotCount,
    fascia: m.fascia || fb.fascia,
    pitchX: m.pitchX || fb.pitchX,
    pitchY: m.pitchY || fb.pitchY,
    marginX: m.marginX ?? fb.marginX,
    marginY: m.marginY ?? fb.marginY,
  };
}

export function isHallId(id: string): id is HallId {
  return (HALL_ORDER as string[]).includes(id);
}

export interface RackSlotPos {
  hallId: HallId;
  slotIndex: number;
  row: number;
  col: number;
  x: number;
  y: number;
}

export function rackSlotPos(hallId: HallId, slotIndex: number): RackSlotPos {
  const def = OBJECT_BY_ID[hallId];
  const [ox, oy] = def ? def.origin : [0, 0];
  const m = hallMeta(hallId);
  const row = Math.floor(slotIndex / m.cols);
  const col = slotIndex % m.cols;
  return {
    hallId,
    slotIndex,
    row,
    col,
    x: ox + m.marginX + m.pitchX * (col + 0.5),
    y: oy + m.marginY + m.pitchY * (row + 0.5),
  };
}

export function getSelectionRackPos(state: GameState, selection: Selection | null): { x: number; y: number } | null {
  if (!selection) return null;
  if (selection.kind === 'object') {
    const def = OBJECT_BY_ID[selection.id];
    if (!def) return null;
    return { x: def.origin[0] + def.size[0] / 2, y: def.origin[1] + def.size[1] / 2 };
  }
  const rack = state.racks[selection.rackId];
  if (!rack) return null;
  const p = rackSlotPos(rack.hallId, rack.slotIndex);
  return { x: p.x, y: p.y };
}

/* ------------------------------------------------------------------ */
/* Roads & slab                                                       */
/* ------------------------------------------------------------------ */

export const SLAB = { x0: -2, y0: -2, x1: 38, y1: 32, corner: 1.25, thickness: 2.35 };

export interface RoadRect {
  x: number;
  y: number;
  w: number;
  d: number;
  axis: 'x' | 'y';
  kind: 'road' | 'lane';
}

export const ROADS: RoadRect[] = [
  { x: -2, y: 7, w: 40, d: 2, axis: 'x', kind: 'road' },
  { x: -2, y: 20, w: 40, d: 2, axis: 'x', kind: 'road' },
  { x: -2, y: 25, w: 40, d: 2, axis: 'x', kind: 'road' },
  { x: 17, y: 27, w: 2, d: 5, axis: 'y', kind: 'lane' },
  { x: 17, y: 22.2, w: 2, d: 5.8, axis: 'y', kind: 'lane' },
];

export const SIDEWALKS: RoadRect[] = [
  { x: -2, y: 6.55, w: 40, d: 0.45, axis: 'x', kind: 'road' },
  { x: -2, y: 9, w: 40, d: 0.45, axis: 'x', kind: 'road' },
  { x: -2, y: 19.55, w: 40, d: 0.45, axis: 'x', kind: 'road' },
  { x: -2, y: 22, w: 40, d: 0.45, axis: 'x', kind: 'road' },
  { x: -2, y: 24.55, w: 40, d: 0.45, axis: 'x', kind: 'road' },
  { x: -2, y: 27, w: 40, d: 0.45, axis: 'x', kind: 'road' },
  { x: 16.55, y: 27, w: 0.45, d: 5, axis: 'y', kind: 'lane' },
  { x: 19, y: 27, w: 0.45, d: 5, axis: 'y', kind: 'lane' },
  { x: 16.55, y: 22.2, w: 0.45, d: 4.35, axis: 'y', kind: 'lane' },
  { x: 19, y: 22.2, w: 0.45, d: 4.35, axis: 'y', kind: 'lane' },
];

/** A decorative campus entry walkway from the south edge to the security gate. */
export const ENTRY_STRIP = { x: 20, y: 26.9, w: 3.6, d: 4.6 };

/* ------------------------------------------------------------------ */
/* Decorative trees & flowerbeds                                      */
/* ------------------------------------------------------------------ */

export interface DecorTree {
  id: number;
  x: number;
  y: number;
  scale: number;
  variant: 'round' | 'tall' | 'blossom' | 'bush';
  seed: number;
}

export interface FlowerPatch {
  x: number;
  y: number;
  w: number;
  d: number;
  seed: number;
  hue: string;
}

function hash2(x: number, y: number, seed = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  d: number;
}

let cachedBlocked: Rect[] | null = null;
function blockedRects(): Rect[] {
  if (cachedBlocked) return cachedBlocked;
  const rects: Rect[] = [];
  for (const o of OBJECTS) {
    if (o.id === 'retention-pond') {
      rects.push({ x: o.origin[0] + 0.5, y: o.origin[1] + 0.2, w: o.size[0] - 1, d: o.size[1] - 0.4 });
    } else if (o.id === 'solar-field' || o.id === 'parking' || o.id === 'plaza') {
      // mostly hard surfaces, keep fully clear
      rects.push({ x: o.origin[0] - 0.25, y: o.origin[1] - 0.25, w: o.size[0] + 0.5, d: o.size[1] + 0.5 });
    } else {
      rects.push({ x: o.origin[0] - 0.45, y: o.origin[1] - 0.45, w: o.size[0] + 0.9, d: o.size[1] + 0.9 });
    }
  }
  for (const r of [...ROADS, ...SIDEWALKS]) {
    rects.push({ x: r.x - 0.25, y: r.y - 0.25, w: r.w + 0.5, d: r.d + 0.5 });
  }
  // campus monument & entry green
  rects.push({ x: 19.2, y: 26.8, w: 5.6, d: 2.1 });
  cachedBlocked = rects;
  return rects;
}

function pointBlocked(x: number, y: number, extra = 0.55): boolean {
  for (const r of blockedRects()) {
    if (x > r.x - extra && x < r.x + r.w + extra && y > r.y - extra && y < r.y + r.d + extra) return true;
  }
  return false;
}

let cachedTrees: DecorTree[] | null = null;
let cachedFlowers: FlowerPatch[] | null = null;

export function getDecorTrees(): DecorTree[] {
  if (cachedTrees) return cachedTrees;
  const trees: DecorTree[] = [];
  let id = 0;
  const spacing = 1.25;
  const tryAdd = (x: number, y: number, scale: number, seed: number, forceVariant?: DecorTree['variant']): boolean => {
    if (x < SLAB.x0 + 0.65 || x > SLAB.x1 - 0.65 || y < SLAB.y0 + 0.65 || y > SLAB.y1 - 0.65) return false;
    if (pointBlocked(x, y, 0.52)) return false;
    for (const t of trees) {
      const dx = t.x - x;
      const dy = t.y - y;
      if (dx * dx + dy * dy < spacing * spacing) return false;
    }
    const r = hash2(Math.round(x * 10), Math.round(y * 10), seed);
    const variant: DecorTree['variant'] =
      forceVariant ?? (r > 0.78 ? 'blossom' : r < 0.16 ? 'tall' : 'round');
    trees.push({ id: id++, x, y, scale, variant, seed: Math.floor(r * 100000) });
    return true;
  };

  // 1. Perimeter tree buffer (full, bright, leafy frame)
  const ring: Array<[number, number]> = [];
  for (let x = -1.4; x <= 37.4; x += 1.75) {
    ring.push([x, -1.25 + (hash2(x * 7, 3) - 0.5) * 0.45]);
    ring.push([x, 31.2 + (hash2(x * 5, 9) - 0.5) * 0.35]);
  }
  for (let y = -0.5; y <= 30.9; y += 1.7) {
    ring.push([-1.45 + (hash2(2, y * 3) - 0.5) * 0.35, y]);
    ring.push([37.35 + (hash2(5, y * 4) - 0.5) * 0.35, y]);
  }
  // river/pond edge planting
  ring.push([24.8, 30.2], [25.9, 30.4], [33.8, 30.2], [34.6, 30.5], [22.8, 30.0], [21.2, 28.5], [20.3, 30.5]);
  // pockets by title blocks
  ring.push(
    [-1.0, 9.8], [4.4, 9.6], [5.2, 13.4], [4.6, 13.8], [4.4, 17.8], [4.5, 21.9],
    [-1.0, 13.8], [-1.0, 19.3], [14.5, 6.2], [22.0, 6.35], [36.3, 6.4], [36.4, 9.2],
    [36.2, 19.4], [23.7, 19.4], [12.2, 19.6], [9.0, 19.6], [22.4, 13.2], [20.4, 13.8],
    [24.0, 9.1], [5.1, 15.9], [5.0, 19.1], [15.9, 15.4], [15.9, 18.8], [15.8, 12.5],
    [28.0, 24.2], [26.4, 24.1], [35.9, 24.1], [20.6, 27.9], [20.9, 29.2], [35.9, 20.4], [35.8, 16.0],
  );
  let seed = 0;
  for (const [x, y] of ring) {
    const r = hash2(Math.round(x * 13), Math.round(y * 17), 11 + seed);
    const nearPond = x > 23 && y > 26;
    const nearEdge = y < 0 || y > 30.5 || x < 0 || x > 36;
    const scale = nearPond ? 0.82 + r * 0.25 : nearEdge ? 0.95 + r * 0.42 : 0.8 + r * 0.3;
    const variant = nearPond ? (r > 0.45 ? 'round' : 'tall') : undefined;
    tryAdd(x, y, scale, seed++, variant);
  }

  // 2. Scattered meadow trees in large open lawn cells
  for (let gy = -1; gy < 32; gy += 2.1) {
    for (let gx = -1; gx < 38; gx += 2.1) {
      const r = hash2(Math.round(gx * 9), Math.round(gy * 9), 27);
      if (r < 0.57) continue;
      const x = gx + (hash2(Math.round(gx * 5), Math.round(gy * 4), 3) - 0.5) * 1.3;
      const y = gy + (hash2(Math.round(gx * 4), Math.round(gy * 5), 7) - 0.5) * 1.1;
      tryAdd(x, y, 0.72 + r * 0.35, Math.floor(gx * 19 + gy * 31));
    }
  }

  // 3. Low bushes near pond & entry
  const bushSpots: Array<[number, number]> = [
    [25.0, 29.6], [25.6, 29.4], [30.0, 29.8], [34.0, 29.8], [34.5, 29.5],
    [19.4, 28.2], [23.4, 26.8], [23.3, 28.4], [20.2, 8.8], [9.5, 19.1],
  ];
  for (const [x, y] of bushSpots) tryAdd(x, y, 0.48, id + 99, 'bush');
  cachedTrees = trees;
  return trees;
}

export function getFlowerPatches(): FlowerPatch[] {
  if (cachedFlowers) return cachedFlowers;
  cachedFlowers = [
    { x: 20.4, y: 28.2, w: 2.6, d: 0.7, seed: 4, hue: '#FF9EBB' },
    { x: 23.4, y: 26.5, w: 1.0, d: 0.6, seed: 8, hue: '#FFD15C' },
    { x: 24.3, y: 29.6, w: 1.0, d: 0.45, seed: 12, hue: '#FFB76B' },
    { x: 33.4, y: 26.6, w: 1.2, d: 0.7, seed: 17, hue: '#FF9EBB' },
    { x: 21.0, y: 13.8, w: 1.2, d: 0.5, seed: 21, hue: '#C7A6FF' },
    { x: 14.9, y: 9.3, w: 1.0, d: 0.5, seed: 25, hue: '#FFD15C' },
    { x: 16.1, y: 19.3, w: 0.8, d: 0.45, seed: 29, hue: '#FF9EBB' },
    { x: 36.4, y: 26.4, w: 0.8, d: 1.6, seed: 31, hue: '#FFD15C' },
    { x: 4.4, y: 13.8, w: 0.9, d: 0.7, seed: 35, hue: '#FFB76B' },
    { x: 35.9, y: 14.8, w: 0.7, d: 1.2, seed: 39, hue: '#FF9EBB' },
    { x: 11.8, y: 19.5, w: 0.9, d: 0.45, seed: 41, hue: '#FFD15C' },
  ];
  return cachedFlowers;
}

/* ------------------------------------------------------------------ */
/* Ground conduits & flow edges                                       */
/* ------------------------------------------------------------------ */

export type FlowKind = 'power' | 'backup' | 'bess' | 'vdc' | 'coolant' | 'return' | 'water' | 'reclaimed' | 'network' | 'heat' | 'control';

export interface FlowEdge {
  id: string;
  kind: FlowKind;
  color: string;
  points: Array<[number, number]>;
  /** Visible only when the enabling object has been built. */
  requires?: ObjectId;
  label?: string;
  speed?: number;
  dashed?: boolean;
  subtle?: boolean;
}

export const FLOW_EDGES: FlowEdge[] = [
  {
    id: 'grid-import',
    kind: 'power',
    color: C.gold,
    points: [[-1.8, 3.0], [0.6, 3.05], [1.25, 2.85], [3.9, 1.7], [6.6, 2.0], [7.2, 3.95], [7.6, 5.9], [10.8, 6.42], [16.2, 6.42], [22.0, 6.42], [27.0, 6.42], [32.8, 9.4], [33.5, 10.9]],
    label: 'grid import',
    speed: 0.07,
  },
  {
    id: 'power-halls-a-b',
    kind: 'power',
    color: C.gold,
    points: [[10.8, 6.42], [14.9, 6.42], [16.6, 8.0], [16.2, 8.9], [24.4, 8.9], [28.4, 9.9], [33.5, 10.9]],
    label: '480 V busway',
    speed: 0.085,
  },
  {
    id: 'power-halls-c-d',
    kind: 'power',
    color: C.gold,
    points: [[33.5, 10.9], [31.7, 12.4], [35.4, 15.0], [29.0, 18.1], [26.4, 20.4], [17.0, 20.3], [12.0, 19.6], [11.0, 14.2], [16.2, 13.2]],
    label: 'site power spine',
    speed: 0.06,
  },
  {
    id: 'generator-backup',
    kind: 'backup',
    color: C.amber,
    points: [[12.4, 2.2], [11.1, 2.35], [8.1, 2.4], [7.2, 2.4]],
    requires: 'generators',
    label: 'standby feed',
    speed: 0.05,
    dashed: true,
  },
  {
    id: 'fuel-line',
    kind: 'backup',
    color: C.amber,
    points: [[12.5, 4.9], [12.5, 3.7], [12.45, 3.0]],
    requires: 'fuel-farm',
    label: 'fuel header',
    speed: 0.035,
  },
  {
    id: 'bess-link',
    kind: 'bess',
    color: C.mintDeep,
    points: [[17.4, 5.25], [16.9, 6.15], [18.2, 6.42], [22.0, 6.42]],
    requires: 'bess',
    label: 'BESS',
    speed: 0.075,
  },
  {
    id: 'thermal-water',
    kind: 'coolant',
    color: C.aqua,
    points: [[25.2, 2.45], [26.8, 2.0], [28.4, 2.25], [30.6, 2.25]],
    requires: 'thermal-plant',
    label: 'chilled water',
    speed: 0.085,
  },
  {
    id: 'tower-return',
    kind: 'return',
    color: C.coral,
    points: [[30.2, 2.85], [27.9, 2.85], [26.2, 2.95]],
    requires: 'cooling-towers',
    label: 'condenser return',
    speed: 0.075,
  },
  {
    id: 'fluid-loop',
    kind: 'coolant',
    color: C.aqua,
    points: [[30.0, 4.9], [29.8, 3.9], [28.8, 3.2], [26.5, 2.65]],
    requires: 'fluid-coolers',
    label: 'facility water',
    speed: 0.08,
  },
  {
    id: 'cdu-feed',
    kind: 'coolant',
    color: C.aqua,
    points: [[28.2, 10.9], [26.0, 10.3], [24.2, 8.9], [24.2, 10.4], [24.3, 13.8], [21.9, 14.9], [20.7, 14.9]],
    requires: 'cdu-plant',
    label: 'DLC supply',
    speed: 0.095,
  },
  {
    id: 'cdu-return',
    kind: 'return',
    color: '#FF9A57',
    points: [[20.5, 15.3], [22.8, 16.0], [25.0, 15.0], [27.0, 15.2], [29.6, 12.1], [29.3, 14.0]],
    requires: 'cdu-plant',
    label: 'warm return',
    speed: 0.085,
  },
  {
    id: 'water-main-line',
    kind: 'water',
    color: C.blue,
    points: [[36.6, 2.15], [34.9, 2.15], [32.8, 1.95], [30.8, 2.95], [29.1, 4.4], [26.8, 4.9]],
    label: 'municipal water',
    speed: 0.05,
  },
  {
    id: 'reclaimed-line',
    kind: 'reclaimed',
    color: C.mint,
    points: [[26.2, 5.25], [27.0, 5.15], [28.8, 5.2], [30.2, 4.65]],
    requires: 'water-treatment',
    label: 'reclaimed',
    speed: 0.04,
  },
  {
    id: 'heat-reuse-line',
    kind: 'heat',
    color: '#FF9958',
    points: [[25.5, 3.0], [28.0, 4.15], [31.2, 4.85], [34.4, 4.85], [37.2, 4.2]],
    requires: 'heat-reuse',
    label: 'district heat',
    speed: 0.07,
  },
  {
    id: 'network-backbone',
    kind: 'network',
    color: C.indigo,
    points: [[21.7, 30.8], [21.7, 27.5], [21.9, 24.2], [23.2, 22.6], [24.9, 21.5], [28.2, 21.9], [32.4, 19.9], [35.1, 16.8], [34.0, 14.3], [32.4, 14.5], [29.3, 14.9]],
    label: 'fiber backbone',
    speed: 0.12,
  },
  {
    id: 'network-halls',
    kind: 'network',
    color: C.magenta,
    points: [[34.0, 14.3], [33.2, 12.2], [28.7, 11.0], [24.5, 12.6], [24.0, 14.1], [16.4, 14.2], [12.4, 13.1], [8.2, 13.3]],
    label: '400/800G fabric',
    speed: 0.13,
  },
  {
    id: 'vdc-bus',
    kind: 'vdc',
    color: C.amber,
    points: [[29.8, 13.2], [28.8, 13.55], [28.0, 13.55], [26.4, 14.2], [24.2, 15.2], [20.0, 15.9]],
    requires: 'vdc-800',
    label: '800 VDC',
    speed: 0.1,
  },
];

export const SUBTLE_GROUND_FLOWS: FlowEdge[] = FLOW_EDGES.filter((e) =>
  ['grid-import', 'thermal-water', 'water-main-line', 'network-backbone'].includes(e.id),
);

/* ------------------------------------------------------------------ */
/* Camera presets                                                     */
/* ------------------------------------------------------------------ */

export type MapPreset = 'pilot' | 'power' | 'cooling' | 'halls' | 'front' | 'overview';

export interface PresetDef {
  id: MapPreset;
  label: string;
  tile: [number, number];
  zoom: number;
}

export const PRESETS: PresetDef[] = [
  { id: 'pilot', label: 'Pilot', tile: [9.6, 11.8], zoom: 0.8 },
  { id: 'power', label: 'Power', tile: [10.8, 3.5], zoom: 0.79 },
  { id: 'cooling', label: 'Cooling', tile: [29.9, 3.5], zoom: 0.82 },
  { id: 'halls', label: 'Halls', tile: [18.5, 13.25], zoom: 0.64 },
  { id: 'front', label: 'Front', tile: [18.4, 24.0], zoom: 0.8 },
  { id: 'overview', label: 'Overview', tile: [18.2, 14.6], zoom: 0.52 },
];

export function presetCamera(id: MapPreset, view?: Viewport): { x: number; y: number; zoom: number } {
  const p = PRESETS.find((x) => x.id === id) ?? PRESETS[0];
  const proj = project(p.tile[0], p.tile[1], 0);
  let zoom = p.zoom;
  if (id === 'overview' && view) {
    // Fit the whole diorama into the viewport, with a gentle floor so racks stay readable.
    const fit = Math.min((view.width - 20) / 4580, (view.height - 20) / 2440);
    zoom = Math.max(0.27, Math.min(0.55, fit > 0 ? fit : p.zoom));
  } else if (view && view.width < 640) {
    zoom = Math.min(zoom, 0.62);
  }
  zoom = clampZoom(zoom, view);
  if (id === 'overview') return { x: proj.x, y: proj.y - 12, zoom };
  return { x: proj.x, y: proj.y - 36, zoom };
}

/** Approximate the on-screen position of the campus center, for sky/cloud parallax. */
export function campusCenterProjected(): { x: number; y: number } {
  return project(17.5, 14.5, 0);
}

export function objectCenter(id: ObjectId): { x: number; y: number } {
  const def: ObjectDef | undefined = OBJECT_BY_ID[id];
  if (!def) return { x: 0, y: 0 };
  return { x: def.origin[0] + def.size[0] / 2, y: def.origin[1] + def.size[1] / 2 };
}

export function zoneColorsFor(def: ObjectDef): { pad: string; accent: string; soft: string } {
  return zoneTint(def.zone);
}

export function ensureCameraAnchor(cam: Camera, dt: number): void {
  const k = 1 - Math.exp(-dt * 7);
  cam.anchorX += (cam.targetAnchorX - cam.anchorX) * k;
  cam.anchorY += (cam.targetAnchorY - cam.anchorY) * k;
}
