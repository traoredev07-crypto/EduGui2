import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BellRing,
  CheckCircle2,
  Copy,
  Gift,
  Lock,
  LogOut,
  Trophy,
  UserPlus,
} from 'lucide-react';
import type {
  ActivityHistoryItem,
  GradeLevel,
  ReminderSettings,
  UserProfile,
  UserProgress,
} from '../types';
import { SUBJECTS, getSubjectLabel } from '../data/subjects';
import {
  BADGE_CATALOG,
  evaluateUnlockedTrophies,
  getAcademicRankTitle,
  isValidDisplayName,
  sanitizeDisplayName,
  TROPHY_CATALOG,
} from '../utils/learning';
import { REFERRAL_BONUS_XP, validateStudentPseudo } from '../utils/studentAuth';
import { ThreeLearningCanvas } from './ThreeLearningCanvas';

interface ProfileViewProps {
  profile: UserProfile | null;
  progress: UserProgress;
  history: ActivityHistoryItem[];
  isAuthenticated: boolean;
  missingPseudo?: boolean;
  reminderSettings?: ReminderSettings;
  overdueFlashcardsCount?: number;
  onUpdateReminderSettings?: (next: ReminderSettings) => void;
  onRequestBrowserNotifications?: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onSaveProfile: (updates: { displayName: string; gradeLevel: GradeLevel; dailyGoalXp: number }) => Promise<void>;
  onSavePseudo?: (pseudo: string) => Promise<void>;
  onUpdateExamDate?: (dateStr: string) => void;
  onOpenInvite?: () => void;
}

