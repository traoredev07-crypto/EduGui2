import crypto from 'crypto';
import type { ActivityHistoryItem, GradeLevel, UserProfile, UserProgress, UserRole } from '../types';
import { computeInitials, createEmptyProgress, isValidGradeLevel, sanitizeDisplayName } from './learning';
import { buildStudentReferralCode, normalizeReferralCode, normalizeStudentAccountKey } from './studentAuth';

interface AdminConfig {
  url: string;
  serviceRoleKey: string;
  anonKey: string;
}

export interface SupabaseProfileRecord {
  user_id: string;
  email?: string | null;
  display_name: string;
  pseudo?: string | null;
  pseudo_key?: string | null;
  referral_code?: string | null;
  referred_by_uid?: string | null;
  referrals_count?: number | null;
  referral_bonus_xp?: number | null;
  grade_level: string;
  daily_goal_xp?: number | null;
  role?: string | null;
  school?: string | null;
  registered?: boolean | null;
}

export function getSupabaseAdminConfig(): AdminConfig | null {
  const rawUrl = (process.env.SUPABASE_URL || '').trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anonKey = (process.env.SUPABASE_ANON_KEY || '').trim() || serviceRoleKey;
  if (!rawUrl || !serviceRoleKey) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    return {
      url: parsed.origin,
      serviceRoleKey,
      anonKey,
    };
  } catch {
    return null;
  }
}

export function buildPseudoAuthEmail(pseudoKey: string): string {
  const lower = String(pseudoKey || '').trim().toLowerCase();
  const cleanLocal =
    lower
      .replace(/[^a-z0-9._-]/g, '_')
      .replace(/\.{2,}/g, '.')
      .replace(/^[._-]+|[._-]+$/g, '')
      .slice(0, 32) || 'eleve';
  const digest = crypto.createHash('sha256').update(lower).digest('hex').slice(0, 6);
  return `${cleanLocal}-${digest}@students.edugui.app`;
}

function isMissingColumnError(status: number, bodyText: string): boolean {
  if (status !== 400 && status !== 404) return false;
  return /PGRST204|42703|column .* does not exist|Could not find the .* column/i.test(bodyText);
}

