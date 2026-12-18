/* Oligarchy persistence layer: safe localStorage access, profile envelopes, hydration, import/export. */

import { createInitialState } from './initialState';
import type {
  Alert,
  BuildJob,
  CertId,
  ContractState,
  GameState,
  GlobalCardId,
  GpuModelId,
  HallId,
  LedgerHistoryPoint,
  LedgerMonth,
  ObjectId,
  ObjectState,
  PlayerProfile,
  PlayerProfileMeta,
  RackQueueItem,
  RackState,
  SavedPayload,
} from './types';

export const PROFILES_KEY = 'oligarchy.profiles.v1';
export const ACTIVE_PROFILE_KEY = 'oligarchy.activeProfile.v1';
export const BACKUP_PREFIX = 'oligarchy.backup.';
export const MAX_PROFILES = 3;
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const DEFAULT_ACCENT = '#FFC83D';

const GPU_IDS: readonly GpuModelId[] = ['H100', 'H200', 'MI300X', 'B200', 'GB200', 'GB300', 'VR'];
const HALL_IDS: readonly HallId[] = ['pilot-hall', 'hall-a', 'hall-b', 'hall-c', 'hall-d'];
const GLOBAL_IDS: readonly GlobalCardId[] = ['containment', 'rdhx', 'dlc', 'warmWater45', 'immersion'];
const CERT_IDS: readonly CertId[] = ['tier3', 'soc2', 'tier4', 'iso27001', 'iso50001', 'iso14001'];
const RACK_ACTIONS = ['addNode', 'retrofit', 'installRackScale', 'decommission'] as const;

export interface ProfileStore {
  activeId: string;
  profiles: PlayerProfile[];
}

export interface SaveResult {
  ok: boolean;
  error?: string;
}

export interface ProfileMutationResult {
  ok: boolean;
  store?: ProfileStore;
  profile?: PlayerProfile;
  error?: string;
}

export interface ImportResult {
  ok: boolean;
  profile?: PlayerProfile;
  error?: string;
}

/* ------------------------------------------------------------------ */
/* Small runtime-safe readers                                          */
/* ------------------------------------------------------------------ */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function num(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function str(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function oneOf<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return typeof value === 'string' && (options as readonly string[]).includes(value) ? (value as T) : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function cleanStringList(value: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(value)) return [...fallback];
  return Array.from(new Set(value.filter((v): v is string => typeof v === 'string')));
}

function safeAccent(value: unknown, fallback = DEFAULT_ACCENT): string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value.toUpperCase() : fallback;
}

function generateId(prefix = 'profile'): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `${prefix}-${crypto.randomUUID()}`;
    }
  } catch {
    // ignore and use fallback
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined') return null;
    if (!('localStorage' in window)) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

function errorMessage(error: unknown): string {
  try {
    const name = error instanceof DOMException ? error.name : isRecord(error) ? String(error.name ?? '') : '';
    const code = isRecord(error) && typeof error.code === 'number' ? error.code : 0;
    if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED' || code === 22 || code === 1014) {
      return 'Storage is full. Export your save, then free some browser storage.';
    }
  } catch {
    // ignore inspection errors
  }
  return 'Saving is unavailable in this browser. Your session is kept in memory; export it to keep a copy.';
}

/** True if the value looks like a real game state (used by import validation). */
export function looksLikeSaveState(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  return (
    value.schemaVersion === 1 &&
    isRecord(value.objects) &&
    isRecord(value.racks) &&
    isRecord(value.calendar) &&
    typeof value.funds === 'number' &&
    Number.isFinite(value.funds)
  );
}

/* ------------------------------------------------------------------ */
/* Hydration / migration                                               */
/* ------------------------------------------------------------------ */

function sanitizeBuildJob(value: unknown): BuildJob | undefined {
  if (!isRecord(value)) return undefined;
  const kind = oneOf(value.kind, ['object', 'global', 'cert'] as const, 'object');
  const targetTier = Math.round(num(value.targetTier, 1));
  const totalSec = Math.max(0.1, num(value.totalSec, 1));
  return {
    kind,
    targetTier,
    remainingSec: Math.max(0, num(value.remainingSec, totalSec)),
    totalSec,
    name: str(value.name, 'Upgrade'),
  };
}

