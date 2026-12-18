import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  Cpu,
  Droplets,
  ExternalLink,
  Leaf,
  Lock,
  Network,
  Search,
  Sparkles,
  Target,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { useGame } from '../../game/store';
import { FIELD_GUIDE_ENTRIES } from '../../game/fieldGuide';
import { cx } from '../../game/format';
import type { FieldGuideEntry } from '../../game/types';
import { Chip, Modal, ProgressBar, type Tone } from './shared';

type GuideCategory = FieldGuideEntry['category'];
type FilterCategory = 'All' | GuideCategory;

const CATEGORIES: FilterCategory[] = [
  'All',
  'Power',
  'Cooling & Water',
  'Compute',
  'Network',
  'Operations & Money',
  'Sustainability',
];

const CATEGORY_TONE: Record<GuideCategory, Tone> = {
  Power: 'gold',
  'Cooling & Water': 'blue',
  Compute: 'coral',
  Network: 'indigo',
  'Operations & Money': 'mint',
  Sustainability: 'mint',
};

function CategoryIcon({ category, size = 15 }: { category: FilterCategory; size?: number }) {
  switch (category) {
    case 'Power':
      return <Zap size={size} />;
    case 'Cooling & Water':
      return <Droplets size={size} />;
    case 'Compute':
      return <Cpu size={size} />;
    case 'Network':
      return <Network size={size} />;
    case 'Operations & Money':
      return <Wallet size={size} />;
    case 'Sustainability':
      return <Leaf size={size} />;
    default:
      return <BookOpen size={size} />;
  }
}

function WordmarkOrnament() {
  return (
    <span className="og-guide-ornament" aria-hidden="true">
      <Sparkles size={14} />
    </span>
  );
}

