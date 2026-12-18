import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock,
  FileText,
  Handshake,
  History,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useGame } from '../../game/store';
import { CONTRACT_TEMPLATES } from '../../game/catalog';
import { GPU_ORDER, GPU_SPECS } from '../../game/gpus';
import { canSignContract } from '../../game/engine';
import {
  cx,
  formatMoney,
  formatMoneyExact,
  formatPercent,
} from '../../game/format';
import type { ContractState, GpuModelId } from '../../game/types';
import {
  Chip,
  EmptyState,
  InlineNotice,
  ProgressBar,
  Sheet,
  type Tone,
} from './shared';

type TabId = 'offered' | 'active' | 'history';

/** Conservative representative on-demand rate by minimum GPU rank (dossier §4.5). */
const RANK_RATE = [0, 4.59, 5.89, 8.82, 9.6, 10.88, 14.0];
const RANK_LABEL = [
  '',
  'H100-class',
  'H200 / MI300X-class',
  'B200-class',
  'GB200 NVL72-class',
  'GB300 NVL72-class',
  'Vera Rubin NVL72-class',
];

function normalizePct(value: number): number {
  return value > 1 ? value / 100 : value;
}

function formatSla(value: number): string {
  const pct = value <= 1 ? value * 100 : value;
  return `${Number.isInteger(pct) ? pct.toFixed(0) : pct.toFixed(2)}%`;
}

function rankRate(minRank: number): number {
  return RANK_RATE[Math.max(1, Math.min(6, Math.round(minRank)))] ?? RANK_RATE[1];
}

function templateFor(id: string) {
  return CONTRACT_TEMPLATES.find((item) => item.id === id);
}

function estimateMonthly(contract: ContractState, includeModelMult = 1, opsFactor = 1): number {
  return contract.gpuCount * rankRate(contract.minRank) * 730 * contract.priceMult * includeModelMult * opsFactor;
}

function rateNoteFor(id: GpuModelId): string {
  const spec = GPU_SPECS[id];
  const note = spec.rateNote || '';
  if (/list/i.test(note)) return note;
  if (/median/i.test(note)) return 'market median · estimate';
  if (/index/i.test(note)) return 'market index · estimate';
  return 'estimate snapshot';
}

function contractTone(contract: ContractState): Tone {
  if (contract.templateId === 'C1') return 'mint';
  if (contract.templateId === 'C2') return 'blue';
  return 'violet';
}

