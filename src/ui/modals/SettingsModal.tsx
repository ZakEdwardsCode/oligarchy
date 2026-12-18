import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  FileJson,
  Gauge,
  HardDrive,
  Info,
  Keyboard,
  Lock,
  MonitorSmartphone,
  Palette,
  Play,
  Plus,
  RefreshCw,
  Save,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  User,
  UserPlus,
  Users,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { useGame } from '../../game/store';
import { STAGES } from '../../game/catalog';
import {
  cx,
  formatMoney,
  formatMonthLabel,
  formatNumber,
} from '../../game/format';
import type { GameState } from '../../game/types';
import {
  Chip,
  InlineNotice,
  Kbd,
  Modal,
  Toggle,
} from '../panels/shared';

type SettingsTab = 'profile' | 'profiles' | 'backup' | 'preferences' | 'controls' | 'reset';

const ACCENTS: Array<{ value: string; label: string }> = [
  { value: '#FFC83D', label: 'Solar gold' },
  { value: '#FF8B3D', label: 'Tangerine' },
  { value: '#2EC4B6', label: 'Teal' },
  { value: '#24B47E', label: 'Mint' },
  { value: '#36A9E8', label: 'Sky blue' },
  { value: '#5B6CFF', label: 'Indigo' },
  { value: '#8B6CFF', label: 'Violet' },
  { value: '#FF8066', label: 'Coral' },
];

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

interface ImportPreview {
  profileName?: string;
  companyName?: string;
  funds?: number;
  stage?: number;
  gpuCount?: number;
  monthLabel?: string;
  exportedAt?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function initialsOf(company: string, name: string): string {
  const source = (company || name || 'O').trim();
  const words = source.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

function timeAgo(timestamp: number): string {
  if (!timestamp) return 'just now';
  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 45) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  return `${Math.floor(seconds / 86400)} d ago`;
}

function gpuCountFromState(state: Record<string, unknown>): number | undefined {
  if (!isRecord(state.racks)) return undefined;
  let total = 0;
  for (const value of Object.values(state.racks)) {
    if (!isRecord(value)) continue;
    const model = value.model;
    const units = typeof value.units === 'number' ? value.units : 0;
    if (typeof model !== 'string' || units <= 0) continue;
    if (model === 'GB200' || model === 'GB300' || model === 'VR') total += 72;
    else total += units * 8;
  }
  return total;
}

function parseImportPreview(text: string): { ok: true; preview: ImportPreview } | { ok: false; error: string } {
  if (!text.trim()) return { ok: false, error: 'Choose a JSON save file or paste the save data first.' };
  if (text.length > MAX_IMPORT_BYTES) return { ok: false, error: 'That save is larger than 5 MB. Oligarchy saves are much smaller, so this is probably not a valid save file.' };

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'That text is not valid JSON. Check that the whole file was copied, then try again.' };
  }
  if (!isRecord(parsed)) return { ok: false, error: 'This is not an Oligarchy save file.' };

  const stateRaw = isRecord(parsed.state) ? parsed.state : parsed;
  if (stateRaw.schemaVersion !== 1) {
    return { ok: false, error: `Unsupported save version (${String(stateRaw.schemaVersion ?? 'missing')}). This build reads schemaVersion 1 saves.` };
  }
  if (typeof stateRaw.funds !== 'number' || !isRecord(stateRaw.objects) || !isRecord(stateRaw.racks)) {
    return { ok: false, error: 'The save is missing required game data (funds, objects or racks).' };
  }

  const meta = isRecord(parsed.profile) ? parsed.profile : {};
  const calendar = isRecord(stateRaw.calendar) ? stateRaw.calendar : {};
  const year = typeof calendar.year === 'number' ? calendar.year : 2027;
  const month = typeof calendar.month === 'number' ? calendar.month : 0;

  return {
    ok: true,
    preview: {
      profileName: typeof meta.displayName === 'string' ? meta.displayName : undefined,
      companyName: typeof meta.companyName === 'string' ? meta.companyName : undefined,
      funds: stateRaw.funds,
      stage: typeof stateRaw.stage === 'number' ? stateRaw.stage : 0,
      gpuCount: gpuCountFromState(stateRaw),
      monthLabel: formatMonthLabel(year, month),
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : undefined,
    },
  };
}