export function FieldGuidePanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, markGuideRead } = useGame();
  const [category, setCategory] = useState<FilterCategory>('All');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detailPaneRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    detailPaneRef.current?.scrollTo({ top: 0 });
  }, [selectedId]);

  const unlockedTokens = useMemo(() => new Set(state.fieldGuide.unlocked), [state.fieldGuide.unlocked]);
  const readTokens = useMemo(() => new Set(state.fieldGuide.read), [state.fieldGuide.read]);

  const entries = useMemo(
    () =>
      FIELD_GUIDE_ENTRIES.map((entry) => {
        const unlocked = entry.unlock.length === 0 || entry.unlock.some((token) => unlockedTokens.has(token));
        return { entry, unlocked, read: unlocked && readTokens.has(entry.id) };
      }),
    [unlockedTokens, readTokens],
  );

  const unlockedCount = entries.filter((item) => item.unlocked).length;
  const readCount = entries.filter((item) => item.read).length;
  const totalCount = entries.length;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter(({ entry, unlocked }) => {
      if (category !== 'All' && entry.category !== category) return false;
      if (!q) return true;
      if (entry.title.toLowerCase().includes(q) || entry.category.toLowerCase().includes(q)) return true;
      if (!unlocked) return false;
      return (
        entry.summary.toLowerCase().includes(q) ||
        entry.body.toLowerCase().includes(q) ||
        entry.realNumber.toLowerCase().includes(q) ||
        entry.tryIt.toLowerCase().includes(q)
      );
    });
  }, [entries, category, query]);

  const visibleIds = useMemo(() => visible.map((item) => item.entry.id).join('|'), [visible]);

  useEffect(() => {
    if (!open) return;
    if (selectedId && visible.some((item) => item.entry.id === selectedId)) return;
    const firstUnlocked = visible.find((item) => item.unlocked);
    setSelectedId((firstUnlocked ?? visible[0])?.entry.id ?? null);
  }, [open, visibleIds, selectedId, visible]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setCategory('All');
    }
  }, [open]);

  const selectedItem = visible.find((item) => item.entry.id === selectedId) ?? null;
  const selectedEntry = selectedItem?.entry ?? null;
  const selectedUnlocked = selectedItem?.unlocked ?? false;
  const selectedRead = selectedItem?.read ?? false;

  const grouped = useMemo(() => {
    const groups = new Map<GuideCategory, typeof visible>();
    for (const item of visible) {
      const key = item.entry.category;
      const list = groups.get(key) ?? [];
      list.push(item);
      groups.set(key, list);
    }
    for (const list of groups.values()) {
      list.sort((a, b) => Number(b.unlocked) - Number(a.unlocked));
    }
    return CATEGORIES.filter((cat): cat is GuideCategory => cat !== 'All' && groups.has(cat)).map((cat) => ({
      category: cat,
      items: groups.get(cat) ?? [],
    }));
  }, [visible]);

  const categoryCounts = useMemo(() => {
    const map: Record<FilterCategory, number> = {
      All: FIELD_GUIDE_ENTRIES.length,
      Power: 0,
      'Cooling & Water': 0,
      Compute: 0,
      Network: 0,
      'Operations & Money': 0,
      Sustainability: 0,
    };
    for (const item of entries) {
      if (item.unlocked) map[item.entry.category] += 1;
    }
    return map;
  }, [entries]);

  const paragraphs = selectedEntry && selectedUnlocked ? selectedEntry.body.split(/\n\s*\n/).filter((part) => part.trim().length > 0) : [];

  const headerBadge = (
    <div className="og-guide-headcount" aria-label={`${unlockedCount} of ${totalCount} field notes unlocked`}>
      <div className="og-guide-headcount-ring">
        <svg viewBox="0 0 36 36" width="36" height="36" aria-hidden="true">
          <circle cx="18" cy="18" r="15" fill="none" stroke="rgba(31,42,55,.1)" strokeWidth="4" />
          <circle
            cx="18"
            cy="18"
            r="15"
            fill="none"
            stroke="#24B47E"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={`${Math.max(0.001, unlockedCount / Math.max(1, totalCount)) * 94.25} 94.25`}
            transform="rotate(-90 18 18)"
          />
        </svg>
        <BookOpen size={14} />
      </div>
      <div>
        <strong>{unlockedCount} / {totalCount}</strong>
        <span>field notes unlocked</span>
      </div>
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      tall
      className="og-guide-modal"
      eyebrow="Learn while you build"
      title="Field Guide"
      subtitle="Short, sourced notes on the real machinery behind your campus. Notes unlock as you build."
      icon={<BookOpen size={21} />}
      headerExtra={headerBadge}
    >
      <div className="og-guide">
        <aside className="og-guide-side" aria-label="Field guide topics">
          <div className="og-guide-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              className="og-ui-input"
              placeholder="Search the guide…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Search field guide"
            />
            {query ? (
              <button type="button" className="og-guide-search-clear" aria-label="Clear search" onClick={() => setQuery('')}>
                <X size={14} />
              </button>
            ) : null}
          </div>

          <div className="og-guide-cats" role="tablist" aria-label="Field guide categories">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={category === cat}
                className={cx('og-guide-cat', category === cat && 'is-active')}
                onClick={() => setCategory(cat)}
              >
                <CategoryIcon category={cat} size={14} />
                <span>{cat === 'Cooling & Water' ? 'Cooling' : cat === 'Operations & Money' ? 'Operations' : cat}</span>
                <span className="og-guide-cat-count">{categoryCounts[cat]}</span>
              </button>
            ))}
          </div>

          <div className="og-guide-list">
            {grouped.length === 0 ? (
              <div className="og-guide-noresults">
                <Search size={20} />
                <strong>No matching notes</strong>
                <span>Try a different word or category. Locked notes reveal their content once unlocked.</span>
              </div>
            ) : (
              grouped.map((group) => (
                <section key={group.category} className="og-guide-group">
                  {category === 'All' ? (
                    <div className="og-guide-group-title">
                      <span>{group.category}</span>
                      <span>{group.items.filter((item) => item.unlocked).length}/{group.items.length}</span>
                    </div>
                  ) : null}
                  {group.items.map(({ entry, unlocked, read }) => (
                    <button
                      key={entry.id}
                      type="button"
                      className={cx(
                        'og-guide-item',
                        selectedId === entry.id && 'is-selected',
                        !unlocked && 'is-locked',
                      )}
                      onClick={() => setSelectedId(entry.id)}
                      aria-current={selectedId === entry.id ? 'true' : undefined}
                    >
                      <span className={cx('og-guide-item-icon', `tone-${CATEGORY_TONE[entry.category]}`)}>
                        {unlocked ? <CategoryIcon category={entry.category} size={15} /> : <Lock size={14} />}
                      </span>
                      <span className="og-guide-item-copy">
                        <span className="og-guide-item-title">{entry.title}</span>
                        <span className="og-guide-item-sub">
                          {unlocked ? entry.realNumber : 'Unlocks as you build'}
                        </span>
                      </span>
                      {unlocked ? (
                        read ? (
                          <span className="og-guide-read-dot is-read" title="Read">
                            <Check size={12} />
                          </span>
                        ) : (
                          <span className="og-guide-read-dot" title="Unread" />
                        )
                      ) : (
                        <Lock size={13} className="og-guide-item-lock" />
                      )}
                    </button>
                  ))}
                </section>
              ))
            )}
          </div>

          <div className="og-guide-side-foot">
            <div className="og-guide-readprogress">
              <div className="og-guide-readprogress-top">
                <span>Read progress</span>
                <strong>{readCount}/{unlockedCount || 0}</strong>
              </div>
              <ProgressBar value={unlockedCount > 0 ? readCount / unlockedCount : 0} tone="indigo" thin label="Read progress" />
            </div>
            <p>Real figures come from public references. Game rules and prices are labeled in the drawers.</p>
          </div>
        </aside>

        <main className="og-guide-detail-pane" aria-live="polite" ref={detailPaneRef}>
          {!selectedEntry ? (
            <div className="og-guide-empty">
              <span className="og-guide-empty-icon"><BookOpen size={28} /></span>
              <h3>Choose a field note</h3>
              <p>Pick a topic on the left to learn what the equipment does, what it costs in the real world, and how it behaves in your campus.</p>
            </div>
          ) : !selectedUnlocked ? (
            <div className="og-guide-empty og-guide-empty--locked">
              <span className="og-guide-empty-icon"><Lock size={26} /></span>
              <Chip tone={CATEGORY_TONE[selectedEntry.category]}>{selectedEntry.category}</Chip>
              <h3>Unlocks as you build</h3>
              <p>
                This note covers <strong>{selectedEntry.title}</strong>. Build or use the related equipment, contract or upgrade and the full explanation will open here.
              </p>
              <div className="og-guide-locked-tip">
                <WordmarkOrnament />
                <span>Keep following the stage objectives. Every new system on the map unlocks real-world notes.</span>
              </div>
            </div>
          ) : (
            <article className="og-guide-detail">
              <div className="og-guide-detail-head">
                <div className="og-guide-detail-chips">
                  <Chip tone={CATEGORY_TONE[selectedEntry.category]} icon={<CategoryIcon category={selectedEntry.category} size={12} />}>
                    {selectedEntry.category}
                  </Chip>
                  {selectedRead ? (
                    <Chip tone="mint" icon={<CheckCircle2 size={12} />}>Read</Chip>
                  ) : (
                    <Chip tone="neutral">Unread</Chip>
                  )}
                </div>
                <h3 className="og-guide-detail-title">{selectedEntry.title}</h3>
                <p className="og-guide-detail-summary">{selectedEntry.summary}</p>
              </div>

              <div className="og-guide-realnumber">
                <span className="og-guide-realnumber-label">Real-world number</span>
                <strong>{selectedEntry.realNumber}</strong>
              </div>

              <div className="og-guide-body">
                {paragraphs.map((part, index) => (
                  <p key={index}>{part}</p>
                ))}
              </div>

              <div className="og-guide-try">
                <span className="og-guide-try-icon"><Target size={18} /></span>
                <div>
                  <div className="og-guide-try-label">Try it in Oligarchy</div>
                  <p>{selectedEntry.tryIt}</p>
                </div>
              </div>

              <div className="og-guide-detail-actions">
                <button
                  type="button"
                  className={cx('og-ui-btn', selectedRead ? 'is-soft' : 'is-primary')}
                  onClick={() => markGuideRead(selectedEntry.id)}
                  aria-pressed={selectedRead}
                  disabled={selectedRead}
                >
                  {selectedRead ? <Check size={16} /> : <BookOpen size={16} />}
                  {selectedRead ? 'Read' : 'Mark as read'}
                </button>
                {selectedEntry.sourceUrl ? (
                  <a
                    className="og-guide-source"
                    href={selectedEntry.sourceUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    Source: {selectedEntry.sourceLabel || 'public reference'}
                    <ExternalLink size={14} />
                    <ArrowUpRight size={13} className="og-guide-source-arrow" />
                  </a>
                ) : (
                  <span className="og-guide-source og-guide-source--plain">Source: {selectedEntry.sourceLabel}</span>
                )}
              </div>

              <div className="og-guide-detail-foot">
                <Sparkles size={14} />
                <span>Unlocked field notes stay available even after you upgrade the equipment.</span>
              </div>
            </article>
          )}
        </main>
      </div>
    </Modal>
  );
}

export default FieldGuidePanel;