function sanitizeRackQueue(value: unknown): RackQueueItem[] {
  if (!Array.isArray(value)) return [];
  const out: RackQueueItem[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const action = oneOf(item.action, RACK_ACTIONS, 'addNode');
    const targetModel =
      typeof item.targetModel === 'string' && (GPU_IDS as readonly string[]).includes(item.targetModel)
        ? (item.targetModel as GpuModelId)
        : undefined;
    const totalSec = Math.max(0.1, num(item.totalSec, 2));
    out.push({
      action,
      targetModel,
      remainingSec: Math.max(0, num(item.remainingSec, totalSec)),
      totalSec,
      costPaid: Math.max(0, num(item.costPaid, 0)),
      label: str(item.label, 'Queued action'),
    });
  }
  return out;
}

function sanitizeContract(value: unknown): ContractState | null {
  if (!isRecord(value)) return null;
  const id = str(value.id, '');
  if (!id) return null;
  const gpuCount = Math.max(0, Math.round(num(value.gpuCount, 0)));
  const termMonths = Math.max(1, Math.round(num(value.termMonths, 1)));
  return {
    id,
    templateId: str(value.templateId, 'custom'),
    title: str(value.title, 'Compute contract'),
    customer: str(value.customer, 'Customer'),
    blurb: str(value.blurb, ''),
    gpuCount,
    minRank: Math.round(clamp(num(value.minRank, 1), 1, 6)),
    termMonths,
    monthsElapsed: Math.max(0, num(value.monthsElapsed, 0)),
    priceMult: num(value.priceMult, 1),
    modelEligible: bool(value.modelEligible, false),
    requiredModelTier: Math.max(0, Math.round(num(value.requiredModelTier, 0))),
    slaPct: num(value.slaPct, 99.5),
    advancePct: num(value.advancePct, 0),
    status: oneOf(value.status, ['offer', 'active', 'completed', 'cancelled'] as const, 'offer'),
    repReward: num(value.repReward, 0),
    signedAtMonth: str(value.signedAtMonth, ''),
    breachMonths: Math.max(0, Math.round(num(value.breachMonths, 0))),
    accent: safeAccent(value.accent, '#3F8CFF'),
    lockedReasons: Array.isArray(value.lockedReasons)
      ? value.lockedReasons.filter((r): r is string => typeof r === 'string')
      : undefined,
  };
}

function sanitizeContracts(value: unknown, fallback: ContractState[]): ContractState[] {
  if (!Array.isArray(value)) return fallback;
  const out: ContractState[] = [];
  for (const item of value) {
    const c = sanitizeContract(item);
    if (c) out.push(c);
  }
  // Keep a legitimately empty list, but fall back to defaults if every saved entry was corrupt.
  if (out.length === 0 && value.length > 0) return fallback;
  return out;
}

function sanitizeLedgerMonth(value: unknown, fallback: LedgerMonth): LedgerMonth {
  if (!isRecord(value)) return fallback;
  const rev = isRecord(value.revenue) ? value.revenue : {};
  const opex = isRecord(value.opex) ? value.opex : {};
  const revenue = {
    contracts: num(rev.contracts, fallback.revenue.contracts),
    spot: num(rev.spot, fallback.revenue.spot),
    other: num(rev.other, fallback.revenue.other),
  };
  const costs = {
    electricity: num(opex.electricity, fallback.opex.electricity),
    staff: num(opex.staff, fallback.opex.staff),
    maintenance: num(opex.maintenance, fallback.opex.maintenance),
    other: num(opex.other, fallback.opex.other),
    water: num(opex.water, fallback.opex.water),
    interest: num(opex.interest, fallback.opex.interest),
  };
  return {
    label: str(value.label, fallback.label),
    revenue,
    opex: costs,
    net: num(value.net, revenue.contracts + revenue.spot + revenue.other - (costs.electricity + costs.staff + costs.maintenance + costs.other + costs.water + costs.interest)),
  };
}

