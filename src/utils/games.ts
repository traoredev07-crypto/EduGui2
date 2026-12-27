import type { Flashcard, SubjectGroup } from '../types';
import { getTodayKey } from './learning';

export type GameModeId = 'chrono' | 'memory' | 'math';

export interface MathChallenge {
  id: string;
  prompt: string;
  answer: number;
  choices: number[];
  tier: '7e-8e' | '9e-10e';
  hintLabel: string;
}

export interface MemoryCard {
  uid: string;
  pairId: string;
  side: 'front' | 'back';
  label: string;
  sublabel?: string;
  subjectId: Flashcard['subjectId'];
}

export interface GameRecords {
  chronoBestScore: number;
  chronoBestCombo: number;
  memoryBestMoves6: number | null;
  memoryBestMoves8: number | null;
  mathBestScore: number;
  mathBestCombo: number;
  totalGamesPlayed: number;
}

export interface DailyQuestState {
  dateKey: string;
  chronoRuns: number;
  memoryWins: number;
  mathCorrect: number;
  claimedIds: string[];
}

export interface DailyQuestDefinition {
  id: 'quest-chrono' | 'quest-memory' | 'quest-math';
  title: string;
  description: string;
  target: number;
  xpReward: number;
  gameId: GameModeId;
  getCurrent: (state: DailyQuestState) => number;
}

export const CHRONO_DURATION_SEC = 60;
export const CHRONO_MAX_LIVES = 3;
export const CHRONO_COMBO_TIME_BONUS_SEC = 4;
export const MATH_DURATION_SEC = 45;

export const DAILY_QUEST_DEFINITIONS: DailyQuestDefinition[] = [
  {
    id: 'quest-chrono',
    title: 'Sprint du jour',
    description: 'Terminer 1 manche de Course Chrono',
    target: 1,
    xpReward: 30,
    gameId: 'chrono',
    getCurrent: (s) => s.chronoRuns,
  },
  {
    id: 'quest-memory',
    title: 'Mémoire vive',
    description: 'Gagner 1 partie de Duos Éclairs',
    target: 1,
    xpReward: 35,
    gameId: 'memory',
    getCurrent: (s) => s.memoryWins,
  },
  {
    id: 'quest-math',
    title: 'Réflexes maths',
    description: 'Trouver 5 bonnes réponses en Calcul Express',
    target: 5,
    xpReward: 35,
    gameId: 'math',
    getCurrent: (s) => s.mathCorrect,
  },
];

const RECORDS_KEY_PREFIX = 'capcollege_game_records_v1_';
const QUESTS_KEY_PREFIX = 'capcollege_daily_quests_v1_';

export function createEmptyGameRecords(): GameRecords {
  return {
    chronoBestScore: 0,
    chronoBestCombo: 0,
    memoryBestMoves6: null,
    memoryBestMoves8: null,
    mathBestScore: 0,
    mathBestCombo: 0,
    totalGamesPlayed: 0,
  };
}

export function createEmptyDailyQuests(dateKey: string = getTodayKey()): DailyQuestState {
  return {
    dateKey,
    chronoRuns: 0,
    memoryWins: 0,
    mathCorrect: 0,
    claimedIds: [],
  };
}

export function loadGameRecords(uid: string): GameRecords {
  if (typeof window === 'undefined') return createEmptyGameRecords();
  try {
    const raw = window.localStorage.getItem(`${RECORDS_KEY_PREFIX}${uid}`);
    if (!raw) return createEmptyGameRecords();
    const parsed = JSON.parse(raw) as Partial<GameRecords>;
    return {
      chronoBestScore: Math.max(0, Number(parsed.chronoBestScore) || 0),
      chronoBestCombo: Math.max(0, Number(parsed.chronoBestCombo) || 0),
      memoryBestMoves6:
        typeof parsed.memoryBestMoves6 === 'number' && parsed.memoryBestMoves6 > 0
          ? parsed.memoryBestMoves6
          : null,
      memoryBestMoves8:
        typeof parsed.memoryBestMoves8 === 'number' && parsed.memoryBestMoves8 > 0
          ? parsed.memoryBestMoves8
          : null,
      mathBestScore: Math.max(0, Number(parsed.mathBestScore) || 0),
      mathBestCombo: Math.max(0, Number(parsed.mathBestCombo) || 0),
      totalGamesPlayed: Math.max(0, Number(parsed.totalGamesPlayed) || 0),
    };
  } catch {
    return createEmptyGameRecords();
  }
}

