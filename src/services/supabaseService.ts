import type {
  ActivityHistoryItem,
  ContestEntry,
  CustomContest,
  GradeFilter,
  GradeLevel,
  GroupAssignment,
  LeaderboardEntry,
  OnlineChallenge,
  StudyGroup,
  StudyGroupMember,
  SubjectFilterId,
  Tournament,
  TournamentParticipant,
  UserProfile,
  UserProgress,
  UserRole,
} from '../types';
import {
  computeInitials,
  createEmptyProgress,
  isValidGradeLevel,
  resolveChallengeWinner,
  sanitizeDisplayName,
} from '../utils/learning';

import {
  buildStudentReferralCode,
  normalizeReferralCode,
  validateStudentPseudo,
} from '../utils/studentAuth';

export type Unsubscribe = () => void;

export interface SupabaseRuntimeConfig {
  configured: boolean;
  url?: string;
  anonKey?: string;
}

export interface SupabaseUser {
  uid: string;
  email?: string;
  displayName?: string;
  pseudo?: string;
  referralCode?: string;
  gradeLevel?: GradeLevel;
}

interface SupabaseSession {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  user: SupabaseUser;
  authSource?: 'supabase' | 'backend';
}

const SESSION_KEY = 'edugui_supabase_session_v1';
const DEFAULT_POLL_MS = 12_000;

let cachedConfig: SupabaseRuntimeConfig | null = null;
let currentSession: SupabaseSession | null = loadStoredSession();
let refreshPromise: Promise<void> | null = null;
let backendRestorePromise: Promise<void> | null = null;
let connectionTested = false;
const authListeners = new Set<(user: SupabaseUser | null) => void>();