function sanitizeLedger(raw: unknown, fallback: GameState['ledger']): GameState['ledger'] {
  if (!isRecord(raw)) return fallback;
  const month = sanitizeLedgerMonth(raw.month, fallback.month);
  const lastMonths = Array.isArray(raw.lastMonths)
    ? raw.lastMonths.map((m) => sanitizeLedgerMonth(m, fallback.month)).slice(-12)
    : [];
  const history: LedgerHistoryPoint[] = Array.isArray(raw.history)
    ? raw.history
        .filter(isRecord)
        .map((p) => ({
          label: str(p.label, ''),
          revenue: num(p.revenue, 0),
          opex: num(p.opex, 0),
          net: num(p.net, 0),
        }))
        .filter((p) => p.label.length > 0)
        .slice(-60)
    : [];
  return { month, lastMonths, history };
}

function sanitizeAlerts(value: unknown, fallback: Alert[]): Alert[] {
  if (!Array.isArray(value)) return fallback;
  const out: Alert[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    const id = str(item.id, '');
    const title = str(item.title, '');
    if (!id || !title) continue;
    out.push({
      id,
      severity: oneOf(item.severity, ['info', 'warning', 'danger', 'success'] as const, 'info'),
      title,
      message: str(item.message, ''),
      objectId: typeof item.objectId === 'string' ? (item.objectId as ObjectId) : undefined,
      hint: typeof item.hint === 'string' ? item.hint : undefined,
    });
  }
  return out.slice(0, 12);
}

/**
 * Merge a saved/imported state with fresh defaults so missing objects, racks, cards,
 * and certs from newer versions never break a valid save.
 */
