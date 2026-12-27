import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  FileText,
  Printer,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type {
  ExamAttemptRecord,
  ExamType,
  MonthlyExamAnalysis,
  PastExamPaper,
  SubjectFilterId,
  SubjectId,
} from '../types';
import { PAST_EXAM_PAPERS } from '../data/annals';
import { SUBJECTS, SUBJECT_MAP } from '../data/subjects';
import {
  getCurrentMonthKey,
  runMonthlyExamAnalysis,
  shouldRefreshMonthlyAnalysis,
} from '../utils/annalsPrediction';

interface AnnalsViewProps {
  initialExamType?: ExamType;
  onAwardAnnalsXp: (subjectId: SubjectFilterId, xp: number, title: string) => void;
}

const ANNALS_ATTEMPTS_KEY = 'capcollege_annals_attempts_v1';
const ANNALS_ANALYSIS_MONTH_KEY = 'capcollege_annals_month_v1';
const ANNALS_ANALYSIS_CACHE_KEY = 'capcollege_annals_cache_v1';

function loadAttempts(): ExamAttemptRecord[] {
  try {
    const raw = window.localStorage.getItem(ANNALS_ATTEMPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function AnnalsView({ initialExamType = 'bepc', onAwardAnnalsXp }: AnnalsViewProps) {
  const [tab, setTab] = useState<'bepc' | 'entree7e' | 'predictions'>(initialExamType);
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilterId>('mix');
  const [attempts, setAttempts] = useState<ExamAttemptRecord[]>(() => loadAttempts());
  const [lastMonthKey, setLastMonthKey] = useState<string>(() => {
    try {
      return window.localStorage.getItem(ANNALS_ANALYSIS_MONTH_KEY) || '';
    } catch {
      return '';
    }
  });
  const [analysisScope, setAnalysisScope] = useState<ExamType | 'all'>('all');
  const [analysis, setAnalysis] = useState<MonthlyExamAnalysis>(() => {
    try {
      const cached = window.localStorage.getItem(ANNALS_ANALYSIS_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as MonthlyExamAnalysis;
        if (parsed && parsed.monthKey === getCurrentMonthKey()) {
          return parsed;
        }
      }
    } catch {
      // Ignore parse error
    }
    return runMonthlyExamAnalysis(PAST_EXAM_PAPERS, loadAttempts(), 'all');
  });

  // Active paper practice
  const [activePaper, setActivePaper] = useState<PastExamPaper | null>(null);
  const [paperAnswers, setPaperAnswers] = useState<Record<string, number>>({});
  const [paperSubmitted, setPaperSubmitted] = useState(false);

  // Predicted session training mode
  const [trainingMode, setTrainingMode] = useState(false);
  const [predAnswers, setPredAnswers] = useState<Record<string, number>>({});
  const [predSubmitted, setPredSubmitted] = useState(false);

  // Monthly automatic audit check
  useEffect(() => {
    const currentMonth = getCurrentMonthKey();
    if (shouldRefreshMonthlyAnalysis(lastMonthKey)) {
      const fresh = runMonthlyExamAnalysis(PAST_EXAM_PAPERS, attempts, analysisScope);
      setAnalysis(fresh);
      setLastMonthKey(currentMonth);
      try {
        window.localStorage.setItem(ANNALS_ANALYSIS_MONTH_KEY, currentMonth);
        window.localStorage.setItem(ANNALS_ANALYSIS_CACHE_KEY, JSON.stringify(fresh));
      } catch {
        // Ignore storage error
      }
    }
  }, [lastMonthKey, attempts, analysisScope]);

  const triggerManualAudit = (nextScope: ExamType | 'all' = analysisScope) => {
    const fresh = runMonthlyExamAnalysis(PAST_EXAM_PAPERS, attempts, nextScope);
    setAnalysisScope(nextScope);
    setAnalysis(fresh);
    const currentMonth = getCurrentMonthKey();
    setLastMonthKey(currentMonth);
    try {
      window.localStorage.setItem(ANNALS_ANALYSIS_MONTH_KEY, currentMonth);
      window.localStorage.setItem(ANNALS_ANALYSIS_CACHE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore storage error
    }
  };

  const filteredPapers = useMemo(() => {
    if (tab === 'predictions') return [];
    return PAST_EXAM_PAPERS.filter((p) => {
      if (p.examType !== tab) return false;
      if (subjectFilter !== 'mix' && p.subjectId !== subjectFilter) return false;
      return true;
    }).sort((a, b) => b.year - a.year);
  }, [tab, subjectFilter]);

  const openPaper = (paper: PastExamPaper) => {
    setActivePaper(paper);
    setPaperAnswers({});
    setPaperSubmitted(false);
  };

  const handleSubmitPaper = () => {
    if (!activePaper) return;
    let correct = 0;
    for (const q of activePaper.questions) {
      if (paperAnswers[q.id] === q.correctIndex) correct++;
    }
    const record: ExamAttemptRecord = {
      paperId: activePaper.id,
      examType: activePaper.examType,
      subjectId: activePaper.subjectId,
      correctCount: correct,
      totalQuestions: activePaper.questions.length,
      attemptedAtMs: Date.now(),
    };
    const nextAttempts = [record, ...attempts].slice(0, 60);
    setAttempts(nextAttempts);
    setPaperSubmitted(true);
    try {
      window.localStorage.setItem(ANNALS_ATTEMPTS_KEY, JSON.stringify(nextAttempts));
    } catch {
      // Ignore storage error
    }
    const fresh = runMonthlyExamAnalysis(PAST_EXAM_PAPERS, nextAttempts, analysisScope);
    setAnalysis(fresh);

    const xp = 25 + correct * 20;
    onAwardAnnalsXp(activePaper.subjectId, xp, `Annale ${activePaper.title}`);
  };

  const handleFinishPredictedSession = () => {
    const topPreds = analysis.predictedQuestions.slice(0, 6);
    let correct = 0;
    for (const pred of topPreds) {
      if (predAnswers[pred.id] === pred.sampleQuestion.correctIndex) correct++;
    }
    setPredSubmitted(true);
    const xp = 30 + correct * 20;
    onAwardAnnalsXp('mix', xp, `Sujets probables (${analysis.monthKey})`);
  };

  if (activePaper) {
    const subj = SUBJECT_MAP[activePaper.subjectId];
    const correctCount = activePaper.questions.filter(
      (q) => paperAnswers[q.id] === q.correctIndex
    ).length;

    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <button
            type="button"
            onClick={() => setActivePaper(null)}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#475569] hover:text-[#0F172A]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Retour aux annales</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC]"
          >
            <Printer className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
            <span>Imprimer le sujet / PDF</span>
          </button>
        </div>

        <article className="bg-white border border-[#E2E6ED] rounded-2xl p-6 sm:p-8 space-y-6">
          <header className="border-b border-[#E2E6ED] pb-5 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
              <span style={{ color: subj.accentHex }} className="font-semibold">
                {subj.name}
              </span>
              <span>·</span>
              <span>{activePaper.examType === 'bepc' ? 'BEPC 10e année' : 'Entrée en 7e (CEE)'}</span>
              <span>·</span>
              <span>Session {activePaper.year}</span>
              <span>·</span>
              <span>Durée {activePaper.durationMin} min</span>
              <span>·</span>
              <span>Taux historique : {activePaper.historicalSuccessRatePct}%</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F172A]">
              {activePaper.title}
            </h1>
            <p className="text-sm text-[#475569] leading-relaxed">
              {activePaper.officialPromptSummary}
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-xs text-[#1D4ED8] font-medium">
              {activePaper.topicTags.map((tag) => (
                <span key={tag} className="bg-[#EFF6FF] px-2.5 py-1 rounded-md">
                  {tag}
                </span>
              ))}
            </div>
          </header>

          <section className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#0F172A]">
              Questions interactives du sujet
            </h2>
            {activePaper.questions.map((q, qIdx) => {
              const selected = paperAnswers[q.id];
              return (
                <div
                  key={q.id}
                  className="border border-[#E2E6ED] rounded-xl p-4 sm:p-5 space-y-3"
                >
                  <p className="text-xs font-medium text-[#64748B]">
                    Question {qIdx + 1} · {q.topicTag}
                  </p>
                  <p className="text-sm sm:text-[15px] font-medium text-[#0F172A]">
                    {q.question}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {q.choices.map((choice, idx) => {
                      const isPicked = selected === idx;
                      const isCorrect = q.correctIndex === idx;
                      let btnClass =
                        'border-[#E2E6ED] bg-white text-[#0F172A] hover:border-[#1D4ED8]';
                      if (paperSubmitted) {
                        if (isCorrect) {
                          btnClass = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold';
                        } else if (isPicked) {
                          btnClass = 'border-red-400 bg-red-50 text-red-900';
                        }
                      } else if (isPicked) {
                        btnClass = 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] font-semibold';
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={paperSubmitted}
                          onClick={() =>
                            setPaperAnswers((prev) => ({ ...prev, [q.id]: idx }))
                          }
                          className={`text-left px-4 py-2.5 text-sm border rounded-lg transition-colors ${btnClass}`}
                        >
                          {choice}
                        </button>
                      );
                    })}
                  </div>
                  {paperSubmitted && (
                    <p className="text-xs text-[#334155] bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg px-3.5 py-2.5">
                      <span className="font-semibold text-[#0F172A]">Corrigé : </span>
                      {q.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </section>

          <section className="bg-[#F8FAFC] border border-[#E2E6ED] rounded-xl p-5 space-y-2">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Méthode du corrigé officiel ({activePaper.year})
            </h2>
            <ul className="space-y-1.5 text-sm text-[#475569] list-disc list-inside">
              {activePaper.modelSolution.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ul>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#E2E6ED] no-print">
            {!paperSubmitted ? (
              <button
                type="button"
                onClick={handleSubmitPaper}
                disabled={
                  Object.keys(paperAnswers).length < activePaper.questions.length
                }
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-50"
              >
                Valider ma copie et calculer le score (+XP)
              </button>
            ) : (
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700">
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>
                  Résultat : {correctCount}/{activePaper.questions.length} · Enregistré dans l’analyse mensuelle
                </span>
              </div>
            )}
          </div>
        </article>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#0F172A]">
            Annales BEPC &amp; Entrée en 7e
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Sujets officiels 2022–2025 et entraînement par matière.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC]"
          >
            <Printer className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
            <span>Imprimer / PDF</span>
          </button>
        </div>
      </div>

      {/* Main Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E6ED] pb-3 no-print">
        <button
          type="button"
          onClick={() => setTab('bepc')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
            tab === 'bepc'
              ? 'bg-[#1D4ED8] text-white'
              : 'bg-white border border-[#E2E6ED] text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          Annales BEPC (10e année)
        </button>
        <button
          type="button"
          onClick={() => setTab('entree7e')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
            tab === 'entree7e'
              ? 'bg-[#1D4ED8] text-white'
              : 'bg-white border border-[#E2E6ED] text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          Entrée en 7e (CEE)
        </button>
        <button
          type="button"
          onClick={() => setTab('predictions')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
            tab === 'predictions'
              ? 'bg-[#0F172A] text-white'
              : 'bg-white border border-[#E2E6ED] text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
          <span>Sujets probables ({analysis.monthKey})</span>
        </button>
      </div>

      {tab !== 'predictions' ? (
        <>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-print">
            <button
              type="button"
              onClick={() => setSubjectFilter('mix')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                subjectFilter === 'mix'
                  ? 'bg-[#0F172A] text-white'
                  : 'bg-white border border-[#E2E6ED] text-[#475569]'
              }`}
            >
              Toutes matières
            </button>
            {SUBJECTS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSubjectFilter(s.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                  subjectFilter === s.id
                    ? 'bg-[#1D4ED8] text-white'
                    : 'bg-white border border-[#E2E6ED] text-[#475569]'
                }`}
              >
                {s.shortName}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredPapers.map((paper) => {
              const subj = SUBJECT_MAP[paper.subjectId];
              const lastAttempt = attempts.find((a) => a.paperId === paper.id);
              return (
                <article
                  key={paper.id}
                  className="bg-white border border-[#E2E6ED] rounded-xl p-6 flex flex-col justify-between hover:border-[#1D4ED8] transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs text-[#64748B]">
                      <span style={{ color: subj.accentHex }} className="font-semibold">
                        {subj.shortName} · {paper.year}
                      </span>
                      <span className="font-mono tabular-nums">
                        Réussite : {paper.historicalSuccessRatePct}%
                      </span>
                    </div>
                    <h2 className="font-display text-lg font-semibold text-[#0F172A] leading-snug">
                      {paper.title}
                    </h2>
                    <p className="text-xs text-[#475569] leading-relaxed">
                      {paper.officialPromptSummary}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      Thèmes : {paper.topicTags.join(' · ')}
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                    <span className="text-xs text-[#64748B] font-mono">
                      {lastAttempt
                        ? `Votre score : ${lastAttempt.correctCount}/${lastAttempt.totalQuestions}`
                        : `${paper.questions.length} QCM + Corrigé`}
                    </span>
                    <button
                      type="button"
                      onClick={() => openPaper(paper)}
                      className="text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap"
                    >
                      Ouvrir le sujet →
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      ) : (
        <div className="space-y-8">
          {/* Monthly Audit Header Banner */}
          <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8]">
                  <CalendarClock className="w-4 h-4" aria-hidden="true" />
                  <span>Sujets du mois · {analysis.monthKey}</span>
                </div>
                <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
                  Sujets probables et points à réviser
                </h2>
                <p className="text-xs text-[#475569]">
                  Entraîne-toi sur les thèmes les plus fréquents au BEPC et à l’entrée en 7e selon tes résultats.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 no-print shrink-0">
                <select
                  aria-label="Filtrer par examen"
                  value={analysisScope}
                  onChange={(e) => triggerManualAudit(e.target.value as ExamType | 'all')}
                  className="px-3 py-2 text-xs bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A]"
                >
                  <option value="all">BEPC + Entrée en 7e</option>
                  <option value="bepc">BEPC (10e année)</option>
                  <option value="entree7e">Entrée en 7e (CEE)</option>
                </select>
                <button
                  type="button"
                  onClick={() => triggerManualAudit(analysisScope)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF]"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Actualiser</span>
                </button>
              </div>
            </div>
          </section>

          {/* Per-subject success rate table */}
          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
              <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                Matières à prioriser
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {analysis.subjectInsights.map((ins) => {
                const subj = SUBJECT_MAP[ins.subjectId];
                const badgeColor =
                  ins.priority === 'Critique'
                    ? 'text-red-700 bg-red-50'
                    : ins.priority === 'À renforcer'
                    ? 'text-[#B45309] bg-amber-50'
                    : 'text-emerald-700 bg-emerald-50';

                return (
                  <div
                    key={ins.subjectId}
                    className="bg-white border border-[#E2E6ED] rounded-xl p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-[#0F172A]">
                        {subj.name}
                      </span>
                      <span className={`px-2 py-0.5 text-[11px] font-semibold rounded ${badgeColor}`}>
                        {ins.priority}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between text-xs text-[#64748B]">
                      <span>Niveau estimé</span>
                      <span className="font-mono text-base font-semibold text-[#0F172A] tabular-nums">
                        {ins.blendedSuccessRatePct}%
                      </span>
                    </div>
                    <div className="h-2 w-full bg-[#F1F5F9] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${ins.blendedSuccessRatePct}%`,
                          backgroundColor: subj.accentHex,
                        }}
                      />
                    </div>
                    <p className="text-[11px] text-[#64748B]">
                      Historique : {ins.officialSuccessRatePct}% ({ins.paperCount} sujets) ·{' '}
                      {ins.userSuccessRatePct !== null
                        ? `Vos essais : ${ins.userSuccessRatePct}%`
                        : 'Aucun essai personnel encore enregistré'}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Predicted Topics / Questions */}
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                  Questions et thèmes estimés pour la session concernée
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTrainingMode((v) => !v);
                  setPredAnswers({});
                  setPredSubmitted(false);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59] no-print self-start"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {trainingMode
                    ? 'Fermer la simulation ciblée'
                    : "S'entraîner sur les 6 sujets probables (+XP)"}
                </span>
              </button>
            </div>

            {trainingMode ? (
              <div className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-5">
                <p className="text-xs font-medium text-[#0F766E]">
                  Entraînement ciblé ({analysis.monthKey})
                </p>
                {analysis.predictedQuestions.slice(0, 6).map((pred, idx) => {
                  const subj = SUBJECT_MAP[pred.subjectId];
                  const q = pred.sampleQuestion;
                  const chosen = predAnswers[pred.id];
                  return (
                    <div
                      key={pred.id}
                      className="border border-[#E2E6ED] rounded-xl p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span style={{ color: subj.accentHex }} className="font-semibold">
                          #{idx + 1} · {subj.shortName} · {pred.topicTag}
                        </span>
                        <span className="font-mono font-semibold text-[#0F172A]">
                          Probabilité : {pred.probabilityPct}%
                        </span>
                      </div>
                      <p className="text-sm font-medium text-[#0F172A]">{q.question}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.choices.map((c, cIdx) => {
                          const isPicked = chosen === cIdx;
                          const isCorrect = q.correctIndex === cIdx;
                          let cls = 'border-[#E2E6ED] bg-white text-[#0F172A]';
                          if (predSubmitted) {
                            if (isCorrect) cls = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold';
                            else if (isPicked) cls = 'border-red-400 bg-red-50 text-red-900';
                          } else if (isPicked) {
                            cls = 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] font-semibold';
                          }
                          return (
                            <button
                              key={cIdx}
                              type="button"
                              disabled={predSubmitted}
                              onClick={() =>
                                setPredAnswers((prev) => ({ ...prev, [pred.id]: cIdx }))
                              }
                              className={`text-left px-3.5 py-2 text-xs sm:text-sm border rounded-lg ${cls}`}
                            >
                              {c}
                            </button>
                          );
                        })}
                      </div>
                      {predSubmitted && (
                        <p className="text-xs text-[#334155] bg-[#F8FAFC] rounded-lg px-3 py-2">
                          <span className="font-semibold text-[#0F172A]">Explication : </span>
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
                {!predSubmitted ? (
                  <button
                    type="button"
                    disabled={Object.keys(predAnswers).length < Math.min(6, analysis.predictedQuestions.length)}
                    onClick={handleFinishPredictedSession}
                    className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-50"
                  >
                    Valider la simulation (+XP)
                  </button>
                ) : (
                  <p className="text-sm font-semibold text-emerald-700">
                    Entraînement sur les sujets probables validé !
                  </p>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {analysis.predictedQuestions.slice(0, 8).map((pred) => {
                  const subj = SUBJECT_MAP[pred.subjectId];
                  return (
                    <article
                      key={pred.id}
                      className="bg-white border border-[#E2E6ED] rounded-xl p-5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span style={{ color: subj.accentHex }} className="font-semibold">
                          {subj.name} · {pred.examType === 'bepc' ? 'BEPC' : 'Entrée 7e'}
                        </span>
                        <span className="font-mono font-semibold text-[#1D4ED8] tabular-nums">
                          {pred.probabilityPct}% probable
                        </span>
                      </div>
                      <h4 className="font-display text-base font-semibold text-[#0F172A]">
                        {pred.predictedPrompt}
                      </h4>
                      <p className="text-xs text-[#475569] leading-relaxed">{pred.reason}</p>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
