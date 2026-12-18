/* 2:1 dimetric projection. All map art shares this single projection. */

export const TILE_W = 128;
export const TILE_H = 64;
export const HALF_W = TILE_W / 2;
export const HALF_H = TILE_H / 2;
export const HEIGHT_UNIT = 60;
export const GRID_W = 36;
export const GRID_H = 30;

export interface Vec2 {
  x: number;
  y: number;
}

export interface Camera {
  /** World-pixel coordinate (projected iso px) at the camera's viewport anchor. */
  x: number;
  y: number;
  zoom: number;
  /** Normalised viewport anchor (0..1) where camera.x/y maps. */
  anchorX: number;
  anchorY: number;
  targetAnchorX: number;
  targetAnchorY: number;
}

export interface Viewport {
  width: number;
  height: number;
}

export interface TilePoint {
  x: number;
  y: number;
}

/** Project a map-space tile point with optional height in tile-height units to world pixels. */
export function project(x: number, y: number, z = 0): Vec2 {
  return {
    x: (x - y) * HALF_W,
    y: (x + y) * HALF_H - z * HEIGHT_UNIT,
  };
}

/** Add an offset to a projected point. */
export function offset(p: Vec2, dx: number, dy: number): Vec2 {
  return { x: p.x + dx, y: p.y + dy };
}

/** Convert world pixels + height back to a ground-plane tile coordinate (ignores z). */
export function unprojectGround(wx: number, wy: number): TilePoint {
  const u = wx / HALF_W; // x - y
  const v = wy / HALF_H; // x + y
  return { x: (u + v) / 2, y: (v - u) / 2 };
}

export function worldToClient(w: Vec2, cam: Camera, view: Viewport): Vec2 {
  return {
    x: view.width * cam.anchorX + (w.x - cam.x) * cam.zoom,
    y: view.height * cam.anchorY + (w.y - cam.y) * cam.zoom,
  };
}

export function clientToWorld(p: Vec2, cam: Camera, view: Viewport): Vec2 {
  return {
    x: (p.x - view.width * cam.anchorX) / cam.zoom + cam.x,
    y: (p.y - view.height * cam.anchorY) / cam.zoom + cam.y,
  };
}

export function tileToClient(tx: number, ty: number, z: number, cam: Camera, view: Viewport): Vec2 {
  return worldToClient(project(tx, ty, z), cam, view);
}

/** Apply the camera transform to a 2D context (in CSS pixels, with DPR scaling included). */
export function applyCameraTransform(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  view: Viewport,
  dpr: number,
): void {
  const s = dpr * cam.zoom;
  ctx.setTransform(
    s,
    0,
    0,
    s,
    dpr * (view.width * cam.anchorX - cam.x * cam.zoom),
    dpr * (view.height * cam.anchorY - cam.y * cam.zoom),
  );
}

export function resetTransform(ctx: CanvasRenderingContext2D, dpr: number): void {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

export function clampZoom(z: number, view?: Viewport): number {
  const min = view && view.width < 640 ? 0.24 : 0.27;
  return Math.max(min, Math.min(2.35, z));
}

export function createDefaultCamera(): Camera {
  return {
    x: project(9.6, 11.2, 0).x,
    y: project(9.6, 11.2, 0).y,
    zoom: 0.92,
    anchorX: 0.5,
    anchorY: 0.5,
    targetAnchorX: 0.5,
    targetAnchorY: 0.5,
  };
}

export function clampCamera(cam: Camera): void {
  cam.x = Math.max(-2350, Math.min(2800, cam.x));
  cam.y = Math.max(-450, Math.min(2500, cam.y));
}

/** World-space pixel rect visible for the current camera. */
export function visibleWorldRect(cam: Camera, view: Viewport, pad = 140): { x0: number; y0: number; x1: number; y1: number } {
  const ax = view.width * cam.anchorX;
  const ay = view.height * cam.anchorY;
  return {
    x0: cam.x - ax / cam.zoom - pad,
    y0: cam.y - ay / cam.zoom - pad,
    x1: cam.x + (view.width - ax) / cam.zoom + pad,
    y1: cam.y + (view.height - ay) / cam.zoom + pad,
  };
}

export function pointInPolygon(px: number, py: number, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export function polygonBounds(poly: Vec2[]): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of poly) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY };
}