export function hydrateState(rawValue: unknown, seedOverride?: number): GameState | null {
  if (!isRecord(rawValue)) return null;
  if (rawValue.schemaVersion !== 1) return null;

  const raw = rawValue;
  const rawSeed = Math.round(num(raw.seed, seedOverride ?? Date.now() % 2_147_483_647));
  const fresh = createInitialState(seedOverride ?? rawSeed);

  /* calendar, speed, money, core scalars */
  const rawCalendar = isRecord(raw.calendar) ? raw.calendar : {};
  const rawRoster = raw.racks;
  const rawObjects = isRecord(raw.objects) ? raw.objects : {};

  const objects = {} as Record<ObjectId, ObjectState>;
  for (const key of Object.keys(fresh.objects) as ObjectId[]) {
    const base = fresh.objects[key];
    const saved = rawObjects[key];
    if (isRecord(saved)) {
      const tier = Math.max(0, Math.round(num(saved.tier, base.tier)));
      const built = bool(saved.built, base.built);
      const build = sanitizeBuildJob(saved.build);
      objects[key] = build ? { id: key, tier, built, build } : { id: key, tier, built };
    } else {
      objects[key] = { ...base };
    }
  }

  const racks: Record<string, RackState> = {};
  for (const key of Object.keys(fresh.racks)) {
    const base = fresh.racks[key];
    const saved = isRecord(rawRoster) && isRecord(rawRoster[key]) ? (rawRoster[key] as Record<string, unknown>) : null;
    if (!saved) {
      racks[key] = { ...base, queue: [...base.queue] };
      continue;
    }
    const hallId = oneOf(saved.hallId, HALL_IDS, base.hallId);
    const model =
      typeof saved.model === 'string' && (GPU_IDS as readonly string[]).includes(saved.model)
        ? (saved.model as GpuModelId)
        : null;
    const units = model ? Math.max(0, Math.round(num(saved.units, base.units))) : 0;
    racks[key] = {
      id: key,
      hallId,
      slotIndex: Math.max(0, Math.round(num(saved.slotIndex, base.slotIndex))),
      model,
      units,
      queue: sanitizeRackQueue(saved.queue),
      capexBasis: Math.max(0, num(saved.capexBasis, base.capexBasis)),
    };
  }

  const rawCards = isRecord(raw.globalCards) ? raw.globalCards : {};
  const globalCards = {} as Record<GlobalCardId, boolean>;
  for (const id of GLOBAL_IDS) globalCards[id] = bool(rawCards[id], fresh.globalCards[id]);

  const rawGlobalBuilds = isRecord(raw.globalBuilds) ? raw.globalBuilds : {};
  const globalBuilds: Partial<Record<GlobalCardId, BuildJob>> = {};
  for (const id of GLOBAL_IDS) {
    if (globalCards[id]) continue;
    const job = sanitizeBuildJob(rawGlobalBuilds[id]);
    if (job) {
      job.kind = 'global';
      globalBuilds[id] = job;
    }
  }

  const rawModels = isRecord(raw.models) ? raw.models : {};
  const rawTraining = isRecord(rawModels.training) ? rawModels.training : null;
  const models: GameState['models'] = {
    tier: Math.round(clamp(num(rawModels.tier, fresh.models.tier), 0, 6)),
  };
  if (rawTraining) {
    const totalSec = Math.max(0.1, num(rawTraining.totalSec, 6));
    models.training = {
      targetTier: Math.round(clamp(num(rawTraining.targetTier, models.tier + 1), 1, 6)),
      remainingSec: Math.max(0, num(rawTraining.remainingSec, totalSec)),
      totalSec,
      cost: Math.max(0, num(rawTraining.cost, 0)),
    };
  }

  const rawCerts = isRecord(raw.certifications) ? raw.certifications : {};
  const certifications = {} as GameState['certifications'];
  for (const id of CERT_IDS) {
    const base = fresh.certifications[id];
    const saved = rawCerts[id];
    if (isRecord(saved)) {
      const job = sanitizeBuildJob(saved.job);
      certifications[id] = job ? { owned: bool(saved.owned, base.owned), job } : { owned: bool(saved.owned, base.owned) };
    } else {
      certifications[id] = { owned: base.owned };
    }
  }

  const ledger = sanitizeLedger(raw.ledger, fresh.ledger);

  const rawGuide = isRecord(raw.fieldGuide) ? raw.fieldGuide : {};
  const rawOnboarding = isRecord(raw.onboarding) ? raw.onboarding : {};
  const rawSettings = isRecord(raw.settings) ? raw.settings : {};
  const rawStats = isRecord(raw.stats) ? raw.stats : {};
  const rawHazards = isRecord(raw.hazards) ? raw.hazards : {};
  const rawFlags = isRecord(raw.flags) ? raw.flags : {};
  const rawScripted = isRecord(rawFlags.scripted) ? rawFlags.scripted : {};
  const scripted: Record<string, boolean> = { ...fresh.flags.scripted };
  for (const [key, value] of Object.entries(rawScripted)) {
    if (typeof value === 'boolean') scripted[key] = value;
  }

  const eventLog: GameState['eventLog'] = Array.isArray(raw.eventLog)
    ? raw.eventLog
        .filter(isRecord)
        .map((entry) => ({
          id: str(entry.id, ''),
          monthLabel: str(entry.monthLabel, ''),
          severity: oneOf(entry.severity, ['info', 'warning', 'danger', 'success'] as const, 'info'),
          title: str(entry.title, ''),
          detail: str(entry.detail, ''),
        }))
        .filter((entry) => entry.id.length > 0 && entry.title.length > 0)
        .slice(-120)
    : [];

  const rawCapex = isRecord(raw.capexBasis) ? raw.capexBasis : {};
  const rawStaff = isRecord(raw.staff) ? raw.staff : {};

  const speedValue = num(raw.speed, fresh.speed);
  const speed: GameState['speed'] = speedValue === 0 ? 0 : speedValue === 2 ? 2 : speedValue === 4 ? 4 : 1;

  const state: GameState = {
    schemaVersion: 1,
    seed: rawSeed,
    rngCounter: Math.max(0, Math.round(num(raw.rngCounter, fresh.rngCounter))),
    calendar: {
      year: Math.round(num(rawCalendar.year, fresh.calendar.year)),
      month: Math.round(clamp(num(rawCalendar.month, fresh.calendar.month), 0, 11)),
    },
    speed,
    paused: bool(raw.paused, fresh.paused),
    monthFraction: clamp(num(raw.monthFraction, fresh.monthFraction), 0, 1),
    funds: num(raw.funds, fresh.funds),
    loanBalance: Math.max(0, num(raw.loanBalance, fresh.loanBalance)),
    reputation: clamp(num(raw.reputation, fresh.reputation), 0, 100),
    stage: Math.round(clamp(num(raw.stage, fresh.stage), 0, 6)),
    objects,
    racks,
    globalCards,
    globalBuilds,
    models,
    certifications,
    contracts: sanitizeContracts(raw.contracts, fresh.contracts),
    offers: sanitizeContracts(raw.offers, fresh.offers),
    completedContracts: sanitizeContracts(raw.completedContracts, fresh.completedContracts),
    staff: {
      count: Math.max(0, Math.round(num(rawStaff.count, fresh.staff.count))),
      auto: bool(rawStaff.auto, fresh.staff.auto),
    },
    fuelLiters: Math.max(0, num(raw.fuelLiters, fresh.fuelLiters)),
    capexBasis: {
      compute: Math.max(0, num(rawCapex.compute, fresh.capexBasis.compute)),
      infra: Math.max(0, num(rawCapex.infra, fresh.capexBasis.infra)),
    },
    ledger,
    fieldGuide: {
      unlocked: cleanStringList(rawGuide.unlocked, fresh.fieldGuide.unlocked),
      read: cleanStringList(rawGuide.read, fresh.fieldGuide.read),
    },
    onboarding: {
      coachStep: Math.max(0, Math.round(num(rawOnboarding.coachStep, fresh.onboarding.coachStep))),
      dismissed: bool(rawOnboarding.dismissed, fresh.onboarding.dismissed),
      seenLessons: cleanStringList(rawOnboarding.seenLessons, fresh.onboarding.seenLessons),
    },
    settings: {
      reduceMotion: bool(rawSettings.reduceMotion, fresh.settings.reduceMotion),
      sound: bool(rawSettings.sound, fresh.settings.sound),
      fastTest: bool(rawSettings.fastTest, fresh.settings.fastTest),
    },
    stats: {
      monthsElapsed: Math.max(0, Math.round(num(rawStats.monthsElapsed, fresh.stats.monthsElapsed))),
      outages: Math.max(0, Math.round(num(rawStats.outages, fresh.stats.outages))),
      downtimeHoursThisMonth: Math.max(0, num(rawStats.downtimeHoursThisMonth, fresh.stats.downtimeHoursThisMonth)),
      monthsAtTargetSla: Math.max(0, Math.round(num(rawStats.monthsAtTargetSla, fresh.stats.monthsAtTargetSla))),
      totalGpusInstalled: Math.max(0, Math.round(num(rawStats.totalGpusInstalled, fresh.stats.totalGpusInstalled))),
      totalUpgrades: Math.max(0, Math.round(num(rawStats.totalUpgrades, fresh.stats.totalUpgrades))),
      monthsNegativeNet: Math.max(0, Math.round(num(rawStats.monthsNegativeNet, fresh.stats.monthsNegativeNet))),
      contractsSigned: Math.max(0, Math.round(num(rawStats.contractsSigned, fresh.stats.contractsSigned))),
      contractsCompleted: Math.max(0, Math.round(num(rawStats.contractsCompleted, fresh.stats.contractsCompleted))),
    },
    hazards: {
      heatwaveMonths: Math.max(0, Math.round(num(rawHazards.heatwaveMonths, fresh.hazards.heatwaveMonths))),
      droughtMonths: Math.max(0, Math.round(num(rawHazards.droughtMonths, fresh.hazards.droughtMonths))),
    },
    alerts: sanitizeAlerts(raw.alerts, fresh.alerts),
    flags: {
      finaleDone: bool(rawFlags.finaleDone, fresh.flags.finaleDone),
      starterSigned: bool(rawFlags.starterSigned, fresh.flags.starterSigned),
      gridEventCount: Math.max(0, Math.round(num(rawFlags.gridEventCount, fresh.flags.gridEventCount))),
      lastGeneratorTestMonth:
        typeof rawFlags.lastGeneratorTestMonth === 'number' && Number.isFinite(rawFlags.lastGeneratorTestMonth)
          ? rawFlags.lastGeneratorTestMonth
          : undefined,
      scripted,
    },
    eventLog,
    updatedAt: Math.max(0, num(raw.updatedAt, Date.now())),
  };

  return state;
}

