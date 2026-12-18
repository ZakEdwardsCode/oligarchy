/* Oligarchy map renderer: camera, layered diorama draw passes, animations, hit testing & tooltips. */

import { OBJECTS, OBJECT_BY_ID } from '../game/catalog';
import { GPU_SPECS, GPU_ORDER } from '../game/gpus';
import type { DerivedState, GameState, HallId, ObjectDef, ObjectId, RackState, Selection } from '../game/types';
import {
  applyCameraTransform,
  clampCamera,
  clampZoom,
  clientToWorld,
  createDefaultCamera,
  HEIGHT_UNIT,
  pointInPolygon,
  polygonBounds,
  project,
  resetTransform,
  tileToClient,
  visibleWorldRect,
  worldToClient,
  type Camera,
  type Vec2,
  type Viewport,
} from './projection';
import { C, alpha, hexToRgb, mix, shade, zoneTint } from './palette';
import { fillPoly, drawPuffWorld } from './primitives';
import {
  FLOW_EDGES,
  PRESETS,
  HALL_ORDER,
  getDecorTrees,
  hallMeta,
  isHallId,
  objectCenter,
  presetCamera,
  rackSlotPos,
  type DecorTree,
  type FlowEdge,
  type MapPreset,
} from './layout';
import { drawObjectArt, estimateObjectHeight, getEmitters } from './art';
import {
  drawAmbientActors,
  drawGroundBase,
  drawGroundShadows,
  drawMonumentSign,
  drawObjectGroundHighlight,
  drawSky,
  drawTree,
} from './base';
import { rackDimensions } from './racks';
import { formatKW, formatM3, formatNumber, formatMoney } from '../game/format';

export interface HitRegion {
  kind: 'object' | 'rack';
  id: string;
  objectId?: ObjectId;
  label: string;
  status: string;
  accent?: string;
  polygon: Vec2[];
}

export interface MapRendererOptions {
  onHoverChange?: (hit: HitRegion | null) => void;
}

interface Tween {
  x: number;
  y: number;
  zoom: number;
}

interface FlowLabel {
  world: Vec2;
  text: string;
  color: string;
  danger: boolean;
}

interface BuildLabel {
  world: Vec2;
  text: string;
  accent: string;
  progress: number;
}

interface WarningMarker {
  world: Vec2;
  title: string;
  objectId: ObjectId;
}

interface ObjectCacheEntry {
  key: string;
  canvas: HTMLCanvasElement;
  xMin: number;
  yMin: number;
  wWorld: number;
  hWorld: number;
  height: number;
}

const MAX_PARTICLES = 84;

export class MapRenderer {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private view: Viewport = { width: 1, height: 1 };
  private dpr = 1;
  private cam: Camera = createDefaultCamera();
  private state: GameState | null = null;
  private derived: DerivedState | null = null;
  private selection: Selection | null = null;
  private flows = false;
  private reduceMotion = false;
  private initialized = false;
  private tween: Tween | null = null;
  private hitRegions: HitRegion[] = [];
  private hover: HitRegion | null = null;
  private hoverKey: string | null = null;
  private timeSec = 0;
  private lastNow = 0;
  private flowLabels: FlowLabel[] = [];
  private buildLabels: BuildLabel[] = [];
  private warningMarkers: WarningMarker[] = [];
  private objectCache = new Map<ObjectId, ObjectCacheEntry>();
  private cacheScale = 1.4;
  private opts: MapRendererOptions;

