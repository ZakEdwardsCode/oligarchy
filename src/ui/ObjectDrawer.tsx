import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Clock3,
  ExternalLink,
  Info,
  Lock,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useGame } from '../game/store';
import { OBJECT_BY_ID } from '../game/catalog';
import { CERT_DEFS, UPGRADE_TREES } from '../game/upgrades';
import { canStartObjectUpgrade } from '../game/engine';
import { formatMoney, formatTimer } from '../game/format';
import type { ObjectId, UpgradeTierDef } from '../game/types';
import {
  DrawerFrame,
  EmptyNote,
  ObjectIcon,
  ProgressBar,
  SectionTitle,
  StatusPill,
  ZONE_META,
  getObjectStatus,
  type PanelId,
} from './uiUtils';
import { getObjectMetrics } from './metrics';
import { GlobalCoolingCards } from './GlobalCoolingCards';

const COOLING_RELATED = new Set<ObjectId>([
  'thermal-plant',
  'cooling-towers',
  'fluid-coolers',
  'cdu-plant',
  'thermal-store',
  'water-main',
  'water-storage',
  'water-treatment',
  'heat-reuse',
]);

function paragraphsOf(text: string): string[] {
  return text
    .split(/\n{2,}|\r\n\r\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function UpgradeCard({
  tierDef,
  index,
  currentTier,
  built,
  isNext,
  canStart,
  busyObjectBuild,
  buildTargetTier,
  remainingSec,
  totalSec,
  funds,
  accent,
  onBuy,
}: {
  tierDef: UpgradeTierDef;
  index: number;
  currentTier: number;
  built: boolean;
  isNext: boolean;
  canStart: { ok: boolean; reasons: string[] };
  busyObjectBuild: boolean;
  buildTargetTier?: number;
  remainingSec?: number;
  totalSec?: number;
  funds: number;
  accent: string;
  onBuy: () => void;
}) {
  const installed = built && currentTier >= tierDef.tier;
  const building = busyObjectBuild && buildTargetTier === tierDef.tier;
  const future = !installed && !isNext && !building && tierDef.tier > currentTier + 1;
  const short = Math.max(0, tierDef.cost - funds);
  const pct = totalSec && totalSec > 0 ? 1 - (remainingSec ?? 0) / totalSec : 0;
  const prereqs = [...(tierDef.requires ?? [])];
  if (tierDef.requiresStage !== undefined) {
    const stageChip = `Stage ${tierDef.requiresStage + 1}+`;
    if (!prereqs.some((r) => r.toLowerCase().includes('stage'))) prereqs.unshift(stageChip);
  }
  const buyDisabled = !canStart.ok || short > 0 || busyObjectBuild;

  return (
    <article
      className={[
        'upgrade-card',
        installed ? 'is-installed' : '',
        building ? 'is-building' : '',
        isNext && !building ? 'is-next' : '',
        future ? 'is-future' : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="upgrade-head">
        <div className="upgrade-head-left">
          <span className="tier-tag" style={{ background: `${accent}1f`, color: '#5c4505' }}>
            L{tierDef.tier}
          </span>
          <div>
            <h4 className="upgrade-name">{tierDef.name}</h4>
            <p className="upgrade-capacity">{tierDef.capacity}</p>
          </div>
        </div>
        <div className="upgrade-head-right">
          {installed ? (
            <span className="mini-chip chip-online">
              <Check size={12} aria-hidden="true" /> Installed
            </span>
          ) : (
            <>
              <span className="upgrade-cost tabular">{formatMoney(tierDef.cost)}</span>
              <span className="upgrade-time">
                <Clock3 size={11} aria-hidden="true" /> {formatTimer(tierDef.durationSec)}
              </span>
            </>
          )}
        </div>
      </div>

      {!installed ? (
        <>
          {!future ? <p className="upgrade-desc">{tierDef.description}</p> : null}
          <p className="upgrade-tradeoff">
            <Sparkles size={13} aria-hidden="true" /> {tierDef.tradeoff}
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

          {building ? (
            <div className="build-progress">
              <div className="build-progress-row">
                <span>Under construction</span>
                <span className="tabular">{formatTimer(remainingSec ?? 0)} left</span>
              </div>
              <ProgressBar value={pct} accent={accent} label={`${tierDef.name} build progress`} />
            </div>
          ) : null}

          {!building ? (
            <div className="upgrade-actions">
              {isNext ? (
                <>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={buyDisabled}
                    onClick={onBuy}
                    title={
                      future
                        ? 'Upgrade earlier tiers first'
                        : !canStart.ok
                          ? canStart.reasons.join(' · ')
                          : short > 0
                            ? `Need ${formatMoney(short, { compact: false })} more`
                            : undefined
                    }
                  >
                    {short > 0 ? (
                      `Need ${formatMoney(short)} more`
                    ) : !canStart.ok ? (
                      <>
                        <Lock size={13} aria-hidden="true" /> Requirements unmet
                      </>
                    ) : (
                      <>
                        <Wrench size={13} aria-hidden="true" /> {built || currentTier > 0 ? 'Upgrade' : 'Build'} · {formatMoney(tierDef.cost)}
                      </>
                    )}
                  </button>
                  {!canStart.ok && canStart.reasons.length > 0 ? (
                    <p className="inline-hint">{canStart.reasons.slice(0, 3).join(' · ')}</p>
                  ) : null}
                </>
              ) : (
                <span className="future-label">
                  <Lock size={12} aria-hidden="true" /> {future ? `Unlocks after Tier ${tierDef.tier - 1}` : 'Queued behind current project'}
                </span>
              )}
            </div>
          ) : null}
        </>
      ) : null}

      {index === 0 && installed && built && currentTier === 0 ? null : null}
    </article>
  );
}

export function ObjectDrawer({
  objectId,
  onClose,
  onOpenPanel,
}: {
  objectId: ObjectId;
  onClose: () => void;
  onOpenPanel?: (panel: PanelId) => void;
}) {
  const { state, derived, buyObjectUpgrade } = useGame();
  const [error, setError] = useState<string | null>(null);
  const [showAllSources, setShowAllSources] = useState(false);

  useEffect(() => {
    setError(null);
    setShowAllSources(false);
  }, [objectId]);

  const def = OBJECT_BY_ID[objectId];
  if (!def) return null;

  const objState = state.objects[objectId];
  const built = Boolean(objState?.built);
  const tier = objState?.tier ?? 0;
  const build = objState?.build;
  const zone = ZONE_META[def.zone] ?? ZONE_META.operations;
  const accent = def.accent || zone.color;
  const status = getObjectStatus(state, derived, objectId);
  const metrics = getObjectMetrics(objectId, state, derived);
  const tree = UPGRADE_TREES[objectId];
  const tiers = tree?.tiers ?? [];
  const canStart = canStartObjectUpgrade(state, objectId);
  const hasBuild = Boolean(build);
  const buildPct = build && build.totalSec > 0 ? 1 - build.remainingSec / build.totalSec : 0;
  const sources = showAllSources ? def.sources : def.sources.slice(0, 3);
  const worldParas = paragraphsOf(def.realWorld ?? '');
  const stageLocked = !built && state.stage < def.stage;

  const handleBuy = () => {
    setError(null);
    const res = buyObjectUpgrade(objectId);
    if (!res.ok) setError(res.error ?? 'This upgrade cannot start yet.');
  };

  return (
    <DrawerFrame
      onClose={onClose}
      accent={accent}
      icon={<ObjectIcon name={def.icon} size={22} />}
      kicker={
        <>
          <span>{zone.label}</span>
          <span className="kicker-dot" aria-hidden="true">
            ·
          </span>
          <span>{def.category}</span>
        </>
      }
      title={def.name}
      subtitle={def.summary}
      status={<StatusPill {...status} />}
    >
      {/* Live status / construction */}
      {build ? (
        <div className="drawer-banner banner-building">
          <div className="banner-icon">
            <Wrench size={17} aria-hidden="true" />
          </div>
          <div className="banner-body">
            <div className="banner-row">
              <strong>Building: {build.name}</strong>
              <span className="tabular">{formatTimer(build.remainingSec)} left</span>
            </div>
            <ProgressBar value={buildPct} accent={accent} label="Construction progress" />
          </div>
        </div>
      ) : null}

      {!built ? (
        <div className={`drawer-banner ${stageLocked ? 'banner-locked' : 'banner-plan'}`}>
          <div className="banner-icon">
            {stageLocked ? <Lock size={17} aria-hidden="true" /> : <Info size={17} aria-hidden="true" />}
          </div>
          <div className="banner-body">
            <strong>{stageLocked ? `Planned for Stage ${def.stage + 1}` : 'Planned plot · not built yet'}</strong>
            <p>
              {stageLocked
                ? 'Keep growing the campus to unlock this build. The real-world brief below stays available now.'
                : 'Review the equipment, requirements and effects, then start construction from the tiers below.'}
            </p>
          </div>
        </div>
      ) : null}

      {tier === 0 && built ? (
        <div className="drawer-banner banner-base">
          <div className="banner-icon">
            <Check size={16} aria-hidden="true" />
          </div>
          <div className="banner-body">
            <strong>Base system online</strong>
            <p>{def.initiallyBuilt ? 'This capacity was included in your pilot site and is ready to use.' : `${def.shortName} is constructed and connected.`}</p>
          </div>
        </div>
      ) : null}

      {/* At a glance */}
      <section className="drawer-section">
        <SectionTitle hint="Live figures from your campus right now.">At a glance</SectionTitle>
        <div className="metric-grid">
          {metrics.map((m) => (
            <div key={m.label} className="metric-tile">
              <span className="metric-label">{m.label}</span>
              <span className="metric-value tabular">{m.value}</span>
              {m.hint ? <span className="metric-hint">{m.hint}</span> : null}
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="drawer-section">
        <SectionTitle>How it works</SectionTitle>
        <div className="info-card">
          {worldParas.length > 0 ? worldParas.map((p, i) => <p key={i}>{p}</p>) : <p>{def.realWorld}</p>}
        </div>
        {def.whyItMatters ? (
          <div className="why-card" style={{ borderColor: `${accent}55`, background: `${accent}12` }}>
            <div className="why-title">
              <Sparkles size={15} aria-hidden="true" /> Why it matters here
            </div>
            <p>{def.whyItMatters}</p>
          </div>
        ) : null}
      </section>

      {/* Real equipment specs */}
      {def.realSpecs && def.realSpecs.length > 0 ? (
        <section className="drawer-section">
          <SectionTitle hint="Real equipment benchmarks and specifications.">Real equipment</SectionTitle>
          <dl className="spec-grid">
            {def.realSpecs.map((spec, i) => (
              <div key={`${spec.label}-${i}`} className="spec-row">
                <dt>{spec.label}</dt>
                <dd>{spec.value}</dd>
              </div>
            ))}
          </dl>
          {def.sources && def.sources.length > 0 ? (
            <div className="source-list">
              <span className="source-label">Sources</span>
              {sources.map((src) => (
                <a key={src.url} href={src.url} target="_blank" rel="noopener noreferrer" className="source-link">
                  {src.label} <ExternalLink size={11} aria-hidden="true" />
                </a>
              ))}
              {def.sources.length > 3 ? (
                <button type="button" className="link-button" onClick={() => setShowAllSources((v) => !v)}>
                  {showAllSources ? 'Show fewer' : `Show all ${def.sources.length}`}
                </button>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Upgrades */}
      <section className="drawer-section">
        <SectionTitle
          hint={
            tiers.length > 0
              ? 'Each tier changes the real equipment on the map and in your live balance.'
              : undefined
          }
        >
          {built ? 'Upgrades' : 'Plan & Build'}
        </SectionTitle>

        {error ? <p className="inline-error">{error}</p> : null}

        {tiers.length === 0 ? (
          <EmptyNote>
            {def.hall
              ? 'Open this hall from the map to manage its rack slots.'
              : 'This system has no standalone upgrade tiers. Its capacity comes from the base site design.'}
          </EmptyNote>
        ) : (
          <div className="upgrade-list">
            {tiers.map((t, i) => (
              <UpgradeCard
                key={t.tier}
                tierDef={t}
                index={i}
                currentTier={tier}
                built={built}
                isNext={canStart.tier?.tier === t.tier}
                canStart={{ ok: canStart.ok, reasons: canStart.reasons }}
                busyObjectBuild={hasBuild}
                buildTargetTier={build?.targetTier}
                remainingSec={build?.remainingSec}
                totalSec={build?.totalSec}
                funds={state.funds}
                accent={accent}
                onBuy={handleBuy}
              />
            ))}
          </div>
        )}
        {tiers.length > 0 && canStart.tier && !canStart.ok && !hasBuild ? (
          <p className="inline-hint">
            <Lock size={12} aria-hidden="true" /> Next tier needs: {canStart.reasons.join(' · ') || `Stage ${def.stage + 1}`}
          </p>
        ) : null}
        {tiers.length > 0 && !canStart.tier && !hasBuild && tiers.every((t) => built && tier >= t.tier) ? (
          <p className="inline-hint">
            <Check size={12} aria-hidden="true" /> Every upgrade tier for {def.shortName} is installed.
          </p>
        ) : null}
      </section>

      {/* Cooling modes live under cooling-related objects */}
      {COOLING_RELATED.has(objectId) ? (
        <GlobalCoolingCards hint="Campus-wide cooling upgrades that change PUE, WUE and the racks each hall can carry." />
      ) : null}

      {/* Certifications entry point on NOC */}
      {objectId === 'noc-admin' ? (
        <section className="drawer-section">
          <SectionTitle hint="Audited certifications unlock enterprise and sovereign contracts.">
            <ShieldCheck size={15} aria-hidden="true" /> Certifications
          </SectionTitle>
          <div className="mini-list">
            {CERT_DEFS.map((cert) => {
              const owned = Boolean(state.certifications[cert.id]?.owned);
              const job = state.certifications[cert.id]?.job;
              return (
                <div key={cert.id} className="mini-row">
                  <span>{cert.shortName ?? cert.name}</span>
                  {owned ? (
                    <span className="mini-chip chip-online">
                      <Check size={11} aria-hidden="true" /> Certified
                    </span>
                  ) : job ? (
                    <span className="mini-chip chip-building">{formatTimer(job.remainingSec)}</span>
                  ) : (
                    <span className="mini-chip chip-muted">{formatMoney(cert.cost)}</span>
                  )}
                </div>
              );
            })}
          </div>
          {onOpenPanel ? (
            <button type="button" className="btn btn-ghost btn-sm btn-block" onClick={() => onOpenPanel('operations')}>
              Manage certifications in Operations <ArrowUpRight size={14} aria-hidden="true" />
            </button>
          ) : null}
        </section>
      ) : null}

      {/* Footer learning links */}
      <div className="drawer-footer-links">
        {onOpenPanel ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onOpenPanel('field-guide')}>
            <BookOpen size={14} aria-hidden="true" /> Open Field Guide
          </button>
        ) : null}
        {objectId === 'noc-admin' && onOpenPanel ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onOpenPanel('stage')}>
            View stage goals <ArrowUpRight size={14} aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </DrawerFrame>
  );
}
