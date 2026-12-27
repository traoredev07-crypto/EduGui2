import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, RotateCcw, Timer, XCircle } from 'lucide-react';
import type { GradeFilter, Lesson, QuizQuestion, SubjectFilterId } from '../types';
import { QUIZ_QUESTIONS } from '../data/quizzes';
import { LESSONS } from '../data/lessons';
import { SUBJECTS, SUBJECT_MAP, getSubjectLabel } from '../data/subjects';
import {
  calculateQuizXp,
  calculateScoreOutOf20,
  formatDuration,
  formatMention,
  getLessonLockState,
  getQuizQuestionsForLesson,
  PASS_SCORE_THRESHOLD,
  selectQuizQuestions,
} from '../utils/learning';

interface QuizViewProps {
  initialSubject: SubjectFilterId;
  lesson?: Lesson | null;
  passedLessonQuizIds?: string[];
  onOpenLesson?: (lesson: Lesson) => void;
  onClearLessonQuiz?: () => void;
  onFinishQuiz: (summary: {
    subjectId: SubjectFilterId;
    lessonId?: string;
    correctCount: number;
    totalQuestions: number;
    scoreOutOf20: number;
    xpEarned: number;
    timeSec: number;
    wrongQuestionIds: string[];
    resolvedQuestionIds: string[];
  }) => void;
}

interface AnswerRecord {
  question: QuizQuestion;
  chosenIndex: number;
  isCorrect: boolean;
}

