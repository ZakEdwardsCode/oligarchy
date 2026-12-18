import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { clamp01, cx } from '../../game/format';
import '../panels.css';

/* ------------------------------------------------------------------ */
/* Dialog stack: Esc closes only the top-most panel/modal.             */
/* ------------------------------------------------------------------ */

type StackEntry = { id: symbol; close: () => void };
const dialogStack: StackEntry[] = [];
let stackListenerAttached = false;

function onStackKeyDown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || dialogStack.length === 0) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  dialogStack[dialogStack.length - 1].close();
}

/** Registers an open dialog for Esc handling, focus return and top-most z ordering. */
export function useDialog(open: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    if (!stackListenerAttached) {
      document.addEventListener('keydown', onStackKeyDown, true);
      stackListenerAttached = true;
    }
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const entry: StackEntry = { id: Symbol('dialog'), close: () => closeRef.current() };
    dialogStack.push(entry);
    return () => {
      const idx = dialogStack.findIndex((item) => item.id === entry.id);
      if (idx >= 0) dialogStack.splice(idx, 1);
      if (previous && previous.isConnected) {
        window.setTimeout(() => previous.focus({ preventScroll: true }), 0);
      }
    };
  }, [open]);
}

/* ------------------------------------------------------------------ */
/* Shells                                                              */
/* ------------------------------------------------------------------ */

interface ShellBaseProps {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  subtitle?: string;
  icon?: ReactNode;
  headerExtra?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

interface SheetProps extends ShellBaseProps {
  /** Sticky strip rendered below the header, inside the scroll-free shell. */
  subHeader?: ReactNode;
}

export function Sheet({ open, onClose, title, eyebrow, subtitle, icon, headerExtra, footer, children, size = 'md', className, subHeader }: SheetProps) {
  useDialog(open, onClose);
  const titleId = useId();
  const panelRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const id = window.requestAnimationFrame(() => panelRef.current?.focus({ preventScroll: true }));
    return () => window.cancelAnimationFrame(id);
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="og-backdrop og-backdrop--sheet"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        ref={panelRef}
        className={cx('og-sheet', `og-sheet--${size}`, className)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <header className="og-shell-head">
          <div className="og-shell-head-main">
            {icon ? <span className="og-shell-icon">{icon}</span> : null}
            <div className="og-shell-titles">
              {eyebrow ? <div className="og-eyebrow">{eyebrow}</div> : null}
              <h2 id={titleId} className="og-shell-title">{title}</h2>
              {subtitle ? <p className="og-shell-sub">{subtitle}</p> : null}
            </div>
          </div>
          <div className="og-shell-head-actions">
            {headerExtra}
            <button type="button" className="og-icon-btn" aria-label={`Close ${title}`} onClick={onClose}>
              <X size={18} strokeWidth={2.2} />
            </button>
          </div>
        </header>
        {subHeader ? <div className="og-shell-subhead">{subHeader}</div> : null}
        <div className="og-shell-body">{children}</div>
        {footer ? <footer className="og-shell-foot">{footer}</footer> : null}
      </aside>
    </div>,
    document.body,
  );
}

interface ModalProps extends ShellBaseProps {
  /** Keeps the body scrollable but pins inner layouts to the card height. */
  tall?: boolean;
  hideClose?: boolean;
  backdropDismiss?: boolean;
}

export function Modal({ open, onClose, title, eyebrow, subtitle, icon, headerExtra, footer, children, size = 'md', className, tall, hideClose, backdropDismiss = true }: ModalProps) {
  useDialog(open, onClose);
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const id = window.requestAnimationFrame(() => panelRef.current?.focus({ preventScroll: true }));
    return () => window.cancelAnimationFrame(id);
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="og-backdrop og-backdrop--center"
      onMouseDown={(event) => {
        if (backdropDismiss && event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className={cx('og-modal', `og-modal--${size}`, tall && 'og-modal--tall', className)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <header className="og-shell-head">
          <div className="og-shell-head-main">
            {icon ? <span className="og-shell-icon">{icon}</span> : null}
            <div className="og-shell-titles">
              {eyebrow ? <div className="og-eyebrow">{eyebrow}</div> : null}
              <h2 id={titleId} className="og-shell-title">{title}</h2>
              {subtitle ? <p className="og-shell-sub">{subtitle}</p> : null}
            </div>
          </div>
          <div className="og-shell-head-actions">
            {headerExtra}
            {hideClose ? null : (
              <button type="button" className="og-icon-btn" aria-label={`Close ${title}`} onClick={onClose}>
                <X size={18} strokeWidth={2.2} />
              </button>
            )}
          </div>
        </header>
        <div className="og-shell-body">{children}</div>
        {footer ? <footer className="og-shell-foot">{footer}</footer> : null}
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ */
/* Small primitives                                                    */
/* ------------------------------------------------------------------ */

export type Tone = 'neutral' | 'mint' | 'coral' | 'amber' | 'blue' | 'indigo' | 'violet' | 'danger' | 'gold';

export function Chip({
  children,
  tone = 'neutral',
  className,
  title,
  icon,
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
  title?: string;
  icon?: ReactNode;
}) {
  return (
    <span className={cx('og-chip', `og-chip--${tone}`, className)} title={title}>
      {icon ? <span className="og-chip-icon">{icon}</span> : null}
      {children}
    </span>
  );
}

export function ProgressBar({
  value,
  tone = 'mint',
  className,
  label,
  thin,
}: {
  /** 0..1 (values outside are clamped). */
  value: number;
  tone?: 'mint' | 'amber' | 'coral' | 'blue' | 'indigo' | 'violet' | 'gold' | 'danger';
  className?: string;
  label?: string;
  thin?: boolean;
}) {
  const pct = clamp01(Number.isFinite(value) ? value : 0);
  return (
    <div
      className={cx('og-progress', thin && 'og-progress--thin', className)}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct * 100)}
    >
      <span className={cx('og-progress-fill', `og-progress-fill--${tone}`)} style={{ width: `${pct * 100}%` }} />
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
  icon,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  icon?: ReactNode;
}) {
  return (
    <div className={cx('og-toggle-row', disabled && 'is-disabled')}>
      {icon ? <span className="og-toggle-icon">{icon}</span> : null}
      <div className="og-toggle-copy">
        <div className="og-toggle-label">{label}</div>
        {description ? <div className="og-toggle-desc">{description}</div> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        className={cx('og-switch', checked && 'is-on')}
        onClick={() => onChange(!checked)}
      >
        <span className="og-switch-knob" />
      </button>
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="og-kbd">{children}</kbd>;
}

export function EmptyState({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="og-empty">
      <span className="og-empty-icon">{icon}</span>
      <div className="og-empty-title">{title}</div>
      {children ? <div className="og-empty-copy">{children}</div> : null}
    </div>
  );
}

export function InlineNotice({
  tone = 'info',
  children,
  icon,
}: {
  tone?: 'info' | 'success' | 'error' | 'warning';
  children: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className={cx('og-notice', `og-notice--${tone}`)} role={tone === 'error' ? 'alert' : 'status'}>
      {icon ? <span className="og-notice-icon">{icon}</span> : null}
      <div className="og-notice-copy">{children}</div>
    </div>
  );
}

/** Formats a numeric progression value as a percent (0..1 clamped). */
export function ratio(value: number, total: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(total) || total <= 0) return 0;
  return clamp01(value / total);
}
