import type { Contest, SubjectFilterId, SubjectId } from '../types';
import { SUBJECT_MAP } from '../data/subjects';

export interface WeeklySundayContest extends Contest {
  weekKey: string;
  weekNumber: number;
  year: number;
  sundayDateIso: string; // YYYY-MM-DD
  sundayLabel: string; // e.g. "Dimanche 27 décembre"
  startsAtMs: number;
  endsAtMs: number;
  status: 'upcoming' | 'live' | 'closed';
  topicHighlight: string;
  penaltyPoints: number;
  winBonusXp: number;
  podiumTop3BonusXp: number;
}

export interface WeeklyContestRecord {
  scoreOutOf20: number;
  xpEarned: number;
  bonusXp: number;
  completedAtMs: number;
}

export interface WeeklyContestLedger {
  firstSeenMs: number;
  acceptedIds: string[];
  declinedIds: string[];
  completed: Record<string, WeeklyContestRecord>;
  penalizedIds: string[];
  totalPenaltyPoints: number;
  consecutiveMissed: number;
  lastCheckedAtMs: number;
}

export type RankingStanding = 'protege' | 'en_baisse' | 'declasse';

export const MISSED_SUNDAY_PENALTY_POINTS = 120;
export const SUNDAY_WIN_BONUS_XP = 300;
export const SUNDAY_PODIUM_BONUS_XP = 150;
export const SUNDAY_PASS_BONUS_XP = 80;
export const SUNDAY_BASE_XP_REWARD = 350;

const SUBJECT_ROTATION: Array<{ subjectId: SubjectFilterId; highlight: string }> = [
  { subjectId: 'maths', highlight: 'Équations, géométrie & calcul littéral' },
  { subjectId: 'francais', highlight: 'Orthographe, grammaire & compréhension' },
  { subjectId: 'physique', highlight: 'Électricité, mécanique & optique' },
  { subjectId: 'histoire', highlight: 'Grands empires & histoire de la Guinée' },
  { subjectId: 'mix', highlight: 'Spécial BEPC Blanc (toutes matières)' },
  { subjectId: 'chimie', highlight: 'Atomes, réactions & solutions' },
  { subjectId: 'biologie', highlight: 'Corps humain, cellule & écologie' },
  { subjectId: 'geographie', highlight: 'Relief, climat & économie guinéenne' },
  { subjectId: 'ecm', highlight: 'Citoyenneté, Constitution & institutions' },
  { subjectId: 'anglais', highlight: 'Grammar, vocabulary & reading' },
];

const MONTHS_FR = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function formatLocalIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/**
 * Returns the Sunday ending the ISO week (Mon–Sun) containing `refDate`, shifted by `weekOffset`.
 */
export function getSundayForWeek(refDate: Date, weekOffset = 0): Date {
  const local = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  const day = local.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  const daysUntilSunday = day === 0 ? 0 : 7 - day;
  local.setDate(local.getDate() + daysUntilSunday + weekOffset * 7);
  return local;
}

/**
 * Returns ISO week number & year for a given local date.
 */