export function saveGameRecords(uid: string, records: GameRecords): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${RECORDS_KEY_PREFIX}${uid}`, JSON.stringify(records));
  } catch {
    // Ignore storage errors
  }
}

export function loadDailyQuests(uid: string, todayKey: string = getTodayKey()): DailyQuestState {
  if (typeof window === 'undefined') return createEmptyDailyQuests(todayKey);
  try {
    const raw = window.localStorage.getItem(`${QUESTS_KEY_PREFIX}${uid}`);
    if (!raw) return createEmptyDailyQuests(todayKey);
    const parsed = JSON.parse(raw) as Partial<DailyQuestState>;
    if (parsed.dateKey !== todayKey) {
      return createEmptyDailyQuests(todayKey);
    }
    return {
      dateKey: todayKey,
      chronoRuns: Math.max(0, Number(parsed.chronoRuns) || 0),
      memoryWins: Math.max(0, Number(parsed.memoryWins) || 0),
      mathCorrect: Math.max(0, Number(parsed.mathCorrect) || 0),
      claimedIds: Array.isArray(parsed.claimedIds) ? parsed.claimedIds.filter((x): x is string => typeof x === 'string') : [],
    };
  } catch {
    return createEmptyDailyQuests(todayKey);
  }
}

export function saveDailyQuests(uid: string, state: DailyQuestState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${QUESTS_KEY_PREFIX}${uid}`, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function computeComboMultiplier(streak: number): 1 | 2 | 3 | 4 {
  if (streak >= 8) return 4;
  if (streak >= 5) return 3;
  if (streak >= 3) return 2;
  return 1;
}

export function computeChronoXp(correctCount: number, bestCombo: number): number {
  const base = correctCount * 6;
  const bonus = Math.min(35, Math.floor(bestCombo / 2) * 5);
  return Math.min(120, Math.max(correctCount > 0 ? 10 : 5, base + bonus));
}

export function computeMemoryXp(pairCount: number, moves: number): number {
  const ideal = pairCount + 2;
  const efficiencyBonus = moves <= ideal ? 25 : moves <= pairCount * 2 ? 12 : 0;
  return Math.min(90, pairCount * 5 + efficiencyBonus);
}

export function computeMathXp(correctCount: number, bestCombo: number): number {
  const base = correctCount * 5;
  const bonus = Math.min(30, Math.floor(bestCombo / 3) * 6);
  return Math.min(110, Math.max(correctCount > 0 ? 10 : 5, base + bonus));
}

export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildMemoryDeck(
  flashcards: Flashcard[],
  pairCount: 6 | 8,
  groupFilter: 'all' | SubjectGroup,
  subjectGroups: Record<Flashcard['subjectId'], SubjectGroup>,
  rng: () => number = Math.random
): MemoryCard[] {
  const pool =
    groupFilter === 'all'
      ? flashcards
      : flashcards.filter((fc) => subjectGroups[fc.subjectId] === groupFilter);
  const source = pool.length >= pairCount ? pool : flashcards;
  const selected = shuffleArray(source, rng).slice(0, pairCount);

  const cards: MemoryCard[] = [];
  for (const fc of selected) {
    const compactBack = fc.formula
      ? fc.formula
      : fc.back.length > 76
      ? `${fc.back.slice(0, 73).trim()}…`
      : fc.back;

    cards.push({
      uid: `${fc.id}-front`,
      pairId: fc.id,
      side: 'front',
      label: fc.front.length > 58 ? `${fc.front.slice(0, 55).trim()}…` : fc.front,
      sublabel: 'Notion',
      subjectId: fc.subjectId,
    });
    cards.push({
      uid: `${fc.id}-back`,
      pairId: fc.id,
      side: 'back',
      label: compactBack,
      sublabel: fc.formula ? 'Formule' : 'Réponse',
      subjectId: fc.subjectId,
    });
  }

  return shuffleArray(cards, rng);
}

