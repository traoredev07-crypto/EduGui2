import { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Globe,
  MessageSquare,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { LanguageCourse } from '../types';
import { LANGUAGE_COURSES } from '../data/languages';

interface LanguagesViewProps {
  langXp: number;
  onAwardLanguageXp: (xp: number, title: string) => void;
}

type CategoryFilter = 'all' | 'Internationale' | 'Nationale (Guinée)';
type LangTab = 'vocabulaire' | 'dialogue' | 'quiz';

export function LanguagesView({ langXp, onAwardLanguageXp }: LanguagesViewProps) {
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [selectedId, setSelectedId] = useState<LanguageCourse['id']>(LANGUAGE_COURSES[0].id);
  const [tab, setTab] = useState<LangTab>('vocabulaire');
  const [speakingText, setSpeakingText] = useState<string>('');
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState<Record<string, boolean>>({});

  const visibleCourses = LANGUAGE_COURSES.filter(
    (c) => category === 'all' || c.category === category
  );
  const activeCourse =
    visibleCourses.find((c) => c.id === selectedId) || visibleCourses[0] || LANGUAGE_COURSES[0];

  const speakPhrase = (text: string, speechLang?: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = speechLang || 'fr-FR';
      utter.rate = 0.9;
      setSpeakingText(text);
      utter.onend = () => setSpeakingText('');
      utter.onerror = () => setSpeakingText('');
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeakingText('');
    }
  };

  const handleChooseAnswer = (qId: string, choiceIdx: number) => {
    if (quizSubmitted[activeCourse.id]) return;
    setQuizAnswers((prev) => ({ ...prev, [qId]: choiceIdx }));
  };

  const handleValidateQuiz = () => {
    const questions = activeCourse.quiz;
    const correct = questions.reduce(
      (sum, q) => sum + (quizAnswers[q.id] === q.correctIndex ? 1 : 0),
      0
    );
    const earned = Math.max(10, correct * 10);
    setQuizSubmitted((prev) => ({ ...prev, [activeCourse.id]: true }));
    onAwardLanguageXp(earned, `Atelier Langues : ${activeCourse.name}`);
  };

  const handleResetQuiz = () => {
    const nextAnswers = { ...quizAnswers };
    for (const q of activeCourse.quiz) {
      delete nextAnswers[q.id];
    }
    setQuizAnswers(nextAnswers);
    setQuizSubmitted((prev) => ({ ...prev, [activeCourse.id]: false }));
  };

  const isSubmitted = Boolean(quizSubmitted[activeCourse.id]);
  const allAnswered = activeCourse.quiz.every((q) => quizAnswers[q.id] !== undefined);
  const scoreCount = activeCourse.quiz.reduce(
    (sum, q) => sum + (quizAnswers[q.id] === q.correctIndex ? 1 : 0),
    0
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0F766E]">
            Ouverture internationale &amp; patrimoine guinéen
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#0F172A] mt-1">
            Atelier Multilingue ({LANGUAGE_COURSES.length} langues)
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Apprenez d’autres langues internationales (Espagnol, Arabe, Allemand, Mandarin) et nationales de Guinée (Soussou, Pular, Maninka) avec écoute audio et quiz.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 shrink-0">
          <div className="sm:text-right whitespace-nowrap">
            <p className="text-xs text-[#64748B]">XP Langues vivantes</p>
            <p className="font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
              {langXp} XP
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#E2E8F0]/70 rounded-lg">
            {(['all', 'Internationale', 'Nationale (Guinée)'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  category === cat
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {cat === 'all' ? 'Toutes' : cat === 'Internationale' ? 'Internationales' : 'Guinée'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Language selector grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {visibleCourses.map((course) => {
          const active = course.id === activeCourse.id;
          return (
            <button
              key={course.id}
              type="button"
              onClick={() => {
                setSelectedId(course.id);
                setTab('vocabulaire');
              }}
              className={`text-left rounded-xl border p-4 transition-colors ${
                active
                  ? 'bg-white border-[#1D4ED8] ring-1 ring-[#1D4ED8]'
                  : 'bg-white border-[#E2E6ED] hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
                <span style={{ color: course.accentHex }} className="font-medium">
                  {course.category}
                </span>
                <Globe className="w-3.5 h-3.5 text-[#64748B]" aria-hidden="true" />
              </div>
              <h2 className="mt-1.5 font-display text-lg font-semibold text-[#0F172A]">
                {course.name}
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">{course.nativeName}</p>
            </button>
          );
        })}
      </div>

      {/* Active language workspace */}
      <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E2E6ED] pb-5">
          <div>
            <p className="text-xs text-[#64748B]">
              <span style={{ color: activeCourse.accentHex }} className="font-semibold">
                {activeCourse.category}
              </span>
              {' · '}
              {activeCourse.levelLabel}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F172A] mt-1">
              {activeCourse.name} — {activeCourse.nativeName}
            </h2>
            <p className="mt-1.5 text-sm text-[#475569] max-w-3xl">
              {activeCourse.description}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg self-start shrink-0">
            {(
              [
                { id: 'vocabulaire', label: 'Vocabulaire & Audio', icon: Volume2 },
                { id: 'dialogue', label: 'Dialogue & Règles', icon: MessageSquare },
                { id: 'quiz', label: 'Mini-Quiz (+XP)', icon: BookOpen },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    tab === item.id
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab 1: Vocabulary + Speech */}
        {tab === 'vocabulaire' && (
          <div className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E2E6ED] text-xs text-[#64748B]">
                    <th className="py-2.5 pr-4 font-medium">Expression</th>
                    <th className="py-2.5 pr-4 font-medium">Prononciation</th>
                    <th className="py-2.5 pr-4 font-medium">Traduction</th>
                    <th className="py-2.5 pr-4 font-medium hidden md:table-cell">Contexte</th>
                    <th className="py-2.5 text-right font-medium">Audio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {activeCourse.vocabulary.map((item) => {
                    const isPlaying = speakingText === item.phrase;
                    return (
                      <tr key={item.phrase}>
                        <td className="py-3.5 pr-4 font-semibold text-[#0F172A]">
                          {item.phrase}
                        </td>
                        <td className="py-3.5 pr-4 font-mono text-xs text-[#475569]">
                          {item.phonetic || '—'}
                        </td>
                        <td className="py-3.5 pr-4 text-[#0F172A]">{item.meaning}</td>
                        <td className="py-3.5 pr-4 text-xs text-[#64748B] hidden md:table-cell">
                          {item.usage}
                        </td>
                        <td className="py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              speakPhrase(
                                activeCourse.speechLang ? item.phrase : item.phonetic || item.phrase,
                                activeCourse.speechLang
                              )
                            }
                            aria-label={`Écouter ${item.phrase}`}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                              isPlaying
                                ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                                : 'bg-[#F8FAFC] border-[#E2E6ED] text-[#0F172A] hover:border-[#1D4ED8]'
                            }`}
                          >
                            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{isPlaying ? 'Lecture' : 'Écouter'}</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 2: Dialogue + Grammar */}
        {tab === 'dialogue' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-4">
              <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                {activeCourse.dialogueTitle}
              </h3>
              <div className="space-y-3">
                {activeCourse.dialogueLines.map((line, i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-[#F8FAFC] border border-[#E2E6ED] p-4 flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#1D4ED8]">{line.speaker}</p>
                      <p className="text-sm font-semibold text-[#0F172A]">{line.text}</p>
                      <p className="text-xs text-[#64748B]">{line.translation}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakPhrase(line.text, activeCourse.speechLang)}
                      aria-label={`Écouter la réplique de ${line.speaker}`}
                      className="p-2 rounded-lg bg-white border border-[#E2E6ED] text-[#475569] hover:text-[#1D4ED8] shrink-0"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-3">
              <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                Repères de grammaire
              </h3>
              <div className="space-y-3">
                {activeCourse.grammarTips.map((tip, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl bg-[#F8FAFC] border border-[#E2E6ED] p-4 text-sm text-[#334155] leading-relaxed"
                  >
                    <span className="font-mono text-xs font-semibold text-[#1D4ED8] mr-2">
                      0{idx + 1}.
                    </span>
                    {tip}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Interactive Quiz */}
        {tab === 'quiz' && (
          <div className="space-y-5 max-w-3xl">
            <div className="space-y-4">
              {activeCourse.quiz.map((q, qIdx) => {
                const chosen = quizAnswers[q.id];
                return (
                  <div
                    key={q.id}
                    className="rounded-xl border border-[#E2E6ED] bg-[#F8FAFC] p-5 space-y-3"
                  >
                    <p className="text-sm font-semibold text-[#0F172A]">
                      {qIdx + 1}. {q.prompt}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {q.choices.map((c, cIdx) => {
                        const selected = chosen === cIdx;
                        const isCorrectChoice = isSubmitted && cIdx === q.correctIndex;
                        const isWrongSelected = isSubmitted && selected && cIdx !== q.correctIndex;
                        return (
                          <button
                            key={cIdx}
                            type="button"
                            disabled={isSubmitted}
                            onClick={() => handleChooseAnswer(q.id, cIdx)}
                            className={`text-left px-3.5 py-2.5 rounded-lg border text-xs font-medium transition-colors flex items-center justify-between gap-2 ${
                              isCorrectChoice
                                ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold'
                                : isWrongSelected
                                ? 'bg-rose-50 border-rose-500 text-rose-900'
                                : selected
                                ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1E3A8A]'
                                : 'bg-white border-[#E2E6ED] text-[#0F172A] hover:border-slate-400'
                            }`}
                          >
                            <span>{c}</span>
                            {isCorrectChoice && (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                            )}
                            {isWrongSelected && (
                              <XCircle className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {isSubmitted && (
                      <p className="text-xs text-[#475569]">{q.explanation}</p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              {!isSubmitted ? (
                <button
                  type="button"
                  disabled={!allAnswered}
                  onClick={handleValidateQuiz}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-40"
                >
                  Valider mes réponses
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-4">
                  <p className="text-sm font-semibold text-[#0F172A] tabular-nums">
                    Score : {scoreCount} / {activeCourse.quiz.length}
                  </p>
                  <button
                    type="button"
                    onClick={handleResetQuiz}
                    className="px-4 py-2 text-xs font-semibold text-[#0F172A] bg-[#F1F5F9] rounded-lg hover:bg-[#E2E8F0]"
                  >
                    Recommencer
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