export function getIsoWeekInfo(date: Date): { year: number; weekNumber: number } {
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const weekNumber = Math.ceil((((target.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return { year: target.getUTCFullYear(), weekNumber };
}

/**
 * Deterministically builds the algorithm-selected Sunday contest for the week
 * containing `refDate`, shifted by `weekOffset` (0 = this week, -1 = last Sunday, +1 = next week).
 */
export function buildWeeklySundayContest(
  refDate: Date = new Date(),
  weekOffset = 0
): WeeklySundayContest {
  const sunday = getSundayForWeek(refDate, weekOffset);
  const { year, weekNumber } = getIsoWeekInfo(sunday);
  const weekKey = `${year}-S${pad2(weekNumber)}`;
  const contestId = `sunday-${year}-S${pad2(weekNumber)}`;
  const sundayDateIso = formatLocalIsoDate(sunday);
  const sundayLabel = `Dimanche ${sunday.getDate()} ${MONTHS_FR[sunday.getMonth()]}`;

  // Deterministic rotation using absolute week index
  const absIndex = (year * 53 + weekNumber) % SUBJECT_ROTATION.length;
  const pick = SUBJECT_ROTATION[Math.abs(absIndex)];
  const subjectName =
    pick.subjectId === 'mix'
      ? 'Toutes matières (BEPC)'
      : SUBJECT_MAP[pick.subjectId as SubjectId]?.name || pick.subjectId;

  const startsAt = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate(), 0, 0, 0, 0);
  const endsAt = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate(), 23, 59, 59, 999);
  const nowMs = refDate.getTime();

  let status: 'upcoming' | 'live' | 'closed' = 'upcoming';
  if (nowMs >= startsAt.getTime() && nowMs <= endsAt.getTime()) {
    status = 'live';
  } else if (nowMs > endsAt.getTime()) {
    status = 'closed';
  }

  return {
    id: contestId,
    weekKey,
    weekNumber,
    year,
    sundayDateIso,
    sundayLabel,
    startsAtMs: startsAt.getTime(),
    endsAtMs: endsAt.getTime(),
    status,
    title: `Concours du Dimanche — ${subjectName}`,
    subtitle: `Épreuve officielle algorithmique · ${sundayLabel} (Semaine ${weekNumber})`,
    subjectId: pick.subjectId,
    gradeLevel: 'all',
    questionCount: pick.subjectId === 'mix' ? 18 : 15,
    durationSec: pick.subjectId === 'mix' ? 600 : 480,
    xpReward: SUNDAY_BASE_XP_REWARD,
    closesLabel: status === 'live' ? 'Ouvert aujourd’hui jusqu’à 23h59' : sundayLabel,
    description: `L’algorithme EduGui a choisi « ${subjectName} » cette semaine (${pick.highlight}). Gagnez pour bondir dans le classement ; l’absence entraîne -${MISSED_SUNDAY_PENALTY_POINTS} pts et un risque de déclassement.`,
    isBepcFull: pick.subjectId === 'mix',
    topicHighlight: pick.highlight,
    penaltyPoints: MISSED_SUNDAY_PENALTY_POINTS,
    winBonusXp: SUNDAY_WIN_BONUS_XP,
    podiumTop3BonusXp: SUNDAY_PODIUM_BONUS_XP,
  };
}

export function formatCountdownUntil(targetMs: number, nowMs: number = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  if (diffSec === 0) return 'En cours';
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  if (days > 0) return `${days} j ${hours} h`;
  if (hours > 0) return `${hours} h ${minutes} min`;
  return `${Math.max(1, minutes)} min`;
}

export function computeSundayContestReward(params: {
  correct: number;
  total: number;
  scoreOutOf20: number;
  baseXpReward: number;
}): { totalXp: number; baseXp: number; bonusXp: number; tierLabel: string } {
  const total = Math.max(1, params.total);
  const baseXp = Math.round((Math.max(0, params.correct) / total) * params.baseXpReward);
  let bonusXp = 0;
  let tierLabel = 'Participation enregistrée';

  if (params.scoreOutOf20 >= 18) {
    bonusXp = SUNDAY_WIN_BONUS_XP;
    tierLabel = 'Victoire · Champion du Dimanche';
  } else if (params.scoreOutOf20 >= 15) {
    bonusXp = SUNDAY_PODIUM_BONUS_XP;
    tierLabel = 'Podium · Top 3 estimé';
  } else if (params.scoreOutOf20 >= 12) {
    bonusXp = SUNDAY_PASS_BONUS_XP;
    tierLabel = 'Réussi · Rang protégé';
  }

  return {
    totalXp: baseXp + bonusXp,
    baseXp,
    bonusXp,
    tierLabel,
  };
}

export function createEmptyWeeklyLedger(nowMs: number = Date.now()): WeeklyContestLedger {
  return {
    firstSeenMs: nowMs,
    acceptedIds: [],
    declinedIds: [],
    completed: {},
    penalizedIds: [],
    totalPenaltyPoints: 0,
    consecutiveMissed: 0,
    lastCheckedAtMs: nowMs,
  };
}

function ledgerStorageKey(userId: string): string {
  return `capcollege_sunday_ledger_v1_${userId || 'anon'}`;
}

export function loadWeeklyContestLedger(userId: string, nowMs: number = Date.now()): WeeklyContestLedger {
  if (typeof window === 'undefined') return createEmptyWeeklyLedger(nowMs);
  try {
    const raw = window.localStorage.getItem(ledgerStorageKey(userId));
    if (!raw) return createEmptyWeeklyLedger(nowMs);
    const parsed = JSON.parse(raw) as Partial<WeeklyContestLedger>;
    return {
      firstSeenMs: typeof parsed.firstSeenMs === 'number' ? parsed.firstSeenMs : nowMs,
      acceptedIds: Array.isArray(parsed.acceptedIds) ? parsed.acceptedIds : [],
      declinedIds: Array.isArray(parsed.declinedIds) ? parsed.declinedIds : [],
      completed:
        parsed.completed && typeof parsed.completed === 'object' ? parsed.completed : {},
      penalizedIds: Array.isArray(parsed.penalizedIds) ? parsed.penalizedIds : [],
      totalPenaltyPoints:
        typeof parsed.totalPenaltyPoints === 'number' ? parsed.totalPenaltyPoints : 0,
      consecutiveMissed:
        typeof parsed.consecutiveMissed === 'number' ? parsed.consecutiveMissed : 0,
      lastCheckedAtMs: typeof parsed.lastCheckedAtMs === 'number' ? parsed.lastCheckedAtMs : nowMs,
    };
  } catch {
    return createEmptyWeeklyLedger(nowMs);
  }
}

export function saveWeeklyContestLedger(userId: string, ledger: WeeklyContestLedger): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ledgerStorageKey(userId), JSON.stringify(ledger));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Evaluates recently closed Sunday contests (up to 4 past weeks).
 * Only penalizes contests whose Sunday ended AFTER the student joined (`firstSeenMs`),
 * and never penalizes the same contest twice.
 */
export function evaluateMissedSundayContests(
  ledger: WeeklyContestLedger,
  nowDate: Date = new Date()
): {
  updatedLedger: WeeklyContestLedger;
  newlyMissedContests: WeeklySundayContest[];
  penaltyToDeduct: number;
} {
  const newlyMissedContests: WeeklySundayContest[] = [];
  const nextPenalized = new Set(ledger.penalizedIds);
  let penaltyToDeduct = 0;

  // Check past 4 Sundays chronologically (oldest -> newest)
  for (let offset = -4; offset <= -1; offset += 1) {
    const past = buildWeeklySundayContest(nowDate, offset);
    if (past.status !== 'closed') continue;
    // Do not penalize contests that closed before the student registered/first opened the app
    if (past.endsAtMs < ledger.firstSeenMs) continue;
    if (ledger.completed[past.id]) continue;
    if (nextPenalized.has(past.id)) continue;

    nextPenalized.add(past.id);
    newlyMissedContests.push(past);
    penaltyToDeduct += MISSED_SUNDAY_PENALTY_POINTS;
  }

  // Recompute consecutive missed tail from most recent closed week backwards
  let consecutiveMissed = 0;
  for (let offset = -1; offset >= -4; offset -= 1) {
    const past = buildWeeklySundayContest(nowDate, offset);
    if (past.endsAtMs < ledger.firstSeenMs) break;
    if (ledger.completed[past.id]) break;
    if (nextPenalized.has(past.id)) {
      consecutiveMissed += 1;
    }
  }

  const updatedLedger: WeeklyContestLedger = {
    ...ledger,
    penalizedIds: Array.from(nextPenalized),
    totalPenaltyPoints: ledger.totalPenaltyPoints + penaltyToDeduct,
    consecutiveMissed,
    lastCheckedAtMs: nowDate.getTime(),
  };

  return {
    updatedLedger,
    newlyMissedContests,
    penaltyToDeduct,
  };
}

export function computeRankingStanding(ledger: WeeklyContestLedger): RankingStanding {
  if (ledger.consecutiveMissed >= 2) return 'declasse';
  if (ledger.consecutiveMissed === 1) return 'en_baisse';
  return 'protege';
}
