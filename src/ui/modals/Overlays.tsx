import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Handshake,
  Info,
  Lightbulb,
  Sparkles,
  Star,
  Trophy,
  X,
  XCircle,
} from 'lucide-react';
import { useGame } from '../../game/store';
import { cx, formatMoney, formatMoneyExact } from '../../game/format';
import type { Toast } from '../../game/types';
import { Kbd, useDialog } from '../panels/shared';

function ToastIcon({ severity }: { severity: Toast['severity'] }) {
  switch (severity) {
    case 'success':
      return <CheckCircle2 size={18} />;
    case 'warning':
      return <AlertTriangle size={18} />;
    case 'danger':
      return <XCircle size={18} />;
    default:
      return <Info size={18} />;
  }
}

/**
 * Full-screen milestone celebration. Used for stage completions and
 * contract completions. Deliberately calm and bright: vector ornament,
 * clear numbers, one primary action.
 */
export function CelebrationModal() {
  const { celebration, dismissCelebration } = useGame();
  useDialog(Boolean(celebration), dismissCelebration);

  if (!celebration) return null;

  const isStage = celebration.kind === 'stage';
  const isFinale = isStage && (celebration.stage === 6 || /oligarchy/i.test(celebration.title));
  const eyebrow = isStage ? (isFinale ? 'The finale' : 'Chapter complete') : 'Customer milestone';
  const badge = isStage ? (isFinale ? 'Finale complete' : 'Stage complete') : 'Contract completed';
  const accent = isStage ? (isFinale ? '#F5A524' : '#24B47E') : '#5B6CFF';

  return createPortal(
    <div className="og-celebration-backdrop" role="presentation">
      <section
        className={cx('og-celebration', isStage ? 'is-stage' : 'is-contract', isFinale && 'is-finale')}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="og-celebration-title"
        aria-describedby="og-celebration-message"
        style={{ ['--celebration-accent' as string]: accent }}
      >
        <button type="button" className="og-celebration-close og-icon-btn" aria-label="Dismiss celebration" onClick={dismissCelebration}>
          <X size={18} />
        </button>

        <div className="og-celebration-deco" aria-hidden="true">
          <span className="og-celebration-halo" />
          <span className="og-celebration-dot og-celebration-dot--1" />
          <span className="og-celebration-dot og-celebration-dot--2" />
          <span className="og-celebration-dot og-celebration-dot--3" />
          <span className="og-celebration-dot og-celebration-dot--4" />
          <span className="og-celebration-star og-celebration-star--1"><Star size={18} fill="currentColor" /></span>
          <span className="og-celebration-star og-celebration-star--2"><Sparkles size={20} /></span>
          <span className="og-celebration-star og-celebration-star--3"><Star size={13} fill="currentColor" /></span>
          <span className="og-celebration-star og-celebration-star--4"><Sparkles size={15} /></span>
          <span className="og-celebration-ribbon og-celebration-ribbon--left" />
          <span className="og-celebration-ribbon og-celebration-ribbon--right" />
        </div>

        <div className="og-celebration-icon" aria-hidden="true">
          {isStage ? (isFinale ? <Trophy size={38} /> : <Sparkles size={36} />) : <Handshake size={36} />}
        </div>

        <div className="og-celebration-eyebrow">{eyebrow}</div>
        <div className="og-celebration-badge">
          {isStage ? <Trophy size={13} /> : <CheckCircle2 size={13} />}
          {badge}
        </div>

        <h2 id="og-celebration-title" className="og-celebration-title">{celebration.title}</h2>
        {celebration.message ? (
          <p id="og-celebration-message" className="og-celebration-message">{celebration.message}</p>
        ) : null}

        {typeof celebration.grant === 'number' && celebration.grant > 0 ? (
          <div className="og-celebration-rewards">
            <div className="og-celebration-reward">
              <span className="og-celebration-reward-icon"><Sparkles size={16} /></span>
              <div>
                <span>Financing grant paid</span>
                <strong>{formatMoneyExact(celebration.grant)}</strong>
              </div>
            </div>
            {typeof celebration.repReward === 'number' && celebration.repReward > 0 ? (
              <div className="og-celebration-reward">
                <span className="og-celebration-reward-icon"><Star size={16} /></span>
                <div>
                  <span>Reputation</span>
                  <strong>+{celebration.repReward}</strong>
                </div>
              </div>
            ) : null}
          </div>
        ) : typeof celebration.repReward === 'number' && celebration.repReward > 0 ? (
          <div className="og-celebration-rewards">
            <div className="og-celebration-reward">
              <span className="og-celebration-reward-icon"><Star size={16} /></span>
              <div>
                <span>Reputation gained</span>
                <strong>+{celebration.repReward}</strong>
              </div>
            </div>
            <div className="og-celebration-reward">
              <span className="og-celebration-reward-icon"><Handshake size={16} /></span>
              <div>
                <span>Contract status</span>
                <strong>Completed</strong>
              </div>
            </div>
          </div>
        ) : null}

        {celebration.learnFact ? (
          <div className="og-celebration-learn">
            <span className="og-celebration-learn-icon"><BookOpen size={18} /></span>
            <div>
              <div className="og-celebration-learn-label">One real thing you just learned</div>
              <p>{celebration.learnFact}</p>
            </div>
          </div>
        ) : null}

        <button type="button" className="og-ui-btn is-primary og-celebration-cta" onClick={dismissCelebration} autoFocus>
          Continue building
          <ArrowRight size={17} />
        </button>
        <div className="og-celebration-hint">
          <Kbd>Esc</Kbd>
          <span>to close</span>
        </div>
      </section>
    </div>,
    document.body,
  );
}