/* ------------------------------------------------------------------ */
/* Defaults and profile envelopes                                      */
/* ------------------------------------------------------------------ */

export function profileMeta(profile: PlayerProfile): PlayerProfileMeta {
  return {
    id: profile.id,
    displayName: profile.displayName,
    companyName: profile.companyName,
    accentColor: profile.accentColor,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}

/** Resolve a seed: deterministic ?seed= wins, otherwise the clock. */
export function resolveSeed(): number {
  try {
    if (typeof window !== 'undefined') {
      const seedParam = new URLSearchParams(window.location.search).get('seed');
      if (seedParam !== null && seedParam.trim() !== '') {
        const parsed = Number(seedParam);
        if (Number.isFinite(parsed)) return Math.floor(parsed) >>> 0;
      }
    }
  } catch {
    // ignore malformed URL
  }
  return (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
}

export function createDefaultProfile(options: { seed?: number } = {}): PlayerProfile {
  const now = Date.now();
  const state = createInitialState(options.seed ?? resolveSeed());
  return {
    id: generateId(),
    displayName: 'Founder',
    companyName: 'Lumen Compute',
    accentColor: DEFAULT_ACCENT,
    createdAt: now,
    updatedAt: now,
    state,
  };
}

export function createProfile(
  defaults: { displayName?: string; companyName?: string; accentColor?: string; seed?: number } = {},
): PlayerProfile {
  const base = createDefaultProfile({ seed: defaults.seed });
  return {
    ...base,
    displayName: (defaults.displayName ?? 'Founder').trim().slice(0, 48) || 'Founder',
    companyName: (defaults.companyName ?? 'Lumen Compute').trim().slice(0, 56) || 'Lumen Compute',
    accentColor: safeAccent(defaults.accentColor, DEFAULT_ACCENT),
  };
}

/* ------------------------------------------------------------------ */
/* localStorage read/write                                             */
/* ------------------------------------------------------------------ */

interface StoredProfileEnvelope {
  activeId?: unknown;
  profiles?: unknown;
}

function sanitizeStoredProfile(value: unknown): PlayerProfile | null {
  if (!isRecord(value)) return null;
  const now = Date.now();
  let state: GameState | null = null;
  try {
    state = hydrateState(value.state);
  } catch {
    state = null;
  }
  if (!state) return null;
  const id = str(value.id, '') || generateId();
  return {
    id,
    displayName: str(value.displayName, 'Founder').slice(0, 48) || 'Founder',
    companyName: str(value.companyName, 'Lumen Compute').slice(0, 56) || 'Lumen Compute',
    accentColor: safeAccent(value.accentColor, DEFAULT_ACCENT),
    createdAt: num(value.createdAt, now),
    updatedAt: num(value.updatedAt, now),
    state,
  };
}

function backupRaw(raw: string, storage: Storage | null): void {
  if (!storage || !raw) return;
  try {
    storage.setItem(`${BACKUP_PREFIX}${Date.now()}`, raw);
  } catch {
    // best-effort only
  }
}

export interface LoadProfileResult {
  store: ProfileStore;
  createdDefault: boolean;
  warning?: string;
}

/**
 * Load the profile envelope. If nothing valid exists, create the default profile.
 * Corrupt payloads are backed up before being replaced.
 */
export function loadProfileStoreDetailed(): LoadProfileResult {
  const storage = getStorage();
  let createdDefault = false;
  let warning: string | undefined;

  if (!storage) {
    const profile = createDefaultProfile();
    return {
      store: { activeId: profile.id, profiles: [profile] },
      createdDefault: true,
      warning: 'Saving is unavailable in this browser. Your session is kept in memory; export it to keep a copy.',
    };
  }

  let raw: string | null = null;
  try {
    raw = storage.getItem(PROFILES_KEY);
  } catch (error) {
    warning = errorMessage(error);
  }

  if (!raw) {
    const profile = createDefaultProfile();
    const store: ProfileStore = { activeId: profile.id, profiles: [profile] };
    createdDefault = true;
    const saved = saveProfileStore(store);
    return { store, createdDefault, warning: saved.ok ? warning : saved.error ?? warning };
  }

  let envelope: StoredProfileEnvelope | null = null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isRecord(parsed)) envelope = parsed as StoredProfileEnvelope;
  } catch {
    envelope = null;
  }

  const rawProfiles = envelope && Array.isArray(envelope.profiles) ? envelope.profiles : null;
  const profiles: PlayerProfile[] = [];
  if (rawProfiles) {
    for (const item of rawProfiles) {
      const profile = sanitizeStoredProfile(item);
      if (profile) profiles.push(profile);
      if (profiles.length >= MAX_PROFILES) break;
    }
    if (rawProfiles.length > 0 && profiles.length < rawProfiles.length) {
      // Keep a safety copy before dropping an unreadable profile.
      backupRaw(raw, storage);
    }
  }

  if (profiles.length === 0) {
    backupRaw(raw, storage);
    const profile = createDefaultProfile();
    const store: ProfileStore = { activeId: profile.id, profiles: [profile] };
    createdDefault = true;
    const saved = saveProfileStore(store);
    return {
      store,
      createdDefault,
      warning: saved.ok ? warning : saved.error ?? warning,
    };
  }

  let storedActive: string | null = null;
  try {
    storedActive = storage.getItem(ACTIVE_PROFILE_KEY);
  } catch {
    storedActive = null;
  }
  const envelopeActive = envelope && typeof envelope.activeId === 'string' ? envelope.activeId : '';
  const activeId =
    [envelopeActive, storedActive].find((id) => id && profiles.some((p) => p.id === id)) ?? profiles[0].id;

  return { store: { activeId, profiles }, createdDefault, warning };
}

