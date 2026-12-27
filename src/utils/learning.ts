import type {
  BadgeInfo,
  Exercise,
  GradeLevel,
  LeaderboardEntry,
  Lesson,
  OnlineChallenge,
  QuizQuestion,
  SubjectFilterId,
  SubjectId,
  TrophyInfo,
  TrophyTier,
  UserProgress,
} from '../types';

export const ALL_SUBJECT_IDS: SubjectId[] = [
  'maths',
  'physique',
  'chimie',
  'biologie',
  'ecm',
  'histoire',
  'francais',
  'anglais',
  'geographie',
];

export const GRADE_LEVELS: GradeLevel[] = ['7e', '8e', '9e', '10e'];

export const GRADE_LABELS: Record<GradeLevel, string> = {
  '7e': '7e année',
  '8e': '8e année',
  '9e': '9e année',
  '10e': '10e année (BEPC)',
};

export const BADGE_CATALOG: BadgeInfo[] = [
  {
    id: 'premier-pas',
    title: 'Premier pas',
    description: 'Maîtriser sa première fiche de cours.',
    category: 'Progression',
  },
  {
    id: 'lecteur-assidu',
    title: 'Lecteur assidu',
    description: 'Maîtriser au moins 5 fiches de cours.',
    category: 'Progression',
  },
  {
    id: 'praticien',
    title: 'Esprit pratique',
    description: 'Réussir au moins 5 exercices corrigés.',
    category: 'Progression',
  },
  {
    id: 'serie-3',
    title: 'Régularité 3 jours',
    description: 'Maintenir une série active de 3 jours consécutifs.',
    category: 'Progression',
  },
  {
    id: 'sans-faute',
    title: 'Sans-faute 20/20',
    description: 'Obtenir 20/20 à un quiz ou au BEPC blanc.',
    category: 'Excellence',
  },
  {
    id: 'polyvalent',
    title: 'Polyvalent 9 matières',
    description: 'Gagner des points dans les 9 matières du programme guinéen.',
    category: 'Excellence',
  },
  {
    id: 'quiz-master',
    title: 'Maître du quiz',
    description: 'Compléter au moins 5 quiz chronométrés.',
    category: 'Excellence',
  },
  {
    id: 'challenger',
    title: 'Vainqueur de défi',
    description: 'Remporter au moins un duel en ligne.',
    category: 'Compétition',
  },
  {
    id: 'pionnier-tech',
    title: 'Pionnier Tech & IA',
    description: 'Gagner de l’expérience dans les laboratoires hors programme.',
    category: 'Compétition',
  },
  {
    id: 'polyglotte',
    title: 'Explorateur polyglotte',
    description: 'Pratiquer une langue vivante supplémentaire dans l’Atelier Langues.',
    category: 'Progression',
  },
  {
    id: 'cap-250',
    title: 'Élan 250 XP',
    description: 'Atteindre 250 points d’expérience cumulés.',
    category: 'Progression',
  },
  {
    id: 'cap-1000',
    title: 'Cap des 1 000 XP',
    description: 'Atteindre 1 000 points d’expérience cumulés.',
    category: 'Compétition',
  },
  {
    id: 'cap-2500',
    title: 'Élite 2 500 XP',
    description: 'Atteindre 2 500 points d’expérience cumulés.',
    category: 'Compétition',
  },
  {
    id: 'cap-5000',
    title: 'Major 5 000 XP',
    description: 'Atteindre 5 000 points d’expérience cumulés.',
    category: 'Excellence',
  },
  {
    id: 'serie-quiz-2',
    title: 'Doublé gagnant',
    description: 'Réussir 2 quiz d’affilée (note >= 12/20).',
    category: 'Excellence',
  },
  {
    id: 'serie-quiz-5',
    title: 'Enchaînement 5 quiz',
    description: 'Réussir 5 quiz d’affilée avec au moins 12/20.',
    category: 'Excellence',
  },
  {
    id: 'serie-quiz-10',
    title: 'Série invincible (10 quiz)',
    description: 'Réussir 10 quiz d’affilée sans fléchir.',
    category: 'Compétition',
  },
];

export const PASS_SCORE_THRESHOLD = 12;

