import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  Printer,
  Search,
  Zap,
} from 'lucide-react';
import type { GradeFilter, GradeLevel, Lesson, SubjectFilterId } from '../types';
import { LESSONS } from '../data/lessons';
import { SUBJECTS, SUBJECT_MAP } from '../data/subjects';
import { sanitizeSearchQuery } from '../utils/inputSanitizer';
import {
  getLessonLockState,
  getOrderedLessonsForTrack,
  getQuizQuestionsForLesson,
  PASS_SCORE_THRESHOLD,
} from '../utils/learning';
import { QUIZ_QUESTIONS } from '../data/quizzes';

const LESSONS_PAGE_SIZE = 18;

interface LessonsViewProps {
  initialSubject: SubjectFilterId;
  initialLessonId?: string | null;
  masteredLessonIds: string[];
  passedLessonQuizIds?: string[];
  defaultGradeLevel?: GradeLevel;
  onToggleMastered: (lesson: Lesson) => void;
  onStartQuiz: (subjectId: SubjectFilterId) => void;
  onStartLessonQuiz?: (lesson: Lesson) => void;
  onOpenInStudio?: (lesson: Lesson) => void;
}

export function LessonsView({
  initialSubject,
  initialLessonId = null,
  masteredLessonIds,
  passedLessonQuizIds = [],
  onToggleMastered,
  onStartQuiz,
  onStartLessonQuiz,
  onOpenInStudio,
}: LessonsViewProps) {
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilterId>(initialSubject);
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');
  const [queryText, setQueryText] = useState('');
  const [page, setPage] = useState(1);
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(initialLessonId);
  const [lockNotice, setLockNotice] = useState<string>('');

  useEffect(() => {
    setSubjectFilter(initialSubject);
    setSelectedLessonId(initialLessonId || null);
    setLockNotice('');
    setPage(1);
  }, [initialSubject, initialLessonId]);

  useEffect(() => {
    if (selectedLessonId) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [selectedLessonId]);

  const filteredLessons = useMemo(() => {
    const q = sanitizeSearchQuery(queryText).query.trim().toLowerCase();
    return LESSONS.filter((lesson) => {
      if (subjectFilter !== 'mix' && lesson.subjectId !== subjectFilter) return false;
      if (gradeFilter !== 'all' && lesson.gradeLevel !== gradeFilter) return false;
      if (
        q &&
        !lesson.title.toLowerCase().includes(q) &&
        !lesson.summary.toLowerCase().includes(q) &&
        !SUBJECT_MAP[lesson.subjectId].name.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [subjectFilter, gradeFilter, queryText]);

  const totalPages = Math.max(1, Math.ceil(filteredLessons.length / LESSONS_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedLessons = useMemo(() => {
    const start = (safePage - 1) * LESSONS_PAGE_SIZE;
    return filteredLessons.slice(start, start + LESSONS_PAGE_SIZE);
  }, [filteredLessons, safePage]);

  const getFirstUnlockedInTrack = (lesson: Lesson): Lesson => {
    const track = getOrderedLessonsForTrack(LESSONS, lesson.gradeLevel, lesson.subjectId);
    const passedSet = new Set(passedLessonQuizIds);
    const nextToPass = track.find((item, index) => {
      const prev = index > 0 ? track[index - 1] : null;
      const unlocked = !prev || passedSet.has(prev.id);
      return unlocked && !passedSet.has(item.id);
    });
    return nextToPass || track[0] || lesson;
  };

  const handleOpenLessonCard = (lesson: Lesson) => {
    const lock = getLessonLockState(lesson, LESSONS, passedLessonQuizIds);
    if (!lock.unlocked) {
      const target = getFirstUnlockedInTrack(lesson);
      const targetLock = getLessonLockState(target, LESSONS, passedLessonQuizIds);
      setLockNotice(
        `« ${lesson.title} » (Leçon ${lock.lessonNumber}) est verrouillée. Réussis d’abord le quiz de la leçon ${targetLock.lessonNumber} (≥ ${PASS_SCORE_THRESHOLD}/20).`
      );
      return;
    }
    setLockNotice('');
    setSelectedLessonId(lesson.id);
  };

  const activeLesson = selectedLessonId
    ? LESSONS.find((l) => l.id === selectedLessonId) || null
    : null;

  if (activeLesson) {
    const subject = SUBJECT_MAP[activeLesson.subjectId];
    const isMastered = masteredLessonIds.includes(activeLesson.id);
    const lock = getLessonLockState(activeLesson, LESSONS, passedLessonQuizIds);
    const lessonQuizCount = getQuizQuestionsForLesson(QUIZ_QUESTIONS, activeLesson).length;

    if (!lock.unlocked) {
      const requiredLesson = getFirstUnlockedInTrack(activeLesson);
      const requiredLock = getLessonLockState(requiredLesson, LESSONS, passedLessonQuizIds);
      return (
        <div className="max-w-3xl mx-auto space-y-6 animate-page-enter">
          <button
            type="button"
            onClick={() => setSelectedLessonId(null)}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Retour aux fiches de cours</span>
          </button>

          <section className="bg-white border border-[#E2E6ED] rounded-2xl p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto">
              <Lock className="w-5 h-5 text-amber-700" aria-hidden="true" />
            </div>
            <p className="text-xs font-semibold text-[#64748B]">
              {subject.name} · {activeLesson.gradeLevel} année · Leçon {lock.lessonNumber}/{lock.totalInTrack}
            </p>
            <h1 className="font-display text-2xl font-semibold text-[#0F172A]">
              Leçon verrouillée
            </h1>
            <p className="text-sm text-[#475569] max-w-lg mx-auto leading-relaxed">
              Pour débloquer « {activeLesson.title} », réussis d’abord le quiz de la leçon {requiredLock.lessonNumber} avec une note d’au moins {PASS_SCORE_THRESHOLD}/20.
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setSelectedLessonId(requiredLesson.id)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors"
              >
                <span>Ouvrir la leçon {requiredLock.lessonNumber} : {requiredLesson.title}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedLessonId(null)}
                className="px-4 py-2.5 text-sm font-medium text-[#0F172A] bg-[#F1F5F9] rounded-lg hover:bg-[#E2E8F0] transition-colors"
              >
                Voir toutes les leçons
              </button>
            </div>
          </section>
        </div>
      );
    }

    return (
      <div className="max-w-4xl mx-auto space-y-6 animate-page-enter">
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <button
            type="button"
            onClick={() => setSelectedLessonId(null)}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#475569] hover:text-[#0F172A] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Retour aux fiches de cours</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] transition-colors"
          >
            <Printer className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
            <span>Imprimer / PDF</span>
          </button>
        </div>

        <article className="bg-white border border-[#E2E6ED] rounded-2xl p-6 sm:p-10 space-y-8">
          <header className="space-y-3 border-b border-[#E2E6ED] pb-6">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
              <span style={{ color: subject.accentHex }} className="font-semibold">
                {subject.name}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeLesson.gradeLevel} année</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#0F172A]">
                Leçon {lock.lessonNumber}/{lock.totalInTrack}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeLesson.durationMin} min de lecture</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">+{activeLesson.xpReward} XP</span>
            </div>
            <h1 className="font-display text-3xl font-semibold text-[#0F172A] leading-tight">
              {activeLesson.title}
            </h1>
            <p className="text-[15px] text-[#475569] leading-relaxed">{activeLesson.summary}</p>
          </header>

          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-[#0F172A]">Objectifs de la fiche</h2>
            <ul className="space-y-1.5 text-sm text-[#475569] list-disc list-inside">
              {activeLesson.objectives.map((obj, idx) => (
                <li key={idx}>{obj}</li>
              ))}
            </ul>
          </section>

          <div className="space-y-6">
            {activeLesson.sections.map((section, idx) => (
              <section key={idx} className="space-y-3">
                <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                  {idx + 1}. {section.heading}
                </h2>
                <p className="text-[15px] text-[#334155] leading-7">{section.body}</p>
                {section.formula && (
                  <div className="bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg px-5 py-3.5 font-mono text-sm text-[#0F172A] overflow-x-auto">
                    {section.formula}
                  </div>
                )}
                {section.example && (
                  <p className="text-sm text-[#475569] bg-[#F1F5F9]/70 rounded-lg px-4 py-3 leading-relaxed">
                    <span className="font-semibold text-[#0F172A]">Exemple : </span>
                    {section.example}
                  </p>
                )}
              </section>
            ))}
          </div>

          <section className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl p-5">
            <p className="text-xs font-semibold text-[#1E40AF] mb-1">À retenir absolument</p>
            <p className="text-sm text-[#1E3A8A] leading-relaxed">{activeLesson.keyTakeaway}</p>
          </section>

          {activeLesson.sources && activeLesson.sources.length > 0 && (
            <div className="text-xs text-[#64748B] border-t border-[#F1F5F9] pt-4">
              <span className="font-semibold text-[#0F172A]">Sources : </span>
              {activeLesson.sources.join(' · ')}
            </div>
          )}

          {/* Progression & quiz unlock block */}
          <section
            className={`rounded-xl p-5 border space-y-4 no-print ${
              lock.isPassed
                ? 'bg-emerald-50/70 border-emerald-200'
                : 'bg-[#F8FAFC] border-[#E2E6ED]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#0F172A] flex items-center gap-2">
                  {lock.isPassed ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                      <span>Quiz de cette leçon réussi</span>
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                      <span>Valider la leçon par le quiz ({lessonQuizCount} questions)</span>
                    </>
                  )}
                </p>
                <p className="text-xs text-[#475569]">
                  {lock.isPassed
                    ? lock.nextLesson
                      ? `La leçon suivante (« ${lock.nextLesson.title} ») est débloquée.`
                      : `Tu as validé toutes les leçons de ${subject.shortName} en ${activeLesson.gradeLevel} année !`
                    : lock.nextLesson
                    ? `Obtiens au moins ${PASS_SCORE_THRESHOLD}/20 au quiz pour débloquer « ${lock.nextLesson.title} ».`
                    : `Obtiens au moins ${PASS_SCORE_THRESHOLD}/20 pour valider la dernière leçon de ce niveau.`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onStartLessonQuiz
                      ? onStartLessonQuiz(activeLesson)
                      : onStartQuiz(activeLesson.subjectId)
                  }
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap"
                >
                  <Zap className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {lock.isPassed ? 'Refaire le quiz de la leçon' : 'Passer le quiz de la leçon'}
                  </span>
                </button>

                {lock.nextLesson && lock.isPassed && (
                  <button
                    type="button"
                    onClick={() => setSelectedLessonId(lock.nextLesson!.id)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-emerald-900 bg-white border border-emerald-300 rounded-lg hover:bg-emerald-100/70 transition-colors whitespace-nowrap"
                  >
                    <span>Leçon suivante</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </section>

          <div className="pt-2 border-t border-[#E2E6ED] flex flex-wrap items-center justify-between gap-3 no-print">
            <button
              type="button"
              onClick={() => onToggleMastered(activeLesson)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors duration-100 whitespace-nowrap ${
                isMastered
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                  : 'bg-[#F1F5F9] text-[#0F172A] hover:bg-[#E2E8F0]'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>
                {isMastered
                  ? 'Fiche lue & maîtrisée'
                  : `Marquer comme lue (+${activeLesson.xpReward} XP)`}
              </span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {onOpenInStudio && (
                <button
                  type="button"
                  onClick={() => onOpenInStudio(activeLesson)}
                  className="px-4 py-2 text-xs font-medium text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg hover:bg-[#DBEAFE] transition-colors whitespace-nowrap"
                >
                  Ouvrir dans Studio IA
                </button>
              )}
              <button
                type="button"
                onClick={() => onStartQuiz(activeLesson.subjectId)}
                className="px-4 py-2 text-xs font-medium text-[#0F172A] bg-[#F1F5F9] rounded-lg hover:bg-[#E2E8F0] transition-colors whitespace-nowrap"
              >
                Quiz général de {subject.shortName}
              </button>
            </div>
          </div>
        </article>
      </div>
    );
  }

  return (
    <div className="@container space-y-6">
      <div className="flex flex-col @[640px]:flex-row @[640px]:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl @[640px]:text-3xl font-semibold text-[#0F172A]">
            Fiches de cours · Programme guinéen
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            {filteredLessons.length} fiches progressives (7e à 10e année BEPC) · {passedLessonQuizIds.length}/{LESSONS.length} quiz de leçon réussis
          </p>
        </div>

        <div className="relative w-full @[640px]:w-72">
          <Search
            className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="lesson-search" className="sr-only">
            Rechercher une fiche de cours
          </label>
          <input
            id="lesson-search"
            type="search"
            maxLength={80}
            value={queryText}
            onChange={(e) => {
              const sanitized = sanitizeSearchQuery(e.target.value);
              setQueryText(sanitized.blocked ? '' : sanitized.query);
              setPage(1);
            }}
            placeholder="Rechercher un chapitre..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E2E6ED] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
          />
        </div>
      </div>

      {lockNotice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-950"
        >
          <span className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
            <span>{lockNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setLockNotice('')}
            className="text-xs font-semibold text-amber-900 underline shrink-0"
          >
            Fermer
          </button>
        </div>
      )}

      {/* Interactive Filters */}
      <div className="flex flex-col @[900px]:flex-row @[900px]:items-center justify-between gap-3.5 pb-4 border-b border-[#E2E6ED]">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setSubjectFilter('mix');
              setPage(1);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subjectFilter === 'mix'
                ? 'bg-[#0F172A] text-white'
                : 'bg-white border border-[#E2E6ED] text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Toutes matières
          </button>
          {SUBJECTS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setSubjectFilter(s.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                subjectFilter === s.id
                  ? 'bg-[#1D4ED8] text-white'
                  : 'bg-white border border-[#E2E6ED] text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {s.shortName}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#E2E8F0]/70 rounded-lg self-start shrink-0">
          {(['all', '7e', '8e', '9e', '10e'] as GradeFilter[]).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => {
                setGradeFilter(level);
                setPage(1);
              }}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                gradeFilter === level
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {level === 'all' ? 'Tous' : level}
            </button>
          ))}
        </div>
      </div>

      {filteredLessons.length === 0 ? (
        <div className="bg-white border border-[#E2E6ED] rounded-xl p-10 text-center">
          <p className="text-sm text-[#475569]">
            Aucune fiche ne correspond à votre recherche actuelle.
          </p>
          <button
            type="button"
            onClick={() => {
              setSubjectFilter('mix');
              setGradeFilter('all');
              setQueryText('');
            }}
            className="mt-4 px-4 py-2 text-xs font-medium text-[#1D4ED8] hover:underline"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 @[640px]:grid-cols-2 @[960px]:grid-cols-3 gap-4">
            {paginatedLessons.map((lesson) => {
              const subject = SUBJECT_MAP[lesson.subjectId];
              const mastered = masteredLessonIds.includes(lesson.id);
              const lock = getLessonLockState(lesson, LESSONS, passedLessonQuizIds);
              const isLocked = !lock.unlocked;
              const unlockTarget = isLocked ? getFirstUnlockedInTrack(lesson) : null;
              const unlockTargetNum = unlockTarget
                ? getLessonLockState(unlockTarget, LESSONS, passedLessonQuizIds).lessonNumber
                : lock.lessonNumber - 1;

              return (
                <article
                  key={lesson.id}
                  className={`flex flex-col justify-between rounded-xl p-6 border transition-colors ${
                    isLocked
                      ? 'bg-[#F8FAFC] border-[#E2E6ED] text-[#64748B]'
                      : 'bg-white border-[#E2E6ED] hover:border-[#1D4ED8]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
                      <span>
                        <span style={{ color: subject.accentHex }} className="font-medium">
                          {subject.shortName}
                        </span>
                        {' · '}
                        {lesson.gradeLevel}
                        {' · '}
                        Leçon {lock.lessonNumber}/{lock.totalInTrack}
                      </span>
                      {lock.isPassed ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Quiz réussi
                        </span>
                      ) : isLocked ? (
                        <span className="inline-flex items-center gap-1 text-[#64748B] font-medium whitespace-nowrap">
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                          Verrouillée
                        </span>
                      ) : mastered ? (
                        <span className="inline-flex items-center gap-1 text-[#1D4ED8] font-medium whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Lue
                        </span>
                      ) : (
                        <span className="whitespace-nowrap">{lesson.durationMin} min</span>
                      )}
                    </div>
                    <h2
                      className={`mt-2.5 font-display text-lg font-semibold leading-snug ${
                        isLocked ? 'text-[#475569]' : 'text-[#0F172A]'
                      }`}
                    >
                      {lesson.title}
                    </h2>
                    <p className="mt-2 text-sm text-[#475569] leading-relaxed">{lesson.summary}</p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                    {isLocked ? (
                      <>
                        <span className="text-xs text-[#64748B]">
                          Quiz leçon {lock.lessonNumber - 1} requis (≥ {PASS_SCORE_THRESHOLD}/20)
                        </span>
                        {unlockTarget && (
                          <button
                            type="button"
                            onClick={() => handleOpenLessonCard(unlockTarget)}
                            className="text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap shrink-0"
                          >
                            Aller à la leçon {unlockTargetNum} →
                          </button>
                        )}
                      </>
                    ) : (
                      <>
                        <span className="font-mono text-xs text-[#64748B] tabular-nums">
                          +{lesson.xpReward} XP
                        </span>
                        <button
                          type="button"
                          onClick={() => handleOpenLessonCard(lesson)}
                          className="text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap"
                        >
                          Lire la fiche →
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-4 pt-2 border-t border-[#E2E6ED] text-xs text-[#475569]">
              <span>
                Page {safePage} sur {totalPages} ({filteredLessons.length} fiches)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E2E6ED] bg-white disabled:opacity-40 hover:bg-[#F8FAFC]"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Précédent</span>
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E2E6ED] bg-white disabled:opacity-40 hover:bg-[#F8FAFC]"
                >
                  <span>Suivant</span>
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