function loadStoredSession(): SupabaseSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SupabaseSession;
    if (!parsed?.accessToken || !parsed?.user?.uid) return null;
    if (parsed.authSource === 'backend') return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveSession(session: SupabaseSession | null): void {
  currentSession = session;
  if (typeof window !== 'undefined') {
    try {
      if (session && session.authSource !== 'backend') {
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }
  const user = session?.user ?? null;
  authListeners.forEach((cb) => cb(user));
}

function getBackendAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (currentSession?.authSource === 'backend' && currentSession.accessToken) {
    headers.Authorization = `Bearer ${currentSession.accessToken}`;
  }
  return headers;
}

async function restoreBackendSessionIfNeeded(): Promise<void> {
  if (currentSession || typeof window === 'undefined') return;
  if (backendRestorePromise) return backendRestorePromise;

  backendRestorePromise = (async () => {
    try {
      const res = await fetch('/api/auth/session', {
        method: 'GET',
        credentials: 'include',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
      if (!res.ok) return;
      const data = (await res.json().catch(() => null)) as {
        authenticated?: boolean;
        user?: SupabaseUser;
        sessionToken?: string;
        expiresIn?: number;
      } | null;
      if (data?.authenticated && data.user?.uid && data.sessionToken) {
        currentSession = {
          accessToken: data.sessionToken,
          expiresAt: Date.now() + Number(data.expiresIn || 604800) * 1000,
          user: data.user,
          authSource: 'backend',
        };
      }
    } catch {
      // ignore offline session check errors
    } finally {
      backendRestorePromise = null;
    }
  })();

  return backendRestorePromise;
}

async function ensureFreshSession(): Promise<void> {
  if (!currentSession?.refreshToken) return;
  if (Date.now() < currentSession.expiresAt - 60_000) return;
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      const cfg = await getSupabaseConfig();
      if (!cfg.configured || !cfg.url || !cfg.anonKey || !currentSession?.refreshToken) return;
      const res = await fetch(`${cfg.url}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: cfg.anonKey,
        },
        body: JSON.stringify({ refresh_token: currentSession.refreshToken }),
      });
      if (!res.ok) {
        saveSession(null);
        return;
      }
      const data = await res.json().catch(() => null);
      if (data?.access_token && data?.user?.id) {
        saveSession({
          accessToken: data.access_token,
          refreshToken: data.refresh_token || currentSession.refreshToken,
          expiresAt: Date.now() + Number(data.expires_in || 3600) * 1000,
          user: {
            uid: data.user.id,
            email: data.user.email || currentSession.user.email,
            displayName:
              data.user.user_metadata?.display_name || currentSession.user.displayName,
            gradeLevel: data.user.user_metadata?.grade_level
              ? coerceGradeLevel(data.user.user_metadata.grade_level, '10e')
              : currentSession.user.gradeLevel,
          },
        });
      }
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export async function getSupabaseConfig(): Promise<SupabaseRuntimeConfig> {
  if (cachedConfig) return cachedConfig;
  try {
    const res = await fetch('/api/config/supabase', { method: 'GET' });
    if (!res.ok) {
      cachedConfig = { configured: false };
      return cachedConfig;
    }
    const data = (await res.json()) as SupabaseRuntimeConfig;
    if (
      data?.configured &&
      typeof data.url === 'string' &&
      data.url.startsWith('https://') &&
      typeof data.anonKey === 'string' &&
      data.anonKey.length > 10
    ) {
      cachedConfig = {
        configured: true,
        url: data.url.replace(/\/+$/, ''),
        anonKey: data.anonKey,
      };
      return cachedConfig;
    }
  } catch {
    // Fallback to unconfigured
  }
  cachedConfig = { configured: false };
  return cachedConfig;
}

function assertConfigured(cfg: SupabaseRuntimeConfig): { url: string; anonKey: string } {
  if (!cfg.configured || !cfg.url || !cfg.anonKey) {
    throw new Error('Service momentanément indisponible. Réessaie dans un instant.');
  }
  return { url: cfg.url, anonKey: cfg.anonKey };
}

function getAuthHeaders(anonKey: string, useUserToken = true): Record<string, string> {
  const token = useUserToken && currentSession?.accessToken ? currentSession.accessToken : anonKey;
  return {
    'Content-Type': 'application/json',
    apikey: anonKey,
    Authorization: `Bearer ${token}`,
  };
}

function parseSupabaseError(body: unknown, fallback: string): string {
  if (body && typeof body === 'object') {
    const record = body as Record<string, unknown>;
    const code = String(record.code || '');
    const msg = record.msg || record.message || record.error_description || record.error;
    if (
      code === 'PGRST205' ||
      (typeof msg === 'string' && /could not find the table|relation .* does not exist/i.test(msg))
    ) {
      return 'Service momentanément indisponible. Réessaie dans un instant.';
    }
    if (typeof msg === 'string' && msg.trim()) {
      const lower = msg.toLowerCase();
      if (lower.includes('invalid login credentials')) {
        return 'Identifiant ou mot de passe incorrect.';
      }
      if (lower.includes('email not confirmed')) {
        return 'Service momentanément indisponible. Réessaie dans un instant.';
      }
      if (lower.includes('already registered') || lower.includes('user already exists')) {
        return 'Ce pseudo est déjà pris. Choisis-en un autre.';
      }
      if (lower.includes('password should be at least')) {
        return 'Le mot de passe doit contenir au moins 6 caractères.';
      }
      if (lower.includes('rate limit') || lower.includes('too many requests')) {
        return 'Trop de tentatives. Patiente quelques minutes avant de réessayer.';
      }
      if (
        lower.includes('provider is not enabled') ||
        lower.includes('unsupported provider') ||
        lower.includes('email signups are disabled') ||
        lower.includes('email_provider_disabled')
      ) {
        return 'Inscription impossible pour le moment. Réessaie dans un instant.';
      }
      return fallback;
    }
  }
  return fallback;
}

export function mapSupabaseAuthError(error: unknown): string {
  const msg = error instanceof Error ? error.message : String(error);
  if (!msg) {
    return 'Connexion impossible pour le moment. Vérifie tes identifiants.';
  }
  if (/failed to fetch|networkerror|load failed/i.test(msg)) {
    return 'Problème de connexion réseau. Vérifie ton accès internet et réessaie.';
  }
  if (/supabase|sql|pgrst|migration|secrets|anon_key|service_role/i.test(msg)) {
    return 'Service momentanément indisponible. Réessaie dans un instant.';
  }
  return msg;
}

function coerceGradeLevel(raw: unknown, fallback: GradeLevel = '10e'): GradeLevel {
  if (typeof raw === 'string' && isValidGradeLevel(raw)) return raw;
  return fallback;
}

function coerceRole(raw: unknown): UserRole {
  return raw === 'enseignant_parent' ? 'enseignant_parent' : 'eleve';
}

function toMs(ts: unknown): number {
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return Date.now();
}

function clampInt(n: unknown, min: number, max: number, fallback = 0): number {
  const num = Number(n);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

async function restRequest<T>(
  tableOrPath: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    params?: URLSearchParams;
    body?: unknown;
    prefer?: string;
    requireAuth?: boolean;
  } = {}
): Promise<T> {
  const cfg = assertConfigured(await getSupabaseConfig());
  await ensureFreshSession();
  if (options.requireAuth !== false && !currentSession?.accessToken) {
    throw new Error('Connexion requise pour accéder à tes données.');
  }

  const queryStr = options.params ? `?${options.params.toString()}` : '';
  const url = `${cfg.url}/rest/v1/${tableOrPath}${queryStr}`;
  const headers = getAuthHeaders(cfg.anonKey, true);
  if (options.prefer) {
    headers.Prefer = options.prefer;
  }

  const res = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => null);
    throw new Error(parseSupabaseError(errBody, 'Opération impossible pour le moment.'));
  }

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

function createRealtimeOrPollingSubscription<T>(
  fetcher: () => Promise<T>,
  onData: (data: T) => void,
  onError: (err: Error) => void,
  realtimeTable?: string,
  intervalMs = DEFAULT_POLL_MS
): Unsubscribe {
  let active = true;
  let timer: number | null = null;
  let heartbeatTimer: number | null = null;
  let ws: WebSocket | null = null;
  let refCounter = 1;

  const run = async () => {
    if (currentSession?.authSource === 'backend') {
      if (active) onError(new Error('BACKEND_SESSION_LOCAL_ONLY'));
      return;
    }
    try {
      const data = await fetcher();
      if (active) onData(data);
    } catch (err) {
      if (active) {
        onError(err instanceof Error ? err : new Error(String(err)));
      }
    }
  };

  void run();

  const startPolling = () => {
    if (timer !== null || typeof window === 'undefined' || !active || currentSession?.authSource === 'backend') return;
    timer = window.setInterval(() => void run(), intervalMs);
  };

  const connectRealtime = async () => {
    if (
      !realtimeTable ||
      typeof window === 'undefined' ||
      typeof WebSocket === 'undefined' ||
      currentSession?.authSource === 'backend'
    ) {
      startPolling();
      return;
    }
    try {
      await ensureFreshSession();
      const cfg = await getSupabaseConfig();
      if (!active || !cfg.configured || !cfg.url || !cfg.anonKey || !currentSession?.accessToken) {
        startPolling();
        return;
      }
      const wsBase = cfg.url.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://');
      const socketUrl = `${wsBase}/realtime/v1/websocket?apikey=${encodeURIComponent(
        cfg.anonKey
      )}&vsn=1.0.0`;
      const topic = `realtime:public:${realtimeTable}`;
      ws = new WebSocket(socketUrl);

      ws.onopen = () => {
        if (!active || !ws) return;
        const joinRef = String(refCounter++);
        ws.send(
          JSON.stringify({
            topic,
            event: 'phx_join',
            payload: {
              config: {
                broadcast: { self: false },
                presence: { key: '' },
                postgres_changes: [
                  { event: '*', schema: 'public', table: realtimeTable },
                ],
              },
              access_token: currentSession?.accessToken,
            },
            ref: joinRef,
            join_ref: joinRef,
          })
        );
        heartbeatTimer = window.setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                topic: 'phoenix',
                event: 'heartbeat',
                payload: {},
                ref: String(refCounter++),
              })
            );
          }
        }, 25_000);
      };

      ws.onmessage = (event) => {
        if (!active) return;
        try {
          const msg = JSON.parse(String(event.data || '{}')) as { event?: string };
          if (msg.event === 'postgres_changes') {
            void run();
          }
        } catch {
          // ignore non-JSON frames
        }
      };

      ws.onerror = () => {
        startPolling();
      };

      ws.onclose = () => {
        if (heartbeatTimer !== null) {
          window.clearInterval(heartbeatTimer);
          heartbeatTimer = null;
        }
        startPolling();
      };
    } catch {
      startPolling();
    }
  };

  if (realtimeTable) {
    void connectRealtime();
  } else {
    startPolling();
  }

  return () => {
    active = false;
    if (timer !== null && typeof window !== 'undefined') {
      window.clearInterval(timer);
    }
    if (heartbeatTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(heartbeatTimer);
    }
    if (ws) {
      try {
        ws.close();
      } catch {
        // ignore close errors
      }
      ws = null;
    }
  };
}

// --- Connectivity & Supabase Auth API ---

export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
}

export function onSupabaseAuthStateChanged(cb: (user: SupabaseUser | null) => void): Unsubscribe {
  authListeners.add(cb);
  void (async () => {
    await ensureFreshSession();
    await restoreBackendSessionIfNeeded();
    cb(currentSession?.user ?? null);
  })();
  return () => {
    authListeners.delete(cb);
  };
}

async function registerViaBackend(
  displayName: string,
  pseudo: string,
  gradeLevel: GradeLevel,
  password: string,
  referralCode?: string
): Promise<SupabaseUser> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    credentials: 'include',
    headers: getBackendAuthHeaders(),
    body: JSON.stringify({
      displayName,
      pseudo,
      gradeLevel,
      password,
      ...(referralCode ? { referralCode } : {}),
    }),
  });
  const data = (await res.json().catch(() => null)) as {
    user?: SupabaseUser;
    sessionToken?: string;
    expiresIn?: number;
    error?: string;
  } | null;
  if (!res.ok || !data?.user?.uid || !data?.sessionToken) {
    throw new Error(data?.error || 'Inscription impossible pour le moment.');
  }
  saveSession({
    accessToken: data.sessionToken,
    expiresAt: Date.now() + Number(data.expiresIn || 604800) * 1000,
    user: data.user,
    authSource: 'backend',
  });
  return data.user;
}

async function loginViaBackend(displayName: string, password: string): Promise<SupabaseUser> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: getBackendAuthHeaders(),
    body: JSON.stringify({ displayName, password }),
  });
  const data = (await res.json().catch(() => null)) as {
    user?: SupabaseUser;
    sessionToken?: string;
    expiresIn?: number;
    error?: string;
  } | null;
  if (!res.ok || !data?.user?.uid || !data?.sessionToken) {
    throw new Error(data?.error || 'Identifiant ou mot de passe incorrect.');
  }
  saveSession({
    accessToken: data.sessionToken,
    expiresAt: Date.now() + Number(data.expiresIn || 604800) * 1000,
    user: data.user,
    authSource: 'backend',
  });
  return data.user;
}

export async function signUpWithName(
  displayName: string,
  pseudo: string,
  gradeLevel: GradeLevel,
  password: string,
  referralCode?: string
): Promise<SupabaseUser> {
  const safeName = sanitizeDisplayName(displayName);
  if (safeName.length < 2) {
    throw new Error('Veuillez saisir un nom complet valide (2 à 50 caractères).');
  }
  const pseudoCheck = validateStudentPseudo(pseudo);
  if (!pseudoCheck.ok) {
    throw new Error(pseudoCheck.error);
  }
  const rawReferral = typeof referralCode === 'string' ? referralCode.trim() : '';
  const safeReferral = rawReferral ? normalizeReferralCode(rawReferral) || undefined : undefined;
  if (rawReferral && !safeReferral) {
    throw new Error('Code parrain invalide.');
  }
  const safeGrade = coerceGradeLevel(gradeLevel, '10e');

  return registerViaBackend(safeName, pseudoCheck.value, safeGrade, password, safeReferral);
}

export async function signInWithName(displayName: string, password: string): Promise<SupabaseUser> {
  const safeName = sanitizeDisplayName(displayName.replace(/^@+/, ''));
  if (safeName.length < 2) {
    throw new Error('Veuillez saisir votre nom complet ou pseudo.');
  }
  return loginViaBackend(displayName.trim(), password);
}

export async function saveStudentPseudo(
  pseudo: string
): Promise<{ user: SupabaseUser; profile: UserProfile }> {
  const pseudoCheck = validateStudentPseudo(pseudo);
  if (!pseudoCheck.ok) {
    throw new Error(pseudoCheck.error);
  }
  if (!currentSession?.user?.uid) {
    throw new Error('Connexion requise pour enregistrer ton pseudo.');
  }
  if (currentSession.authSource !== 'backend') {
    const nextUser: SupabaseUser = {
      ...currentSession.user,
      pseudo: pseudoCheck.value,
      referralCode:
        currentSession.user.referralCode || buildStudentReferralCode(currentSession.user.uid),
    };
    saveSession({ ...currentSession, user: nextUser });
    return {
      user: nextUser,
      profile: {
        userId: nextUser.uid,
        displayName: nextUser.displayName || 'Élève',
        pseudo: nextUser.pseudo,
        referralCode: nextUser.referralCode,
        gradeLevel: nextUser.gradeLevel || '10e',
        dailyGoalXp: 100,
        role: 'eleve',
        school: '',
        registered: true,
      },
    };
  }

  const res = await fetch('/api/student/pseudo', {
    method: 'POST',
    credentials: 'include',
    headers: getBackendAuthHeaders(),
    body: JSON.stringify({ pseudo: pseudoCheck.value }),
  });
  const data = (await res.json().catch(() => null)) as {
    user?: SupabaseUser;
    profile?: UserProfile;
    sessionToken?: string;
    error?: string;
  } | null;
  if (!res.ok || !data?.user?.uid || !data.profile) {
    throw new Error(data?.error || 'Impossible d’enregistrer ce pseudo.');
  }
  currentSession = {
    ...currentSession,
    accessToken: data.sessionToken || currentSession.accessToken,
    user: data.user,
  };
  return { user: data.user, profile: data.profile };
}

export async function signOutUser(): Promise<void> {
  try {
    if (currentSession?.authSource === 'backend') {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: getBackendAuthHeaders(),
      });
      return;
    }
    const cfg = await getSupabaseConfig();
    if (cfg.configured && cfg.url && cfg.anonKey && currentSession?.accessToken) {
      await fetch(`${cfg.url}/auth/v1/logout`, {
        method: 'POST',
        headers: getAuthHeaders(cfg.anonKey, true),
      });
    }
  } finally {
    saveSession(null);
  }
}

// --- Profiles & Progress ---

function mapProgressRow(uid: string, row: Record<string, unknown>): UserProgress {
  return {
    userId: uid,
    totalXp: clampInt(row.total_xp, 0, 1_000_000, 0),
    streak: clampInt(row.streak, 0, 3650, 0),
    lastStudyDate: typeof row.last_study_date === 'string' ? row.last_study_date : '',
    masteredLessonIds: Array.isArray(row.mastered_lesson_ids) ? row.mastered_lesson_ids : [],
    completedExerciseIds: Array.isArray(row.completed_exercise_ids) ? row.completed_exercise_ids : [],
    masteredCardIds: Array.isArray(row.mastered_card_ids) ? row.mastered_card_ids : [],
    missedQuestionIds: Array.isArray(row.missed_question_ids) ? row.missed_question_ids : [],
    examTargetDate: typeof row.exam_target_date === 'string' ? row.exam_target_date : '',
    quizzesCompleted: clampInt(row.quizzes_completed, 0, 50_000, 0),
    challengesWon: clampInt(row.challenges_won, 0, 50_000, 0),
    bestQuizScore: Math.max(0, Math.min(20, Number(row.best_quiz_score) || 0)),
    consecutiveQuizPasses: clampInt(row.consecutive_quiz_passes, 0, 5000, 0),
    bestQuizWinStreak: clampInt(row.best_quiz_win_streak, 0, 5000, 0),
    subjectXp:
      row.subject_xp && typeof row.subject_xp === 'object'
        ? (row.subject_xp as Record<string, number>)
        : {},
    badges: Array.isArray(row.badges) ? row.badges : [],
  };
}

export async function fetchExistingUserProfileAndProgress(
  user: SupabaseUser
): Promise<{ profile: UserProfile | null; progress: UserProgress; needsRegistration: boolean }> {
  const uid = user.uid;
  if (currentSession?.authSource === 'backend') {
    const res = await fetch('/api/student/state', {
      method: 'GET',
      credentials: 'include',
      headers: getBackendAuthHeaders(),
    });
    if (!res.ok) {
      throw new Error('Impossible de charger ton profil.');
    }
    const data = (await res.json()) as { profile: UserProfile; progress: UserProgress };
    return {
      profile: data.profile,
      progress: data.progress || createEmptyProgress(uid),
      needsRegistration: !data.profile?.registered,
    };
  }

  const profileParams = new URLSearchParams({
    user_id: `eq.${uid}`,
    select: 'user_id,email,display_name,grade_level,daily_goal_xp,role,school,registered',
    limit: '1',
  });
  const profileRows = await restRequest<Array<Record<string, unknown>>>('profiles', {
    params: profileParams,
  });
  if (!profileRows?.length) {
    return { profile: null, progress: createEmptyProgress(uid), needsRegistration: true };
  }
  const p = profileRows[0];
  const profile: UserProfile = {
    userId: uid,
    email: typeof p.email === 'string' ? p.email : undefined,
    displayName: String(p.display_name || user.displayName || 'Élève'),
    gradeLevel: coerceGradeLevel(p.grade_level, '10e'),
    dailyGoalXp: clampInt(p.daily_goal_xp, 20, 2000, 100),
    role: coerceRole(p.role),
    school: typeof p.school === 'string' ? p.school : '',
    registered: p.registered !== false,
  };

  const progParams = new URLSearchParams({
    user_id: `eq.${uid}`,
    limit: '1',
  });
  const progRows = await restRequest<Array<Record<string, unknown>>>('user_progress', {
    params: progParams,
  });
  const progress = progRows?.length
    ? mapProgressRow(uid, progRows[0])
    : createEmptyProgress(uid);

  return { profile, progress, needsRegistration: !profile.registered };
}

export async function completeUserRegistration(
  user: SupabaseUser,
  form: {
    displayName: string;
    gradeLevel: GradeLevel;
    dailyGoalXp: number;
    role: UserRole;
    school?: string;
  }
): Promise<{ profile: UserProfile; progress: UserProgress }> {
  const uid = user.uid;
  const safeName = sanitizeDisplayName(form.displayName) || 'Élève';
  const safeGoal = clampInt(form.dailyGoalXp, 20, 2000, 100);
  const safeSchool = (form.school || '').trim().slice(0, 80);
  const profile: UserProfile = {
    userId: uid,
    email: user.email,
    displayName: safeName,
    pseudo: user.pseudo,
    referralCode: user.referralCode || buildStudentReferralCode(uid),
    gradeLevel: form.gradeLevel,
    dailyGoalXp: safeGoal,
    role: coerceRole(form.role),
    school: safeSchool,
    registered: true,
  };
  const progress = createEmptyProgress(uid);

  if (currentSession?.authSource === 'backend') {
    await fetch('/api/student/state', {
      method: 'PUT',
      credentials: 'include',
      headers: getBackendAuthHeaders(),
      body: JSON.stringify({ profile, progress }),
    });
    return { profile, progress };
  }

  await restRequest('profiles', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      user_id: uid,
      email: user.email ? user.email.slice(0, 200) : null,
      display_name: safeName,
      grade_level: form.gradeLevel,
      daily_goal_xp: safeGoal,
      role: coerceRole(form.role),
      school: safeSchool,
      registered: true,
    },
  });

  await restRequest('user_progress', {
    method: 'POST',
    prefer: 'resolution=ignore-duplicates,return=minimal',
    body: {
      user_id: uid,
      total_xp: 0,
      streak: 0,
    },
  });

  await syncLeaderboardEntry(profile, progress);
  return { profile, progress };
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName: string;
    gradeLevel: GradeLevel;
    dailyGoalXp: number;
    role?: UserRole;
    school?: string;
  },
  progress: UserProgress,
  existingProfile?: UserProfile | null
): Promise<UserProfile> {
  const safeName = sanitizeDisplayName(updates.displayName) || 'Élève';
  const safeGoal = clampInt(updates.dailyGoalXp, 20, 2000, 100);
  const safeRole = updates.role ? coerceRole(updates.role) : existingProfile?.role;
  const safeSchool =
    typeof updates.school === 'string'
      ? updates.school.trim().slice(0, 80)
      : existingProfile?.school;

  const nextProfile: UserProfile = {
    userId: uid,
    email: existingProfile?.email,
    displayName: safeName,
    pseudo: existingProfile?.pseudo,
    referralCode: existingProfile?.referralCode || buildStudentReferralCode(uid),
    referredByCode: existingProfile?.referredByCode,
    referralsCount: existingProfile?.referralsCount,
    referralBonusXp: existingProfile?.referralBonusXp,
    gradeLevel: updates.gradeLevel,
    dailyGoalXp: safeGoal,
    role: safeRole,
    school: safeSchool,
    registered: true,
  };

  if (currentSession?.authSource === 'backend') {
    await fetch('/api/student/state', {
      method: 'PUT',
      credentials: 'include',
      headers: getBackendAuthHeaders(),
      body: JSON.stringify({ profile: nextProfile, progress }),
    });
    return nextProfile;
  }

  await restRequest('profiles', {
    method: 'PATCH',
    params: new URLSearchParams({ user_id: `eq.${uid}` }),
    prefer: 'return=minimal',
    body: {
      display_name: safeName,
      grade_level: updates.gradeLevel,
      daily_goal_xp: safeGoal,
      ...(safeRole ? { role: safeRole } : {}),
      ...(typeof safeSchool === 'string' ? { school: safeSchool } : {}),
      registered: true,
    },
  });

  await syncLeaderboardEntry(nextProfile, progress);
  return nextProfile;
}

export async function saveUserProgressAndLeaderboard(
  profile: UserProfile,
  progress: UserProgress
): Promise<void> {
  if (currentSession?.authSource === 'backend') {
    await fetch('/api/student/state', {
      method: 'PUT',
      credentials: 'include',
      headers: getBackendAuthHeaders(),
      body: JSON.stringify({ profile, progress }),
    });
    return;
  }

  await restRequest('user_progress', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      user_id: profile.userId,
      total_xp: clampInt(progress.totalXp, 0, 1_000_000, 0),
      streak: clampInt(progress.streak, 0, 3650, 0),
      last_study_date: progress.lastStudyDate.slice(0, 20),
      mastered_lesson_ids: progress.masteredLessonIds.slice(0, 300),
      completed_exercise_ids: progress.completedExerciseIds.slice(0, 2000),
      mastered_card_ids: progress.masteredCardIds.slice(0, 300),
      missed_question_ids: (progress.missedQuestionIds || []).slice(0, 80),
      exam_target_date: (progress.examTargetDate || '').slice(0, 20),
      quizzes_completed: clampInt(progress.quizzesCompleted, 0, 50_000, 0),
      challenges_won: clampInt(progress.challengesWon, 0, 50_000, 0),
      best_quiz_score: Math.max(0, Math.min(20, Number(progress.bestQuizScore) || 0)),
      consecutive_quiz_passes: clampInt(progress.consecutiveQuizPasses, 0, 5000, 0),
      best_quiz_win_streak: clampInt(progress.bestQuizWinStreak, 0, 5000, 0),
      subject_xp: progress.subjectXp || {},
      badges: progress.badges.slice(0, 40),
    },
  });
  await syncLeaderboardEntry(profile, progress);
}

export async function syncLeaderboardEntry(
  profile: UserProfile,
  progress: UserProgress
): Promise<void> {
  if (currentSession?.authSource === 'backend') return;
  const safeName = sanitizeDisplayName(profile.displayName) || 'Élève';
  await restRequest('leaderboard_entries', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      user_id: profile.userId,
      display_name: safeName,
      initials: computeInitials(safeName),
      grade_level: coerceGradeLevel(profile.gradeLevel, '10e'),
      points: clampInt(progress.totalXp, 0, 1_000_000, 0),
      streak: clampInt(progress.streak, 0, 3650, 0),
      quizzes_completed: clampInt(progress.quizzesCompleted, 0, 50_000, 0),
      exercises_completed: clampInt(progress.completedExerciseIds.length, 0, 50_000, 0),
      lessons_mastered: clampInt(progress.masteredLessonIds.length, 0, 5000, 0),
      challenges_won: clampInt(progress.challengesWon, 0, 50_000, 0),
      badge_count: clampInt(progress.badges.length, 0, 50, 0),
      subject_points: progress.subjectXp || {},
      is_public: true,
    },
  });
}

// --- Activity History ---

export async function recordActivityHistory(
  uid: string,
  item: {
    kind: ActivityHistoryItem['kind'];
    title: string;
    subjectId: SubjectFilterId | 'tech' | 'langues';
    xpEarned: number;
    scoreOutOf20?: number;
  }
): Promise<void> {
  if (currentSession?.authSource === 'backend') {
    await fetch('/api/student/history', {
      method: 'POST',
      credentials: 'include',
      headers: getBackendAuthHeaders(),
      body: JSON.stringify(item),
    });
    return;
  }

  await restRequest('activity_history', {
    method: 'POST',
    prefer: 'return=minimal',
    body: {
      user_id: uid,
      kind: item.kind,
      title: item.title.slice(0, 120),
      subject_id: item.subjectId,
      xp_earned: clampInt(item.xpEarned, 0, 2000, 0),
      score_out_of_20:
        typeof item.scoreOutOf20 === 'number'
          ? Math.max(0, Math.min(20, item.scoreOutOf20))
          : null,
    },
  });
}

export async function fetchUserHistory(uid: string): Promise<ActivityHistoryItem[]> {
  if (currentSession?.authSource === 'backend') {
    const res = await fetch('/api/student/state', {
      method: 'GET',
      credentials: 'include',
      headers: getBackendAuthHeaders(),
    });
    if (!res.ok) return [];
    const data = (await res.json().catch(() => null)) as { history?: ActivityHistoryItem[] } | null;
    return Array.isArray(data?.history) ? data.history : [];
  }

  const rows = await restRequest<Array<Record<string, unknown>>>('activity_history', {
    params: new URLSearchParams({
      user_id: `eq.${uid}`,
      order: 'created_at.desc',
      limit: '20',
    }),
  });
  return (rows || []).map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    kind: r.kind as ActivityHistoryItem['kind'],
    title: String(r.title || ''),
    subjectId: (r.subject_id || 'mix') as SubjectFilterId | 'tech' | 'langues',
    xpEarned: clampInt(r.xp_earned, 0, 2000, 0),
    scoreOutOf20: typeof r.score_out_of_20 === 'number' ? r.score_out_of_20 : undefined,
    createdAtMs: toMs(r.created_at),
  }));
}

// --- Leaderboard (public view without emails/PII) ---

export function subscribeLeaderboard(
  onData: (entries: LeaderboardEntry[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  return createRealtimeOrPollingSubscription(
    async () => {
      const rows = await restRequest<Array<Record<string, unknown>>>('leaderboard_public', {
        params: new URLSearchParams({ order: 'points.desc', limit: '50' }),
      });
      return (rows || []).map((d) => ({
        userId: String(d.user_id),
        displayName: String(d.display_name || 'Élève'),
        initials: String(d.initials || 'EL'),
        gradeLevel: coerceGradeLevel(d.grade_level, '10e'),
        points: clampInt(d.points, 0, 1_000_000, 0),
        streak: clampInt(d.streak, 0, 3650, 0),
        quizzesCompleted: clampInt(d.quizzes_completed, 0, 50_000, 0),
        exercisesCompleted: clampInt(d.exercises_completed, 0, 50_000, 0),
        lessonsMastered: clampInt(d.lessons_mastered, 0, 5000, 0),
        challengesWon: clampInt(d.challenges_won, 0, 50_000, 0),
        badgeCount: clampInt(d.badge_count, 0, 50, 0),
        subjectPoints:
          d.subject_points && typeof d.subject_points === 'object'
            ? (d.subject_points as Record<string, number>)
            : {},
        isPublic: true,
        updatedAtMs: toMs(d.updated_at),
      }));
    },
    onData,
    onError,
    'leaderboard_entries'
  );
}

// --- Online 1v1 Challenges ---

export function subscribeChallenges(
  onData: (challenges: OnlineChallenge[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  return createRealtimeOrPollingSubscription(
    async () => {
      const rows = await restRequest<Array<Record<string, unknown>>>('challenges', {
        params: new URLSearchParams({
          is_public: 'eq.true',
          order: 'updated_at.desc',
          limit: '25',
        }),
      });
      return (rows || []).map((d) => ({
        id: String(d.id),
        code: String(d.code || ''),
        title: String(d.title || 'Défi EduGui'),
        subjectId: (d.subject_id || 'mix') as SubjectFilterId,
        gradeLevel: (d.grade_level === 'all' ? 'all' : coerceGradeLevel(d.grade_level, '10e')) as GradeFilter,
        questionIds: Array.isArray(d.question_ids) ? d.question_ids : [],
        creatorId: String(d.creator_id || ''),
        creatorName: String(d.creator_name || 'Élève'),
        creatorScore: clampInt(d.creator_score, 0, 20, 0),
        creatorTimeSec: clampInt(d.creator_time_sec, 0, 3600, 0),
        creatorFinished: Boolean(d.creator_finished),
        opponentId: String(d.opponent_id || ''),
        opponentName: String(d.opponent_name || ''),
        opponentScore: clampInt(d.opponent_score, 0, 20, 0),
        opponentTimeSec: clampInt(d.opponent_time_sec, 0, 3600, 0),
        opponentFinished: Boolean(d.opponent_finished),
        winnerId: String(d.winner_id || ''),
        status: (d.status === 'active' || d.status === 'finished' ? d.status : 'open') as
          | 'open'
          | 'active'
          | 'finished',
        isPublic: Boolean(d.is_public),
        createdAtMs: toMs(d.created_at),
        updatedAtMs: toMs(d.updated_at),
      }));
    },
    onData,
    onError,
    'challenges'
  );
}

export async function createOnlineChallenge(params: {
  code: string;
  title: string;
  subjectId: SubjectFilterId;
  gradeLevel: GradeFilter;
  questionIds: string[];
  profile: UserProfile;
}): Promise<OnlineChallenge> {
  const safeCode = params.code.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
  const safeTitle = params.title.trim().slice(0, 100);
  const creatorName = sanitizeDisplayName(params.profile.displayName) || 'Élève';
  const rows = await restRequest<Array<Record<string, unknown>>>('challenges', {
    method: 'POST',
    prefer: 'return=representation',
    body: {
      code: safeCode,
      title: safeTitle,
      subject_id: params.subjectId,
      grade_level: params.gradeLevel,
      question_ids: params.questionIds.slice(0, 15),
      creator_id: params.profile.userId,
      creator_name: creatorName,
      status: 'open',
      is_public: true,
    },
  });
  const d = rows?.[0] || {};
  return {
    id: String(d.id || safeCode),
    code: safeCode,
    title: safeTitle,
    subjectId: params.subjectId,
    gradeLevel: params.gradeLevel,
    questionIds: params.questionIds.slice(0, 15),
    creatorId: params.profile.userId,
    creatorName,
    creatorScore: 0,
    creatorTimeSec: 0,
    creatorFinished: false,
    opponentId: '',
    opponentName: '',
    opponentScore: 0,
    opponentTimeSec: 0,
    opponentFinished: false,
    winnerId: '',
    status: 'open',
    isPublic: true,
    createdAtMs: Date.now(),
    updatedAtMs: Date.now(),
  };
}

export async function joinOnlineChallenge(challengeId: string, profile: UserProfile): Promise<void> {
  await restRequest('challenges', {
    method: 'PATCH',
    params: new URLSearchParams({ id: `eq.${challengeId}` }),
    prefer: 'return=minimal',
    body: {
      opponent_id: profile.userId,
      opponent_name: sanitizeDisplayName(profile.displayName) || 'Élève',
      status: 'active',
    },
  });
}

export async function submitChallengeResult(
  challenge: OnlineChallenge,
  userId: string,
  score: number,
  timeSec: number
): Promise<{ winnerId: string; status: 'open' | 'active' | 'finished' }> {
  const isCreator = challenge.creatorId === userId;
  const safeScore = clampInt(score, 0, 20, 0);
  const safeTime = clampInt(timeSec, 0, 3600, 0);
  const nextState = resolveChallengeWinner({
    creatorId: challenge.creatorId,
    creatorScore: isCreator ? safeScore : challenge.creatorScore,
    creatorTimeSec: isCreator ? safeTime : challenge.creatorTimeSec,
    creatorFinished: isCreator ? true : challenge.creatorFinished,
    opponentId: challenge.opponentId,
    opponentScore: !isCreator ? safeScore : challenge.opponentScore,
    opponentTimeSec: !isCreator ? safeTime : challenge.opponentTimeSec,
    opponentFinished: !isCreator ? true : challenge.opponentFinished,
  });

  await restRequest('challenges', {
    method: 'PATCH',
    params: new URLSearchParams({ id: `eq.${challenge.id}` }),
    prefer: 'return=minimal',
    body: isCreator
      ? {
          creator_score: safeScore,
          creator_time_sec: safeTime,
          creator_finished: true,
          winner_id: nextState.winnerId || null,
          status: nextState.status,
        }
      : {
          opponent_score: safeScore,
          opponent_time_sec: safeTime,
          opponent_finished: true,
          winner_id: nextState.winnerId || null,
          status: nextState.status,
        },
  });
  return nextState;
}

// --- Contest Entries ---

export async function submitContestScore(params: {
  contestId: string;
  profile: UserProfile;
  score: number;
  totalQuestions: number;
  scoreOutOf20: number;
  timeSec: number;
}): Promise<void> {
  await restRequest('contest_entries', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      contest_id: params.contestId.slice(0, 64),
      user_id: params.profile.userId,
      display_name: sanitizeDisplayName(params.profile.displayName) || 'Élève',
      grade_level: coerceGradeLevel(params.profile.gradeLevel, '10e'),
      score: clampInt(params.score, 0, 50, 0),
      total_questions: clampInt(params.totalQuestions, 1, 50, 10),
      score_out_of_20: Math.max(0, Math.min(20, Number(params.scoreOutOf20) || 0)),
      time_sec: clampInt(params.timeSec, 0, 7200, 0),
      is_public: true,
    },
  });
}

export function subscribeContestEntries(
  contestId: string,
  onData: (entries: ContestEntry[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  return createRealtimeOrPollingSubscription(
    async () => {
      const rows = await restRequest<Array<Record<string, unknown>>>('contest_entries', {
        params: new URLSearchParams({
          contest_id: `eq.${contestId}`,
          is_public: 'eq.true',
          order: 'score.desc,time_sec.asc',
          limit: '20',
        }),
      });
      return (rows || []).map((d) => ({
        userId: String(d.user_id),
        contestId: String(d.contest_id),
        displayName: String(d.display_name || 'Élève'),
        gradeLevel: coerceGradeLevel(d.grade_level, '10e'),
        score: clampInt(d.score, 0, 50, 0),
        totalQuestions: clampInt(d.total_questions, 1, 50, 10),
        scoreOutOf20: Math.max(0, Math.min(20, Number(d.score_out_of_20) || 0)),
        timeSec: clampInt(d.time_sec, 0, 7200, 0),
        isPublic: Boolean(d.is_public),
        updatedAtMs: toMs(d.updated_at),
      }));
    },
    onData,
    onError,
    'contest_entries'
  );
}

// --- Study Groups, Members & Assignments ---

export function subscribeStudyGroups(
  onData: (groups: StudyGroup[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  return createRealtimeOrPollingSubscription(
    async () => {
      const rows = await restRequest<Array<Record<string, unknown>>>('study_groups', {
        params: new URLSearchParams({
          is_public: 'eq.true',
          order: 'created_at.desc',
          limit: '25',
        }),
      });
      return (rows || []).map((d) => ({
        id: String(d.id),
        code: String(d.code || ''),
        name: String(d.name || 'Groupe de classe'),
        gradeLevel: (d.grade_level === 'all' ? 'all' : coerceGradeLevel(d.grade_level, '10e')) as GradeFilter,
        creatorId: String(d.creator_id || ''),
        creatorName: String(d.creator_name || 'Élève'),
        isPublic: Boolean(d.is_public),
        createdAtMs: toMs(d.created_at),
      }));
    },
    onData,
    onError,
    'study_groups'
  );
}

export function subscribeGroupMembers(
  groupId: string,
  onData: (members: StudyGroupMember[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  return createRealtimeOrPollingSubscription(
    async () => {
      const rows = await restRequest<Array<Record<string, unknown>>>('study_group_members', {
        params: new URLSearchParams({
          group_id: `eq.${groupId}`,
          is_public: 'eq.true',
          order: 'points.desc',
          limit: '30',
        }),
      });
      return (rows || []).map((d) => ({
        userId: String(d.user_id),
        groupId: String(d.group_id),
        displayName: String(d.display_name || 'Élève'),
        gradeLevel: coerceGradeLevel(d.grade_level, '10e'),
        points: clampInt(d.points, 0, 1_000_000, 0),
        joinedAtMs: toMs(d.updated_at),
      }));
    },
    onData,
    onError,
    'study_group_members'
  );
}

export async function createStudyGroup(params: {
  code: string;
  name: string;
  gradeLevel: GradeFilter;
  profile: UserProfile;
  points: number;
}): Promise<StudyGroup> {
  const safeCode = params.code.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
  const safeName = params.name.trim().slice(0, 80);
  const creatorName = sanitizeDisplayName(params.profile.displayName) || 'Élève';
  const rows = await restRequest<Array<Record<string, unknown>>>('study_groups', {
    method: 'POST',
    prefer: 'return=representation',
    body: {
      code: safeCode,
      name: safeName,
      grade_level: params.gradeLevel,
      creator_id: params.profile.userId,
      creator_name: creatorName,
      is_public: true,
    },
  });
  const groupId = String(rows?.[0]?.id || '');
  if (groupId) {
    await joinStudyGroup(groupId, params.profile, params.points);
  }
  return {
    id: groupId,
    code: safeCode,
    name: safeName,
    gradeLevel: params.gradeLevel,
    creatorId: params.profile.userId,
    creatorName,
    isPublic: true,
    createdAtMs: Date.now(),
  };
}

export async function joinStudyGroup(
  groupId: string,
  profile: UserProfile,
  points: number
): Promise<void> {
  await restRequest('study_group_members', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      group_id: groupId,
      user_id: profile.userId,
      display_name: sanitizeDisplayName(profile.displayName) || 'Élève',
      grade_level: coerceGradeLevel(profile.gradeLevel, '10e'),
      points: clampInt(points, 0, 1_000_000, 0),
      is_public: true,
    },
  });
}

export function subscribeGroupAssignments(
  groupId: string,
  onData: (assignments: GroupAssignment[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  return createRealtimeOrPollingSubscription(
    async () => {
      const rows = await restRequest<Array<Record<string, unknown>>>('group_assignments', {
        params: new URLSearchParams({
          group_id: `eq.${groupId}`,
          is_public: 'eq.true',
          order: 'created_at.desc',
          limit: '20',
        }),
      });
      return (rows || []).map((d) => ({
        id: String(d.id),
        groupId: String(d.group_id),
        title: String(d.title || 'Devoir surveillé'),
        examType: (d.exam_type === 'bepc' || d.exam_type === 'entree7e'
          ? d.exam_type
          : 'quiz') as 'quiz' | 'bepc' | 'entree7e',
        subjectId: (d.subject_id || 'mix') as SubjectFilterId,
        dueDate: String(d.due_date || ''),
        questionCount: clampInt(d.question_count, 5, 25, 10),
        creatorId: String(d.creator_id || ''),
        creatorName: String(d.creator_name || 'Enseignant'),
        isPublic: Boolean(d.is_public),
        createdAtMs: toMs(d.created_at),
      }));
    },
    onData,
    onError,
    'group_assignments'
  );
}

export async function createGroupAssignment(params: {
  groupId: string;
  title: string;
  examType: 'quiz' | 'bepc' | 'entree7e';
  subjectId: SubjectFilterId;
  dueDate: string;
  questionCount: number;
  profile: UserProfile;
}): Promise<GroupAssignment> {
  const safeTitle = params.title.trim().slice(0, 100);
  const safeDue = params.dueDate.trim().slice(0, 20);
  const safeCount = clampInt(params.questionCount, 5, 25, 10);
  const creatorName = sanitizeDisplayName(params.profile.displayName) || 'Enseignant';
  const rows = await restRequest<Array<Record<string, unknown>>>('group_assignments', {
    method: 'POST',
    prefer: 'return=representation',
    body: {
      group_id: params.groupId,
      title: safeTitle,
      exam_type: params.examType,
      subject_id: params.subjectId,
      due_date: safeDue,
      question_count: safeCount,
      creator_id: params.profile.userId,
      creator_name: creatorName,
      is_public: true,
    },
  });
  return {
    id: String(rows?.[0]?.id || `asg-${Date.now()}`),
    groupId: params.groupId,
    title: safeTitle,
    examType: params.examType,
    subjectId: params.subjectId,
    dueDate: safeDue,
    questionCount: safeCount,
    creatorId: params.profile.userId,
    creatorName,
    isPublic: true,
    createdAtMs: Date.now(),
  };
}

// --- Tournaments & Participants ---

export function subscribeTournaments(
  onData: (tournaments: Tournament[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  return createRealtimeOrPollingSubscription(
    async () => {
      const rows = await restRequest<Array<Record<string, unknown>>>('tournaments', {
        params: new URLSearchParams({
          is_public: 'eq.true',
          order: 'created_at.desc',
          limit: '20',
        }),
      });
      return (rows || []).map((d) => ({
        id: String(d.id),
        title: String(d.title || 'Tournoi EduGui'),
        subjectId: (d.subject_id || 'mix') as SubjectFilterId,
        gradeLevel: (d.grade_level === 'all' ? 'all' : coerceGradeLevel(d.grade_level, '10e')) as GradeFilter,
        questionIds: Array.isArray(d.question_ids) ? d.question_ids : [],
        creatorId: String(d.creator_id || ''),
        creatorName: String(d.creator_name || 'Élève'),
        status: d.status === 'finished' ? ('finished' as const) : ('open' as const),
        isPublic: Boolean(d.is_public),
        createdAtMs: toMs(d.created_at),
      }));
    },
    onData,
    onError,
    'tournaments'
  );
}

export function subscribeTournamentParticipants(
  tournamentId: string,
  onData: (participants: TournamentParticipant[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  return createRealtimeOrPollingSubscription(
    async () => {
      const rows = await restRequest<Array<Record<string, unknown>>>('tournament_participants', {
        params: new URLSearchParams({
          tournament_id: `eq.${tournamentId}`,
          is_public: 'eq.true',
          order: 'score.desc,time_sec.asc',
          limit: '30',
        }),
      });
      return (rows || []).map((d) => ({
        userId: String(d.user_id),
        tournamentId: String(d.tournament_id),
        displayName: String(d.display_name || 'Élève'),
        gradeLevel: coerceGradeLevel(d.grade_level, '10e'),
        score: clampInt(d.score, 0, 20, 0),
        timeSec: clampInt(d.time_sec, 0, 3600, 0),
        isPublic: Boolean(d.is_public),
        updatedAtMs: toMs(d.updated_at),
      }));
    },
    onData,
    onError,
    'tournament_participants'
  );
}

export async function createTournament(params: {
  title: string;
  subjectId: SubjectFilterId;
  gradeLevel: GradeFilter;
  questionIds: string[];
  profile: UserProfile;
}): Promise<Tournament> {
  const id = `trn-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const safeTitle = params.title.trim().slice(0, 100);
  const creatorName = sanitizeDisplayName(params.profile.displayName) || 'Élève';
  await restRequest('tournaments', {
    method: 'POST',
    prefer: 'return=minimal',
    body: {
      id,
      title: safeTitle,
      subject_id: params.subjectId,
      grade_level: params.gradeLevel,
      question_ids: params.questionIds.slice(0, 15),
      creator_id: params.profile.userId,
      creator_name: creatorName,
      status: 'open',
      is_public: true,
    },
  });
  return {
    id,
    title: safeTitle,
    subjectId: params.subjectId,
    gradeLevel: params.gradeLevel,
    questionIds: params.questionIds.slice(0, 15),
    creatorId: params.profile.userId,
    creatorName,
    status: 'open',
    isPublic: true,
    createdAtMs: Date.now(),
  };
}

export async function submitTournamentScore(params: {
  tournamentId: string;
  profile: UserProfile;
  score: number;
  timeSec: number;
}): Promise<void> {
  await restRequest('tournament_participants', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      tournament_id: params.tournamentId,
      user_id: params.profile.userId,
      display_name: sanitizeDisplayName(params.profile.displayName) || 'Élève',
      grade_level: coerceGradeLevel(params.profile.gradeLevel, '10e'),
      score: clampInt(params.score, 0, 20, 0),
      time_sec: clampInt(params.timeSec, 0, 3600, 0),
      is_public: true,
    },
  });
}

// --- Custom Community Contests ---

export function subscribeCustomContests(
  onData: (contests: CustomContest[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  return createRealtimeOrPollingSubscription(
    async () => {
      const rows = await restRequest<Array<Record<string, unknown>>>('custom_contests', {
        params: new URLSearchParams({
          is_public: 'eq.true',
          order: 'created_at.desc',
          limit: '20',
        }),
      });
      return (rows || []).map((d) => ({
        id: String(d.id),
        code: String(d.code || 'CONC-OPEN'),
        title: String(d.title || 'Concours communautaire'),
        subtitle: String(d.subtitle || 'Épreuve chronométrée'),
        subjectId: (d.subject_id || 'mix') as SubjectFilterId,
        gradeLevel: (d.grade_level === 'all' ? 'all' : coerceGradeLevel(d.grade_level, '10e')) as GradeFilter,
        questionCount: clampInt(d.question_count, 5, 25, 10),
        durationSec: clampInt(d.duration_sec, 120, 3600, 300),
        xpReward: clampInt(d.xp_reward, 50, 500, 180),
        creatorId: String(d.creator_id || ''),
        creatorName: String(d.creator_name || 'Organisateur'),
        isBepcFull: Boolean(d.is_bepc_full),
        isPublic: Boolean(d.is_public),
        createdAtMs: toMs(d.created_at),
      }));
    },
    onData,
    onError,
    'custom_contests'
  );
}

export async function createCustomContest(params: {
  code: string;
  title: string;
  subtitle: string;
  subjectId: SubjectFilterId;
  gradeLevel: GradeFilter;
  questionCount: number;
  durationSec: number;
  xpReward: number;
  isBepcFull?: boolean;
  profile: UserProfile;
}): Promise<CustomContest> {
  const id = `cc-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const safeCode = params.code.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
  const safeTitle = params.title.trim().slice(0, 100);
  const safeSubtitle = params.subtitle.trim().slice(0, 120) || 'Concours ouvert';
  const safeCount = clampInt(params.questionCount, 5, 25, 10);
  const safeDuration = clampInt(params.durationSec, 120, 3600, 300);
  const safeXp = clampInt(params.xpReward, 50, 500, 180);
  const creatorName = sanitizeDisplayName(params.profile.displayName) || 'Organisateur';

  await restRequest('custom_contests', {
    method: 'POST',
    prefer: 'return=minimal',
    body: {
      id,
      code: safeCode,
      title: safeTitle,
      subtitle: safeSubtitle,
      subject_id: params.subjectId,
      grade_level: params.gradeLevel,
      question_count: safeCount,
      duration_sec: safeDuration,
      xp_reward: safeXp,
      creator_id: params.profile.userId,
      creator_name: creatorName,
      is_bepc_full: Boolean(params.isBepcFull),
      is_public: true,
    },
  });

  return {
    id,
    code: safeCode,
    title: safeTitle,
    subtitle: safeSubtitle,
    subjectId: params.subjectId,
    gradeLevel: params.gradeLevel,
    questionCount: safeCount,
    durationSec: safeDuration,
    xpReward: safeXp,
    creatorId: params.profile.userId,
    creatorName,
    isBepcFull: Boolean(params.isBepcFull),
    isPublic: true,
    createdAtMs: Date.now(),
  };
}
