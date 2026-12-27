import type { ActivityHistoryItem, LeaderboardEntry, UserProfile, UserProgress } from '../types';

const PROFILE_KEY_PREFIX = 'capcollege_offline_profile_v1_';
const PROGRESS_KEY_PREFIX = 'capcollege_offline_progress_v1_';
const HISTORY_KEY_PREFIX = 'capcollege_offline_history_v1_';
const LEADERBOARD_KEY = 'capcollege_offline_leaderboard_v1';
const DIRTY_SYNC_KEY_PREFIX = 'capcollege_offline_dirty_v1_';

function safeReadJson<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function cacheOfflineProfile(uid: string, profile: UserProfile): void {
  if (!uid) return;
  safeWriteJson(`${PROFILE_KEY_PREFIX}${uid}`, profile);
}

export function loadOfflineProfile(uid: string): UserProfile | null {
  if (!uid) return null;
  return safeReadJson<UserProfile>(`${PROFILE_KEY_PREFIX}${uid}`);
}

export function cacheOfflineProgress(uid: string, progress: UserProgress): void {
  if (!uid) return;
  safeWriteJson(`${PROGRESS_KEY_PREFIX}${uid}`, progress);
}

export function loadOfflineProgress(uid: string): UserProgress | null {
  if (!uid) return null;
  return safeReadJson<UserProgress>(`${PROGRESS_KEY_PREFIX}${uid}`);
}

export function cacheOfflineHistory(uid: string, history: ActivityHistoryItem[]): void {
  if (!uid) return;
  safeWriteJson(`${HISTORY_KEY_PREFIX}${uid}`, history.slice(0, 20));
}

export function loadOfflineHistory(uid: string): ActivityHistoryItem[] {
  if (!uid) return [];
  const data = safeReadJson<ActivityHistoryItem[]>(`${HISTORY_KEY_PREFIX}${uid}`);
  return Array.isArray(data) ? data : [];
}

export function cacheOfflineLeaderboard(entries: LeaderboardEntry[]): void {
  safeWriteJson(LEADERBOARD_KEY, entries.slice(0, 50));
}

export function loadOfflineLeaderboard(): LeaderboardEntry[] {
  const data = safeReadJson<LeaderboardEntry[]>(LEADERBOARD_KEY);
  return Array.isArray(data) ? data : [];
}

export function markOfflineSyncDirty(uid: string, dirty: boolean): void {
  if (!uid || typeof window === 'undefined') return;
  try {
    if (dirty) window.localStorage.setItem(`${DIRTY_SYNC_KEY_PREFIX}${uid}`, '1');
    else window.localStorage.removeItem(`${DIRTY_SYNC_KEY_PREFIX}${uid}`);
  } catch {
    // ignore
  }
}

export function isOfflineSyncDirty(uid: string): boolean {
  if (!uid || typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(`${DIRTY_SYNC_KEY_PREFIX}${uid}`) === '1';
  } catch {
    return false;
  }
}