export const TROPHY_CATALOG: TrophyInfo[] = [
  {
    id: 'trophee-bronze-xp',
    tier: 'bronze',
    title: 'Trophée Bronze · Persévérance',
    description: 'Débloqué dès 250 XP cumulés dans le programme.',
    unlockType: 'xp',
    threshold: 250,
  },
  {
    id: 'trophee-bronze-streak',
    tier: 'bronze',
    title: 'Trophée Bronze · Double Succès',
    description: 'Débloqué après 2 quiz réussis d’affilée (≥ 12/20).',
    unlockType: 'streak_quiz',
    threshold: 2,
  },
  {
    id: 'trophee-argent-xp',
    tier: 'argent',
    title: 'Trophée Argent · Collégien Modèle',
    description: 'Débloqué à 1 000 XP cumulés.',
    unlockType: 'xp',
    threshold: 1000,
  },
  {
    id: 'trophee-argent-streak',
    tier: 'argent',
    title: 'Trophée Argent · Maître des Séries',
    description: 'Débloqué après 5 quiz réussis d’affilée (≥ 12/20).',
    unlockType: 'streak_quiz',
    threshold: 5,
  },
  {
    id: 'trophee-or-xp',
    tier: 'or',
    title: 'Trophée Or · Lauréat National',
    description: 'Débloqué à 2 500 XP cumulés.',
    unlockType: 'xp',
    threshold: 2500,
  },
  {
    id: 'trophee-or-streak',
    tier: 'or',
    title: 'Trophée Or · Invincible BEPC',
    description: 'Débloqué après 10 quiz réussis d’affilée (≥ 12/20).',
    unlockType: 'streak_quiz',
    threshold: 10,
  },
  {
    id: 'trophee-diamant-xp',
    tier: 'diamant',
    title: 'Trophée Diamant · Major de Guinée',
    description: 'Débloqué à 5 000 XP cumulés — sommet académique.',
    unlockType: 'xp',
    threshold: 5000,
  },
];

export const VALID_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

export function computeInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'EL';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function sanitizeDisplayName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, 50);
}

export function isValidDisplayName(name: string): boolean {
  const cleaned = sanitizeDisplayName(name);
  return cleaned.length >= 2 && cleaned.length <= 50;
}

export function isValidGradeLevel(level: string): level is GradeLevel {
  return level === '7e' || level === '8e' || level === '9e' || level === '10e';
}

export function calculateScoreOutOf20(correctCount: number, totalQuestions: number): number {
  if (totalQuestions <= 0) return 0;
  const clamped = Math.max(0, Math.min(correctCount, totalQuestions));
  return Math.round(((clamped / totalQuestions) * 20) * 10) / 10;
}

export function calculateQuizXp(
  correctCount: number,
  totalQuestions: number,
  bestStreak: number
): number {
  if (totalQuestions <= 0) return 0;
  const baseXp = Math.max(0, correctCount) * 15;
  const streakBonus = Math.min(Math.max(0, bestStreak), 10) * 5;
  const perfectBonus = correctCount === totalQuestions && totalQuestions >= 5 ? 40 : 0;
  return baseXp + streakBonus + perfectBonus;
}

export function getAcademicRankTitle(points: number): string {
  if (points >= 3000) return 'Major national BEPC';
  if (points >= 1500) return 'Expert du collège';
  if (points >= 700) return 'Élève confirmé';
  if (points >= 250) return 'Apprenti régulier';
  return 'Nouveau membre';
}

