import type { CSSProperties, ReactNode } from 'react';
import {
  Activity,
  AlertTriangle,
  Aperture,
  BatteryCharging,
  BatteryFull,
  Blocks,
  BookOpen,
  Bot,
  Box,
  Boxes,
  BrainCircuit,
  Building2,
  Cable,
  Car,
  Check,
  CircleDollarSign,
  CircuitBoard,
  CloudSun,
  Coffee,
  Coins,
  Container,
  Cpu,
  Cylinder,
  Database,
  DoorOpen,
  Droplet,
  Droplets,
  Factory,
  Fan,
  FileText,
  Filter,
  Flame,
  FlaskConical,
  Fuel,
  Gauge,
  GitBranch,
  Globe2,
  GraduationCap,
  HardDrive,
  Handshake,
  Headset,
  HeartPulse,
  Hexagon,
  Landmark,
  Layers,
  LayoutDashboard,
  Leaf,
  Lightbulb,
  Lock,
  LockKeyhole,
  type LucideIcon,
  MapPin,
  Menu as MenuIcon,
  Monitor,
  MonitorCog,
  Network,
  Package,
  PanelTop,
  Pause,
  PencilRuler,
  Pickaxe,
  PiggyBank,
  Play,
  Plug,
  PlugZap,
  Power,
  RadioTower,
  Recycle,
  Router,
  Ruler,
  ScanFace,
  Server,
  ServerCog,
  Settings2,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Signal,
  Snowflake,
  Sparkles,
  Sprout,
  SquareActivity,
  Sun,
  Target,
  Thermometer,
  TreePine,
  TrendingDown,
  TrendingUp,
  Truck,
  Users,
  Warehouse,
  Waves,
  Wifi,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';
import { OBJECT_BY_ID } from '../game/catalog';
import type { DerivedState, GameState, ObjectId, ZoneId } from '../game/types';

export type PanelId = 'contracts' | 'field-guide' | 'operations' | 'stage' | 'menu';

export const PANEL_LABEL: Record<PanelId, string> = {
  contracts: 'Contracts',
  'field-guide': 'Field Guide',
  operations: 'Operations',
  stage: 'Stage',
  menu: 'Menu',
};

const ICONS: Record<string, LucideIcon> = {
  Activity,
  AlertTriangle,
  Aperture,
  BatteryCharging,
  BatteryFull,
  Blocks,
  BookOpen,
  Bot,
  Box,
  Boxes,
  BrainCircuit,
  Building2,
  Cable,
  Car,
  Check,
  CircleDollarSign,
  CircuitBoard,
  CloudSun,
  Coffee,
  Coins,
  Container,
  Cpu,
  Cylinder,
  Database,
  DoorOpen,
  Droplet,
  Droplets,
  Factory,
  Fan,
  FileText,
  Filter,
  Flame,
  FlaskConical,
  Fuel,
  Gauge,
  GitBranch,
  Globe2,
  GraduationCap,
  HardDrive,
  Handshake,
  Headset,
  HeartPulse,
  Hexagon,
  Landmark,
  Layers,
  LayoutDashboard,
  Leaf,
  Lightbulb,
  Lock,
  LockKeyhole,
  MapPin,
  Menu: MenuIcon,
  Monitor,
  MonitorCog,
  Network,
  Package,
  PanelTop,
  Pause,
  PencilRuler,
  Pickaxe,
  PiggyBank,
  Play,
  Plug,
  PlugZap,
  Power,
  RadioTower,
  Recycle,
  Router,
  Ruler,
  ScanFace,
  Server,
  ServerCog,
  Settings2,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Signal,
  Snowflake,
  Sparkles,
  Sprout,
  SquareActivity,
  Sun,
  Target,
  Thermometer,
  TreePine,
  TrendingDown,
  TrendingUp,
  Truck,
  Users,
  Warehouse,
  Waves,
  Wifi,
  Wind,
  Wrench,
  Zap,
};

/** Resolve a catalog icon name (case-insensitive) to a lucide icon, with a gentle fallback. */
export function resolveIcon(name?: string): LucideIcon {
  if (!name) return Box;
  if (ICONS[name]) return ICONS[name];
  const wanted = name.toLowerCase().replace(/[^a-z]/g, '');
  for (const key of Object.keys(ICONS)) {
    if (key.toLowerCase() === wanted) return ICONS[key];
  }
  const aliases: Record<string, string> = {
    cooling: 'Snowflake',
    power: 'Zap',
    water: 'Droplets',
    compute: 'Server',
    hall: 'Building2',
    ai: 'BrainCircuit',
    chip: 'Cpu',
    network: 'Network',
    fiber: 'Cable',
    security: 'ShieldCheck',
    waste: 'Recycle',
    heat: 'Flame',
    sun: 'CloudSun',
    solar: 'CloudSun',
    fuel: 'Fuel',
    tank: 'Container',
    storage: 'BatteryCharging',
    people: 'Users',
    community: 'HeartPulse',
    park: 'TreePine',
    pond: 'Waves',
    truck: 'Truck',
    dock: 'Warehouse',
    crane: 'Pickaxe',
  };
  const alias = aliases[wanted];
  if (alias && ICONS[alias]) return ICONS[alias];
  return Box;
}

export function ObjectIcon({ name, size = 20, strokeWidth = 1.9 }: { name?: string; size?: number; strokeWidth?: number }) {
  const Icon = resolveIcon(name);
  return <Icon size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
}

export const ZONE_META: Record<ZoneId, { label: string; color: string; soft: string }> = {
  power: { label: 'Power', color: '#D98A00', soft: '#FFF2D2' },
  cooling: { label: 'Cooling & Water', color: '#1289AD', soft: '#DFF8FD' },
  compute: { label: 'Compute', color: '#D8662B', soft: '#FFEBDD' },
  network: { label: 'Network', color: '#4455E8', soft: '#E7E9FF' },
  operations: { label: 'Operations', color: '#2B67C9', soft: '#E4F0FF' },
  community: { label: 'People & Community', color: '#D86149', soft: '#FFE8E2' },
  landscape: { label: 'Landscape', color: '#268F52', soft: '#E1F6E8' },
};

export type StatusTone = 'online' | 'building' | 'locked' | 'planned' | 'warning' | 'danger';

export interface ObjectStatusInfo {
  label: string;
  tone: StatusTone;
}

export function getObjectStatus(state: GameState, derived: DerivedState, id: ObjectId): ObjectStatusInfo {
  const obj = state.objects[id];
  const def = OBJECT_BY_ID[id];
  if (!def) return { label: 'Unknown', tone: 'planned' };
  if (obj?.build) {
    const pct = obj.build.totalSec > 0 ? Math.round((1 - obj.build.remainingSec / obj.build.totalSec) * 100) : 0;
    return { label: `Building ${Math.max(0, Math.min(100, pct))}%`, tone: 'building' };
  }
  if (!obj?.built) {
    if (state.stage < def.stage) return { label: `Locked · Stage ${def.stage + 1}`, tone: 'locked' };
    return { label: 'Planned', tone: 'planned' };
  }
  const alerts = derived.alerts ?? [];
  const hot = alerts.find((a) => a.objectId === id && (a.severity === 'danger' || a.severity === 'warning'));
  if (hot) return { label: hot.severity === 'danger' ? 'At limit' : 'Throttled', tone: hot.severity === 'danger' ? 'danger' : 'warning' };
  return { label: 'Online', tone: 'online' };
}

export function StatusPill({ label, tone }: ObjectStatusInfo) {
  return <span className={`status-pill status-${tone}`}>{label}</span>;
}

export function ProgressBar({ value, accent, label }: { value: number; accent?: string; label?: string }) {
  const pct = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return (
    <div
      className="progress-track"
      role="progressbar"
      aria-label={label ?? 'Progress'}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct * 100)}
    >
      <span className="progress-fill" style={{ width: `${pct * 100}%`, background: accent }} />
    </div>
  );
}

