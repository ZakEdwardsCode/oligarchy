import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Flag,
  Landmark,
  Leaf,
  Lock,
  Rocket,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import { useGame } from '../../game/store';
import { STAGES } from '../../game/catalog';
import {
  clamp01,
  cx,
  formatMoney,
  formatMoneyExact,
  formatNumber,
} from '../../game/format';
import type { StageDef } from '../../game/types';
import { Chip, ProgressBar, Sheet, ratio, type Tone } from './shared';

const STAGE_COLORS: Array<{ accent: string; soft: string; ink: string; tone: Tone }> = [
  { accent: '#FFC13B', soft: '#FFF3D6', ink: '#8A5A00', tone: 'gold' },
  { accent: '#FF8B3D', soft: '#FFE9DB', ink: '#8E4416', tone: 'coral' },
  { accent: '#2EC4B6', soft: '#DDF7F3', ink: '#0E635B', tone: 'mint' },
  { accent: '#3F8CFF', soft: '#E1EDFF', ink: '#1C4D9E', tone: 'blue' },
  { accent: '#8B6CFF', soft: '#ECE6FF', ink: '#46309E', tone: 'violet' },
  { accent: '#5B6CFF', soft: '#E4E8FF', ink: '#2E3B9E', tone: 'indigo' },
  { accent: '#F5A524', soft: '#FFF0D2', ink: '#815106', tone: 'gold' },
];

function stageColor(index: number) {
  return STAGE_COLORS[Math.max(0, Math.min(STAGE_COLORS.length - 1, index))];
}

function stageIcon(index: number, size = 20): ReactNode {
  switch (index) {
    case 0:
      return <Rocket size={size} />;
    case 1:
      return <Zap size={size} />;
    case 2:
      return <ShieldCheck size={size} />;
    case 3:
      return <TrendingUp size={size} />;
    case 4:
      return <Landmark size={size} />;
    case 5:
      return <Award size={size} />;
    default:
      return <Trophy size={size} />;
  }
}

function StatusDot({ state }: { state: 'done' | 'current' | 'locked' }) {
  if (state === 'done') {
    return (
      <span className="og-stage-dot is-done" aria-label="Completed">
        <Check size={13} strokeWidth={3} />
      </span>
    );
  }
  if (state === 'current') {
    return (
      <span className="og-stage-dot is-current" aria-label="Current stage">
        <span />
      </span>
    );
  }
  return (
    <span className="og-stage-dot is-locked" aria-label="Locked">
      <Lock size={12} />
    </span>
  );
}

function requirementBar(item: { id: string; label: string; have: number; need: number; ok: boolean; display: string }): number {
  if (item.ok) return 1;
  const lowerIsBetter = /pue|wue/i.test(`${item.id} ${item.label}`);
  if (lowerIsBetter) {
    if (!Number.isFinite(item.have) || item.have <= 0) return 0;
    return clamp01(ratio(item.need, item.have));
  }
  return clamp01(ratio(item.have, item.need));
}

function previewRequirement(stage: StageDef): Array<{ label: string; detail: string }> {
  return stage.requirements.map((req) => {
    switch (req.kind) {
      case 'itMW':
        return { label: req.label, detail: `${req.target} MW IT` };
      case 'gpus':
        return { label: req.label, detail: `${formatNumber(req.target)} GPUs` };
      case 'pueMax':
        return { label: req.label, detail: `PUE ≤ ${req.target.toFixed(2)}` };
      case 'wueMax':
        return { label: req.label, detail: `WUE ≤ ${req.target.toFixed(2)}` };
      case 'reputation':
        return { label: req.label, detail: `Reputation ≥ ${req.target}` };
      case 'slaMonths':
        return { label: req.label, detail: `${req.target} months at target SLA` };
      default:
        return { label: req.label, detail: 'Reach the target to tick this off' };
    }
  });
}