export function QuizView({
  initialSubject,
  lesson = null,
  passedLessonQuizIds = [],
  onOpenLesson,
  onClearLessonQuiz,
  onFinishQuiz,
}: QuizViewProps) {
  const [subjectId, setSubjectId] = useState<SubjectFilterId>(
    lesson ? lesson.subjectId : initialSubject
  );
  const [gradeLevel, setGradeLevel] = useState<GradeFilter>(
    lesson ? lesson.gradeLevel : 'all'
  );
  const [questionCount, setQuestionCount] = useState<number>(5);

  const initialLessonQuestions = lesson ? getQuizQuestionsForLesson(QUIZ_QUESTIONS, lesson) : [];
  const [phase, setPhase] = useState<'setup' | 'running' | 'result'>(
    lesson && initialLessonQuestions.length > 0 ? 'running' : 'setup'
  );
  const [questions, setQuestions] = useState<QuizQuestion[]>(initialLessonQuestions);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [records, setRecords] = useState<AnswerRecord[]>([]);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [lastXpEarned, setLastXpEarned] = useState(0);

  const matchingPoolCount = useMemo(() => {
    return QUIZ_QUESTIONS.filter((q) => {
      if (subjectId !== 'mix' && q.subjectId !== subjectId) return false;
      if (gradeLevel !== 'all' && q.gradeLevel !== gradeLevel) return false;
      return true;
    }).length;
  }, [subjectId, gradeLevel]);

  useEffect(() => {
    if (phase !== 'running') return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  const startQuiz = () => {
    const selected = lesson
      ? getQuizQuestionsForLesson(QUIZ_QUESTIONS, lesson)
      : selectQuizQuestions(QUIZ_QUESTIONS, subjectId, gradeLevel, questionCount);
    setQuestions(selected);
    setCurrentIdx(0);
    setSelectedChoice(null);
    setRecords([]);
    setCurrentStreak(0);
    setBestStreak(0);
    setElapsedSec(0);
    setPhase('running');
  };

  const handleChoose = (idx: number) => {
    if (selectedChoice !== null) return;
    const q = questions[currentIdx];
    const isCorrect = idx === q.correctIndex;
    setSelectedChoice(idx);
    const nextStreak = isCorrect ? currentStreak + 1 : 0;
    setCurrentStreak(nextStreak);
    if (nextStreak > bestStreak) setBestStreak(nextStreak);
    setRecords((prev) => [...prev, { question: q, chosenIndex: idx, isCorrect }]);
  };

  const handleNext = () => {
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((prev) => prev + 1);
      setSelectedChoice(null);
      return;
    }
    const correctCount = records.filter((r) => r.isCorrect).length;
    const wrongQuestionIds = records.filter((r) => !r.isCorrect).map((r) => r.question.id);
    const resolvedQuestionIds = records.filter((r) => r.isCorrect).map((r) => r.question.id);
    const scoreOutOf20 = calculateScoreOutOf20(correctCount, questions.length);
    const xpEarned = calculateQuizXp(correctCount, questions.length, bestStreak);
    setLastXpEarned(xpEarned);
    setPhase('result');
    onFinishQuiz({
      subjectId,
      lessonId: lesson?.id,
      correctCount,
      totalQuestions: questions.length,
      scoreOutOf20,
      xpEarned,
      timeSec: elapsedSec,
      wrongQuestionIds,
      resolvedQuestionIds,
    });
  };

  const lessonLockPreview = useMemo(() => {
    if (!lesson) return null;
    return getLessonLockState(lesson, LESSONS, passedLessonQuizIds);
  }, [lesson, passedLessonQuizIds]);

  if (phase === 'running' && questions[currentIdx]) {
    const q = questions[currentIdx];
    const subject = SUBJECT_MAP[q.subjectId];
    const progressPct = ((currentIdx + (selectedChoice !== null ? 1 : 0)) / questions.length) * 100;

    return (
      <div className="max-w-3xl mx-auto space-y-6">
        {lesson && onOpenLesson && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
            <button
              type="button"
              onClick={() => onOpenLesson(lesson)}
              className="inline-flex items-center gap-1.5 font-medium hover:text-[#0F172A] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Retour à la fiche : {lesson.title}</span>
            </button>
            <span className="font-medium text-[#1D4ED8]">
              Leçon {lessonLockPreview?.lessonNumber}/{lessonLockPreview?.totalInTrack} · Objectif ≥ {PASS_SCORE_THRESHOLD}/20
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-4 text-sm">
          <span className="font-mono text-[#475569] tabular-nums">
            Question {currentIdx + 1} / {questions.length}
          </span>
          <div className="flex items-center gap-4">
            {currentStreak >= 2 && (
              <span className="text-xs font-semibold text-amber-700 tabular-nums">
                Série : {currentStreak}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 font-mono text-[#0F172A] tabular-nums">
              <Timer className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
              {formatDuration(elapsedSec)}
            </span>
          </div>
        </div>

        <div className="h-1.5 w-full bg-[#E2E8F0] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#1D4ED8] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="text-xs text-[#64748B]">
            <span style={{ color: subject.accentHex }} className="font-semibold">
              {subject.name}
            </span>
            {' · '}
            {q.gradeLevel}
            {' · '}
            {q.difficulty}
          </div>

          <h2 className="font-display text-2xl font-semibold text-[#0F172A] leading-snug">
            {q.question}
          </h2>

          <div className="space-y-3">
            {q.choices.map((choice, idx) => {
              const isSelected = selectedChoice === idx;
              const isRight = idx === q.correctIndex;
              let classes =
                'bg-[#F8FAFC] border-[#E2E6ED] text-[#0F172A] hover:border-[#1D4ED8]';
              if (selectedChoice !== null) {
                if (isRight) {
                  classes = 'bg-emerald-50 border-emerald-500 text-emerald-900';
                } else if (isSelected) {
                  classes = 'bg-rose-50 border-rose-500 text-rose-900';
                } else {
                  classes = 'bg-white border-[#E2E6ED] text-[#64748B] opacity-70';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={selectedChoice !== null}
                  onClick={() => handleChoose(idx)}
                  className={`w-full text-left flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border text-sm font-medium transition-colors ${classes}`}
                >
                  <span>
                    <span className="font-mono text-xs mr-2 opacity-70">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    {choice}
                  </span>
                  {selectedChoice !== null && isRight && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-label="Bonne réponse" />
                  )}
                  {selectedChoice !== null && isSelected && !isRight && (
                    <XCircle className="w-4 h-4 text-rose-700 shrink-0" aria-label="Mauvaise réponse" />
                  )}
                </button>
              );
            })}
          </div>

          {selectedChoice !== null && (
            <div className="space-y-4 pt-2 border-t border-[#E2E6ED]">
              <p className="text-sm text-[#334155] leading-relaxed">
                <span className="font-semibold text-[#0F172A]">Explication : </span>
                {q.explanation}
              </p>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
                >
                  <span>
                    {currentIdx + 1 < questions.length ? 'Question suivante' : 'Voir mon résultat'}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    );
  }

  if (phase === 'result') {
    const correctCount = records.filter((r) => r.isCorrect).length;
    const scoreOutOf20 = calculateScoreOutOf20(correctCount, questions.length);
    const passed = scoreOutOf20 >= PASS_SCORE_THRESHOLD;
    const postResultLock = lesson
      ? getLessonLockState(
          lesson,
          LESSONS,
          passed ? [...passedLessonQuizIds, lesson.id] : passedLessonQuizIds
        )
      : null;

    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <section className="bg-white border border-[#E2E6ED] rounded-2xl p-8 text-center space-y-5">
          <p className="text-xs font-medium text-[#64748B]">
            {lesson
              ? `Bilan du quiz · Leçon ${postResultLock?.lessonNumber} : ${lesson.title}`
              : `Bilan du quiz · ${getSubjectLabel(subjectId)}`}
          </p>
          <p className="font-mono text-5xl font-semibold text-[#0F172A] tabular-nums">
            {scoreOutOf20.toFixed(1)}
            <span className="text-2xl text-[#64748B] font-normal">/20</span>
          </p>
          <p className="font-display text-xl text-[#1D4ED8]">{formatMention(scoreOutOf20)}</p>

          {lesson && postResultLock && (
            <div
              className={`max-w-lg mx-auto rounded-xl p-4 border text-sm ${
                passed
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-amber-50 border-amber-200 text-amber-950'
              }`}
            >
              {passed ? (
                postResultLock.nextLesson ? (
                  <p>
                    Bravo ! La leçon suivante est débloquée :{' '}
                    <span className="font-semibold">{postResultLock.nextLesson.title}</span>.
                  </p>
                ) : (
                  <p>
                    Bravo ! Tu as validé toutes les leçons de {getSubjectLabel(lesson.subjectId)} en{' '}
                    {lesson.gradeLevel} année.
                  </p>
                )
              ) : (
                <p>
                  Il faut au moins {PASS_SCORE_THRESHOLD}/20 pour débloquer la suite. Relis la fiche puis réessaie !
                </p>
              )}
            </div>
          )}

          <div className="grid grid-cols-3 gap-4 max-w-md mx-auto pt-4 border-t border-[#E2E6ED] text-center">
            <div>
              <p className="text-xs text-[#64748B]">Réussite</p>
              <p className="font-mono text-lg font-semibold text-[#0F172A] tabular-nums">
                {correctCount}/{questions.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Temps</p>
              <p className="font-mono text-lg font-semibold text-[#0F172A] tabular-nums">
                {formatDuration(elapsedSec)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#64748B]">Gains</p>
              <p className="font-mono text-lg font-semibold text-emerald-700 tabular-nums">
                +{lastXpEarned} XP
              </p>
            </div>
          </div>

          <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
            {lesson && postResultLock && passed && postResultLock.nextLesson && onOpenLesson && (
              <button
                type="button"
                onClick={() => onOpenLesson(postResultLock.nextLesson!)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap"
              >
                <span>Ouvrir la leçon suivante</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}

            {lesson && onOpenLesson && (!passed || !postResultLock?.nextLesson) && (
              <button
                type="button"
                onClick={() => onOpenLesson(lesson)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#0F172A] bg-[#F1F5F9] rounded-lg hover:bg-[#E2E8F0] transition-colors whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>{passed ? 'Retour à la fiche' : 'Relire la leçon'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={startQuiz}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Recommencer</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClearLessonQuiz?.();
                setPhase('setup');
              }}
              className="px-5 py-2.5 text-sm font-medium text-[#0F172A] bg-[#F1F5F9] rounded-lg hover:bg-[#E2E8F0] transition-colors whitespace-nowrap"
            >
              Configurer un autre quiz
            </button>
          </div>
        </section>

        <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-4">
          <h3 className="font-display text-lg font-semibold text-[#0F172A]">
            Correction détaillée
          </h3>
          <div className="divide-y divide-[#F1F5F9]">
            {records.map((rec, i) => (
              <div key={rec.question.id} className="py-4 space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium text-[#0F172A]">
                    {i + 1}. {rec.question.question}
                  </p>
                  {rec.isCorrect ? (
                    <span className="text-xs font-semibold text-emerald-700 shrink-0">Correct</span>
                  ) : (
                    <span className="text-xs font-semibold text-rose-700 shrink-0">À revoir</span>
                  )}
                </div>
                <p className="text-xs text-[#475569]">
                  Réponse attendue :{' '}
                  <span className="font-semibold text-[#0F172A]">
                    {rec.question.choices[rec.question.correctIndex]}
                  </span>
                </p>
                <p className="text-xs text-[#64748B]">{rec.question.explanation}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="@container max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl @[640px]:text-3xl font-semibold text-[#0F172A]">
          Quiz chronométrés
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Choisissez une matière ou un mix général. Chaque bonne réponse rapporte +15 XP et un bonus de série.
        </p>
      </div>

      <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-6">
        <div className="space-y-2.5">
          <label className="text-sm font-semibold text-[#0F172A] block">Matière</label>
          <div className="grid grid-cols-2 @[640px]:grid-cols-5 gap-2">
            <button
              type="button"
              onClick={() => setSubjectId('mix')}
              className={`px-3 py-2.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                subjectId === 'mix'
                  ? 'bg-[#0F172A] border-[#0F172A] text-white'
                  : 'bg-[#F8FAFC] border-[#E2E6ED] text-[#334155] hover:border-slate-400'
              }`}
            >
              Mix (9 matières)
            </button>
            {SUBJECTS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSubjectId(s.id)}
                className={`px-3 py-2.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  subjectId === s.id
                    ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                    : 'bg-[#F8FAFC] border-[#E2E6ED] text-[#334155] hover:border-[#1D4ED8]'
                }`}
              >
                {s.shortName}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 @[640px]:grid-cols-2 gap-6">
          <div className="space-y-2.5">
            <label className="text-sm font-semibold text-[#0F172A] block">Niveau</label>
            <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg">
              {(['all', '7e', '8e', '9e', '10e'] as GradeFilter[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGradeLevel(g)}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    gradeLevel === g
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {g === 'all' ? 'Tous' : g}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <label className="text-sm font-semibold text-[#0F172A] block">Nombre de questions</label>
            <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg">
              {[5, 10, 15, 20].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setQuestionCount(n)}
                  className={`flex-1 py-1.5 text-xs font-mono font-medium rounded-md transition-colors tabular-nums ${
                    questionCount === n
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-[#E2E6ED] flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-[#64748B]">
            {matchingPoolCount} questions disponibles pour ce filtre · Note sur 20 · Bonus sans-faute : +40 XP
          </p>
          <button
            type="button"
            onClick={startQuiz}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
          >
            <span>Démarrer le quiz</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
