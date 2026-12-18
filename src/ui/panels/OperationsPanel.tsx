import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  BarChart3,
  BookOpen,
  Boxes,
  Building2,
  CheckCircle2,
  ChevronDown,
  Clock,
  Cpu,
  Droplets,
  Gauge,
  Info,
  Layers,
  Leaf,
  Lock,
  Minus,
  Network,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
  Wind,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { useGame } from '../../game/store';
import { HALL_IDS, OBJECTS, OBJECT_BY_ID } from '../../game/catalog';
import { GPU_SPECS, MODEL_TIERS, getModelTierDef } from '../../game/gpus';
import { CERT_DEFS } from '../../game/upgrades';
import {
  clamp01,
  cx,
  formatKW,
  formatM3,
  formatMoney,
  formatMoneyExact,
  formatMonthLabel,
  formatNumber,
  formatPercent,
  formatTimer,
} from '../../game/format';
import type { Alert, CertDef, CertId, GpuModelId, ObjectDef, ObjectId, ZoneId } from '../../game/types';
import {
  Chip,
  EmptyState,
  InlineNotice,
  ProgressBar,
  Sheet,
  Toggle,
  ratio,
  type Tone,
} from './shared';

type OpsTab = 'overview' | 'team' | 'directory';

const ZONE_ORDER: ZoneId[] = ['power', 'cooling', 'compute', 'network', 'operations', 'community', 'landscape'];

const ZONE_LABELS: Record<ZoneId, string> = {
  power: 'Power yard',
  cooling: 'Cooling & water',
  compute: 'Data halls',
  network: 'Network',
  operations: 'Operations & people',
  community: 'Community',
  landscape: 'Landscape',
};

const ZONE_ICONS: Record<ZoneId, ReactNode> = {
  power: <Zap size={15} />,
  cooling: <Droplets size={15} />,
  compute: <Server size={15} />,
  network: <Network size={15} />,
  operations: <Users size={15} />,
  community: <Building2 size={15} />,
  landscape: <Leaf size={15} />,
};

interface CapacityItem {
  key: string;
  label: string;
  icon: ReactNode;
  have: number;
  cap: number;
  pct: number;
  limit: number;
  valueText: string;
  limiting?: ObjectId;
  detail: string;
  /** Custom label for the left meta slot (defaults to “N% used”). */
  pctLabel?: string;
}

function alertTone(severity: Alert['severity']): Tone {
  switch (severity) {
    case 'danger':
      return 'danger';
    case 'warning':
      return 'amber';
    case 'success':
      return 'mint';
    default:
      return 'blue';
  }
}

function AlertIcon({ severity }: { severity: Alert['severity'] }) {
  if (severity === 'danger') return <AlertTriangle size={16} />;
  if (severity === 'warning') return <AlertTriangle size={16} />;
  if (severity === 'success') return <CheckCircle2 size={16} />;
  return <Info size={16} />;
}

function shortMonth(label: string): string {
  const parts = label.trim().split(/\s+/);
  if (parts.length >= 2) {
    const month = parts[0].slice(0, 3);
    const year = parts[1].length >= 4 ? parts[1].slice(2, 4) : parts[1];
    return `${month} ’${year}`;
  }
  return label.slice(0, 6);
}

function formatRackGpus(model: GpuModelId | null, units: number): number {
  if (!model) return 0;
  const spec = GPU_SPECS[model];
  if (spec.kind === 'rackscale') return spec.gpusPerRack;
  return units * spec.gpusPerUnit;
}

function KpiTile({
  label,
  value,
  sub,
  tone,
  icon,
}: {
  label: string;
  value: string;
  sub: string;
  tone: Tone;
  icon: ReactNode;
}) {
  return (
    <div className={cx('og-ops-kpi', `tone-${tone}`)}>
      <div className="og-ops-kpi-top">
        <span className="og-ops-kpi-label">{label}</span>
        <span className="og-ops-kpi-icon">{icon}</span>
      </div>
      <div className="og-ops-kpi-value">{value}</div>
      <div className="og-ops-kpi-sub">{sub}</div>
    </div>
  );
}

function CapacityCard({ item, onInspect }: { item: CapacityItem; onInspect: (id: ObjectId) => void }) {
  const isStaff = item.key === 'staff';
  const bottleneck = item.limit < 0.999;
  const tight = !isStaff && !bottleneck && item.pct >= 0.85;
  const full = !isStaff && item.pct >= 0.995;
  const tone = bottleneck || full ? 'danger' : tight ? 'amber' : 'mint';
  const status = bottleneck
    ? isStaff
      ? 'Understaffed'
      : 'Bottleneck'
    : isStaff
      ? 'Fully staffed'
      : full
        ? 'At capacity'
        : tight
          ? 'Tight'
          : 'Headroom';
  const barTone = bottleneck || full ? 'danger' : tight ? 'amber' : item.pct > 0.6 ? 'gold' : 'mint';
  const limitingDef = item.limiting ? OBJECT_BY_ID[item.limiting] : undefined;

  return (
    <article className={cx('og-cap-card', bottleneck && 'is-bottleneck')}>
      <div className="og-cap-top">
        <div className="og-cap-heading">
          <span className={cx('og-cap-icon', `tone-${tone}`)}>{item.icon}</span>
          <div>
            <div className="og-cap-label">{item.label}</div>
            <div className="og-cap-value">{item.valueText}</div>
          </div>
        </div>
        <Chip tone={tone === 'danger' ? 'danger' : tone === 'amber' ? 'amber' : 'mint'}>{status}</Chip>
      </div>
      <ProgressBar value={item.pct} tone={barTone} label={`${item.label} usage`} />
      <div className="og-cap-meta">
        <span>{item.pctLabel ?? `${Math.round(item.pct * 100)}% used`}</span>
        <span>{item.detail}</span>
      </div>
      {limitingDef && (bottleneck || tight) ? (
        <button
          type="button"
          className={cx('og-cap-inspect', bottleneck && 'is-urgent')}
          onClick={() => onInspect(limitingDef.id)}
        >
          <span>
            {bottleneck ? 'Limited by' : 'Closest limit'}: <strong>{limitingDef.name}</strong>
          </span>
          <ArrowRight size={14} />
        </button>
      ) : (
        <div className="og-cap-note">{item.limit >= 1 ? 'Enough firm capacity for the current nameplate load.' : 'Load is throttled until this limit is raised.'}</div>
      )}
    </article>
  );
}