export function ProfileView({
  profile,
  progress,
  history,
  isAuthenticated,
  missingPseudo = false,
  reminderSettings,
  overdueFlashcardsCount = 0,
  onUpdateReminderSettings,
  onRequestBrowserNotifications,
  onSignIn,
  onSignOut,
  onSaveProfile,
  onSavePseudo,
  onUpdateExamDate,
  onOpenInvite,
}: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(profile?.displayName || 'Élève');
  const [gradeLevel, setGradeLevel] = useState<GradeLevel>(profile?.gradeLevel || '10e');
  const [dailyGoalXp, setDailyGoalXp] = useState(profile?.dailyGoalXp || 100);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [pseudoInput, setPseudoInput] = useState('');
  const [pseudoBusy, setPseudoBusy] = useState(false);
  const [pseudoMsg, setPseudoMsg] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [selectedTrophyId, setSelectedTrophyId] = useState(TROPHY_CATALOG[0].id);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || 'Élève');
      setGradeLevel(profile.gradeLevel || '10e');
      setDailyGoalXp(profile.dailyGoalXp || 100);
    }
  }, [profile]);

  const unlockedTrophies = useMemo(() => evaluateUnlockedTrophies(progress), [progress]);
  const unlockedTrophyIds = useMemo(
    () => new Set(unlockedTrophies.map((t) => t.id)),
    [unlockedTrophies]
  );
  const activeTrophy =
    TROPHY_CATALOG.find((t) => t.id === selectedTrophyId) || TROPHY_CATALOG[0];
  const isActiveTrophyUnlocked = unlockedTrophyIds.has(activeTrophy.id);
  const bestStreak = progress.bestQuizWinStreak || progress.consecutiveQuizPasses || 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeDisplayName(displayName);
    if (!isValidDisplayName(clean)) {
      setStatusMsg('Le pseudo doit contenir entre 2 et 50 caractères.');
      return;
    }
    setSaving(true);
    setStatusMsg('');
    try {
      await onSaveProfile({ displayName: clean, gradeLevel, dailyGoalXp });
      setStatusMsg('Profil mis à jour.');
    } catch {
      setStatusMsg('Impossible de sauvegarder vos modifications.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#0F172A]">
            Profil et progression
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            {getAcademicRankTitle(progress.totalXp)} · {progress.totalXp.toLocaleString('fr-FR')} XP cumulés
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenInvite && (
            <button
              type="button"
              onClick={onOpenInvite}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#1D4ED8] bg-[#EFF6FF] rounded-lg hover:bg-blue-100"
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Inviter des amis</span>
            </button>
          )}
          {isAuthenticated ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#475569] bg-white border border-[#E2E6ED] rounded-lg hover:text-rose-700 hover:border-rose-200"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Déconnexion</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF]"
            >
              Se connecter
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-5">
          <h2 className="font-display text-xl font-semibold text-[#0F172A]">
            Paramètres du compte
          </h2>
          {isAuthenticated && (!profile?.pseudo || missingPseudo) && onSavePseudo && (
            <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 space-y-2.5">
              <p className="text-xs font-bold text-[#92400E]">
                Choisis ton pseudo
              </p>
              <p className="text-xs text-[#78350F] leading-relaxed">
                Ajoute un pseudo pour gagner +{REFERRAL_BONUS_XP} XP par parrainage.
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={pseudoInput}
                  onChange={(e) => {
                    setPseudoInput(e.target.value);
                    setPseudoMsg('');
                  }}
                  maxLength={24}
                  placeholder="Ex. aminata_24"
                  className="flex-1 min-w-0 px-3 py-2 text-xs bg-white border border-[#FCD34D] rounded-lg"
                />
                <button
                  type="button"
                  disabled={pseudoBusy}
                  onClick={() => {
                    const check = validateStudentPseudo(pseudoInput);
                    if (!check.ok) {
                      setPseudoMsg(check.error);
                      return;
                    }
                    setPseudoBusy(true);
                    setPseudoMsg('');
                    void onSavePseudo(check.value)
                      .then(() => {
                        setPseudoInput('');
                        setPseudoMsg('Pseudo enregistré !');
                      })
                      .catch((err) => {
                        setPseudoMsg(err instanceof Error ? err.message : 'Erreur lors de l’enregistrement.');
                      })
                      .finally(() => setPseudoBusy(false));
                  }}
                  className="px-3 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-50 shrink-0"
                >
                  {pseudoBusy ? '…' : 'Valider'}
                </button>
              </div>
              {pseudoMsg && <p className="text-[11px] font-medium text-[#92400E]">{pseudoMsg}</p>}
            </div>
          )}

          {isAuthenticated && profile && (
            <div className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF]/70 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1E3A8A]">
                  <Gift className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                  <span>Parrainage (+{REFERRAL_BONUS_XP} XP / ami)</span>
                </span>
                {profile.pseudo && (
                  <span className="text-xs font-mono font-semibold text-[#1D4ED8]">
                    @{profile.pseudo}
                  </span>
                )}
              </div>
              {profile.referralCode && (
                <div className="flex items-center justify-between gap-2 bg-white border border-[#DBEAFE] rounded-lg px-3 py-2">
                  <div>
                    <p className="text-[10px] text-[#64748B]">Ton code parrain</p>
                    <p className="text-xs font-mono font-bold text-[#0F172A]">
                      {profile.referralCode}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (profile.referralCode && typeof navigator !== 'undefined' && navigator.clipboard) {
                        void navigator.clipboard.writeText(profile.referralCode).then(() => {
                          setCopiedCode(true);
                          window.setTimeout(() => setCopiedCode(false), 1800);
                        });
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#1D4ED8] bg-[#EFF6FF] rounded-md"
                  >
                    <Copy className="w-3 h-3" aria-hidden="true" />
                    <span>{copiedCode ? 'Copié' : 'Copier'}</span>
                  </button>
                </div>
              )}
              <p className="text-[11px] text-[#475569]">
                Filleuls inscrits : <span className="font-semibold text-[#0F172A]">{profile.referralsCount || 0}</span> · Bonus reçu :{' '}
                <span className="font-semibold text-emerald-700">+{profile.referralBonusXp || 0} XP</span>
              </p>
            </div>
          )}

          {!isAuthenticated ? (
            <div className="space-y-3">
              <p className="text-sm text-[#475569] leading-relaxed">
                Mode limité hors connexion. Connecte-toi pour tout débloquer.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="w-full py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF]"
              >
                Créer un compte / Se connecter
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="profile-name" className="text-xs font-semibold text-[#0F172A] block">
                  Nom complet
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={50}
                  className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="profile-grade" className="text-xs font-semibold text-[#0F172A] block">
                    Classe
                  </label>
                  <select
                    id="profile-grade"
                    value={gradeLevel}
                    onChange={(e) => setGradeLevel(e.target.value as GradeLevel)}
                    className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg"
                  >
                    <option value="7e">7e année</option>
                    <option value="8e">8e année</option>
                    <option value="9e">9e année</option>
                    <option value="10e">10e année (BEPC)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="profile-goal" className="text-xs font-semibold text-[#0F172A] block">
                    Objectif XP / jour
                  </label>
                  <input
                    id="profile-goal"
                    type="number"
                    min={20}
                    max={2000}
                    step={10}
                    value={dailyGoalXp}
                    onChange={(e) => setDailyGoalXp(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg tabular-nums"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-60"
              >
                {saving ? 'Enregistrement…' : 'Enregistrer le profil'}
              </button>
              {statusMsg && <p className="text-xs text-[#475569]">{statusMsg}</p>}
            </form>
          )}

          {onUpdateExamDate && (
            <div className="pt-4 border-t border-[#E2E6ED] space-y-2">
              <label htmlFor="exam-target-date" className="text-xs font-semibold text-[#0F172A] block">
                Date cible du BEPC / Examen de passage
              </label>
              <input
                id="exam-target-date"
                type="date"
                value={progress.examTargetDate || ''}
                onChange={(e) => onUpdateExamDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg"
              />
            </div>
          )}

          {reminderSettings && onUpdateReminderSettings && (
            <div className="pt-4 border-t border-[#E2E6ED] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#0F172A] flex items-center gap-1.5">
                  <BellRing className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                  <span>Rappels quotidiens flashcards</span>
                </p>
                <label className="inline-flex items-center gap-1.5 text-xs text-[#475569] cursor-pointer">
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
                  <span>Actif</span>
                </label>
              </div>
              <p className="text-xs text-[#64748B]">
                {overdueFlashcardsCount > 0
                  ? `${overdueFlashcardsCount} carte${overdueFlashcardsCount > 1 ? 's' : ''} en retard actuellement.`
                  : 'Toutes vos cartes sont à jour.'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="profile-reminder-time" className="text-xs text-[#475569]">
                  Heure :
                </label>
                <input
                  id="profile-reminder-time"
                  type="time"
                  value={`${String(reminderSettings.hour).padStart(2, '0')}:${String(
                    reminderSettings.minute
                  ).padStart(2, '0')}`}
                  onChange={(e) => {
                    const [h, m] = e.target.value.split(':').map((n) => Number(n));
                    if (Number.isFinite(h) && Number.isFinite(m)) {
                      onUpdateReminderSettings({ ...reminderSettings, hour: h, minute: m });
                    }
                  }}
                  className="px-2.5 py-1.5 text-xs font-mono bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg"
                />
                {onRequestBrowserNotifications && (
                  <button
                    type="button"
                    onClick={onRequestBrowserNotifications}
                    className="px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] bg-[#EFF6FF] rounded-lg hover:bg-[#DBEAFE] transition-colors"
                  >
                    {reminderSettings.browserNotifications
                      ? 'Notifications actives'
                      : 'Activer notifications'}
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        <section className="lg:col-span-7 bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-5">
          <h2 className="font-display text-xl font-semibold text-[#0F172A]">
            Points par matière
          </h2>
          <div className="space-y-3.5">
            {SUBJECTS.map((s) => {
              const xp = progress.subjectXp[s.id] || 0;
              const pct = Math.min(100, Math.round((xp / 300) * 100));
              return (
                <div key={s.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#0F172A]">
                      {s.name}{' '}
                      <span className="text-[#64748B]">(coeff {s.bepcCoeff})</span>
                    </span>
                    <span className="font-mono text-[#475569] tabular-nums">{xp} XP</span>
                  </div>
                  <div className="h-2 w-full bg-[#F1F5F9] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: s.accentHex }}
                    />
                  </div>
                </div>
              );
            })}
            <div className="space-y-1 pt-2 border-t border-[#F1F5F9]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#0F172A]">Laboratoires Tech &amp; IA (Hors programme)</span>
                <span className="font-mono text-[#475569] tabular-nums">{progress.subjectXp['tech'] || 0} XP</span>
              </div>
              <div className="h-2 w-full bg-[#F1F5F9] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300 bg-[#6D28D9]"
                  style={{ width: `${Math.min(100, Math.round(((progress.subjectXp['tech'] || 0) / 160) * 100))}%` }}
                />
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#0F172A]">Atelier Multilingue (7 langues)</span>
                <span className="font-mono text-[#475569] tabular-nums">{progress.subjectXp['langues'] || 0} XP</span>
              </div>
              <div className="h-2 w-full bg-[#F1F5F9] rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300 bg-[#0F766E]"
                  style={{ width: `${Math.min(100, Math.round(((progress.subjectXp['langues'] || 0) / 120) * 100))}%` }}
                />
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Virtual 3D Trophies Showcase */}
      <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#0F172A] flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#B45309]" aria-hidden="true" />
              <span>Trophées</span>
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Série actuelle : {progress.consecutiveQuizPasses || 0} quiz réussis d’affilée (record : {bestStreak}).
            </p>
          </div>
          <span className="text-xs text-[#64748B] font-mono tabular-nums">
            {unlockedTrophies.length}/{TROPHY_CATALOG.length} débloqués
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 rounded-xl border border-[#E2E6ED] bg-[#F8FAFC] overflow-hidden">
            <div className="h-[260px] w-full">
              <ThreeLearningCanvas
                model="trophy"
                tier={activeTrophy.tier}
                unlocked={isActiveTrophyUnlocked}
                caption={`Trophée 3D · ${activeTrophy.title}`}
              />
            </div>
            <div className="p-4 border-t border-[#E2E6ED] bg-white space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-wide text-[#64748B]">
                  {activeTrophy.tier}
                </span>
                <span
                  className={`font-semibold ${
                    isActiveTrophyUnlocked ? 'text-emerald-700' : 'text-[#64748B]'
                  }`}
                >
                  {isActiveTrophyUnlocked ? 'Débloqué' : 'Verrouillé'}
                </span>
              </div>
              <p className="font-display text-lg font-semibold text-[#0F172A]">
                {activeTrophy.title}
              </p>
              <p className="text-xs text-[#475569]">{activeTrophy.description}</p>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {TROPHY_CATALOG.map((trophy) => {
              const unlocked = unlockedTrophyIds.has(trophy.id);
              const currentValue =
                trophy.unlockType === 'xp' ? progress.totalXp : bestStreak;
              const pct = Math.min(
                100,
                Math.round((currentValue / Math.max(1, trophy.threshold)) * 100)
              );
              const selected = trophy.id === activeTrophy.id;
              return (
                <button
                  key={trophy.id}
                  type="button"
                  onClick={() => setSelectedTrophyId(trophy.id)}
                  className={`text-left p-4 rounded-xl border transition-all space-y-2 ${
                    selected
                      ? 'border-[#1D4ED8] bg-[#EFF6FF]/60 ring-1 ring-[#1D4ED8]/20'
                      : unlocked
                      ? 'border-emerald-200 bg-emerald-50/40 hover:border-emerald-400'
                      : 'border-[#E2E6ED] bg-[#F8FAFC] hover:border-[#CBD5E1]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="uppercase font-mono font-semibold text-[#475569]">
                      {trophy.tier}
                    </span>
                    {unlocked ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-[#94A3B8]" aria-hidden="true" />
                    )}
                  </div>
                  <p className="text-sm font-semibold text-[#0F172A]">{trophy.title}</p>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-mono text-[#64748B]">
                      <span>
                        {trophy.unlockType === 'xp'
                          ? `${currentValue}/${trophy.threshold} XP`
                          : `${currentValue}/${trophy.threshold} quiz`}
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          unlocked ? 'bg-emerald-600' : 'bg-[#1D4ED8]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Badges */}
      <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-[#0F172A]">Badges</h2>
          <span className="text-xs text-[#64748B] font-mono tabular-nums">
            {progress.badges.length}/{BADGE_CATALOG.length} débloqués
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {BADGE_CATALOG.map((badge) => {
            const unlocked = progress.badges.includes(badge.id);
            return (
              <div
                key={badge.id}
                className={`p-4 rounded-xl border flex items-start gap-3 ${
                  unlocked
                    ? 'bg-[#EFF6FF]/60 border-[#BFDBFE]'
                    : 'bg-[#F8FAFC] border-[#E2E6ED] opacity-65'
                }`}
              >
                {unlocked ? (
                  <CheckCircle2 className="w-5 h-5 text-[#1D4ED8] shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <Award className="w-5 h-5 text-[#94A3B8] shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">{badge.title}</p>
                  <p className="text-xs text-[#475569] mt-0.5">{badge.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* History */}
      <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#0F172A]">
          Activités récentes
        </h2>
        {history.length === 0 ? (
          <p className="text-sm text-[#64748B]">
            Aucune activité récente.
          </p>
        ) : (
          <div className="divide-y divide-[#F1F5F9]">
            {history.slice(0, 12).map((item) => (
              <div key={item.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-[#0F172A] truncate">{item.title}</p>
                  <p className="text-xs text-[#64748B]">
                    {getSubjectLabel(item.subjectId)}
                    {typeof item.scoreOutOf20 === 'number'
                      ? ` · ${item.scoreOutOf20.toFixed(1)}/20`
                      : ''}
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums shrink-0">
                  +{item.xpEarned} XP
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
