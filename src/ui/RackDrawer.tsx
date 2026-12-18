import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock3,
  Cpu,
  ExternalLink,
  Info,
  Layers,
  Lock,
  RefreshCw,
  Server,
  ShieldAlert,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react';
import { useGame } from '../game/store';
import { OBJECT_BY_ID } from '../game/catalog';
import { GPU_ORDER, GPU_SPECS } from '../game/gpus';
import { isModelUnlocked, quoteAddNode, quoteRackScale, quoteRetrofit, type RackQuote } from '../game/engine';
import { formatKW, formatMoney, formatTimer } from '../game/format';
import type { GpuModelId, RackActionType, RackState } from '../game/types';
import {
  DrawerFrame,
  EmptyNote,
  ProgressBar,
  SectionTitle,
  StatusPill,
  ZONE_META,
  type ObjectStatusInfo,
  type PanelId,
} from './uiUtils';

const NODE_MODELS = GPU_ORDER.filter((id) => GPU_SPECS[id].kind === 'node');
const RACKS = GPU_ORDER.filter((id) => GPU_SPECS[id].kind === 'rackscale');

function moneyPrecise(value: number): string {
  return '$' + value.toFixed(2);
}

function queuePct(remainingSec: number, totalSec: number): number {
  if (!totalSec || totalSec <= 0) return 0;
  return Math.max(0, Math.min(1, 1 - remainingSec / totalSec));
}

function RackQueue({ rack, accent }: { rack: RackState; accent: string }) {
  if (!rack.queue || rack.queue.length === 0) return null;
  return (
    <section className="drawer-section">
      <SectionTitle hint="Racks install one queued action at a time. Timers scale with game speed and faster loading docks.">
        Install queue
      </SectionTitle>
      <div className="queue-list">
        {rack.queue.map((item, i) => {
          const pct = queuePct(item.remainingSec, item.totalSec);
          return (
            <div key={`${item.action}-${item.targetModel ?? 'x'}-${i}`} className={`queue-item${i === 0 ? ' is-active' : ''}`}>
              <div className="queue-row">
                <span className="queue-label">
                  {item.action === 'retrofit' ? (
                    <RefreshCw size={13} aria-hidden="true" />
                  ) : item.action === 'installRackScale' ? (
                    <Layers size={13} aria-hidden="true" />
                  ) : (
                    <Clock3 size={13} aria-hidden="true" />
                  )}
                  {item.label}
                </span>
                <span className="tabular queue-time">{formatTimer(item.remainingSec)}</span>
              </div>
              <ProgressBar value={pct} accent={accent} label={`${item.label} progress`} />
            </div>
          );
        })}
      </div>
    </section>
  );
}

function QuoteLine({ quote }: { quote: RackQuote }) {
  return (
    <div className="quote-line">
      <span>
        {quote.gpusBefore} → {quote.gpusAfter} GPUs
      </span>
      <span>
        {formatKW(quote.kwBefore)} → {formatKW(quote.kwAfter)}
      </span>
      <span>{formatTimer(quote.durationSec)}</span>
    </div>
  );
}