async function adminFetch(
  cfg: AdminConfig,
  pathWithQuery: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: unknown;
    prefer?: string;
    bearerToken?: string;
    apiKey?: string;
  } = {}
): Promise<{ ok: boolean; status: number; text: string; json: unknown }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    apikey: options.apiKey || cfg.serviceRoleKey,
    Authorization: `Bearer ${options.bearerToken || cfg.serviceRoleKey}`,
  };
  if (options.prefer) {
    headers.Prefer = options.prefer;
  }
  const res = await fetch(`${cfg.url}${pathWithQuery}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text().catch(() => '');
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }
  return { ok: res.ok, status: res.status, text, json };
}

function clampInt(n: unknown, min: number, max: number, fb = 0): number {
  const num = Number(n);
  return Number.isFinite(num) ? Math.max(min, Math.min(max, Math.round(num))) : fb;
}

export async function isPseudoTakenInSupabase(
  pseudoKey: string,
  excludeUid?: string
): Promise<boolean> {
  const cfg = getSupabaseAdminConfig();
  if (!cfg) return false;
  const cleanKey = String(pseudoKey || '').trim().toLowerCase();
  if (!cleanKey) return false;

  const params = new URLSearchParams({
    pseudo_key: `eq.${cleanKey}`,
    select: 'user_id',
    limit: '2',
  });
  const res = await adminFetch(cfg, `/rest/v1/profiles?${params.toString()}`);
  if (res.ok && Array.isArray(res.json)) {
    return (res.json as Array<{ user_id?: string }>).some(
      (r) => r.user_id && r.user_id !== excludeUid
    );
  }
  if (!res.ok && isMissingColumnError(res.status, res.text)) {
    // Fallback: check Auth Admin users metadata if pseudo_key column hasn't been migrated yet
    const authRes = await adminFetch(cfg, '/auth/v1/admin/users?page=1&per_page=1000');
    if (authRes.ok && authRes.json && typeof authRes.json === 'object') {
      const users = (authRes.json as { users?: Array<{ id?: string; user_metadata?: Record<string, unknown> }> }).users || [];
      return users.some((u) => {
        if (!u.id || u.id === excludeUid) return false;
        const metaKey = String(u.user_metadata?.pseudo_key || u.user_metadata?.pseudo || '')
          .trim()
          .toLowerCase();
        return metaKey === cleanKey;
      });
    }
  }
  return false;
}

export async function findSupabaseSponsorByCodeOrPseudo(
  rawReferralCode?: string
): Promise<{ uid: string; pseudo?: string; referralCode: string; displayName: string; gradeLevel: GradeLevel } | null> {
  const cfg = getSupabaseAdminConfig();
  if (!cfg) return null;
  const normalized = normalizeReferralCode(rawReferralCode);
  if (!normalized) return null;
  const lower = normalized.toLowerCase();

  // Check by pseudo_key first
  const byPseudoParams = new URLSearchParams({
    pseudo_key: `eq.${lower}`,
    select: 'user_id,display_name,pseudo,referral_code,grade_level',
    limit: '1',
  });
  const byPseudoRes = await adminFetch(cfg, `/rest/v1/profiles?${byPseudoParams.toString()}`);
  if (byPseudoRes.ok && Array.isArray(byPseudoRes.json) && byPseudoRes.json.length > 0) {
    const row = byPseudoRes.json[0] as SupabaseProfileRecord;
    return {
      uid: row.user_id,
      pseudo: row.pseudo || undefined,
      referralCode: row.referral_code || buildStudentReferralCode(row.user_id),
      displayName: row.display_name || 'Élève',
      gradeLevel: isValidGradeLevel(row.grade_level) ? row.grade_level : '10e',
    };
  }

  // Check by referral_code
  const byCodeParams = new URLSearchParams({
    referral_code: `eq.${normalized}`,
    select: 'user_id,display_name,pseudo,referral_code,grade_level',
    limit: '1',
  });
  const byCodeRes = await adminFetch(cfg, `/rest/v1/profiles?${byCodeParams.toString()}`);
  if (byCodeRes.ok && Array.isArray(byCodeRes.json) && byCodeRes.json.length > 0) {
    const row = byCodeRes.json[0] as SupabaseProfileRecord;
    return {
      uid: row.user_id,
      pseudo: row.pseudo || undefined,
      referralCode: row.referral_code || normalized,
      displayName: row.display_name || 'Élève',
      gradeLevel: isValidGradeLevel(row.grade_level) ? row.grade_level : '10e',
    };
  }

  // Fallback: match EDU-XXXXXX derived from user_id across profiles if migration 0002 not yet applied
  if (normalized.startsWith('EDU-')) {
    const allParams = new URLSearchParams({
      select: 'user_id,display_name,grade_level',
      limit: '1000',
    });
    const allRes = await adminFetch(cfg, `/rest/v1/profiles?${allParams.toString()}`);
    if (allRes.ok && Array.isArray(allRes.json)) {
      const hit = (allRes.json as SupabaseProfileRecord[]).find(
        (r) => buildStudentReferralCode(r.user_id) === normalized
      );
      if (hit) {
        return {
          uid: hit.user_id,
          referralCode: normalized,
          displayName: hit.display_name || 'Élève',
          gradeLevel: isValidGradeLevel(hit.grade_level) ? hit.grade_level : '10e',
        };
      }
    }
  }

  return null;
}

export async function upsertSupabaseProfileAndProgress(
  uid: string,
  profile: UserProfile,
  progress: UserProgress,
  extras?: { email?: string; pseudoKey?: string; referredByUid?: string }
): Promise<boolean> {
  const cfg = getSupabaseAdminConfig();
  if (!cfg) return false;

  const safeName = sanitizeDisplayName(profile.displayName) || 'Élève';
  const safeGrade: GradeLevel = isValidGradeLevel(profile.gradeLevel) ? profile.gradeLevel : '10e';
  const safeRole: UserRole = profile.role === 'enseignant_parent' ? 'enseignant_parent' : 'eleve';
  const safeSchool = (profile.school || '').trim().slice(0, 80);
  const safeGoal = clampInt(profile.dailyGoalXp, 20, 2000, 100);
  const pseudoKey = extras?.pseudoKey || (profile.pseudo ? profile.pseudo.trim().toLowerCase() : undefined);
  const referralCode = profile.referralCode || buildStudentReferralCode(uid);

  const extendedBody: Record<string, unknown> = {
    user_id: uid,
    ...(extras?.email ? { email: extras.email.slice(0, 200) } : {}),
    display_name: safeName,
    ...(profile.pseudo ? { pseudo: profile.pseudo.slice(0, 24) } : {}),
    ...(pseudoKey ? { pseudo_key: pseudoKey.slice(0, 24) } : {}),
    referral_code: referralCode.slice(0, 24),
    ...(extras?.referredByUid ? { referred_by_uid: extras.referredByUid } : {}),
    referrals_count: clampInt(profile.referralsCount, 0, 100_000, 0),
    referral_bonus_xp: clampInt(profile.referralBonusXp, 0, 1_000_000, 0),
    grade_level: safeGrade,
    daily_goal_xp: safeGoal,
    role: safeRole,
    school: safeSchool,
    registered: true,
  };

  let profRes = await adminFetch(cfg, '/rest/v1/profiles', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: extendedBody,
  });

  if (!profRes.ok && isMissingColumnError(profRes.status, profRes.text)) {
    profRes = await adminFetch(cfg, '/rest/v1/profiles', {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        user_id: uid,
        ...(extras?.email ? { email: extras.email.slice(0, 200) } : {}),
        display_name: safeName,
        grade_level: safeGrade,
        daily_goal_xp: safeGoal,
        role: safeRole,
        school: safeSchool,
        registered: true,
      },
    });
  }

  const progRes = await adminFetch(cfg, '/rest/v1/user_progress', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      user_id: uid,
      total_xp: clampInt(progress.totalXp, 0, 1_000_000, 0),
      streak: clampInt(progress.streak, 0, 3650, 0),
      last_study_date: (progress.lastStudyDate || '').slice(0, 20),
      mastered_lesson_ids: (progress.masteredLessonIds || []).slice(0, 300),
      completed_exercise_ids: (progress.completedExerciseIds || []).slice(0, 2000),
      mastered_card_ids: (progress.masteredCardIds || []).slice(0, 300),
      missed_question_ids: (progress.missedQuestionIds || []).slice(0, 80),
      exam_target_date: (progress.examTargetDate || '').slice(0, 20),
      quizzes_completed: clampInt(progress.quizzesCompleted, 0, 50_000, 0),
      challenges_won: clampInt(progress.challengesWon, 0, 50_000, 0),
      best_quiz_score: Math.max(0, Math.min(20, Number(progress.bestQuizScore) || 0)),
      consecutive_quiz_passes: clampInt(progress.consecutiveQuizPasses, 0, 5000, 0),
      best_quiz_win_streak: clampInt(progress.bestQuizWinStreak, 0, 5000, 0),
      subject_xp: progress.subjectXp || {},
      badges: (progress.badges || []).slice(0, 40),
    },
  });

  const lbRes = await adminFetch(cfg, '/rest/v1/leaderboard_entries', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      user_id: uid,
      display_name: safeName,
      initials: computeInitials(safeName),
      grade_level: safeGrade,
      points: clampInt(progress.totalXp, 0, 1_000_000, 0),
      streak: clampInt(progress.streak, 0, 3650, 0),
      quizzes_completed: clampInt(progress.quizzesCompleted, 0, 50_000, 0),
      exercises_completed: clampInt((progress.completedExerciseIds || []).length, 0, 50_000, 0),
      lessons_mastered: clampInt((progress.masteredLessonIds || []).length, 0, 5000, 0),
      challenges_won: clampInt(progress.challengesWon, 0, 50_000, 0),
      badge_count: clampInt((progress.badges || []).length, 0, 50, 0),
      subject_points: progress.subjectXp || {},
      is_public: true,
    },
  });

  return profRes.ok && progRes.ok && lbRes.ok;
}

export async function createSupabaseStudentUser(params: {
  displayName: string;
  pseudo: string;
  pseudoKey: string;
  gradeLevel: GradeLevel;
  password: string;
  referredByUid?: string;
  referredByCode?: string;
}): Promise<{
  created: boolean;
  uid?: string;
  email?: string;
  referralCode?: string;
  pseudoConflict?: boolean;
  error?: string;
}> {
  const cfg = getSupabaseAdminConfig();
  if (!cfg) {
    return { created: false };
  }

  const pseudoTaken = await isPseudoTakenInSupabase(params.pseudoKey);
  if (pseudoTaken) {
    return { created: false, pseudoConflict: true };
  }

  const authEmail = buildPseudoAuthEmail(params.pseudoKey);
  const authRes = await adminFetch(cfg, '/auth/v1/admin/users', {
    method: 'POST',
    body: {
      email: authEmail,
      password: params.password,
      email_confirm: true,
      user_metadata: {
        display_name: params.displayName,
        pseudo: params.pseudo,
        pseudo_key: params.pseudoKey,
        grade_level: params.gradeLevel,
      },
    },
  });

  if (!authRes.ok) {
    const msg =
      typeof (authRes.json as { msg?: string; message?: string })?.msg === 'string'
        ? (authRes.json as { msg: string }).msg
        : typeof (authRes.json as { message?: string })?.message === 'string'
        ? (authRes.json as { message: string }).message
        : authRes.text;
    if (/already registered|already exists|duplicate/i.test(msg)) {
      return { created: false, pseudoConflict: true };
    }
    return { created: false, error: msg || `HTTP ${authRes.status}` };
  }

  const createdUser = authRes.json as { id?: string; email?: string } | null;
  const uid = createdUser?.id;
  if (!uid) {
    return { created: false, error: 'Missing user id from Supabase Auth' };
  }

  const referralCode = buildStudentReferralCode(uid);
  // Update metadata with referralCode
  await adminFetch(cfg, `/auth/v1/admin/users/${encodeURIComponent(uid)}`, {
    method: 'PUT',
    body: {
      user_metadata: {
        display_name: params.displayName,
        pseudo: params.pseudo,
        pseudo_key: params.pseudoKey,
        grade_level: params.gradeLevel,
        referral_code: referralCode,
      },
    },
  });

  const profile: UserProfile = {
    userId: uid,
    email: authEmail,
    displayName: params.displayName,
    pseudo: params.pseudo,
    referralCode,
    ...(params.referredByCode ? { referredByCode: params.referredByCode } : {}),
    referralsCount: 0,
    referralBonusXp: 0,
    gradeLevel: params.gradeLevel,
    dailyGoalXp: 100,
    role: 'eleve',
    school: '',
    registered: true,
  };
  const progress = createEmptyProgress(uid);

  await upsertSupabaseProfileAndProgress(uid, profile, progress, {
    email: authEmail,
    pseudoKey: params.pseudoKey,
    referredByUid: params.referredByUid,
  });

  return { created: true, uid, email: authEmail, referralCode };
}

export async function creditSupabaseSponsorBonus(params: {
  sponsorUid: string;
  newStudentPseudo: string;
  bonusXp: number;
}): Promise<boolean> {
  const cfg = getSupabaseAdminConfig();
  if (!cfg) return false;

  const profParams = new URLSearchParams({
    user_id: `eq.${params.sponsorUid}`,
    limit: '1',
  });
  const profRes = await adminFetch(cfg, `/rest/v1/profiles?${profParams.toString()}`);
  const progRes = await adminFetch(cfg, `/rest/v1/user_progress?${profParams.toString()}`);
  if (!profRes.ok || !Array.isArray(profRes.json) || profRes.json.length === 0) {
    return false;
  }

  const pRow = profRes.json[0] as SupabaseProfileRecord;
  const gRow =
    progRes.ok && Array.isArray(progRes.json) && progRes.json.length > 0
      ? (progRes.json[0] as Record<string, unknown>)
      : {};

  const nextReferralsCount = clampInt(pRow.referrals_count, 0, 100_000, 0) + 1;
  const nextReferralBonus = clampInt(pRow.referral_bonus_xp, 0, 1_000_000, 0) + params.bonusXp;
  const nextTotalXp = clampInt(gRow.total_xp, 0, 1_000_000, 0) + params.bonusXp;

  await adminFetch(
    cfg,
    `/rest/v1/profiles?${new URLSearchParams({ user_id: `eq.${params.sponsorUid}` }).toString()}`,
    {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: {
        referrals_count: nextReferralsCount,
        referral_bonus_xp: nextReferralBonus,
      },
    }
  );

  await adminFetch(
    cfg,
    `/rest/v1/user_progress?${new URLSearchParams({ user_id: `eq.${params.sponsorUid}` }).toString()}`,
    {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: { total_xp: nextTotalXp },
    }
  );

  await adminFetch(
    cfg,
    `/rest/v1/leaderboard_entries?${new URLSearchParams({ user_id: `eq.${params.sponsorUid}` }).toString()}`,
    {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: { points: nextTotalXp },
    }
  );

  await recordSupabaseActivityHistory(params.sponsorUid, {
    id: crypto.randomUUID(),
    userId: params.sponsorUid,
    kind: 'challenge',
    title: `Parrainage validé (@${params.newStudentPseudo})`,
    subjectId: 'mix',
    xpEarned: params.bonusXp,
    createdAtMs: Date.now(),
  });

  return true;
}

export async function recordSupabaseActivityHistory(
  uid: string,
  entry: ActivityHistoryItem
): Promise<boolean> {
  const cfg = getSupabaseAdminConfig();
  if (!cfg) return false;
  const res = await adminFetch(cfg, '/rest/v1/activity_history', {
    method: 'POST',
    prefer: 'return=minimal',
    body: {
      user_id: uid,
      kind: entry.kind,
      title: entry.title.slice(0, 120),
      subject_id: entry.subjectId,
      xp_earned: clampInt(entry.xpEarned, 0, 2000, 0),
      score_out_of_20:
        typeof entry.scoreOutOf20 === 'number'
          ? Math.max(0, Math.min(20, entry.scoreOutOf20))
          : null,
    },
  });
  return res.ok;
}

export async function updateSupabaseStudentPseudo(params: {
  uid: string;
  displayName: string;
  pseudo: string;
  pseudoKey: string;
  gradeLevel: GradeLevel;
  referralCode: string;
}): Promise<boolean> {
  const cfg = getSupabaseAdminConfig();
  if (!cfg) return false;

  await adminFetch(cfg, `/auth/v1/admin/users/${encodeURIComponent(params.uid)}`, {
    method: 'PUT',
    body: {
      user_metadata: {
        display_name: params.displayName,
        pseudo: params.pseudo,
        pseudo_key: params.pseudoKey,
        grade_level: params.gradeLevel,
        referral_code: params.referralCode,
      },
    },
  });

  const patchRes = await adminFetch(
    cfg,
    `/rest/v1/profiles?${new URLSearchParams({ user_id: `eq.${params.uid}` }).toString()}`,
    {
      method: 'PATCH',
      prefer: 'return=minimal',
      body: {
        pseudo: params.pseudo,
        pseudo_key: params.pseudoKey,
        referral_code: params.referralCode,
      },
    }
  );
  return patchRes.ok;
}

export type SupabaseLoginLookup =
  | { status: 'not_configured' }
  | { status: 'not_found' }
  | { status: 'ambiguous_name' }
  | { status: 'invalid_password' }
  | {
      status: 'authenticated';
      uid: string;
      profile: UserProfile;
      progress: UserProgress;
      history: ActivityHistoryItem[];
    };

export async function authenticateStudentViaSupabase(
  rawIdentifier: string,
  password: string
): Promise<SupabaseLoginLookup> {
  const cfg = getSupabaseAdminConfig();
  if (!cfg) return { status: 'not_configured' };

  const cleaned = String(rawIdentifier || '').trim();
  const pseudoKey = cleaned.replace(/^@+/, '').toLowerCase();
  const nameKey = normalizeStudentAccountKey(cleaned);

  // 1. Lookup by pseudo_key in profiles
  let targetProfile: SupabaseProfileRecord | null = null;
  if (pseudoKey) {
    const res = await adminFetch(
      cfg,
      `/rest/v1/profiles?${new URLSearchParams({
        pseudo_key: `eq.${pseudoKey}`,
        limit: '1',
      }).toString()}`
    );
    if (res.ok && Array.isArray(res.json) && res.json.length > 0) {
      targetProfile = res.json[0] as SupabaseProfileRecord;
    }
  }

  // 2. Fallback lookup by display_name (must be unambiguous)
  if (!targetProfile && nameKey) {
    const res = await adminFetch(
      cfg,
      `/rest/v1/profiles?${new URLSearchParams({
        select: 'user_id,email,display_name,pseudo,pseudo_key,referral_code,referrals_count,referral_bonus_xp,grade_level,daily_goal_xp,role,school,registered',
        limit: '1000',
      }).toString()}`
    );
    if (res.ok && Array.isArray(res.json)) {
      const rows = res.json as SupabaseProfileRecord[];
      const exactPseudo = rows.find((r) => (r.pseudo_key || '').toLowerCase() === pseudoKey);
      if (exactPseudo) {
        targetProfile = exactPseudo;
      } else {
        const matches = rows.filter((r) => normalizeStudentAccountKey(r.display_name) === nameKey);
        if (matches.length > 1) {
          return { status: 'ambiguous_name' };
        }
        if (matches.length === 1) {
          targetProfile = matches[0];
        }
      }
    }
  }

  if (!targetProfile || !targetProfile.email) {
    return { status: 'not_found' };
  }

  // Verify password against Supabase Auth
  const authRes = await adminFetch(cfg, '/auth/v1/token?grant_type=password', {
    method: 'POST',
    apiKey: cfg.anonKey,
    bearerToken: cfg.anonKey,
    body: {
      email: targetProfile.email,
      password,
    },
  });

  if (!authRes.ok) {
    return { status: 'invalid_password' };
  }

  const uid = targetProfile.user_id;
  const progRes = await adminFetch(
    cfg,
    `/rest/v1/user_progress?${new URLSearchParams({ user_id: `eq.${uid}`, limit: '1' }).toString()}`
  );
  const histRes = await adminFetch(
    cfg,
    `/rest/v1/activity_history?${new URLSearchParams({
      user_id: `eq.${uid}`,
      order: 'created_at.desc',
      limit: '30',
    }).toString()}`
  );

  const gRow =
    progRes.ok && Array.isArray(progRes.json) && progRes.json.length > 0
      ? (progRes.json[0] as Record<string, unknown>)
      : null;

  const profile: UserProfile = {
    userId: uid,
    email: targetProfile.email || undefined,
    displayName: targetProfile.display_name || 'Élève',
    pseudo: targetProfile.pseudo || undefined,
    referralCode: targetProfile.referral_code || buildStudentReferralCode(uid),
    referralsCount: clampInt(targetProfile.referrals_count, 0, 100_000, 0),
    referralBonusXp: clampInt(targetProfile.referral_bonus_xp, 0, 1_000_000, 0),
    gradeLevel: isValidGradeLevel(targetProfile.grade_level) ? targetProfile.grade_level : '10e',
    dailyGoalXp: clampInt(targetProfile.daily_goal_xp, 20, 2000, 100),
    role: targetProfile.role === 'enseignant_parent' ? 'enseignant_parent' : 'eleve',
    school: typeof targetProfile.school === 'string' ? targetProfile.school : '',
    registered: targetProfile.registered !== false,
  };

  const progress: UserProgress = gRow
    ? {
        userId: uid,
        totalXp: clampInt(gRow.total_xp, 0, 1_000_000, 0),
        streak: clampInt(gRow.streak, 0, 3650, 0),
        lastStudyDate: typeof gRow.last_study_date === 'string' ? gRow.last_study_date : '',
        masteredLessonIds: Array.isArray(gRow.mastered_lesson_ids) ? gRow.mastered_lesson_ids : [],
        completedExerciseIds: Array.isArray(gRow.completed_exercise_ids) ? gRow.completed_exercise_ids : [],
        masteredCardIds: Array.isArray(gRow.mastered_card_ids) ? gRow.mastered_card_ids : [],
        missedQuestionIds: Array.isArray(gRow.missed_question_ids) ? gRow.missed_question_ids : [],
        examTargetDate: typeof gRow.exam_target_date === 'string' ? gRow.exam_target_date : '',
        quizzesCompleted: clampInt(gRow.quizzes_completed, 0, 50_000, 0),
        challengesWon: clampInt(gRow.challenges_won, 0, 50_000, 0),
        bestQuizScore: Math.max(0, Math.min(20, Number(gRow.best_quiz_score) || 0)),
        consecutiveQuizPasses: clampInt(gRow.consecutive_quiz_passes, 0, 5000, 0),
        bestQuizWinStreak: clampInt(gRow.best_quiz_win_streak, 0, 5000, 0),
        subjectXp:
          gRow.subject_xp && typeof gRow.subject_xp === 'object'
            ? (gRow.subject_xp as Record<string, number>)
            : {},
        badges: Array.isArray(gRow.badges) ? gRow.badges : [],
      }
    : createEmptyProgress(uid);

  const history: ActivityHistoryItem[] =
    histRes.ok && Array.isArray(histRes.json)
      ? (histRes.json as Array<Record<string, unknown>>).map((r) => ({
          id: String(r.id),
          userId: uid,
          kind: r.kind as ActivityHistoryItem['kind'],
          title: String(r.title || ''),
          subjectId: (r.subject_id || 'mix') as ActivityHistoryItem['subjectId'],
          xpEarned: clampInt(r.xp_earned, 0, 2000, 0),
          scoreOutOf20: typeof r.score_out_of_20 === 'number' ? r.score_out_of_20 : undefined,
          createdAtMs: typeof r.created_at === 'string' ? Date.parse(r.created_at) || Date.now() : Date.now(),
        }))
      : [];

  return { status: 'authenticated', uid, profile, progress, history };
}