/**
 * Contextual micro-lesson shown the first time a real constraint or event
 * appears. Compact, dismissible, and does not block the map.
 */
export function LessonCard() {
  const { lesson, celebration, dismissLesson } = useGame();
  if (!lesson || celebration) return null;

  return createPortal(
    <div className="og-lesson-wrap">
      <section className="og-lesson-card" role="dialog" aria-label="Field lesson" aria-live="polite">
        <button type="button" className="og-icon-btn og-lesson-close" aria-label="Dismiss lesson" onClick={dismissLesson}>
          <X size={16} />
        </button>
        <div className="og-lesson-head">
          <span className="og-lesson-icon"><Lightbulb size={19} /></span>
          <div>
            <div className="og-eyebrow">Field lesson</div>
            <h3>{lesson.title}</h3>
          </div>
        </div>
        <p className="og-lesson-message">{lesson.message}</p>
        <div className="og-lesson-actions">
          <span className="og-lesson-note"><Sparkles size={13} /> Taught at the moment it matters.</span>
          <button type="button" className="og-ui-btn is-primary is-sm" onClick={dismissLesson}>
            Got it
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}

/** Transient toast stack. Store enforces a max of three toasts. */
export function Toasts() {
  const { toasts, dismissToast } = useGame();
  if (toasts.length === 0) return null;
  const visible = toasts.slice(0, 3);

  return createPortal(
    <div className="og-toasts" aria-live="polite" aria-atomic="false">
      {visible.map((toast) => (
        <div key={toast.id} className={cx('og-toast', `is-${toast.severity}`)} role="status">
          <span className="og-toast-icon">
            <ToastIcon severity={toast.severity} />
          </span>
          <div className="og-toast-copy">
            <strong>{toast.title}</strong>
            {toast.message ? <span>{toast.message}</span> : null}
          </div>
          <button type="button" className="og-toast-close" aria-label="Dismiss notification" onClick={() => dismissToast(toast.id)}>
            <X size={14} />
          </button>
        </div>
      ))}
    </div>,
    document.body,
  );
}

export default { CelebrationModal, LessonCard, Toasts };
