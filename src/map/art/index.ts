/* Object art dispatcher + dynamic particle emitter hints. */

import type { DerivedState, GameState } from '../../game/types';
import { OBJECT_BY_ID } from '../../game/catalog';
import { drawGhost, drawBuildBits, objRect, type ArtCtx, type ObjectDrawFn } from './shared';
import { drawBox } from '../primitives';
import { POWER_DRAWERS } from './power';
import { COOLING_DRAWERS } from './cooling';
import { SUPPORT_DRAWERS } from './support';
import { drawHall, type HallDrawOpts } from './halls';
import { hallMeta, isHallId, HALL_ORDER } from '../layout';
import { C } from '../palette';

const DRAWERS: Record<string, ObjectDrawFn> = {
  ...POWER_DRAWERS,
  ...COOLING_DRAWERS,
  ...SUPPORT_DRAWERS,
};

export function drawObjectArt(e: ArtCtx, hallOpts?: HallDrawOpts): number {
  const ctx = e.ctx;
  const id = e.obj.id;
  if (isHallId(id)) {
    if (!e.built) {
      const meta = hallMeta(id);
      const h = drawGhost(e, meta.fascia || e.obj.accent || C.gold, 0.9, e.os.build ? 'Building hall…' : `${e.obj.shortName} · Stage ${e.obj.stage}`);
      if (e.os.build) drawBuildBits(e, objRect(e).ox + 0.5, objRect(e).oy + objRect(e).d - 0.5, objRect(e).w - 1, 0.3, 1.4);
      return h;
    }
    return drawHall(e, hallOpts ?? { racks: [], selectedRackId: null, hoveredRackId: null, throttled: false });
  }
  const fn = DRAWERS[id];
  if (!fn) {
    // safe fallback: a bright equipment pod so missing art never breaks the map
    const { ox, oy, w, d } = objRect(e);
    if (!e.built) return drawGhost(e, e.obj.accent || C.gold, 0.7);
    drawBox(ctx, ox + 0.35, oy + 0.35, 0.04, w - 0.7, d - 0.7, 1.0, '#F6FAFC', { top: '#FFFFFF', outlineWidth: 0.9 });
    return 1.25;
  }
  const h = fn(e);
  if (e.os.build && e.built) drawBuildBits(e, objRect(e).ox + 0.25, objRect(e).oy + objRect(e).d - 0.1, objRect(e).w - 0.5, 0.1, Math.min(1.4, h));
  return h;
}

/** Approximate the height (tile units) for culling/hit bounds. */
export function estimateObjectHeight(id: string): number {
  if (isHallId(id)) return 1.75;
  switch (id) {
    case 'utility-feed':
    case 'main-substation':
      return 3.0;
    case 'cooling-towers':
      return 2.4;
    case 'thermal-plant':
      return 2.1;
    case 'noc-admin':
      return 2.1;
    case 'training-center':
      return 1.9;
    case 'meet-me-room':
    case 'loading-dock':
    case 'security-gate':
    case 'fab-lab':
      return 1.4;
    case 'retention-pond':
    case 'parking':
      return 0.7;
    default:
      return 1.5;
  }
}

export interface Emitter {
  x: number;
  y: number;
  z: number;
  kind: 'steam' | 'mist' | 'heat';
  strength: number;
  color?: string;
  spread?: number;
  size?: number;
}

/** Compute dynamic steam/mist/heat emitter positions for the current state. */
export function getEmitters(state: GameState, derived: DerivedState): Emitter[] {
  const out: Emitter[] = [];
  const built = (id: keyof typeof state.objects) => !!state.objects[id]?.built;

  // Cooling towers: white steam puffs, more with heat load/tier
  if (built('cooling-towers')) {
    const def = OBJECT_BY_ID['cooling-towers'];
    const tier = state.objects['cooling-towers'].tier;
    if (def) {
      const [ox, oy] = def.origin;
      const w = def.size[0];
      const cells = tier === 1 ? 2 : tier === 2 ? 4 : 6;
      const cellW = w / cells;
      const strength = Math.max(0.35, Math.min(1, derived.itKW / 8000 + 0.25));
      for (let i = 0; i < cells; i++) {
        out.push({
          x: ox + cellW * (i + 0.5),
          y: oy + 1.04,
          z: 2.05 + (tier - 1) * 0.24,
          kind: 'steam',
          strength,
          spread: 0.2,
          size: Math.min(cellW * 0.42, 0.62),
        });
      }
    }
  }

  // Fluid coolers: mostly dry; faint adiabatic mist in summer/high tier
  if (built('fluid-coolers')) {
    const def = OBJECT_BY_ID['fluid-coolers'];
    const tier = state.objects['fluid-coolers'].tier;
    if (def) {
      const [ox, oy] = def.origin;
      const w = def.size[0];
      const count = tier === 1 ? 2 : tier === 2 ? 3 : 4;
      const cw = 0.86;
      const gap = (w - 0.34 - count * cw) / Math.max(1, count - 1);
      const summer = state.calendar.month >= 5 && state.calendar.month <= 7;
      for (let i = 0; i < count; i++) {
        out.push({
          x: ox + 0.17 + i * (cw + gap) + cw / 2,
          y: oy + 0.98,
          z: 1.5 + (tier - 1) * 0.14,
          kind: 'mist',
          strength: summer || tier >= 3 ? 0.4 : 0.18,
          color: '#FFFFFF',
          spread: 0.16,
          size: 0.38,
        });
      }
    }
  }

  // Heat reuse plant: warm shimmer wisps
  if (built('heat-reuse')) {
    const def = OBJECT_BY_ID['heat-reuse'];
    const tier = state.objects['heat-reuse'].tier;
    if (def) {
      const [ox, oy] = def.origin;
      out.push({ x: ox + 1.1, y: oy + 0.95, z: tier >= 2 ? 1.82 : 1.68, kind: 'heat', strength: 0.5, color: '#FFB18C', spread: 0.25, size: 0.3 });
      out.push({ x: ox + 2.0, y: oy + 0.9, z: tier >= 2 ? 1.82 : 1.68, kind: 'heat', strength: 0.35, color: '#FFC09E', spread: 0.2, size: 0.24 });
    }
  }

  // Generator yard: gentle heat shimmer from exhausts (subtle when idle)
  if (built('generators')) {
    const def = OBJECT_BY_ID['generators'];
    const tier = state.objects['generators'].tier;
    if (def && tier >= 2) {
      const [ox, oy] = def.origin;
      for (let i = 0; i < 4; i++) {
        out.push({ x: ox + i * 3 + 2.65, y: oy + 0.9, z: 1.65 + Math.min(2, tier - 2) * 0.12, kind: 'heat', strength: 0.16, color: '#FFFFFF', spread: 0.1, size: 0.24 });
      }
    }
    void tier;
  }

  // Immersion lab tiny bubbles/heat wisps? handled in art.
  void HALL_ORDER;
  return out;
}

export { drawGhost, drawBuildBits };
export type { ArtCtx, HallDrawOpts };