export function DrawerFrame({
  onClose,
  accent,
  icon,
  kicker,
  title,
  subtitle,
  status,
  children,
}: {
  onClose: () => void;
  accent: string;
  icon: ReactNode;
  kicker: ReactNode;
  title: string;
  subtitle?: ReactNode;
  status?: ReactNode;
  children: ReactNode;
}) {
  const style = { '--drawer-accent': accent } as CSSProperties;
  return (
    <aside className="drawer-shell" style={style} role="dialog" aria-modal="false" aria-label={title}>
      <div className="drawer-grab" aria-hidden="true" />
      <header className="drawer-head">
        <div className="drawer-head-main">
          <div className="drawer-icon" style={{ background: `${accent}22`, color: accent }}>
            {icon}
          </div>
          <div className="drawer-heading">
            <div className="drawer-kicker-row">
              <span className="drawer-kicker">{kicker}</span>
              {status}
            </div>
            <h2>{title}</h2>
            {subtitle ? <p className="drawer-subtitle">{subtitle}</p> : null}
          </div>
        </div>
        <button type="button" className="drawer-close" onClick={onClose} aria-label="Close panel">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>
      <div className="drawer-scroll">{children}</div>
    </aside>
  );
}

export function SectionTitle({
  children,
  hint,
  right,
}: {
  children: ReactNode;
  hint?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="section-title-row">
      <div>
        <h3 className="section-title">{children}</h3>
        {hint ? <p className="section-hint">{hint}</p> : null}
      </div>
      {right ? <div className="section-title-right">{right}</div> : null}
    </div>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return (
    <div className="empty-note">
      <Sparkles size={15} aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}
