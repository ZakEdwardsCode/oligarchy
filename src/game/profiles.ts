/* Local profile CRUD helpers built on persist.ts. Max 3 profiles, no backend. */

import {
  MAX_PROFILES,
  createProfile as createStoredProfile,
  loadProfileStore,
  loadProfileStoreDetailed,
  profileMeta,
  resetProfileState,
  saveActiveProfile,
  saveProfileStore,
  type ProfileMutationResult,
  type SaveResult,
} from './persist';
import type { PlayerProfile, PlayerProfileMeta } from './types';

export { MAX_PROFILES };

export const PROFILE_ACCENTS = ['#FFC83D', '#FF8B3D', '#16C3B4', '#3F8CFF', '#8B6CFF', '#EE5D6C', '#56C271'] as const;

function cleanName(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function cleanCompany(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function cleanAccent(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value.toUpperCase() : fallback;
}

/** All local profiles (hydrated). */
export function listProfiles(): PlayerProfile[] {
  return loadProfileStore().profiles;
}

/** Profile metadata without game state, for switching UI. */
export function profileMetas(): PlayerProfileMeta[] {
  return listProfiles().map(profileMeta);
}

/** The currently active hydrated profile. */
export function getActiveProfile(): PlayerProfile {
  const store = loadProfileStore();
  return store.profiles.find((p) => p.id === store.activeId) ?? store.profiles[0];
}

export function activeProfileMeta(): PlayerProfileMeta {
  return profileMeta(getActiveProfile());
}

export function getProfile(id: string): PlayerProfile | undefined {
  return loadProfileStore().profiles.find((p) => p.id === id);
}

/**
 * Create a profile and make it active. Fails when 3 profiles already exist.
 */
export function createNewProfile(options: {
  displayName?: string;
  companyName?: string;
  accentColor?: string;
  seed?: number;
} = {}): ProfileMutationResult {
  const loaded = loadProfileStoreDetailed();
  const store = loaded.store;
  if (store.profiles.length >= MAX_PROFILES) {
    return { ok: false, error: `Only ${MAX_PROFILES} local profiles are supported. Delete one first.` };
  }
  const index = store.profiles.length;
  const profile = createStoredProfile({
    displayName: cleanName(options.displayName, `Founder ${index + 1}`),
    companyName: cleanCompany(options.companyName, 'New Campus'),
    accentColor: cleanAccent(options.accentColor, PROFILE_ACCENTS[index % PROFILE_ACCENTS.length]),
    seed: options.seed,
  });
  store.profiles = [...store.profiles, profile];
  store.activeId = profile.id;
  const saved = saveProfileStore(store);
  if (!saved.ok) return { ok: false, error: saved.error };
  return { ok: true, store, profile };
}

/** Switch the active profile. Fails if the id is unknown. */
export function switchActiveProfile(id: string): ProfileMutationResult {
  const store = loadProfileStore();
  const profile = store.profiles.find((p) => p.id === id);
  if (!profile) return { ok: false, error: 'Profile not found.' };
  store.activeId = id;
  const saved = saveProfileStore(store);
  if (!saved.ok) return { ok: false, error: saved.error };
  return { ok: true, store, profile };
}

/** Delete a profile (never the last one). If active, another becomes active. */
export function deleteExistingProfile(id: string): ProfileMutationResult {
  const store = loadProfileStore();
  if (!store.profiles.some((p) => p.id === id)) return { ok: false, error: 'Profile not found.' };
  if (store.profiles.length <= 1) {
    return { ok: false, error: 'Keep at least one profile. Reset progress instead.' };
  }
  store.profiles = store.profiles.filter((p) => p.id !== id);
  if (store.activeId === id) store.activeId = store.profiles[0].id;
  const saved = saveProfileStore(store);
  if (!saved.ok) return { ok: false, error: saved.error };
  const profile = store.profiles.find((p) => p.id === store.activeId);
  return { ok: true, store, profile };
}

/** Rename a profile, change company, or change accent color. */
export function updateProfileMeta(
  id: string,
  patch: { displayName?: string; companyName?: string; accentColor?: string },
): ProfileMutationResult {
  const store = loadProfileStore();
  const index = store.profiles.findIndex((p) => p.id === id);
  if (index < 0) return { ok: false, error: 'Profile not found.' };
  const current = store.profiles[index];
  const next: PlayerProfile = {
    ...current,
    displayName: cleanName(patch.displayName, current.displayName).slice(0, 48),
    companyName: cleanCompany(patch.companyName, current.companyName).slice(0, 56),
    accentColor: cleanAccent(patch.accentColor, current.accentColor),
    updatedAt: Date.now(),
  };
  store.profiles[index] = next;
  const saved = saveProfileStore(store);
  if (!saved.ok) return { ok: false, error: saved.error };
  return { ok: true, store, profile: next };
}

/** Save one profile's latest state (merges with other stored profiles). */
export function saveProfile(profile: PlayerProfile): SaveResult {
  return saveActiveProfile(profile);
}

/** Reset one stored profile's progress. Keeps identity/settings by default. */
export function resetStoredProfile(
  profileId: string,
  opts: { keepIdentity?: boolean } = {},
): ProfileMutationResult {
  return resetProfileState(profileId, opts);
}