export function OperationsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const game = useGame();
  const { state, derived, selectObject, selectRack, setStaffAuto, setStaffCount, buyCertification, trainModel } = game;
  const [tab, setTab] = useState<OpsTab>('overview');
  const [teamNotice, setTeamNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [objectQuery, setObjectQuery] = useState('');
  const [expandedHalls, setExpandedHalls] = useState<Record<string, boolean>>({});
  const panelRootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    panelRootRef.current?.closest('.og-shell-body')?.scrollTo({ top: 0 });
    setTeamNotice(null);
  }, [tab]);

  useEffect(() => {
    if (!open) {
      setObjectQuery('');
      setTeamNotice(null);
    }
  }, [open]);

  useEffect(() => {
    if (!teamNotice) return;
    const timer = window.setTimeout(() => setTeamNotice(null), 4500);
    return () => window.clearTimeout(timer);
  }, [teamNotice]);

  const monthLabel = formatMonthLabel(state.calendar.year, state.calendar.month);
  const alerts = derived.alerts.length > 0 ? derived.alerts : state.alerts;
  const warningCount = alerts.filter((alert) => alert.severity === 'warning' || alert.severity === 'danger').length;
  const uptime = clamp01(1 - state.stats.downtimeHoursThisMonth / 730);
  const occupiedSlots = useMemo(
    () => Object.values(state.racks).filter((rack) => rack.model !== null && rack.units > 0).length,
    [state.racks],
  );

  /* ------------------------- capacity calculations ------------------------- */

  const capacityItems = useMemo<CapacityItem[]>(() => {
    const p = derived.power;
    const c = derived.cooling;
    const pue = Math.max(1.01, derived.pue);
    const powerOptions: Array<{ value: number; id: ObjectId }> = [
      { value: p.gridCapKW, id: 'utility-feed' },
      { value: p.subCapKW, id: 'main-substation' },
      { value: p.xfmrCapKW, id: 'unit-transformers' },
      { value: p.upsCapKW / pue, id: 'ups-farm' },
    ];
    const smallestPower = powerOptions.reduce((a, b) => (b.value < a.value ? b : a));
    const powerNeed = p.peakFacilityKW;
    const powerDisplayCap = p.limit < 0.999 ? powerNeed * p.limit : smallestPower.value;
    const powerPct = powerNeed > 0 ? ratio(powerNeed, powerDisplayCap) : 0;
    const powerLimiting = p.limiting ?? (p.limit < 0.999 ? smallestPower.id : powerNeed / Math.max(1, smallestPower.value) >= 0.85 ? smallestPower.id : undefined);

    const coolingOptions: Array<{ key: string; label: string; have: number; cap: number; id: ObjectId }> = [];
    if (c.heatRejectionNeedKW > 0.01 || c.heatRejectionCapKW > 0) {
      coolingOptions.push({ key: 'heat rejection', label: 'Heat rejection', have: c.heatRejectionNeedKW, cap: c.heatRejectionCapKW, id: c.limiting ?? 'thermal-plant' });
    }
    if (c.cduNeedKW > 0.01) {
      coolingOptions.push({ key: 'CDU loop', label: 'CDU loop', have: c.cduNeedKW, cap: c.cduCapKW, id: 'cdu-plant' });
    }
    if (c.airRoomHeatKW > 0.01) {
      coolingOptions.push({ key: 'room air', label: 'Room air', have: c.airRoomHeatKW, cap: c.crahCapKW, id: 'thermal-plant' });
    }
    let coolingWorst = coolingOptions[0];
    for (const option of coolingOptions) {
      if (option.cap > 0 || option.have > 0) {
        const prevPct = coolingWorst && coolingWorst.cap > 0 ? coolingWorst.have / coolingWorst.cap : 0;
        const optPct = option.cap > 0 ? option.have / option.cap : option.have > 0 ? 99 : 0;
        if (!coolingWorst || optPct > prevPct) coolingWorst = option;
      }
    }
    const coolingHave = coolingWorst?.have ?? c.heatRejectionNeedKW;
    const coolingCap = coolingWorst?.cap ?? c.heatRejectionCapKW;
    const coolingPct = coolingCap > 0 ? ratio(coolingHave, coolingCap) : 0;
    const coolingLimiting = c.limiting ?? (coolingPct >= 0.85 ? coolingWorst?.id : undefined);
    const coolingLabel = coolingWorst ? coolingWorst.label.toLowerCase() : 'heat rejection';

    const waterPct = derived.waterCapM3Day > 0 ? ratio(derived.waterNeedM3Day, derived.waterCapM3Day) : 0;
    const fabricPct = derived.fabric.usablePorts > 0 ? ratio(derived.fabric.demandPorts, derived.fabric.usablePorts) : 0;
    const staffPct = derived.staff.requiredFTE > 0 ? ratio(derived.staff.count, derived.staff.requiredFTE) : 1;

    return [
      {
        key: 'power',
        label: 'Power',
        icon: <Zap size={18} />,
        have: powerNeed,
        cap: powerDisplayCap,
        pct: powerPct,
        limit: p.limit,
        valueText: `${formatKW(powerNeed)} / ${formatKW(powerDisplayCap)}`,
        limiting: powerLimiting,
        detail: `${formatPercent(p.limit, 0)} of peak demand served`,
      },
      {
        key: 'cooling',
        label: 'Cooling',
        icon: <Wind size={18} />,
        have: coolingHave,
        cap: coolingCap,
        pct: coolingPct,
        limit: c.limit,
        valueText: `${formatKW(coolingHave)} / ${formatKW(coolingCap)}`,
        limiting: coolingLimiting,
        detail: `Worst stage: ${coolingLabel}`,
      },
      {
        key: 'water',
        label: 'Water',
        icon: <Droplets size={18} />,
        have: derived.waterNeedM3Day,
        cap: derived.waterCapM3Day,
        pct: waterPct,
        limit: derived.water.limit,
        valueText: `${formatM3(derived.waterNeedM3Day)} / ${formatM3(derived.waterCapM3Day)}`,
        limiting: derived.water.limiting ?? (waterPct >= 0.85 ? 'water-main' : undefined),
        detail: `${derived.wue.toFixed(2)} L/kWh · ${formatPercent(derived.potableShare, 0)} potable`,
      },
      {
        key: 'fabric',
        label: 'Network fabric',
        icon: <Network size={18} />,
        have: derived.fabric.demandPorts,
        cap: derived.fabric.usablePorts,
        pct: fabricPct,
        limit: derived.fabric.limit,
        valueText: `${formatNumber(derived.fabric.demandPorts)} / ${formatNumber(derived.fabric.usablePorts)} ports`,
        limiting: derived.fabric.limiting ?? (fabricPct >= 0.85 ? 'fabric-core' : undefined),
        detail: '400G-equivalent scale-out ports',
      },
      {
        key: 'staff',
        label: 'Staffing',
        icon: <Users size={18} />,
        have: derived.staff.requiredFTE,
        cap: Math.max(derived.staff.count, derived.staff.requiredFTE),
        pct: staffPct,
        limit: derived.staff.limit,
        valueText: `${derived.staff.requiredFTE} FTE needed · ${derived.staff.count} on staff`,
        limiting: derived.staff.limit < 0.999 ? 'noc-admin' : undefined,
        detail: `${formatPercent(derived.staff.automation, 0)} automation offset`,
        pctLabel: `${Math.round(staffPct * 100)}% coverage`,
      },
    ];
  }, [derived]);

  /* ------------------------------ ledger data ------------------------------ */

  const monthly = derived.monthly;
  const ledgerRows = useMemo<
    Array<{ group: string; rows: Array<{ label: string; value: number; positive?: boolean }>; total: number }>
  >(
    () => [
      {
        group: 'Revenue',
        rows: [
          { label: 'Contracted GPU service', value: monthly.contractsRevenue, positive: true },
          { label: 'Spot market sales', value: monthly.spotRevenue, positive: true },
          { label: 'Other (BESS, heat reuse)', value: monthly.otherRevenue, positive: true },
        ],
        total: monthly.revenue,
      },
      {
        group: 'Operating costs',
        rows: [
          { label: 'Electricity', value: monthly.electricity },
          { label: 'Staff', value: monthly.staff },
          { label: 'Maintenance & spares', value: monthly.maintenance },
          { label: 'Water', value: monthly.water },
          { label: 'Bandwidth, insurance & sales', value: monthly.other },
          { label: 'Loan interest', value: monthly.interest },
        ],
        total: monthly.opex,
      },
    ],
    [monthly],
  );

  const history = state.ledger.history.slice(-8);
  const historyMax = Math.max(1, ...history.map((point) => Math.max(Math.abs(point.revenue), Math.abs(point.opex), Math.abs(point.net))));

  /* -------------------------------- models -------------------------------- */

  const currentModel = getModelTierDef ? getModelTierDef(state.models.tier) : MODEL_TIERS.find((m) => m.tier === state.models.tier);
  const nextModel = MODEL_TIERS.find((m) => m.tier === state.models.tier + 1);
  const training = state.models.training;
  // Match the engine: Fab Lab L3 cuts model cost 25%; Training Center L2 cuts training time 20%.
  const nextModelCost = nextModel ? Math.round(nextModel.cost * ((state.objects['fab-lab']?.tier ?? 0) >= 3 ? 0.75 : 1)) : 0;
  const nextModelDuration = nextModel
    ? Math.round(nextModel.durationSec * ((state.objects['training-center']?.tier ?? 0) >= 2 ? 0.8 : 1) * 10) / 10
    : 0;

  /* ------------------------------ interactions ----------------------------- */

  const inspect = (id: ObjectId) => {
    selectObject(id);
    onClose();
  };

  const inspectRack = (rackId: string) => {
    selectRack(rackId);
    onClose();
  };

  const handleCert = (def: CertDef) => {
    const result = buyCertification(def.id);
    if (result.ok) {
      setTeamNotice({ tone: 'success', text: `${def.name} certification started. It will be active when the review timer completes.` });
    } else {
      setTeamNotice({ tone: 'error', text: result.error ?? `Cannot start ${def.name} yet.` });
    }
  };

  const handleTrain = () => {
    const result = trainModel();
    if (result.ok) {
      setTeamNotice({ tone: 'success', text: `Training started${nextModel ? ` for ${nextModel.name}` : ''}. Revenue uplift applies once it completes.` });
    } else {
      setTeamNotice({ tone: 'error', text: result.error ?? 'Cannot start model training yet.' });
    }
  };

  /* ------------------------------- directory ------------------------------- */

  const filteredObjects = useMemo(() => {
    const q = objectQuery.trim().toLowerCase();
    const racksByHall = new Map<string, typeof state.racks[string][]>();
    for (const hallId of HALL_IDS) racksByHall.set(hallId, []);
    for (const rack of Object.values(state.racks)) {
      const list = racksByHall.get(rack.hallId);
      if (list) list.push(rack);
    }
    for (const list of racksByHall.values()) list.sort((a, b) => a.slotIndex - b.slotIndex);

    const result: Array<{ def: ObjectDef; racks: Array<{ rack: (typeof state.racks)[string]; matched: boolean }>; racksMatchOnly: boolean }> = [];

    for (const def of OBJECTS) {
      const hallRacks = def.hall ? racksByHall.get(def.id) ?? [] : [];
      if (!q) {
        result.push({ def, racks: hallRacks.map((rack) => ({ rack, matched: true })), racksMatchOnly: false });
        continue;
      }
      const objMatch =
        def.name.toLowerCase().includes(q) ||
        def.shortName.toLowerCase().includes(q) ||
        def.category.toLowerCase().includes(q) ||
        def.id.toLowerCase().includes(q);
      if (def.hall) {
        const matchingRacks = hallRacks.filter((rack) => {
          const slot = `slot ${rack.slotIndex + 1} #${rack.slotIndex + 1}`;
          const modelName = rack.model ? `${rack.model} ${GPU_SPECS[rack.model].displayName} ${GPU_SPECS[rack.model].shortName}`.toLowerCase() : 'empty';
          return slot.toLowerCase().includes(q) || modelName.includes(q) || rack.id.toLowerCase().includes(q);
        });
        if (objMatch) {
          result.push({ def, racks: hallRacks.map((rack) => ({ rack, matched: true })), racksMatchOnly: false });
        } else if (matchingRacks.length > 0) {
          result.push({ def, racks: matchingRacks.map((rack) => ({ rack, matched: true })), racksMatchOnly: true });
        }
      } else if (objMatch) {
        result.push({ def, racks: [], racksMatchOnly: false });
      }
    }
    return result;
  }, [objectQuery, state.racks]);

  const directoryGroups = useMemo(() => {
    return ZONE_ORDER.map((zone) => ({
      zone,
      label: ZONE_LABELS[zone],
      icon: ZONE_ICONS[zone],
      items: filteredObjects.filter((item) => item.def.zone === zone),
    })).filter((group) => group.items.length > 0);
  }, [filteredObjects]);

  /* --------------------------------- tabs ---------------------------------- */

  const tabs: Array<{ id: OpsTab; label: string; icon: ReactNode; badge?: number }> = [
    { id: 'overview', label: 'Overview', icon: <BarChart3 size={15} /> },
    { id: 'team', label: 'Team & AI', icon: <Users size={15} /> },
    { id: 'directory', label: 'Directory', icon: <Layers size={15} />, badge: warningCount || undefined },
  ];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="xl"
      eyebrow="Control room"
      title="Operations"
      subtitle="Efficiency, money and the limits that throttle your compute."
      icon={<Gauge size={21} />}
      headerExtra={
        <span className="og-ops-date">
          <Clock size={13} />
          {monthLabel}
        </span>
      }
      subHeader={
        <div className="og-contracts-tabs" role="tablist" aria-label="Operations views">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={cx('og-tab', tab === item.id && 'is-active')}
              onClick={() => setTab(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge ? <span className="og-tab-count og-tab-count--alert">{item.badge}</span> : null}
            </button>
          ))}
        </div>
      }
    >
      <div className="og-ops" ref={panelRootRef}>
        {/* KPI strip always visible */}
        <section className="og-ops-kpis" aria-label="Efficiency at a glance">
          <KpiTile
            label="PUE"
            value={derived.pue.toFixed(2)}
            sub={derived.pue <= 1.2 ? 'Efficient · overhead power is low' : derived.pue <= 1.4 ? 'Typical air-cooled overhead' : 'High overhead · cooling upgrade due'}
            tone={derived.pue <= 1.2 ? 'mint' : derived.pue <= 1.4 ? 'amber' : 'coral'}
            icon={<Zap size={15} />}
          />
          <KpiTile
            label="WUE"
            value={derived.wue.toFixed(2)}
            sub="litres consumed per IT kWh"
            tone={derived.wue <= 0.3 ? 'mint' : derived.wue <= 0.8 ? 'blue' : 'amber'}
            icon={<Droplets size={15} />}
          />
          <KpiTile
            label="Uptime"
            value={formatPercent(uptime, 3)}
            sub="this month · target 99.982%"
            tone={uptime >= 0.999 ? 'mint' : 'coral'}
            icon={<Activity size={15} />}
          />
          <KpiTile
            label="Utilisation"
            value={formatPercent(derived.avgUtil, 1)}
            sub={`${formatNumber(derived.gpuCount)} GPUs · ops at ${formatPercent(derived.opsFactor, 0)}`}
            tone={derived.avgUtil >= 0.7 ? 'mint' : derived.avgUtil >= 0.4 ? 'blue' : 'amber'}
            icon={<Cpu size={15} />}
          />
          <KpiTile
            label="Reputation"
            value={`${Math.round(state.reputation)}`}
            sub="out of 100 · lifts spot demand"
            tone={state.reputation >= 70 ? 'mint' : state.reputation >= 40 ? 'amber' : 'coral'}
            icon={<Sparkles size={15} />}
          />
          <KpiTile
            label="Net run-rate"
            value={formatMoney(monthly.net, { sign: true })}
            sub="per month at today’s load"
            tone={monthly.net >= 0 ? 'mint' : 'coral'}
            icon={<Wallet size={15} />}
          />
        </section>

        {tab === 'overview' ? (
          <div className="og-ops-tabpanel" role="tabpanel" aria-label="Operations overview">
            <div className="og-ops-alert-banner">
              {alerts.length === 0 ? (
                <InlineNotice tone="success" icon={<CheckCircle2 size={16} />}>
                  All systems are within their limits. {derived.freeGpus > 0 ? `${formatNumber(derived.freeGpus)} GPUs are free for new contracts.` : 'Every GPU is serving demand.'}
                </InlineNotice>
              ) : (
                <InlineNotice tone={alerts.some((a) => a.severity === 'danger' || a.severity === 'warning') ? 'warning' : 'info'} icon={<AlertCircle size={16} />}>
                  <strong>{alerts.length} operational note{alerts.length === 1 ? '' : 's'}.</strong> The limiting system is named on each capacity card below.
                  {warningCount > 0 ? ` ${warningCount} need attention.` : ''}
                </InlineNotice>
              )}
            </div>

            {/* Capacity headroom */}
            <section className="og-ops-section">
              <div className="og-section-heading">
                <div>
                  <h3>Capacity headroom</h3>
                  <p>Every GPU adds power, heat, water and network load. A full bar stops new compute from earning until you upgrade the bottleneck.</p>
                </div>
              </div>
              <div className="og-cap-grid">
                {capacityItems.map((item) => (
                  <CapacityCard key={item.key} item={item} onInspect={inspect} />
                ))}
              </div>
            </section>

            {/* Ledger */}
            <section className="og-ops-section">
              <div className="og-section-heading">
                <div>
                  <h3>Monthly ledger</h3>
                  <p>Run-rate at today’s prices and utilisation. Closed months are booked into history when the calendar rolls over.</p>
                </div>
                <Chip tone={monthly.net >= 0 ? 'mint' : 'coral'} icon={monthly.net >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}>
                  {formatMoney(monthly.net, { sign: true })} / month
                </Chip>
              </div>

              <div className="og-ledger">
                <div className="og-ledger-table">
                  {ledgerRows.map((group) => (
                    <div key={group.group} className="og-ledger-group">
                      <div className="og-ledger-group-title">{group.group}</div>
                      {group.rows.map((row) => (
                        <div key={row.label} className="og-ledger-row">
                          <span>{row.label}</span>
                          <strong className={row.positive ? 'is-revenue' : undefined}>
                            {row.positive ? formatMoney(row.value) : `−${formatMoney(row.value)}`}
                          </strong>
                        </div>
                      ))}
                      <div className="og-ledger-row og-ledger-total">
                        <span>Total {group.group === 'Revenue' ? 'revenue' : 'opex'}</span>
                        <strong className={group.group === 'Revenue' ? 'is-revenue' : 'is-cost'}>
                          {group.group === 'Revenue' ? formatMoney(group.total) : `−${formatMoney(group.total)}`}
                        </strong>
                      </div>
                    </div>
                  ))}
                  <div className={cx('og-ledger-net', monthly.net >= 0 ? 'is-positive' : 'is-negative')}>
                    <span>Net per month</span>
                    <strong>{formatMoney(monthly.net, { sign: true })}</strong>
                  </div>
                  {state.loanBalance > 0 ? (
                    <div className="og-ledger-loan">
                      <span><Wallet size={14} /> Bridge loan balance</span>
                      <strong>{formatMoneyExact(state.loanBalance)}</strong>
                    </div>
                  ) : null}
                </div>

                <div className="og-ledger-chart">
                  <div className="og-ledger-chart-head">
                    <span>Closed months</span>
                    <div className="og-ledger-legend">
                      <span><i className="is-rev" /> Revenue</span>
                      <span><i className="is-opex" /> Opex</span>
                    </div>
                  </div>
                  {history.length === 0 ? (
                    <div className="og-ledger-chart-empty">
                      <BarChart3 size={22} />
                      <strong>No closed month yet</strong>
                      <span>Your first monthly close will appear here after 10 seconds at 1× speed.</span>
                    </div>
                  ) : (
                    <div className="og-ledger-bars" role="img" aria-label="Revenue and operating cost by closed month">
                      {history.map((point) => (
                        <div key={point.label} className="og-ledger-barcol" title={`${point.label}: revenue ${formatMoney(point.revenue)}, opex ${formatMoney(point.opex)}, net ${formatMoney(point.net, { sign: true })}`}>
                          <div className="og-ledger-barcol-bars">
                            <span className="og-ledger-bar is-rev" style={{ height: `${Math.max(point.revenue > 0 ? 4 : 0, (point.revenue / historyMax) * 100)}%` }} />
                            <span className="og-ledger-bar is-opex" style={{ height: `${Math.max(point.opex > 0 ? 4 : 0, (point.opex / historyMax) * 100)}%` }} />
                          </div>
                          <span className="og-ledger-barcol-label">{shortMonth(point.label)}</span>
                          <span className={cx('og-ledger-barcol-net', point.net >= 0 ? 'is-positive' : 'is-negative')}>{formatMoney(point.net, { sign: true })}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="og-ledger-chart-note">
                    Electricity is priced at about $0.10/kWh all-in. Power availability limits growth, even though the energy bill is a minority of revenue.
                  </p>
                </div>
              </div>
            </section>

            {/* Flow explanations */}
            <section className="og-ops-section">
              <div className="og-ops-explain-grid">
                <div className="og-ops-explain">
                  <span className="og-ops-explain-icon tone-gold"><Zap size={16} /></span>
                  <div>
                    <strong>PUE {derived.pue.toFixed(2)}</strong>
                    <p>Power Usage Effectiveness = total facility power ÷ IT power. Every 0.01 saved frees capacity for more GPUs and cuts the electricity bill.</p>
                  </div>
                </div>
                <div className="og-ops-explain">
                  <span className="og-ops-explain-icon tone-blue"><Droplets size={16} /></span>
                  <div>
                    <strong>WUE {derived.wue.toFixed(2)} L/kWh</strong>
                    <p>Water Usage Effectiveness = on-site water consumed ÷ IT energy. Evaporative towers trade water for low PUE; dry coolers and reclaimed water cut WUE.</p>
                  </div>
                </div>
                <div className="og-ops-explain">
                  <span className="og-ops-explain-icon tone-mint"><ShieldCheck size={16} /></span>
                  <div>
                    <strong>SLA &amp; downtime</strong>
                    <p>At 99.99% availability a site can be down only about 52.6 minutes a year. This month: {state.stats.downtimeHoursThisMonth.toFixed(1)} h lost, {state.stats.outages} outage{state.stats.outages === 1 ? '' : 's'} all-time.</p>
                  </div>
                </div>
              </div>
            </section>
          </div>
        ) : null}

        {tab === 'team' ? (
          <div className="og-ops-tabpanel" role="tabpanel" aria-label="Team, AI models and certifications">
            {teamNotice ? (
              <InlineNotice tone={teamNotice.tone} icon={teamNotice.tone === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}>
                {teamNotice.text}
              </InlineNotice>
            ) : null}

            {/* AI models */}
            <section className="og-ops-section">
              <div className="og-section-heading">
                <div>
                  <h3>AI model foundry</h3>
                  <p>Your own models raise the value of every eligible contract and spot GPU-hour. Better software earns more from the same racks.</p>
                </div>
                <Chip tone="violet" icon={<Sparkles size={12} />}>Revenue uplift ×{derived.modelMult.toFixed(2)}</Chip>
              </div>
              <div className="og-model-card">
                <div className="og-model-head">
                  <span className="og-model-orb"><Sparkles size={20} /></span>
                  <div className="og-model-heading">
                    <div className="og-model-tier">Model tier M{state.models.tier}</div>
                    <div className="og-model-name">{currentModel?.name ?? 'No proprietary model — GPU rental only'}</div>
                    <div className="og-model-desc">
                      {currentModel?.description ?? 'Sell raw GPU time while you prepare your first small model. Train M1 to unlock AI-service pricing on eligible contracts.'}
                    </div>
                  </div>
                </div>

                <div className="og-model-track" aria-label="Model tiers">
                  {[0, 1, 2, 3, 4, 5, 6].map((tier) => (
                    <div key={tier} className={cx('og-model-step', state.models.tier >= tier && 'is-done', state.models.tier === tier && 'is-current')}>
                      <span>{tier === 0 ? 'M0' : `M${tier}`}</span>
                      <i />
                    </div>
                  ))}
                </div>

                {training ? (
                  <div className="og-model-training">
                    <div className="og-model-training-top">
                      <span><RefreshCw size={14} className="og-spin-slow" /> Training {MODEL_TIERS.find((m) => m.tier === training.targetTier)?.name ?? `model M${training.targetTier}`}</span>
                      <strong>{formatTimer(training.remainingSec)} left</strong>
                    </div>
                    <ProgressBar value={training.totalSec > 0 ? 1 - training.remainingSec / training.totalSec : 0} tone="violet" label="Model training progress" />
                  </div>
                ) : nextModel ? (
                  <div className="og-model-next">
                    <div className="og-model-next-top">
                      <div>
                        <div className="og-model-next-label">Next · M{nextModel.tier}</div>
                        <div className="og-model-next-name">{nextModel.name}</div>
                      </div>
                      <div className="og-model-next-mult">×{nextModel.multiplier.toFixed(2)}</div>
                    </div>
                    <p className="og-model-next-desc">{nextModel.description}</p>
                    <div className="og-model-next-chips">
                      {nextModel.requiresText.map((text) => (
                        <Chip key={text} tone="neutral" icon={<Lock size={11} />}>{text}</Chip>
                      ))}
                      <Chip tone="violet">+{Math.round((nextModel.multiplier / Math.max(0.01, derived.modelMult) - 1) * 100)}% revenue multiplier</Chip>
                      <Chip tone="neutral" icon={<Clock size={12} />}>{formatTimer(nextModelDuration)} training</Chip>
                    </div>
                    {nextModel.fieldNote ? <p className="og-model-next-note"><BookOpen size={14} /> {nextModel.fieldNote}</p> : null}
                    <div className="og-model-next-actions">
                      <button
                        type="button"
                        className="og-ui-btn is-primary"
                        onClick={handleTrain}
                        disabled={state.funds < nextModelCost}
                      >
                        <Sparkles size={16} />
                        {state.funds < nextModelCost ? `Need ${formatMoney(nextModelCost - state.funds)} more` : `Train M${nextModel.tier} · ${formatMoney(nextModelCost)}`}
                      </button>
                      <span className="og-model-next-hint">Training is a one-time game purchase; there is no separate research currency.</span>
                    </div>
                  </div>
                ) : (
                  <div className="og-model-maxed">
                    <BadgeCheck size={18} />
                    <span>All model tiers are trained. Your Sovereign Foundation earns the maximum ×{derived.modelMult.toFixed(2)} eligible revenue uplift.</span>
                  </div>
                )}
              </div>
            </section>

            {/* Staffing */}
            <section className="og-ops-section">
              <div className="og-section-heading">
                <div>
                  <h3>Staffing</h3>
                  <p>People keep the site running 24/7. Automation lowers the headcount needed, but understaffing slows recovery and invites human error.</p>
                </div>
                <Chip tone={derived.staff.limit < 0.999 ? 'danger' : 'mint'}>
                  {derived.staff.count} on staff · {derived.staff.requiredFTE} required
                </Chip>
              </div>
              <div className="og-staff-card">
                <Toggle
                  checked={state.staff.auto}
                  onChange={(next) => setStaffAuto(next)}
                  label="Auto-staff to the required level"
                  description="Recommended. Hiring adjusts automatically as the campus grows; you pay the loaded salary for every FTE."
                  icon={<Users size={17} />}
                />
                <div className="og-staff-row">
                  <div className="og-staff-stepper">
                    <button
                      type="button"
                      className="og-icon-btn"
                      aria-label="Remove one staff member"
                      disabled={state.staff.auto || state.staff.count <= 1}
                      onClick={() => setStaffCount(Math.max(1, state.staff.count - 1))}
                    >
                      <Minus size={16} />
                    </button>
                    <div className="og-staff-count">
                      <strong>{state.staff.count}</strong>
                      <span>FTE</span>
                    </div>
                    <button
                      type="button"
                      className="og-icon-btn"
                      aria-label="Add one staff member"
                      disabled={state.staff.auto}
                      onClick={() => setStaffCount(state.staff.count + 1)}
                    >
                      <Plus size={16} />
                    </button>
                  </div>
                  <div className="og-staff-stats">
                    <div>
                      <span>Required</span>
                      <strong>{derived.staff.requiredFTE} FTE</strong>
                    </div>
                    <div>
                      <span>Monthly payroll</span>
                      <strong>{formatMoney(monthly.staff)}</strong>
                    </div>
                    <div>
                      <span>Automation offset</span>
                      <strong>{formatPercent(derived.staff.automation, 0)}</strong>
                    </div>
                  </div>
                </div>
                {!state.staff.auto && state.staff.count < derived.staff.requiredFTE ? (
                  <InlineNotice tone="warning" icon={<AlertTriangle size={16} />}>
                    Manual staffing is {derived.staff.requiredFTE - state.staff.count} FTE below requirement. Operations are clamped to {formatPercent(derived.staff.limit, 0)} and incident risk rises.
                  </InlineNotice>
                ) : (
                  <p className="og-staff-note">
                    Loaded payroll is about {formatMoneyExact(7500)}–{formatMoneyExact(15000)} per month per FTE in this model. A 24/7 seat needs about 4.9 FTE with leave and training cover.
                  </p>
                )}
              </div>
            </section>

            {/* Certifications */}
            <section className="og-ops-section">
              <div className="og-section-heading">
                <div>
                  <h3>Certifications</h3>
                  <p>Independent audits unlock enterprise and sovereign customers. Requirements are checked when you start the review.</p>
                </div>
                <Chip tone="blue" icon={<BadgeCheck size={12} />}>
                  {CERT_DEFS.filter((def) => state.certifications[def.id]?.owned).length} / {CERT_DEFS.length} certified
                </Chip>
              </div>
              <div className="og-cert-grid">
                {CERT_DEFS.map((def) => {
                  const certState = state.certifications[def.id] ?? { owned: false };
                  const job = certState.job;
                  const locked = state.stage < def.requiresStage;
                  const building = Boolean(job);
                  const short = state.funds < def.cost;
                  return (
                    <article key={def.id} className={cx('og-cert-card', certState.owned && 'is-owned', building && 'is-building')}>
                      <div className="og-cert-top">
                        <span className={cx('og-cert-icon', certState.owned && 'is-owned')}>
                          {certState.owned ? <BadgeCheck size={18} /> : locked ? <Lock size={17} /> : <ShieldCheck size={18} />}
                        </span>
                        <div className="og-cert-heading">
                          <div className="og-cert-short">{def.shortName}</div>
                          <h4>{def.name}</h4>
                        </div>
                        {certState.owned ? <Chip tone="mint" icon={<CheckCircle2 size={12} />}>Certified</Chip> : building ? <Chip tone="blue">In review</Chip> : null}
                      </div>
                      <p className="og-cert-desc">{def.description}</p>
                      <div className="og-cert-effect"><Sparkles size={13} /> {def.effect}</div>
                      <div className="og-cert-chips">
                        {def.requires.map((req) => (
                          <Chip key={req} tone="neutral">{req}</Chip>
                        ))}
                        <Chip tone="mint">+{def.repReward} rep</Chip>
                      </div>
                      {building && job ? (
                        <div className="og-cert-progress">
                          <div className="og-cert-progress-top">
                            <span>Audit in progress</span>
                            <strong>{formatTimer(job.remainingSec)} left</strong>
                          </div>
                          <ProgressBar value={job.totalSec > 0 ? 1 - job.remainingSec / job.totalSec : 0} tone="blue" label={`${def.name} progress`} />
                        </div>
                      ) : certState.owned ? (
                        <div className="og-cert-ownedline"><CheckCircle2 size={15} /> Active and counted toward your compliance milestones.</div>
                      ) : (
                        <div className="og-cert-actions">
                          <div className="og-cert-cost">
                            <span>{formatMoneyExact(def.cost)}</span>
                            <small>{formatTimer(def.durationSec)} review</small>
                          </div>
                          <button
                            type="button"
                            className="og-ui-btn is-soft is-sm"
                            disabled={locked || short}
                            onClick={() => handleCert(def)}
                            title={locked ? `Unlocks at Stage ${def.requiresStage + 1}` : short ? `Need ${formatMoney(def.cost - state.funds)} more` : `Start ${def.name} review`}
                          >
                            {locked ? <><Lock size={14} /> Stage {def.requiresStage + 1}</> : short ? `Need ${formatMoney(def.cost - state.funds)}` : 'Start review'}
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          </div>
        ) : null}

        {tab === 'directory' ? (
          <div className="og-ops-tabpanel" role="tabpanel" aria-label="Alerts and object directory">
            {/* Alerts */}
            <section className="og-ops-section">
              <div className="og-section-heading">
                <div>
                  <h3>Operational alerts</h3>
                  <p>Each warning names the shortfall and the object that fixes it. Select one to inspect it on the map.</p>
                </div>
                <Chip tone={warningCount > 0 ? 'amber' : 'mint'}>{alerts.length} note{alerts.length === 1 ? '' : 's'}</Chip>
              </div>
              {alerts.length === 0 ? (
                <EmptyState icon={<CheckCircle2 size={24} />} title="No active alerts">
                  All capacity, fuel and water checks are healthy. Keep an eye on headroom before adding more GPUs.
                </EmptyState>
              ) : (
                <div className="og-ops-alerts">
                  {alerts.map((alert) => {
                    const clickable = Boolean(alert.objectId);
                    return (
                      <button
                        key={alert.id}
                        type="button"
                        className={cx('og-alert-row', `is-${alert.severity}`, clickable && 'is-clickable')}
                        disabled={!clickable}
                        onClick={() => alert.objectId && inspect(alert.objectId)}
                      >
                        <span className={cx('og-alert-icon', `tone-${alertTone(alert.severity)}`)}>
                          <AlertIcon severity={alert.severity} />
                        </span>
                        <span className="og-alert-copy">
                          <strong>{alert.title}</strong>
                          <span>{alert.message}</span>
                          {alert.hint ? <em>{alert.hint}</em> : null}
                        </span>
                        {alert.objectId ? (
                          <span className="og-alert-go">
                            {OBJECT_BY_ID[alert.objectId]?.shortName ?? alert.objectId}
                            <ArrowRight size={14} />
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Recent log */}
            {state.eventLog.length > 0 ? (
              <section className="og-ops-section">
                <div className="og-section-heading">
                  <div>
                    <h3>Recent operations log</h3>
                    <p>Events from the last few simulated months.</p>
                  </div>
                </div>
                <div className="og-log-list">
                  {state.eventLog.slice(-6).reverse().map((entry) => (
                    <div key={entry.id} className={cx('og-log-row', `is-${entry.severity}`)}>
                      <span className="og-log-month">{entry.monthLabel}</span>
                      <span className="og-log-copy">
                        <strong>{entry.title}</strong>
                        <span>{entry.detail}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {/* Object jump list */}
            <section className="og-ops-section">
              <div className="og-section-heading">
                <div>
                  <h3>Inspect anything</h3>
                  <p>Search the whole campus, jump to any component or dig into individual racks in a hall.</p>
                </div>
                <Chip tone={occupiedSlots === 160 ? 'mint' : 'neutral'} icon={<Server size={12} />}>{occupiedSlots} / 160 racks filled</Chip>
              </div>
              <div className="og-directory-search">
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  className="og-ui-input"
                  placeholder="Search objects, halls, GPU models or slot numbers…"
                  value={objectQuery}
                  onChange={(event) => setObjectQuery(event.target.value)}
                  aria-label="Search campus objects and racks"
                />
                {objectQuery ? (
                  <button type="button" className="og-guide-search-clear" aria-label="Clear search" onClick={() => setObjectQuery('')}>
                    <X size={14} />
                  </button>
                ) : null}
              </div>

              {directoryGroups.length === 0 ? (
                <EmptyState icon={<Search size={24} />} title="No objects match that search">
                  Try an equipment name like “UPS”, a GPU model like “H200”, or a slot number like “slot 7”.
                </EmptyState>
              ) : (
                <div className="og-directory-groups">
                  {directoryGroups.map((group) => (
                    <div key={group.zone} className="og-directory-group">
                      <div className="og-directory-group-title">
                        <span className={cx('og-zone-icon', `zone-${group.zone}`)}>{group.icon}</span>
                        <span>{group.label}</span>
                        <span className="og-directory-count">{group.items.length}</span>
                      </div>
                      <div className="og-directory-items">
                        {group.items.map(({ def, racks, racksMatchOnly }) => {
                          const objState = state.objects[def.id];
                          const hall = def.hall;
                          const filled = racks.filter(({ rack }) => rack.model && rack.units > 0).length;
                          const isOpen = Boolean(expandedHalls[def.id]) || Boolean(objectQuery && racksMatchOnly);
                          return (
                            <div key={def.id} className="og-dir-object">
                              <button type="button" className="og-dir-object-main" onClick={() => inspect(def.id)}>
                                <span className="og-dir-object-dot" style={{ background: def.accent || '#36C5E8' }} aria-hidden="true" />
                                <span className="og-dir-object-copy">
                                  <strong>{def.name}</strong>
                                  <span>{def.category}</span>
                                </span>
                                <span className="og-dir-object-status">
                                  {objState?.build ? (
                                    <Chip tone="blue">Building {Math.round((1 - objState.build.remainingSec / Math.max(0.1, objState.build.totalSec)) * 100)}%</Chip>
                                  ) : objState?.built ? (
                                    <Chip tone="mint">Online{objState.tier > 0 ? ` · L${objState.tier}` : ''}</Chip>
                                  ) : state.stage >= def.stage ? (
                                    <Chip tone="amber">Planned</Chip>
                                  ) : (
                                    <Chip tone="neutral" icon={<Lock size={11} />}>Stage {def.stage + 1}</Chip>
                                  )}
                                  <ArrowRight size={14} />
                                </span>
                              </button>
                              {hall ? (
                                <div className="og-dir-racks">
                                  <button
                                    type="button"
                                    className="og-dir-racks-toggle"
                                    aria-expanded={isOpen}
                                    onClick={() => setExpandedHalls((prev) => ({ ...prev, [def.id]: !prev[def.id] }))}
                                    disabled={Boolean(objectQuery && racksMatchOnly)}
                                  >
                                    <ChevronDown size={14} className={cx('og-dir-chev', isOpen && 'is-open')} />
                                    <span>{racksMatchOnly ? `${racks.length} matching rack${racks.length === 1 ? '' : 's'}` : `${filled}/${hall.slotCount} racks filled · inspect slots`}</span>
                                  </button>
                                  {isOpen ? (
                                    <div className="og-dir-rack-grid" role="group" aria-label={`${def.name} rack slots`}>
                                      {racks.map(({ rack }) => {
                                        const spec = rack.model ? GPU_SPECS[rack.model] : null;
                                        const gpus = formatRackGpus(rack.model, rack.units);
                                        const building = rack.queue.length > 0;
                                        return (
                                          <button
                                            key={rack.id}
                                            type="button"
                                            className={cx('og-dir-rack', spec && 'is-filled', !spec && 'is-empty', building && 'is-building')}
                                            style={spec ? { ['--rack-accent' as string]: spec.accent } : undefined}
                                            title={spec ? `${spec.displayName} · ${gpus} GPUs · ${rack.units} unit${rack.units === 1 ? '' : 's'}` : 'Empty slot · click to open the rack'}
                                            onClick={() => inspectRack(rack.id)}
                                          >
                                            <span className="og-dir-rack-slot">#{rack.slotIndex + 1}</span>
                                            <span className="og-dir-rack-copy">
                                              <strong>{spec ? spec.shortName : 'Empty'}</strong>
                                              <span>{spec ? `${gpus} GPU${gpus === 1 ? '' : 's'}` : 'available'}</span>
                                            </span>
                                          </button>
                                        );
                                      })}
                                    </div>
                                  ) : null}
                                </div>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : null}
      </div>
    </Sheet>
  );
}

export default OperationsPanel;
