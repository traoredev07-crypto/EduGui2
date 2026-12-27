import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  HelpCircle,
  Search,
  XCircle,
} from 'lucide-react';
import type { Difficulty, Exercise, GradeFilter, SubjectFilterId } from '../types';
import { EXERCISES } from '../data/exercises';
import { SUBJECTS, SUBJECT_MAP } from '../data/subjects';
import { checkExerciseAnswer } from '../utils/learning';
import { sanitizeSearchQuery } from '../utils/inputSanitizer';

const EXERCISES_PAGE_SIZE = 24;

interface ExercisesViewProps {
  initialSubject: SubjectFilterId;
  completedExerciseIds: string[];
  onCompleteExercise: (exercise: Exercise) => void;
}

export function ExercisesView({
  initialSubject,
  completedExerciseIds,
  onCompleteExercise,
}: ExercisesViewProps) {
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilterId>(initialSubject);
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | Difficulty>('all');
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string>(
    () => EXERCISES.find((e) => initialSubject === 'mix' || e.subjectId === initialSubject)?.id || EXERCISES[0].id
  );
  const [inputValue, setInputValue] = useState('');
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'incorrect'>('idle');
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);

  const filtered = useMemo(() => {
    const q = sanitizeSearchQuery(searchText).query.trim().toLowerCase();
    return EXERCISES.filter((ex) => {
      if (subjectFilter !== 'mix' && ex.subjectId !== subjectFilter) return false;
      if (gradeFilter !== 'all' && ex.gradeLevel !== gradeFilter) return false;
      if (difficultyFilter !== 'all' && ex.difficulty !== difficultyFilter) return false;
      if (
        q &&
        !ex.title.toLowerCase().includes(q) &&
        !ex.statement.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [subjectFilter, gradeFilter, difficultyFilter, searchText]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / EXERCISES_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (safePage - 1) * EXERCISES_PAGE_SIZE;
    return filtered.slice(start, start + EXERCISES_PAGE_SIZE);
  }, [filtered, safePage]);

  const currentIndex = filtered.findIndex((e) => e.id === selectedId);
  const currentExercise =
    (currentIndex >= 0 ? filtered[currentIndex] : paginated[0]) || null;

  const selectExercise = (id: string) => {
    setSelectedId(id);
    setInputValue('');
    setFeedback('idle');
    setShowHint(false);
    setShowSolution(false);
  };

  const handleGoNextExercise = () => {
    if (filtered.length === 0) return;
    const nextIdx = currentIndex >= 0 && currentIndex + 1 < filtered.length ? currentIndex + 1 : 0;
    const target = filtered[nextIdx];
    selectExercise(target.id);
    setPage(Math.floor(nextIdx / EXERCISES_PAGE_SIZE) + 1);
  };

  const handleSubmit = (valueOverride?: string) => {
    if (!currentExercise) return;
    const candidate = valueOverride ?? inputValue;
    if (!candidate.trim()) return;
    const isOk = checkExerciseAnswer(currentExercise, candidate);
    setFeedback(isOk ? 'correct' : 'incorrect');
    if (isOk) {
      setShowSolution(true);
      onCompleteExercise(currentExercise);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#0F172A]">
            Exercices corrigés
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            {filtered.length.toLocaleString('fr-FR')} exercices correspondants ·{' '}
            {completedExerciseIds.length}/{EXERCISES.length.toLocaleString('fr-FR')} réussis
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search
              className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="exercise-search" className="sr-only">
              Rechercher un exercice
            </label>
            <input
              id="exercise-search"
              type="search"
              maxLength={80}
              value={searchText}
              onChange={(e) => {
                const sanitized = sanitizeSearchQuery(e.target.value);
                setSearchText(sanitized.blocked ? '' : sanitized.query);
                setPage(1);
              }}
              placeholder="Rechercher un thème..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E2E6ED] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
            />
          </div>
          <select
            aria-label="Filtrer par difficulté"
            value={difficultyFilter}
            onChange={(e) => {
              setDifficultyFilter(e.target.value as 'all' | Difficulty);
              setPage(1);
            }}
            className="px-3 py-2 text-xs font-medium bg-white border border-[#E2E6ED] rounded-lg text-[#0F172A]"
          >
            <option value="all">Toutes difficultés</option>
            <option value="Facile">Facile</option>
            <option value="Moyen">Moyen</option>
            <option value="Difficile">Difficile</option>
          </select>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#E2E6ED]">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setSubjectFilter('mix');
              setPage(1);
              setFeedback('idle');
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              subjectFilter === 'mix'
                ? 'bg-[#0F172A] text-white'
                : 'bg-white border border-[#E2E6ED] text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Toutes
          </button>
          {SUBJECTS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setSubjectFilter(s.id);
                setPage(1);
                selectExercise('');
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

      {!currentExercise ? (
        <div className="bg-white border border-[#E2E6ED] rounded-xl p-10 text-center text-sm text-[#475569]">
          Aucun exercice disponible pour ce filtre.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Exercise list with pagination */}
          <aside className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs text-[#64748B] px-1">
              <span>
                Page {safePage} / {totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Page précédente"
                  className="p-1.5 rounded-md border border-[#E2E6ED] bg-white disabled:opacity-40 hover:bg-[#F8FAFC]"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Page suivante"
                  className="p-1.5 rounded-md border border-[#E2E6ED] bg-white disabled:opacity-40 hover:bg-[#F8FAFC]"
                >
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
              {paginated.map((ex) => {
                const subject = SUBJECT_MAP[ex.subjectId];
                const isSelected = ex.id === currentExercise.id;
                const isDone = completedExerciseIds.includes(ex.id);
                return (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => selectExercise(ex.id)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors ${
                      isSelected
                        ? 'bg-[#EFF6FF] border-[#1D4ED8]'
                        : 'bg-white border-[#E2E6ED] hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
                      <span>
                        <span style={{ color: subject.accentHex }} className="font-medium">
                          {subject.shortName}
                        </span>
                        {' · '}
                        {ex.gradeLevel}
                        {' · '}
                        {ex.difficulty}
                      </span>
                      {isDone && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-label="Réussi" />
                      )}
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#0F172A]">{ex.title}</p>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Active exercise workspace */}
          <section className="lg:col-span-8 bg-white border border-[#E2E6ED] rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="border-b border-[#E2E6ED] pb-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                <span>
                  <span
                    style={{ color: SUBJECT_MAP[currentExercise.subjectId].accentHex }}
                    className="font-semibold"
                  >
                    {SUBJECT_MAP[currentExercise.subjectId].name}
                  </span>
                  {' · '}
                  Classe de {currentExercise.gradeLevel}
                  {' · '}
                  {currentExercise.difficulty}
                </span>
                <span className="font-mono tabular-nums">+{currentExercise.xpReward} XP</span>
              </div>
              <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
                {currentExercise.title}
              </h2>
            </div>

            <p className="text-base text-[#1E293B] leading-relaxed">{currentExercise.statement}</p>

            {/* Interactive Answer Input */}
            {currentExercise.type === 'qcm' && currentExercise.choices ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentExercise.choices.map((choice) => {
                  const chosen = inputValue === choice;
                  return (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => {
                        setInputValue(choice);
                        handleSubmit(choice);
                      }}
                      className={`text-left px-4 py-3.5 rounded-lg border text-sm font-medium transition-colors ${
                        chosen && feedback === 'correct'
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                          : chosen && feedback === 'incorrect'
                          ? 'bg-rose-50 border-rose-500 text-rose-900'
                          : 'bg-[#F8FAFC] border-[#E2E6ED] text-[#0F172A] hover:border-[#1D4ED8]'
                      }`}
                    >
                      {choice}
                    </button>
                  );
                })}
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSubmit();
                }}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
              >
                <div className="flex-1 flex items-center gap-2">
                  <label htmlFor="exercise-answer" className="sr-only">
                    Votre réponse
                  </label>
                  <input
                    id="exercise-answer"
                    type="text"
                    value={inputValue}
                    onChange={(e) => {
                      setInputValue(e.target.value);
                      if (feedback !== 'idle') setFeedback('idle');
                    }}
                    placeholder={
                      currentExercise.type === 'numeric'
                        ? 'Entrez votre valeur numérique...'
                        : 'Saisissez votre réponse...'
                    }
                    className="w-full px-4 py-2.5 text-sm font-mono bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
                  />
                  {currentExercise.unit && (
                    <span className="font-mono text-sm text-[#475569] shrink-0">
                      {currentExercise.unit}
                    </span>
                  )}
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
                >
                  Vérifier
                </button>
              </form>
            )}

            {/* Dual-coded feedback */}
            {feedback === 'correct' && (
              <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-sm">
                  <p className="font-semibold">Bonne réponse !</p>
                  <p className="text-emerald-800 mt-0.5">
                    Exercice validé. Continuez sur la lancée avec l’exercice suivant.
                  </p>
                </div>
              </div>
            )}

            {feedback === 'incorrect' && (
              <div className="flex items-start gap-3 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900">
                <XCircle className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-sm">
                  <p className="font-semibold">Pas tout à fait.</p>
                  <p className="text-rose-800 mt-0.5">
                    Consultez l’indice ci-dessous ou réessayez votre calcul.
                  </p>
                </div>
              </div>
            )}

            {/* Hint & Solution controls */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#475569] bg-[#F1F5F9] rounded-lg hover:bg-[#E2E8F0] transition-colors whitespace-nowrap"
                >
                  <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{showHint ? 'Masquer l’indice' : 'Afficher un indice'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowSolution((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#475569] bg-[#F1F5F9] rounded-lg hover:bg-[#E2E8F0] transition-colors whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{showSolution ? 'Masquer la correction' : 'Voir la correction'}</span>
                </button>
              </div>
              {filtered.length > 1 && (
                <button
                  type="button"
                  onClick={handleGoNextExercise}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] bg-[#EFF6FF] rounded-lg hover:bg-[#DBEAFE] transition-colors whitespace-nowrap"
                >
                  <span>Exercice suivant</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {showHint && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-950">
                <span className="font-semibold">Indice : </span>
                {currentExercise.hint}
              </div>
            )}

            {showSolution && (
              <div className="p-5 rounded-xl bg-[#F8FAFC] border border-[#E2E6ED] space-y-2.5">
                <p className="text-xs font-semibold text-[#0F172A]">
                  Correction détaillée (réponse :{' '}
                  <span className="font-mono text-[#1D4ED8]">
                    {currentExercise.correctAnswer}
                    {currentExercise.unit ? ` ${currentExercise.unit}` : ''}
                  </span>
                  )
                </p>
                <ol className="space-y-1.5 text-sm text-[#334155] list-decimal list-inside">
                  {currentExercise.solutionSteps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