export function RackDrawer({
  rackId,
  onClose,
  onOpenPanel,
}: {
  rackId: string;
  onClose: () => void;
  onOpenPanel?: (panel: PanelId) => void;
}) {
  const { state, derived, addRackNode, retrofitRack, installRackScale, decommissionRack, selectObject } = useGame();
  const [error, setError] = useState<string | null>(null);
  const [confirmSell, setConfirmSell] = useState(false);

  useEffect(() => {
    setError(null);
    setConfirmSell(false);
  }, [rackId]);

  const rack = state.racks[rackId];
  const hallDef = rack ? OBJECT_BY_ID[rack.hallId] : undefined;

  if (!rack || !hallDef || !hallDef.hall) return null;

  const spec = rack.model ? GPU_SPECS[rack.model] : null;
  const gpus = spec ? rack.units * spec.gpusPerUnit : 0;
  const kw = spec ? rack.units * spec.kwPerUnit : 0;
  const fabricPorts = spec ? gpus * spec.fabricPortsPerGpu : 0;
  const queue = rack.queue ?? [];
  const queueBusy = queue.length > 0;
  const accent = spec?.accent ?? hallDef.accent ?? ZONE_META.compute.color;
  const hall = hallDef.hall;

  const throttled = Boolean(spec && derived.opsFactor < 0.999);
  let status: ObjectStatusInfo;
  if (queueBusy) status = { label: 'Installing', tone: 'building' };
  else if (!spec) status = { label: 'Empty bay', tone: 'planned' };
  else if (throttled) status = { label: 'Site throttled', tone: derived.opsFactor < 0.85 ? 'danger' : 'warning' };
  else status = { label: 'Online', tone: 'online' };

  const handleResult = (res: { ok: boolean; error?: string }) => {
    setError(null);
    if (!res.ok) setError(res.error ?? 'That action cannot start yet.');
  };

  const handleAdd = (model: GpuModelId) => handleResult(addRackNode(rackId, model));
  const handleRetrofit = (model: GpuModelId) => handleResult(retrofitRack(rackId, model));
  const handleRackScale = (model: GpuModelId) => handleResult(installRackScale(rackId, model));
  const handleSell = () => {
    if (!confirmSell) {
      setConfirmSell(true);
      return;
    }
    setConfirmSell(false);
    handleResult(decommissionRack(rackId));
  };

  const addOptions: GpuModelId[] = !spec ? NODE_MODELS : spec.kind === 'node' ? [spec.id] : [];
  const canAddMore = spec ? spec.kind === 'node' && rack.units < spec.unitsPerRack : true;
  const retrofitOptions = spec && spec.kind === 'node' && rack.units > 0 ? NODE_MODELS.filter((m) => m !== spec.id) : [];
  const rackScaleOptions = RACKS.filter((m) => m !== spec?.id);
  const hasInstalledRack = Boolean(spec && rack.units > 0);
  const sitePue = derived.pue.toFixed(2);

  const renderPurchaseButton = (
    quote: RackQuote,
    unlockReasons: string[],
    label: string,
    onClick: () => void,
  ) => {
    const short = Math.max(0, quote.cost - state.funds);
    const blockedByUnlock = unlockReasons.length > 0;
    const fundsShort = short > 0;
    // The engine marks a quote !ok when cash is short; keep that separate from real prerequisites.
    const fundsError = Boolean(quote.error && /^Need \$/.test(quote.error));
    const blockedByQuote = !quote.ok && !(fundsShort && fundsError);
    const disabled = queueBusy || blockedByUnlock || blockedByQuote || fundsShort;
    const hint = queueBusy
      ? 'Wait for the current install queue on this rack to finish.'
      : blockedByUnlock
        ? unlockReasons.join(' · ')
        : blockedByQuote
          ? quote.error ?? 'This option is not available yet.'
          : fundsShort
            ? `Need ${formatMoney(short, { compact: false })} more cash.`
            : quote.warnings.length > 0
              ? quote.warnings.join(' · ')
              : null;
    const buttonLabel = queueBusy
      ? 'Installing…'
      : blockedByUnlock || blockedByQuote
        ? 'Unavailable'
        : fundsShort
          ? `Need ${formatMoney(short)} more`
          : `${label} · ${formatMoney(quote.cost)}`;

    return (
      <div className="gpu-option-actions">
        <button type="button" className="btn btn-primary btn-sm" disabled={disabled} onClick={onClick} title={hint ?? undefined}>
          {buttonLabel}
        </button>
        {disabled && hint ? <span className="inline-hint">{hint}</span> : null}
        {!disabled && hint ? <span className="inline-hint inline-hint-warn">{hint}</span> : null}
        {quote.tradeIn > 0 && !blockedByQuote ? (
          <span className="inline-hint">
            <Sparkles size={11} aria-hidden="true" /> Includes {formatMoney(quote.tradeIn)} trade-in credit
          </span>
        ) : null}
      </div>
    );
  };

  return (
    <DrawerFrame
      onClose={onClose}
      accent={accent}
      icon={spec ? <Server size={22} /> : <Cpu size={22} />}
      kicker={
        <>
          <button
            type="button"
            className="kicker-link"
            onClick={() => selectObject(rack.hallId)}
            title={`Back to ${hallDef.name}`}
          >
            <ArrowLeft size={12} aria-hidden="true" /> {hallDef.name}
          </button>
          <span className="kicker-dot" aria-hidden="true">
            ·
          </span>
          <span>Bay {rack.slotIndex + 1}</span>
        </>
      }
      title={spec ? spec.displayName : 'Empty rack slot'}
      subtitle={
        spec
          ? `${gpus} GPUs · ${formatKW(kw)} nameplate · ${hall.cols} × ${hall.rows} hall layout`
          : `Choose an 8-GPU node rack or a 72-GPU rack-scale system for this bay.`
      }
      status={<StatusPill {...status} />}
    >
      {error ? <p className="inline-error">{error}</p> : null}

      {/* Installed hardware hero */}
      {spec ? (
        <>
          <section className="drawer-section">
            <div
              className="rack-hero"
              style={{
                background: `linear-gradient(135deg, ${spec.accentSoft} 0%, #fcfaf5 58%, ${spec.accent}22 100%)`,
                borderColor: `${spec.accent}55`,
              }}
            >
              <div className="rack-hero-top">
                <div>
                  <span className="eyebrow">{spec.vendor} · {spec.architecture}</span>
                  <h3>{spec.displayName}</h3>
                </div>
                <span className="rank-badge" style={{ background: spec.accent }}>
                  Rank {spec.rank}
                </span>
              </div>
              <div className="rack-stat-strip">
                <div>
                  <span>Installed</span>
                  <strong className="tabular">{gpus} GPUs</strong>
                </div>
                <div>
                  <span>{spec.kind === 'node' ? 'Nodes' : 'System'}</span>
                  <strong className="tabular">
                    {spec.kind === 'node' ? `${rack.units} of ${spec.unitsPerRack}` : '72-GPU NVL72'}
                  </strong>
                </div>
                <div>
                  <span>IT load</span>
                  <strong className="tabular">{formatKW(kw)}</strong>
                </div>
                <div>
                  <span>Fabric ports</span>
                  <strong className="tabular">{fabricPorts}</strong>
                </div>
              </div>
              <div className="rack-accent-bar" aria-hidden="true">
                {Array.from({ length: spec.kind === 'rackscale' ? 18 : 4 }).map((_, i) => (
                  <span
                    key={i}
                    style={{
                      background: i < (spec.kind === 'rackscale' ? 18 : rack.units) ? spec.accent : '#dce7ee',
                      opacity: spec.kind === 'rackscale' && i % 3 === 2 ? 0.55 : 1,
                    }}
                  />
                ))}
              </div>
            </div>

            {throttled ? (
              <div className="drawer-banner banner-warn">
                <div className="banner-icon">
                  <ShieldAlert size={17} aria-hidden="true" />
                </div>
                <div className="banner-body">
                  <strong>Site is limiting this rack to {Math.round(derived.opsFactor * 100)}% output</strong>
                  <p>Power, cooling, water, fabric or staffing is short. Open Operations to find the bottleneck.</p>
                </div>
              </div>
            ) : null}
          </section>

          <RackQueue rack={rack} accent={accent} />

          <section className="drawer-section">
            <SectionTitle hint="Vendor specifications and market context.">GPU field notes</SectionTitle>
            <div className="info-card">
              <p>{spec.description}</p>
            </div>
            <dl className="spec-grid">
              <div className="spec-row">
                <dt>Memory</dt>
                <dd>{spec.memoryGB} GB {spec.memoryType}</dd>
              </div>
              <div className="spec-row">
                <dt>Memory bandwidth</dt>
                <dd>{spec.memoryBandwidthTBs} TB/s</dd>
              </div>
              <div className="spec-row">
                <dt>{spec.kind === 'rackscale' ? 'Rack power (Max-P)' : 'Max GPU power'}</dt>
                <dd>{spec.kind === 'rackscale' ? `${Math.round(spec.maxGpuW / 1000)} kW per rack` : `${spec.maxGpuW} W per GPU`}</dd>
              </div>
              <div className="spec-row">
                <dt>Interconnect</dt>
                <dd>{spec.interconnect}</dd>
              </div>
              <div className="spec-row">
                <dt>Dense compute</dt>
                <dd>{spec.denseCompute}</dd>
              </div>
              <div className="spec-row">
                <dt>Scale-out fabric</dt>
                <dd>{spec.fabricPortsPerGpu} × 400G-class ports per GPU</dd>
              </div>
              <div className="spec-row">
                <dt>Game on-demand rate</dt>
                <dd>{moneyPrecise(spec.baseRatePerGpuHr)} / GPU-hr</dd>
              </div>
              <div className="spec-row">
                <dt>Cooling</dt>
                <dd>{spec.coolingNote}</dd>
              </div>
              <div className="spec-row">
                <dt>Street price context</dt>
                <dd>{spec.streetPrice}</dd>
              </div>
              <div className="spec-row">
                <dt>Rate note</dt>
                <dd>{spec.rateNote}</dd>
              </div>
            </dl>
            <div className="why-card" style={{ borderColor: `${accent}55`, background: `${accent}12` }}>
              <div className="why-title">
                <Info size={15} aria-hidden="true" /> Field note
              </div>
              <p>{spec.fieldNote}</p>
            </div>
            <div className="source-list">
              <span className="source-label">Source</span>
              <a href={spec.sourceUrl} target="_blank" rel="noopener noreferrer" className="source-link">
                {spec.sourceLabel} <ExternalLink size={11} aria-hidden="true" />
              </a>
            </div>
          </section>
        </>
      ) : (
        <>
          <section className="drawer-section">
            <div className="empty-rack-hero">
              <div className="empty-rack-visual" aria-hidden="true">
                <span />
                <span />
                <span />
                <Cpu size={22} />
              </div>
              <div>
                <h3>A ready bay in {hallDef.name}</h3>
                <p>
                  Start with a 42U node rack and add 8-GPU nodes as customers arrive, or install a 72-GPU rack-scale system
                  for maximum density. Every GPU adds power, heat, water and fabric demand to the site.
                </p>
              </div>
            </div>
            <div className="chip-row">
              <span className="req-chip">Site PUE {sitePue}</span>
              <span className="req-chip">{hall.slotCount} bays in {hallDef.shortName}</span>
              <span className="req-chip">Fabric {derived.fabric.limit >= 1 ? 'ready' : 'needs ports'}</span>
            </div>
          </section>
          <RackQueue rack={rack} accent={accent} />
        </>
      )}

      {/* Add node picker */}
      {addOptions.length > 0 ? (
        <section className="drawer-section">
          <SectionTitle
            hint={
              spec
                ? `This 42U rack carries up to ${spec.unitsPerRack} nodes (${spec.gpusPerRack} GPUs). Each node is 8 GPUs.`
                : '42U cabinet. First node includes the $60k cabinet frame; add up to four 8-GPU nodes.'
            }
          >
            {!spec ? 'Start with a node rack' : canAddMore ? 'Add a node' : 'Rack full'}
          </SectionTitle>

          {canAddMore ? (
            <div className="gpu-option-list">
              {addOptions.map((modelId) => {
                const m = GPU_SPECS[modelId];
                const unlocked = isModelUnlocked(state, modelId);
                const quote = quoteAddNode(state, rackId, modelId);
                const unlockReasons = unlocked.unlocked ? [] : unlocked.reasons;
                const isFirst = !spec;
                return (
                  <article key={modelId} className="gpu-option-card" style={{ ['--gpu-accent' as string]: m.accent }}>
                    <div className="gpu-option-head">
                      <div className="gpu-option-title">
                        <span className="accent-dot" style={{ background: m.accent }} aria-hidden="true" />
                        <div>
                          <h4>{m.shortName}</h4>
                          <p>
                            {m.kind === 'node' ? '8-GPU node' : '72-GPU rack-scale'} · {m.memoryGB} GB {m.memoryType} · Rank {m.rank}
                          </p>
                        </div>
                      </div>
                      <span className="gpu-option-price tabular">
                        {formatMoney(isFirst ? m.nodePrice + m.framePrice : m.nodePrice)}
                        {isFirst ? <small> incl. frame</small> : <small> / node</small>}
                      </span>
                    </div>
                    <p className="gpu-option-meta">
                      {m.vendor} {m.architecture} · {m.kind === 'node' ? formatKW(m.kwPerUnit) + ' per node' : formatKW(m.kwPerFullRack)} ·{' '}
                      {moneyPrecise(m.baseRatePerGpuHr)}/GPU-hr
                    </p>
                    <QuoteLine quote={quote} />
                    {renderPurchaseButton(quote, unlockReasons, isFirst ? 'Install rack' : 'Add node', () => handleAdd(modelId))}
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyNote>
              All {spec?.unitsPerRack ?? 4} nodes are installed. Retrofit to a newer GPU or replace this bay with a rack-scale system to grow further.
            </EmptyNote>
          )}
        </section>
      ) : null}

      {/* Retrofit picker */}
      {retrofitOptions.length > 0 ? (
        <section className="drawer-section">
          <SectionTitle hint="Swap all installed nodes to a newer 8-GPU platform. The 25% trade-in credit applies to the old node value.">
            <RefreshCw size={15} aria-hidden="true" /> Retrofit all {rack.units} {rack.units === 1 ? 'node' : 'nodes'}
          </SectionTitle>
          <div className="gpu-option-list">
            {retrofitOptions.map((modelId) => {
              const m = GPU_SPECS[modelId];
              const unlocked = isModelUnlocked(state, modelId);
              const quote = quoteRetrofit(state, rackId, modelId);
              const unlockReasons = unlocked.unlocked ? [] : unlocked.reasons;
              return (
                <article key={modelId} className="gpu-option-card is-compact" style={{ ['--gpu-accent' as string]: m.accent }}>
                  <div className="gpu-option-head">
                    <div className="gpu-option-title">
                      <span className="accent-dot" style={{ background: m.accent }} aria-hidden="true" />
                      <div>
                        <h4>{m.shortName}</h4>
                        <p>
                          {m.memoryGB} GB {m.memoryType} · Rank {m.rank} · {m.denseCompute}
                        </p>
                      </div>
                    </div>
                  </div>
                  <QuoteLine quote={quote} />
                  {renderPurchaseButton(quote, unlockReasons, `Retrofit ${rack.units} ${rack.units === 1 ? 'node' : 'nodes'}`, () => handleRetrofit(modelId))}
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Rack-scale install / upgrade picker */}
      {rackScaleOptions.length > 0 ? (
        <section className="drawer-section">
          <SectionTitle
            hint={
              hasInstalledRack
                ? 'Replace the current bay with a 72-GPU NVL72 system. A 25% trade-in credit offsets the old rack value.'
                : 'One rack-scale system fills the bay with 72 GPUs, 18 compute trays and liquid cooling.'
            }
          >
            <Layers size={15} aria-hidden="true" /> {hasInstalledRack ? 'Upgrade to rack-scale' : 'Or install a rack-scale system'}
          </SectionTitle>
          <div className="gpu-option-list">
            {rackScaleOptions.map((modelId) => {
              const m = GPU_SPECS[modelId];
              const unlocked = isModelUnlocked(state, modelId);
              const quote = quoteRackScale(state, rackId, modelId);
              const unlockReasons = unlocked.unlocked ? [] : unlocked.reasons;
              const label = hasInstalledRack ? 'Replace rack' : 'Install NVL72';
              return (
                <article key={modelId} className="gpu-option-card gpu-option-rackscale" style={{ ['--gpu-accent' as string]: m.accent }}>
                  <div className="gpu-option-head">
                    <div className="gpu-option-title">
                      <span className="accent-dot" style={{ background: m.accent }} aria-hidden="true" />
                      <div>
                        <h4>{m.displayName}</h4>
                        <p>
                          72 GPUs · {formatKW(m.kwPerFullRack)} · {m.memoryGB} GB/GPU · Rank {m.rank}
                        </p>
                      </div>
                    </div>
                    <span className="gpu-option-price tabular">{formatMoney(m.rackPrice ?? 0)}</span>
                  </div>
                  <p className="gpu-option-meta">{m.coolingNote}</p>
                  <QuoteLine quote={quote} />
                  {renderPurchaseButton(quote, unlockReasons, label, () => handleRackScale(modelId))}
                </article>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Decommission */}
      {hasInstalledRack ? (
        <section className="drawer-section">
          <SectionTitle hint="Sell an unreserved rack for 25% of its purchase value. Reserved contract GPUs cannot be removed.">
            <Trash2 size={15} aria-hidden="true" /> Decommission
          </SectionTitle>
          {confirmSell ? (
            <div className="confirm-inline">
              <p>
                Sell this rack's hardware and free bay {rack.slotIndex + 1}? This clears {gpus} GPUs and their power, heat and fabric load.
              </p>
              <div className="confirm-inline-actions">
                <button type="button" className="btn btn-danger btn-sm" onClick={handleSell} disabled={queueBusy}>
                  Confirm decommission
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmSell(false)}>
                  Keep rack
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleSell} disabled={queueBusy}>
              <Trash2 size={13} aria-hidden="true" /> Decommission free rack…
            </button>
          )}
        </section>
      ) : null}

      <div className="drawer-footer-links">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => selectObject(rack.hallId)}>
          <ArrowLeft size={14} aria-hidden="true" /> Back to {hallDef.shortName}
        </button>
        {onOpenPanel ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onOpenPanel('field-guide')}>
            <Info size={14} aria-hidden="true" /> GPU guide
          </button>
        ) : null}
      </div>
    </DrawerFrame>
  );
}