export function getNextLevelThreshold(points: number): { currentMin: number; nextTarget: number } {
  const tiers = [0, 250, 700, 1500, 3000, 6000];
  for (let i = 0; i < tiers.length - 1; i++) {
    if (points < tiers[i + 1]) {
      return { currentMin: tiers[i], nextTarget: tiers[i + 1] };
    }
  }
  return { currentMin: 3000, nextTarget: 6000 };
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getTodayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeNextStreak(lastStudyDate: string, currentStreak: number, todayKey: string): number {
  if (!lastStudyDate) return 1;
  if (lastStudyDate === todayKey) return Math.max(1, currentStreak);

  const last = new Date(`${lastStudyDate}T12:00:00Z`);
  const today = new Date(`${todayKey}T12:00:00Z`);
  if (Number.isNaN(last.getTime()) || Number.isNaN(today.getTime())) {
    return 1;
  }
  const diffDays = Math.round((today.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) {
    return Math.max(1, currentStreak) + 1;
  }
  return 1;
}

export function computeDaysUntilExam(examTargetDate: string, todayKey: string = getTodayKey()): number | null {
  if (!examTargetDate) return null;
  const target = new Date(`${examTargetDate}T12:00:00Z`);
  const today = new Date(`${todayKey}T12:00:00Z`);
  if (Number.isNaN(target.getTime()) || Number.isNaN(today.getTime())) {
    return null;
  }
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function evaluateUnlockedBadges(progress: UserProgress): string[] {
  const badges = new Set<string>(progress.badges);

  if (progress.masteredLessonIds.length >= 1) badges.add('premier-pas');
  if (progress.masteredLessonIds.length >= 5) badges.add('lecteur-assidu');
  if (progress.completedExerciseIds.length >= 5) badges.add('praticien');
  if (progress.streak >= 3) badges.add('serie-3');
  if (progress.bestQuizScore >= 20) badges.add('sans-faute');
  if (progress.quizzesCompleted >= 5) badges.add('quiz-master');
  if (progress.challengesWon >= 1) badges.add('challenger');
  if ((progress.subjectXp['tech'] || 0) >= 40) badges.add('pionnier-tech');
  if ((progress.subjectXp['langues'] || 0) >= 40) badges.add('polyglotte');

  if (progress.totalXp >= 250) badges.add('cap-250');
  if (progress.totalXp >= 1000) badges.add('cap-1000');
  if (progress.totalXp >= 2500) badges.add('cap-2500');
  if (progress.totalXp >= 5000) badges.add('cap-5000');

  const bestQuizStreak = Math.max(
    progress.bestQuizWinStreak || 0,
    progress.consecutiveQuizPasses || 0
  );
  if (bestQuizStreak >= 2) badges.add('serie-quiz-2');
  if (bestQuizStreak >= 5) badges.add('serie-quiz-5');
  if (bestQuizStreak >= 10) badges.add('serie-quiz-10');

  const activeSubjects = ALL_SUBJECT_IDS.filter((id) => (progress.subjectXp[id] || 0) > 0);
  if (activeSubjects.length >= ALL_SUBJECT_IDS.length) {
    badges.add('polyvalent');
  }

  return Array.from(badges).slice(0, 40);
}

export function isTrophyUnlocked(trophy: TrophyInfo, progress: UserProgress): boolean {
  if (trophy.unlockType === 'xp') {
    return progress.totalXp >= trophy.threshold;
  }
  const bestQuizStreak = Math.max(
    progress.bestQuizWinStreak || 0,
    progress.consecutiveQuizPasses || 0
  );
  return bestQuizStreak >= trophy.threshold;
}

export function evaluateUnlockedTrophies(progress: UserProgress): TrophyInfo[] {
  return TROPHY_CATALOG.filter((trophy) => isTrophyUnlocked(trophy, progress));
}

export function getHighestUnlockedTrophyTier(progress: UserProgress): TrophyTier {
  const unlocked = evaluateUnlockedTrophies(progress);
  if (unlocked.some((t) => t.tier === 'diamant')) return 'diamant';
  if (unlocked.some((t) => t.tier === 'or')) return 'or';
  if (unlocked.some((t) => t.tier === 'argent')) return 'argent';
  return 'bronze';
}

export function normalizeAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/,/g, '.');
}

export function checkExerciseAnswer(exercise: Exercise, rawInput: string): boolean {
  const trimmed = rawInput.trim();
  if (!trimmed) return false;

  if (exercise.type === 'numeric') {
    const parsedUser = Number(trimmed.replace(',', '.').replace(/[^\d.-]/g, ''));
    const parsedExpected = Number(exercise.correctAnswer.replace(',', '.'));
    if (!Number.isFinite(parsedUser) || !Number.isFinite(parsedExpected)) {
      return false;
    }
    const tol = exercise.tolerance ?? 0.01;
    return Math.abs(parsedUser - parsedExpected) <= tol;
  }

  return normalizeAnswer(trimmed) === normalizeAnswer(exercise.correctAnswer);
}

export function generateChallengeCode(seed: number = Math.random()): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let value = Math.floor(seed * 32 * 32 * 32 * 32);
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[Math.abs(value) % alphabet.length];
    value = Math.floor(value / alphabet.length) + i * 7 + 3;
  }
  return `CAP-${suffix}`;
}