export function loadProfileStore(): ProfileStore {
  return loadProfileStoreDetailed().store;
}

function persistWithRecovery(storage: Storage, key: string, value: string): SaveResult {
  try {
    storage.setItem(key, value);
    return { ok: true };
  } catch (firstError) {
    // Remove old backups, then retry once to recover from quota pressure.
    try {
      const backupKeys: string[] = [];
      for (let i = 0; i < storage.length; i += 1) {
        const k = storage.key(i);
        if (k && k.startsWith(BACKUP_PREFIX)) backupKeys.push(k);
      }
      for (const k of backupKeys) storage.removeItem(k);
      storage.setItem(key, value);
      return { ok: true };
    } catch {
      return { ok: false, error: errorMessage(firstError) };
    }
  }
}

export function saveProfileStore(store: ProfileStore): SaveResult {
  const storage = getStorage();
  if (!storage) {
    return { ok: false, error: 'Saving is unavailable in this browser. Your session is kept in memory; export it to keep a copy.' };
  }
  try {
    const payload = JSON.stringify({ activeId: store.activeId, profiles: store.profiles });
    const result = persistWithRecovery(storage, PROFILES_KEY, payload);
    if (!result.ok) return result;
    try {
      storage.setItem(ACTIVE_PROFILE_KEY, store.activeId);
    } catch {
      // The active id is also in the envelope, so failure here is non-fatal.
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: errorMessage(error) };
  }
}

