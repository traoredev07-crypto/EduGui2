import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Layers,
  Lock,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import type {
  Flashcard,
  GradeFilter,
  GradeLevel,
  SubjectId,
  UserProgress,
} from '../types';
import { SUBJECT_MAP, SUBJECTS } from '../data/subjects';
import { LESSONS } from '../data/lessons';
import { EXERCISES } from '../data/exercises';
import { QUIZ_QUESTIONS } from '../data/quizzes';
import {
  GRADE_LABELS,
  GRADE_LEVELS,
  getLessonLockState,
  PASS_SCORE_THRESHOLD,
} from '../utils/learning';
import { getOverdueFlashcards } from '../utils/spacedRepetition';
import type { FlashcardSrsState } from '../types';

interface SubjectDetailViewProps {
  subjectId: SubjectId;
  gradeLevel: GradeLevel;
  progress: UserProgress;
  allFlashcards: Flashcard[];
  srsMap: Record<string, FlashcardSrsState>;
  onBack: () => void;
  onSelectSubject: (subjectId: SubjectId) => void;
  onOpenLesson: (subjectId: SubjectId, lessonId: string) => void;
  onOpenExercises: (subjectId: SubjectId, exerciseId?: string) => void;
  onOpenQuiz: (subjectId: SubjectId) => void;
  onOpenRevisions: (subjectId: SubjectId) => void;
  onOpenStudio: () => void;
  onOpenAnnales: () => void;
}

type DetailTab = 'explications' | 'exercices' | 'flashcards';