export function StagePanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, derived } = useGame();
  const [viewIndex, setViewIndex] = useState<number | null>(null);

  const currentIndex = Math.min(state.stage, STAGES.length - 1);
  const finaleDone = state.flags.finaleDone || (state.stage >= STAGES.length - 1 && state.flags.finaleDone);
  const viewingIndex = Math.max(0, Math.min(STAGES.length - 1, viewIndex ?? currentIndex));
  const stage = STAGES[viewingIndex] ?? STAGES[STAGES.length - 1];
  const isCurrent = viewingIndex === currentIndex;
  const isFuture = viewingIndex > currentIndex;
  const isPast = viewingIndex < currentIndex || (isCurrent && finaleDone);
  const colors = stageColor(viewingIndex);

  useEffect(() => {
    if (!open) setViewIndex(null);
  }, [open]);

  const progress = derived.stageProgress;
  const liveRequirements = isCurrent && !finaleDone ? progress : [];
  const totalChecks = liveRequirements.length > 0 ? liveRequirements.length : stage.requirements.length;
  const doneChecks = isCurrent && !finaleDone
    ? liveRequirements.filter((item) => item.ok).length
    : isPast
      ? totalChecks
      : 0;
  const pct = totalChecks > 0 ? doneChecks / totalChecks : 0;

  const occupiedSlots = useMemo(
    () => Object.values(state.racks).filter((rack) => rack.model !== null && rack.units > 0).length,
    [state.racks],
  );

  const ongoingGoals = useMemo(
    () => [
      {
        label: 'Drive PUE to 1.08 or lower',
        value: derived.pue.toFixed(2),
        target: '≤ 1.08',
        ok: derived.pue <= 1.08,
        icon: <Zap size={15} />,
        hint: 'Finish efficiency upgrades, 800 VDC and heat reuse.',
      },
      {
        label: 'Cut water intensity to 0.16 L/kWh or lower',
        value: derived.wue.toFixed(2),
        target: '≤ 0.16 L/kWh',
        ok: derived.wue <= 0.16,
        icon: <Leaf size={15} />,
        hint: 'Fluid coolers plus advanced water recycling do the heavy lifting.',
      },
      {
        label: 'Reach 100 reputation',
        value: `${Math.round(state.reputation)} / 100`,
        target: '100',
        ok: state.reputation >= 100,
        icon: <Star size={15} />,
        hint: 'Complete contracts, certify the campus and support the community.',
      },
      {
        label: 'Fill all 160 rack slots',
        value: `${occupiedSlots} / 160`,
        target: '160 slots',
        ok: occupiedSlots >= 160,
        icon: <Flag size={15} />,
        hint: 'Every hall from Pilot to Sovereign filled with live compute.',
      },
    ],
    [derived.pue, derived.wue, state.reputation, occupiedSlots],
  );
  const goalsDone = ongoingGoals.filter((goal) => goal.ok).length;

  const nextStage = viewingIndex < STAGES.length - 1 ? STAGES[viewingIndex + 1] : null;
  const previewItems = useMemo(() => previewRequirement(stage), [stage]);
  const timeline = STAGES.map((item, index) => {
    const done = index < currentIndex || (index === currentIndex && finaleDone);
    const current = index === currentIndex && !finaleDone;
    return { item, index, status: done ? ('done' as const) : current ? ('current' as const) : ('locked' as const) };
  });

  const statusEyebrow = isFuture
    ? 'Upcoming chapter'
    : isPast
      ? finaleDone && viewingIndex === STAGES.length - 1
        ? 'Finale complete'
        : 'Chapter complete'
      : 'Current chapter';

  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="lg"
      eyebrow="Build roadmap"
      title="Stages & milestones"
      subtitle="Each milestone mirrors a real growth gate for a data-center operator."
      icon={<Flag size={21} />}
    >
      <div className="og-stage">
        {/* Stage hero */}
        <section
          className="og-stage-hero"
          style={{
            ['--stage-accent' as string]: colors.accent,
            ['--stage-soft' as string]: colors.soft,
            ['--stage-ink' as string]: colors.ink,
          }}
        >
          <div className="og-stage-hero-deco" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <div className="og-stage-hero-main">
            <div className="og-stage-hero-eyebrow">
              <span className="og-stage-hero-icon">{stageIcon(viewingIndex, 18)}</span>
              <span>{statusEyebrow}</span>
              <span className="og-stage-hero-sep">·</span>
              <span>Stage {viewingIndex + 1} of {STAGES.length}</span>
            </div>
            <h3 className="og-stage-hero-name">{stage.name}</h3>
            <p className="og-stage-hero-tagline">{stage.tagline}</p>
            <p className="og-stage-hero-desc">{stage.description}</p>
            <div className="og-stage-hero-chips">
              {stage.grant > 0 ? (
                <Chip tone={colors.tone} icon={<Sparkles size={12} />}>Grant {formatMoney(stage.grant)} on completion</Chip>
              ) : (
                <Chip tone="gold" icon={<Trophy size={12} />}>Endgame badge · endless optimisation</Chip>
              )}
              {finaleDone && viewingIndex === STAGES.length - 1 ? <Chip tone="mint" icon={<CheckCircle2 size={12} />}>Completed</Chip> : null}
              {isFuture ? <Chip tone="neutral" icon={<Lock size={12} />}>Preview</Chip> : null}
            </div>
          </div>
          <div className="og-stage-ring-wrap" aria-label={`${doneChecks} of ${totalChecks} requirements complete`}>
            <div
              className="og-stage-ring"
              style={{ background: `conic-gradient(${colors.accent} ${Math.round(pct * 360)}deg, rgba(255,255,255,.55) 0deg)` }}
            >
              <div className="og-stage-ring-inner">
                <strong>{doneChecks}<span>/{totalChecks}</span></strong>
                <small>{isFuture ? 'locked' : isCurrent && !finaleDone ? 'checks done' : 'complete'}</small>
              </div>
            </div>
          </div>
        </section>

        {/* Checklist */}
        <section className="og-stage-section">
          <div className="og-section-heading">
            <div>
              <h3>{isFuture ? 'What this stage will require' : isPast ? 'Requirements completed' : 'Requirements'}</h3>
              <p>
                {isFuture
                  ? 'Reach the current milestone and this chapter opens automatically.'
                  : isPast
                    ? 'This chapter is closed. You can still revisit its systems and optimise them.'
                    : 'The next chapter begins the moment every check below turns green.'}
              </p>
            </div>
            {isCurrent && !finaleDone ? <Chip tone={pct >= 1 ? 'mint' : 'blue'}>{Math.round(pct * 100)}% ready</Chip> : null}
          </div>

          {isCurrent && !finaleDone && liveRequirements.length > 0 ? (
            <div className="og-stage-checklist">
              {liveRequirements.map((item) => {
                const bar = requirementBar(item);
                return (
                  <div key={item.id} className={cx('og-check-row', item.ok && 'is-ok')}>
                    <span className={cx('og-check-icon', item.ok ? 'is-ok' : 'is-pending')}>
                      {item.ok ? <Check size={15} strokeWidth={3} /> : <Circle size={15} />}
                    </span>
                    <div className="og-check-copy">
                      <div className="og-check-top">
                        <strong>{item.label}</strong>
                        <span className={cx('og-check-value', item.ok && 'is-ok')}>{item.display || (item.ok ? 'Complete' : 'In progress')}</span>
                      </div>
                      <ProgressBar value={bar} tone={item.ok ? 'mint' : 'blue'} thin label={item.label} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="og-stage-checklist">
              {previewItems.map((item, index) => (
                <div key={`${item.label}-${index}`} className={cx('og-check-row', isPast && 'is-ok')}>
                  <span className={cx('og-check-icon', isPast ? 'is-ok' : 'is-locked')}>
                    {isPast ? <Check size={15} strokeWidth={3} /> : <Lock size={14} />}
                  </span>
                  <div className="og-check-copy">
                    <div className="og-check-top">
                      <strong>{item.label}</strong>
                      <span className={cx('og-check-value', isPast && 'is-ok')}>{isPast ? 'Complete' : item.detail}</span>
                    </div>
                  </div>
                </div>
              ))}
              {stage.requirements.length === 0 ? (
                <div className="og-stage-no-req">This chapter has no hard checklist — keep building and optimising.</div>
              ) : null}
            </div>
          )}
        </section>

        {/* Grant + learn */}
        <div className="og-stage-two">
          <section className="og-stage-grant" style={{ ['--stage-accent' as string]: colors.accent }}>
            <div className="og-stage-grant-icon">{stage.grant > 0 ? <Sparkles size={19} /> : <Trophy size={19} />}</div>
            <div>
              <div className="og-stage-grant-label">{stage.grant > 0 ? 'Financing grant' : 'Endgame reward'}</div>
              <div className="og-stage-grant-value">{stage.grant > 0 ? formatMoneyExact(stage.grant) : 'Oligarchy status'}</div>
              <p>
                {stage.grant > 0
                  ? 'Paid into your cash balance automatically when the stage completes. No claim step, no expiration.'
                  : 'The badge is permanent. Ongoing optimisation goals below keep the long game going.'}
              </p>
            </div>
          </section>
          <section className="og-stage-learn">
            <div className="og-stage-learn-head">
              <span className="og-stage-learn-icon"><BookOpen size={17} /></span>
              <div>
                <div className="og-stage-learn-label">Why this milestone is real</div>
                <strong>What operators actually face</strong>
              </div>
            </div>
            <p>{stage.learnFact}</p>
          </section>
        </div>

        {/* Unlocks */}
        {stage.unlocks.length > 0 ? (
          <section className="og-stage-section">
            <div className="og-section-heading">
              <div>
                <h3>{isPast ? 'What this chapter opened up' : 'What this stage unlocks'}</h3>
                <p>Upgrades, equipment, models and customers become available when the stage begins.</p>
              </div>
            </div>
            <div className="og-stage-unlocks">
              {stage.unlocks.map((unlock) => (
                <Chip key={unlock} tone="neutral" icon={<Sparkles size={11} />}>{unlock}</Chip>
              ))}
            </div>
          </section>
        ) : null}

        {/* Finale ongoing goals */}
        {isCurrent && finaleDone && viewingIndex === STAGES.length - 1 ? (
          <section className="og-stage-section og-stage-ongoing">
            <div className="og-section-heading">
              <div>
                <h3>Ongoing optimisation</h3>
                <p>No new currency. Just the real work of running a 30 MW campus better than anyone else.</p>
              </div>
              <Chip tone={goalsDone === ongoingGoals.length ? 'gold' : 'violet'} icon={<Trophy size={12} />}>
                {goalsDone} / {ongoingGoals.length} mastered
              </Chip>
            </div>
            <div className="og-ongoing-list">
              {ongoingGoals.map((goal) => (
                <div key={goal.label} className={cx('og-ongoing-row', goal.ok && 'is-ok')}>
                  <span className={cx('og-ongoing-icon', goal.ok ? 'is-ok' : '')}>{goal.ok ? <Check size={15} strokeWidth={3} /> : goal.icon}</span>
                  <div className="og-ongoing-copy">
                    <strong>{goal.label}</strong>
                    <span>{goal.hint}</span>
                  </div>
                  <div className="og-ongoing-value">
                    <span>{goal.value}</span>
                    <small>{goal.ok ? 'Mastered' : `target ${goal.target}`}</small>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* Next up */}
        {isCurrent && !finaleDone && nextStage ? (
          <button type="button" className="og-stage-next" onClick={() => setViewIndex(viewingIndex + 1)}>
            <span className="og-stage-next-icon">{stageIcon(viewingIndex + 1, 18)}</span>
            <span className="og-stage-next-copy">
              <small>Next chapter</small>
              <strong>{nextStage.name}</strong>
              <span>{nextStage.tagline}</span>
            </span>
            <span className="og-stage-next-go">
              Preview <ArrowRight size={15} />
            </span>
          </button>
        ) : null}

        {/* Timeline */}
        <section className="og-stage-section">
          <div className="og-section-heading">
            <div>
              <h3>The full roadmap</h3>
              <p>From one rack in a pilot hall to the region’s AI engine. Select any chapter to preview it.</p>
            </div>
          </div>
          <div className="og-stage-timeline">
            {timeline.map(({ item, index, status }) => {
              const itemColors = stageColor(index);
              const selected = viewingIndex === index;
              return (
                <button
                  key={item.index}
                  type="button"
                  className={cx('og-timeline-row', `is-${status}`, selected && 'is-selected')}
                  onClick={() => setViewIndex(index)}
                  aria-current={selected ? 'true' : undefined}
                  style={{ ['--stage-accent' as string]: itemColors.accent, ['--stage-soft' as string]: itemColors.soft }}
                >
                  <StatusDot state={status} />
                  <span className="og-timeline-num">{index + 1}</span>
                  <span className="og-timeline-icon">{stageIcon(index, 17)}</span>
                  <span className="og-timeline-copy">
                    <strong>{item.name}</strong>
                    <span>{item.tagline}</span>
                  </span>
                  <span className="og-timeline-right">
                    {item.grant > 0 ? <span className="og-timeline-grant">{formatMoney(item.grant)}</span> : null}
                    <span className={cx('og-timeline-status', `is-${status}`)}>
                      {status === 'done' ? 'Complete' : status === 'current' ? 'In progress' : index === STAGES.length - 1 ? 'Finale' : 'Locked'}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <div className="og-stage-footnote">
          <Clock size={14} />
          <span>One simulated month is 10 seconds at 1× speed. Construction and audit timers run on the same clock, so 4× speed moves everything faster.</span>
        </div>
      </div>
    </Sheet>
  );
}

export default StagePanel;
