import { useState } from 'react';
import { Check, Clock3, Lock, Snowflake, Sparkles } from 'lucide-react';
import { useGame } from '../game/store';
import { GLOBAL_CARDS } from '../game/upgrades';
import { formatMoney, formatTimer } from '../game/format';
import type { GlobalCardId } from '../game/types';
import { ProgressBar } from './uiUtils';

/**
 * Campus-wide cooling architecture cards (containment, RDHx, DLC, 45°C warm water, immersion).
 * Used by both the Hall drawer and the relevant cooling/water object drawers.
 */
export function GlobalCoolingCards({
  cardIds,
  heading = 'Cooling architecture',
  hint = 'These upgrades apply to every data hall on the campus.',
}: {
  cardIds?: GlobalCardId[];
  heading?: string;
  hint?: string;
}) {
  const { state, derived, buyGlobalCard } = useGame();
  const [errors, setErrors] = useState<Partial<Record<GlobalCardId, string>>>({});

  const ids =
    cardIds ??
    GLOBAL_CARDS.map((c) => c.id).filter((id) => id !== 'immersion' || state.stage >= 4 || state.globalCards[id]);

  const cards = ids
    .map((id) => GLOBAL_CARDS.find((c) => c.id === id))
    .filter((c): c is (typeof GLOBAL_CARDS)[number] => Boolean(c));

  if (cards.length === 0) return null;

  const handleBuy = (id: GlobalCardId) => {
    setErrors((prev) => ({ ...prev, [id]: undefined }));
    const res = buyGlobalCard(id);
    if (!res.ok) setErrors((prev) => ({ ...prev, [id]: res.error ?? 'This upgrade is not available yet.' }));
  };

  return (
    <section className="drawer-section">
      <div className="section-title-row">
        <div>
          <h3 className="section-title">
            <Snowflake size={15} aria-hidden="true" /> {heading}
          </h3>
          <p className="section-hint">{hint}</p>
        </div>
      </div>

      <div className="cooling-card-list">
        {cards.map((card) => {
          const installed = Boolean(state.globalCards[card.id]);
          const job = state.globalBuilds?.[card.id];
          const stageLocked = state.stage < card.requiresStage;
          const short = Math.max(0, card.cost - state.funds);
          const busyBuild = Boolean(job);
          const canBuy = !installed && !busyBuild && !stageLocked && short <= 0;
          const pct = job && job.totalSec > 0 ? 1 - job.remainingSec / job.totalSec : 0;
          const error = errors[card.id];

          return (
            <article
              key={card.id}
              className={`cooling-card${installed ? ' is-installed' : ''}${busyBuild ? ' is-building' : ''}`}
              style={{ ['--card-accent' as string]: card.accent }}
            >
              <div className="cooling-card-top">
                <div className="cooling-card-title-wrap">
                  <span className="accent-dot" style={{ background: card.accent }} aria-hidden="true" />
                  <div>
                    <h4 className="cooling-card-title">{card.name}</h4>
                    <p className="cooling-card-summary">{card.summary}</p>
                  </div>
                </div>
                {installed ? (
                  <span className="mini-chip chip-online">
                    <Check size={12} aria-hidden="true" /> Installed
                  </span>
                ) : (
                  <span className="cooling-card-cost">{formatMoney(card.cost)}</span>
                )}
              </div>

              <p className="cooling-card-desc">{card.description}</p>
              <p className="cooling-card-tradeoff">
                <Sparkles size={13} aria-hidden="true" /> {card.tradeoff}
              </p>

              {card.requires && card.requires.length > 0 && !installed ? (
                <div className="chip-row">
                  {card.requires.map((req) => (
                    <span key={req} className="req-chip">
                      {req}
                    </span>
                  ))}
                  <span className="req-chip req-chip-time">
                    <Clock3 size={11} aria-hidden="true" /> {formatTimer(card.durationSec)}
                  </span>
                </div>
              ) : null}

              {busyBuild && job ? (
                <div className="build-progress">
                  <div className="build-progress-row">
                    <span>Installing across halls</span>
                    <span className="tabular">{formatTimer(job.remainingSec)}</span>
                  </div>
                  <ProgressBar value={pct} accent={card.accent} label={`${card.name} progress`} />
                </div>
              ) : null}

              {error ? <p className="inline-error">{error}</p> : null}

              {!installed && !busyBuild ? (
                <div className="cooling-card-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={!canBuy}
                    onClick={() => handleBuy(card.id)}
                    title={
                      stageLocked
                        ? `Unlocks at Stage ${card.requiresStage + 1}`
                        : short > 0
                          ? `Need ${formatMoney(short, { compact: false })} more`
                          : !canBuy
                            ? 'Another project is running on this object or funds are short'
                            : undefined
                    }
                  >
                    {stageLocked ? (
                      <>
                        <Lock size={13} aria-hidden="true" /> Stage {card.requiresStage + 1}
                      </>
                    ) : short > 0 ? (
                      `Need ${formatMoney(short)} more`
                    ) : (
                      `Buy · ${formatMoney(card.cost)}`
                    )}
                  </button>
                  {installed ? null : (
                    <span className="cooling-card-delta-note">
                      Current PUE {derived.pue.toFixed(2)} · WUE {derived.wue.toFixed(2)}
                    </span>
                  )}
                </div>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}