export function SubjectDetailView({
  subjectId,
  gradeLevel,
  progress,
  allFlashcards,
  srsMap,
  onBack,
  onSelectSubject,
  onOpenLesson,
  onOpenExercises,
  onOpenQuiz,
  onOpenRevisions,
  onOpenStudio,
  onOpenAnnales,
}: SubjectDetailViewProps) {
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>(gradeLevel);
  const [activeTab, setActiveTab] = useState<DetailTab>('explications');
  const [imgFailed, setImgFailed] = useState(false);

  const subject = SUBJECT_MAP[subjectId] || SUBJECTS[0];

  useEffect(() => {
    setGradeFilter(gradeLevel);
    setActiveTab('explications');
    setImgFailed(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [subjectId, gradeLevel]);

  const subjectLessons = useMemo(
    () =>
      LESSONS.filter(
        (l) => l.subjectId === subjectId && (gradeFilter === 'all' || l.gradeLevel === gradeFilter)
      ),
    [subjectId, gradeFilter]
  );

  const allSubjectLessons = useMemo(
    () => LESSONS.filter((l) => l.subjectId === subjectId),
    [subjectId]
  );

  const masteredLessonCount = useMemo(
    () => allSubjectLessons.filter((l) => progress.masteredLessonIds.includes(l.id)).length,
    [allSubjectLessons, progress.masteredLessonIds]
  );

  const subjectExercises = useMemo(
    () =>
      EXERCISES.filter(
        (e) => e.subjectId === subjectId && (gradeFilter === 'all' || e.gradeLevel === gradeFilter)
      ),
    [subjectId, gradeFilter]
  );

  const allSubjectExercisesCount = useMemo(
    () => EXERCISES.filter((e) => e.subjectId === subjectId).length,
    [subjectId]
  );

  const completedExercisesCount = useMemo(
    () =>
      EXERCISES.filter(
        (e) => e.subjectId === subjectId && progress.completedExerciseIds.includes(e.id)
      ).length,
    [subjectId, progress.completedExerciseIds]
  );

  const subjectQuizCount = useMemo(
    () =>
      QUIZ_QUESTIONS.filter(
        (q) => q.subjectId === subjectId && (gradeFilter === 'all' || q.gradeLevel === gradeFilter)
      ).length,
    [subjectId, gradeFilter]
  );

  const subjectCards = useMemo(
    () =>
      allFlashcards.filter(
        (c) => c.subjectId === subjectId && (gradeFilter === 'all' || c.gradeLevel === gradeFilter)
      ),
    [allFlashcards, subjectId, gradeFilter]
  );

  const overdueSubjectCards = useMemo(
    () => getOverdueFlashcards(subjectCards, srsMap, progress.masteredCardIds),
    [subjectCards, srsMap, progress.masteredCardIds]
  );

  const masteryPct =
    allSubjectLessons.length > 0
      ? Math.round((masteredLessonCount / allSubjectLessons.length) * 100)
      : 0;

  const subjectXp = progress.subjectXp[subjectId] || 0;
  const passedLessonQuizIds = progress.passedLessonQuizIds || [];

  const firstPlayableLesson = useMemo(() => {
    const pool = subjectLessons.length > 0 ? subjectLessons : allSubjectLessons;
    const nextUnpassed = pool.find((l) => {
      const lock = getLessonLockState(l, LESSONS, passedLessonQuizIds);
      return lock.unlocked && !lock.isPassed;
    });
    const firstUnlocked = pool.find(
      (l) => getLessonLockState(l, LESSONS, passedLessonQuizIds).unlocked
    );
    return nextUnpassed || firstUnlocked || pool[0] || null;
  }, [subjectLessons, allSubjectLessons, passedLessonQuizIds]);

  return (
    <div className="@container space-y-6 animate-page-enter">
      {/* Top navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#334155] hover:text-[#0F172A] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Retour à l’accueil</span>
        </button>

        <div className="flex items-center gap-2 overflow-x-auto max-w-full pb-1">
          {SUBJECTS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onSelectSubject(s.id)}
              className={`shrink-0 px-2.5 py-1 text-xs font-medium rounded-lg border transition-colors ${
                s.id === subjectId
                  ? 'bg-[#0F172A] text-white border-[#0F172A]'
                  : 'bg-white text-[#475569] border-[#E2E6ED] hover:border-[#CBD5E1] hover:text-[#0F172A]'
              }`}
            >
              {s.shortName}
            </button>
          ))}
        </div>
      </div>

      {/* Dedicated Hero Header for the Subject */}
      <section className="bg-white border border-[#E2E6ED] rounded-2xl overflow-hidden grid grid-cols-1 @[820px]:grid-cols-12">
        <div className="@[820px]:col-span-8 p-6 space-y-5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span
              className="inline-block w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: subject.accentHex }}
              aria-hidden="true"
            />
            <span className="text-[#475569]">{subject.group}</span>
            <span className="text-[#CBD5E1]">·</span>
            <span className="text-[#0F172A]">Coefficient BEPC : {subject.bepcCoeff}</span>
            <span className="text-[#CBD5E1]">·</span>
            <span className="font-mono text-[#1D4ED8]">{subjectXp} XP acquis</span>
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0F172A] leading-tight">
              {subject.name}
            </h1>
            <p className="text-[15px] text-[#475569] leading-relaxed max-w-2xl">
              {subject.description} Retrouvez ici les explications essentielles du programme guinéen (7e à 10e année), vos exercices corrigés, les flashcards de révision et le quiz chronométré.
            </p>
          </div>

          {/* Mastery bar */}
          <div className="space-y-2 max-w-xl">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#334155]">
                Maîtrise des fiches ({masteredLessonCount}/{allSubjectLessons.length})
              </span>
              <span className="font-mono font-semibold text-[#0F172A]">{masteryPct}%</span>
            </div>
            <div className="h-2.5 rounded-full bg-[#E2E8F0] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(masteryPct, masteredLessonCount > 0 ? 4 : 0)}%`,
                  backgroundColor: subject.accentHex,
                }}
              />
            </div>
          </div>

          {/* Quick CTAs */}
          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() =>
                firstPlayableLesson
                  ? onOpenLesson(subjectId, firstPlayableLesson.id)
                  : onOpenLesson(subjectId, '')
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors"
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>Continuer les leçons</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenQuiz(subjectId)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] transition-colors"
            >
              <Zap className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
              <span>Lancer le quiz ({subjectQuizCount})</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenExercises(subjectId)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] transition-colors"
            >
              <ClipboardCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              <span>S’entraîner ({completedExercisesCount}/{allSubjectExercisesCount})</span>
            </button>
          </div>
        </div>

        <div className="@[820px]:col-span-4 relative min-h-[200px] bg-[#E2E8F0]">
          {!imgFailed ? (
            <img
              src={subject.image}
              alt={subject.name}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div
              className="w-full h-full flex items-center justify-center p-8 text-white font-display text-3xl font-semibold"
              style={{ backgroundColor: subject.accentHex }}
            >
              {subject.shortName}
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent p-5 text-white">
            <p className="text-xs font-medium text-slate-200">Programme Guinée · MEPU-A</p>
            <p className="text-sm font-semibold">
              {allSubjectLessons.length} fiches · {allSubjectExercisesCount} exercices · {subjectCards.length} flashcards
            </p>
          </div>
        </div>
      </section>

      {/* Filter & Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E6ED] pb-3">
        <div className="flex items-center gap-1 bg-[#F1F5F9] p-1 rounded-xl" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'explications'}
            onClick={() => setActiveTab('explications')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
              activeTab === 'explications'
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Explications &amp; Fiches ({subjectLessons.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'exercices'}
            onClick={() => setActiveTab('exercices')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
              activeTab === 'exercices'
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Exercices ({subjectExercises.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'flashcards'}
            onClick={() => setActiveTab('flashcards')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
              activeTab === 'flashcards'
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#64748B] hover:text-[#0F172A]'
            }`}
          >
            Flashcards ({subjectCards.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="subject-grade-filter" className="text-xs font-medium text-[#64748B]">
            Niveau :
          </label>
          <select
            id="subject-grade-filter"
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value as GradeFilter)}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
          >
            <option value="all">Toutes les classes (7e–10e)</option>
            {GRADE_LEVELS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {GRADE_LABELS[lvl]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === 'explications' && (
        <section className="space-y-4">
          {subjectLessons.length === 0 ? (
            <div className="bg-white border border-[#E2E6ED] rounded-xl p-8 text-center space-y-2">
              <p className="text-sm font-medium text-[#0F172A]">
                Aucune fiche filtrée pour ce niveau.
              </p>
              <button
                type="button"
                onClick={() => setGradeFilter('all')}
                className="text-xs font-semibold text-[#1D4ED8] hover:underline"
              >
                Afficher toutes les classes (7e–10e)
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 @[680px]:grid-cols-2 gap-4">
              {subjectLessons.map((lesson) => {
                const mastered = progress.masteredLessonIds.includes(lesson.id);
                const lock = getLessonLockState(lesson, LESSONS, passedLessonQuizIds);
                const isLocked = !lock.unlocked;
                return (
                  <article
                    key={lesson.id}
                    onClick={() => onOpenLesson(subjectId, lesson.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onOpenLesson(subjectId, lesson.id);
                      }
                    }}
                    className={`group cursor-pointer rounded-xl p-5 flex flex-col justify-between gap-4 border transition-all ${
                      isLocked
                        ? 'bg-[#F8FAFC] border-[#E2E6ED] text-[#64748B]'
                        : 'bg-white border-[#E2E6ED] hover:border-[#1D4ED8]/50 hover:shadow-sm'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-semibold text-[#1D4ED8]">
                          {lesson.gradeLevel} · Leçon {lock.lessonNumber}/{lock.totalInTrack}
                        </span>
                        <div className="flex items-center gap-3 text-[#64748B]">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            {lesson.durationMin} min
                          </span>
                          {lock.isPassed ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Quiz réussi
                            </span>
                          ) : isLocked ? (
                            <span className="inline-flex items-center gap-1 text-[#64748B] font-semibold">
                              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                              Verrouillée
                            </span>
                          ) : mastered ? (
                            <span className="inline-flex items-center gap-1 text-[#1D4ED8] font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Lue
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <h2
                        className={`font-display text-lg font-semibold transition-colors ${
                          isLocked ? 'text-[#475569]' : 'text-[#0F172A] group-hover:text-[#1D4ED8]'
                        }`}
                      >
                        {lesson.title}
                      </h2>

                      <p className="text-sm text-[#475569] leading-relaxed">
                        {lesson.summary}
                      </p>

                      <div className="bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg px-3.5 py-2.5 text-xs text-[#334155]">
                        <span className="font-semibold text-[#0F172A]">À retenir : </span>
                        {lesson.keyTakeaway}
                      </div>
                    </div>

                    <div
                      className={`flex items-center justify-between text-xs font-semibold pt-1 ${
                        isLocked ? 'text-[#64748B]' : 'text-[#1D4ED8]'
                      }`}
                    >
                      <span>
                        {isLocked
                          ? `Réussis le quiz de la leçon ${lock.lessonNumber - 1} (≥ ${PASS_SCORE_THRESHOLD}/20)`
                          : `Ouvrir la fiche détaillée (${lesson.sections.length} chapitres)`}
                      </span>
                      {isLocked ? (
                        <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'exercices' && (
        <section className="space-y-4">
          <div className="grid grid-cols-1 @[680px]:grid-cols-2 @[960px]:grid-cols-3 gap-4">
            {subjectExercises.slice(0, 12).map((ex) => {
              const done = progress.completedExerciseIds.includes(ex.id);
              return (
                <article
                  key={ex.id}
                  onClick={() => onOpenExercises(subjectId, ex.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenExercises(subjectId, ex.id);
                    }
                  }}
                  className="cursor-pointer bg-white border border-[#E2E6ED] rounded-xl p-4 space-y-2.5 hover:border-[#1D4ED8]/50 transition-all"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-medium text-[#475569]">
                      {ex.gradeLevel} · {ex.difficulty}
                    </span>
                    {done && (
                      <span className="text-emerald-700 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Réussi
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-semibold text-[#0F172A]">{ex.title}</h3>
                  <p className="text-xs text-[#64748B] line-clamp-2">{ex.statement}</p>
                  <div className="text-xs font-semibold text-[#1D4ED8] flex items-center gap-1 pt-1">
                    <span>Ouvrir l’exercice</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </div>
                </article>
              );
            })}
          </div>
          {subjectExercises.length > 12 && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => onOpenExercises(subjectId)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors"
              >
                <span>Voir les {subjectExercises.length} exercices de {subject.shortName}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </section>
      )}

      {activeTab === 'flashcards' && (
        <section className="space-y-4">
          <div className="bg-white border border-[#E2E6ED] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#0F172A] flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                <span>
                  {overdueSubjectCards.length} flashcard{overdueSubjectCards.length > 1 ? 's' : ''} en retard ou à revoir en {subject.shortName}
                </span>
              </p>
              <p className="text-xs text-[#64748B]">
                Révisez les définitions et formules essentielles pour le BEPC.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenRevisions(subjectId)}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors"
            >
              Ouvrir la session flashcards
            </button>
          </div>

          <div className="grid grid-cols-1 @[680px]:grid-cols-2 gap-4">
            {subjectCards.slice(0, 6).map((card) => (
              <div
                key={card.id}
                className="bg-white border border-[#E2E6ED] rounded-xl p-4 space-y-2"
              >
                <p className="text-xs font-mono text-[#64748B]">{card.gradeLevel}</p>
                <p className="text-sm font-semibold text-[#0F172A]">{card.front}</p>
                <p className="text-xs text-[#475569] border-t border-[#F1F5F9] pt-2 leading-relaxed">
                  {card.back}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Companion Study Tools */}
      <section className="grid grid-cols-1 @[680px]:grid-cols-3 gap-4 pt-2">
        <button
          type="button"
          onClick={onOpenAnnales}
          className="text-left bg-white border border-[#E2E6ED] rounded-xl p-4 hover:border-[#1D4ED8]/50 transition-all space-y-1.5"
        >
          <FileText className="w-5 h-5 text-[#B45309]" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#0F172A]">Annales BEPC &amp; 7e</p>
          <p className="text-xs text-[#64748B]">Sujets officiels corrigés et estimations mensuelles.</p>
        </button>

        <button
          type="button"
          onClick={onOpenStudio}
          className="text-left bg-white border border-[#E2E6ED] rounded-xl p-4 hover:border-[#1D4ED8]/50 transition-all space-y-1.5"
        >
          <Sparkles className="w-5 h-5 text-[#4338CA]" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#0F172A]">Studio IA &amp; Résumé Vocal</p>
          <p className="text-xs text-[#64748B]">Écoutez votre cours résumé et générez des flashcards IA.</p>
        </button>

        <button
          type="button"
          onClick={() => onOpenQuiz(subjectId)}
          className="text-left bg-white border border-[#E2E6ED] rounded-xl p-4 hover:border-[#1D4ED8]/50 transition-all space-y-1.5"
        >
          <Target className="w-5 h-5 text-emerald-700" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#0F172A]">Série de quiz &amp; Trophées</p>
          <p className="text-xs text-[#64748B]">Enchaînez les réussites (≥ 12/20) pour débloquer l’Or.</p>
        </button>
      </section>
    </div>
  );
}
