/* Oligarchy game store: React provider, simulation loop, events, persistence and action wrappers. */

import { createContext, createElement, useContext, useEffect, useReducer, useRef, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import {
  cancelContract as engineCancelContract,
  setStaffing,
  signContract as engineSignContract,
  startBulkFill,
  startCertification,
  startGlobalCard,
  startModelTraining,
  startObjectUpgrade,
  startRackAction,
  stepSim,
} from './engine';
import { computeDerived } from './formulas';
import { createInitialState } from './initialState';
import { formatMoney } from './format';
import {
  MAX_PROFILES,
  createDefaultProfile,
  createProfile as createStoredProfile,
  exportProfileJson,
  importProfileJson,
  loadProfileStoreDetailed,
  profileMeta,
  resolveSeed,
  saveProfileStore,
  type ProfileStore,
} from './persist';
import type {
  ActionResult,
  CertId,
  DerivedState,
  GameState,
  GlobalCardId,
  GpuModelId,
  HallId,
  ObjectId,
  PlayerProfile,
  PlayerProfileMeta,
  Selection,
  SimEvent,
  Toast,
} from './types';

export interface Celebration {
  kind: 'stage' | 'contract';
  title: string;
  message: string;
  grant?: number;
  repReward?: number;
  learnFact?: string;
  stage?: number;
}

export interface LessonState {
  id: string;
  title: string;
  message: string;
}

export interface GameStoreApi {
  state: GameState;
  derived: DerivedState;
  profile: PlayerProfileMeta;
  profiles: PlayerProfileMeta[];
  selection: Selection | null;
  toasts: Toast[];
  celebration: Celebration | null;
  lesson: LessonState | null;
  storageWarning: string | null;
  ready: boolean;
  welcomeOpen: boolean;
  /** Increments when the campus is reset, imported or switched so the map can refocus. */
  resetNonce: number;

  selectObject(id: ObjectId): void;
  selectRack(rackId: string): void;
  clearSelection(): void;
  setSpeed(speed: 1 | 2 | 4): void;
  togglePause(): void;
  dismissToast(id: string): void;
  dismissCelebration(): void;
  dismissLesson(): void;
  dismissWelcome(): void;

  buyObjectUpgrade(objectId: ObjectId): ActionResult;
  buyGlobalCard(cardId: GlobalCardId): ActionResult;
  buyCertification(certId: CertId): ActionResult;
  trainModel(): ActionResult;
  addRackNode(rackId: string, model: GpuModelId): ActionResult;
  retrofitRack(rackId: string, targetModel: GpuModelId): ActionResult;
  installRackScale(rackId: string, targetModel: GpuModelId): ActionResult;
  decommissionRack(rackId: string): ActionResult;
  bulkFillHall(hallId: HallId, model: GpuModelId): ActionResult;
  signContract(offerId: string): ActionResult;
  cancelContract(contractId: string): ActionResult;
  setStaffAuto(auto: boolean): void;
  setStaffCount(count: number): void;

  resetProgress(): void;
  saveNow(): void;
  exportSave(): void;
  importSave(json: string): { ok: boolean; error?: string };

  updateProfile(patch: { displayName?: string; companyName?: string; accentColor?: string }): void;
  createProfile(displayName?: string, companyName?: string): void;
  switchProfile(id: string): void;
  deleteProfile(id: string): void;

  setReduceMotion(value: boolean): void;
  setFastTest(value: boolean): void;
  setSound(value: boolean): void;

  skipOnboarding(): void;
  completeCoachStep(step: number): void;
  markGuideRead(id: string): void;
}

interface DataRef {
  store: ProfileStore;
  derived: DerivedState;
}

const FALLBACK_PROFILE: PlayerProfileMeta = {
  id: 'loading',
  displayName: 'Founder',
  companyName: 'Lumen Compute',
  accentColor: '#FFC83D',
  createdAt: 0,
  updatedAt: 0,
};

const PROFILE_PALETTE = ['#FFC83D', '#FF8B3D', '#16C3B4', '#3F8CFF', '#8B6CFF', '#EE5D6C', '#56C271'];
const SAVE_INTERVAL_MS = 5000;
const TICK_STEP_SECONDS = 0.1;
const MAX_TOASTS = 3;

const GameContext = createContext<GameStoreApi | null>(null);

function cloneValue<T>(value: T): T {
  try {
    if (typeof structuredClone === 'function') return structuredClone(value);
  } catch {
    // fall through to JSON clone
  }
  return JSON.parse(JSON.stringify(value)) as T;
}

function isMajorEvent(event: SimEvent): boolean {
  return event.type === 'stage-complete' || event.type === 'contract-complete' || event.type === 'incident';
}

function cleanFailure(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'An unexpected error occurred.';
}

export function GameProvider(props: { children: ReactNode }): ReactElement {
  const { children } = props;

  const [, forceRender] = useReducer((n: number) => n + 1, 0);
  const [hydrated, setHydrated] = useState(false);

  /* Canonical mutable data lives in refs so rAF, timers and actions never close over stale state. */
  const dataRef = useRef<DataRef | null>(null);
  const bootedRef = useRef(false);
  const idSeqRef = useRef(1);
  const tickErrorCountRef = useRef(0);

  /* UI collections */
  const selectionRef = useRef<Selection | null>(null);
  const toastsRef = useRef<Toast[]>([]);
  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const celebrationRef = useRef<Celebration | null>(null);
  const celebrationQueueRef = useRef<Celebration[]>([]);
  const lessonRef = useRef<LessonState | null>(null);
  const lessonQueueRef = useRef<LessonState[]>([]);
  const storageWarningRef = useRef<string | null>(null);
  const welcomeOpenRef = useRef(false);
  const resetNonceRef = useRef(0);

  /* A first-render fallback so useGame() always has valid data before the boot effect runs. */
  const fallbackRef = useRef<{ state: GameState; derived: DerivedState } | null>(null);
  if (!dataRef.current && !fallbackRef.current) {
    const state = createInitialState(20270101);
    fallbackRef.current = { state, derived: computeDerived(state) };
  }

  function bump(): void {
    forceRender();
  }

  function nextLocalId(prefix: string): string {
    const seq = idSeqRef.current;
    idSeqRef.current += 1;
    return `${prefix}-${Date.now().toString(36)}-${seq.toString(36)}`;
  }

  function getActiveProfile(): PlayerProfile | null {
    const data = dataRef.current;
    if (!data) return null;
    if (data.store.profiles.length === 0) return null;
    return data.store.profiles.find((p) => p.id === data.store.activeId) ?? data.store.profiles[0] ?? null;
  }

  function updateStorageWarning(message: string | null): boolean {
    if (storageWarningRef.current === message) return false;
    storageWarningRef.current = message;
    return true;
  }

  /** Sync updatedAt metadata and persist the full profile envelope. */
  function saveStore(): boolean {
    const data = dataRef.current;
    if (!data) return false;
    const active = getActiveProfile();
    const now = Date.now();
    if (active) {
      active.updatedAt = now;
      active.state.updatedAt = now;
    }
    const result = saveProfileStore(data.store);
    updateStorageWarning(
      result.ok ? null : result.error ?? 'Saving is unavailable in this browser. Your session is kept in memory; export it to keep a copy.',
    );
    return result.ok;
  }

  function saveNowImpl(): void {
    if (!dataRef.current) return;
    const beforeWarning = storageWarningRef.current;
    saveStore();
    if (beforeWarning !== storageWarningRef.current) bump();
  }

  /* ------------------------------------------------------------------ */
  /* Toasts                                                              */
  /* ------------------------------------------------------------------ */

  function removeToast(id: string, renderAfter = true): void {
    const timer = toastTimersRef.current.get(id);
    if (timer !== undefined) {
      clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    const before = toastsRef.current.length;
    toastsRef.current = toastsRef.current.filter((t) => t.id !== id);
    if (renderAfter && toastsRef.current.length !== before) bump();
  }

  function addToast(severity: Toast['severity'], title: string, message?: string): boolean {
    const cleanTitle = title.trim() || 'Update';
    const cleanMessage = message && message.trim().length > 0 ? message.trim() : undefined;
    if (toastsRef.current.some((t) => t.title === cleanTitle && t.message === cleanMessage)) return false;

    const toast: Toast = { id: nextLocalId('toast'), severity, title: cleanTitle, message: cleanMessage };
    let next = [...toastsRef.current, toast];
    while (next.length > MAX_TOASTS) {
      const dropped = next[0];
      next = next.slice(1);
      const timer = toastTimersRef.current.get(dropped.id);
      if (timer !== undefined) {
        clearTimeout(timer);
        toastTimersRef.current.delete(dropped.id);
      }
    }
    toastsRef.current = next;
    const delay = severity === 'warning' || severity === 'danger' ? 5200 : 3500;
    const timer = setTimeout(() => removeToast(toast.id, true), delay);
    toastTimersRef.current.set(toast.id, timer);
    return true;
  }

  function clearToastTimers(): void {
    toastTimersRef.current.forEach((timer) => clearTimeout(timer));
    toastTimersRef.current.clear();
  }

  function clearOverlayState(): void {
    selectionRef.current = null;
    clearToastTimers();
    toastsRef.current = [];
    celebrationRef.current = null;
    celebrationQueueRef.current = [];
    lessonRef.current = null;
    lessonQueueRef.current = [];
  }

  /* ------------------------------------------------------------------ */
  /* Event processing                                                    */
  /* ------------------------------------------------------------------ */

  function pushCelebration(celebration: Celebration): void {
    if (!celebrationRef.current) {
      celebrationRef.current = celebration;
    } else {
      celebrationQueueRef.current.push(celebration);
    }
  }

  function enqueueLesson(lesson: LessonState): void {
    const clean: LessonState = {
      id: lesson.id || nextLocalId('lesson'),
      title: lesson.title.trim() || 'Field note',
      message: lesson.message.trim(),
    };
    if (lessonRef.current?.id === clean.id) return;
    if (lessonQueueRef.current.some((item) => item.id === clean.id)) return;
    if (!lessonRef.current) {
      lessonRef.current = clean;
    } else {
      lessonQueueRef.current.push(clean);
    }
  }

  function applySimEvents(events: SimEvent[]): { changed: boolean; major: boolean } {
    let changed = false;
    let major = false;
    for (const event of events) {
      switch (event.type) {
        case 'stage-complete': {
          pushCelebration({
            kind: 'stage',
            title: event.title || 'Stage complete',
            message: event.message ?? 'A new chapter opens for your campus.',
            grant: event.grant,
            learnFact: event.learnFact,
            stage: event.stage,
          });
          addToast(
            'success',
            event.title || 'Stage complete',
            event.grant && event.grant > 0 ? `${formatMoney(event.grant)} grant secured.` : event.message,
          );
          changed = true;
          major = true;
          break;
        }
        case 'contract-complete': {
          pushCelebration({
            kind: 'contract',
            title: event.title || 'Contract complete',
            message: event.message ?? 'The customer is happy with the service.',
            repReward: event.repReward,
          });
          addToast('success', event.title || 'Contract complete', event.message);
          changed = true;
          major = true;
          break;
        }
        case 'lesson': {
          enqueueLesson({
            id: event.lessonId ?? event.id,
            title: event.title || 'Field note',
            message: event.message ?? '',
          });
          changed = true;
          break;
        }
        case 'incident': {
          enqueueLesson({
            id: event.lessonId ?? event.id,
            title: event.title || 'Operations alert',
            message: event.message ?? '',
          });
          const severity: Toast['severity'] =
            event.severity === 'danger' || event.severity === 'warning' ? event.severity : 'warning';
          addToast(severity, event.title || 'Operations alert', event.message);
          changed = true;
          major = true;
          break;
        }
        case 'toast':
        case 'upgrade-complete':
        default: {
          const severity: Toast['severity'] =
            event.severity ?? (event.type === 'upgrade-complete' ? 'success' : 'info');
          addToast(severity, event.title || 'Update', event.message);
          changed = true;
          if (severity === 'danger' || severity === 'warning') major = true;
          break;
        }
      }
    }
    return { changed, major };
  }

  /* ------------------------------------------------------------------ */
  /* Action runner                                                       */
  /* ------------------------------------------------------------------ */

  function runAction(fn: (draft: GameState) => ActionResult): ActionResult {
    const data = dataRef.current;
    const active = getActiveProfile();
    if (!data || !active) return { ok: false, error: 'The game is still loading.' };

    let draft: GameState;
    try {
      draft = cloneValue(active.state);
    } catch (error) {
      const message = cleanFailure(error);
      addToast('danger', 'Could not prepare update', message);
      bump();
      return { ok: false, error: message };
    }

    let result: ActionResult;
    try {
      result = fn(draft);
    } catch (error) {
      const message = cleanFailure(error);
      console.error('Oligarchy action failed:', error);
      addToast('danger', 'Something went wrong', message);
      bump();
      return { ok: false, error: message };
    }

    if (!result.ok) {
      const message = result.error ?? 'That action is not available right now.';
      addToast('warning', 'Action unavailable', message);
      bump();
      return { ...result, ok: false, error: message };
    }

    try {
      const derived = computeDerived(draft);
      active.state = draft;
      data.derived = derived;
      if (result.events && result.events.length > 0) applySimEvents(result.events);
      saveStore();
    } catch (error) {
      const message = cleanFailure(error);
      console.error('Oligarchy commit failed:', error);
      addToast('danger', 'Update failed', message);
      bump();
      return { ok: false, error: message };
    }
    bump();
    return result;
  }

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */

  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;

    try {
      const loaded = loadProfileStoreDetailed();
      const store = loaded.store;
      const active = store.profiles.find((p) => p.id === store.activeId) ?? store.profiles[0];
      if (!active) throw new Error('No profile available after load.');
      store.activeId = active.id;

      if (!loaded.createdDefault) {
        // Returning players start paused so nothing changes before they look at the campus.
        active.state = { ...active.state, paused: true };
      }

      const derived = computeDerived(active.state);
      dataRef.current = { store, derived };
      welcomeOpenRef.current = loaded.createdDefault;
      if (loaded.warning) storageWarningRef.current = loaded.warning;

      if (!loaded.createdDefault) {
        saveStore();
      } else if (loaded.warning) {
        storageWarningRef.current = loaded.warning;
      }
    } catch (error) {
      console.error('Oligarchy could not load the save. Starting a fresh in-memory campus:', error);
      try {
        const profile = createDefaultProfile();
        const store: ProfileStore = { activeId: profile.id, profiles: [profile] };
        dataRef.current = { store, derived: computeDerived(profile.state) };
      } catch (fallbackError) {
        console.error('Oligarchy fallback state failed:', fallbackError);
      }
      welcomeOpenRef.current = true;
      storageWarningRef.current = 'Your saved game could not be read. A fresh campus was started in memory; export your save before closing.';
    }

    setHydrated(true);
  }, []);

  /* ------------------------------------------------------------------ */
  /* Simulation loop (rAF, state updates at <= 10 Hz)                    */
  /* ------------------------------------------------------------------ */

  useEffect(() => {
    if (!hydrated) return;
    let raf = 0;
    let last = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let accumulator = 0;

    const frame = (now: number): void => {
      raf = requestAnimationFrame(frame);
      const data = dataRef.current;
      if (!data) return;
      const active = getActiveProfile();
      if (!active) return;

      const dt = Math.min(0.25, Math.max(0, (now - last) / 1000));
      last = now;

      // The first-run welcome card and celebration modals hold the clock so players never miss progress.
      if (welcomeOpenRef.current || celebrationRef.current !== null || active.state.paused || active.state.speed === 0) {
        accumulator = 0;
        return;
      }

      accumulator += dt;
      if (accumulator < TICK_STEP_SECONDS) return;
      const elapsed = accumulator;
      accumulator = 0;

      try {
        const draft = cloneValue(active.state);
        const events = stepSim(draft, elapsed);
        const derived = computeDerived(draft);
        active.state = draft;
        data.derived = derived;
        tickErrorCountRef.current = 0;
        let major = false;
        if (events && events.length > 0) {
          const applied = applySimEvents(events);
          major = applied.major || events.some(isMajorEvent);
        }
        if (major) saveStore();
        bump();
      } catch (error) {
        tickErrorCountRef.current += 1;
        if (tickErrorCountRef.current <= 3) console.error('Oligarchy simulation step failed:', error);
        if (tickErrorCountRef.current === 1) {
          addToast('danger', 'Simulation paused', 'An unexpected error stopped the clock. Open Menu to export or reset your save.');
        }
        try {
          active.state = { ...active.state, paused: true };
        } catch {
          // ignore
        }
        saveStore();
        bump();
      }
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [hydrated]);

  /* ------------------------------------------------------------------ */
  /* Autosave and lifecycle persistence                                  */
  /* ------------------------------------------------------------------ */

  useEffect(() => {
    if (!hydrated) return;
    const interval = setInterval(() => {
      saveNowImpl();
    }, SAVE_INTERVAL_MS);

    const onVisibility = (): void => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') saveNowImpl();
    };
    const onPageHide = (): void => {
      saveNowImpl();
    };

    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);
    if (typeof window !== 'undefined') window.addEventListener('pagehide', onPageHide);
    return () => {
      clearInterval(interval);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
      if (typeof window !== 'undefined') window.removeEventListener('pagehide', onPageHide);
    };
  }, [hydrated]);

  /* Cleanup toast timers on unmount */
  useEffect(() => {
    return () => {
      toastTimersRef.current.forEach((timer) => clearTimeout(timer));
      toastTimersRef.current.clear();
    };
  }, []);

  /* ------------------------------------------------------------------ */
  /* Selection and UI state                                              */
  /* ------------------------------------------------------------------ */

  function selectObject(id: ObjectId): void {
    const current = selectionRef.current;
    if (current && current.kind === 'object' && current.id === id) return;
    selectionRef.current = { kind: 'object', id };
    bump();
  }

  function selectRack(rackId: string): void {
    const active = getActiveProfile();
    if (!active || !active.state.racks[rackId]) return;
    const current = selectionRef.current;
    if (current && current.kind === 'rack' && current.rackId === rackId) return;
    selectionRef.current = { kind: 'rack', rackId };
    bump();
  }

  function clearSelection(): void {
    if (selectionRef.current === null) return;
    selectionRef.current = null;
    bump();
  }

  function setSpeed(speed: 1 | 2 | 4): void {
    const data = dataRef.current;
    const active = getActiveProfile();
    if (!data || !active) return;
    try {
      const draft = cloneValue(active.state);
      draft.speed = speed;
      draft.paused = false;
      active.state = draft;
      saveStore();
    } catch (error) {
      addToast('danger', 'Could not change speed', cleanFailure(error));
    }
    bump();
  }

  function togglePause(): void {
    const data = dataRef.current;
    const active = getActiveProfile();
    if (!data || !active) return;
    try {
      const draft = cloneValue(active.state);
      draft.paused = !draft.paused;
      if (!draft.paused && draft.speed === 0) draft.speed = 1;
      active.state = draft;
      saveStore();
    } catch (error) {
      addToast('danger', 'Could not pause the game', cleanFailure(error));
    }
    bump();
  }

  function dismissToast(id: string): void {
    removeToast(id, true);
  }

  function dismissCelebration(): void {
    celebrationRef.current = celebrationQueueRef.current.shift() ?? null;
    bump();
  }

  function dismissLesson(): void {
    lessonRef.current = lessonQueueRef.current.shift() ?? null;
    bump();
  }

  function dismissWelcome(): void {
    if (!welcomeOpenRef.current) return;
    welcomeOpenRef.current = false;
    const data = dataRef.current;
    const active = getActiveProfile();
    if (data && active) {
      try {
        const draft = cloneValue(active.state);
        if (draft.onboarding.coachStep === 0 && !draft.onboarding.dismissed) draft.onboarding.coachStep = 1;
        active.state = draft;
        saveStore();
      } catch (error) {
        console.error('Could not start onboarding:', error);
      }
    }
    bump();
  }

  /* ------------------------------------------------------------------ */
  /* Gameplay actions                                                    */
  /* ------------------------------------------------------------------ */

  function buyObjectUpgrade(objectId: ObjectId): ActionResult {
    return runAction((draft) => startObjectUpgrade(draft, objectId));
  }

  function buyGlobalCard(cardId: GlobalCardId): ActionResult {
    return runAction((draft) => startGlobalCard(draft, cardId));
  }

  function buyCertification(certId: CertId): ActionResult {
    return runAction((draft) => startCertification(draft, certId));
  }

  function trainModel(): ActionResult {
    return runAction((draft) => startModelTraining(draft));
  }

  function addRackNode(rackId: string, model: GpuModelId): ActionResult {
    return runAction((draft) => startRackAction(draft, rackId, 'addNode', model));
  }

  function retrofitRack(rackId: string, targetModel: GpuModelId): ActionResult {
    return runAction((draft) => startRackAction(draft, rackId, 'retrofit', targetModel));
  }

  function installRackScale(rackId: string, targetModel: GpuModelId): ActionResult {
    return runAction((draft) => startRackAction(draft, rackId, 'installRackScale', targetModel));
  }

  function decommissionRack(rackId: string): ActionResult {
    return runAction((draft) => startRackAction(draft, rackId, 'decommission'));
  }

  function bulkFillHall(hallId: HallId, model: GpuModelId): ActionResult {
    return runAction((draft) => startBulkFill(draft, hallId, model));
  }

  function signContract(offerId: string): ActionResult {
    return runAction((draft) => engineSignContract(draft, offerId));
  }

  function cancelContract(contractId: string): ActionResult {
    return runAction((draft) => engineCancelContract(draft, contractId));
  }

  function applyStaffing(auto: boolean, count?: number): void {
    const data = dataRef.current;
    const active = getActiveProfile();
    if (!data || !active) return;
    try {
      const draft = cloneValue(active.state);
      setStaffing(draft, auto, count ?? draft.staff.count);
      const derived = computeDerived(draft);
      active.state = draft;
      data.derived = derived;
      saveStore();
    } catch (error) {
      console.error('Staffing update failed:', error);
      addToast('danger', 'Could not update staffing', cleanFailure(error));
    }
    bump();
  }

  function setStaffAuto(auto: boolean): void {
    applyStaffing(auto);
  }

  function setStaffCount(count: number): void {
    const safeCount = Number.isFinite(count) ? Math.max(0, Math.round(count)) : 0;
    applyStaffing(false, safeCount);
  }

  /* ------------------------------------------------------------------ */
  /* Reset, save, export, import                                         */
  /* ------------------------------------------------------------------ */

  function resetProgress(): void {
    const data = dataRef.current;
    const active = getActiveProfile();
    if (!data || !active) return;
    try {
      const oldSettings = { ...active.state.settings };
      const fresh = createInitialState(resolveSeed());
      const nextState: GameState = {
        ...fresh,
        settings: oldSettings,
        speed: 1,
        paused: false,
        onboarding: { ...fresh.onboarding, coachStep: 1, dismissed: false },
      };
      const derived = computeDerived(nextState);
      active.state = nextState;
      active.updatedAt = Date.now();
      data.derived = derived;
      clearOverlayState();
      welcomeOpenRef.current = false;
      resetNonceRef.current += 1;
      tickErrorCountRef.current = 0;
      saveStore();
      addToast('info', 'Progress reset', 'Fresh pilot campus ready. The guide restarted.');
    } catch (error) {
      console.error('Reset failed:', error);
      addToast('danger', 'Reset failed', cleanFailure(error));
    }
    bump();
  }

  function exportSave(): void {
    const active = getActiveProfile();
    if (!active) return;
    try {
      const json = exportProfileJson(active);
      if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
        addToast('warning', 'Export unavailable', 'Open the game in a browser tab to download saves.');
        bump();
        return;
      }
      const safeCompany =
        active.companyName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || 'campus';
      const stamp = new Date().toISOString().slice(0, 10);
      const filename = `oligarchy-save-${safeCompany}-${stamp}.json`;
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      addToast('success', 'Save exported', filename);
      bump();
    } catch (error) {
      console.error('Export failed:', error);
      addToast('danger', 'Export failed', cleanFailure(error));
      bump();
    }
  }

  function importSave(json: string): { ok: boolean; error?: string } {
    const data = dataRef.current;
    const active = getActiveProfile();
    if (!data || !active) return { ok: false, error: 'The game is still loading.' };

    const result = importProfileJson(json);
    if (!result.ok || !result.profile) {
      const error = result.error ?? 'The save could not be imported.';
      addToast('warning', 'Import failed', error);
      bump();
      return { ok: false, error };
    }

    try {
      const imported = result.profile;
      const nextState: GameState = { ...imported.state, paused: true, updatedAt: Date.now() };
      const derived = computeDerived(nextState);
      active.state = nextState;
      active.updatedAt = Date.now();
      data.derived = derived;
      clearOverlayState();
      welcomeOpenRef.current = false;
      resetNonceRef.current += 1;
      tickErrorCountRef.current = 0;
      saveStore();
      addToast('success', 'Save imported', `${imported.companyName} · ${imported.displayName}`);
      bump();
      return { ok: true };
    } catch (error) {
      console.error('Import failed:', error);
      const message = cleanFailure(error);
      addToast('danger', 'Import failed', message);
      bump();
      return { ok: false, error: message };
    }
  }

  /* ------------------------------------------------------------------ */
  /* Profiles                                                            */
  /* ------------------------------------------------------------------ */

  function updateProfile(patch: { displayName?: string; companyName?: string; accentColor?: string }): void {
    const data = dataRef.current;
    const active = getActiveProfile();
    if (!data || !active) return;
    if (typeof patch.displayName === 'string') {
      const trimmed = patch.displayName.trim();
      if (trimmed.length > 0) active.displayName = trimmed.slice(0, 48);
    }
    if (typeof patch.companyName === 'string') {
      const trimmed = patch.companyName.trim();
      if (trimmed.length > 0) active.companyName = trimmed.slice(0, 56);
    }
    if (typeof patch.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(patch.accentColor)) {
      active.accentColor = patch.accentColor.toUpperCase();
    }
    active.updatedAt = Date.now();
    saveStore();
    bump();
  }

  function createProfile(displayName?: string, companyName?: string): void {
    const data = dataRef.current;
    if (!data) return;
    if (data.store.profiles.length >= MAX_PROFILES) {
      addToast('warning', `Only ${MAX_PROFILES} local profiles`, 'Delete a profile before creating another.');
      bump();
      return;
    }
    try {
      const index = data.store.profiles.length;
      const profile = createStoredProfile({
        displayName: displayName?.trim() || `Founder ${index + 1}`,
        companyName: companyName?.trim() || 'New Campus',
        accentColor: PROFILE_PALETTE[index % PROFILE_PALETTE.length],
        seed: resolveSeed(),
      });
      // New profiles start with the guide on step 1 (no second welcome hero).
      profile.state = {
        ...profile.state,
        onboarding: { ...profile.state.onboarding, coachStep: Math.max(1, profile.state.onboarding.coachStep), dismissed: false },
      };
      profile.updatedAt = Date.now();
      profile.state.updatedAt = Date.now();
      data.store.profiles = [...data.store.profiles, profile];
      data.store.activeId = profile.id;
      data.derived = computeDerived(profile.state);
      clearOverlayState();
      welcomeOpenRef.current = false;
      resetNonceRef.current += 1;
      tickErrorCountRef.current = 0;
      saveStore();
      addToast('success', `${profile.companyName} created`, 'Fresh campus ready.');
      bump();
    } catch (error) {
      console.error('Create profile failed:', error);
      addToast('danger', 'Could not create profile', cleanFailure(error));
      bump();
    }
  }

  function switchProfile(id: string): void {
    const data = dataRef.current;
    if (!data) return;
    if (data.store.activeId === id) return;
    const target = data.store.profiles.find((p) => p.id === id);
    if (!target) {
      addToast('warning', 'Profile not found');
      bump();
      return;
    }
    try {
      data.store.activeId = id;
      const nextState: GameState = { ...target.state, paused: true };
      const derived = computeDerived(nextState);
      target.state = nextState;
      data.derived = derived;
      clearOverlayState();
      welcomeOpenRef.current = false;
      resetNonceRef.current += 1;
      tickErrorCountRef.current = 0;
      saveStore();
      addToast('info', 'Profile switched', target.companyName);
      bump();
    } catch (error) {
      console.error('Switch profile failed:', error);
      addToast('danger', 'Could not switch profile', cleanFailure(error));
      bump();
    }
  }

  function deleteProfile(id: string): void {
    const data = dataRef.current;
    if (!data) return;
    if (!data.store.profiles.some((p) => p.id === id)) {
      addToast('warning', 'Profile not found');
      bump();
      return;
    }
    if (data.store.profiles.length <= 1) {
      addToast('warning', 'Keep at least one profile', 'Reset progress instead of deleting your only profile.');
      bump();
      return;
    }
    try {
      const wasActive = data.store.activeId === id;
      data.store.profiles = data.store.profiles.filter((p) => p.id !== id);
      if (wasActive) {
        const next = data.store.profiles[0];
        data.store.activeId = next.id;
        const nextState: GameState = { ...next.state, paused: true };
        data.derived = computeDerived(nextState);
        next.state = nextState;
        clearOverlayState();
        welcomeOpenRef.current = false;
        resetNonceRef.current += 1;
        tickErrorCountRef.current = 0;
      }
      saveStore();
      addToast('info', 'Profile deleted', wasActive && data.store.profiles[0] ? `Now playing ${data.store.profiles[0].companyName}.` : undefined);
      bump();
    } catch (error) {
      console.error('Delete profile failed:', error);
      addToast('danger', 'Could not delete profile', cleanFailure(error));
      bump();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Settings and onboarding                                             */
  /* ------------------------------------------------------------------ */

  function updateSettings(patch: Partial<GameState['settings']>): void {
    const data = dataRef.current;
    const active = getActiveProfile();
    if (!data || !active) return;
    try {
      const draft = cloneValue(active.state);
      draft.settings = { ...draft.settings, ...patch };
      active.state = draft;
      saveStore();
    } catch (error) {
      addToast('danger', 'Could not update setting', cleanFailure(error));
    }
    bump();
  }

  function setReduceMotion(value: boolean): void {
    updateSettings({ reduceMotion: Boolean(value) });
  }

  function setFastTest(value: boolean): void {
    updateSettings({ fastTest: Boolean(value) });
  }

  function setSound(value: boolean): void {
    updateSettings({ sound: Boolean(value) });
  }

  function skipOnboarding(): void {
    const data = dataRef.current;
    const active = getActiveProfile();
    if (!data || !active) return;
    if (active.state.onboarding.dismissed) return;
    try {
      const draft = cloneValue(active.state);
      draft.onboarding.dismissed = true;
      active.state = draft;
      saveStore();
    } catch (error) {
      console.error('Skip guide failed:', error);
    }
    bump();
  }

  function completeCoachStep(step: number): void {
    const data = dataRef.current;
    const active = getActiveProfile();
    if (!data || !active) return;
    const target = Math.max(0, Math.round(Number.isFinite(step) ? step : 0));
    const current = active.state.onboarding;
    const nextStep = Math.max(current.coachStep, target);
    const nextDismissed = current.dismissed || nextStep >= 5;
    if (nextStep === current.coachStep && nextDismissed === current.dismissed) return;
    try {
      const draft = cloneValue(active.state);
      draft.onboarding.coachStep = nextStep;
      draft.onboarding.dismissed = nextDismissed;
      active.state = draft;
      saveStore();
    } catch (error) {
      console.error('Coach step update failed:', error);
    }
    bump();
  }

  function markGuideRead(id: string): void {
    const data = dataRef.current;
    const active = getActiveProfile();
    if (!data || !active) return;
    if (!id || active.state.fieldGuide.read.includes(id)) return;
    try {
      const draft = cloneValue(active.state);
      draft.fieldGuide.read = [...draft.fieldGuide.read, id];
      active.state = draft;
      saveStore();
    } catch (error) {
      console.error('Guide read update failed:', error);
    }
    bump();
  }

  /* ------------------------------------------------------------------ */
  /* Context value                                                       */
  /* ------------------------------------------------------------------ */

  const data = dataRef.current;
  const activeProfile = getActiveProfile();
  const fallback = fallbackRef.current;
  const state = activeProfile ? activeProfile.state : fallback ? fallback.state : (data as DataRef).store.profiles[0].state;
  const derived = data ? data.derived : fallback ? fallback.derived : computeDerived(state);
  const profile: PlayerProfileMeta = activeProfile ? profileMeta(activeProfile) : FALLBACK_PROFILE;
  const profiles = data ? data.store.profiles.map(profileMeta) : [];

  const api: GameStoreApi = {
    state,
    derived,
    profile,
    profiles,
    selection: selectionRef.current,
    toasts: toastsRef.current,
    celebration: celebrationRef.current,
    lesson: lessonRef.current,
    storageWarning: storageWarningRef.current,
    ready: hydrated && data !== null,
    welcomeOpen: welcomeOpenRef.current,
    resetNonce: resetNonceRef.current,

    selectObject,
    selectRack,
    clearSelection,
    setSpeed,
    togglePause,
    dismissToast,
    dismissCelebration,
    dismissLesson,
    dismissWelcome,

    buyObjectUpgrade,
    buyGlobalCard,
    buyCertification,
    trainModel,
    addRackNode,
    retrofitRack,
    installRackScale,
    decommissionRack,
    bulkFillHall,
    signContract,
    cancelContract,
    setStaffAuto,
    setStaffCount,

    resetProgress,
    saveNow: saveNowImpl,
    exportSave,
    importSave,

    updateProfile,
    createProfile,
    switchProfile,
    deleteProfile,

    setReduceMotion,
    setFastTest,
    setSound,

    skipOnboarding,
    completeCoachStep,
    markGuideRead,
  };

  return createElement(GameContext.Provider, { value: api }, children);
}

export function useGame(): GameStoreApi {
  const context = useContext(GameContext);
  if (!context) throw new Error('useGame must be used inside a GameProvider.');
  return context;
}