function buildIntDistractors(answer: number, spread: number, rng: () => number): number[] {
  const set = new Set<number>([answer]);
  let guard = 0;
  while (set.size < 4 && guard < 40) {
    guard += 1;
    const magnitude = Math.max(1, Math.floor(rng() * spread) + 1);
    const sign = rng() < 0.5 ? -1 : 1;
    const candidate = answer + sign * magnitude;
    if (candidate !== answer) {
      set.add(candidate);
    }
  }
  while (set.size < 4) {
    set.add(answer + set.size + 1);
  }
  return shuffleArray(Array.from(set), rng);
}

function randInt(min: number, max: number, rng: () => number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function generateMathChallenge(
  tier: '7e-8e' | '9e-10e',
  index: number,
  rng: () => number = Math.random
): MathChallenge {
  const id = `math-${tier}-${index}-${Math.floor(rng() * 10000)}`;

  if (tier === '7e-8e') {
    const kind = Math.floor(rng() * 4);
    if (kind === 0) {
      const a = randInt(4, 12, rng);
      const b = randInt(3, 12, rng);
      const answer = a * b;
      return {
        id,
        prompt: `${a} × ${b} = ?`,
        answer,
        choices: buildIntDistractors(answer, 12, rng),
        tier,
        hintLabel: 'Multiplication',
      };
    }
    if (kind === 1) {
      const a = randInt(-12, 18, rng);
      const b = randInt(4, 16, rng);
      const isSub = rng() < 0.5;
      const answer = isSub ? a - b : a + b;
      return {
        id,
        prompt: `${a < 0 ? `(${a})` : a} ${isSub ? '−' : '+'} ${b} = ?`,
        answer,
        choices: buildIntDistractors(answer, 8, rng),
        tier,
        hintLabel: 'Nombres relatifs',
      };
    }
    if (kind === 2) {
      const n = randInt(4, 13, rng);
      const answer = n * n;
      return {
        id,
        prompt: `${n}² = ?`,
        answer,
        choices: buildIntDistractors(answer, 16, rng),
        tier,
        hintLabel: 'Carré',
      };
    }
    const half = randInt(12, 48, rng);
    const total = half * 2;
    return {
      id,
      prompt: `Moitié de ${total} = ?`,
      answer: half,
      choices: buildIntDistractors(half, 10, rng),
      tier,
      hintLabel: 'Calcul rapide',
    };
  }

  // 9e–10e BEPC tier
  const kind = Math.floor(rng() * 4);
  if (kind === 0) {
    // ax + b = c
    const a = randInt(2, 6, rng);
    const x = randInt(-5, 9, rng);
    const b = randInt(1, 12, rng);
    const c = a * x + b;
    return {
      id,
      prompt: `${a}x + ${b} = ${c}  ⇒  x = ?`,
      answer: x,
      choices: buildIntDistractors(x, 6, rng),
      tier,
      hintLabel: 'Équation',
    };
  }
  if (kind === 1) {
    // Clean percentage
    const pctOptions = [10, 20, 25, 50, 75];
    const pct = pctOptions[Math.floor(rng() * pctOptions.length)];
    const base = randInt(2, 12, rng) * 20;
    const answer = Math.round((pct * base) / 100);
    return {
      id,
      prompt: `${pct} % de ${base} = ?`,
      answer,
      choices: buildIntDistractors(answer, 20, rng),
      tier,
      hintLabel: 'Pourcentage',
    };
  }
  if (kind === 2) {
    // Sum of squares (Pythagorean feel)
    const a = randInt(2, 7, rng);
    const b = randInt(2, 7, rng);
    const answer = a * a + b * b;
    return {
      id,
      prompt: `${a}² + ${b}² = ?`,
      answer,
      choices: buildIntDistractors(answer, 14, rng),
      tier,
      hintLabel: 'Puissances',
    };
  }
  // Priority of operations
  const a = randInt(3, 12, rng);
  const b = randInt(2, 6, rng);
  const c = randInt(2, 6, rng);
  const answer = a + b * c;
  return {
    id,
    prompt: `${a} + ${b} × ${c} = ?`,
    answer,
    choices: buildIntDistractors(answer, 12, rng),
    tier,
    hintLabel: 'Priorité',
  };
}

export function countCompletedUnclaimedQuests(state: DailyQuestState): number {
  return DAILY_QUEST_DEFINITIONS.filter(
    (q) => q.getCurrent(state) >= q.target && !state.claimedIds.includes(q.id)
  ).length;
}
