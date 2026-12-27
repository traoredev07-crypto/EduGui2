import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BellRing,
  Box,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Volume2,
} from 'lucide-react';
import type {
  Flashcard,
  FlashcardSrsState,
  QuizQuestion,
  ReminderSettings,
  SrsRating,
  SubjectFilterId,
  UserProgress,
} from '../types';
import { FLASHCARDS } from '../data/flashcards';
import { QUIZ_QUESTIONS } from '../data/quizzes';
import { SUBJECTS, SUBJECT_MAP } from '../data/subjects';
import {
  computeDaysUntilExam,
  getRecommendedRevisionSubjects,
  gradeDictationText,
} from '../utils/learning';
import { getOverdueFlashcards, isFlashcardOverdue } from '../utils/spacedRepetition';
import { ThreeLearningCanvas } from './ThreeLearningCanvas';

interface RevisionsViewProps {
  initialSubject: SubjectFilterId;
  progress: UserProgress;
  importedStudioCards?: Flashcard[];
  srsMap?: Record<string, FlashcardSrsState>;
  reminderSettings?: ReminderSettings;
  onRateFlashcard?: (card: Flashcard, rating: SrsRating) => void;
  onUpdateReminderSettings?: (next: ReminderSettings) => void;
  onRequestBrowserNotifications?: () => void;
  onToggleCardMastered: (card: Flashcard) => void;
  onResolveMissedQuestion?: (questionId: string) => void;
  onUpdateExamDate?: (dateStr: string) => void;
  onAwardRevisionXp?: (subjectId: SubjectFilterId, xp: number, title: string) => void;
}

const TIMELINE_EVENTS = [
  {
    year: '1236',
    region: 'Afrique de l’Ouest (Mandé)',
    title: 'Charte de Kouroukan Fouga',
    summary:
      'Proclamée par Soundiata Keïta après la bataille de Kirina (1235), elle pose des règles de paix sociale, de dignité humaine et d’organisation de l’Empire du Mali.',
  },
  {
    year: '1789',
    region: 'France & Europe',
    title: 'Révolution française & DDHC',
    summary:
      'Prise de la Bastille (14 juillet), abolition des privilèges (4 août) et Déclaration des droits de l’homme et du citoyen (26 août).',
  },
  {
    year: '1882–1898',
    region: 'Haute-Guinée & Wassoulou',
    title: 'Résistance de l’Almamy Samory Touré',
    summary:
      'Depuis Bissandougou, l’Almamy Samory Touré organise un État structuré et une armée disciplinée (les sofas) face à la conquête coloniale.',
  },
  {
    year: '1914–1918',
    region: 'Monde',
    title: 'Première Guerre mondiale',
    summary:
      'Guerre totale marquée par les tranchées et la bataille de Verdun (1916), achevée par l’armistice du 11 novembre 1918.',
  },
  {
    year: '1955',
    region: 'Asie & Afrique',
    title: 'Conférence de Bandung',
    summary:
      'Vingt-neuf pays décolonisés affirment le droit des peuples à disposer d’eux-mêmes et fondent le non-alignement.',
  },
  {
    year: '1958',
    region: 'République de Guinée',
    title: 'Vote du 28 septembre & Indépendance (2 oct.)',
    summary:
      'La Guinée vote massivement « Non » le 28 septembre et proclame son indépendance le 2 octobre 1958.',
  },
  {
    year: '1989',
    region: 'Monde',
    title: 'Chute du mur de Berlin & CIDE',
    summary:
      'Le 9 novembre tombe le mur de Berlin (fin de la Guerre froide) et le 20 novembre l’ONU adopte la Convention internationale des droits de l’enfant.',
  },
];

const DICTATION_PASSAGES = [
  {
    id: 'dic-fr-guinee',
    lang: 'fr-FR',
    label: 'Français (9e–10e) · L’Enfant noir & Guinée',
    text: 'À Kouroussa, dès l’aube, les oiseaux saluent le fleuve Niger et la ville s’éveille doucement.',
  },
  {
    id: 'dic-fr-ecm',
    lang: 'fr-FR',
    label: 'Français (7e–8e) · Citoyenneté & Solidarité',
    text: 'Le travail, la justice et la solidarité unissent les citoyens dans le respect des lois.',
  },
  {
    id: 'dic-en-bepc',
    lang: 'en-US',
    label: 'Anglais (9e–10e) · Daily School Life',
    text: 'Every morning, students review their lessons carefully before the national examination.',
  },
];

