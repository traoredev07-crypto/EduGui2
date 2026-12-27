import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Camera,
  ClipboardCheck,
  Compass,
  Cpu,
  Download,
  FileText,
  Gamepad2,
  Globe,
  HeartHandshake,
  HelpCircle,
  Home,
  Layers,
  Lock,
  Mic,
  Search,
  Sparkles,
  Trophy,
  User,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import type { AppView, SubjectId, UserProfile, UserProgress } from '../types';
import { SUBJECTS } from '../data/subjects';
import { LESSONS } from '../data/lessons';
import { EXERCISES } from '../data/exercises';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { RankingStanding, WeeklySundayContest } from '../utils/weeklyContest';
import { sanitizeSearchQuery } from '../utils/inputSanitizer';
import { REFERRAL_BONUS_XP, validateStudentPseudo } from '../utils/studentAuth';
import { KADI_HERO_IMAGE_PATH } from './RealisticKadiAvatar';

interface HomeViewProps {
  profile: UserProfile | null;
  progress: UserProgress;
  isAuthenticated: boolean;
  isOnline?: boolean;
  missingPseudo?: boolean;
  overdueFlashcardsCount?: number;
  unlockedTrophiesCount?: number;
  sundayContest?: WeeklySundayContest;
  sundayCompleted?: boolean;
  rankingStanding?: RankingStanding;
  onNavigate: (view: AppView) => void;
  onOpenSubject: (view: 'cours' | 'exercices' | 'quiz' | 'revisions', subjectId: SubjectId) => void;
  onOpenSubjectPage: (subjectId: SubjectId) => void;
  onOpenLesson?: (subjectId: SubjectId, lessonId: string) => void;
  onOpenProfKadi?: () => void;
  onSignIn: () => void;
  onOpenInvite: () => void;
  onSavePseudo?: (pseudo: string) => Promise<void>;
}

interface MenuTile {
  id: AppView;
  label: string;
  icon: typeof Home;
  requiresFullAccess?: boolean;
}

const MENU_TILES: MenuTile[] = [
  { id: 'accueil', label: 'Accueil', icon: Home },
  { id: 'cours', label: 'Cours', icon: BookOpen },
  { id: 'exercices', label: 'Exercices', icon: ClipboardCheck },
  { id: 'quiz', label: 'Quiz', icon: HelpCircle },
  { id: 'jeux', label: 'Jeux', icon: Gamepad2 },
  { id: 'annales', label: 'Annales BEPC/7e', icon: FileText },
  { id: 'revisions', label: 'Révisions', icon: Layers },
  { id: 'langues', label: 'Langues', icon: Globe },
  { id: 'oral', label: 'Coach Oral', icon: Mic, requiresFullAccess: true },
  { id: 'concours', label: 'Concours', icon: Trophy, requiresFullAccess: true },
  { id: 'defis', label: 'Défis & Groupes', icon: Users, requiresFullAccess: true },
  { id: 'devoir-photo', label: 'Photo de devoir', icon: Camera, requiresFullAccess: true },
  { id: 'studio', label: 'Studio IA', icon: Sparkles, requiresFullAccess: true },
  { id: 'tech', label: 'Tech & IA', icon: Cpu },
  { id: 'suivi', label: 'Prof & Parent', icon: HeartHandshake, requiresFullAccess: true },
  { id: 'orientation', label: 'Orientation', icon: Compass },
  { id: 'classement', label: 'Classement', icon: BarChart3, requiresFullAccess: true },
  { id: 'profil', label: 'Profil', icon: User },
];