  constructor(canvas: HTMLCanvasElement, opts: MapRendererOptions = {}) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.opts = opts;
  }

  /* ----------------------------- public API ----------------------------- */

  resize(width: number, height: number, dpr: number): void {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    const nd = Math.max(1, Math.min(2, dpr || 1));
    const changed = w !== this.view.width || h !== this.view.height || nd !== this.dpr;
    this.view = { width: w, height: h };
    this.dpr = nd;
    this.cacheScale = w < 800 ? 1.0 : 1.25;
    if (changed) {
      this.canvas.width = Math.round(w * nd);
      this.canvas.height = Math.round(h * nd);
    }
    if (!this.initialized && w > 10 && h > 10) {
      this.initialized = true;
      this.applyPreset('pilot', true);
    }
    clampCamera(this.cam);
  }

  setData(state: GameState, derived: DerivedState): void {
    this.state = state;
    this.derived = derived;
  }

  setSelection(selection: Selection | null): void {
    this.selection = selection;
  }

  setFlows(flows: boolean): void {
    this.flows = flows;
  }

  setReduceMotion(value: boolean): void {
    this.reduceMotion = value;
  }

  /** Focus the map on a selection, positioning it inside the visible area left of / above the drawer. */
  focusSelection(selection: Selection | null, anchorX: number, anchorY: number): void {
    this.cam.targetAnchorX = anchorX;
    this.cam.targetAnchorY = anchorY;
    if (!selection || !this.state) return;
    const target = this.selectionTarget(selection);
    if (!target) return;
    const desiredZoom = clampZoom(target.zoom, this.view);
    this.tween = { x: target.x, y: target.y, zoom: desiredZoom };
  }

  setAnchor(anchorX: number, anchorY: number, immediate = false): void {
    this.cam.targetAnchorX = anchorX;
    this.cam.targetAnchorY = anchorY;
    if (immediate) {
      this.cam.anchorX = anchorX;
      this.cam.anchorY = anchorY;
    }
  }

  focusObject(id: ObjectId): void {
    const def = OBJECT_BY_ID[id];
    if (!def) return;
    const c = objectCenter(id);
    const p = project(c.x, c.y, 0.2);
    this.tween = { x: p.x, y: p.y - 24, zoom: clampZoom(isHallId(id) ? 0.86 : 1.0, this.view) };
  }

  focusRack(rackId: string): void {
    const rack = this.state?.racks[rackId];
    if (!rack) return;
    const pos = rackSlotPos(rack.hallId, rack.slotIndex);
    const p = project(pos.x, pos.y, 0.4);
    this.tween = { x: p.x, y: p.y - 20, zoom: clampZoom(Math.max(1.08, Math.min(1.25, this.cam.zoom)), this.view) };
  }

  setPreset(preset: MapPreset): void {
    this.applyPreset(preset, false);
  }

  resetView(): void {
    this.cam.targetAnchorX = 0.5;
    this.cam.targetAnchorY = 0.5;
    this.applyPreset('pilot', false);
  }

  zoomBy(factor: number): void {
    const ax = this.view.width * this.cam.anchorX;
    const ay = this.view.height * this.cam.anchorY;
    this.zoomAt(ax, ay, factor);
  }

  /** Pan by a screen-space delta in CSS pixels. */
  panBy(dx: number, dy: number): void {
    this.tween = null;
    this.cam.x -= dx / this.cam.zoom;
    this.cam.y -= dy / this.cam.zoom;
    clampCamera(this.cam);
  }

  /** Zoom keeping the world point under (clientX, clientY) fixed. */
  zoomAt(clientX: number, clientY: number, factor: number): void {
    const before = clientToWorld({ x: clientX, y: clientY }, this.cam, this.view);
    const nz = clampZoom(this.cam.zoom * factor, this.view);
    if (Math.abs(nz - this.cam.zoom) < 0.0001) return;
    this.tween = null;
    this.cam.zoom = nz;
    this.cam.x = before.x - (clientX - this.view.width * this.cam.anchorX) / nz;
    this.cam.y = before.y - (clientY - this.view.height * this.cam.anchorY) / nz;
    clampCamera(this.cam);
  }

  hitTest(clientX: number, clientY: number): HitRegion | null {
    for (let i = this.hitRegions.length - 1; i >= 0; i--) {
      const r = this.hitRegions[i];
      if (pointInPolygon(clientX, clientY, r.polygon)) return r;
    }
    return null;
  }

  setHover(clientX: number | null, clientY: number | null): HitRegion | null {
    const hit = clientX === null || clientY === null ? null : this.hitTest(clientX, clientY);
    const key = hit ? `${hit.kind}:${hit.id}` : null;
    if (key !== this.hoverKey) {
      this.hoverKey = key;
      this.hover = hit;
      this.opts.onHoverChange?.(hit);
    } else {
      this.hover = hit;
    }
    return hit;
  }

  getHovered(): HitRegion | null {
    return this.hover;
  }

  getCursorAt(clientX: number, clientY: number): string {
    return this.hitTest(clientX, clientY) ? 'pointer' : 'grab';
  }

  getCameraSnapshot(): { x: number; y: number; zoom: number } {
    return { x: this.cam.x, y: this.cam.y, zoom: this.cam.zoom };
  }

  /* ----------------------------- camera ----------------------------- */

  private applyPreset(id: MapPreset, immediate: boolean): void {
    const target = presetCamera(id, this.view);
    if (immediate) {
      this.cam.x = target.x;
      this.cam.y = target.y;
      this.cam.zoom = clampZoom(target.zoom, this.view);
      this.cam.anchorX = this.cam.targetAnchorX;
      this.cam.anchorY = this.cam.targetAnchorY;
      this.tween = null;
    } else {
      this.tween = { x: target.x, y: target.y, zoom: clampZoom(target.zoom, this.view) };
    }
    clampCamera(this.cam);
  }

  private selectionTarget(selection: Selection): { x: number; y: number; zoom: number } | null {
    if (selection.kind === 'object') {
      const def = OBJECT_BY_ID[selection.id];
      if (!def) return null;
      const cx = def.origin[0] + def.size[0] / 2;
      const cy = def.origin[1] + def.size[1] / 2;
      const p = project(cx, cy, 0.15);
      const isHall = isHallId(def.id);
      return {
        x: p.x,
        y: p.y - (isHall ? 28 : 18),
        zoom: isHall ? 0.84 : 1.02,
      };
    }
    const rack = this.state?.racks[selection.rackId];
    if (!rack) return null;
    const pos = rackSlotPos(rack.hallId, rack.slotIndex);
    const p = project(pos.x, pos.y, 0.45);
    return { x: p.x, y: p.y - 12, zoom: Math.max(1.06, Math.min(1.28, Math.max(1.06, this.cam.zoom))) };
  }

  private updateCamera(dt: number): void {
    const k = 1 - Math.exp(-dt * 8.5);
    this.cam.anchorX += (this.cam.targetAnchorX - this.cam.anchorX) * k;
    this.cam.anchorY += (this.cam.targetAnchorY - this.cam.anchorY) * k;
    if (this.tween) {
      const t = 1 - Math.exp(-dt * 7.5);
      this.cam.x += (this.tween.x - this.cam.x) * t;
      this.cam.y += (this.tween.y - this.cam.y) * t;
      this.cam.zoom += (this.tween.zoom - this.cam.zoom) * t;
      if (
        Math.abs(this.tween.x - this.cam.x) < 0.6 &&
        Math.abs(this.tween.y - this.cam.y) < 0.6 &&
        Math.abs(this.tween.zoom - this.cam.zoom) < 0.0015
      ) {
        this.cam.x = this.tween.x;
        this.cam.y = this.tween.y;
        this.cam.zoom = this.tween.zoom;
        this.tween = null;
      }
    }
    clampCamera(this.cam);
  }

  /* ----------------------------- render ----------------------------- */

  render(nowMs: number): void {
    if (!this.initialized) return;
    const state = this.state;
    const derived = this.derived;
    if (!state || !derived) return;
    const now = nowMs / 1000;
    const dt = this.lastNow === 0 ? 0.016 : Math.min(0.05, Math.max(0.001, now - this.lastNow));
    this.lastNow = now;
    this.timeSec = now;
    this.updateCamera(dt);

    const ctx = this.ctx;
    const { width, height } = this.view;
    resetTransform(ctx, this.dpr);
    ctx.globalAlpha = 1;
    drawSky(ctx, width, height, this.timeSec, this.reduceMotion);

    applyCameraTransform(ctx, this.cam, this.view, this.dpr);
    const vis = visibleWorldRect(this.cam, this.view, 170);

    this.hitRegions = [];
    this.flowLabels = [];
    this.buildLabels = [];
    this.warningMarkers = [];

    drawGroundBase(ctx, state, this.timeSec, this.reduceMotion);
    drawGroundShadows(ctx, state);
    this.drawSelectionGroundRings(ctx, state, derived);
    this.drawSortedItems(ctx, state, derived, vis);
    if (this.flows) this.drawFlowOverlay(ctx, state, derived, vis);
    if (!this.reduceMotion) this.drawParticles(ctx, state, derived);
    drawAmbientActors(ctx, state, this.timeSec, this.reduceMotion);

    resetTransform(ctx, this.dpr);
    this.drawScreenOverlay(ctx, state, derived);
  }

  /* ----------------------------- ground highlights ----------------------------- */

  private drawSelectionGroundRings(ctx: CanvasRenderingContext2D, state: GameState, derived: DerivedState): void {
    void state;
    void derived;
    if (this.selection?.kind === 'object') {
      const def = OBJECT_BY_ID[this.selection.id];
      if (def) drawObjectGroundHighlight(ctx, def, def.accent || zoneTint(def.zone).accent, true, this.cam.zoom);
    }
    if (this.hover && this.hover.kind === 'object' && this.hover.objectId && this.hover.objectId !== (this.selection?.kind === 'object' ? this.selection.id : null)) {
      const def = OBJECT_BY_ID[this.hover.objectId];
      if (def) drawObjectGroundHighlight(ctx, def, def.accent || zoneTint(def.zone).accent, false, this.cam.zoom);
    }
  }

  /* ----------------------------- sorted objects ----------------------------- */

  private racksByHall(state: GameState): Record<HallId, RackState[]> {
    const map: Record<HallId, RackState[]> = {
      'pilot-hall': [],
      'hall-a': [],
      'hall-b': [],
      'hall-c': [],
      'hall-d': [],
    };
    for (const rack of Object.values(state.racks)) {
      const arr = map[rack.hallId];
      if (arr) arr.push(rack);
    }
    for (const id of HALL_ORDER) map[id].sort((a, b) => a.slotIndex - b.slotIndex);
    return map;
  }

  private itemVisibleFootprint(def: ObjectDef, heightTiles: number, vis: { x0: number; y0: number; x1: number; y1: number }): boolean {
    const [ox, oy] = def.origin;
    const [w, d] = def.size;
    const pad = 0.45;
    const xs = [ox - pad, ox + w + pad];
    const ys = [oy - pad, oy + d + pad];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const x of xs) {
      for (const y of ys) {
        const p0 = project(x, y, 0);
        const p1 = project(x, y, heightTiles + 0.6);
        minX = Math.min(minX, p0.x, p1.x);
        maxX = Math.max(maxX, p0.x, p1.x);
        minY = Math.min(minY, p0.y, p1.y);
        maxY = Math.max(maxY, p0.y, p1.y);
      }
    }
    return maxX >= vis.x0 && minX <= vis.x1 && maxY >= vis.y0 && minY <= vis.y1;
  }

  private drawSortedItems(ctx: CanvasRenderingContext2D, state: GameState, derived: DerivedState, vis: { x0: number; y0: number; x1: number; y1: number }): void {
    const racksByHall = this.racksByHall(state);
    const trees = getDecorTrees();
    type Item = { depth: number; type: 'object' | 'tree' | 'sign'; def?: ObjectDef; tree?: DecorTree };
    const items: Item[] = [];
    for (const def of OBJECTS) {
      const [ox, oy] = def.origin;
      const [w, d] = def.size;
      const depth = ox + w + oy + d + (isHallId(def.id) ? 0.15 : 0);
      items.push({ depth, type: 'object', def });
    }
    for (const tree of trees) {
      const p = project(tree.x, tree.y, 0);
      if (p.x < vis.x0 - 40 || p.x > vis.x1 + 40 || p.y < vis.y0 - 120 || p.y > vis.y1 + 40) continue;
      items.push({ depth: tree.x + tree.y, type: 'tree', tree });
    }
    // monument sign on the entry lawn
    const signPos = project(22.1, 27.72, 0.3);
    if (signPos.x >= vis.x0 - 100 && signPos.x <= vis.x1 + 100 && signPos.y >= vis.y0 - 100 && signPos.y <= vis.y1 + 100) {
      items.push({ depth: 22.1 + 27.72, type: 'sign' });
    }
    items.sort((a, b) => a.depth - b.depth);

    const throttledAll = derived.opsFactor < 0.999;
    const selObject = this.selection?.kind === 'object' ? this.selection.id : null;
    const selRack = this.selection?.kind === 'rack' ? this.selection.rackId : null;
    const hoverObject = this.hover?.kind === 'object' ? this.hover.objectId ?? null : null;
    const hoverRack = this.hover?.kind === 'rack' ? this.hover.id : null;

    for (const item of items) {
      if (item.type === 'tree' && item.tree) {
        drawTree(ctx, item.tree, this.timeSec, this.reduceMotion, this.cam.zoom);
        continue;
      }
      if (item.type === 'sign') {
        drawMonumentSign(ctx, this.cam.zoom);
        continue;
      }
      const def = item.def;
      if (!def) continue;
      const os = state.objects[def.id] ?? { id: def.id, tier: 0, built: def.initiallyBuilt };
      const estH = estimateObjectHeight(def.id);
      if (!this.itemVisibleFootprint(def, estH, vis)) continue;
      const isHall = isHallId(def.id);
      const artCtx = {
        ctx,
        state,
        derived,
        obj: def,
        os,
        tier: os.tier,
        built: os.built,
        time: this.timeSec,
        zoom: this.cam.zoom,
        reduceMotion: this.reduceMotion,
        detail: Math.max(0, Math.min(1, (this.cam.zoom - 0.55) / 0.8)),
        isSelected: selObject === def.id,
        isHovered: hoverObject === def.id,
        flows: this.flows,
      };
      let height = estH;
      if (isHall) {
        const hallId = def.id as HallId;
        const hallRacks = racksByHall[hallId];
        height = drawObjectArt(artCtx, {
          racks: hallRacks,
          selectedRackId: selRack,
          hoveredRackId: hoverRack,
          throttled: throttledAll,
        });
        if (os.built) {
          this.registerObjectHit(def, height, derived);
          this.registerHallRackHits(hallId, hallRacks, derived);
        } else {
          this.registerObjectHit(def, height, derived);
        }
      } else {
        height = this.drawNonHallCached(ctx, artCtx, def, state);
        this.registerObjectHit(def, height, derived);
      }
    }
  }

  /**
   * Cache built non-hall objects as high-resolution sprites. Animations inside the art
   * step at 12 fps (time bucket), while particles, flows and actors stay at 60 fps.
   * Unbuilt plots are drawn live so their labels stay crisp at every zoom level.
   */
  private drawNonHallCached(
    ctx: CanvasRenderingContext2D,
    artCtx: {
      ctx: CanvasRenderingContext2D;
      state: GameState;
      derived: DerivedState;
      obj: ObjectDef;
      os: GameState['objects'][ObjectId];
      tier: number;
      built: boolean;
      time: number;
      zoom: number;
      reduceMotion: boolean;
      detail: number;
      isSelected: boolean;
      isHovered: boolean;
      flows: boolean;
    },
    def: ObjectDef,
    state: GameState,
  ): number {
    const os = artCtx.os;
    if (!os.built) return drawObjectArt(artCtx);
    // The pond keeps live 60 fps ripples, butterflies and fountain sparkles.
    if (def.id === 'retention-pond') return drawObjectArt(artCtx);
    if (typeof document === 'undefined' || !document.createElement) return drawObjectArt(artCtx);

    const bucket = this.reduceMotion ? 0 : Math.floor(this.timeSec * 12);
    const cards = state.globalCards;
    const cardBits = `${cards.containment ? 1 : 0}${cards.rdhx ? 1 : 0}${cards.dlc ? 1 : 0}${cards.warmWater45 ? 1 : 0}${cards.immersion ? 1 : 0}`;
    const stageBit = def.id === 'immersion-lab' ? state.stage : 0;
    const key = `${def.id}|${os.tier}|${os.build ? 1 : 0}|${cardBits}|${stageBit}|${bucket}`;
    let entry = this.objectCache.get(def.id);
    if (!entry) {
      const [ox, oy] = def.origin;
      const [w, d] = def.size;
      const extraX = def.id === 'utility-feed' ? 2.9 : def.id === 'fabric-core' ? 1.5 : 0;
      const padX = 0.9 + extraX;
      const padY = 0.9;
      const zMax = estimateObjectHeight(def.id) + 1.2 + (os.build ? 0.9 : 0);
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const x of [ox - padX, ox + w + padX]) {
        for (const y of [oy - padY, oy + d + padY]) {
          for (const z of [0, zMax]) {
            const p = project(x, y, z);
            minX = Math.min(minX, p.x);
            maxX = Math.max(maxX, p.x);
            minY = Math.min(minY, p.y);
            maxY = Math.max(maxY, p.y);
          }
        }
      }
      minX -= 24;
      maxX += 24;
      minY -= 24;
      maxY += 24;
      const wWorld = maxX - minX;
      const hWorld = maxY - minY;
      let scale = this.cacheScale;
      const maxDim = Math.max(wWorld * scale, hWorld * scale);
      if (maxDim > 1800) scale = Math.max(0.8, (scale * 1800) / maxDim);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.ceil(wWorld * scale));
      canvas.height = Math.max(1, Math.ceil(hWorld * scale));
      entry = { key: '', canvas, xMin: minX, yMin: minY, wWorld, hWorld, height: estimateObjectHeight(def.id) };
      this.objectCache.set(def.id, entry);
    }

    if (entry.key !== key) {
      const octx = entry.canvas.getContext('2d');
      if (!octx) return drawObjectArt(artCtx);
      const scaleX = entry.canvas.width / entry.wWorld;
      const scaleY = entry.canvas.height / entry.hWorld;
      octx.setTransform(1, 0, 0, 1, 0, 0);
      octx.clearRect(0, 0, entry.canvas.width, entry.canvas.height);
      octx.setTransform(scaleX, 0, 0, scaleY, -entry.xMin * scaleX, -entry.yMin * scaleY);
      const cachedCtx = {
        ...artCtx,
        ctx: octx,
        time: bucket / 12,
        zoom: 1,
        detail: 1,
        isSelected: false,
        isHovered: false,
        flows: false,
      };
      entry.height = drawObjectArt(cachedCtx);
      entry.key = key;
    }
    ctx.drawImage(entry.canvas, entry.xMin, entry.yMin, entry.wWorld, entry.hWorld);
    return entry.height;
  }

  /* ----------------------------- hit registration ----------------------------- */

  private polyRectFromWorldBounds(minX: number, minY: number, maxX: number, maxY: number): Vec2[] {
    const tl = worldToClient({ x: minX, y: minY }, this.cam, this.view);
    const tr = worldToClient({ x: maxX, y: minY }, this.cam, this.view);
    const br = worldToClient({ x: maxX, y: maxY }, this.cam, this.view);
    const bl = worldToClient({ x: minX, y: maxY }, this.cam, this.view);
    return [tl, tr, br, bl];
  }

  private clientPolyFromWorldPoints(pts: Vec2[]): Vec2[] {
    const b = polygonBounds(pts);
    return this.polyRectFromWorldBounds(b.minX, b.minY, b.maxX, b.maxY);
  }

  private registerObjectHit(def: ObjectDef, heightTiles: number, derived: DerivedState): void {
    const [ox, oy] = def.origin;
    const [w, d] = def.size;
    const pad = isHallId(def.id) ? 0.0 : 0.18;
    const cornersW: Vec2[] = [];
    for (const x of [ox - pad, ox + w + pad]) {
      for (const y of [oy - pad, oy + d + pad]) {
        cornersW.push(project(x, y, 0));
        cornersW.push(project(x, y, Math.max(0.45, heightTiles + 0.15)));
      }
    }
    const polygon = this.clientPolyFromWorldPoints(cornersW);
    const status = this.objectStatus(def, derived);
    this.hitRegions.push({
      kind: 'object',
      id: def.id,
      objectId: def.id,
      label: def.name,
      status,
      accent: def.accent || zoneTint(def.zone).accent,
      polygon,
    });
  }

  private registerHallRackHits(hallId: HallId, racks: RackState[], derived: DerivedState): void {
    const meta = hallMeta(hallId);
    const def = OBJECT_BY_ID[hallId];
    const floorZ = 0.15 + 0.01;
    for (const rack of racks) {
      const pos = rackSlotPos(hallId, rack.slotIndex);
      const dims = rackDimensions(meta.pitchX, meta.pitchY, rack.model);
      const occupied = (rack.model !== null && rack.units > 0) || rack.queue.length > 0;
      const pad = occupied ? 0.035 : 0.01;
      const x0 = pos.x - dims.rw / 2 - pad;
      const x1 = pos.x + dims.rw / 2 + pad;
      const y0 = pos.y - dims.rd / 2 - pad;
      const y1 = pos.y + dims.rd / 2 + pad;
      const z0 = floorZ;
      const z1 = floorZ + dims.h + (occupied ? 0.36 : 0.05);
      const cornersW: Vec2[] = [];
      for (const x of [x0, x1]) {
        for (const y of [y0, y1]) {
          cornersW.push(project(x, y, z0));
          cornersW.push(project(x, y, z1));
        }
      }
      const polygon = this.clientPolyFromWorldPoints(cornersW);
      if (occupied) {
        const spec = rack.model ? GPU_SPECS[rack.model] : null;
        const gpus = spec ? (spec.kind === 'node' ? rack.units * spec.gpusPerUnit : rack.units * spec.gpusPerRack) : 0;
        const kw = spec ? (spec.kind === 'node' ? rack.units * spec.kwPerUnit : rack.units * spec.kwPerFullRack) : 0;
        const q = rack.queue[0];
        let status: string;
        if (q) {
          status = `${q.label} · ${Math.round((1 - q.remainingSec / Math.max(0.1, q.totalSec)) * 100)}%`;
        } else if (spec) {
          status = `${spec.shortName} · ${gpus} GPUs · ${formatKW(kw)}${derived.opsFactor < 0.999 ? ' · throttled' : ''}`;
        } else {
          status = 'Rack';
        }
        this.hitRegions.push({
          kind: 'rack',
          id: rack.id,
          label: spec ? spec.displayName : 'GPU rack',
          status,
          accent: spec?.accent,
          polygon,
        });
      } else {
        this.hitRegions.push({
          kind: 'object',
          id: hallId,
          objectId: hallId,
          label: `${def?.name ?? hallId} · empty rack slot`,
          status: 'Click to open the hall and add compute',
          accent: meta.fascia,
          polygon,
        });
      }
    }
  }

  private limitObjectIds(derived: DerivedState): Set<ObjectId> {
    const ids = new Set<ObjectId>();
    if (derived.power.limit < 0.999 && derived.power.limiting) ids.add(derived.power.limiting);
    if (derived.cooling.limit < 0.999 && derived.cooling.limiting) ids.add(derived.cooling.limiting);
    if (derived.water.limit < 0.999 && derived.water.limiting) ids.add(derived.water.limiting);
    if (derived.fabric.limit < 0.999 && derived.fabric.limiting) ids.add(derived.fabric.limiting);
    return ids;
  }

  private objectStatus(def: ObjectDef, derived: DerivedState): string {
    const state = this.state;
    const os = state?.objects[def.id];
    if (!os) return def.initiallyBuilt ? 'Online' : 'Planned';
    if (os.build) {
      const pct = Math.round((1 - os.build.remainingSec / Math.max(0.1, os.build.totalSec)) * 100);
      return `${os.built ? 'Upgrading' : 'Building'} · ${pct}%`;
    }
    if (!os.built) return 'Planned · click to inspect';
    if (this.limitObjectIds(derived).has(def.id)) return 'At limit — click to inspect';
    if (def.id === 'pilot-hall' && state) {
      const pilot = Object.values(state.racks).filter((r) => r.hallId === 'pilot-hall' && r.model && r.units > 0);
      const gpus = pilot.reduce((a, r) => {
        const s = GPU_SPECS[r.model!];
        return a + (s.kind === 'node' ? r.units * s.gpusPerUnit : r.units * s.gpusPerRack);
      }, 0);
      return gpus > 0 ? `Online · ${gpus} GPUs · click to inspect` : 'Online · click to inspect';
    }
    return 'Online · click to inspect';
  }

  /* ----------------------------- flow overlay ----------------------------- */

  private edgeActive(edge: FlowEdge, state: GameState): boolean {
    if (!edge.requires) return true;
    return !!state.objects[edge.requires]?.built;
  }

  private drawFlowOverlay(ctx: CanvasRenderingContext2D, state: GameState, derived: DerivedState, vis: { x0: number; y0: number; x1: number; y1: number }): void {
    // lighten the diorama slightly so flow lines pop without darkening
    const rect = [
      { x: vis.x0, y: vis.y0 },
      { x: vis.x1, y: vis.y0 },
      { x: vis.x1, y: vis.y1 },
      { x: vis.x0, y: vis.y1 },
    ];
    fillPoly(ctx, rect, 'rgba(255,255,255,0.085)');

    const t = this.reduceMotion ? 0.35 : this.timeSec;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const edge of FLOW_EDGES) {
      if (!this.edgeActive(edge, state)) continue;
      const pts = edge.points.map(([x, y]) => project(x, y, 0.07));
      if (pts.length < 2) continue;
      const baseW = edge.kind === 'network' ? 3.2 : edge.kind === 'power' || edge.kind === 'vdc' ? 4 : 3.4;
      // soft halo bed
      ctx.strokeStyle = alpha(edge.color, 0.24);
      ctx.lineWidth = baseW + 5;
      ctx.setLineDash(edge.dashed ? [7, 9] : []);
      ctx.lineDashOffset = 0;
      this.traceWorldPath(ctx, pts);
      ctx.stroke();
      // bright core
      ctx.strokeStyle = alpha(mix(edge.color, '#FFFFFF', 0.12), 0.72);
      ctx.lineWidth = baseW;
      ctx.setLineDash(edge.dashed ? [7, 9] : []);
      this.traceWorldPath(ctx, pts);
      ctx.stroke();
      // animated flow dashes
      ctx.setLineDash([]);
      if (!edge.dashed) {
        const speedPx = 42 + (edge.speed ?? 0.06) * 380;
        ctx.strokeStyle = alpha(shade(edge.color, 0.35), 0.96);
        ctx.lineWidth = baseW * 0.82;
        ctx.setLineDash([11, 23]);
        ctx.lineDashOffset = -((t * speedPx) % 34);
        this.traceWorldPath(ctx, pts);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      // travelling pulse dots (white-hot centers)
      const loops = edge.kind === 'network' ? 3 : 2;
      for (let k = 0; k < loops; k++) {
        const u = (((t * (0.045 + (edge.speed ?? 0.06) * 0.38) + k / loops + (edge.id.length % 5) * 0.07) % 1) + 1) % 1;
        const p = pointAtFraction(pts, u);
        if (p.x < vis.x0 || p.x > vis.x1 || p.y < vis.y0 || p.y > vis.y1) continue;
        drawPulseDot(ctx, p, edge.color, 5.6);
      }
    }
    ctx.restore();

    // build compact labels for key flows
    const powerDanger = derived.power.limit < 0.999;
    const coolDanger = derived.cooling.limit < 0.999;
    const waterDanger = derived.water.limit < 0.999;
    const netDanger = derived.fabric.limit < 0.999;
    const labelDefs: Array<{ tile: [number, number]; text: string; color: string; danger: boolean }> = [
      {
        tile: [15.3, 6.15],
        text: `Grid ${formatKW(derived.power.peakFacilityKW)} / ${formatKW(derived.power.gridCapKW)}`,
        color: C.gold,
        danger: powerDanger,
      },
      {
        tile: [24.1, 6.12],
        text: `Water ${formatM3(derived.waterNeedM3Day)}`,
        color: C.blue,
        danger: waterDanger,
      },
      {
        tile: [30.5, 6.12],
        text: `Heat ${formatKW(derived.coolingRejectionUsedKW || derived.itKW)}`,
        color: C.aqua,
        danger: coolDanger,
      },
      {
        tile: [29.9, 20.55],
        text: `Fabric ${formatNumber(derived.fabric.demandPorts)} / ${formatNumber(derived.fabric.usablePorts)} ports`,
        color: C.indigo,
        danger: netDanger,
      },
    ];
    for (const l of labelDefs) {
      this.flowLabels.push({
        world: project(l.tile[0], l.tile[1], 0.1),
        text: l.text,
        color: l.color,
        danger: l.danger,
      });
    }
  }

  private traceWorldPath(ctx: CanvasRenderingContext2D, pts: Vec2[]): void {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  }

  /* ----------------------------- particles ----------------------------- */

  private drawParticles(ctx: CanvasRenderingContext2D, state: GameState, derived: DerivedState): void {
    const emitters = getEmitters(state, derived);
    let count = 0;
    for (let ei = 0; ei < emitters.length && count < MAX_PARTICLES; ei++) {
      const em = emitters[ei];
      const puffs = em.kind === 'steam' ? 4 : em.kind === 'mist' ? 2 : 2;
      for (let k = 0; k < puffs && count < MAX_PARTICLES; k++) {
        count++;
        const seed = ei * 7.31 + k * 2.17;
        const rate = em.kind === 'steam' ? 0.2 : em.kind === 'mist' ? 0.27 : 0.24;
        const age = (((this.timeSec * rate + k / puffs + (seed % 1) * 0.6) % 1) + 1) % 1;
        const spread = em.spread ?? 0.2;
        const wx = em.x + Math.sin(age * 5.2 + seed) * spread * (0.4 + age * 1.1);
        const wy = em.y + Math.cos(age * 3.7 + seed * 1.31 - 0.9) * spread * (0.25 + age * 0.9);
        const rise = em.kind === 'steam' ? 1.22 : em.kind === 'mist' ? 0.46 : 0.62;
        const wz = em.z + age * rise;
        const wp = project(wx, wy, wz);
        const radius = (em.size ?? 0.42) * 142 * (0.34 + age * 1.22);
        const baseA = em.kind === 'steam' ? 0.58 : em.kind === 'mist' ? 0.3 : 0.22;
        const a = Math.pow(1 - age, 1.45) * baseA * (0.42 + Math.min(1, em.strength) * 0.58);
        drawPuffWorld(ctx, wp.x, wp.y, radius, a, em.color ?? '#FFFFFF');
      }
    }
  }

  /* ----------------------------- screen-space overlay ----------------------------- */

  private drawScreenOverlay(ctx: CanvasRenderingContext2D, state: GameState, derived: DerivedState): void {
    // Flow labels
    if (this.flows) {
      for (const f of this.flowLabels) {
        const p = worldToClient(f.world, this.cam, this.view);
        if (p.x < -80 || p.x > this.view.width + 80 || p.y < -30 || p.y > this.view.height + 30) continue;
        this.drawPill(ctx, p.x, p.y - 38, f.text, {
          bg: 'rgba(255,255,255,0.95)',
          color: f.danger ? '#9A5A05' : C.ink,
          border: f.danger ? C.amber : alpha(f.color, 0.72),
          dot: f.color,
          bold: true,
          size: 11,
        });
      }
    }

    // Construction progress pills
    for (const def of OBJECTS) {
      const os = state.objects[def.id];
      if (!os?.build) continue;
      const c = objectCenter(def.id);
      const h = estimateObjectHeight(def.id);
      const wp = project(c.x, c.y, h + 0.42);
      const p = worldToClient(wp, this.cam, this.view);
      if (p.x < -40 || p.x > this.view.width + 40 || p.y < -30 || p.y > this.view.height + 40) continue;
      const progress = Math.max(0, Math.min(1, 1 - os.build.remainingSec / Math.max(0.1, os.build.totalSec)));
      this.drawProgressPill(ctx, p.x, p.y, def.shortName || def.name, progress, def.accent || zoneTint(def.zone).accent);
    }

    // Bottleneck warning bubbles (max 3, deduped)
    const warns: Array<{ id: ObjectId; title: string }> = [];
    const push = (id: ObjectId | undefined, title: string) => {
      if (!id) return;
      if (warns.some((w) => w.id === id) || warns.length >= 3) return;
      const os = state.objects[id];
      if (!os?.built) return;
      warns.push({ id, title });
    };
    if (derived.power.limit < 0.999) push(derived.power.limiting, 'Power limit');
    if (derived.cooling.limit < 0.999) push(derived.cooling.limiting, 'Cooling limit');
    if (derived.water.limit < 0.999) push(derived.water.limiting, 'Water limit');
    if (derived.fabric.limit < 0.999) push(derived.fabric.limiting, 'Fabric limit');
    if (derived.staff.limit < 0.999) push('noc-admin', 'Staff shortfall');

    for (const w of warns) {
      const def = OBJECT_BY_ID[w.id];
      if (!def) continue;
      const c = objectCenter(w.id);
      const h = Math.max(1.1, estimateObjectHeight(w.id)) + 0.25;
      const wp = project(c.x, c.y, h);
      const p = worldToClient(wp, this.cam, this.view);
      if (p.x < -30 || p.x > this.view.width + 30 || p.y < -30 || p.y > this.view.height + 30) continue;
      this.drawWarningBubble(ctx, p.x, p.y - 12, w.title);
    }

    // Gentle "click outside" hint for selected empty hall? skip — keep UI calm.
    void this.flowLabels;
  }

  private drawPill(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    text: string,
    opts: { bg: string; color: string; border: string; dot?: string; bold?: boolean; size?: number },
  ): void {
    const size = opts.size ?? 11;
    ctx.save();
    ctx.font = `${opts.bold ? 700 : 600} ${size}px "Manrope", "DM Sans", "Segoe UI", system-ui, sans-serif`;
    const textW = ctx.measureText(text).width;
    const dotW = opts.dot ? 13 : 0;
    const padX = 11;
    const w = textW + padX * 2 + dotW;
    const h = size + 13;
    const x = cx - w / 2;
    const y = cy - h / 2;
    ctx.shadowColor = 'rgba(35,60,80,0.14)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = opts.bg;
    this.roundRectPath(ctx, x, y, w, h, h / 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = opts.border;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    if (opts.dot) {
      ctx.fillStyle = opts.dot;
      ctx.beginPath();
      ctx.arc(x + padX + 1, cy, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.arc(x + padX, cy - 1, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = opts.color;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(text, x + padX + dotW, cy + 0.5);
    ctx.restore();
  }

  private drawProgressPill(ctx: CanvasRenderingContext2D, cx: number, cy: number, name: string, progress: number, accent: string): void {
    const text = `${name} · ${Math.round(progress * 100)}%`;
    ctx.save();
    ctx.font = '700 10.5px "Manrope", "DM Sans", "Segoe UI", system-ui, sans-serif';
    const tw = ctx.measureText(text).width;
    const w = Math.max(tw + 38, 108);
    const h = 30;
    const x = cx - w / 2;
    const y = cy - 15;
    ctx.shadowColor = 'rgba(35,60,80,0.16)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    this.roundRectPath(ctx, x, y, w, h, 11);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = alpha(accent, 0.55);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // ring
    const rx = x + 16, ry = y + 14;
    ctx.strokeStyle = 'rgba(160,180,194,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(rx, ry, 6.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(rx, ry, 6.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.03, progress));
    ctx.stroke();
    ctx.fillStyle = C.ink;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(text, x + 28, y + 14.5);
    ctx.restore();
  }

  private drawWarningBubble(ctx: CanvasRenderingContext2D, cx: number, cy: number, title: string): void {
    const pulse = this.reduceMotion ? 0.5 : 0.5 + 0.5 * Math.sin(this.timeSec * 3.2);
    ctx.save();
    // pulsing halo
    ctx.fillStyle = alpha(C.amber, 0.14 + pulse * 0.12);
    ctx.beginPath();
    ctx.arc(cx, cy, 20 + pulse * 4, 0, Math.PI * 2);
    ctx.fill();
    // bubble
    ctx.shadowColor = 'rgba(35,60,80,0.18)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = C.amber;
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 16px "Manrope", "DM Sans", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', cx, cy + 1);
    // label chip
    ctx.font = '700 10px "Manrope", "DM Sans", "Segoe UI", system-ui, sans-serif';
    const tw = ctx.measureText(title).width;
    const x = cx - (tw + 16) / 2;
    const y = cy + 17;
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    this.roundRectPath(ctx, x, y, tw + 16, 20, 10);
    ctx.fill();
    ctx.strokeStyle = alpha(C.amber, 0.55);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#8B5A08';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, x + 8, y + 10.5);
    ctx.restore();
  }

  private roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
}

/* ------------------------------------------------------------------ */
/* Path helpers                                                       */
/* ------------------------------------------------------------------ */

function pointAtFraction(pts: Vec2[], u: number): Vec2 {
  const lengths: number[] = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    lengths.push(l);
    total += l;
  }
  if (total <= 0) return pts[0];
  let d = Math.max(0, Math.min(1, u)) * total;
  for (let i = 0; i < lengths.length; i++) {
    if (d <= lengths[i] || i === lengths.length - 1) {
      const k = lengths[i] > 0 ? d / lengths[i] : 0;
      return { x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k };
    }
    d -= lengths[i];
  }
  return pts[pts.length - 1];
}

function drawPulseDot(ctx: CanvasRenderingContext2D, p: Vec2, color: string, radius: number): void {
  ctx.save();
  const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, radius * 2.8);
  g.addColorStop(0, alpha(color, 0.55));
  g.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius * 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = shade(color, -0.1);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

