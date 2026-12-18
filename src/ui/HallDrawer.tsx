import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Clock3,
  Grid3X3,
  Info,
  Layers,
  Lock,
  Server,
  Snowflake,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useGame } from '../game/store';
import { OBJECT_BY_ID } from '../game/catalog';
import { GPU_ORDER, GPU_SPECS } from '../game/gpus';
import { UPGRADE_TREES } from '../game/upgrades';
import { canStartObjectUpgrade, isModelUnlocked, quoteBulkFill } from '../game/engine';
import { formatKW, formatMoney, formatNumber, formatPercent, formatPue, formatTimer } from '../game/format';
import type { GpuModelId, HallId } from '../game/types';
import {
  DrawerFrame,
  EmptyNote,
  ProgressBar,
  SectionTitle,
  StatusPill,
  ZONE_META,
  getObjectStatus,
  type PanelId,
} from './uiUtils';
import { GlobalCoolingCards } from './GlobalCoolingCards';

const DEFAULT_FILL_MODEL: Record<HallId, GpuModelId> = {
  'pilot-hall': 'H100',
  'hall-a': 'H200',
  'hall-b': 'B200',
  'hall-c': 'GB200',
  'hall-d': 'GB200',
};

const BUILT_IN_FASCIA: Record<HallId, string> = {
  'pilot-hall': '#FFC13B',
  'hall-a': '#FF8B3D',
  'hall-b': '#56C271',
  'hall-c': '#3F8CFF',
  'hall-d': '#8B6CFF',
};