export function resolveChallengeWinner(
  challenge: Pick<
    OnlineChallenge,
    | 'creatorId'
    | 'creatorScore'
    | 'creatorTimeSec'
    | 'creatorFinished'
    | 'opponentId'
    | 'opponentScore'
    | 'opponentTimeSec'
    | 'opponentFinished'
  >
): { winnerId: string; status: 'open' | 'active' | 'finished' } {
  if (!challenge.opponentId) {
    return { winnerId: '', status: 'open' };
  }
  if (!challenge.creatorFinished || !challenge.opponentFinished) {
    return { winnerId: '', status: 'active' };
  }
  if (challenge.creatorScore > challenge.opponentScore) {
    return { winnerId: challenge.creatorId, status: 'finished' };
  }
  if (challenge.opponentScore > challenge.creatorScore) {
    return { winnerId: challenge.opponentId, status: 'finished' };
  }
  if (challenge.creatorTimeSec < challenge.opponentTimeSec) {
    return { winnerId: challenge.creatorId, status: 'finished' };
  }
  if (challenge.opponentTimeSec < challenge.creatorTimeSec) {
    return { winnerId: challenge.opponentId, status: 'finished' };
  }
  return { winnerId: 'draw', status: 'finished' };
}

export function selectQuizQuestions(
  allQuestions: QuizQuestion[],
  subjectId: SubjectFilterId,
  gradeLevel: 'all' | GradeLevel,
  count: number
): QuizQuestion[] {
  let pool = allQuestions.filter((q) => {
    const matchesSubject = subjectId === 'mix' || q.subjectId === subjectId;
    const matchesGrade = gradeLevel === 'all' || q.gradeLevel === gradeLevel;
    return matchesSubject && matchesGrade;
  });

  if (pool.length < count) {
    pool = allQuestions.filter((q) => subjectId === 'mix' || q.subjectId === subjectId);
  }
  if (pool.length === 0) {
    pool = allQuestions;
  }

  const copy = [...pool];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(count, copy.length));
}

export function sortLeaderboard(
  entries: LeaderboardEntry[],
  subjectFilter: SubjectFilterId,
  gradeFilter: 'all' | GradeLevel
): LeaderboardEntry[] {
  return [...entries]
    .filter((entry) => gradeFilter === 'all' || entry.gradeLevel === gradeFilter)
    .sort((a, b) => {
      const scoreA = subjectFilter === 'mix' ? a.points : a.subjectPoints[subjectFilter] || 0;
      const scoreB = subjectFilter === 'mix' ? b.points : b.subjectPoints[subjectFilter] || 0;
      if (scoreB !== scoreA) return scoreB - scoreA;
      if (b.challengesWon !== a.challengesWon) return b.challengesWon - a.challengesWon;
      return a.displayName.localeCompare(b.displayName, 'fr');
    });
}

export function createEmptyProgress(userId = 'local-guest'): UserProgress {
  return {
    userId,
    totalXp: 0,
    streak: 0,
    lastStudyDate: '',
    masteredLessonIds: [],
    passedLessonQuizIds: [],
    completedExerciseIds: [],
    masteredCardIds: [],
    missedQuestionIds: [],
    examTargetDate: '',
    quizzesCompleted: 0,
    challengesWon: 0,
    bestQuizScore: 0,
    consecutiveQuizPasses: 0,
    bestQuizWinStreak: 0,
    subjectXp: {},
    badges: [],
  };
}

export function mergeMissedQuestions(
  prevMissed: string[],
  wrongIds: string[],
  resolvedIds: string[] = []
): string[] {
  const resolvedSet = new Set(resolvedIds);
  const next = prevMissed.filter((id) => !resolvedSet.has(id));
  const seen = new Set(next);
  for (const id of wrongIds) {
    if (id && !seen.has(id) && !resolvedSet.has(id)) {
      seen.add(id);
      next.unshift(id);
    }
  }
  return next.slice(0, 80);
}