export function HomeView({
  profile,
  progress,
  isAuthenticated,
  isOnline = true,
  missingPseudo = false,
  overdueFlashcardsCount = 0,
  sundayContest,
  sundayCompleted = false,
  rankingStanding = 'protege',
  onNavigate,
  onOpenSubject,
  onOpenSubjectPage,
  onOpenLesson,
  onOpenProfKadi,
  onSignIn,
  onSavePseudo,
}: HomeViewProps) {
  const [heroFailed, setHeroFailed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchWarning, setSearchWarning] = useState('');
  const [pseudoInput, setPseudoInput] = useState('');
  const [pseudoBusy, setPseudoBusy] = useState(false);
  const [pseudoError, setPseudoError] = useState('');
  const [showAllSubjects, setShowAllSubjects] = useState(false);
  const [pwaFeedback, setPwaFeedback] = useState('');
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const firstName = profile?.displayName?.split(' ')[0] || 'Élève';
  const hasFullAccess = isAuthenticated && isOnline;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { subjects: [], lessons: [], exercises: [] };

    const subjects = SUBJECTS.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.shortName.toLowerCase().includes(q) ||
        s.group.toLowerCase().includes(q)
    ).slice(0, 4);

    const lessons = LESSONS.filter(
      (l) => l.title.toLowerCase().includes(q) || l.summary.toLowerCase().includes(q)
    ).slice(0, 5);

    const exercises = EXERCISES.filter(
      (ex) => ex.title.toLowerCase().includes(q) || ex.statement.toLowerCase().includes(q)
    ).slice(0, 4);

    return { subjects, lessons, exercises };
  }, [searchQuery]);

  const hasSearchQuery = searchQuery.trim().length > 0;
  const hasSearchResults =
    searchResults.subjects.length > 0 ||
    searchResults.lessons.length > 0 ||
    searchResults.exercises.length > 0;

  const handlePwaActivate = async () => {
    if (isInstalled) {
      setPwaFeedback('Déjà installé et prêt hors ligne.');
      return;
    }
    if (isInstallable) {
      await install();
      return;
    }
    if (isIOS) {
      setPwaFeedback('Sur iPhone : Partager → Sur l’écran d’accueil.');
      return;
    }
    setPwaFeedback('Mode hors ligne prêt.');
  };

  return (
    <div className="space-y-6 animate-page-enter">
      {/* Royal Blue Hero Banner with Realistic Macil */}
      <section className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#0B1E78] via-[#1230A8] to-[#1D4ED8] text-white shadow-[0_14px_34px_rgba(17,45,152,0.22)]">
        {/* Subtle decorative dot pattern */}
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.75) 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        />

        <div className="relative grid grid-cols-12 items-center min-h-[180px]">
          {/* Left Copy */}
          <div className="col-span-7 p-4 space-y-2.5 z-10">
            <p className="text-[11px] font-medium text-blue-100">
              Bonjour · {profile?.gradeLevel || '10e'} année
            </p>
            <h1 className="font-display text-[20px] font-semibold leading-[1.15] tracking-tight text-white">
              Prêt à apprendre, {firstName} ?
            </h1>
            <p className="text-[11.5px] text-blue-100/90 leading-snug">
              Continue tes cours, gagne des XP et vise le sommet !
            </p>
            <div className="pt-0.5">
              <button
                type="button"
                onClick={() => onNavigate('cours')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#1230A8] bg-white rounded-full active:scale-95 transition-transform shadow-sm whitespace-nowrap"
              >
                <span>Continuer</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Right Realistic Macil Render */}
          <div className="col-span-5 relative self-stretch flex items-end justify-end overflow-hidden">
            {!heroFailed ? (
              <>
                <img
                  src={KADI_HERO_IMAGE_PATH}
                  alt="Macil prêt à t’aider"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroFailed(true)}
                  className="w-full h-full object-cover object-center scale-110 min-h-[180px]"
                />
                {/* Smooth left edge fade so owl blends seamlessly into the blue card */}
                <div
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-[#1230A8] via-[#1230A8]/45 to-transparent pointer-events-none"
                />
              </>
            ) : (
              <div className="w-full h-full flex items-center justify-center p-4 text-white/80">
                <Sparkles className="w-12 h-12" aria-hidden="true" />
              </div>
            )}

            {/* Speech bubble button opening Macil virtual teacher */}
            <button
              type="button"
              onClick={() => onOpenProfKadi?.()}
              className="absolute top-3 right-2.5 bg-white text-[#0F172A] text-[10px] font-semibold px-2.5 py-1.5 rounded-xl rounded-br-sm shadow-md active:scale-95 transition-transform text-left leading-tight z-10"
            >
              Macil est là !
            </button>
          </div>
        </div>
      </section>

      {/* Limited Access or Missing Pseudo Banners */}
      {!hasFullAccess && (
        <section
          aria-label="Mode accès limité"
          className="rounded-2xl border border-[#CBD5E1] bg-white px-4 py-3.5 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#F1F5F9] text-[#475569] flex items-center justify-center shrink-0">
              <WifiOff className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#0F172A]">
                {!isAuthenticated ? 'Accès limité sans compte' : 'Mode hors ligne'}
              </p>
              <p className="text-[11px] text-[#64748B] leading-snug">
                Connecte-toi pour tout débloquer.
              </p>
            </div>
          </div>
          {!isAuthenticated && (
            <button
              type="button"
              onClick={onSignIn}
              className="px-3 py-1.5 text-[11px] font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] shrink-0 whitespace-nowrap"
            >
              Se connecter
            </button>
          )}
        </section>
      )}

      {isAuthenticated && missingPseudo && onSavePseudo && (
        <section
          aria-label="Message EduGui pseudo requis"
          data-testid="missing-pseudo-banner"
          className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4 space-y-2.5"
        >
          <div className="space-y-1">
            <p className="text-xs font-bold text-[#92400E]">
              Choisis ton pseudo
            </p>
            <p className="text-xs text-[#78350F] leading-relaxed">
              Ajoute un pseudo pour te connecter vite et gagner +{REFERRAL_BONUS_XP} XP par parrainage.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={pseudoInput}
              onChange={(e) => {
                setPseudoInput(e.target.value);
                setPseudoError('');
              }}
              maxLength={24}
              placeholder="Ex. aminata_24"
              aria-label="Nouveau pseudo"
              className="flex-1 min-w-0 px-3 py-2 text-xs bg-white border border-[#FCD34D] rounded-lg text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30"
            />
            <button
              type="button"
              disabled={pseudoBusy}
              onClick={() => {
                const check = validateStudentPseudo(pseudoInput);
                if (!check.ok) {
                  setPseudoError(check.error);
                  return;
                }
                setPseudoBusy(true);
                setPseudoError('');
                void onSavePseudo(check.value)
                  .then(() => {
                    setPseudoInput('');
                  })
                  .catch((err) => {
                    setPseudoError(err instanceof Error ? err.message : 'Enregistrement impossible.');
                  })
                  .finally(() => setPseudoBusy(false));
              }}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-50 shrink-0"
            >
              {pseudoBusy ? '…' : 'Enregistrer'}
            </button>
          </div>
          {pseudoError && <p className="text-[11px] font-semibold text-red-700">{pseudoError}</p>}
        </section>
      )}

      {/* Search Bar */}
      <section className="relative" aria-label="Recherche rapide">
        <div className="relative flex items-center">
          <Search
            className="w-4 h-4 text-[#64748B] absolute left-4 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            maxLength={80}
            value={searchQuery}
            onChange={(e) => {
              const res = sanitizeSearchQuery(e.target.value, 80);
              if (res.blocked) {
                setSearchWarning('Recherche non autorisée.');
                return;
              }
              setSearchWarning('');
              setSearchQuery(res.query);
            }}
            placeholder="Rechercher un cours, un exercice..."
            aria-label="Rechercher un cours, un exercice"
            className="w-full h-12 pl-11 pr-10 rounded-xl bg-[#EAEFF7] text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] focus:bg-white transition-colors"
          />
          {hasSearchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSearchWarning('');
              }}
              aria-label="Effacer la recherche"
              className="absolute right-3 p-1 text-[#64748B] hover:text-[#0F172A]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
        {searchWarning && (
          <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
            {searchWarning}
          </p>
        )}

        {/* Live Search Dropdown */}
        {hasSearchQuery && (
          <div className="absolute inset-x-0 top-14 z-20 bg-white border border-[#E2E6ED] rounded-2xl shadow-xl p-4 space-y-3 max-h-[360px] overflow-y-auto">
            {!hasSearchResults ? (
              <p className="text-xs text-[#64748B] text-center py-4">
                Aucun résultat pour « {searchQuery.trim()} ».
              </p>
            ) : (
              <>
                {searchResults.subjects.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold text-[#64748B]">Matières</p>
                    <div className="grid grid-cols-1 gap-1.5">
                      {searchResults.subjects.map((subj) => (
                        <button
                          key={subj.id}
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            onOpenSubjectPage(subj.id);
                          }}
                          className="text-left px-3 py-2 rounded-lg hover:bg-[#EFF6FF] text-sm font-medium text-[#0F172A] flex items-center justify-between"
                        >
                          <span>{subj.name}</span>
                          <span className="text-xs text-[#64748B]">Coeff. {subj.bepcCoeff}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {searchResults.lessons.length > 0 && (
                  <div className="space-y-1 pt-2 border-t border-[#F1F5F9]">
                    <p className="text-[11px] font-semibold text-[#64748B]">Fiches de cours</p>
                    {searchResults.lessons.map((lesson) => (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          if (onOpenLesson) onOpenLesson(lesson.subjectId, lesson.id);
                          else onOpenSubject('cours', lesson.subjectId);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#EFF6FF] flex items-center justify-between gap-3"
                      >
                        <span className="text-sm font-medium text-[#0F172A] truncate">
                          {lesson.title}
                        </span>
                        <span className="text-xs text-[#64748B] shrink-0">
                          {lesson.gradeLevel}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.exercises.length > 0 && (
                  <div className="space-y-1 pt-2 border-t border-[#F1F5F9]">
                    <p className="text-[11px] font-semibold text-[#64748B]">Exercices</p>
                    {searchResults.exercises.map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          onOpenSubject('exercices', ex.subjectId);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#EFF6FF] flex items-center justify-between gap-3"
                      >
                        <span className="text-sm font-medium text-[#0F172A] truncate">
                          {ex.title}
                        </span>
                        <span className="text-xs text-[#64748B] shrink-0">{ex.difficulty}</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </section>

      {/* Menu 3x6 Icon Grid matching the requested navigation */}
      <section className="space-y-4" aria-label="Menu principal">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold text-[#0F172A]">Menu</h2>
          <button
            type="button"
            onClick={() => setShowAllSubjects((v) => !v)}
            className="text-sm font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap"
          >
            {showAllSubjects ? 'Masquer matières' : 'Tout voir'}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-y-4 gap-x-2.5">
          {MENU_TILES.map((tile) => {
            const Icon = tile.icon;
            const isActive = tile.id === 'accueil';
            const isLocked = Boolean(tile.requiresFullAccess && !hasFullAccess);
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => onNavigate(tile.id)}
                className={`relative group flex flex-col items-center justify-start gap-1.5 rounded-2xl py-2.5 px-1.5 min-h-[82px] transition-colors active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                  isActive ? 'bg-[#E3EBF9]' : isLocked ? 'opacity-75' : 'active:bg-[#E8F0FD]'
                }`}
              >
                <span
                  className={`relative w-12 h-12 rounded-2xl flex items-center justify-center ${
                    isActive
                      ? 'bg-[#D3E2FA] text-[#1D4ED8]'
                      : isLocked
                      ? 'bg-[#E2E8F0] text-[#64748B]'
                      : 'bg-[#E6ECF5] text-[#1E3A8A]'
                  }`}
                >
                  <Icon className="w-6 h-6" strokeWidth={1.9} aria-hidden="true" />
                  {isLocked && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-white border border-[#CBD5E1] flex items-center justify-center text-[#475569]">
                      <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                    </span>
                  )}
                </span>
                <span
                  className={`text-[11.5px] text-center leading-tight line-clamp-2 ${
                    isActive ? 'font-bold text-[#0F172A]' : 'font-semibold text-[#1E293B]'
                  }`}
                >
                  {tile.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Compact Sunday Contest & Overdue Reminders */}
      {(overdueFlashcardsCount > 0 || (sundayContest && !sundayCompleted)) && (
        <section className="grid grid-cols-1 gap-3">
          {sundayContest && !sundayCompleted && (
            <button
              type="button"
              onClick={() => onNavigate('concours')}
              className={`text-left rounded-2xl border p-4 flex items-center justify-between gap-3 transition-colors ${
                rankingStanding === 'declasse'
                  ? 'bg-rose-50 border-rose-200 hover:bg-rose-100/60'
                  : 'bg-white border-[#E2E6ED] hover:border-[#1D4ED8]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    rankingStanding === 'declasse'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-[#FEF3C7] text-[#B45309]'
                  }`}
                >
                  <Trophy className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F172A] truncate">
                    {sundayContest.title}
                  </p>
                  <p className="text-xs text-[#475569] truncate">
                    {sundayContest.sundayLabel} · Bonus +{sundayContest.xpReward + sundayContest.winBonusXp} XP · Absent : -{sundayContest.penaltyPoints} pts
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
            </button>
          )}

          {overdueFlashcardsCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('revisions')}
              className="text-left rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] hover:bg-[#FEF3C7]/70 p-4 flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-amber-100 text-[#B45309] flex items-center justify-center shrink-0">
                  <Layers className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {overdueFlashcardsCount} flashcard{overdueFlashcardsCount > 1 ? 's' : ''} à réviser
                  </p>
                  <p className="text-xs text-[#64748B]">Garde ta mémoire fraîche aujourd’hui</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#B45309] shrink-0" aria-hidden="true" />
            </button>
          )}
        </section>
      )}

      {/* Expandable 9 Subjects Section */}
      {showAllSubjects && (
        <section className="space-y-3 animate-page-enter" aria-label="Vos 9 matières">
          <h3 className="font-display text-xl font-semibold text-[#0F172A]">
            Vos 9 matières
          </h3>
          <div className="grid grid-cols-1 gap-3">
            {SUBJECTS.map((subject) => {
              const subjLessons = LESSONS.filter((l) => l.subjectId === subject.id);
              const masteredCount = subjLessons.filter((l) =>
                progress.masteredLessonIds.includes(l.id)
              ).length;
              const pct =
                subjLessons.length > 0
                  ? Math.round((masteredCount / subjLessons.length) * 100)
                  : 0;

              return (
                <button
                  key={subject.id}
                  type="button"
                  onClick={() => onOpenSubjectPage(subject.id)}
                  className="text-left bg-white border border-[#E2E6ED] rounded-xl p-4 hover:border-[#1D4ED8]/60 transition-colors space-y-2.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span style={{ color: subject.accentHex }} className="font-semibold">
                      {subject.group} · Coeff. {subject.bepcCoeff}
                    </span>
                    <span className="font-mono text-[#64748B] tabular-nums">{pct}%</span>
                  </div>
                  <p className="font-display text-base font-semibold text-[#0F172A]">
                    {subject.name}
                  </p>
                  <div className="h-1.5 w-full bg-[#F1F5F9] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: subject.accentHex }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* PWA Hors ligne Banner matching mockup */}
      <section className="rounded-2xl bg-[#E3ECF9] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <span className="w-11 h-11 rounded-2xl bg-white/80 text-[#1D4ED8] flex items-center justify-center shrink-0 shadow-xs">
            <Download className="w-5 h-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#0F172A]">Mode hors ligne</p>
            <p className="text-xs text-[#475569]">
              {pwaFeedback || 'Accède à tes cours même sans connexion'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handlePwaActivate()}
          className="px-5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-full hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          {isInstalled ? 'Actif' : 'Activer'}
        </button>
      </section>
    </div>
  );
}
