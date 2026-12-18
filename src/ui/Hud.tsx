import {
  Activity,
  BookOpen,
  ChevronRight,
  Coins,
  FileText,
  Pause,
  Play,
  Settings2,
  Target,
  TrendingDown,
  TrendingUp,
  Waypoints,
} from 'lucide-react';
import { useGame } from '../game/store';
import { STAGES } from '../game/catalog';
import { getNextObjective } from '../game/engine';
import { formatMoney, formatMoneyExact, formatMonthLabel } from '../game/format';
import type { ObjectId } from '../game/types';
import type { PanelId } from './uiUtils';

export function HexMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" className="hex-mark">
      <path d="M16 2.8 27.4 9.4v13.2L16 29.2 4.6 22.6V9.4L16 2.8Z" fill="#FFC83D" />
      <path d="M16 7.2 23.6 11.6v8.8L16 24.8 8.4 20.4v-8.8L16 7.2Z" fill="#FFF7E3" />
      <path d="M16 11.6 19.8 13.8v4.4L16 20.4l-3.8-2.2v-4.4L16 11.6Z" fill="#FF9F2E" />
    </svg>
  );
}

export function TopBar({
  onOpenStage,
  onOpenMenu,
}: {
  onOpenStage: () => void;
  onOpenMenu: () => void;
}) {
  const { state, derived, profile, setSpeed, togglePause } = useGame();
  const stageDef = STAGES[Math.min(state.stage, STAGES.length - 1)];
  const paused = state.paused || state.speed === 0;
  const net = derived.monthly?.net ?? 0;
  const netLabel = `Monthly net ${formatMoney(net, { sign: true })} · Revenue ${formatMoney(derived.monthly?.revenue ?? 0)} · Opex ${formatMoney(derived.monthly?.opex ?? 0)}`;
  const initial = (profile?.displayName || 'F').trim().charAt(0).toUpperCase() || 'F';
  const accent = profile?.accentColor || '#FFC83D';

  const chooseSpeed = (speed: 1 | 2 | 4) => {
    setSpeed(speed);
  };

  return (
    <header className="top-bar">
      <div className="top-left">
        <div className="brand" aria-label="Oligarchy">
          <HexMark size={22} />
          <span className="brand-word">OLIGARCHY</span>
        </div>
        <button
          type="button"
          className="stage-chip"
          onClick={onOpenStage}
          title={`${formatMonthLabel(state.calendar.year, state.calendar.month)} · Open the stage roadmap`}
          aria-label={`Stage ${state.stage + 1}: ${stageDef?.name ?? 'Pilot'}. Open stage roadmap.`}
        >
          <span className="stage-chip-dot" aria-hidden="true" />
          <span className="stage-chip-text">
            Stage {state.stage + 1} <span className="stage-chip-sep">·</span> {stageDef?.name ?? 'Pilot'}
          </span>
        </button>
      </div>

      <div className="top-right">
        <div
          className="money-pill"
          role="status"
          aria-label={`Available funds ${formatMoneyExact(state.funds)}. ${netLabel}.`}
          title={`${netLabel}\nCash ${formatMoneyExact(state.funds)}`}
        >
          <span className="money-icon" aria-hidden="true">
            <Coins size={15} strokeWidth={2.1} />
          </span>
          <span className="money-value tabular">{formatMoney(state.funds)}</span>
          <span className={`money-trend ${net >= 0 ? 'is-up' : 'is-down'}`} aria-hidden="true">
            {net >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
          </span>
        </div>

        <div className="speed-control" role="group" aria-label="Simulation speed">
          <button
            type="button"
            className={`speed-btn${paused ? ' is-active' : ''}`}
            onClick={togglePause}
            aria-label={paused ? 'Resume simulation' : 'Pause simulation'}
            aria-pressed={paused}
            title={paused ? 'Resume (Space)' : 'Pause (Space)'}
          >
            {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
          </button>
          {([1, 2, 4] as const).map((speed, idx) => {
            const active = !paused && state.speed === speed;
            return (
              <button
                key={speed}
                type="button"
                className={`speed-btn${active ? ' is-active' : ''}`}
                onClick={() => chooseSpeed(speed)}
                aria-label={`${speed} times speed`}
                aria-pressed={active}
                title={`${speed}× speed (${idx + 1})`}
              >
                {speed}×
              </button>
            );
          })}
        </div>

        <button type="button" className="menu-button" onClick={onOpenMenu} aria-label="Open menu and settings" title="Menu, profiles, save & reset">
          <span className="profile-avatar" style={{ background: accent }}>
            {initial}
          </span>
          <Settings2 size={16} aria-hidden="true" />
          <span className="menu-label">Menu</span>
        </button>
      </div>
    </header>
  );
}

export function ObjectiveChip({
  onOpenStage,
  onOpenPanel,
  onSelectObject,
}: {
  onOpenStage: () => void;
  onOpenPanel: (panel: PanelId) => void;
  onSelectObject: (id: ObjectId) => void;
}) {
  const { state, derived } = useGame();
  const objective = getNextObjective(state, derived);
  const progress = derived.stageProgress ?? [];
  const done = progress.filter((p) => p.ok).length;
  const total = progress.length;
  const pct = total > 0 ? done / total : 0;
  const stageDef = STAGES[Math.min(state.stage, STAGES.length - 1)];

  const handleClick = () => {
    if (objective.tab === 'contracts') {
      onOpenPanel('contracts');
      return;
    }
    if (objective.tab === 'stage') {
      onOpenStage();
      return;
    }
    if (objective.objectId) {
      onSelectObject(objective.objectId);
      return;
    }
    if (objective.hallId) {
      onSelectObject(objective.hallId);
      return;
    }
    onOpenStage();
  };

  return (
    <button
      type="button"
      className="objective-chip"
      onClick={handleClick}
      title={objective.detail}
      aria-label={`Next objective: ${objective.label}. ${objective.detail}`}
    >
      <span
        className="objective-ring"
        style={{ ['--ring-progress' as string]: `${Math.round(pct * 360)}deg` }}
        aria-hidden="true"
      >
        <span className="objective-ring-inner">
          <Target size={15} />
        </span>
      </span>
      <span className="objective-text">
        <span className="objective-kicker">
          Next step <span className="objective-dot">·</span> {stageDef?.name ?? 'Pilot'} {total > 0 ? `${done}/${total}` : ''}
        </span>
        <strong className="objective-label">{objective.label}</strong>
        <span className="objective-detail">{objective.detail}</span>
      </span>
      <ChevronRight size={17} className="objective-arrow" aria-hidden="true" />
    </button>
  );
}

export function ActionDock({
  activePanel,
  flows,
  onToggleFlows,
  onOpenPanel,
}: {
  activePanel: PanelId | null;
  flows: boolean;
  onToggleFlows: () => void;
  onOpenPanel: (panel: PanelId) => void;
}) {
  const { derived } = useGame();
  const alerts = derived.alerts ?? [];
  const alertCount = alerts.length;
  const hasDanger = alerts.some((a) => a.severity === 'danger');
  const hasWarning = alerts.some((a) => a.severity === 'warning');

  return (
    <nav className="action-dock" aria-label="Campus views">
      <button
        type="button"
        className={`dock-btn${activePanel === 'contracts' ? ' is-active' : ''}`}
        onClick={() => onOpenPanel('contracts')}
        aria-pressed={activePanel === 'contracts'}
        title="Contracts & customers"
      >
        <FileText size={17} aria-hidden="true" />
        <span className="dock-label">Contracts</span>
      </button>
      <button
        type="button"
        className={`dock-btn${activePanel === 'field-guide' ? ' is-active' : ''}`}
        onClick={() => onOpenPanel('field-guide')}
        aria-pressed={activePanel === 'field-guide'}
        title="Field Guide — learn how data centers work"
      >
        <BookOpen size={17} aria-hidden="true" />
        <span className="dock-label">Field Guide</span>
      </button>
      <button
        type="button"
        className={`dock-btn${flows ? ' is-active' : ''}`}
        onClick={onToggleFlows}
        aria-pressed={flows}
        title="Toggle power, water, coolant and fiber flows (F)"
      >
        <Waypoints size={17} aria-hidden="true" />
        <span className="dock-label">Flows</span>
        <span className={`flow-dot${flows ? ' is-on' : ''}`} aria-hidden="true" />
      </button>
      <button
        type="button"
        className={`dock-btn${activePanel === 'operations' ? ' is-active' : ''}`}
        onClick={() => onOpenPanel('operations')}
        aria-pressed={activePanel === 'operations'}
        title={alertCount > 0 ? `Operations — ${alertCount} alert${alertCount === 1 ? '' : 's'}` : 'Operations — ledger, limits, staffing & certifications'}
      >
        <Activity size={17} aria-hidden="true" />
        <span className="dock-label">Operations</span>
        {alertCount > 0 ? (
          <span className={`dock-badge ${hasDanger ? 'is-danger' : hasWarning ? 'is-warning' : 'is-info'}`} aria-label={`${alertCount} alerts`}>
            {alertCount > 9 ? '9+' : alertCount}
          </span>
        ) : null}
      </button>
    </nav>
  );
}
