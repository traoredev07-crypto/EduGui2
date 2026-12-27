import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Timer,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react';
import type {
  Contest,
  ContestEntry,
  LeaderboardEntry,
  QuizQuestion,
  SubjectId,
  UserProfile,
} from '../types';
import { BEPC_COEFFS, SUBJECT_MAP } from '../data/subjects';
import { QUIZ_QUESTIONS } from '../data/quizzes';
import {
  calculateScoreOutOf20,
  computeBepcWeightedAverage,
  estimateContestPercentile,
  formatDuration,
  formatMention,
  selectQuizQuestions,
} from '../utils/learning';
import {
  buildWeeklySundayContest,
  computeRankingStanding,
  computeSundayContestReward,
  formatCountdownUntil,
  type WeeklyContestLedger,
  type WeeklySundayContest,
} from '../utils/weeklyContest';
import { submitContestScore, subscribeContestEntries } from '../services/supabaseService';

interface ContestsViewProps {
  isAuthenticated: boolean;
  authReady: boolean;
  profile: UserProfile | null;
  leaderboard: LeaderboardEntry[];
  weeklyLedger: WeeklyContestLedger;
  isOnline: boolean;
  onAcceptSundayContest: (contestId: string) => void;
  onDeclineSundayContest: (contestId: string) => void;
  onSignIn: () => void;
  onContestFinished: (
    contest: Contest,
    scoreOutOf20: number,
    xpEarned: number,
    bonusXp: number,
    wrongQuestionIds: string[],
    resolvedQuestionIds: string[],
    isOfficialSunday: boolean
  ) => void;
}