const TABS: Array<{ id: SettingsTab; label: string; icon: ReactNode; danger?: boolean }> = [
  { id: 'profile', label: 'Profile', icon: <User size={16} /> },
  { id: 'profiles', label: 'Profiles', icon: <Users size={16} /> },
  { id: 'backup', label: 'Save & backup', icon: <HardDrive size={16} /> },
  { id: 'preferences', label: 'Preferences', icon: <Settings size={16} /> },
  { id: 'controls', label: 'Controls', icon: <Keyboard size={16} /> },
  { id: 'reset', label: 'Reset progress', icon: <RefreshCw size={16} />, danger: true },
];

const RESET_ITEMS = [
  'Funds, loan balance and reputation',
  'Racks, GPUs, upgrades, cooling upgrades and timers',
  'Contracts, offers and AI model training',
  'Certifications, stage progress, alerts and event log',
];

const KEPT_ITEMS = [
  'Profile name, company name and accent colour',
  'Preferences: reduced motion, fast test and sound',
  'The guided steps restart so you can replay the opening',
];

export function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const game = useGame();
  const {
    state,
    derived,
    profile,
    profiles,
    updateProfile,
    createProfile,
    switchProfile,
    deleteProfile,
    saveNow,
    exportSave,
    importSave,
    resetProgress,
    setReduceMotion,
    setFastTest,
    setSound,
  } = game;

  const [tab, setTab] = useState<SettingsTab>('profile');

  /* profile drafts */
  const [draftName, setDraftName] = useState(profile.displayName);
  const [draftCompany, setDraftCompany] = useState(profile.companyName);
  const [draftAccent, setDraftAccent] = useState(profile.accentColor || ACCENTS[0].value);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);

  /* profiles tab */
  const [newName, setNewName] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [profileNotice, setProfileNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  /* backup tab */
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importText, setImportText] = useState('');
  const [importPreview, setImportPreview] = useState<ImportPreview | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [importFileName, setImportFileName] = useState<string | null>(null);
  const [saveFlash, setSaveFlash] = useState(false);

  /* reset tab */
  const [resetArmed, setResetArmed] = useState(false);
  const contentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0 });
    if (tab !== 'reset') setResetArmed(false);
  }, [tab]);

  useEffect(() => {
    if (open) {
      setTab('profile');
      setProfileError(null);
      setProfileSaved(false);
      setDeleteId(null);
      setProfileNotice(null);
      setImportPreview(null);
      setImportError(null);
      setImportNotice(null);
      setImportText('');
      setImportFileName(null);
      setResetArmed(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setDraftName(profile.displayName);
    setDraftCompany(profile.companyName);
    setDraftAccent(profile.accentColor || ACCENTS[0].value);
    setProfileError(null);
  }, [open, profile.id, profile.displayName, profile.companyName, profile.accentColor]);

  useEffect(() => {
    if (!profileSaved) return;
    const timer = window.setTimeout(() => setProfileSaved(false), 3200);
    return () => window.clearTimeout(timer);
  }, [profileSaved]);

  useEffect(() => {
    if (!profileNotice) return;
    const timer = window.setTimeout(() => setProfileNotice(null), 4200);
    return () => window.clearTimeout(timer);
  }, [profileNotice]);

  useEffect(() => {
    if (!importNotice) return;
    const timer = window.setTimeout(() => setImportNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [importNotice]);

  const dirty =
    draftName.trim() !== profile.displayName ||
    draftCompany.trim() !== profile.companyName ||
    draftAccent !== (profile.accentColor || ACCENTS[0].value);

  const handleSaveProfile = () => {
    const displayName = draftName.trim();
    const companyName = draftCompany.trim();
    if (!companyName) {
      setProfileError('Company name cannot be empty.');
      return;
    }
    if (!displayName) {
      setProfileError('Display name cannot be empty.');
      return;
    }
    setProfileError(null);
    updateProfile({ displayName, companyName, accentColor: draftAccent });
    setProfileSaved(true);
  };

  const handleSwitch = (id: string) => {
    if (id === profile.id) return;
    switchProfile(id);
    setDeleteId(null);
    setProfileNotice({ tone: 'success', text: 'Profile switched. The map and panels now show that save.' });
  };

  const handleCreate = () => {
    if (profiles.length >= 3) return;
    createProfile(newName.trim() || 'Founder', newCompany.trim() || 'New Venture');
    setNewName('');
    setNewCompany('');
    setDeleteId(null);
    setProfileNotice({ tone: 'success', text: 'New local profile created.' });
  };

  const handleDelete = (id: string) => {
    if (profiles.length <= 1) return;
    deleteProfile(id);
    setDeleteId(null);
    setProfileNotice({ tone: 'success', text: 'Profile deleted. Other profiles were not changed.' });
  };

  const handleSaveNow = () => {
    saveNow();
    setSaveFlash(true);
    window.setTimeout(() => setSaveFlash(false), 2600);
  };

  const handleExport = () => {
    exportSave();
    setImportNotice({ tone: 'success', text: 'Download started. Keep the JSON file somewhere safe as a backup.' });
  };

  const handleFileChosen = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setImportNotice(null);
    setImportError(null);
    setImportPreview(null);
    if (file.size > MAX_IMPORT_BYTES) {
      setImportError('That file is larger than 5 MB, which is far above a normal Oligarchy save. Choose a different file.');
      return;
    }
    try {
      const text = await file.text();
      setImportText(text);
      setImportFileName(file.name);
    } catch {
      setImportError('The browser could not read that file. Try again or paste the JSON into the box below.');
    }
  };

  const handleCheckImport = () => {
    setImportNotice(null);
    const result = parseImportPreview(importText);
    if (!result.ok) {
      setImportError(result.error);
      setImportPreview(null);
      return;
    }
    setImportError(null);
    setImportPreview(result.preview);
  };

  const handleConfirmImport = () => {
    const result = importSave(importText);
    if (!result.ok) {
      setImportError(result.error ?? 'The save could not be imported.');
      setImportPreview(null);
      return;
    }
    setImportPreview(null);
    setImportText('');
    setImportFileName(null);
    setImportError(null);
    setImportNotice({ tone: 'success', text: 'Save imported. Your active profile now shows the imported campus.' });
  };

  const handleResetEverything = () => {
    resetProgress();
    setResetArmed(false);
    onClose();
  };

  const stageDef = STAGES[Math.min(state.stage, STAGES.length - 1)];
  const activeProfiles = useMemo(() => profiles.slice().sort((a, b) => (a.id === profile.id ? -1 : b.id === profile.id ? 1 : b.updatedAt - a.updatedAt)), [profiles, profile.id]);

  const tabTitle: Record<SettingsTab, { eyebrow: string; title: string; desc: string }> = {
    profile: { eyebrow: 'Local account', title: 'Founder profile', desc: 'Your name and company appear on the save and in the page header.' },
    profiles: { eyebrow: 'Local accounts', title: 'Your profiles', desc: 'Keep up to three separate campuses in this browser. No signup or password.' },
    backup: { eyebrow: 'Persistence', title: 'Save & backup', desc: 'Progress saves automatically. Export a JSON backup or restore one at any time.' },
    preferences: { eyebrow: 'Comfort & testing', title: 'Preferences', desc: 'Tune motion, sound and test speed. These preferences stay with this browser.' },
    controls: { eyebrow: 'Quick reference', title: 'Controls & shortcuts', desc: 'Everything is reachable with mouse or touch. These keys speed up play.' },
    reset: { eyebrow: 'Testing tools', title: 'Reset progress', desc: 'Start over from one pilot rack whenever you want to test the opening again.' },
  };

  const footer = (
    <div className="og-settings-foot">
      <span className="og-settings-foot-note">
        <HardDrive size={14} />
        Autosaves every 5 seconds to this browser. Nothing leaves your device.
      </span>
      <button type="button" className="og-ui-btn is-soft is-sm" onClick={onClose}>
        Close
      </button>
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      tall
      className="og-settings-modal"
      eyebrow="Workspace & account"
      title="Settings"
      subtitle="Profile, backups, preferences and testing controls."
      icon={<Settings size={21} />}
      footer={footer}
    >
      <div className="og-settings">
        <nav className="og-settings-nav" aria-label="Settings sections">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={cx('og-settings-nav-item', tab === item.id && 'is-active', item.danger && 'is-danger')}
              onClick={() => setTab(item.id)}
              aria-current={tab === item.id ? 'page' : undefined}
            >
              <span className="og-settings-nav-icon">{item.icon}</span>
              <span>{item.label}</span>
              <ChevronRight size={15} className="og-settings-nav-chev" />
            </button>
          ))}
          <div className="og-settings-nav-card">
            <div className="og-settings-nav-card-title"><Sparkles size={14} /> Current campus</div>
            <strong>{stageDef ? `Stage ${Math.min(state.stage + 1, STAGES.length)} · ${stageDef.name}` : 'Pilot'}</strong>
            <span>{formatMonthLabel(state.calendar.year, state.calendar.month)} · {formatNumber(derived.gpuCount)} GPUs</span>
          </div>
        </nav>

        <div className="og-settings-content" ref={contentRef}>
          <div className="og-settings-content-head">
            <div className="og-eyebrow">{tabTitle[tab].eyebrow}</div>
            <h3>{tabTitle[tab].title}</h3>
            <p>{tabTitle[tab].desc}</p>
          </div>

          {tab === 'profile' ? (
            <div className="og-settings-pane">
              <div className="og-profile-preview">
                <span className="og-profile-avatar" style={{ background: draftAccent }}>
                  {initialsOf(draftCompany, draftName)}
                </span>
                <div className="og-profile-preview-copy">
                  <strong>{draftCompany.trim() || 'Your company'}</strong>
                  <span>{draftName.trim() || 'Founder'} · Founder-operator</span>
                </div>
                <Chip tone="mint" icon={<CheckCircle2 size={12} />}>Local profile</Chip>
              </div>

              <div className="og-form-grid">
                <label className="og-field">
                  <span className="og-field-label">Display name</span>
                  <input
                    type="text"
                    className="og-ui-input"
                    value={draftName}
                    maxLength={40}
                    onChange={(event) => {
                      setDraftName(event.target.value);
                      setProfileError(null);
                    }}
                    placeholder="Founder"
                    autoComplete="off"
                  />
                </label>
                <label className="og-field">
                  <span className="og-field-label">Company name</span>
                  <input
                    type="text"
                    className="og-ui-input"
                    value={draftCompany}
                    maxLength={48}
                    onChange={(event) => {
                      setDraftCompany(event.target.value);
                      setProfileError(null);
                    }}
                    placeholder="Lumen Compute"
                    autoComplete="organization"
                  />
                </label>
              </div>

              <div className="og-field">
                <span className="og-field-label"><Palette size={14} /> Accent colour</span>
                <div className="og-swatches" role="group" aria-label="Profile accent colour">
                  {ACCENTS.map((accent) => (
                    <button
                      key={accent.value}
                      type="button"
                      className={cx('og-swatch', draftAccent === accent.value && 'is-active')}
                      style={{ background: accent.value }}
                      aria-label={accent.label}
                      aria-pressed={draftAccent === accent.value}
                      title={accent.label}
                      onClick={() => setDraftAccent(accent.value)}
                    >
                      {draftAccent === accent.value ? <Check size={16} strokeWidth={3} /> : null}
                    </button>
                  ))}
                </div>
                <span className="og-field-hint">Used for your avatar and small highlights in menus.</span>
              </div>

              {profileError ? (
                <InlineNotice tone="error" icon={<AlertTriangle size={16} />}>{profileError}</InlineNotice>
              ) : null}
              {profileSaved ? (
                <InlineNotice tone="success" icon={<CheckCircle2 size={16} />}>Profile saved.</InlineNotice>
              ) : null}

              <div className="og-settings-actions">
                <button type="button" className="og-ui-btn is-primary" disabled={!dirty} onClick={handleSaveProfile}>
                  <Save size={16} />
                  {dirty ? 'Save profile' : 'Profile up to date'}
                </button>
                {dirty ? (
                  <button
                    type="button"
                    className="og-ui-btn is-ghost"
                    onClick={() => {
                      setDraftName(profile.displayName);
                      setDraftCompany(profile.companyName);
                      setDraftAccent(profile.accentColor || ACCENTS[0].value);
                      setProfileError(null);
                    }}
                  >
                    Discard changes
                  </button>
                ) : null}
              </div>

              <p className="og-settings-fineprint">
                <Lock size={13} /> Oligarchy uses local profiles stored in this browser. There is no online login and no server account.
              </p>
            </div>
          ) : null}

          {tab === 'profiles' ? (
            <div className="og-settings-pane">
              {profileNotice ? (
                <InlineNotice tone={profileNotice.tone} icon={profileNotice.tone === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}>
                  {profileNotice.text}
                </InlineNotice>
              ) : null}

              <div className="og-profile-list">
                {activeProfiles.map((item) => {
                  const active = item.id === profile.id;
                  const confirming = deleteId === item.id;
                  return (
                    <article key={item.id} className={cx('og-profile-row', active && 'is-active')}>
                      <span className="og-profile-avatar og-profile-avatar--sm" style={{ background: item.accentColor || ACCENTS[0].value }}>
                        {initialsOf(item.companyName, item.displayName)}
                      </span>
                      <div className="og-profile-row-copy">
                        <div className="og-profile-row-name">
                          <strong>{item.companyName}</strong>
                          {active ? <Chip tone="mint">Active</Chip> : null}
                        </div>
                        <span>{item.displayName} · updated {timeAgo(item.updatedAt)}</span>
                      </div>
                      <div className="og-profile-row-actions">
                        {!active ? (
                          <button type="button" className="og-ui-btn is-soft is-sm" onClick={() => handleSwitch(item.id)}>
                            Switch
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="og-icon-btn og-icon-btn--danger"
                          aria-label={`Delete profile ${item.companyName}`}
                          title={profiles.length <= 1 ? 'At least one profile is required' : `Delete ${item.companyName}`}
                          disabled={profiles.length <= 1}
                          onClick={() => setDeleteId(confirming ? null : item.id)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                      {confirming ? (
                        <div className="og-profile-delete" role="alertdialog" aria-label="Confirm profile deletion">
                          <AlertTriangle size={16} />
                          <div>
                            <strong>Delete “{item.companyName}”?</strong>
                            <span>This removes its save, upgrades and contracts from this browser. It cannot be undone.</span>
                          </div>
                          <div className="og-profile-delete-actions">
                            <button type="button" className="og-ui-btn is-ghost is-sm" onClick={() => setDeleteId(null)}>
                              Keep
                            </button>
                            <button type="button" className="og-ui-btn is-danger is-sm" onClick={() => handleDelete(item.id)}>
                              Delete profile
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </article>
                  );
                })}
              </div>

              <div className="og-profile-create">
                <div className="og-profile-create-head">
                  <span className="og-profile-create-icon"><UserPlus size={18} /></span>
                  <div>
                    <strong>New local profile</strong>
                    <span>{profiles.length >= 3 ? 'The browser limit of 3 profiles is reached. Delete one to add another.' : `${profiles.length} of 3 slots used. New profiles start at the Pilot stage.`}</span>
                  </div>
                </div>
                {profiles.length < 3 ? (
                  <>
                    <div className="og-form-grid">
                      <label className="og-field">
                        <span className="og-field-label">Display name</span>
                        <input
                          type="text"
                          className="og-ui-input"
                          value={newName}
                          maxLength={40}
                          placeholder="Founder"
                          onChange={(event) => setNewName(event.target.value)}
                        />
                      </label>
                      <label className="og-field">
                        <span className="og-field-label">Company name</span>
                        <input
                          type="text"
                          className="og-ui-input"
                          value={newCompany}
                          maxLength={48}
                          placeholder="New Venture"
                          onChange={(event) => setNewCompany(event.target.value)}
                        />
                      </label>
                    </div>
                    <div className="og-settings-actions">
                      <button type="button" className="og-ui-btn is-primary" onClick={handleCreate}>
                        <Plus size={16} />
                        Create profile
                      </button>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          ) : null}

          {tab === 'backup' ? (
            <div className="og-settings-pane">
              {importNotice ? (
                <InlineNotice tone={importNotice.tone} icon={importNotice.tone === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}>
                  {importNotice.text}
                </InlineNotice>
              ) : null}

              <div className="og-backup-grid">
                <section className="og-backup-card">
                  <span className="og-backup-icon tone-mint"><Save size={19} /></span>
                  <h4>Save now</h4>
                  <p>Progress autosaves every 5 seconds and when you leave the page. Save now writes the current state immediately.</p>
                  <button type="button" className="og-ui-btn is-soft" onClick={handleSaveNow}>
                    {saveFlash ? <Check size={16} /> : <Save size={16} />}
                    {saveFlash ? 'Saved' : 'Save now'}
                  </button>
                </section>
                <section className="og-backup-card">
                  <span className="og-backup-icon tone-blue"><Download size={19} /></span>
                  <h4>Export save</h4>
                  <p>Download a readable JSON file with your profile, game state and a timestamp. Use it as a backup or to move between browsers.</p>
                  <button type="button" className="og-ui-btn is-soft" onClick={handleExport}>
                    <Download size={16} />
                    Export save (.json)
                  </button>
                </section>
              </div>

              <section className="og-import-card">
                <div className="og-import-head">
                  <span className="og-backup-icon tone-violet"><Upload size={19} /></span>
                  <div>
                    <h4>Import a save</h4>
                    <p>Only JSON from Oligarchy is read. Importing replaces the current progress of <strong>{profile.companyName}</strong>.</p>
                  </div>
                </div>

                <div className="og-import-inputs">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    className="og-visually-hidden"
                    onChange={handleFileChosen}
                    aria-label="Choose a JSON save file"
                  />
                  <button type="button" className="og-ui-btn is-ghost" onClick={() => fileInputRef.current?.click()}>
                    <FileJson size={16} />
                    {importFileName ? `Chosen: ${importFileName}` : 'Choose JSON file…'}
                  </button>
                  <span className="og-import-or">or paste JSON below</span>
                </div>

                <textarea
                  className="og-ui-textarea og-import-textarea"
                  value={importText}
                  spellCheck={false}
                  placeholder='{ "schemaVersion": 1, "profile": { … }, "state": { … } }'
                  rows={5}
                  aria-label="Save JSON to import"
                  onChange={(event) => {
                    setImportText(event.target.value);
                    setImportPreview(null);
                    setImportError(null);
                    setImportFileName(null);
                    setImportNotice(null);
                  }}
                />

                {importError ? (
                  <InlineNotice tone="error" icon={<AlertTriangle size={16} />}>{importError}</InlineNotice>
                ) : null}

                {importPreview ? (
                  <div className="og-import-preview" role="alertdialog" aria-label="Confirm save import">
                    <div className="og-import-preview-head">
                      <span className="og-backup-icon tone-amber"><AlertTriangle size={18} /></span>
                      <div>
                        <strong>Replace current progress?</strong>
                        <span>Review the file summary before importing. This cannot be undone unless you exported a backup first.</span>
                      </div>
                    </div>
                    <div className="og-import-preview-grid">
                      {importPreview.companyName ? <div><span>Company</span><strong>{importPreview.companyName}</strong></div> : null}
                      {importPreview.profileName ? <div><span>Founder</span><strong>{importPreview.profileName}</strong></div> : null}
                      {typeof importPreview.stage === 'number' ? <div><span>Stage</span><strong>Stage {Math.min(STAGES.length, importPreview.stage + 1)} · {STAGES[Math.min(importPreview.stage, STAGES.length - 1)]?.name ?? 'Pilot'}</strong></div> : null}
                      {typeof importPreview.funds === 'number' ? <div><span>Cash</span><strong>{formatMoney(importPreview.funds)}</strong></div> : null}
                      {typeof importPreview.gpuCount === 'number' ? <div><span>GPUs</span><strong>{formatNumber(importPreview.gpuCount)}</strong></div> : null}
                      {importPreview.monthLabel ? <div><span>Calendar</span><strong>{importPreview.monthLabel}</strong></div> : null}
                      {importPreview.exportedAt ? <div><span>Exported</span><strong>{importPreview.exportedAt.slice(0, 10)}</strong></div> : null}
                    </div>
                    <div className="og-import-preview-actions">
                      <button type="button" className="og-ui-btn is-ghost is-sm" onClick={() => setImportPreview(null)}>
                        Cancel
                      </button>
                      <button type="button" className="og-ui-btn is-primary is-sm" onClick={handleConfirmImport}>
                        <Upload size={15} />
                        Import &amp; replace progress
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="og-settings-actions">
                    <button type="button" className="og-ui-btn is-primary" onClick={handleCheckImport} disabled={!importText.trim()}>
                      <FileJson size={16} />
                      Check file
                    </button>
                    <span className="og-field-hint">Valid files are checked before anything is replaced. Maximum size: 5 MB.</span>
                  </div>
                )}
              </section>

              <p className="og-settings-fineprint">
                <ShieldCheck size={13} /> Import reads JSON data only. It never runs code from a file. If a save cannot be read, your current progress stays untouched.
              </p>
            </div>
          ) : null}

          {tab === 'preferences' ? (
            <div className="og-settings-pane">
              <div className="og-pref-list">
                <Toggle
                  checked={state.settings.reduceMotion}
                  onChange={setReduceMotion}
                  label="Reduce motion"
                  description="Slows or stops ambient map drift, fans, steam and UI entrance animations. Recommended if motion makes you uncomfortable."
                  icon={<MonitorSmartphone size={18} />}
                />
                <Toggle
                  checked={state.settings.fastTest}
                  onChange={setFastTest}
                  label="Fast test mode"
                  description="Runs the simulation and construction timers ×8 faster for checking late-game systems. Clearly a testing tool, not part of normal balance."
                  icon={<Zap size={18} />}
                />
                <Toggle
                  checked={state.settings.sound}
                  onChange={setSound}
                  label="Sound"
                  description="Soft feedback sounds are optional and start off. The game is fully readable with sound disabled."
                  icon={<Volume2 size={18} />}
                />
              </div>

              <div className="og-pref-note">
                <Info size={17} />
                <div>
                  <strong>Saved with this browser</strong>
                  <p>Preferences apply to every profile in this browser. The current speed, pause state and camera position are never stored as preferences.</p>
                </div>
              </div>

              <div className="og-pref-summary">
                <div><span>Current speed</span><strong>{state.paused || state.speed === 0 ? 'Paused' : `${state.speed}×`}</strong></div>
                <div><span>Clock</span><strong>{formatMonthLabel(state.calendar.year, state.calendar.month)}</strong></div>
                <div><span>Season</span><strong>{[11, 0, 1].includes(state.calendar.month) ? 'Winter' : [5, 6, 7].includes(state.calendar.month) ? 'Summer' : 'Mild'}</strong></div>
                <div><span>Test multiplier</span><strong>{state.settings.fastTest ? '×8 active' : 'Off'}</strong></div>
              </div>
            </div>
          ) : null}

          {tab === 'controls' ? (
            <div className="og-settings-pane">
              <div className="og-controls-grid">
                <div className="og-controls-group">
                  <h4><Gauge size={16} /> Simulation</h4>
                  <div className="og-control-row"><span>Pause or resume</span><Kbd>Space</Kbd></div>
                  <div className="og-control-row"><span>Run at 1× speed</span><Kbd>1</Kbd></div>
                  <div className="og-control-row"><span>Run at 2× speed</span><Kbd>2</Kbd></div>
                  <div className="og-control-row"><span>Run at 4× speed</span><Kbd>3</Kbd></div>
                  <div className="og-control-row"><span>Toggle flow overlay</span><Kbd>F</Kbd></div>
                  <div className="og-control-row"><span>Close drawer, panel or modal</span><Kbd>Esc</Kbd></div>
                </div>
                <div className="og-controls-group">
                  <h4><MonitorSmartphone size={16} /> Map &amp; pointer</h4>
                  <div className="og-control-row"><span>Pan the campus</span><span className="og-control-text">Drag empty ground or use one finger</span></div>
                  <div className="og-control-row"><span>Zoom in or out</span><span className="og-control-text">Mouse wheel or pinch</span></div>
                  <div className="og-control-row"><span>Inspect an object or rack</span><span className="og-control-text">Click or tap it</span></div>
                  <div className="og-control-row"><span>Open the hall view</span><span className="og-control-text">Click a hall floor or an empty rack slot</span></div>
                  <div className="og-control-row"><span>Reset camera</span><span className="og-control-text">Double-click empty ground</span></div>
                  <div className="og-control-row"><span>Move around by keyboard</span><span className="og-control-text">Use Operations → Directory</span></div>
                </div>
              </div>
              <div className="og-pref-note">
                <Keyboard size={17} />
                <div>
                  <strong>Shortcuts pause while you type</strong>
                  <p>Keys such as Space, F and the number keys do nothing while a text field has focus, so searching and editing profiles stay safe.</p>
                </div>
              </div>
            </div>
          ) : null}

          {tab === 'reset' ? (
            <div className="og-settings-pane">
              <div className="og-reset-overview">
                <div className="og-reset-current">
                  <div className="og-reset-current-head">
                    <span className="og-backup-icon tone-blue"><Gauge size={19} /></span>
                    <div>
                      <span>Current progress</span>
                      <strong>{profile.companyName}</strong>
                    </div>
                  </div>
                  <div className="og-reset-stats">
                    <div><span>Stage</span><strong>{Math.min(state.stage + 1, STAGES.length)} · {stageDef?.name ?? 'Pilot'}</strong></div>
                    <div><span>Cash</span><strong>{formatMoney(state.funds)}</strong></div>
                    <div><span>GPUs</span><strong>{formatNumber(derived.gpuCount)}</strong></div>
                    <div><span>Active contracts</span><strong>{state.contracts.length}</strong></div>
                  </div>
                </div>

                <div className="og-reset-columns">
                  <div className="og-reset-col is-cleared">
                    <h4><RefreshCw size={15} /> What resets</h4>
                    <ul>
                      {RESET_ITEMS.map((item) => (
                        <li key={item}><X size={13} />{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="og-reset-col is-kept">
                    <h4><ShieldCheck size={15} /> What stays</h4>
                    <ul>
                      {KEPT_ITEMS.map((item) => (
                        <li key={item}><Check size={13} />{item}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="og-reset-return">
                  <Clock size={15} />
                  <span>After reset you return to <strong>January 2027</strong> with <strong>$650,000</strong>, one pilot rack with 16 H100 GPUs, three staff and fresh starter offers.</span>
                </div>
              </div>

              {!resetArmed ? (
                <div className="og-reset-start">
                  <button type="button" className="og-ui-btn is-danger" onClick={() => setResetArmed(true)}>
                    <RefreshCw size={16} />
                    Reset progress…
                  </button>
                  <span className="og-field-hint">Nothing changes until you confirm in the next step.</span>
                </div>
              ) : (
                <div className="og-reset-confirm" role="alertdialog" aria-label="Confirm reset everything">
                  <div className="og-reset-confirm-head">
                    <span className="og-reset-confirm-icon"><AlertTriangle size={21} /></span>
                    <div>
                      <strong>Reset everything?</strong>
                      <span>This wipes {profile.companyName}’s campus immediately and starts a fresh Pilot run. It cannot be undone.</span>
                    </div>
                  </div>
                  <div className="og-reset-confirm-note">
                    Want a safety copy first? Cancel, export a save in <button type="button" className="og-link-btn" onClick={() => setTab('backup')}>Save &amp; backup</button>, then come back.
                  </div>
                  <div className="og-reset-confirm-actions">
                    <button type="button" className="og-ui-btn is-ghost" onClick={() => setResetArmed(false)}>
                      Cancel
                    </button>
                    <button type="button" className="og-ui-btn is-danger-solid" onClick={handleResetEverything}>
                      <RefreshCw size={16} />
                      Reset everything
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}

export default SettingsModal;