export function applyXpToProgress(
  prev: UserProgress,
  subjectId: SubjectFilterId | 'tech' | 'langues',
  xpDelta: number,
  todayKey: string = getTodayKey()
): UserProgress {
  const safeDelta = Math.max(0, Math.round(xpDelta));
  const nextSubjectXp: Record<string, number> = { ...prev.subjectXp };
  if (subjectId !== 'mix') {
    nextSubjectXp[subjectId] = Math.min(500000, (nextSubjectXp[subjectId] || 0) + safeDelta);
  }
  const nextStreak = computeNextStreak(prev.lastStudyDate, prev.streak, todayKey);
  const updated: UserProgress = {
    ...prev,
    totalXp: Math.min(1000000, prev.totalXp + safeDelta),
    streak: nextStreak,
    lastStudyDate: todayKey,
    subjectXp: nextSubjectXp,
  };
  updated.badges = evaluateUnlockedBadges(updated);
  return updated;
}

export function applyQuizOutcomeToProgress(
  prev: UserProgress,
  outcome: {
    subjectId: SubjectFilterId;
    lessonId?: string;
    xpEarned: number;
    scoreOutOf20: number;
    wrongQuestionIds: string[];
    resolvedQuestionIds: string[];
  },
  todayKey: string = getTodayKey()
): UserProgress {
  const base = applyXpToProgress(prev, outcome.subjectId, outcome.xpEarned, todayKey);
  const passed = outcome.scoreOutOf20 >= PASS_SCORE_THRESHOLD;
  const nextConsecutive = passed ? (prev.consecutiveQuizPasses || 0) + 1 : 0;
  const nextBestWinStreak = Math.max(prev.bestQuizWinStreak || 0, nextConsecutive);

  const prevPassedLessons = Array.isArray(base.passedLessonQuizIds)
    ? base.passedLessonQuizIds
    : [];
  const nextPassedLessons =
    passed && outcome.lessonId && !prevPassedLessons.includes(outcome.lessonId)
      ? [...prevPassedLessons, outcome.lessonId].slice(0, 400)
      : prevPassedLessons;
  const nextMasteredLessons =
    passed && outcome.lessonId && !base.masteredLessonIds.includes(outcome.lessonId)
      ? [...base.masteredLessonIds, outcome.lessonId].slice(0, 400)
      : base.masteredLessonIds;

  const updated: UserProgress = {
    ...base,
    masteredLessonIds: nextMasteredLessons,
    passedLessonQuizIds: nextPassedLessons,
    quizzesCompleted: base.quizzesCompleted + 1,
    bestQuizScore: Math.max(base.bestQuizScore, outcome.scoreOutOf20),
    consecutiveQuizPasses: nextConsecutive,
    bestQuizWinStreak: nextBestWinStreak,
    missedQuestionIds: mergeMissedQuestions(
      base.missedQuestionIds,
      outcome.wrongQuestionIds,
      outcome.resolvedQuestionIds
    ),
  };
  updated.badges = evaluateUnlockedBadges(updated);
  return updated;
}

const GRADE_ORDER_INDEX: Record<GradeLevel, number> = {
  '7e': 0,
  '8e': 1,
  '9e': 2,
  '10e': 3,
};

export interface LessonLockState {
  unlocked: boolean;
  isPassed: boolean;
  lessonNumber: number;
  totalInTrack: number;
  previousLesson: Lesson | null;
  nextLesson: Lesson | null;
}

export function getOrderedLessonsForTrack(
  allLessons: Lesson[],
  gradeLevel: GradeLevel,
  subjectId: SubjectId
): Lesson[] {
  return allLessons
    .map((lesson, idx) => ({ lesson, idx }))
    .filter(
      ({ lesson }) => lesson.gradeLevel === gradeLevel && lesson.subjectId === subjectId
    )
    .sort((a, b) => {
      const orderA = typeof a.lesson.order === 'number' ? a.lesson.order : 999;
      const orderB = typeof b.lesson.order === 'number' ? b.lesson.order : 999;
      if (orderA !== orderB) return orderA - orderB;
      return a.idx - b.idx;
    })
    .map(({ lesson }) => lesson);
}

