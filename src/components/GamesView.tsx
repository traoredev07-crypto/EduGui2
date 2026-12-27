import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  CheckCircle2,
  Heart,
  Layers,
  RotateCcw,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from 'lucide-react';
import type {
  Flashcard,
  GradeLevel,
  QuizQuestion,
  SubjectFilterId,
  SubjectGroup,
} from '../types';
import { QUIZ_QUESTIONS } from '../data/quizzes';
import { SUBJECTS, SUBJECT_MAP } from '../data/subjects';
import { formatDuration } from '../utils/learning';
import {
  buildMemoryDeck,
  CHRONO_COMBO_TIME_BONUS_SEC,
  CHRONO_DURATION_SEC,
  CHRONO_MAX_LIVES,
  computeChronoXp,
  computeComboMultiplier,
  computeMathXp,
  computeMemoryXp,
  DAILY_QUEST_DEFINITIONS,
  generateMathChallenge,
  loadDailyQuests,
  loadGameRecords,
  MATH_DURATION_SEC,
  saveDailyQuests,
  saveGameRecords,
  shuffleArray,
  type DailyQuestState,
  type GameModeId,
  type GameRecords,
  type MathChallenge,
  type MemoryCard,
} from '../utils/games';
import { loadSoundMuted, playGameSfx, saveSoundMuted } from '../utils/gameAudio';

interface GamesViewProps {
  userId: string;
  gradeLevel: GradeLevel;
  flashcards: Flashcard[];
  onAwardGameXp: (params: {
    subjectId: SubjectFilterId;
    xpEarned: number;
    title: string;
    kind: 'quiz' | 'exercise' | 'revision';
    scoreOutOf20?: number;
    celebrateMessage?: string;
  }) => void;
}

const SUBJECT_GROUP_MAP = SUBJECTS.reduce(
  (acc, s) => {
    acc[s.id] = s.group;
    return acc;
  },
  {} as Record<Flashcard['subjectId'], SubjectGroup>
);