function paragraphsOf(text: string): string[] {
  return text
    .split(/\n{2,}|\r\n\r\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function HallDrawer({
  hallId,
  onClose,
  onOpenPanel,
}: {
  hallId: HallId;
  onClose: () => void;
  onOpenPanel?: (panel: PanelId) => void;
}) {
  const { state, derived, buyObjectUpgrade, bulkFillHall, selectRack } = useGame();
  const [error, setError] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<GpuModelId>(() => DEFAULT_FILL_MODEL[hallId] ?? 'H100');
  const [showNotes, setShowNotes] = useState(false);

  useEffect(() => {
    setError(null);
    setSelectedModel(DEFAULT_FILL_MODEL[hallId] ?? 'H100');
    setShowNotes(false);
  }, [hallId]);

  const def = OBJECT_BY_ID[hallId];
  const hall = def?.hall;
  if (!def || !hall) return null;

  const objState = state.objects[hallId];
  const built = Boolean(objState?.built);
  const build = objState?.build;
  const zone = ZONE_META.compute;
  const accent = def.accent || hall.fascia || BUILT_IN_FASCIA[hallId] || zone.color;
  const status = getObjectStatus(state, derived, hallId);
  const racks = Object.values(state.racks)
    .filter((r) => r.hallId === hallId)
    .sort((a, b) => a.slotIndex - b.slotIndex);
  const totalSlots = Math.max(racks.length, hall.slotCount);
  const emptyRacks = racks.filter((r) => !r.model || r.units <= 0);
  const openRacks = emptyRacks.filter((r) => (r.queue?.length ?? 0) === 0);
  const occupied = racks.length - emptyRacks.length;
  const gpus = racks.reduce((sum, r) => {
    if (!r.model) return sum;
    return sum + r.units * GPU_SPECS[r.model].gpusPerUnit;
  }, 0);
  const itKW = racks.reduce((sum, r) => {
    if (!r.model) return sum;
    return sum + r.units * GPU_SPECS[r.model].kwPerUnit;
  }, 0);
  const queueCount = racks.reduce((sum, r) => sum + (r.queue?.length ?? 0), 0);
  const buildingRacks = racks.filter((r) => (r.queue?.length ?? 0) > 0).length;
  const throttled = built && derived.opsFactor < 0.999;

  const liquidMode = state.globalCards.dlc
    ? state.globalCards.warmWater45
      ? 'DLC · 45°C warm loop'
      : 'Direct-to-chip DLC'
    : state.globalCards.rdhx
      ? 'Air + rear-door HX'
      : state.globalCards.containment
        ? 'Contained air'
        : 'Room air';
  const coolantTemp = state.globalCards.warmWater45 ? '45°C supply' : state.globalCards.dlc || state.globalCards.rdhx ? 'Facility water' : 'Chilled air';

  const canStart = canStartObjectUpgrade(state, hallId);
  const tiers = UPGRADE_TREES[hallId]?.tiers ?? [];
  const buildPct = build && build.totalSec > 0 ? 1 - build.remainingSec / build.totalSec : 0;

  const bulkQuote = quoteBulkFill(state, hallId, selectedModel);
  const selectedSpec = GPU_SPECS[selectedModel];
  const unlock = isModelUnlocked(state, selectedModel);
  const openReasons = bulkQuote.blocked ?? [];
  const unlockReasons = unlock.unlocked ? [] : unlock.reasons;
  const bulkShort = Math.max(0, bulkQuote.cost - state.funds);
  const bulkDisabled = bulkQuote.racks.length === 0 || openReasons.length > 0 || unlockReasons.length > 0 || bulkShort > 0;
  const bulkWarnings = bulkQuote.warnings ?? [];

  const handleBuild = () => {
    setError(null);
    const res = buyObjectUpgrade(hallId);
    if (!res.ok) setError(res.error ?? 'This hall cannot start construction yet.');
  };

  const handleBulkFill = () => {
    setError(null);
    const res = bulkFillHall(hallId, selectedModel);
    if (!res.ok) setError(res.error ?? 'Could not queue the fill action.');
  };

  const bulkHint =
    openReasons.length > 0
      ? openReasons.join(' · ')
      : unlockReasons.length > 0
        ? unlockReasons.join(' · ')
        : bulkWarnings.length > 0
          ? bulkWarnings.join(' · ')
          : null;

  return (
    <DrawerFrame
      onClose={onClose}
      accent={accent}
      icon={<Server size={22} />}
      kicker={
        <>
          <span>Compute</span>
          <span className="kicker-dot" aria-hidden="true">
            ·
          </span>
          <span>
            {hall.cols} × {hall.rows} cutaway hall
          </span>
        </>
      }
      title={def.name}
      subtitle={
        built
          ? `${occupied} of ${totalSlots} bays online · ${formatNumber(gpus)} GPUs · ${formatKW(itKW)} IT`
          : `${hall.slotCount} planned rack bays · ${def.summary}`
      }
      status={<StatusPill {...status} />}
    >
      {error ? <p className="inline-error">{error}</p> : null}

      {/* Unbuilt hall: build brief */}
      {!built ? (
        <>
          <div className={`drawer-banner ${state.stage < def.stage ? 'banner-locked' : 'banner-plan'}`}>
            <div className="banner-icon">{state.stage < def.stage ? <Lock size={17} aria-hidden="true" /> : <Layers size={17} aria-hidden="true" />}</div>
            <div className="banner-body">
              <strong>{state.stage < def.stage ? `Planned for Stage ${def.stage + 1}` : 'Planned hall shell'}</strong>
              <p>
                {state.stage < def.stage
                  ? 'Advance the campus roadmap to unlock this hall. Its cooling prerequisites are still worth planning now.'
                  : `This cutaway shell adds ${hall.slotCount} rack bays with ${hall.rows} rows. Buy the build below, then fill each bay with GPUs.`}
              </p>
            </div>
          </div>

          <section className="drawer-section">
            <SectionTitle hint="Hall dimensions, cooling intent and rack capacity.">Hall plan</SectionTitle>
            <div className="metric-grid">
              <div className="metric-tile">
                <span className="metric-label">Rack bays</span>
                <span className="metric-value tabular">{hall.slotCount}</span>
                <span className="metric-hint">{hall.rows} rows × {hall.cols} bays</span>
              </div>
              <div className="metric-tile">
                <span className="metric-label">Fascia colour</span>
                <span className="metric-value metric-swatch">
                  <span className="accent-dot" style={{ background: accent }} aria-hidden="true" /> {def.shortName}
                </span>
                <span className="metric-hint">Readable from overview zoom</span>
              </div>
              <div className="metric-tile">
                <span className="metric-label">IT ceiling</span>
                <span className="metric-value tabular">{hallId === 'hall-d' ? '16+ MW' : hallId === 'hall-c' ? '12+ MW' : hallId === 'hall-b' ? '6+ MW' : '1.2 MW'}</span>
                <span className="metric-hint">With liquid cooling at full density</span>
              </div>
              <div className="metric-tile">
                <span className="metric-label">Site PUE now</span>
                <span className="metric-value tabular">{formatPue(derived.pue)}</span>
                <span className="metric-hint">Cooling upgrades improve this</span>
              </div>
            </div>
          </section>

          <section className="drawer-section">
            <SectionTitle hint="One project at a time per hall. Requirements come from your live campus.">
              Build this hall
            </SectionTitle>
            {build ? (
              <div className="drawer-banner banner-building">
                <div className="banner-icon">
                  <Wrench size={17} aria-hidden="true" />
                </div>
                <div className="banner-body">
                  <div className="banner-row">
                    <strong>{build.name}</strong>
                    <span className="tabular">{formatTimer(build.remainingSec)} left</span>
                  </div>
                  <ProgressBar value={buildPct} accent={accent} label="Hall construction progress" />
                </div>
              </div>
            ) : null}
            <div className="upgrade-list">
              {tiers.map((t, i) => {
                const canBuyThis = canStart.tier?.tier === t.tier && canStart.ok && !build;
                const short = Math.max(0, t.cost - state.funds);
                const busyWithOther = Boolean(build);
                const disabled = !canBuyThis || short > 0 || busyWithOther;
                const prereqs = [...(t.requires ?? [])];
                if (t.requiresStage !== undefined && !prereqs.some((r) => r.toLowerCase().includes('stage'))) {
                  prereqs.unshift(`Stage ${t.requiresStage + 1}+`);
                }
                return (
                  <article key={t.tier} className={`upgrade-card${i === 0 ? ' is-next' : ' is-future'}${build ? ' is-building' : ''}`}>
                    <div className="upgrade-head">
                      <div className="upgrade-head-left">
                        <span className="tier-tag" style={{ background: `${accent}1f`, color: '#263346' }}>
                          {def.shortName}
                        </span>
                        <div>
                          <h4 className="upgrade-name">{t.name}</h4>
                          <p className="upgrade-capacity">{t.capacity}</p>
                        </div>
                      </div>
                      <div className="upgrade-head-right">
                        <span className="upgrade-cost tabular">{formatMoney(t.cost)}</span>
                        <span className="upgrade-time">
                          <Clock3 size={11} aria-hidden="true" /> {formatTimer(t.durationSec)}
                        </span>
                      </div>
                    </div>
                    <p className="upgrade-desc">{t.description}</p>
                    <p className="upgrade-tradeoff">
                      <Sparkles size={13} aria-hidden="true" /> {t.tradeoff}
                    </p>
                    {prereqs.length > 0 ? (
                      <div className="chip-row">
                        {prereqs.map((req) => (
                          <span key={req} className="req-chip">
                            {req}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {!build ? (
                      <div className="upgrade-actions">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={disabled}
                          onClick={handleBuild}
                          title={!canStart.ok ? canStart.reasons.join(' · ') : short > 0 ? `Need ${formatMoney(short, { compact: false })} more` : undefined}
                        >
                          {short > 0 ? (
                            `Need ${formatMoney(short)} more`
                          ) : !canStart.ok ? (
                            <>
                              <Lock size={13} aria-hidden="true" /> Requirements unmet
                            </>
                          ) : (
                            <>
                              <Wrench size={13} aria-hidden="true" /> Build {def.shortName} · {formatMoney(t.cost)}
                            </>
                          )}
                        </button>
                        {!canStart.ok && canStart.reasons.length > 0 ? (
                          <p className="inline-hint">{canStart.reasons.slice(0, 3).join(' · ')}</p>
                        ) : null}
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
            {tiers.length === 0 ? <EmptyNote>This hall is configured as a base shell.</EmptyNote> : null}
          </section>

          <GlobalCoolingCards hint="Halls B, C and D need liquid cooling at build time. Plan these campus-wide upgrades before you build." />

          <details className="fold-card" open={showNotes} onToggle={(e) => setShowNotes((e.currentTarget as HTMLDetailsElement).open)}>
            <summary>
              <Info size={15} aria-hidden="true" /> About {def.name}
            </summary>
            <div className="info-card">
              {paragraphsOf(def.realWorld).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </details>
        </>
      ) : (
        <>
          {throttled ? (
            <div className="drawer-banner banner-warn">
              <div className="banner-icon">
                <Sparkles size={17} aria-hidden="true" />
              </div>
              <div className="banner-body">
                <strong>Site systems are limiting output to {Math.round(derived.opsFactor * 100)}%</strong>
                <p>Racks can only run as fast as power, cooling, water, fabric and staff allow. Check Operations for the exact bottleneck.</p>
              </div>
            </div>
          ) : null}

          <section className="drawer-section">
            <SectionTitle hint="Hall-only totals. The rest of the campus is in Operations.">Hall overview</SectionTitle>
            <div className="metric-grid">
              <div className="metric-tile">
                <span className="metric-label">Bays filled</span>
                <span className="metric-value tabular">
                  {occupied} <span className="metric-unit">/ {totalSlots}</span>
                </span>
                <span className="metric-hint">{emptyRacks.length === 0 ? 'Fully occupied' : `${emptyRacks.length} open bays`}</span>
              </div>
              <div className="metric-tile">
                <span className="metric-label">GPUs installed</span>
                <span className="metric-value tabular">{formatNumber(gpus)}</span>
                <span className="metric-hint">{queueCount > 0 ? `${buildingRacks} bays installing` : 'All installs complete'}</span>
              </div>
              <div className="metric-tile">
                <span className="metric-label">Hall IT load</span>
                <span className="metric-value tabular">{formatKW(itKW)}</span>
                <span className="metric-hint">{itKW > 0 ? formatPercent(itKW / Math.max(derived.itKW, 0.001), 0) + ' of campus IT' : 'No GPUs yet'}</span>
              </div>
              <div className="metric-tile">
                <span className="metric-label">Site PUE / WUE</span>
                <span className="metric-value tabular">{formatPue(derived.pue)}</span>
                <span className="metric-hint">WUE {derived.wue.toFixed(2)} L/kWh</span>
              </div>
            </div>
            <div className="chip-row hall-chip-row">
              <span className="req-chip">
                <Snowflake size={11} aria-hidden="true" /> {liquidMode}
              </span>
              <span className="req-chip">{coolantTemp}</span>
              <span className="req-chip">{state.globalCards.containment ? 'Containment on' : 'No containment'}</span>
            </div>
          </section>

          {/* Slot grid */}
          <section className="drawer-section">
            <SectionTitle
              hint="Click any bay to inspect its GPUs, add nodes, retrofit or upgrade. Empty bays show a dashed outline."
              right={<span className="count-pill">{occupied}/{totalSlots} online</span>}
            >
              <Grid3X3 size={15} aria-hidden="true" /> Rack bays
            </SectionTitle>
            <div className="slot-grid">
              {racks.map((rack) => {
                const spec = rack.model ? GPU_SPECS[rack.model] : null;
                const rackGpus = spec ? rack.units * spec.gpusPerUnit : 0;
                const busy = (rack.queue?.length ?? 0) > 0;
                const slotAccent = spec?.accent ?? accent;
                return (
                  <button
                    key={rack.id}
                    type="button"
                    className={`slot-chip${spec ? ' is-filled' : ' is-empty'}${busy ? ' is-building' : ''}`}
                    style={{ ['--slot-accent' as string]: slotAccent }}
                    onClick={() => selectRack(rack.id)}
                    title={
                      spec
                        ? `Bay ${rack.slotIndex + 1}: ${spec.displayName} · ${rackGpus} GPUs${busy ? ' · installing' : ''}`
                        : `Bay ${rack.slotIndex + 1}: empty — open to add a rack`
                    }
                    aria-label={spec ? `Bay ${rack.slotIndex + 1}, ${rackGpus} GPUs of ${spec.shortName}` : `Bay ${rack.slotIndex + 1}, empty`}
                  >
                    <span className="slot-number">{rack.slotIndex + 1}</span>
                    {spec ? (
                      <>
                        <span className="slot-model">{spec.shortName}</span>
                        <span className="slot-detail">{rackGpus} GPU{rackGpus === 1 ? '' : 's'}</span>
                        <span className="slot-led" aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        <span className="slot-plus" aria-hidden="true">
                          +
                        </span>
                        <span className="slot-detail">Empty</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
            {racks.length === 0 ? <EmptyNote>Rack slots will appear here once the hall is initialised.</EmptyNote> : null}
          </section>

          {/* Fill picker */}
          {openRacks.length > 0 ? (
            <section className="drawer-section">
              <SectionTitle hint="Pick one platform for every open bay in this hall. Each bay installs in parallel with its own timer.">
                Fill {openRacks.length} empty {openRacks.length === 1 ? 'bay' : 'bays'}
              </SectionTitle>

              <div className="model-picker" role="group" aria-label="Choose a GPU platform to fill empty bays">
                {GPU_ORDER.map((id) => {
                  const m = GPU_SPECS[id];
                  const isSelected = selectedModel === id;
                  const isUnlocked = isModelUnlocked(state, id).unlocked;
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`model-pill${isSelected ? ' is-selected' : ''}`}
                      style={{ ['--model-accent' as string]: m.accent, ['--model-soft' as string]: m.accentSoft }}
                      onClick={() => setSelectedModel(id)}
                      aria-pressed={isSelected}
                      title={m.displayName}
                    >
                      <span className="accent-dot" style={{ background: m.accent }} aria-hidden="true" />
                      <span className="model-pill-text">
                        <strong>{m.shortName}</strong>
                        <small>{m.kind === 'node' ? '8-GPU node' : '72-GPU NVL72'}</small>
                      </span>
                      {!isUnlocked ? <Lock size={11} className="model-pill-lock" aria-hidden="true" /> : null}
                    </button>
                  );
                })}
              </div>

              <div className="bulk-summary" style={{ borderColor: `${selectedSpec.accent}55` }}>
                <div className="bulk-summary-head">
                  <div>
                    <h4>
                      <span className="accent-dot" style={{ background: selectedSpec.accent }} aria-hidden="true" />
                      {selectedSpec.displayName}
                    </h4>
                    <p>
                      {selectedSpec.kind === 'node'
                        ? 'Installs one 8-GPU node per empty bay. Add more nodes inside each bay later.'
                        : 'Installs one complete 72-GPU NVL72 system per empty bay.'}{' '}
                      {selectedSpec.coolingNote ? `${selectedSpec.coolingNote}.` : ''}
                    </p>
                  </div>
                  <span className="rank-badge" style={{ background: selectedSpec.accent }}>
                    Rank {selectedSpec.rank}
                  </span>
                </div>

                <div className="bulk-stats">
                  <div>
                    <span>Bays queued</span>
                    <strong className="tabular">{bulkQuote.racks.length || openRacks.length}</strong>
                  </div>
                  <div>
                    <span>New GPUs</span>
                    <strong className="tabular">+{formatNumber(bulkQuote.newGpus)}</strong>
                  </div>
                  <div>
                    <span>New IT load</span>
                    <strong className="tabular">+{formatKW(bulkQuote.newItKW)}</strong>
                  </div>
                  <div>
                    <span>Total cost</span>
                    <strong className="tabular">{formatMoney(bulkQuote.cost)}</strong>
                  </div>
                </div>

                {bulkQuote.isRackScale ? (
                  <div className="bulk-load-note">
                    <span>Per bay: 72 GPUs · {formatKW(selectedSpec.kwPerFullRack)} · {selectedSpec.memoryGB} GB/GPU</span>
                    <span>Fabric: {selectedSpec.fabricPortsPerGpu} ports per GPU</span>
                  </div>
                ) : (
                  <div className="bulk-load-note">
                    <span>Per bay: 8 GPUs · {formatKW(selectedSpec.kwPerUnit)} · {selectedSpec.memoryGB} GB/GPU</span>
                    <span>Add up to 3 more nodes per bay after install</span>
                  </div>
                )}

                {bulkHint ? (
                  <p className={`bulk-hint ${!bulkDisabled ? 'is-warn' : ''}`}>
                    {bulkDisabled ? <Lock size={12} aria-hidden="true" /> : <Info size={12} aria-hidden="true" />} {bulkHint}
                  </p>
                ) : null}

                <button
                  type="button"
                  className="btn btn-primary btn-md btn-block"
                  disabled={bulkDisabled}
                  onClick={handleBulkFill}
                >
                  {bulkShort > 0 && unlockReasons.length === 0 && openReasons.length === 0 && bulkQuote.racks.length > 0 ? (
                    `Need ${formatMoney(bulkShort)} more`
                  ) : openReasons.length > 0 || unlockReasons.length > 0 ? (
                    <>
                      <Lock size={14} aria-hidden="true" /> Unavailable for this hall
                    </>
                  ) : (
                    <>
                      <Layers size={14} aria-hidden="true" /> Fill {bulkQuote.racks.length || openRacks.length} bays with {selectedSpec.shortName} · {formatMoney(bulkQuote.cost)}
                    </>
                  )}
                </button>
                {!openReasons.some((r) => /fabric/i.test(r)) ? (
                  <p className="inline-hint">Fabric check at full fill: {derived.fabric.demandPorts.toLocaleString('en-US')} ports needed vs {derived.fabric.usablePorts.toLocaleString('en-US')} built. Watch the Operations alert if this pushes the site over a limit.</p>
                ) : null}
              </div>
            </section>
          ) : emptyRacks.length > 0 ? (
            <EmptyNote>
              <Clock3 size={14} aria-hidden="true" /> {emptyRacks.length} open {emptyRacks.length === 1 ? 'bay is' : 'bays are'} installing now. The fill picker returns when the queue clears.
            </EmptyNote>
          ) : (
            <EmptyNote>
              <Check size={14} aria-hidden="true" /> Every bay in {def.shortName} is occupied. Click a bay to add nodes, retrofit or upgrade.
            </EmptyNote>
          )}

          <GlobalCoolingCards hint="Applies to every hall. Warm-water DLC and containment change PUE, WUE and which GPUs fit." />

          <details className="fold-card" open={showNotes} onToggle={(e) => setShowNotes((e.currentTarget as HTMLDetailsElement).open)}>
            <summary>
              <Info size={15} aria-hidden="true" /> About {def.name}
            </summary>
            <div className="info-card">
              {paragraphsOf(def.realWorld).map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            {def.whyItMatters ? (
              <div className="why-card" style={{ borderColor: `${accent}55`, background: `${accent}12` }}>
                <div className="why-title">
                  <Sparkles size={15} aria-hidden="true" /> Why it matters here
                </div>
                <p>{def.whyItMatters}</p>
              </div>
            ) : null}
          </details>

          <div className="drawer-footer-links">
            {onOpenPanel ? (
              <>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onOpenPanel('operations')}>
                  <ArrowUpRight size={14} aria-hidden="true" /> Site limits
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onOpenPanel('field-guide')}>
                  <BookOpen size={14} aria-hidden="true" /> Field Guide
                </button>
              </>
            ) : null}
          </div>
        </>
      )}
    </DrawerFrame>
  );
}