export function saveActiveProfile(profile: PlayerProfile): SaveResult {
  const store = loadProfileStore();
  const exists = store.profiles.some((p) => p.id === profile.id);
  if (!exists && store.profiles.length >= MAX_PROFILES) {
    return { ok: false, error: `Only ${MAX_PROFILES} local profiles are supported.` };
  }
  const updated: PlayerProfile = {
    ...profile,
    updatedAt: Date.now(),
    state: { ...profile.state, updatedAt: Date.now() },
  };
  store.profiles = exists ? store.profiles.map((p) => (p.id === profile.id ? updated : p)) : [...store.profiles, updated];
  store.activeId = profile.id;
  return saveProfileStore(store);
}

/* ------------------------------------------------------------------ */
/* Reset / export / import                                             */
/* ------------------------------------------------------------------ */

export function resetProfileState(
  profileId: string,
  opts: { keepIdentity?: boolean } = {},
): ProfileMutationResult {
  const keepIdentity = opts.keepIdentity !== false;
  const loaded = loadProfileStoreDetailed();
  const store = loaded.store;
  const index = store.profiles.findIndex((p) => p.id === profileId);
  if (index < 0) return { ok: false, error: 'Profile not found.' };
  const old = store.profiles[index];
  const fresh = createDefaultProfile();
  const now = Date.now();
  const next: PlayerProfile = keepIdentity
    ? {
        ...old,
        updatedAt: now,
        state: {
          ...fresh.state,
          // Settings are preferences, not progress, so a reset keeps them.
          settings: { ...old.state.settings },
          updatedAt: now,
        },
      }
    : {
        ...fresh,
        id: old.id,
        createdAt: old.createdAt,
        updatedAt: now,
        state: { ...fresh.state, updatedAt: now },
      };
  store.profiles[index] = next;
  const saved = saveProfileStore(store);
  if (!saved.ok) return { ok: false, error: saved.error };
  return { ok: true, store, profile: next };
}