export function GamesView({
  userId,
  gradeLevel,
  flashcards,
  onAwardGameXp,
}: GamesViewProps) {
  const [activeMode, setActiveMode] = useState<GameModeId | null>(null);
  const [phase, setPhase] = useState<'lobby' | 'playing' | 'summary'>('lobby');
  const [muted, setMuted] = useState<boolean>(() => loadSoundMuted());
  const [records, setRecords] = useState<GameRecords>(() => loadGameRecords(userId));
  const [quests, setQuests] = useState<DailyQuestState>(() => loadDailyQuests(userId));

  // Setup preferences
  const [chronoSubject, setChronoSubject] = useState<SubjectFilterId>('mix');
  const [memoryPairCount, setMemoryPairCount] = useState<6 | 8>(6);
  const [memoryGroup, setMemoryGroup] = useState<'all' | SubjectGroup>('all');
  const [mathTier, setMathTier] = useState<'7e-8e' | '9e-10e'>(
    gradeLevel === '7e' || gradeLevel === '8e' ? '7e-8e' : '9e-10e'
  );

  // Course Chrono state
  const [chronoPool, setChronoPool] = useState<QuizQuestion[]>([]);
  const [chronoIdx, setChronoIdx] = useState(0);
  const [chronoTimeLeft, setChronoTimeLeft] = useState(CHRONO_DURATION_SEC);
  const [chronoLives, setChronoLives] = useState(CHRONO_MAX_LIVES);
  const [chronoScore, setChronoScore] = useState(0);
  const [chronoCorrect, setChronoCorrect] = useState(0);
  const [chronoAnswered, setChronoAnswered] = useState(0);
  const [chronoStreak, setChronoStreak] = useState(0);
  const [chronoBestCombo, setChronoBestCombo] = useState(0);
  const [chronoChoice, setChronoChoice] = useState<number | null>(null);
  const [chronoJokerUsed, setChronoJokerUsed] = useState(false);
  const [chronoEliminated, setChronoEliminated] = useState<number[]>([]);
  const [chronoBonusNotice, setChronoBonusNotice] = useState<string>('');
  const [chronoShakeKey, setChronoShakeKey] = useState(0);

  // Duos Éclairs (Memory) state
  const [memoryCards, setMemoryCards] = useState<MemoryCard[]>([]);
  const [flippedUids, setFlippedUids] = useState<string[]>([]);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [memoryMoves, setMemoryMoves] = useState(0);
  const [memoryElapsed, setMemoryElapsed] = useState(0);
  const [memoryLock, setMemoryLock] = useState(false);
  const mismatchTimerRef = useRef<number | null>(null);
  const actionTimerRef = useRef<number | null>(null);

  const clearPendingTimers = useCallback(() => {
    if (mismatchTimerRef.current) {
      window.clearTimeout(mismatchTimerRef.current);
      mismatchTimerRef.current = null;
    }
    if (actionTimerRef.current) {
      window.clearTimeout(actionTimerRef.current);
      actionTimerRef.current = null;
    }
  }, []);

  // Calcul Express state
  const [mathChallenge, setMathChallenge] = useState<MathChallenge | null>(null);
  const [mathCount, setMathCount] = useState(0);
  const [mathTimeLeft, setMathTimeLeft] = useState(MATH_DURATION_SEC);
  const [mathScore, setMathScore] = useState(0);
  const [mathCorrect, setMathCorrect] = useState(0);
  const [mathStreak, setMathStreak] = useState(0);
  const [mathBestCombo, setMathBestCombo] = useState(0);
  const [mathFeedback, setMathFeedback] = useState<'none' | 'correct' | 'wrong'>('none');
  const [mathShakeKey, setMathShakeKey] = useState(0);

  // Summary state
  const [summaryData, setSummaryData] = useState<{
    mode: GameModeId;
    title: string;
    scoreLabel: string;
    primaryMetric: string;
    xpEarned: number;
    isNewRecord: boolean;
    details: Array<{ label: string; value: string }>;
  } | null>(null);

  // Sync user-scoped records & quests
  useEffect(() => {
    setRecords(loadGameRecords(userId));
    setQuests(loadDailyQuests(userId));
  }, [userId]);

  useEffect(() => {
    return () => {
      clearPendingTimers();
    };
  }, [clearPendingTimers]);

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      saveSoundMuted(next);
      return next;
    });
  };

  const updateRecords = useCallback(
    (updater: (prev: GameRecords) => GameRecords) => {
      setRecords((prev) => {
        const next = updater(prev);
        saveGameRecords(userId, next);
        return next;
      });
    },
    [userId]
  );

  const updateQuests = useCallback(
    (updater: (prev: DailyQuestState) => DailyQuestState) => {
      setQuests((prev) => {
        const next = updater(prev);
        saveDailyQuests(userId, next);
        return next;
      });
    },
    [userId]
  );

  const returnToLobby = () => {
    clearPendingTimers();
    setActiveMode(null);
    setPhase('lobby');
    setSummaryData(null);
  };

  // --- Finishers ---
  const finishChrono = useCallback(
    (finalScore: number, finalCorrect: number, finalAnswered: number, finalBestCombo: number) => {
      const xpEarned = computeChronoXp(finalCorrect, finalBestCombo);
      const isNewRecord = finalScore > records.chronoBestScore;
      const scoreOutOf20 =
        finalAnswered > 0 ? Math.round((finalCorrect / finalAnswered) * 200) / 10 : 0;

      updateRecords((prev) => ({
        ...prev,
        chronoBestScore: Math.max(prev.chronoBestScore, finalScore),
        chronoBestCombo: Math.max(prev.chronoBestCombo, finalBestCombo),
        totalGamesPlayed: prev.totalGamesPlayed + 1,
      }));
      updateQuests((prev) => ({ ...prev, chronoRuns: prev.chronoRuns + 1 }));

      playGameSfx(finalCorrect >= 3 ? 'victory' : 'gameover', muted);

      onAwardGameXp({
        subjectId: chronoSubject,
        xpEarned,
        title: `Course Chrono · ${finalScore} pts`,
        kind: 'quiz',
        scoreOutOf20,
        celebrateMessage: isNewRecord
          ? `Nouveau record Course Chrono : ${finalScore} pts ! Bravo !`
          : `Belle manche ! ${finalCorrect} bonnes réponses, +${xpEarned} XP !`,
      });

      setSummaryData({
        mode: 'chrono',
        title: 'Course Chrono terminée',
        scoreLabel: 'Score final',
        primaryMetric: `${finalScore} pts`,
        xpEarned,
        isNewRecord,
        details: [
          { label: 'Bonnes réponses', value: `${finalCorrect} / ${finalAnswered}` },
          { label: 'Meilleur combo', value: `×${computeComboMultiplier(finalBestCombo)} (${finalBestCombo})` },
          { label: 'XP gagnés', value: `+${xpEarned} XP` },
        ],
      });
      setPhase('summary');
    },
    [chronoSubject, muted, onAwardGameXp, records.chronoBestScore, updateQuests, updateRecords]
  );

  const finishMath = useCallback(
    (finalScore: number, finalCorrect: number, finalTotal: number, finalBestCombo: number) => {
      const xpEarned = computeMathXp(finalCorrect, finalBestCombo);
      const isNewRecord = finalScore > records.mathBestScore;

      updateRecords((prev) => ({
        ...prev,
        mathBestScore: Math.max(prev.mathBestScore, finalScore),
        mathBestCombo: Math.max(prev.mathBestCombo, finalBestCombo),
        totalGamesPlayed: prev.totalGamesPlayed + 1,
      }));
      updateQuests((prev) => ({ ...prev, mathCorrect: prev.mathCorrect + finalCorrect }));

      playGameSfx(finalCorrect >= 5 ? 'victory' : 'gameover', muted);

      onAwardGameXp({
        subjectId: 'maths',
        xpEarned,
        title: `Calcul Express (${mathTier}) · ${finalScore} pts`,
        kind: 'exercise',
        celebrateMessage: isNewRecord
          ? `Record battu en Calcul Express : ${finalScore} pts !`
          : `Réflexes au top ! +${xpEarned} XP en maths !`,
      });

      setSummaryData({
        mode: 'math',
        title: 'Calcul Express terminé',
        scoreLabel: 'Score final',
        primaryMetric: `${finalScore} pts`,
        xpEarned,
        isNewRecord,
        details: [
          { label: 'Calculs réussis', value: `${finalCorrect} / ${finalTotal}` },
          { label: 'Meilleure série', value: `${finalBestCombo} d’affilée` },
          { label: 'XP gagnés', value: `+${xpEarned} XP` },
        ],
      });
      setPhase('summary');
    },
    [mathTier, muted, onAwardGameXp, records.mathBestScore, updateQuests, updateRecords]
  );

  // --- Starters ---
  const startChrono = () => {
    const filtered =
      chronoSubject === 'mix'
        ? QUIZ_QUESTIONS
        : QUIZ_QUESTIONS.filter((q) => q.subjectId === chronoSubject);
    const pool = shuffleArray(filtered.length >= 6 ? filtered : QUIZ_QUESTIONS);
    setChronoPool(pool);
    setChronoIdx(0);
    setChronoTimeLeft(CHRONO_DURATION_SEC);
    setChronoLives(CHRONO_MAX_LIVES);
    setChronoScore(0);
    setChronoCorrect(0);
    setChronoAnswered(0);
    setChronoStreak(0);
    setChronoBestCombo(0);
    setChronoChoice(null);
    setChronoJokerUsed(false);
    setChronoEliminated([]);
    setChronoBonusNotice('');
    setActiveMode('chrono');
    setPhase('playing');
  };

  const startMemory = () => {
    if (mismatchTimerRef.current) {
      window.clearTimeout(mismatchTimerRef.current);
      mismatchTimerRef.current = null;
    }
    const deck = buildMemoryDeck(
      flashcards,
      memoryPairCount,
      memoryGroup,
      SUBJECT_GROUP_MAP
    );
    setMemoryCards(deck);
    setFlippedUids([]);
    setMatchedPairIds([]);
    setMemoryMoves(0);
    setMemoryElapsed(0);
    setMemoryLock(false);
    setActiveMode('memory');
    setPhase('playing');
  };

  const startMath = () => {
    setMathChallenge(generateMathChallenge(mathTier, 0));
    setMathCount(0);
    setMathTimeLeft(MATH_DURATION_SEC);
    setMathScore(0);
    setMathCorrect(0);
    setMathStreak(0);
    setMathBestCombo(0);
    setMathFeedback('none');
    setActiveMode('math');
    setPhase('playing');
  };

  // --- Timers ---
  const chronoStateRef = useRef({
    score: 0,
    correct: 0,
    answered: 0,
    bestCombo: 0,
  });
  useEffect(() => {
    chronoStateRef.current = {
      score: chronoScore,
      correct: chronoCorrect,
      answered: chronoAnswered,
      bestCombo: chronoBestCombo,
    };
  }, [chronoScore, chronoCorrect, chronoAnswered, chronoBestCombo]);

  useEffect(() => {
    if (phase !== 'playing' || activeMode !== 'chrono') return;
    const id = window.setInterval(() => {
      setChronoTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          const s = chronoStateRef.current;
          window.setTimeout(() => finishChrono(s.score, s.correct, s.answered, s.bestCombo), 0);
          return 0;
        }
        if (prev <= 6) {
          playGameSfx('tick', muted);
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, activeMode, finishChrono, muted]);

  const mathStateRef = useRef({ score: 0, correct: 0, count: 0, bestCombo: 0 });
  useEffect(() => {
    mathStateRef.current = {
      score: mathScore,
      correct: mathCorrect,
      count: mathCount,
      bestCombo: mathBestCombo,
    };
  }, [mathScore, mathCorrect, mathCount, mathBestCombo]);

  useEffect(() => {
    if (phase !== 'playing' || activeMode !== 'math') return;
    const id = window.setInterval(() => {
      setMathTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          const s = mathStateRef.current;
          window.setTimeout(() => finishMath(s.score, s.correct, s.count, s.bestCombo), 0);
          return 0;
        }
        if (prev <= 6) {
          playGameSfx('tick', muted);
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, activeMode, finishMath, muted]);

  useEffect(() => {
    if (phase !== 'playing' || activeMode !== 'memory') return;
    const id = window.setInterval(() => {
      setMemoryElapsed((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, activeMode]);

  // --- Course Chrono handlers ---
  const currentChronoQuestion = chronoPool[chronoIdx % Math.max(1, chronoPool.length)];

  const handleUseJoker = () => {
    if (!currentChronoQuestion || chronoJokerUsed || chronoChoice !== null) return;
    const wrongIndices = currentChronoQuestion.choices
      .map((_, i) => i)
      .filter((i) => i !== currentChronoQuestion.correctIndex);
    const toHide = shuffleArray(wrongIndices).slice(0, 2);
    setChronoEliminated(toHide);
    setChronoJokerUsed(true);
    playGameSfx('flip', muted);
  };

  const handleChronoAnswer = useCallback(
    (choiceIdx: number) => {
      if (!currentChronoQuestion || chronoChoice !== null || chronoEliminated.includes(choiceIdx)) {
        return;
      }
      const isRight = choiceIdx === currentChronoQuestion.correctIndex;
      setChronoChoice(choiceIdx);

      const nextAnswered = chronoAnswered + 1;
      setChronoAnswered(nextAnswered);

      if (isRight) {
        const nextStreak = chronoStreak + 1;
        const mult = computeComboMultiplier(nextStreak);
        const gained = 10 * mult;
        const nextScore = chronoScore + gained;
        const nextCorrect = chronoCorrect + 1;
        const nextBestCombo = Math.max(chronoBestCombo, nextStreak);
        setChronoStreak(nextStreak);
        setChronoBestCombo(nextBestCombo);
        setChronoScore(nextScore);
        setChronoCorrect(nextCorrect);

        if (nextStreak % 3 === 0) {
          setChronoTimeLeft((t) => t + CHRONO_COMBO_TIME_BONUS_SEC);
          setChronoBonusNotice(`+${CHRONO_COMBO_TIME_BONUS_SEC}s bonus série !`);
          playGameSfx('combo', muted);
        } else {
          setChronoBonusNotice(`+${gained} pts${mult > 1 ? ` (×${mult})` : ''}`);
          playGameSfx('correct', muted);
        }

        if (actionTimerRef.current) window.clearTimeout(actionTimerRef.current);
        actionTimerRef.current = window.setTimeout(() => {
          actionTimerRef.current = null;
          setChronoChoice(null);
          setChronoEliminated([]);
          setChronoIdx((i) => i + 1);
          setChronoBonusNotice('');
        }, 520);
      } else {
        const nextLives = chronoLives - 1;
        setChronoStreak(0);
        setChronoLives(nextLives);
        setChronoShakeKey((k) => k + 1);
        setChronoBonusNotice('');
        playGameSfx('wrong', muted);

        if (actionTimerRef.current) window.clearTimeout(actionTimerRef.current);
        actionTimerRef.current = window.setTimeout(() => {
          actionTimerRef.current = null;
          if (nextLives <= 0) {
            finishChrono(chronoScore, chronoCorrect, nextAnswered, chronoBestCombo);
          } else {
            setChronoChoice(null);
            setChronoEliminated([]);
            setChronoIdx((i) => i + 1);
          }
        }, 720);
      }
    },
    [
      chronoAnswered,
      chronoBestCombo,
      chronoChoice,
      chronoCorrect,
      chronoEliminated,
      chronoLives,
      chronoScore,
      chronoStreak,
      currentChronoQuestion,
      finishChrono,
      muted,
    ]
  );

  // --- Duos Éclairs (Memory) handler ---
  const handleFlipMemoryCard = (card: MemoryCard) => {
    if (memoryLock) return;
    if (flippedUids.includes(card.uid) || matchedPairIds.includes(card.pairId)) return;

    playGameSfx('flip', muted);
    const nextFlipped = [...flippedUids, card.uid];
    setFlippedUids(nextFlipped);

    if (nextFlipped.length < 2) return;

    const firstCard = memoryCards.find((c) => c.uid === nextFlipped[0]);
    if (!firstCard) return;

    const nextMoves = memoryMoves + 1;
    setMemoryMoves(nextMoves);

    if (firstCard.pairId === card.pairId && firstCard.uid !== card.uid) {
      const nextMatched = [...matchedPairIds, card.pairId];
      setMatchedPairIds(nextMatched);
      setFlippedUids([]);
      playGameSfx('match', muted);

      if (nextMatched.length >= memoryPairCount) {
        const xpEarned = computeMemoryXp(memoryPairCount, nextMoves);
        const prevBest =
          memoryPairCount === 6 ? records.memoryBestMoves6 : records.memoryBestMoves8;
        const isNewRecord = prevBest === null || nextMoves < prevBest;

        updateRecords((prev) => ({
          ...prev,
          memoryBestMoves6:
            memoryPairCount === 6
              ? prev.memoryBestMoves6 === null
                ? nextMoves
                : Math.min(prev.memoryBestMoves6, nextMoves)
              : prev.memoryBestMoves6,
          memoryBestMoves8:
            memoryPairCount === 8
              ? prev.memoryBestMoves8 === null
                ? nextMoves
                : Math.min(prev.memoryBestMoves8, nextMoves)
              : prev.memoryBestMoves8,
          totalGamesPlayed: prev.totalGamesPlayed + 1,
        }));
        updateQuests((prev) => ({ ...prev, memoryWins: prev.memoryWins + 1 }));

        if (actionTimerRef.current) window.clearTimeout(actionTimerRef.current);
        actionTimerRef.current = window.setTimeout(() => {
          actionTimerRef.current = null;
          playGameSfx('victory', muted);
          onAwardGameXp({
            subjectId: 'mix',
            xpEarned,
            title: `Duos Éclairs (${memoryPairCount} paires · ${nextMoves} coups)`,
            kind: 'revision',
            celebrateMessage: isNewRecord
              ? `Super mémoire ! Record : ${nextMoves} coups !`
              : `Toutes les paires trouvées en ${nextMoves} coups ! +${xpEarned} XP.`,
          });
          setSummaryData({
            mode: 'memory',
            title: 'Duos Éclairs réussis',
            scoreLabel: 'Nombre de coups',
            primaryMetric: `${nextMoves} coups`,
            xpEarned,
            isNewRecord,
            details: [
              { label: 'Paires trouvées', value: `${memoryPairCount} / ${memoryPairCount}` },
              { label: 'Temps', value: formatDuration(memoryElapsed) },
              { label: 'XP gagnés', value: `+${xpEarned} XP` },
            ],
          });
          setPhase('summary');
        }, 420);
      }
    } else {
      setMemoryLock(true);
      mismatchTimerRef.current = window.setTimeout(() => {
        setFlippedUids([]);
        setMemoryLock(false);
        mismatchTimerRef.current = null;
      }, 780);
    }
  };

  // --- Calcul Express handler ---
  const handleMathChoice = useCallback(
    (chosenValue: number) => {
      if (!mathChallenge || mathFeedback !== 'none') return;
      const isRight = chosenValue === mathChallenge.answer;
      const nextCount = mathCount + 1;
      setMathCount(nextCount);

      if (isRight) {
        const nextStreak = mathStreak + 1;
        const mult = computeComboMultiplier(nextStreak);
        setMathStreak(nextStreak);
        setMathBestCombo((b) => Math.max(b, nextStreak));
        setMathCorrect((c) => c + 1);
        setMathScore((s) => s + 10 * mult);
        setMathFeedback('correct');
        playGameSfx(nextStreak % 4 === 0 ? 'combo' : 'correct', muted);
      } else {
        setMathStreak(0);
        setMathFeedback('wrong');
        setMathShakeKey((k) => k + 1);
        playGameSfx('wrong', muted);
      }

      if (actionTimerRef.current) window.clearTimeout(actionTimerRef.current);
      actionTimerRef.current = window.setTimeout(() => {
        actionTimerRef.current = null;
        setMathFeedback('none');
        setMathChallenge(generateMathChallenge(mathTier, nextCount));
      }, 320);
    },
    [mathChallenge, mathCount, mathFeedback, mathStreak, mathTier, muted]
  );

  // Keyboard shortcuts 1–4 for fast gameplay
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx === -1) return;
      if (activeMode === 'chrono' && currentChronoQuestion?.choices[idx] !== undefined) {
        handleChronoAnswer(idx);
      } else if (activeMode === 'math' && mathChallenge?.choices[idx] !== undefined) {
        handleMathChoice(mathChallenge.choices[idx]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, activeMode, currentChronoQuestion, mathChallenge, handleChronoAnswer, handleMathChoice]);

  const handleClaimQuest = (questId: string) => {
    const def = DAILY_QUEST_DEFINITIONS.find((q) => q.id === questId);
    if (!def) return;
    if (quests.claimedIds.includes(questId) || def.getCurrent(quests) < def.target) return;

    updateQuests((prev) => ({ ...prev, claimedIds: [...prev.claimedIds, questId] }));
    playGameSfx('victory', muted);
    onAwardGameXp({
      subjectId: def.gameId === 'math' ? 'maths' : 'mix',
      xpEarned: def.xpReward,
      title: `Défi du jour : ${def.title}`,
      kind: 'revision',
      celebrateMessage: `Défi validé ! +${def.xpReward} XP bonus !`,
    });
  };

  const completedQuestsCount = useMemo(
    () => DAILY_QUEST_DEFINITIONS.filter((q) => q.getCurrent(quests) >= q.target).length,
    [quests]
  );

  // --- SUMMARY SCREEN ---
  if (phase === 'summary' && summaryData) {
    return (
      <div className="max-w-2xl mx-auto animate-page-enter space-y-6">
        <section className="bg-white border border-[#E2E6ED] rounded-2xl p-8 text-center space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#64748B]">
              {summaryData.isNewRecord ? 'Nouveau record personnel' : 'Manche terminée'}
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#0F172A]">
              {summaryData.title}
            </h1>
          </div>

          <div className="animate-game-pop">
            <p className="text-xs text-[#64748B]">{summaryData.scoreLabel}</p>
            <p className="font-mono text-5xl font-semibold text-[#1D4ED8] tabular-nums mt-1">
              {summaryData.primaryMetric}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-5 border-t border-[#E2E6ED]">
            {summaryData.details.map((item) => (
              <div key={item.label}>
                <p className="text-xs text-[#64748B]">{item.label}</p>
                <p className="font-mono text-base font-semibold text-[#0F172A] tabular-nums mt-1">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                if (summaryData.mode === 'chrono') startChrono();
                else if (summaryData.mode === 'memory') startMemory();
                else startMath();
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Rejouer</span>
            </button>
            <button
              type="button"
              onClick={returnToLobby}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#0F172A] bg-[#F1F5F9] rounded-lg hover:bg-[#E2E8F0] transition-colors whitespace-nowrap"
            >
              <span>Choisir un autre jeu</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  // --- ACTIVE: COURSE CHRONO ---
  if (phase === 'playing' && activeMode === 'chrono' && currentChronoQuestion) {
    const subj = SUBJECT_MAP[currentChronoQuestion.subjectId];
    const mult = computeComboMultiplier(chronoStreak);
    const timePct = Math.min(100, Math.round((chronoTimeLeft / CHRONO_DURATION_SEC) * 100));

    return (
      <div className="max-w-3xl mx-auto space-y-5 animate-page-enter">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={returnToLobby}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Quitter</span>
          </button>

          <div className="flex items-center gap-4 text-sm font-mono tabular-nums">
            <span className="inline-flex items-center gap-1 text-rose-700" aria-label={`Vies : ${chronoLives} sur ${CHRONO_MAX_LIVES}`}>
              {Array.from({ length: CHRONO_MAX_LIVES }).map((_, i) => (
                <Heart
                  key={i}
                  className={`w-4 h-4 ${i < chronoLives ? 'fill-rose-600 text-rose-600' : 'text-[#CBD5E1]'}`}
                  aria-hidden="true"
                />
              ))}
              <span className="text-xs ml-1 text-[#475569]">{chronoLives}/{CHRONO_MAX_LIVES}</span>
            </span>

            <span className="font-semibold text-[#1D4ED8]">{chronoScore} pts</span>

            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                chronoTimeLeft <= 10 ? 'text-rose-700' : 'text-[#0F172A]'
              }`}
            >
              <Timer className="w-4 h-4" aria-hidden="true" />
              {chronoTimeLeft}s
            </span>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Activer le son' : 'Couper le son'}
              className="p-1.5 text-[#475569] hover:text-[#0F172A]"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="h-2 w-full bg-[#E2E8F0] rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              chronoTimeLeft <= 10 ? 'bg-rose-600' : 'bg-[#1D4ED8]'
            }`}
            style={{ width: `${timePct}%` }}
          />
        </div>

        <section
          key={`${currentChronoQuestion.id}-${chronoShakeKey}`}
          className={`bg-white border border-[#E2E6ED] rounded-2xl p-6 sm:p-8 space-y-6 ${
            chronoShakeKey > 0 && chronoChoice !== null && chronoChoice !== currentChronoQuestion.correctIndex
              ? 'animate-game-shake'
              : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
            <span>
              <span style={{ color: subj.accentHex }} className="font-semibold">
                {subj.name}
              </span>
              <span aria-hidden="true"> · </span>
              <span>{currentChronoQuestion.gradeLevel}</span>
              {chronoStreak >= 2 && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span className="font-semibold text-[#B45309]">
                    Série {chronoStreak} (×{mult})
                  </span>
                </>
              )}
            </span>

            <button
              type="button"
              disabled={chronoJokerUsed || chronoChoice !== null}
              onClick={handleUseJoker}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                chronoJokerUsed
                  ? 'bg-[#F1F5F9] text-[#94A3B8] cursor-not-allowed'
                  : 'bg-[#FFFBEB] text-[#B45309] hover:bg-[#FEF3C7]'
              }`}
            >
              {chronoJokerUsed ? '50/50 utilisé' : 'Joker 50/50'}
            </button>
          </div>

          <h2 className="font-display text-2xl font-semibold text-[#0F172A] leading-snug">
            {currentChronoQuestion.question}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {currentChronoQuestion.choices.map((choice, idx) => {
              const hidden = chronoEliminated.includes(idx);
              const isSelected = chronoChoice === idx;
              const isRight = idx === currentChronoQuestion.correctIndex;
              let cls =
                'bg-[#F8FAFC] border-[#E2E6ED] text-[#0F172A] hover:border-[#1D4ED8]';
              if (hidden) {
                cls = 'bg-[#F8FAFC] border-[#E2E6ED] text-[#CBD5E1] line-through opacity-50 cursor-not-allowed';
              } else if (chronoChoice !== null) {
                if (isRight) cls = 'bg-emerald-50 border-emerald-500 text-emerald-900 animate-game-pop';
                else if (isSelected) cls = 'bg-rose-50 border-rose-500 text-rose-900';
                else cls = 'bg-white border-[#E2E6ED] text-[#94A3B8]';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={chronoChoice !== null || hidden}
                  onClick={() => handleChronoAnswer(idx)}
                  className={`min-h-[56px] text-left flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm font-medium transition-colors ${cls}`}
                >
                  <span>
                    <span className="font-mono text-xs mr-2 opacity-60">{idx + 1}.</span>
                    {choice}
                  </span>
                  {chronoChoice !== null && isRight && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-label="Bonne réponse" />
                  )}
                  {chronoChoice !== null && isSelected && !isRight && (
                    <XCircle className="w-4 h-4 text-rose-700 shrink-0" aria-label="Mauvaise réponse" />
                  )}
                </button>
              );
            })}
          </div>

          {chronoBonusNotice && (
            <div className="flex items-center justify-end text-xs text-[#64748B] pt-1">
              <span className="font-semibold text-[#0F766E] animate-game-pop">
                {chronoBonusNotice}
              </span>
            </div>
          )}
        </section>
      </div>
    );
  }

  // --- ACTIVE: DUOS ÉCLAIRS (MEMORY) ---
  if (phase === 'playing' && activeMode === 'memory') {
    const gridCols = memoryPairCount === 6 ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-4';
    return (
      <div className="max-w-4xl mx-auto space-y-5 animate-page-enter">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={returnToLobby}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Quitter</span>
          </button>

          <div className="flex items-center gap-5 text-sm font-mono tabular-nums">
            <span className="text-[#0F766E] font-semibold">
              {matchedPairIds.length}/{memoryPairCount} paires
            </span>
            <span className="text-[#0F172A]">{memoryMoves} coups</span>
            <span className="inline-flex items-center gap-1 text-[#475569]">
              <Timer className="w-4 h-4" aria-hidden="true" />
              {formatDuration(memoryElapsed)}
            </span>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Activer le son' : 'Couper le son'}
              className="p-1.5 text-[#475569] hover:text-[#0F172A]"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <p className="text-sm text-[#475569]">
          Associez chaque <span className="font-semibold text-[#0F172A]">notion</span> avec sa{' '}
          <span className="font-semibold text-[#0F172A]">formule ou définition</span>.
        </p>

        <div className={`grid ${gridCols} gap-3`}>
          {memoryCards.map((card) => {
            const isMatched = matchedPairIds.includes(card.pairId);
            const isFlipped = isMatched || flippedUids.includes(card.uid);
            const subj = SUBJECT_MAP[card.subjectId];

            return (
              <button
                key={card.uid}
                type="button"
                disabled={memoryLock || isMatched}
                onClick={() => handleFlipMemoryCard(card)}
                aria-label={isFlipped ? `${card.sublabel} : ${card.label}` : 'Carte retournée'}
                className="perspective-1000 h-28 sm:h-32 w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] rounded-xl"
              >
                <div
                  className={`relative w-full h-full transition-transform duration-300 preserve-3d ${
                    isFlipped ? 'rotate-y-180' : ''
                  }`}
                >
                  {/* Card Back */}
                  <div className="absolute inset-0 backface-hidden rounded-xl border border-[#CBD5E1] bg-white hover:border-[#1D4ED8] flex flex-col items-center justify-center p-2 transition-colors">
                    <Layers className="w-5 h-5 text-[#1D4ED8]/70 mb-1" aria-hidden="true" />
                    <span className="text-[11px] font-medium text-[#64748B]">EduGui</span>
                  </div>

                  {/* Card Front */}
                  <div
                    className={`absolute inset-0 backface-hidden rotate-y-180 rounded-xl border p-2.5 flex flex-col justify-between overflow-hidden ${
                      isMatched
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                        : card.side === 'front'
                        ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#0F172A]'
                        : 'bg-[#FFFBEB] border-[#B45309] text-[#0F172A]'
                    }`}
                  >
                    <span
                      className="text-[10px] font-semibold truncate"
                      style={{ color: isMatched ? '#047857' : subj.accentHex }}
                    >
                      {subj.shortName} · {card.sublabel}
                    </span>
                    <span className="text-[11px] sm:text-xs font-medium leading-snug line-clamp-4">
                      {card.label}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // --- ACTIVE: CALCUL EXPRESS ---
  if (phase === 'playing' && activeMode === 'math' && mathChallenge) {
    const mult = computeComboMultiplier(mathStreak);
    const timePct = Math.min(100, Math.round((mathTimeLeft / MATH_DURATION_SEC) * 100));

    return (
      <div className="max-w-2xl mx-auto space-y-5 animate-page-enter">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={returnToLobby}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Quitter</span>
          </button>

          <div className="flex items-center gap-4 text-sm font-mono tabular-nums">
            <span className="text-[#0F766E] font-semibold">{mathScore} pts</span>
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                mathTimeLeft <= 8 ? 'text-rose-700' : 'text-[#0F172A]'
              }`}
            >
              <Timer className="w-4 h-4" aria-hidden="true" />
              {mathTimeLeft}s
            </span>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Activer le son' : 'Couper le son'}
              className="p-1.5 text-[#475569] hover:text-[#0F172A]"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="h-2 w-full bg-[#E2E8F0] rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              mathTimeLeft <= 8 ? 'bg-rose-600' : 'bg-[#0F766E]'
            }`}
            style={{ width: `${timePct}%` }}
          />
        </div>

        <section
          key={`${mathChallenge.id}-${mathShakeKey}`}
          className={`bg-white border border-[#E2E6ED] rounded-2xl p-8 text-center space-y-6 ${
            mathFeedback === 'wrong' ? 'animate-game-shake' : ''
          }`}
        >
          <p className="text-xs text-[#64748B]">
            {mathChallenge.hintLabel} · Niveau {mathChallenge.tier}
            {mathStreak >= 2 && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="font-semibold text-[#B45309]">
                  Série {mathStreak} (×{mult})
                </span>
              </>
            )}
          </p>

          <p className="font-mono text-3xl sm:text-4xl font-semibold text-[#0F172A] tabular-nums animate-game-pop">
            {mathChallenge.prompt}
          </p>

          <div className="grid grid-cols-2 gap-3 max-w-md mx-auto">
            {mathChallenge.choices.map((val, idx) => {
              let cls =
                'bg-[#F8FAFC] border-[#E2E6ED] text-[#0F172A] hover:border-[#0F766E] hover:bg-[#F0FDFA]';
              if (mathFeedback === 'correct' && val === mathChallenge.answer) {
                cls = 'bg-emerald-50 border-emerald-500 text-emerald-900 animate-game-pop';
              } else if (mathFeedback === 'wrong' && val === mathChallenge.answer) {
                cls = 'bg-emerald-50 border-emerald-500 text-emerald-900';
              } else if (mathFeedback === 'wrong') {
                cls = 'bg-rose-50/40 border-[#E2E6ED] text-[#64748B]';
              }

              return (
                <button
                  key={`${mathChallenge.id}-${val}-${idx}`}
                  type="button"
                  disabled={mathFeedback !== 'none'}
                  onClick={() => handleMathChoice(val)}
                  className={`min-h-[60px] rounded-xl border font-mono text-xl font-semibold tabular-nums transition-colors ${cls}`}
                >
                  <span className="text-xs opacity-50 mr-2">{idx + 1}.</span>
                  {val}
                </button>
              );
            })}
          </div>

          <p className="text-xs text-[#64748B]">
            {mathCorrect} bonne{mathCorrect > 1 ? 's' : ''} réponse{mathCorrect > 1 ? 's' : ''} · Touches 1 à 4
          </p>
        </section>
      </div>
    );
  }

  // --- LOBBY ---
  return (
    <div className="space-y-8 animate-page-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#1D4ED8] tracking-wide">
            Mode hors ligne · Records enregistrés
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0F172A]">
            Espace Jeux
          </h1>
          <p className="text-sm text-[#475569] max-w-xl">
            Révisez en jouant avec trois défis rapides adaptés au programme guinéen de 7e à 10e année.
          </p>
        </div>

        <button
          type="button"
          onClick={toggleMute}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#E2E6ED] rounded-lg hover:bg-[#F8FAFC] self-start whitespace-nowrap"
        >
          {muted ? (
            <>
              <VolumeX className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
              <span>Son coupé</span>
            </>
          ) : (
            <>
              <Volume2 className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
              <span>Son activé</span>
            </>
          )}
        </button>
      </div>

      {/* 3 Mini-Games */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        {/* Game 1: Course Chrono */}
        <article className="bg-white border border-[#E2E6ED] rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-[#64748B]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#1D4ED8]">
                <Zap className="w-4 h-4" aria-hidden="true" />
                Quiz rapide
              </span>
              <span className="font-mono tabular-nums">
                Record : {records.chronoBestScore} pts
              </span>
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
              Course Chrono
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              60 secondes, 3 vies et un joker 50/50. Enchaînez 3 bonnes réponses pour gagner +4s et multiplier vos points.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <div>
              <label htmlFor="chrono-subject" className="text-xs font-medium text-[#475569] block mb-1">
                Matière
              </label>
              <select
                id="chrono-subject"
                value={chronoSubject}
                onChange={(e) => setChronoSubject(e.target.value as SubjectFilterId)}
                className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg text-[#0F172A]"
              >
                <option value="mix">Mix BEPC (Toutes matières)</option>
                {SUBJECTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={startChrono}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
            >
              Lancer Course Chrono
            </button>
          </div>
        </article>

        {/* Game 2: Duos Éclairs */}
        <article className="bg-white border border-[#E2E6ED] rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-[#64748B]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#B45309]">
                <Layers className="w-4 h-4" aria-hidden="true" />
                Mémoire
              </span>
              <span className="font-mono tabular-nums">
                Record :{' '}
                {memoryPairCount === 6
                  ? records.memoryBestMoves6
                    ? `${records.memoryBestMoves6} coups`
                    : '—'
                  : records.memoryBestMoves8
                  ? `${records.memoryBestMoves8} coups`
                  : '—'}
              </span>
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
              Duos Éclairs
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              Retournez les cartes pour relier chaque notion du cours à sa formule ou sa définition en un minimum de coups.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Nombre de paires"
                value={memoryPairCount}
                onChange={(e) => setMemoryPairCount(Number(e.target.value) === 8 ? 8 : 6)}
                className="px-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg text-[#0F172A]"
              >
                <option value={6}>6 paires (Facile)</option>
                <option value={8}>8 paires (Défi)</option>
              </select>
              <select
                aria-label="Domaine"
                value={memoryGroup}
                onChange={(e) => setMemoryGroup(e.target.value as 'all' | SubjectGroup)}
                className="px-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg text-[#0F172A]"
              >
                <option value="all">Tous domaines</option>
                <option value="Sciences">Sciences</option>
                <option value="Humanités">Humanités</option>
                <option value="Langues">Langues</option>
              </select>
            </div>

            <button
              type="button"
              onClick={startMemory}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#B45309] rounded-lg hover:bg-[#92400E] transition-colors whitespace-nowrap"
            >
              Jouer à Duos Éclairs
            </button>
          </div>
        </article>

        {/* Game 3: Calcul Express */}
        <article className="bg-white border border-[#E2E6ED] rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-[#64748B]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F766E]">
                <Calculator className="w-4 h-4" aria-hidden="true" />
                Réflexes maths
              </span>
              <span className="font-mono tabular-nums">
                Record : {records.mathBestScore} pts
              </span>
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
              Calcul Express
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              45 secondes de calcul mental infini : tables, carrés, équations et pourcentages générés sur mesure.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <div>
              <label htmlFor="math-tier" className="text-xs font-medium text-[#475569] block mb-1">
                Niveau
              </label>
              <select
                id="math-tier"
                value={mathTier}
                onChange={(e) => setMathTier(e.target.value as '7e-8e' | '9e-10e')}
                className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg text-[#0F172A]"
              >
                <option value="7e-8e">7e – 8e année (Bases &amp; relatifs)</option>
                <option value="9e-10e">9e – 10e année (Équations &amp; BEPC)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={startMath}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] transition-colors whitespace-nowrap"
            >
              Démarrer Calcul Express
            </button>
          </div>
        </article>
      </section>

      {/* Daily Quests */}
      <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E6ED] pb-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#0F172A]">
              Défis du jour
            </h2>
          </div>
          <span className="text-xs text-[#64748B] font-mono tabular-nums">
            {completedQuestsCount} / {DAILY_QUEST_DEFINITIONS.length} réussis · {records.totalGamesPlayed} partie{records.totalGamesPlayed > 1 ? 's' : ''} jouée{records.totalGamesPlayed > 1 ? 's' : ''}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {DAILY_QUEST_DEFINITIONS.map((q) => {
            const current = Math.min(q.target, q.getCurrent(quests));
            const pct = Math.round((current / q.target) * 100);
            const done = current >= q.target;
            const claimed = quests.claimedIds.includes(q.id);

            return (
              <div
                key={q.id}
                className="flex flex-col justify-between gap-4 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E6ED]"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0F172A]">{q.title}</span>
                    <span className="font-mono text-[#B45309] tabular-nums">+{q.xpReward} XP</span>
                  </div>
                  <p className="text-xs text-[#475569]">{q.description}</p>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B] tabular-nums">
                    <span>{current} / {q.target}</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-[#E2E8F0] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        done ? 'bg-emerald-600' : 'bg-[#1D4ED8]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {claimed ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Récompense réclamée
                    </span>
                  ) : done ? (
                    <button
                      type="button"
                      onClick={() => handleClaimQuest(q.id)}
                      className="w-full py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors"
                    >
                      Réclamer +{q.xpReward} XP
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (q.gameId === 'chrono') startChrono();
                        else if (q.gameId === 'memory') startMemory();
                        else startMath();
                      }}
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                    >
                      Jouer maintenant →
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