export function RevisionsView({
  initialSubject,
  progress,
  importedStudioCards = [],
  srsMap = {},
  reminderSettings,
  onRateFlashcard,
  onUpdateReminderSettings,
  onRequestBrowserNotifications,
  onToggleCardMastered,
  onResolveMissedQuestion,
  onUpdateExamDate,
  onAwardRevisionXp,
}: RevisionsViewProps) {
  const [tab, setTab] = useState<'flashcards' | 'erreurs' | 'formulaire' | 'simulateurs' | 'dictee'>(
    'flashcards'
  );
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilterId>(initialSubject);
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [explorerModel, setExplorerModel] = useState<'pyramid' | 'molecule' | 'earth'>('pyramid');

  useEffect(() => {
    setSubjectFilter(initialSubject);
    setCardIndex(0);
    setFlipped(false);
  }, [initialSubject]);

  // Interactive Science Sandbox state: Pythagore
  const [sideA, setSideA] = useState(6);
  const [sideB, setSideB] = useState(8);
  const hypotenuse = Math.sqrt(sideA * sideA + sideB * sideB);

  // Interactive Science Sandbox state: pH scale
  const [phValue, setPhValue] = useState(3.2);
  const phNature =
    phValue < 6.8
      ? {
          label: 'ACIDE',
          color: '#DC2626',
          ions: 'Majorité d’ions hydrogène H⁺',
          example: 'Jus de citron, vinaigre, soda',
        }
      : phValue > 7.2
      ? {
          label: 'BASIQUE',
          color: '#1D4ED8',
          ions: 'Majorité d’ions hydroxyde HO⁻',
          example: 'Savon, eau de Javel, soude',
        }
      : {
          label: 'NEUTRE',
          color: '#059669',
          ions: 'Équilibre H⁺ et HO⁻',
          example: 'Eau pure à 25 °C',
        };

  // Interactive Ohm's Law Circuit state
  const [voltageU, setVoltageU] = useState(12);
  const [resistanceR, setResistanceR] = useState(100);
  const currentI = voltageU / Math.max(1, resistanceR);
  const powerP = voltageU * currentI;
  const lampBrightness = Math.min(1, powerP / 5);

  // Timeline state
  const [selectedTimelineIdx, setSelectedTimelineIdx] = useState(5);

  // Error notebook mini-drill
  const [errorChoices, setErrorChoices] = useState<Record<string, number>>({});

  // Dictation state
  const [dictationId, setDictationId] = useState(DICTATION_PASSAGES[0].id);
  const [dictationInput, setDictationInput] = useState('');
  const [dictationRate, setDictationRate] = useState(0.9);
  const [showDictationSource, setShowDictationSource] = useState(false);
  const [dictationResult, setDictationResult] = useState<ReturnType<typeof gradeDictationText> | null>(
    null
  );

  const allFlashcards = useMemo(() => {
    return [...FLASHCARDS, ...importedStudioCards];
  }, [importedStudioCards]);

  const subjectCards = useMemo(() => {
    return allFlashcards.filter((c) => subjectFilter === 'mix' || c.subjectId === subjectFilter);
  }, [allFlashcards, subjectFilter]);

  const overdueCards = useMemo(() => {
    return getOverdueFlashcards(subjectCards, srsMap, progress.masteredCardIds);
  }, [subjectCards, srsMap, progress.masteredCardIds]);

  const cards = useMemo(() => {
    if (tab === 'flashcards' && onlyOverdue) return overdueCards;
    return subjectCards;
  }, [tab, onlyOverdue, overdueCards, subjectCards]);

  const safeCardIndex = cards.length > 0 ? cardIndex % cards.length : 0;
  const currentCard = cards.length > 0 ? cards[safeCardIndex] : null;
  const isCurrentMastered = currentCard
    ? progress.masteredCardIds.includes(currentCard.id)
    : false;
  const isCurrentOverdue = currentCard
    ? isFlashcardOverdue(currentCard.id, srsMap, progress.masteredCardIds)
    : false;

  const missedQuestions = useMemo(() => {
    return (progress.missedQuestionIds || [])
      .map((id) => QUIZ_QUESTIONS.find((q) => q.id === id))
      .filter((q): q is QuizQuestion => Boolean(q));
  }, [progress.missedQuestionIds]);

  const recommendations = useMemo(
    () => getRecommendedRevisionSubjects(progress, missedQuestions),
    [progress, missedQuestions]
  );

  const daysUntilExam = computeDaysUntilExam(progress.examTargetDate || '');
  const activeDictation =
    DICTATION_PASSAGES.find((d) => d.id === dictationId) || DICTATION_PASSAGES[0];

  const changeCard = (delta: number) => {
    if (cards.length === 0) return;
    setFlipped(false);
    setCardIndex((prev) => (prev + delta + cards.length) % cards.length);
  };

  const playDictationAudio = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(activeDictation.text);
    utterance.lang = activeDictation.lang;
    utterance.rate = dictationRate;
    window.speechSynthesis.speak(utterance);
  };

  const handleGradeDictation = () => {
    const res = gradeDictationText(activeDictation.text, dictationInput);
    setDictationResult(res);
    if (res.accuracyPct >= 80) {
      onAwardRevisionXp?.(
        activeDictation.lang.startsWith('en') ? 'anglais' : 'francais',
        25,
        `Dictée réussie (${res.accuracyPct}%)`
      );
    }
  };

  // Scale triangle cleanly inside SVG viewBox 0 0 320 220
  const maxSide = Math.max(sideA, sideB, 1);
  const scale = 140 / maxSide;
  const drawW = sideB * scale;
  const drawH = sideA * scale;
  const originX = 60;
  const originY = 185;

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#0F172A]">
            Révisions, simulateurs &amp; planificateur
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Flashcards, rappels quotidiens, modèles 3D et dictée ·{' '}
            {progress.masteredCardIds.length}/{allFlashcards.length} cartes acquises
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E8F0]/70 rounded-lg self-start">
          {(
            [
              { id: 'flashcards', label: 'Flashcards' },
              {
                id: 'erreurs',
                label:
                  missedQuestions.length > 0
                    ? `Erreurs (${missedQuestions.length})`
                    : 'Planificateur',
              },
              { id: 'formulaire', label: 'Fiche mémo' },
              { id: 'simulateurs', label: 'Simulateurs & Frise' },
              { id: 'dictee', label: 'Dictée Audio' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {(tab === 'flashcards' || tab === 'formulaire') && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#E2E6ED]">
          <button
            type="button"
            onClick={() => {
              setSubjectFilter('mix');
              setCardIndex(0);
              setFlipped(false);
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
                setCardIndex(0);
                setFlipped(false);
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
      )}

      {/* TAB 1: FLASHCARDS */}
      {tab === 'flashcards' && (
        <div className="max-w-2xl mx-auto space-y-5">
          {/* Compact Daily Reminder & Filter Bar */}
          <div className="bg-white border border-[#E2E6ED] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setOnlyOverdue(false);
                  setCardIndex(0);
                  setFlipped(false);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  !onlyOverdue
                    ? 'bg-[#0F172A] text-white'
                    : 'bg-[#F1F5F9] text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                Toutes ({subjectCards.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setOnlyOverdue(true);
                  setCardIndex(0);
                  setFlipped(false);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 ${
                  onlyOverdue
                    ? 'bg-[#B45309] text-white'
                    : 'bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A] hover:bg-[#FEF3C7]'
                }`}
              >
                <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
                <span>En retard ({overdueCards.length})</span>
              </button>
            </div>

            {reminderSettings && onUpdateReminderSettings && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label className="inline-flex items-center gap-1.5 text-[#475569] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reminderSettings.enabled}
                    onChange={(e) =>
                      onUpdateReminderSettings({
                        ...reminderSettings,
                        enabled: e.target.checked,
                      })
                    }
                    className="rounded accent-[#1D4ED8]"
                  />
                  <span>Rappel</span>
                </label>
                <input
                  type="time"
                  aria-label="Heure du rappel quotidien de flashcards"
                  value={`${String(reminderSettings.hour).padStart(2, '0')}:${String(
                    reminderSettings.minute
                  ).padStart(2, '0')}`}
                  onChange={(e) => {
                    const [h, m] = e.target.value.split(':').map((n) => Number(n));
                    if (Number.isFinite(h) && Number.isFinite(m)) {
                      onUpdateReminderSettings({ ...reminderSettings, hour: h, minute: m });
                    }
                  }}
                  className="px-2 py-1 text-xs font-mono bg-[#F8FAFC] border border-[#E2E6ED] rounded-md"
                />
                {onRequestBrowserNotifications && (
                  <button
                    type="button"
                    onClick={onRequestBrowserNotifications}
                    className="px-2.5 py-1 text-xs font-semibold text-[#1D4ED8] bg-[#EFF6FF] rounded-md hover:bg-[#DBEAFE]"
                  >
                    {reminderSettings.browserNotifications ? 'Notifs OK' : 'Activer notifs'}
                  </button>
                )}
              </div>
            )}
          </div>

          {!currentCard ? (
            <div className="bg-white border border-emerald-200 rounded-2xl p-10 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" aria-hidden="true" />
              <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
                Bravo ! Aucune carte en retard
              </h2>
              <p className="text-sm text-[#475569] max-w-md mx-auto">
                Toutes vos flashcards de cette sélection sont à jour. Revenez demain ou parcourez l’ensemble du paquet pour réviser en avance.
              </p>
              <button
                type="button"
                onClick={() => setOnlyOverdue(false)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF]"
              >
                Voir toutes les cartes ({subjectCards.length})
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-xs text-[#64748B]">
                <span>
                  <span
                    style={{ color: SUBJECT_MAP[currentCard.subjectId].accentHex }}
                    className="font-semibold"
                  >
                    {SUBJECT_MAP[currentCard.subjectId].name}
                  </span>
                  {' · '}
                  {currentCard.gradeLevel}
                  {isCurrentOverdue && (
                    <span className="ml-2 text-[#B45309] font-semibold">· À revoir</span>
                  )}
                </span>
                <span className="font-mono tabular-nums">
                  Carte {safeCardIndex + 1} / {cards.length}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setFlipped((v) => !v)}
                aria-label={flipped ? 'Retourner la carte vers la question' : 'Révéler la réponse de la carte'}
                className="w-full h-72 sm:h-80 perspective-1000 block text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded-2xl"
              >
                <div
                  className={`relative w-full h-full transition-transform duration-500 preserve-3d ${
                    flipped ? 'rotate-y-180' : ''
                  }`}
                >
                  <div className="absolute inset-0 backface-hidden bg-white border border-[#E2E6ED] rounded-2xl p-8 flex flex-col items-center justify-center text-center">
                    <span className="text-xs font-medium text-[#64748B] mb-4">Question / Notion</span>
                    <p className="font-display text-2xl sm:text-3xl font-semibold text-[#0F172A] leading-snug text-balance">
                      {currentCard.front}
                    </p>
                    <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8]">
                      <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Cliquer pour afficher la réponse</span>
                    </span>
                  </div>

                  <div className="absolute inset-0 backface-hidden rotate-y-180 bg-[#0F172A] text-white rounded-2xl p-8 flex flex-col items-center justify-center text-center">
                    <span className="text-xs font-medium text-slate-400 mb-3">Réponse</span>
                    <p className="text-base sm:text-lg text-slate-100 leading-relaxed max-w-md">
                      {currentCard.back}
                    </p>
                    {currentCard.formula && (
                      <div className="mt-4 px-4 py-2 rounded-lg bg-white/10 font-mono text-sm text-sky-200">
                        {currentCard.formula}
                      </div>
                    )}
                  </div>
                </div>
              </button>

              {flipped && onRateFlashcard && (
                <div className="bg-white border border-[#E2E6ED] rounded-xl p-3.5 space-y-2">
                  <p className="text-[11px] font-semibold text-[#64748B] text-center">
                    As-tu retenu cette carte ?
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        { rating: 'again', label: 'À revoir', sub: '10 min', cls: 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100' },
                        { rating: 'hard', label: 'Difficile', sub: '1 jour', cls: 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100' },
                        { rating: 'good', label: 'Bien', sub: '3 jours', cls: 'bg-blue-50 text-blue-900 border-blue-200 hover:bg-blue-100' },
                        { rating: 'easy', label: 'Facile', sub: '6 jours', cls: 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.rating}
                        type="button"
                        onClick={() => {
                          onRateFlashcard(currentCard, opt.rating);
                          setFlipped(false);
                          if (cards.length > 1) {
                            setCardIndex((prev) => (prev + 1) % cards.length);
                          }
                        }}
                        className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${opt.cls}`}
                      >
                        <span className="block">{opt.label}</span>
                        <span className="block text-[10px] font-mono opacity-80">{opt.sub}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => changeCard(-1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-white border border-[#E2E6ED] rounded-lg text-[#0F172A] hover:bg-[#F8FAFC] whitespace-nowrap"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Précédente</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleCardMastered(currentCard)}
                  className={`inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    isCurrentMastered
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                      : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>{isCurrentMastered ? 'Acquise (+10 XP)' : 'Marquer comme acquise (+10 XP)'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => changeCard(1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-white border border-[#E2E6ED] rounded-lg text-[#0F172A] hover:bg-[#F8FAFC] whitespace-nowrap"
                >
                  <span>Suivante</span>
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: CARNET D'ERREURS & PLANIFICATEUR BEPC */}
      {tab === 'erreurs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#1D4ED8]" aria-hidden="true" />
              <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                Planificateur BEPC &amp; Examens
              </h2>
            </div>

            {onUpdateExamDate && (
              <div className="space-y-2">
                <label htmlFor="rev-exam-date" className="text-xs font-semibold text-[#0F172A] block">
                  Date de votre examen (BEPC ou passage)
                </label>
                <input
                  id="rev-exam-date"
                  type="date"
                  value={progress.examTargetDate || ''}
                  onChange={(e) => onUpdateExamDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg"
                />
                {daysUntilExam !== null && (
                  <p className="text-xs font-semibold text-[#1D4ED8]">
                    {daysUntilExam > 0
                      ? `J-${daysUntilExam} avant l’épreuve — gardez un rythme régulier.`
                      : daysUntilExam === 0
                      ? 'C’est le jour J ! Bon courage pour votre examen.'
                      : 'Date dépassée — choisissez votre prochaine échéance.'}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-2.5 pt-2 border-t border-[#E2E6ED]">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Matières prioritaires aujourd’hui
              </h3>
              {recommendations.slice(0, 4).map((rec) => {
                const s = SUBJECT_MAP[rec.subjectId];
                return (
                  <div
                    key={rec.subjectId}
                    className="flex items-center justify-between gap-2 p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E6ED] text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#0F172A]">{s.name}</p>
                      <p className="text-[#64748B]">{rec.reason}</p>
                    </div>
                    <span className="font-mono text-[#1D4ED8]">coeff {s.bepcCoeff}</span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="lg:col-span-7 bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 border-b border-[#E2E6ED] pb-3">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-[#B45309]" aria-hidden="true" />
                <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                  Carnet d’erreurs à retravailler
                </h2>
              </div>
              <span className="font-mono text-xs text-[#64748B]">
                {missedQuestions.length} question{missedQuestions.length > 1 ? 's' : ''}
              </span>
            </div>

            {missedQuestions.length === 0 ? (
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E6ED] p-8 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <p className="text-sm font-semibold text-[#0F172A]">
                  Aucune erreur en attente !
                </p>
                <p className="text-xs text-[#64748B]">
                  Les questions ratées lors de vos quiz apparaîtront ici pour vous aider à les revoir.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {missedQuestions.map((q) => {
                  const chosen = errorChoices[q.id];
                  const isSolved = chosen === q.correctIndex;
                  const subject = SUBJECT_MAP[q.subjectId];
                  return (
                    <div
                      key={q.id}
                      className="rounded-xl border border-[#E2E6ED] bg-[#F8FAFC] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between text-xs text-[#64748B]">
                        <span style={{ color: subject.accentHex }} className="font-semibold">
                          {subject.name} · {q.gradeLevel}
                        </span>
                        {isSolved && (
                          <span className="text-emerald-700 font-semibold">Corrigée !</span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-[#0F172A]">{q.question}</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.choices.map((c, idx) => {
                          const selected = chosen === idx;
                          const right = selected && idx === q.correctIndex;
                          const wrong = selected && idx !== q.correctIndex;
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                setErrorChoices((prev) => ({ ...prev, [q.id]: idx }));
                                if (idx === q.correctIndex) {
                                  onResolveMissedQuestion?.(q.id);
                                  onAwardRevisionXp?.(q.subjectId, 15, `Erreur corrigée : ${subject.shortName}`);
                                }
                              }}
                              className={`text-left px-3 py-2 text-xs rounded-lg border ${
                                right
                                  ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold'
                                  : wrong
                                  ? 'bg-rose-50 border-rose-500 text-rose-900'
                                  : 'bg-white border-[#E2E6ED] hover:border-[#1D4ED8]'
                              }`}
                            >
                              {c}
                            </button>
                          );
                        })}
                      </div>
                      {chosen !== undefined && (
                        <p className="text-xs text-[#475569]">{q.explanation}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: FORMULAIRE */}
      {tab === 'formulaire' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {cards.map((card) => {
            const subject = SUBJECT_MAP[card.subjectId];
            return (
              <div
                key={card.id}
                className="bg-white border border-[#E2E6ED] rounded-xl p-5 space-y-2"
              >
                <p className="text-xs text-[#64748B]">
                  <span style={{ color: subject.accentHex }} className="font-semibold">
                    {subject.shortName}
                  </span>
                  {' · '}
                  {card.gradeLevel}
                </p>
                <h2 className="text-sm font-semibold text-[#0F172A]">{card.front}</h2>
                <p className="text-sm text-[#475569] leading-relaxed">{card.back}</p>
                {card.formula && (
                  <div className="mt-2 px-3 py-2 bg-[#F8FAFC] border border-[#E2E6ED] rounded-md font-mono text-xs text-[#0F172A]">
                    {card.formula}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: SIMULATEURS & FRISE */}
      {tab === 'simulateurs' && (
        <div className="space-y-8">
          {/* Interactive 3D Sciences & Geometry Explorer */}
          <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-semibold text-[#1D4ED8] flex items-center gap-1.5">
                <Box className="w-4 h-4" aria-hidden="true" />
                <span>Modèles 3D</span>
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
                Explorateur 3D Sciences &amp; Géométrie
              </h2>
              <p className="text-sm text-[#475569] leading-relaxed">
                Manipulez et faites pivoter chaque modèle à la souris ou au doigt pour mieux visualiser les notions clés du programme guinéen.
              </p>
              <div className="flex flex-col gap-2">
                {(
                  [
                    { id: 'pyramid', label: 'Pyramide régulière · Maths 9e–10e', desc: 'Volume V = (B × h) / 3' },
                    { id: 'molecule', label: 'Molécule d’eau (H₂O) · Chimie 8e–10e', desc: 'Angle 104,5° entre les deux atomes H' },
                    { id: 'earth', label: 'Globe & Orbite · Géographie 7e–10e', desc: 'Latitude, longitude et rotation' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setExplorerModel(item.id)}
                    className={`text-left px-4 py-3 rounded-xl border transition-all ${
                      explorerModel === item.id
                        ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#0F172A]'
                        : 'bg-[#F8FAFC] border-[#E2E6ED] text-[#475569] hover:border-[#CBD5E1]'
                    }`}
                  >
                    <p className="text-xs font-semibold text-[#0F172A]">{item.label}</p>
                    <p className="text-[11px] font-mono text-[#64748B] mt-0.5">{item.desc}</p>
                  </button>
                ))}
              </div>
            </div>
            <div className="lg:col-span-7 h-[300px] sm:h-[340px] rounded-xl overflow-hidden border border-[#E2E6ED] bg-[#F8FAFC]">
              <ThreeLearningCanvas
                model={explorerModel}
                caption={`Modèle 3D · ${
                  explorerModel === 'pyramid'
                    ? 'Pyramide'
                    : explorerModel === 'molecule'
                    ? 'Molécule H₂O'
                    : 'Globe & Orbite'
                }`}
              />
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 1. Pythagore Visualizer */}
            <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-5">
              <div>
                <p className="text-xs font-medium text-[#1D4ED8]">Mathématiques · Géométrie 9e</p>
                <h2 className="font-display text-2xl font-semibold text-[#0F172A] mt-1">
                  Explorateur de Pythagore
                </h2>
              </div>

              <div className="bg-[#F8FAFC] border border-[#E2E6ED] rounded-xl p-4 flex items-center justify-center">
                <svg
                  viewBox="0 0 320 220"
                  className="w-full max-w-sm h-52"
                  role="img"
                  aria-label={`Triangle rectangle avec côtés AB=${sideA} cm, AC=${sideB} cm et hypoténuse BC=${hypotenuse.toFixed(2)} cm`}
                >
                  <polygon
                    points={`${originX},${originY} ${originX},${originY - drawH} ${originX + drawW},${originY}`}
                    fill="#EFF6FF"
                    stroke="#1D4ED8"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  <rect
                    x={originX}
                    y={originY - 14}
                    width="14"
                    height="14"
                    fill="none"
                    stroke="#1D4ED8"
                    strokeWidth="1.5"
                  />
                  <text
                    x={originX - 10}
                    y={originY - drawH / 2}
                    textAnchor="end"
                    className="fill-[#0F172A] text-[12px] font-mono"
                  >
                    {sideA} cm
                  </text>
                  <text
                    x={originX + drawW / 2}
                    y={originY + 20}
                    textAnchor="middle"
                    className="fill-[#0F172A] text-[12px] font-mono"
                  >
                    {sideB} cm
                  </text>
                  <text
                    x={originX + drawW / 2 + 12}
                    y={originY - drawH / 2 - 6}
                    className="fill-[#1D4ED8] text-[13px] font-mono font-semibold"
                  >
                    BC = {hypotenuse.toFixed(2)}
                  </text>
                  <text x={originX - 14} y={originY + 14} className="fill-[#475569] text-[11px] font-mono">
                    A
                  </text>
                  <text x={originX - 14} y={originY - drawH + 4} className="fill-[#475569] text-[11px] font-mono">
                    B
                  </text>
                  <text x={originX + drawW + 8} y={originY + 14} className="fill-[#475569] text-[11px] font-mono">
                    C
                  </text>
                </svg>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="side-a" className="font-medium text-[#0F172A]">
                      Côté AB (cm)
                    </label>
                    <span className="font-mono text-[#1D4ED8] tabular-nums">{sideA} cm</span>
                  </div>
                  <input
                    id="side-a"
                    type="range"
                    min={1}
                    max={12}
                    step={1}
                    value={sideA}
                    onChange={(e) => setSideA(Number(e.target.value))}
                    className="w-full accent-[#1D4ED8]"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="side-b" className="font-medium text-[#0F172A]">
                      Côté AC (cm)
                    </label>
                    <span className="font-mono text-[#1D4ED8] tabular-nums">{sideB} cm</span>
                  </div>
                  <input
                    id="side-b"
                    type="range"
                    min={1}
                    max={12}
                    step={1}
                    value={sideB}
                    onChange={(e) => setSideB(Number(e.target.value))}
                    className="w-full accent-[#1D4ED8]"
                  />
                </div>
              </div>

              <div className="bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg px-4 py-3 font-mono text-xs text-[#0F172A] tabular-nums">
                BC² = {sideA}² + {sideB}² = {sideA * sideA + sideB * sideB} → BC ={' '}
                {hypotenuse.toFixed(2)} cm
              </div>
            </section>

            {/* 2. pH Scale Simulator */}
            <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-5 flex flex-col justify-between">
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-medium text-[#0F766E]">Chimie 10e · Échelle interactive</p>
                  <h2 className="font-display text-2xl font-semibold text-[#0F172A] mt-1">
                    Simulateur de pH aqueux
                  </h2>
                </div>

                <div className="p-6 bg-[#F8FAFC] border border-[#E2E6ED] rounded-xl space-y-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-[#64748B]">Valeur mesurée</p>
                      <p className="font-mono text-4xl font-semibold text-[#0F172A] tabular-nums">
                        pH {phValue.toFixed(1)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-[#64748B]">Nature de la solution</p>
                      <p className="text-lg font-semibold mt-0.5" style={{ color: phNature.color }}>
                        {phNature.label}
                      </p>
                    </div>
                  </div>

                  <div className="relative pt-2">
                    <div
                      className="h-5 w-full rounded-lg border border-black/10"
                      style={{
                        background:
                          'linear-gradient(90deg, #DC2626 0%, #F59E0B 28%, #10B981 50%, #0284C7 75%, #4338CA 100%)',
                      }}
                    />
                    <div
                      className="absolute top-0 w-1 h-9 bg-[#0F172A] rounded-full -translate-x-1/2 transition-all duration-150"
                      style={{ left: `${(phValue / 14) * 100}%` }}
                    />
                    <div className="flex justify-between mt-2 font-mono text-[11px] text-[#64748B] tabular-nums">
                      <span>0</span>
                      <span>3</span>
                      <span>7 (neutre)</span>
                      <span>11</span>
                      <span>14</span>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="ph-slider" className="font-medium text-[#0F172A]">
                      Ajuster le pH (sans unité)
                    </label>
                    <span className="font-mono tabular-nums text-[#0F172A]">{phValue.toFixed(1)}</span>
                  </div>
                  <input
                    id="ph-slider"
                    type="range"
                    min={0}
                    max={14}
                    step={0.1}
                    value={phValue}
                    onChange={(e) => setPhValue(Number(e.target.value))}
                    className="w-full accent-[#0F766E]"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  {[
                    { label: 'Citron', val: 2.5 },
                    { label: 'Soda', val: 3.2 },
                    { label: 'Eau pure', val: 7.0 },
                    { label: 'Savon', val: 9.5 },
                    { label: 'Javel', val: 11.5 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setPhValue(preset.val)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                        Math.abs(phValue - preset.val) < 0.05
                          ? 'bg-[#0F766E] border-[#0F766E] text-white'
                          : 'bg-[#F8FAFC] border-[#E2E6ED] text-[#334155] hover:border-[#0F766E]'
                      }`}
                    >
                      {preset.label} · {preset.val.toFixed(1)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-[#F8FAFC] border border-[#E2E6ED] rounded-xl p-4 space-y-1.5 text-sm">
                <p className="text-[#0F172A]">
                  <span className="font-semibold">Ions dominants : </span>
                  {phNature.ions}
                </p>
                <p className="text-[#475569]">
                  <span className="font-semibold text-[#0F172A]">Exemples : </span>
                  {phNature.example}
                </p>
              </div>
            </section>

            {/* 3. Ohm's Law Interactive Circuit */}
            <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-5">
              <div>
                <p className="text-xs font-medium text-[#0369A1]">Physique 9e–10e · Électricité</p>
                <h2 className="font-display text-2xl font-semibold text-[#0F172A] mt-1">
                  Circuit interactif — Loi d’Ohm (U = R × I)
                </h2>
              </div>

              <div className="bg-[#F8FAFC] border border-[#E2E6ED] rounded-xl p-4">
                <svg viewBox="0 0 360 180" className="w-full h-44">
                  {/* Circuit wire loop */}
                  <rect
                    x="45"
                    y="35"
                    width="270"
                    height="110"
                    rx="10"
                    fill="none"
                    stroke="#334155"
                    strokeWidth="2.5"
                  />
                  {/* Generator G left */}
                  <circle cx="45" cy="90" r="20" fill="#FFFFFF" stroke="#0369A1" strokeWidth="2.5" />
                  <text x="45" y="94" textAnchor="middle" className="fill-[#0369A1] text-[12px] font-bold">
                    {voltageU}V
                  </text>
                  {/* Resistor top */}
                  <rect x="135" y="23" width="90" height="24" rx="4" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
                  <text x="180" y="39" textAnchor="middle" className="fill-[#0F172A] text-[11px] font-mono font-bold">
                    R = {resistanceR} Ω
                  </text>
                  {/* Ammeter right */}
                  <circle cx="315" cy="90" r="20" fill="#FFFFFF" stroke="#0F766E" strokeWidth="2" />
                  <text x="315" y="94" textAnchor="middle" className="fill-[#0F766E] text-[11px] font-mono font-bold">
                    A
                  </text>
                  {/* Lamp bottom */}
                  <circle
                    cx="180"
                    cy="145"
                    r="20"
                    fill={`rgba(250, 204, 21, ${0.15 + lampBrightness * 0.85})`}
                    stroke="#B45309"
                    strokeWidth="2"
                  />
                  <line x1="168" y1="133" x2="192" y2="157" stroke="#B45309" strokeWidth="2" />
                  <line x1="192" y1="133" x2="168" y2="157" stroke="#B45309" strokeWidth="2" />
                </svg>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="ohm-u" className="font-medium text-[#0F172A]">
                      Tension U (Volts)
                    </label>
                    <span className="font-mono text-[#0369A1]">{voltageU} V</span>
                  </div>
                  <input
                    id="ohm-u"
                    type="range"
                    min={0}
                    max={24}
                    step={1}
                    value={voltageU}
                    onChange={(e) => setVoltageU(Number(e.target.value))}
                    className="w-full accent-[#0369A1]"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <label htmlFor="ohm-r" className="font-medium text-[#0F172A]">
                      Résistance R (Ohms)
                    </label>
                    <span className="font-mono text-[#0369A1]">{resistanceR} Ω</span>
                  </div>
                  <input
                    id="ohm-r"
                    type="range"
                    min={10}
                    max={250}
                    step={5}
                    value={resistanceR}
                    onChange={(e) => setResistanceR(Number(e.target.value))}
                    className="w-full accent-[#0369A1]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E6ED]">
                  Intensité I = U/R = <strong className="text-[#0369A1]">{currentI.toFixed(3)} A</strong>
                </div>
                <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E6ED]">
                  Puissance P = U×I = <strong className="text-[#B45309]">{powerP.toFixed(2)} W</strong>
                </div>
              </div>
            </section>

            {/* 4. Interactive Historical Timeline */}
            <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-5 flex flex-col justify-between">
              <div className="space-y-4">
                <div>
                  <p className="text-xs font-medium text-[#B45309]">Histoire · Repères Guinée &amp; Monde</p>
                  <h2 className="font-display text-2xl font-semibold text-[#0F172A] mt-1">
                    Frise chronologique interactive
                  </h2>
                </div>

                <div className="flex flex-wrap gap-2">
                  {TIMELINE_EVENTS.map((ev, idx) => (
                    <button
                      key={ev.year}
                      type="button"
                      onClick={() => setSelectedTimelineIdx(idx)}
                      className={`px-3 py-1.5 text-xs font-mono font-semibold rounded-lg border transition-colors ${
                        selectedTimelineIdx === idx
                          ? 'bg-[#B45309] border-[#B45309] text-white'
                          : 'bg-[#F8FAFC] border-[#E2E6ED] text-[#334155] hover:border-[#B45309]'
                      }`}
                    >
                      {ev.year}
                    </button>
                  ))}
                </div>

                {(() => {
                  const ev = TIMELINE_EVENTS[selectedTimelineIdx];
                  return (
                    <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-5 space-y-2">
                      <p className="text-xs font-semibold text-[#B45309]">
                        {ev.year} · {ev.region}
                      </p>
                      <h3 className="font-display text-xl font-bold text-[#0F172A]">{ev.title}</h3>
                      <p className="text-sm text-[#334155] leading-relaxed">{ev.summary}</p>
                    </div>
                  );
                })()}
              </div>

              <p className="text-xs text-[#64748B]">
                Astuce BEPC : reliez toujours chaque date à ses acteurs (Soundiata Keïta, Samory
                Touré, Sékou Touré) et à son lieu clé.
              </p>
            </section>
          </div>
        </div>
      )}

      {/* TAB 5: DICTÉE & COMPRÉHENSION ORALE */}
      {tab === 'dictee' && (
        <div className="max-w-3xl mx-auto bg-white border border-[#E2E6ED] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#BE123C]">
              Français &amp; Anglais · Entraînement audio
            </p>
            <h2 className="font-display text-2xl font-bold text-[#0F172A]">
              Dictée vocale et correction mot à mot
            </h2>
            <p className="text-xs text-[#64748B]">
              Écoutez la phrase, recopiez-la avec les accents et la ponctuation (+25 XP dès 80 %).
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {DICTATION_PASSAGES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setDictationId(p.id);
                  setDictationInput('');
                  setDictationResult(null);
                  setShowDictationSource(false);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                  dictationId === p.id
                    ? 'bg-[#BE123C] text-white border-[#BE123C]'
                    : 'bg-[#F8FAFC] text-[#334155] border-[#E2E6ED]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={playDictationAudio}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF]"
            >
              <Volume2 className="w-4 h-4" />
              Écouter la dictée
            </button>
            <button
              type="button"
              onClick={() => setDictationRate((r) => (r === 0.9 ? 0.7 : 0.9))}
              className="px-3 py-2 text-xs font-mono rounded-lg border border-[#E2E6ED] bg-[#F8FAFC]"
            >
              Vitesse : {dictationRate === 0.7 ? 'Lente (0.7x)' : 'Normale (0.9x)'}
            </button>
            <button
              type="button"
              onClick={() => setShowDictationSource((v) => !v)}
              className="px-3 py-2 text-xs text-[#64748B] hover:text-[#0F172A]"
            >
              {showDictationSource ? 'Masquer le texte modèle' : 'Afficher texte de secours'}
            </button>
          </div>

          {showDictationSource && (
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E6ED] text-xs text-[#334155]">
              {activeDictation.text}
            </div>
          )}

          <div className="space-y-3">
            <textarea
              rows={3}
              value={dictationInput}
              onChange={(e) => setDictationInput(e.target.value)}
              placeholder="Saisissez exactement la phrase entendue..."
              className="w-full p-3.5 text-sm rounded-xl border border-[#CBD5E1] focus:outline-none focus:border-[#1D4ED8]"
            />
            <button
              type="button"
              onClick={handleGradeDictation}
              disabled={!dictationInput.trim()}
              className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#0F172A] text-white disabled:opacity-40"
            >
              Corriger ma dictée
            </button>
          </div>

          {dictationResult && (
            <div className="rounded-xl border border-[#E2E6ED] bg-[#F8FAFC] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-[#0F172A]">
                  Précision : {dictationResult.accuracyPct}% ({dictationResult.matchedWords}/
                  {dictationResult.totalWords} mots)
                </p>
                {dictationResult.accuracyPct >= 80 && (
                  <span className="text-xs font-semibold text-emerald-700">+25 XP attribués</span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 text-xs">
                {dictationResult.diff.map((d, i) => (
                  <span
                    key={i}
                    className={`px-2 py-0.5 rounded border ${
                      d.ok
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}
                  >
                    {d.ok ? d.expected : `${d.actual || '∅'} → ${d.expected}`}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