export function sortLessonsByCurriculum(lessons: Lesson[]): Lesson[] {
  return lessons
    .map((lesson, idx) => ({ lesson, idx }))
    .sort((a, b) => {
      const gDiff = GRADE_ORDER_INDEX[a.lesson.gradeLevel] - GRADE_ORDER_INDEX[b.lesson.gradeLevel];
      if (gDiff !== 0) return gDiff;
      const sDiff =
        ALL_SUBJECT_IDS.indexOf(a.lesson.subjectId) -
        ALL_SUBJECT_IDS.indexOf(b.lesson.subjectId);
      if (sDiff !== 0) return sDiff;
      const orderA = typeof a.lesson.order === 'number' ? a.lesson.order : 999;
      const orderB = typeof b.lesson.order === 'number' ? b.lesson.order : 999;
      if (orderA !== orderB) return orderA - orderB;
      return a.idx - b.idx;
    })
    .map(({ lesson }) => lesson);
}

export function getLessonLockState(
  lesson: Lesson,
  allLessons: Lesson[],
  passedLessonQuizIds: string[] = []
): LessonLockState {
  const track = getOrderedLessonsForTrack(allLessons, lesson.gradeLevel, lesson.subjectId);
  const idx = track.findIndex((item) => item.id === lesson.id);
  const passedSet = new Set(passedLessonQuizIds);
  if (idx === -1) {
    return {
      unlocked: true,
      isPassed: passedSet.has(lesson.id),
      lessonNumber: 1,
      totalInTrack: track.length || 1,
      previousLesson: null,
      nextLesson: null,
    };
  }
  const previousLesson = idx > 0 ? track[idx - 1] : null;
  const nextLesson = idx + 1 < track.length ? track[idx + 1] : null;
  const unlocked = previousLesson ? passedSet.has(previousLesson.id) : true;
  return {
    unlocked,
    isPassed: passedSet.has(lesson.id),
    lessonNumber: idx + 1,
    totalInTrack: track.length,
    previousLesson,
    nextLesson,
  };
}

export function getQuizQuestionsForLesson(
  allQuestions: QuizQuestion[],
  lesson: Lesson
): QuizQuestion[] {
  const dedicated = allQuestions.filter((q) => q.lessonId === lesson.id);
  if (dedicated.length > 0) {
    return dedicated;
  }
  return selectQuizQuestions(allQuestions, lesson.subjectId, lesson.gradeLevel, 5);
}

export function formatMention(scoreOutOf20: number): string {
  if (scoreOutOf20 >= 18) return 'Félicitations · Très bien';
  if (scoreOutOf20 >= 16) return 'Très bien';
  if (scoreOutOf20 >= 14) return 'Bien';
  if (scoreOutOf20 >= 12) return 'Assez bien';
  if (scoreOutOf20 >= 10) return 'Passable';
  return 'À consolider';
}

export function estimateContestPercentile(scoreOutOf20: number): number {
  if (scoreOutOf20 >= 19) return 99;
  if (scoreOutOf20 >= 17) return 93;
  if (scoreOutOf20 >= 15) return 82;
  if (scoreOutOf20 >= 12) return 64;
  if (scoreOutOf20 >= 10) return 45;
  return 22;
}

export function computeBepcWeightedAverage(
  subjectScores: Partial<Record<SubjectId, number>>,
  coeffs: Record<SubjectId, number>
): { averageOutOf20: number; totalWeighted: number; totalCoeff: number } {
  let totalWeighted = 0;
  let totalCoeff = 0;
  for (const subjectId of ALL_SUBJECT_IDS) {
    const score = subjectScores[subjectId];
    if (typeof score === 'number' && Number.isFinite(score)) {
      const coeff = coeffs[subjectId] || 1;
      totalWeighted += Math.max(0, Math.min(20, score)) * coeff;
      totalCoeff += coeff;
    }
  }
  if (totalCoeff === 0) {
    return { averageOutOf20: 0, totalWeighted: 0, totalCoeff: 0 };
  }
  return {
    averageOutOf20: Math.round((totalWeighted / totalCoeff) * 100) / 100,
    totalWeighted: Math.round(totalWeighted * 100) / 100,
    totalCoeff,
  };
}

export interface DictationWordDiff {
  expected: string;
  actual: string;
  ok: boolean;
}