export function ContestsView({
  isAuthenticated,
  authReady,
  profile,
  leaderboard,
  weeklyLedger,
  isOnline,
  onAcceptSundayContest,
  onDeclineSundayContest,
  onSignIn,
  onContestFinished,
}: ContestsViewProps) {
  const [nowTick, setNowTick] = useState(() => new Date());

  // Refresh countdown every 30s so Sunday status transitions cleanly
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const currentSunday = useMemo(() => buildWeeklySundayContest(nowTick, 0), [nowTick]);
  const nextSunday = useMemo(() => buildWeeklySundayContest(nowTick, 1), [nowTick]);
  const pastSundays = useMemo(
    () => [buildWeeklySundayContest(nowTick, -1), buildWeeklySundayContest(nowTick, -2)],
    [nowTick]
  );

  const [selectedContest, setSelectedContest] = useState<WeeklySundayContest>(currentSunday);
  const [entries, setEntries] = useState<ContestEntry[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const [confirmDecline, setConfirmDecline] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // Active exam state
  const [phase, setPhase] = useState<'lobby' | 'exam' | 'result'>('lobby');
  const [examIsPractice, setExamIsPractice] = useState(false);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(0);
  const [resultSummary, setResultSummary] = useState<{
    correct: number;
    total: number;
    scoreOutOf20: number;
    weightedBepc?: number;
    bySubject: Array<{ subjectId: SubjectId; correct: number; total: number; note20: number }>;
    timeSec: number;
    xpEarned: number;
    bonusXp: number;
    tierLabel: string;
    isPractice: boolean;
  } | null>(null);

  // Keep selected contest aligned when week rolls over
  useEffect(() => {
    setSelectedContest((prev) =>
      prev.id === currentSunday.id ? currentSunday : prev
    );
  }, [currentSunday]);

  useEffect(() => {
    if (!authReady || !isAuthenticated || !isOnline) {
      setEntries([]);
      setLoadingEntries(false);
      return;
    }
    setLoadingEntries(true);
    const unsub = subscribeContestEntries(
      selectedContest.id,
      (rows) => {
        setEntries(rows);
        setLoadingEntries(false);
      },
      () => {
        setLoadingEntries(false);
      }
    );
    return unsub;
  }, [authReady, isAuthenticated, isOnline, selectedContest.id]);

  const finishContestRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    if (phase !== 'exam') return;
    const id = window.setInterval(() => {
      setRemainingSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase === 'exam' && remainingSec <= 0) {
      void finishContestRef.current();
    }
  }, [phase, remainingSec]);

  const startContest = (contest: WeeklySundayContest, isPractice: boolean) => {
    if (!isPractice) {
      onAcceptSundayContest(contest.id);
    }
    setSelectedContest(contest);
    setExamIsPractice(isPractice);
    const count = isPractice ? Math.min(8, contest.questionCount) : contest.questionCount;
    const duration = isPractice ? Math.round(contest.durationSec * 0.6) : contest.durationSec;
    const picked = selectQuizQuestions(QUIZ_QUESTIONS, contest.subjectId, contest.gradeLevel, count);
    setQuestions(picked);
    setAnswers({});
    setCurrentIdx(0);
    setRemainingSec(duration);
    setResultSummary(null);
    setPhase('exam');
  };

  const finishContest = useCallback(async () => {
    const total = questions.length || 1;
    const correct = questions.reduce(
      (sum, q, i) => sum + (answers[i] === q.correctIndex ? 1 : 0),
      0
    );
    const wrongQuestionIds: string[] = [];
    const resolvedQuestionIds: string[] = [];
    const subjectStats: Partial<Record<SubjectId, { c: number; t: number }>> = {};

    questions.forEach((q, i) => {
      const ok = answers[i] === q.correctIndex;
      if (ok) resolvedQuestionIds.push(q.id);
      else wrongQuestionIds.push(q.id);
      const cur = subjectStats[q.subjectId] || { c: 0, t: 0 };
      subjectStats[q.subjectId] = { c: cur.c + (ok ? 1 : 0), t: cur.t + 1 };
    });

    const bySubject = Object.entries(subjectStats).map(([sid, st]) => ({
      subjectId: sid as SubjectId,
      correct: st.c,
      total: st.t,
      note20: calculateScoreOutOf20(st.c, st.t),
    }));

    const scoreMap: Partial<Record<SubjectId, number>> = {};
    for (const row of bySubject) {
      scoreMap[row.subjectId] = row.note20;
    }
    const weighted = selectedContest.isBepcFull
      ? computeBepcWeightedAverage(scoreMap, BEPC_COEFFS).averageOutOf20
      : undefined;

    const scoreOutOf20 =
      typeof weighted === 'number' && weighted > 0
        ? Math.round(weighted * 10) / 10
        : calculateScoreOutOf20(correct, total);

    const plannedDuration = examIsPractice
      ? Math.round(selectedContest.durationSec * 0.6)
      : selectedContest.durationSec;
    const timeSec = Math.max(1, plannedDuration - remainingSec);

    const reward = examIsPractice
      ? {
          totalXp: Math.round((correct / total) * 80) + 15,
          baseXp: Math.round((correct / total) * 80) + 15,
          bonusXp: 0,
          tierLabel: 'Entraînement de la semaine',
        }
      : computeSundayContestReward({
          correct,
          total,
          scoreOutOf20,
          baseXpReward: selectedContest.xpReward,
        });

    setResultSummary({
      correct,
      total,
      scoreOutOf20,
      weightedBepc: weighted,
      bySubject,
      timeSec,
      xpEarned: reward.totalXp,
      bonusXp: reward.bonusXp,
      tierLabel: reward.tierLabel,
      isPractice: examIsPractice,
    });
    setPhase('result');

    onContestFinished(
      selectedContest,
      scoreOutOf20,
      reward.totalXp,
      reward.bonusXp,
      wrongQuestionIds,
      resolvedQuestionIds,
      !examIsPractice
    );

    if (!examIsPractice && isAuthenticated && profile && isOnline) {
      try {
        await submitContestScore({
          contestId: selectedContest.id,
          profile,
          score: correct,
          totalQuestions: total,
          scoreOutOf20,
          timeSec,
        });
      } catch (err) {
        console.error('Sunday contest score sync failed:', err);
      }
    }
  }, [
    answers,
    examIsPractice,
    isAuthenticated,
    isOnline,
    onContestFinished,
    profile,
    questions,
    remainingSec,
    selectedContest,
  ]);

  finishContestRef.current = finishContest;

  const standing = computeRankingStanding(weeklyLedger);
  const currentAccepted = weeklyLedger.acceptedIds.includes(currentSunday.id);
  const currentDeclined = weeklyLedger.declinedIds.includes(currentSunday.id);
  const currentCompleted = weeklyLedger.completed[currentSunday.id];

  const invitedPeers = useMemo(
    () => leaderboard.filter((e) => e.userId !== profile?.userId).slice(0, 6),
    [leaderboard, profile?.userId]
  );

  if (phase === 'exam' && questions[currentIdx]) {
    const q = questions[currentIdx];
    const subject = SUBJECT_MAP[q.subjectId];
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4 bg-white border border-[#E2E6ED] rounded-xl px-5 py-3.5">
          <div>
            <p className="text-xs text-[#64748B]">
              {examIsPractice ? 'Préparation · ' : 'Officiel · '}
              {selectedContest.title}
            </p>
            <p className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
              Question {currentIdx + 1} / {questions.length}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 font-mono text-sm font-semibold tabular-nums ${
              remainingSec <= 30 ? 'text-rose-700' : 'text-[#0F172A]'
            }`}
          >
            <Timer className="w-4 h-4" aria-hidden="true" />
            {formatDuration(remainingSec)}
          </span>
        </div>

        <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 sm:p-8 space-y-6">
          <p className="text-xs text-[#64748B]">
            <span style={{ color: subject.accentHex }} className="font-semibold">
              {subject.name}
            </span>
            {' · '}
            {q.gradeLevel} année · Coeff {subject.bepcCoeff}
          </p>

          <h2 className="font-display text-2xl font-semibold text-[#0F172A] leading-snug">
            {q.question}
          </h2>

          <div className="space-y-2.5">
            {q.choices.map((choice, idx) => {
              const selected = answers[currentIdx] === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setAnswers((prev) => ({ ...prev, [currentIdx]: idx }))}
                  className={`w-full text-left px-4 py-3.5 rounded-xl border text-sm font-medium transition-colors ${
                    selected
                      ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1E3A8A]'
                      : 'bg-[#F8FAFC] border-[#E2E6ED] text-[#0F172A] hover:border-slate-400'
                  }`}
                >
                  <span className="font-mono text-xs mr-2 opacity-70">
                    {String.fromCharCode(65 + idx)}.
                  </span>
                  {choice}
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-[#E2E6ED] flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="px-4 py-2 text-xs font-medium text-[#475569] bg-[#F1F5F9] rounded-lg disabled:opacity-40"
            >
              Précédente
            </button>

            {currentIdx + 1 < questions.length ? (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => i + 1)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF]"
              >
                <span>Suivante</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void finishContest()}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#0D9488]"
              >
                Remettre ma copie
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  if (phase === 'result' && resultSummary) {
    const percentile = estimateContestPercentile(resultSummary.scoreOutOf20);
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <section className="bg-white border border-[#E2E6ED] rounded-2xl p-8 text-center space-y-5">
          <Award className="w-10 h-10 text-[#B45309] mx-auto" aria-hidden="true" />
          <p className="text-xs font-medium text-[#64748B]">
            {resultSummary.tierLabel} · {selectedContest.title}
          </p>
          <p className="font-mono text-5xl font-semibold text-[#0F172A] tabular-nums">
            {resultSummary.scoreOutOf20.toFixed(1)}
            <span className="text-2xl text-[#64748B] font-normal">/20</span>
          </p>
          <p className="font-display text-xl text-[#1D4ED8]">
            {formatMention(resultSummary.scoreOutOf20)}
          </p>

          <div className="grid grid-cols-3 gap-4 max-w-md mx-auto pt-4 border-t border-[#E2E6ED]">
            <div>
              <p className="text-xs text-[#64748B]">Score brut</p>
              <p className="font-mono text-lg font-semibold tabular-nums">
                {resultSummary.correct}/{resultSummary.total}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Top estimé</p>
              <p className="font-mono text-lg font-semibold tabular-nums">
                {100 - percentile + 1}%
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Points gagnés</p>
              <p className="font-mono text-lg font-semibold text-emerald-700 tabular-nums">
                +{resultSummary.xpEarned}
              </p>
            </div>
          </div>

          {resultSummary.bonusXp > 0 && (
            <p className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 inline-block">
              Bonus victoire / podium inclus : +{resultSummary.bonusXp} XP pour grimper au classement !
            </p>
          )}

          {!isOnline && !resultSummary.isPractice && (
            <p className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3 py-2">
              Copie enregistrée hors ligne.
            </p>
          )}

          {resultSummary.bySubject.length > 1 && (
            <div className="text-left pt-4 border-t border-[#E2E6ED] space-y-2">
              <p className="text-xs font-semibold text-[#0F172A]">
                Bilan par matière et coefficient BEPC :
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {resultSummary.bySubject.map((row) => {
                  const s = SUBJECT_MAP[row.subjectId];
                  return (
                    <div
                      key={row.subjectId}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E6ED] text-xs"
                    >
                      <span className="font-medium text-[#0F172A]">
                        {s.shortName} (coeff {s.bepcCoeff})
                      </span>
                      <span className="font-mono font-semibold text-[#1D4ED8]">
                        {row.note20.toFixed(1)}/20
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="pt-4">
            <button
              type="button"
              onClick={() => setPhase('lobby')}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF]"
            >
              Retour aux concours
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#0F172A]">
            Concours du Dimanche
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Un nouveau sujet chaque dimanche pour défier les autres élèves.
          </p>
        </div>

        {/* Standing summary */}
        <div
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold ${
            standing === 'declasse'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : standing === 'en_baisse'
              ? 'bg-amber-50 border-amber-200 text-amber-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {standing === 'declasse' ? (
            <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : standing === 'en_baisse' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>
            {standing === 'declasse'
              ? `Statut : Déclassé (${weeklyLedger.consecutiveMissed} dimanches manqués)`
              : standing === 'en_baisse'
              ? `Statut : En baisse (-${weeklyLedger.totalPenaltyPoints} pts)`
              : 'Statut : Rang protégé'}
          </span>
        </div>
      </div>

      {statusMsg && (
        <div className="bg-white border border-[#E2E6ED] rounded-xl px-4 py-3 text-xs text-[#0F172A]">
          {statusMsg}
        </div>
      )}

      {/* Official weekly algorithm invitation */}
      <section className="bg-white border-2 border-[#1D4ED8] rounded-2xl p-6 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#1D4ED8]">
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {currentSunday.status === 'live'
                ? 'EN COURS AUJOURD’HUI'
                : `INVITATION · ${currentSunday.sundayLabel.toUpperCase()}`}
            </span>
          </span>
          <span className="font-mono font-semibold text-[#0F172A] tabular-nums">
            {currentSunday.status === 'live'
              ? 'Clôture à 23h59'
              : `Début dans ${formatCountdownUntil(currentSunday.startsAtMs, nowTick.getTime())}`}
          </span>
        </div>

        <div>
          <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
            {currentSunday.title}
          </h2>
          <p className="mt-1.5 text-sm text-[#475569] leading-relaxed">
            {currentSunday.description}
          </p>
        </div>

        {/* Stakes grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="bg-[#F8FAFC] border border-[#E2E6ED] rounded-xl p-3">
            <p className="text-[11px] text-[#64748B]">Format</p>
            <p className="font-mono text-sm font-semibold text-[#0F172A] mt-0.5 tabular-nums">
              {currentSunday.questionCount} Q · {formatDuration(currentSunday.durationSec)}
            </p>
          </div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
            <p className="text-[11px] text-emerald-800">Si vous gagnez</p>
            <p className="font-mono text-sm font-semibold text-emerald-900 mt-0.5 tabular-nums">
              +{currentSunday.xpReward + currentSunday.winBonusXp} XP max
            </p>
          </div>
          <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-3">
            <p className="text-[11px] text-[#1E3A8A]">Top 3 / ≥15/20</p>
            <p className="font-mono text-sm font-semibold text-[#1D4ED8] mt-0.5 tabular-nums">
              +{currentSunday.podiumTop3BonusXp} XP bonus
            </p>
          </div>
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-3">
            <p className="text-[11px] text-rose-800">Si absent</p>
            <p className="font-mono text-sm font-semibold text-rose-900 mt-0.5 tabular-nums">
              -{currentSunday.penaltyPoints} pts · Risque décl.
            </p>
          </div>
        </div>

        {/* Invited cohort */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F1F5F9]">
          <div className="flex items-center gap-2 text-xs text-[#475569]">
            <Users className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
            <span>
              {invitedPeers.length > 0
                ? `${invitedPeers.length + 1} élèves invités : ${invitedPeers
                    .slice(0, 3)
                    .map((p) => p.displayName)
                    .join(', ')}${invitedPeers.length > 3 ? ` +${invitedPeers.length - 3}` : ''} et vous`
                : 'Ouvert à tous les élèves inscrits'}
            </span>
          </div>
          {currentCompleted && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              Validé ({currentCompleted.scoreOutOf20.toFixed(1)}/20 · +{currentCompleted.xpEarned} XP)
            </span>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-3">
          {currentSunday.status === 'live' ? (
            <button
              type="button"
              onClick={() => startContest(currentSunday, false)}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF]"
            >
              <span>{currentCompleted ? 'Améliorer mon score' : 'Accepter et passer le quiz'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <>
              {!currentAccepted ? (
                <button
                  type="button"
                  onClick={() => {
                    onAcceptSundayContest(currentSunday.id);
                    setConfirmDecline(false);
                    setStatusMsg(
                      `Invitation acceptée pour ${currentSunday.sundayLabel}. Vous pouvez vous entraîner ci-dessous avant le jour J.`
                    );
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF]"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Accepter l’invitation</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  Inscrit pour dimanche
                </span>
              )}

              <button
                type="button"
                onClick={() => startContest(currentSunday, true)}
                className="px-4 py-2.5 text-xs font-semibold text-[#0F172A] bg-[#F1F5F9] rounded-lg hover:bg-[#E2E8F0]"
              >
                S’entraîner sur ce sujet
              </button>

              {!currentCompleted && !currentDeclined && (
                <button
                  type="button"
                  onClick={() => setConfirmDecline(true)}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#64748B] hover:text-rose-700"
                >
                  <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Décliner</span>
                </button>
              )}
            </>
          )}
        </div>

        {confirmDecline && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-rose-900">
              Attention : ne pas participer dimanche vous fera obtenir 0 pt, perdre{' '}
              <strong>{currentSunday.penaltyPoints} pts</strong> au classement et risquer un déclassement.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmDecline(false)}
                className="px-3 py-1.5 text-xs font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeclineSundayContest(currentSunday.id);
                  setConfirmDecline(false);
                  setStatusMsg(
                    `Invitation refusée pour ${currentSunday.sundayLabel}. Vous pourrez toujours revenir participer dimanche pour éviter la pénalité.`
                  );
                }}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-700 rounded-lg hover:bg-rose-800"
              >
                Confirmer le refus
              </button>
            </div>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          {/* Next week preview */}
          <article className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-2">
            <p className="text-xs font-semibold text-[#64748B]">
              Dimanche prochain
            </p>
            <h3 className="font-display text-lg font-semibold text-[#0F172A]">
              {nextSunday.title}
            </h3>
            <p className="text-xs text-[#475569]">
              {nextSunday.sundayLabel} · {nextSunday.topicHighlight}
            </p>
          </article>

          {/* Recent Sundays history */}
          <div className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-4">
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Dimanches précédents
            </h3>
            <div className="divide-y divide-[#F1F5F9]">
              {pastSundays.map((past) => {
                const record = weeklyLedger.completed[past.id];
                const penalized = weeklyLedger.penalizedIds.includes(past.id);
                const isSelected = selectedContest.id === past.id;
                return (
                  <div
                    key={past.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#0F172A] truncate">{past.title}</p>
                      <p className="text-xs text-[#64748B]">{past.sundayLabel}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {record ? (
                        <span className="text-xs font-semibold text-emerald-700 font-mono">
                          {record.scoreOutOf20.toFixed(1)}/20 (+{record.xpEarned} XP)
                        </span>
                      ) : penalized ? (
                        <span className="text-xs font-semibold text-rose-700 font-mono">
                          Absent (-{past.penaltyPoints} pts)
                        </span>
                      ) : (
                        <span className="text-xs text-[#64748B]">Avant inscription</span>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedContest(past)}
                        className={`text-xs font-medium ${
                          isSelected ? 'text-[#1D4ED8] underline' : 'text-[#475569] hover:text-[#0F172A]'
                        }`}
                      >
                        Classement
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Live Sunday podium */}
        <aside className="lg:col-span-5 bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E2E6ED] pb-3">
            <Trophy className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Podium · {selectedContest.sundayLabel}
            </h3>
          </div>

          {!isAuthenticated ? (
            <div className="py-6 text-center space-y-3">
              <p className="text-sm text-[#475569]">
                Connectez-vous pour enregistrer votre score officiel du dimanche et apparaître au classement.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF]"
              >
                Se connecter
              </button>
            </div>
          ) : !isOnline ? (
            <p className="py-6 text-center text-xs text-[#92400E]">
              Mode hors ligne : reconnecte internet pour voir le classement.
            </p>
          ) : loadingEntries ? (
            <p className="py-6 text-center text-xs text-[#64748B]">Chargement des résultats…</p>
          ) : entries.length === 0 ? (
            <p className="py-6 text-center text-sm text-[#64748B]">
              {selectedContest.status === 'upcoming'
                ? 'Les copies s’ouvriront dimanche dès 00h00. Acceptez l’invitation pour être prêt.'
                : 'Aucune copie enregistrée pour ce dimanche pour le moment.'}
            </p>
          ) : (
            <div className="divide-y divide-[#F1F5F9]">
              {entries.map((entry, idx) => (
                <div
                  key={entry.userId}
                  className="py-3 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs text-[#64748B] w-5 tabular-nums">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium text-[#0F172A] truncate">{entry.displayName}</p>
                      <p className="text-xs text-[#64748B]">
                        {entry.gradeLevel} · {formatDuration(entry.timeSec)}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono font-semibold text-[#0F172A] tabular-nums shrink-0">
                    {entry.scoreOutOf20.toFixed(1)}/20
                  </span>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