export function ContractsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const game = useGame();
  const { state, derived, signContract, cancelContract } = game;
  const [tab, setTab] = useState<TabId>('offered');
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const panelRootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    panelRootRef.current?.closest('.og-shell-body')?.scrollTo({ top: 0 });
    setCancellingId(null);
  }, [tab]);

  const activeCount = state.contracts.length;
  const history = state.completedContracts;
  const reputation = Math.max(0, Math.min(100, state.reputation));
  const repTone: Tone = reputation >= 70 ? 'mint' : reputation >= 40 ? 'amber' : 'coral';

  useEffect(() => {
    if (!open) {
      setCancellingId(null);
      setNotice(null);
    }
  }, [open]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const offerRows = useMemo(
    () =>
      state.offers.map((offer) => ({
        offer,
        template: templateFor(offer.templateId),
        signability: canSignContract(state, offer),
      })),
    [state],
  );

  const handleSign = (offer: ContractState) => {
    const result = signContract(offer.id);
    if (result.ok) {
      setNotice({
        tone: 'success',
        text: `${offer.customer} signed. The advance payment is in your cash balance and ${offer.gpuCount} GPUs are now reserved.`,
      });
    } else {
      setNotice({ tone: 'error', text: result.error ?? 'This contract cannot be signed yet.' });
    }
  };

  const handleCancel = (contract: ContractState) => {
    const result = cancelContract(contract.id);
    setCancellingId(null);
    if (result.ok) {
      setNotice({
        tone: 'success',
        text: `${contract.customer} contract cancelled. Its GPUs are free for other customers.`,
      });
    } else {
      setNotice({ tone: 'error', text: result.error ?? 'The contract could not be cancelled.' });
    }
  };

  const tabs: Array<{ id: TabId; label: string; count: number; icon: ReactNode }> = [
    { id: 'offered', label: 'Offered', count: state.offers.length, icon: <FileText size={15} /> },
    { id: 'active', label: 'Active', count: activeCount, icon: <Handshake size={15} /> },
    { id: 'history', label: 'History', count: history.length, icon: <History size={15} /> },
  ];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="lg"
      eyebrow="Revenue desk"
      title="Customer contracts"
      subtitle="Reserve GPUs for recurring revenue, or leave them on the spot market."
      icon={<Handshake size={21} />}
      subHeader={
        <div className="og-contracts-tabs" role="tablist" aria-label="Contract views">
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
              <span className="og-tab-count">{item.count}</span>
            </button>
          ))}
        </div>
      }
      footer={
        <div className="og-contracts-foot">
          <div className="og-contracts-foot-stat">
            <span className="og-contracts-foot-value">{derived.reservedGpus.toLocaleString('en-US')}</span>
            <span>GPUs reserved</span>
          </div>
          <div className="og-contracts-foot-stat">
            <span className="og-contracts-foot-value">{derived.freeGpus.toLocaleString('en-US')}</span>
            <span>GPUs on spot / idle</span>
          </div>
          <div className="og-contracts-foot-note">
            Contracts reserve the lowest-rank eligible GPUs first. Unreserved GPUs earn the spot rate only when buyers are available.
          </div>
        </div>
      }
    >
      <div className="og-contracts" ref={panelRootRef}>
        {/* Reputation + live allocation summary */}
        <section className="og-rep-card" aria-label="Reputation and allocation">
          <div className="og-rep-top">
            <div className="og-rep-heading">
              <span className="og-rep-icon"><Sparkles size={17} /></span>
              <div>
                <div className="og-rep-title">Reputation</div>
                <div className="og-rep-desc">Better reputation lifts spot fill, spot pricing and the offers you see.</div>
              </div>
            </div>
            <div className={cx('og-rep-score', `tone-${repTone}`)}>
              <strong>{Math.round(reputation)}</strong>
              <span>/ 100</span>
            </div>
          </div>
          <ProgressBar value={reputation / 100} tone={repTone === 'amber' ? 'gold' : repTone === 'coral' ? 'coral' : 'mint'} label="Reputation" />
          <div className="og-rep-scale">
            <span>0 · Unknown</span>
            <span>50 · Trusted</span>
            <span>100 · Regional leader</span>
          </div>
          <div className="og-rep-meta">
            <Chip tone="blue" icon={<TrendingUp size={13} />}>Spot fill {formatPercent(0.65 + 0.002 * reputation, 0)}</Chip>
            <Chip tone="violet" icon={<Sparkles size={13} />}>Model uplift ×{derived.modelMult.toFixed(2)}</Chip>
            <Chip tone={derived.opsFactor < 1 ? 'amber' : 'mint'} icon={<ShieldCheck size={13} />}>
              Operations at {formatPercent(derived.opsFactor, 0)}
            </Chip>
          </div>
        </section>

        {notice ? (
          <InlineNotice tone={notice.tone} icon={notice.tone === 'success' ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}>
            {notice.text}
          </InlineNotice>
        ) : null}

        {tab === 'offered' ? (
          <div className="og-contract-list" role="tabpanel" aria-label="Offered contracts">
            <div className="og-section-heading">
              <div>
                <h3>On the table</h3>
                <p>Offers refresh each month. Signing pays an advance now and locks GPUs for the contract term.</p>
              </div>
            </div>

            {offerRows.length === 0 ? (
              <EmptyState icon={<FileText size={26} />} title="No open offers this month">
                New customers arrive when the calendar rolls over. In the meantime, every free GPU can still earn at the spot rate.
              </EmptyState>
            ) : (
              offerRows.map(({ offer, template, signability }) => {
                const tone = contractTone(offer);
                const advancePct = normalizePct(offer.advancePct);
                const monthly = estimateMonthly(offer, 1, 1);
                const advance = advancePct * monthly * offer.termMonths;
                const pinned = offer.templateId === 'C1' || offer.templateId === 'C2';
                const reqText = template?.requiresText ?? [];
                const blockedReasons = signability.reasons ?? offer.lockedReasons ?? [];

                return (
                  <article key={offer.id} className={cx('og-contract-card', !signability.ok && 'is-blocked')} style={{ ['--card-accent' as string]: offer.accent || '#FFC83D' }}>
                    <div className="og-contract-stripe" aria-hidden="true" />
                    <div className="og-contract-body">
                      <div className="og-contract-top">
                        <div className="og-contract-customer">
                          <span className="og-contract-avatar" aria-hidden="true">
                            {(offer.customer || '?').slice(0, 1).toUpperCase()}
                          </span>
                          <div>
                            <div className="og-contract-customer-name">{offer.customer}</div>
                            <h4 className="og-contract-title">{offer.title}</h4>
                          </div>
                        </div>
                        <div className="og-contract-badges">
                          {offer.templateId === 'C1' ? <Chip tone="mint" icon={<Sparkles size={12} />}>Starter pick</Chip> : null}
                          {offer.templateId === 'C2' ? <Chip tone="blue">Starter option</Chip> : null}
                          {pinned && !state.flags.starterSigned ? <Chip tone="neutral">Pinned until first deal</Chip> : null}
                        </div>
                      </div>

                      {offer.blurb ? <p className="og-contract-blurb">{offer.blurb}</p> : null}

                      <div className="og-contract-metrics" aria-label="Contract terms">
                        <div className="og-metric">
                          <span className="og-metric-label">GPUs</span>
                          <span className="og-metric-value">{offer.gpuCount.toLocaleString('en-US')}</span>
                        </div>
                        <div className="og-metric">
                          <span className="og-metric-label">Min. class</span>
                          <span className="og-metric-value og-metric-value--small">Rank {offer.minRank}+</span>
                        </div>
                        <div className="og-metric">
                          <span className="og-metric-label">Term</span>
                          <span className="og-metric-value">{offer.termMonths} mo</span>
                        </div>
                        <div className="og-metric">
                          <span className="og-metric-label">SLA</span>
                          <span className="og-metric-value">{formatSla(offer.slaPct)}</span>
                        </div>
                        <div className="og-metric">
                          <span className="og-metric-label">Price</span>
                          <span className="og-metric-value">{offer.priceMult.toFixed(2)}×</span>
                        </div>
                      </div>

                      <div className="og-contract-chips">
                        <Chip tone={offer.modelEligible ? 'violet' : 'neutral'} icon={<Sparkles size={12} />}>
                          {offer.modelEligible ? `AI-service eligible${offer.requiredModelTier > 0 ? ` · needs model M${offer.requiredModelTier}` : ' · bonus with M1+'}` : 'Bare-metal rental'}
                        </Chip>
                        <Chip tone="neutral" icon={<Building2 size={12} />}>{RANK_LABEL[Math.max(1, Math.min(6, offer.minRank))]} or better</Chip>
                        {reqText.map((text) => (
                          <Chip key={text} tone="blue" icon={<ShieldCheck size={12} />}>{text}</Chip>
                        ))}
                      </div>

                      <div className="og-contract-money">
                        <div className="og-contract-money-main">
                          <div className="og-money-label">Estimated revenue</div>
                          <div className="og-money-value">{formatMoney(monthly)}<span>/mo</span></div>
                          <div className="og-money-sub">at the minimum GPU class rate, before model uplift</div>
                        </div>
                        <div className="og-contract-money-side">
                          <div className="og-money-label">Advance on signing</div>
                          <div className="og-money-advance">{formatMoney(advance)}</div>
                          <div className="og-money-sub">{formatPercent(advancePct, 0)} of contract value</div>
                        </div>
                      </div>

                      {blockedReasons.length > 0 ? (
                        <div className="og-contract-blockers" role="status">
                          <AlertTriangle size={15} />
                          <div>
                            <strong>{signability.ok ? 'Ready to sign' : 'Not ready to sign'}</strong>
                            <ul>
                              {blockedReasons.map((reason) => (
                                <li key={reason}>{reason}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      ) : (
                        <div className="og-contract-ready">
                          <CheckCircle2 size={15} />
                          Enough eligible free GPUs are available to reserve this contract.
                        </div>
                      )}

                      <div className="og-contract-actions">
                        <div className="og-contract-reward">
                          <BadgeCheck size={15} />
                          <span>+{offer.repReward} reputation on completion</span>
                        </div>
                        <button
                          type="button"
                          className="og-ui-btn is-primary"
                          disabled={!signability.ok}
                          title={signability.ok ? `Sign with ${offer.customer}` : blockedReasons.join(' · ')}
                          onClick={() => handleSign(offer)}
                        >
                          Sign contract
                          <ArrowRight size={16} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        ) : null}

        {tab === 'active' ? (
          <div className="og-contract-list" role="tabpanel" aria-label="Active contracts">
            <div className="og-section-heading">
              <div>
                <h3>Active agreements</h3>
                <p>These GPUs are reserved. A missed SLA month costs a 20% service credit and reputation.</p>
              </div>
            </div>

            {state.contracts.length === 0 ? (
              <EmptyState icon={<Handshake size={26} />} title="No active contracts yet">
                Sign an offer from the Offered tab. While you wait, your free GPUs still earn the spot rate when demand is available.
              </EmptyState>
            ) : (
              state.contracts.map((contract) => {
                const progress = contract.termMonths > 0 ? contract.monthsElapsed / contract.termMonths : 0;
                const remaining = Math.max(0, contract.termMonths - contract.monthsElapsed);
                const eligibleMult = contract.modelEligible && state.models.tier >= 1 ? derived.modelMult : 1;
                const monthly = estimateMonthly(contract, eligibleMult, derived.opsFactor);
                const cancelling = cancellingId === contract.id;
                const breached = contract.breachMonths > 0;

                return (
                  <article key={contract.id} className="og-contract-card og-contract-card--active" style={{ ['--card-accent' as string]: contract.accent || '#24B47E' }}>
                    <div className="og-contract-stripe" aria-hidden="true" />
                    <div className="og-contract-body">
                      <div className="og-contract-top">
                        <div className="og-contract-customer">
                          <span className="og-contract-avatar" aria-hidden="true">
                            {(contract.customer || '?').slice(0, 1).toUpperCase()}
                          </span>
                          <div>
                            <div className="og-contract-customer-name">{contract.customer}</div>
                            <h4 className="og-contract-title">{contract.title}</h4>
                          </div>
                        </div>
                        <div className="og-contract-badges">
                          <Chip tone={breached ? 'danger' : 'mint'} icon={<CheckCircle2 size={12} />}>
                            {breached ? `${contract.breachMonths} SLA breach${contract.breachMonths > 1 ? 'es' : ''}` : 'In good standing'}
                          </Chip>
                        </div>
                      </div>

                      <div className="og-active-progress">
                        <div className="og-active-progress-top">
                          <span><Clock size={14} /> Month {Math.min(contract.termMonths, contract.monthsElapsed)} of {contract.termMonths}</span>
                          <strong>{remaining} month{remaining === 1 ? '' : 's'} left</strong>
                        </div>
                        <ProgressBar value={Math.min(1, Math.max(0, progress))} tone="mint" label="Contract progress" />
                      </div>

                      <div className="og-contract-metrics" aria-label="Active contract terms">
                        <div className="og-metric">
                          <span className="og-metric-label">Reserved GPUs</span>
                          <span className="og-metric-value">{contract.gpuCount.toLocaleString('en-US')}</span>
                        </div>
                        <div className="og-metric">
                          <span className="og-metric-label">Min. class</span>
                          <span className="og-metric-value og-metric-value--small">Rank {contract.minRank}+</span>
                        </div>
                        <div className="og-metric">
                          <span className="og-metric-label">SLA</span>
                          <span className="og-metric-value">{formatSla(contract.slaPct)}</span>
                        </div>
                        <div className="og-metric">
                          <span className="og-metric-label">Price</span>
                          <span className="og-metric-value">{contract.priceMult.toFixed(2)}×</span>
                        </div>
                        <div className="og-metric">
                          <span className="og-metric-label">Est. revenue</span>
                          <span className="og-metric-value">{formatMoney(monthly)}<small>/mo</small></span>
                        </div>
                      </div>

                      <div className="og-contract-chips">
                        <Chip tone="neutral" icon={<Users size={12} />}>Signed {contract.signedAtMonth}</Chip>
                        <Chip tone={contract.modelEligible ? (state.models.tier >= 1 ? 'violet' : 'neutral') : 'neutral'} icon={<Sparkles size={12} />}>
                          {contract.modelEligible
                            ? state.models.tier >= 1
                              ? `Model uplift ×${derived.modelMult.toFixed(2)} included`
                              : `Train a model (M1+) for an AI-service uplift`
                            : 'Bare-metal rental'}
                        </Chip>
                      </div>

                      {cancelling ? (
                        <div className="og-cancel-confirm" role="alertdialog" aria-label="Confirm contract cancellation">
                          <div className="og-cancel-confirm-head">
                            <AlertTriangle size={17} />
                            <strong>Cancel this contract early?</strong>
                          </div>
                          <p>
                            A fee of about 5% of the remaining contract value applies and reputation drops by 5. The {contract.gpuCount} reserved GPUs become free immediately.
                          </p>
                          <div className="og-cancel-confirm-actions">
                            <button type="button" className="og-ui-btn is-ghost is-sm" onClick={() => setCancellingId(null)}>
                              Keep contract
                            </button>
                            <button type="button" className="og-ui-btn is-danger is-sm" onClick={() => handleCancel(contract)}>
                              Cancel contract
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="og-contract-actions">
                          <div className="og-contract-reward">
                            <BadgeCheck size={15} />
                            <span>+{contract.repReward} reputation at completion</span>
                          </div>
                          <button type="button" className="og-ui-btn is-ghost is-sm" onClick={() => setCancellingId(contract.id)}>
                            Cancel…
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        ) : null}

        {tab === 'history' ? (
          <div className="og-contract-list" role="tabpanel" aria-label="Contract history">
            <div className="og-section-heading">
              <div>
                <h3>Completed work</h3>
                <p>Every completed contract adds reputation, which improves demand and future offers.</p>
              </div>
            </div>

            {history.length === 0 ? (
              <EmptyState icon={<History size={26} />} title="No completed contracts yet">
                Your finished contracts will appear here with the reputation they earned.
              </EmptyState>
            ) : (
              <>
                <div className="og-history-summary">
                  <div>
                    <span className="og-history-number">{state.stats.contractsCompleted || history.length}</span>
                    <span>contracts completed</span>
                  </div>
                  <div>
                    <span className="og-history-number">{state.stats.contractsSigned}</span>
                    <span>signed all-time</span>
                  </div>
                </div>
                {history
                  .slice()
                  .reverse()
                  .map((contract) => (
                    <article key={contract.id} className="og-contract-card og-contract-card--history">
                      <div className="og-contract-body">
                        <div className="og-contract-top">
                          <div className="og-contract-customer">
                            <span className="og-contract-avatar" aria-hidden="true">
                              {(contract.customer || '?').slice(0, 1).toUpperCase()}
                            </span>
                            <div>
                              <div className="og-contract-customer-name">{contract.customer}</div>
                              <h4 className="og-contract-title">{contract.title}</h4>
                            </div>
                          </div>
                          <Chip tone="mint" icon={<CheckCircle2 size={12} />}>Completed</Chip>
                        </div>
                        <div className="og-contract-chips">
                          <Chip tone="neutral">{contract.gpuCount.toLocaleString('en-US')} GPUs</Chip>
                          <Chip tone="neutral">{contract.termMonths} months</Chip>
                          <Chip tone="neutral">{contract.priceMult.toFixed(2)}× rate</Chip>
                          <Chip tone="mint" icon={<BadgeCheck size={12} />}>+{contract.repReward} reputation</Chip>
                        </div>
                        <div className="og-history-foot">
                          Signed {contract.signedAtMonth}
                          {contract.signedAtMonth ? ' · ' : ''}
                          estimated contract value {formatMoney(estimateMonthly(contract) * contract.termMonths)}
                        </div>
                      </div>
                    </article>
                  ))}
              </>
            )}
          </div>
        ) : null}

        {/* Market snapshot */}
        <section className="og-market" aria-label="GPU on-demand rate snapshot">
          <div className="og-section-heading">
            <div>
              <h3>On-demand rate snapshot</h3>
              <p>Game rates track reported GPU cloud indexes. Street prices and cloud rates move weekly, so treat them as estimates.</p>
            </div>
          </div>
          <div className="og-market-strip">
            {GPU_ORDER.map((id) => {
              const spec = GPU_SPECS[id];
              return (
                <div key={id} className="og-market-card" style={{ ['--gpu-accent' as string]: spec.accent }}>
                  <div className="og-market-top">
                    <span className="og-market-dot" aria-hidden="true" />
                    <span className="og-market-name">{spec.shortName || spec.displayName}</span>
                  </div>
                  <div className="og-market-rate">
                    ${spec.baseRatePerGpuHr.toFixed(2)}<span>/GPU-hr</span>
                  </div>
                  <div className="og-market-note">{rateNoteFor(id)}</div>
                  <div className="og-market-meta">{spec.memoryGB} GB · rank {spec.rank}</div>
                </div>
              );
            })}
          </div>
          <div className="og-market-footnote">
            <TrendingUp size={14} />
            <span>
              Actual contract revenue uses the rate of the GPU allocated to it. For example, a rank-4 contract served by GB300 earns the GB300 rate × the contract’s price multiplier.
              {formatMoneyExact(derived.monthly.revenue)} estimated gross revenue this month before operations limits.
            </span>
          </div>
        </section>
      </div>
    </Sheet>
  );
}

export default ContractsPanel;
