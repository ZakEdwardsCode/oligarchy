import { useEffect } from 'react';
import {
  ArrowRight,
  ChevronRight,
  FileSignature,
  MonitorCog,
  MousePointerClick,
  Server,
  Snowflake,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { useGame } from '../game/store';
import { GPU_SPECS } from '../game/gpus';
import type { PanelId } from './uiUtils';
import { HexMark } from './Hud';

const ART_RACKS: Array<{ x: number; y: number; color: string; h: number }> = [
  { x: 222, y: 154, color: '#FFC83D', h: 25 },
  { x: 240, y: 160, color: '#FFC83D', h: 25 },
  { x: 258, y: 166, color: '#56C271', h: 27 },
  { x: 276, y: 172, color: '#16C3B4', h: 28 },
  { x: 294, y: 178, color: '#3F8CFF', h: 28 },
  { x: 228, y: 172, color: '#FFC83D', h: 25 },
  { x: 246, y: 178, color: '#FF8B3D', h: 26 },
  { x: 264, y: 184, color: '#56C271', h: 27 },
  { x: 282, y: 190, color: '#16C3B4', h: 28 },
  { x: 300, y: 196, color: '#8B6CFF', h: 29 },
  { x: 234, y: 191, color: '#FFC83D', h: 25 },
  { x: 252, y: 197, color: '#FF8B3D', h: 26 },
  { x: 270, y: 203, color: '#3F8CFF', h: 28 },
  { x: 288, y: 209, color: '#8B6CFF', h: 29 },
  { x: 306, y: 215, color: '#8B6CFF', h: 29 },
];

function WelcomeArt() {
  return (
    <svg viewBox="0 0 520 300" role="img" aria-label="A bright isometric data-center campus on a sunny diorama island with rows of colorful GPU racks" className="welcome-svg">
      <defs>
        <linearGradient id="w-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#BFEAFF" />
          <stop offset="58%" stopColor="#E9F8FF" />
          <stop offset="100%" stopColor="#FFF4E0" />
        </linearGradient>
        <linearGradient id="w-grass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C7F0A6" />
          <stop offset="100%" stopColor="#96DB83" />
        </linearGradient>
        <radialGradient id="w-sun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFF3B8" />
          <stop offset="100%" stopColor="#FFD15C" />
        </radialGradient>
        <linearGradient id="w-floor" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#EDF4F7" />
        </linearGradient>
        <linearGradient id="w-glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9BE7FA" />
          <stop offset="100%" stopColor="#D8F8FF" />
        </linearGradient>
      </defs>

      <rect width="520" height="300" rx="32" fill="url(#w-sky)" />

      {/* sun + soft clouds */}
      <circle cx="420" cy="60" r="46" fill="#FFE59A" opacity="0.35" />
      <circle cx="420" cy="60" r="30" fill="url(#w-sun)" />
      <g fill="#FFFFFF" opacity="0.88">
        <ellipse cx="92" cy="58" rx="34" ry="14" />
        <ellipse cx="118" cy="50" rx="26" ry="15" />
        <ellipse cx="126" cy="62" rx="28" ry="11" />
        <ellipse cx="335" cy="42" rx="24" ry="10" />
        <ellipse cx="354" cy="36" rx="19" ry="10" />
      </g>

      {/* floating shadow */}
      <ellipse cx="270" cy="270" rx="188" ry="20" fill="#3E6D8A" opacity="0.16" />

      {/* diorama base */}
      <polygon points="92,172 276,72 448,154 264,258" fill="url(#w-grass)" />
      <polygon points="92,172 264,258 264,275 92,189" fill="#EDD2A7" />
      <polygon points="264,258 448,154 448,171 264,275" fill="#D4B083" />
      <polygon points="92,172 264,258 270,255 98,170" fill="#B6E693" opacity="0.9" />

      {/* roads */}
      <polygon points="110,173 260,249 276,241 126,165" fill="#E7E4DC" opacity="0.85" />
      <path d="M135 169 L262 235" stroke="#FFFFFF" strokeWidth="2.4" strokeDasharray="7 8" fill="none" opacity="0.9" />

      {/* solar canopy / parking */}
      <g>
        <polygon points="120,180 156,161 178,172 142,191" fill="#BDEDFF" stroke="#FFFFFF" strokeWidth="2" />
        <path d="M128 178 L164 159 M135 183 L171 164 M141 187 L177 168" stroke="#5B6CFF" strokeWidth="1.2" opacity="0.45" />
      </g>

      {/* substation + pylon */}
      <g>
        <polygon points="156,124 185,109 212,123 183,139" fill="#FFF3D6" />
        <polygon points="156,124 183,139 183,156 156,141" fill="#FFE6AE" />
        <polygon points="183,139 212,123 212,140 183,156" fill="#F4D28E" />
        <rect x="166" y="127" width="12" height="17" rx="2" fill="#FCFAF5" transform="skewY(24)" />
        <path d="M132 192 L142 122 L152 192 M138 192 L142 134 L146 192 M135 155 L149 155 M133 172 L151 172 M142 122 L142 103" stroke="#F4F8FA" strokeWidth="3.2" strokeLinecap="round" fill="none" />
        <path d="M132 192 L142 122 L152 192" stroke="#B8C8D2" strokeWidth="0.8" fill="none" />
        <circle cx="142" cy="104" r="3.4" fill="#FFC83D" />
      </g>

      {/* cutaway hall: back walls */}
      <polygon points="192,136 308,78 386,118 386,158 308,118 192,176" fill="#F9FCFD" />
      <polygon points="308,78 386,118 386,158 308,118" fill="#E6F0F5" />
      <polygon points="192,136 308,78 386,118 386,125 308,85 192,143" fill="#3F8CFF" />

      {/* roof portal + fan-wall */}
      <path d="M214 132 L308 86 L366 116" stroke="#FFFFFF" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M214 138 L308 92 L366 122" stroke="#D6E4EB" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <g fill="#DDF6FC" stroke="#36C5E8" strokeWidth="1.2">
        <rect x="228" y="133" width="18" height="8" rx="3" transform="rotate(-26 228 133)" />
        <rect x="252" y="121" width="18" height="8" rx="3" transform="rotate(-26 252 121)" />
        <rect x="276" y="109" width="18" height="8" rx="3" transform="rotate(-26 276 109)" />
      </g>

      {/* hall floor cutaway */}
      <polygon points="192,176 308,118 386,158 270,222" fill="url(#w-floor)" stroke="#E1EBEF" strokeWidth="1.5" />
      <polygon points="192,176 270,222 270,229 192,183" fill="#DCE9EF" />
      <polygon points="270,222 386,158 386,165 270,229" fill="#CBDDE5" />

      {/* aisle strips */}
      <polygon points="224,174 322,124 336,131 238,183" fill="#DFF8FD" opacity="0.9" />
      <polygon points="238,192 336,142 350,149 252,201" fill="#FFE8E2" opacity="0.85" />
      <polygon points="252,210 350,160 362,167 264,217" fill="#DFF8FD" opacity="0.85" />

      {/* racks */}
      {ART_RACKS.map((r, i) => (
        <g key={i} transform={`translate(${r.x} ${r.y})`}>
          <ellipse cx="8" cy="3" rx="12" ry="4" fill="#35546A" opacity="0.16" />
          <rect x="0" y={-r.h} width="15" height={r.h} rx="2.4" fill="#EEF3F6" stroke="#DCE7ED" strokeWidth="0.8" />
          <rect x="2.5" y={-r.h + 4} width="10" height={r.h - 7} rx="1.4" fill={r.color} opacity="0.92" />
          <rect x="-1" y={-r.h - 4} width="17" height="5.5" rx="1.8" fill={r.color} />
          <circle cx="5" cy={-r.h + 8} r="0.9" fill="#FFFFFF" opacity="0.9" />
          <circle cx="8" cy={-r.h + 8} r="0.9" fill="#FFFFFF" opacity="0.65" />
          <rect x="4" y={-10} width="7" height="1.6" rx="0.8" fill="#FFFFFF" opacity="0.55" />
          <rect x="4" y={-6.5} width="7" height="1.6" rx="0.8" fill="#FFFFFF" opacity="0.35" />
        </g>
      ))}

      {/* pipes + CDU */}
      <path d="M196 170 C 222 158, 250 146, 296 124" stroke="#36C5E8" strokeWidth="2.6" fill="none" strokeLinecap="round" opacity="0.85" />
      <path d="M206 178 C 232 166, 260 154, 306 132" stroke="#FF8066" strokeWidth="2.2" fill="none" strokeLinecap="round" opacity="0.8" />
      <g transform="translate(326 182)">
        <ellipse cx="10" cy="9" rx="15" ry="5" fill="#35546A" opacity="0.15" />
        <rect x="0" y="-5" width="19" height="21" rx="3" fill="#FCFAF5" stroke="#DDE8EE" />
        <rect x="4" y="-1" width="11" height="6" rx="1.6" fill="#7FE3F4" />
        <circle cx="6" cy="10" r="1.6" fill="#24B47E" />
        <circle cx="11" cy="10" r="1.6" fill="#FFC83D" />
      </g>

      {/* trees */}
      <g>
        <rect x="166" y="196" width="4" height="13" rx="2" fill="#C89A6A" />
        <circle cx="168" cy="191" r="12" fill="#6BC77B" />
        <circle cx="162" cy="188" r="8" fill="#8FDC91" />
        <circle cx="174" cy="186" r="7" fill="#B5ECA4" />
        <rect x="366" y="146" width="4" height="12" rx="2" fill="#C89A6A" />
        <circle cx="368" cy="141" r="11" fill="#6BC77B" />
        <circle cx="373" cy="137" r="7" fill="#A9E79E" />
        <rect x="104" y="184" width="4" height="12" rx="2" fill="#C89A6A" />
        <circle cx="106" cy="180" r="10" fill="#6BC77B" />
        <circle cx="99" cy="177" r="7" fill="#A9E79E" />
      </g>

      {/* floating fiber/power sparks */}
      <g>
        <circle cx="320" cy="100" r="3.4" fill="#FFC83D" />
        <path d="M320 100 C 346 88, 370 92, 398 70" stroke="#FFC83D" strokeWidth="1.6" fill="none" strokeDasharray="3 5" opacity="0.8" />
        <circle cx="398" cy="70" r="4.6" fill="#FFC83D" opacity="0.28" />
        <circle cx="398" cy="70" r="2.4" fill="#FFC83D" />
        <circle cx="286" cy="82" r="2.6" fill="#5B6CFF" />
        <path d="M286 82 C 312 62, 338 66, 360 48" stroke="#5B6CFF" strokeWidth="1.4" fill="none" strokeDasharray="2 5" opacity="0.65" />
      </g>
    </svg>
  );
}

export function WelcomeOverlay() {
  const { welcomeOpen, dismissWelcome, completeCoachStep } = useGame();
  if (!welcomeOpen) return null;

  const begin = () => {
    completeCoachStep(1);
    dismissWelcome();
  };

  return (
    <div className="welcome-overlay" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <div className="welcome-card">
        <div className="welcome-copy">
          <div className="welcome-brand">
            <HexMark size={24} />
            <span>OLIGARCHY</span>
          </div>
          <p className="welcome-eyebrow">
            <Sparkles size={14} aria-hidden="true" /> Lumen Valley · January 2027
          </p>
          <h1 id="welcome-title">
            Build the intelligence engine of a region.
            <span>One rack at a time.</span>
          </h1>
          <p className="welcome-lead">
            Start with a single 16-GPU pilot rack and grow it into a 30 MW AI campus. Every transformer, chiller, coolant
            loop and fiber tray is based on real data-center equipment — and every upgrade teaches you how the real thing works.
          </p>

          <div className="welcome-feature-row" aria-label="Game highlights">
            <div className="welcome-feature">
              <span className="welcome-feature-icon feature-power">
                <Zap size={17} aria-hidden="true" />
              </span>
              <div>
                <strong>Real power trains</strong>
                <span>Grid, transformers, UPS, generators</span>
              </div>
            </div>
            <div className="welcome-feature">
              <span className="welcome-feature-icon feature-cool">
                <Snowflake size={17} aria-hidden="true" />
              </span>
              <div>
                <strong>Water-aware cooling</strong>
                <span>PUE, WUE, CDUs and heat reuse</span>
              </div>
            </div>
            <div className="welcome-feature">
              <span className="welcome-feature-icon feature-compute">
                <Server size={17} aria-hidden="true" />
              </span>
              <div>
                <strong>Exact GPU rosters</strong>
                <span>H100 through Vera Rubin NVL72</span>
              </div>
            </div>
          </div>

          <div className="welcome-start-row">
            <button type="button" className="btn btn-primary btn-lg welcome-begin" onClick={begin}>
              Begin building <ArrowRight size={18} aria-hidden="true" />
            </button>
            <div className="welcome-start-note">
              <strong>Pilot site ready</strong>
              <span>16 × H100 SXM · $650k seed capital · 3 FTE</span>
            </div>
          </div>
          <p className="welcome-footnote">No sign-up. Your campus saves automatically in this browser. Reset anytime from Menu.</p>
        </div>

        <div className="welcome-art">
          <WelcomeArt />
          <div className="welcome-art-caption">
            <span className="caption-dot" aria-hidden="true" /> Pilot Hall · Lumen Valley campus
          </div>
        </div>
      </div>
    </div>
  );
}

interface CoachStepDef {
  step: number;
  title: string;
  text: string;
  icon: typeof MousePointerClick;
  accent: string;
  actionLabel: string;
}

const COACH_STEPS: CoachStepDef[] = [
  {
    step: 1,
    title: 'Meet your pilot rack',
    text: 'Click the gold rack inside Pilot Hall to inspect its H100 SXM GPUs, live power draw and real-world field notes.',
    icon: MousePointerClick,
    accent: '#FFC83D',
    actionLabel: 'Open Pilot Hall',
  },
  {
    step: 2,
    title: 'Fill the rack to 32 GPUs',
    text: 'Add two more 8-GPU H100 nodes ($280k each). Watch power, heat, water and fabric demand rise as you grow.',
    icon: Server,
    accent: '#FF9F2E',
    actionLabel: 'Pick the pilot rack',
  },
  {
    step: 3,
    title: 'Sign your first customer',
    text: 'Open Contracts and sign Riverside Chatbot Co. to reserve 8 GPUs, collect an advance and start monthly revenue.',
    icon: FileSignature,
    accent: '#5B6CFF',
    actionLabel: 'Open Contracts',
  },
  {
    step: 4,
    title: 'Upgrade the NOC',
    text: 'Buy the 24/7 NOC + BMS/DCIM video wall ($650k) to finish Stage 0 and claim the $2.0M seed extension.',
    icon: MonitorCog,
    accent: '#36C5E8',
    actionLabel: 'Open NOC & Admin',
  },
];

export function CoachBar({ onOpenPanel }: { onOpenPanel?: (panel: PanelId) => void }) {
  const {
    state,
    selection,
    welcomeOpen,
    completeCoachStep,
    skipOnboarding,
    selectObject,
    selectRack,
  } = useGame();

  const pilotRacks = Object.values(state.racks)
    .filter((r) => r.hallId === 'pilot-hall')
    .sort((a, b) => a.slotIndex - b.slotIndex);
  const pilotGpus = pilotRacks.reduce((sum, r) => {
    if (!r.model) return sum;
    return sum + r.units * (GPU_SPECS[r.model]?.gpusPerUnit ?? 0);
  }, 0);
  const pilotFull = pilotGpus >= 32;
  const pilotInspected =
    (selection?.kind === 'object' && selection.id === 'pilot-hall') ||
    (selection?.kind === 'rack' && state.racks[selection.rackId]?.hallId === 'pilot-hall');
  const hasActiveContract = state.contracts.some((c) => c.status === 'active');
  const nocDone = (state.objects['noc-admin']?.tier ?? 0) >= 1;
  const step = state.onboarding?.coachStep ?? 0;
  const dismissed = Boolean(state.onboarding?.dismissed);

  // Auto-advance when the player completes the real action behind each step.
  useEffect(() => {
    if (welcomeOpen || dismissed || step < 1 || step >= 5) return;
    let next = step;
    if (next === 1 && pilotInspected) next = 2;
    if (next === 2 && pilotFull) next = 3;
    if (next === 3 && hasActiveContract) next = 4;
    if (next === 4 && nocDone) next = 5;
    if (next !== step) completeCoachStep(next);
    // completeCoachStep is stable in the store; primitive flags below drive transitions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, dismissed, welcomeOpen, pilotInspected, pilotFull, hasActiveContract, nocDone]);

  if (welcomeOpen || dismissed || step < 1 || step >= 5) return null;
  const def = COACH_STEPS.find((s) => s.step === step) ?? COACH_STEPS[0];
  const Icon = def.icon;
  const firstPilotRack = pilotRacks[0];

  const runAction = () => {
    if (def.step === 1) {
      selectObject('pilot-hall');
    } else if (def.step === 2) {
      if (firstPilotRack) selectRack(firstPilotRack.id);
      else selectObject('pilot-hall');
    } else if (def.step === 3) {
      if (onOpenPanel) onOpenPanel('contracts');
    } else if (def.step === 4) {
      selectObject('noc-admin');
    }
  };

  return (
    <section className="coach-bar" role="status" aria-live="polite" aria-label={`Quick start guide, step ${def.step} of 4`}>
      <div className="coach-top">
        <span className="coach-kicker">
          <Sparkles size={12} aria-hidden="true" /> Quick start · Step {def.step} of 4
        </span>
        <button type="button" className="coach-skip" onClick={skipOnboarding} aria-label="Skip quick start guide">
          <X size={13} aria-hidden="true" /> Skip guide
        </button>
      </div>
      <div className="coach-main">
        <span className="coach-icon" style={{ background: `${def.accent}26`, color: '#263346' }}>
          <Icon size={19} aria-hidden="true" />
        </span>
        <div className="coach-copy">
          <strong>{def.title}</strong>
          <p>{def.text}</p>
        </div>
      </div>
      <div className="coach-bottom">
        <div className="coach-dots" aria-hidden="true">
          {COACH_STEPS.map((s) => (
            <span
              key={s.step}
              className={`coach-dot${s.step === def.step ? ' is-current' : ''}${s.step < def.step ? ' is-done' : ''}`}
            />
          ))}
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={runAction}>
          {def.actionLabel} <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
