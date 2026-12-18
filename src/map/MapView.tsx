import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { LocateFixed, Minus, Plus, Compass } from 'lucide-react';
import type { DerivedState, GameState, ObjectId, Selection } from '../game/types';
import { MapRenderer, type HitRegion } from './renderer';
import { PRESETS, type MapPreset } from './layout';
import './map.css';

export type { MapPreset };

export interface MapViewProps {
  state: GameState;
  derived: DerivedState;
  selection: Selection | null;
  flows: boolean;
  reduceMotion?: boolean;
  /** Changes when the campus is reset, imported or switched; refocuses the Pilot Hall. */
  resetKey?: number;
  onSelectObject: (id: ObjectId) => void;
  onSelectRack: (rackId: string) => void;
  onBackgroundClick: () => void;
}

export interface MapViewHandle {
  focusObject(id: ObjectId): void;
  focusRack(rackId: string): void;
  setPreset(preset: MapPreset): void;
  resetView(): void;
  zoomBy(factor: number): void;
}

interface PointerInfo {
  x: number;
  y: number;
}

interface TooltipState {
  hit: HitRegion;
  x: number;
  y: number;
}

export const MapView = forwardRef<MapViewHandle, MapViewProps>(function MapView(
  { state, derived, selection, flows, reduceMotion = false, resetKey, onSelectObject, onSelectRack, onBackgroundClick },
  ref,
) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<MapRenderer | null>(null);
  const callbacksRef = useRef({ onSelectObject, onSelectRack, onBackgroundClick });
  callbacksRef.current = { onSelectObject, onSelectRack, onBackgroundClick };

  const pointersRef = useRef<Map<number, PointerInfo>>(new Map());
  const dragRef = useRef<{ active: boolean; moved: boolean; startX: number; startY: number; lastX: number; lastY: number; pointerId: number }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    pointerId: -1,
  });
  const pinchRef = useRef<{ dist: number; midX: number; midY: number } | null>(null);

  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const tooltipRef = useRef<TooltipState | null>(null);
  const [activePreset, setActivePreset] = useState<MapPreset | null>('pilot');
  const activePresetRef = useRef<MapPreset | null>('pilot');

  const clearTooltip = useCallback(() => {
    if (tooltipRef.current) {
      tooltipRef.current = null;
      setTooltip(null);
    }
  }, []);

  const localPoint = (e: { clientX: number; clientY: number }): { x: number; y: number } => {
    const rect = canvasRef.current?.getBoundingClientRect();
    return { x: e.clientX - (rect?.left ?? 0), y: e.clientY - (rect?.top ?? 0) };
  };

  /* Mount: create renderer, start render loop, observe size, wheel zoom. */
  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return;

    const renderer = new MapRenderer(canvas, {
      onHoverChange: (hit) => {
        if (!hit) clearTooltip();
      },
    });
    rendererRef.current = renderer;
    renderer.setData(state, derived);
    renderer.setFlows(flows);
    renderer.setReduceMotion(reduceMotion);

    const applySize = () => {
      const rect = root.getBoundingClientRect();
      renderer.resize(rect.width, rect.height, Math.min(2, window.devicePixelRatio || 1));
    };
    applySize();

    const ro = new ResizeObserver(() => applySize());
    ro.observe(root);

    let raf = 0;
    const frame = (now: number) => {
      renderer.render(now);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      clearTooltip();
      renderer.setHover(null, null);
      const rect = canvas.getBoundingClientRect();
      const factor = Math.exp(-ev.deltaY * (ev.deltaMode === 1 ? 0.035 : 0.0013));
      renderer.zoomAt(ev.clientX - rect.left, ev.clientY - rect.top, factor);
      activePresetRef.current = null;
      setActivePreset(null);
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('wheel', onWheel);
      rendererRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Keep the renderer synced with latest props. */
  useEffect(() => {
    rendererRef.current?.setData(state, derived);
  }, [state, derived]);

  useEffect(() => {
    rendererRef.current?.setFlows(flows);
  }, [flows]);

  useEffect(() => {
    rendererRef.current?.setReduceMotion(reduceMotion);
  }, [reduceMotion]);

  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    renderer.setSelection(selection);
    if (selection) {
      activePresetRef.current = null;
      setActivePreset(null);
    }
    const w = window.innerWidth;
    const h = window.innerHeight;
    let ax = 0.5;
    let ay = 0.5;
    if (selection) {
      if (w >= 1000) {
        ax = Math.max(0.3, (w - 444) / (2 * w));
        ay = 0.5;
      } else if (w >= 720) {
        ax = 0.34;
        ay = 0.5;
      } else {
        ax = 0.5;
        ay = h > 0 ? 0.32 : 0.5;
      }
    }
    renderer.focusSelection(selection, ax, ay);
  }, [selection]);

  /* Reset / import / profile switch: bring the diorama back to the Pilot Hall. */
  useEffect(() => {
    if (resetKey === undefined) return;
    rendererRef.current?.setPreset('pilot');
    activePresetRef.current = 'pilot';
    setActivePreset('pilot');
    clearTooltip();
  }, [resetKey, clearTooltip]);

  useImperativeHandle(
    ref,
    () => ({
      focusObject: (id) => rendererRef.current?.focusObject(id),
      focusRack: (rackId) => rendererRef.current?.focusRack(rackId),
      setPreset: (preset) => {
        rendererRef.current?.setPreset(preset);
        activePresetRef.current = preset;
        setActivePreset(preset);
      },
      resetView: () => {
        rendererRef.current?.resetView();
        activePresetRef.current = 'pilot';
        setActivePreset('pilot');
      },
      zoomBy: (factor) => rendererRef.current?.zoomBy(factor),
    }),
    [],
  );

  /* ----------------------------- pointer interactions ----------------------------- */

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    const p = localPoint(e);
    pointersRef.current.set(e.pointerId, p);
    clearTooltip();
    rendererRef.current?.setHover(null, null);
    if (pointersRef.current.size === 1) {
      dragRef.current = { active: true, moved: false, startX: p.x, startY: p.y, lastX: p.x, lastY: p.y, pointerId: e.pointerId };
      pinchRef.current = null;
      canvas.style.cursor = 'grabbing';
    } else if (pointersRef.current.size === 2) {
      const pts = [...pointersRef.current.values()];
      pinchRef.current = {
        dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
      };
      dragRef.current.moved = true;
      dragRef.current.active = false;
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const renderer = rendererRef.current;
    const canvas = canvasRef.current;
    if (!renderer || !canvas) return;
    const p = localPoint(e);
    const tracked = pointersRef.current.has(e.pointerId);
    if (tracked) pointersRef.current.set(e.pointerId, p);

    // Two-finger pinch zoom
    if (pointersRef.current.size >= 2) {
      const pts = [...pointersRef.current.values()];
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const prev = pinchRef.current;
      if (prev && prev.dist > 0) {
        renderer.zoomAt(midX, midY, dist / prev.dist);
        renderer.panBy((midX - prev.midX) * 0.6, (midY - prev.midY) * 0.6);
      }
      pinchRef.current = { dist, midX, midY };
      activePresetRef.current = null;
      setActivePreset(null);
      return;
    }

    const drag = dragRef.current;
    if (drag.active && drag.pointerId === e.pointerId) {
      const dx = p.x - drag.lastX;
      const dy = p.y - drag.lastY;
      if (!drag.moved && Math.hypot(p.x - drag.startX, p.y - drag.startY) > 5) {
        drag.moved = true;
        clearTooltip();
        renderer.setHover(null, null);
      }
      if (drag.moved) {
        renderer.panBy(dx, dy);
        drag.lastX = p.x;
        drag.lastY = p.y;
        activePresetRef.current = null;
        if (activePreset !== null) setActivePreset(null);
      }
      return;
    }

    // Hover (mouse / pen only)
    if (e.pointerType === 'touch') return;
    const hit = renderer.setHover(p.x, p.y);
    canvas.style.cursor = hit ? 'pointer' : 'grab';
    if (hit) {
      const next: TooltipState = { hit, x: p.x, y: p.y };
      tooltipRef.current = next;
      setTooltip(next);
    } else {
      clearTooltip();
    }
  };

  const finishPointer = (e: React.PointerEvent<HTMLCanvasElement>, cancelled: boolean) => {
    const renderer = rendererRef.current;
    const canvas = canvasRef.current;
    const p = localPoint(e);
    const had = pointersRef.current.has(e.pointerId);
    pointersRef.current.delete(e.pointerId);
    try {
      canvas?.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    const drag = dragRef.current;
    if (!cancelled && had && drag.active && drag.pointerId === e.pointerId && !drag.moved) {
      // treat as a click (use the release position)
      const hit = renderer?.hitTest(p.x, p.y) ?? null;
      if (hit) {
        if (hit.kind === 'rack') callbacksRef.current.onSelectRack(hit.id);
        else if (hit.objectId) callbacksRef.current.onSelectObject(hit.objectId);
      } else {
        callbacksRef.current.onBackgroundClick();
      }
    }
    drag.active = false;
    if (pointersRef.current.size < 2) pinchRef.current = null;
    if (pointersRef.current.size === 1) {
      // continue as a pan with the remaining pointer, but without triggering a click
      const [id, pt] = [...pointersRef.current.entries()][0];
      dragRef.current = { active: true, moved: true, startX: pt.x, startY: pt.y, lastX: pt.x, lastY: pt.y, pointerId: id };
    }
    if (canvas) {
      canvas.style.cursor = e.pointerType === 'touch' ? 'default' : 'grab';
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => finishPointer(e, false);
  const onPointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => finishPointer(e, true);

  const onPointerLeave = () => {
    if (pointersRef.current.size === 0) {
      rendererRef.current?.setHover(null, null);
      clearTooltip();
      if (canvasRef.current) canvasRef.current.style.cursor = 'grab';
    }
  };

  const onDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    const p = localPoint(e);
    if (!renderer.hitTest(p.x, p.y)) {
      renderer.resetView();
      activePresetRef.current = 'pilot';
      setActivePreset('pilot');
    }
  };

  /* ----------------------------- control handlers ----------------------------- */

  const choosePreset = (id: MapPreset) => {
    rendererRef.current?.setPreset(id);
    activePresetRef.current = id;
    setActivePreset(id);
    clearTooltip();
  };

  const zoomBy = (factor: number) => {
    rendererRef.current?.zoomBy(factor);
    activePresetRef.current = null;
    setActivePreset(null);
  };

  const resetView = () => {
    rendererRef.current?.resetView();
    activePresetRef.current = 'pilot';
    setActivePreset('pilot');
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      zoomBy(1.16);
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      zoomBy(1 / 1.16);
    } else if (e.key === '0') {
      e.preventDefault();
      resetView();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      renderer.panBy(90, 0);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      renderer.panBy(-90, 0);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      renderer.panBy(0, 90);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      renderer.panBy(0, -90);
    }
  };

  // Clamp tooltip inside viewport (fixed approximate tooltip width).
  let tipStyle: React.CSSProperties | undefined;
  if (tooltip) {
    const tw = 258;
    const th = 96;
    const maxX = Math.max(12, window.innerWidth - tw - 12);
    const maxY = Math.max(12, window.innerHeight - th - 12);
    let left = tooltip.x + 18;
    let top = tooltip.y + 18;
    if (left > maxX) left = Math.max(12, tooltip.x - tw - 14);
    if (top > maxY) top = Math.max(12, tooltip.y - th - 12);
    tipStyle = { left, top };
  }

  return (
    <div
      ref={rootRef}
      className="map-root"
      tabIndex={0}
      role="application"
      aria-label="Lumen Valley data center campus map. Drag to pan, scroll to zoom, click any building or rack to inspect it."
      onKeyDown={onKeyDown}
    >
      <canvas
        ref={canvasRef}
        className="map-canvas"
        aria-label="Interactive 2.5D data center campus"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onPointerLeave={onPointerLeave}
        onDoubleClick={onDoubleClick}
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* Map camera presets */}
      <div className="map-presets" role="group" aria-label="Camera presets">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`map-preset${activePreset === p.id ? ' is-active' : ''}`}
            onClick={() => choosePreset(p.id)}
            aria-pressed={activePreset === p.id}
            title={`${p.label} view`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Zoom & recenter controls */}
      <div className="map-zoom" role="group" aria-label="Map zoom controls">
        <div className="map-compass" aria-hidden="true" title="North is up-right">
          <Compass size={16} strokeWidth={2.2} />
          <span>N</span>
        </div>
        <button type="button" onClick={() => zoomBy(1.18)} aria-label="Zoom in" title="Zoom in (+)">
          <Plus size={17} strokeWidth={2.4} />
        </button>
        <button type="button" onClick={() => zoomBy(1 / 1.18)} aria-label="Zoom out" title="Zoom out (−)">
          <Minus size={17} strokeWidth={2.4} />
        </button>
        <button type="button" onClick={resetView} aria-label="Reset view to Pilot Hall" title="Reset view (0)">
          <LocateFixed size={16} strokeWidth={2.2} />
        </button>
      </div>

      {flows && (
        <div className="map-flow-legend" aria-label="Flow overlay legend">
          <span><i style={{ background: '#FFC83D' }} />Grid</span>
          <span><i style={{ background: '#36C5E8' }} />Cooling</span>
          <span><i style={{ background: '#FF8066' }} />Warm return</span>
          <span><i style={{ background: '#2F9BFF' }} />Water</span>
          <span><i style={{ background: '#5B6CFF' }} />Fiber</span>
          <span><i style={{ background: '#FF9F2E' }} />800 VDC</span>
        </div>
      )}

      {tooltip && (
        <div className="map-tooltip" style={tipStyle} role="tooltip">
          <div className="map-tooltip-title">
            <span className="map-tooltip-dot" style={{ background: tooltip.hit.accent ?? '#FFC83D' }} />
            <span>{tooltip.hit.label}</span>
          </div>
          <div className="map-tooltip-status">{tooltip.hit.status}</div>
          <div className="map-tooltip-hint">Click to inspect</div>
        </div>
      )}
    </div>
  );
});

export default MapView;