export function gradeDictationText(
  expectedText: string,
  actualText: string
): {
  accuracyPct: number;
  matchedWords: number;
  totalWords: number;
  diff: DictationWordDiff[];
} {
  const cleanTokens = (txt: string) =>
    txt
      .trim()
      .split(/\s+/)
      .filter(Boolean);

  const expectedTokens = cleanTokens(expectedText);
  const actualTokens = cleanTokens(actualText);

  if (expectedTokens.length === 0) {
    return { accuracyPct: 0, matchedWords: 0, totalWords: 0, diff: [] };
  }

  const normalizeWord = (w: string) =>
    w
      .toLowerCase()
      .replace(/[.,;:!?«»"'’()-]/g, '');

  let matchedWords = 0;
  const diff: DictationWordDiff[] = expectedTokens.map((exp, idx) => {
    const act = actualTokens[idx] || '';
    const ok = normalizeWord(exp) === normalizeWord(act) && exp.toLowerCase().replace(/[.,;:!?]/g, '') === act.toLowerCase().replace(/[.,;:!?]/g, '');
    if (ok) matchedWords++;
    return { expected: exp, actual: act, ok };
  });

  const accuracyPct = Math.round((matchedWords / expectedTokens.length) * 100);
  return {
    accuracyPct,
    matchedWords,
    totalWords: expectedTokens.length,
    diff,
  };
}

export function getRecommendedRevisionSubjects(
  progress: UserProgress,
  missedQuestions: QuizQuestion[]
): Array<{ subjectId: SubjectId; reason: string; priorityScore: number }> {
  const missedCountBySubject: Record<string, number> = {};
  for (const q of missedQuestions) {
    missedCountBySubject[q.subjectId] = (missedCountBySubject[q.subjectId] || 0) + 1;
  }

  return ALL_SUBJECT_IDS.map((subjectId) => {
    const xp = progress.subjectXp[subjectId] || 0;
    const missed = missedCountBySubject[subjectId] || 0;
    const priorityScore = missed * 40 + Math.max(0, 120 - xp);
    let reason = 'Révision d’entretien recommandée';
    if (missed > 0) {
      reason = `${missed} erreur${missed > 1 ? 's' : ''} à retravailler`;
    } else if (xp === 0) {
      reason = 'Aucune activité encore enregistrée';
    } else if (xp < 80) {
      reason = 'Matière à renforcer avant le BEPC';
    }
    return { subjectId, reason, priorityScore };
  }).sort((a, b) => b.priorityScore - a.priorityScore);
}

export function generateContestCode(seed: number = Math.random()): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let value = Math.floor(seed * 32 * 32 * 32 * 32);
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += alphabet[Math.abs(value) % alphabet.length];
    value = Math.floor(value / alphabet.length) + i * 11 + 5;
  }
  return `CONC-${suffix}`;
}

export function computeCustomContestReward(questionCount: number, isBepcFull: boolean): number {
  const safeCount = Math.max(5, Math.min(25, Math.round(questionCount)));
  return Math.min(500, safeCount * 15 + (isBepcFull ? 60 : 20));
}

export interface InviteLinkParams {
  invite?: string;
  contest?: string;
  challenge?: string;
  group?: string;
}

export function buildInviteUrl(origin: string, params: InviteLinkParams): string {
  const base = origin.replace(/\/+$/, '');
  const qs = new URLSearchParams();
  if (params.invite && VALID_ID_REGEX.test(params.invite)) {
    qs.set('invite', params.invite.slice(0, 32));
  }
  if (params.contest && VALID_ID_REGEX.test(params.contest)) {
    qs.set('contest', params.contest.slice(0, 64));
  }
  if (params.challenge && VALID_ID_REGEX.test(params.challenge)) {
    qs.set('challenge', params.challenge.slice(0, 24));
  }
  if (params.group && VALID_ID_REGEX.test(params.group)) {
    qs.set('group', params.group.slice(0, 24));
  }
  const queryStr = qs.toString();
  return queryStr ? `${base}/?${queryStr}` : `${base}/`;
}

export function parseInviteParams(search: string): InviteLinkParams {
  const qs = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const pick = (key: string, maxLen: number): string | undefined => {
    const raw = (qs.get(key) || '').trim();
    if (!raw || raw.length > maxLen || !VALID_ID_REGEX.test(raw)) return undefined;
    return raw;
  };
  return {
    invite: pick('invite', 32),
    contest: pick('contest', 64),
    challenge: pick('challenge', 24),
    group: pick('group', 24),
  };
}