export function exportProfileJson(profile: PlayerProfile): string {
  const payload: SavedPayload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    profile: profileMeta(profile),
    state: profile.state,
  };
  return JSON.stringify(payload, null, 2);
}

export function importProfileJson(json: string): ImportResult {
  if (typeof json !== 'string' || json.trim().length === 0) {
    return { ok: false, error: 'Paste or choose a save file first.' };
  }
  if (json.length > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'That save file is too large (maximum 5 MB).' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, error: 'That file is not valid JSON.' };
  }
  if (!isRecord(parsed)) {
    return { ok: false, error: 'That file is not an Oligarchy save.' };
  }

  let rawState: unknown;
  let rawMeta: Record<string, unknown> = {};
  let envelopeVersion: unknown = parsed.schemaVersion;

  if ('state' in parsed) {
    rawState = parsed.state;
    if (isRecord(parsed.profile)) rawMeta = parsed.profile;
    envelopeVersion = parsed.schemaVersion;
  } else {
    rawState = parsed;
    envelopeVersion = parsed.schemaVersion;
  }

  if (!isRecord(rawState)) {
    return { ok: false, error: 'The save file has no game state.' };
  }
  if (envelopeVersion !== 1 || rawState.schemaVersion !== 1) {
    return { ok: false, error: 'Unsupported save version. This build reads schema version 1 saves.' };
  }
  if (!looksLikeSaveState(rawState)) {
    return { ok: false, error: 'The save file is missing required game data (funds, calendar, objects, or racks).' };
  }

  let state: GameState | null = null;
  try {
    state = hydrateState(rawState);
  } catch {
    state = null;
  }
  if (!state) {
    return { ok: false, error: 'The save data could not be read. It may be damaged.' };
  }

  const now = Date.now();
  const profile: PlayerProfile = {
    id: str(rawMeta.id, '') || generateId(),
    displayName: str(rawMeta.displayName, 'Founder').trim().slice(0, 48) || 'Founder',
    companyName: str(rawMeta.companyName, 'Imported Campus').trim().slice(0, 56) || 'Imported Campus',
    accentColor: safeAccent(rawMeta.accentColor, DEFAULT_ACCENT),
    createdAt: num(rawMeta.createdAt, now),
    updatedAt: now,
    state,
  };
  return { ok: true, profile };
}

/** Test/debug helper: remove all Oligarchy backup keys. */
export function clearBackupKeys(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const k = storage.key(i);
      if (k && k.startsWith(BACKUP_PREFIX)) keys.push(k);
    }
    for (const k of keys) storage.removeItem(k);
  } catch {
    // ignore
  }
}
