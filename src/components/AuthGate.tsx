import { useState, type FormEvent } from 'react';
import {
  AtSign,
  Eye,
  EyeOff,
  Gift,
  GraduationCap,
  User,
  UserCheck,
  WifiOff,
} from 'lucide-react';
import type { GradeLevel, UserRole } from '../types';
import { GRADE_LABELS, GRADE_LEVELS, isValidDisplayName } from '../utils/learning';
import { APP_LOGO_PATH, HERO_IMAGE_PATH } from '../data/subjects';
import { mapSupabaseAuthError, type SupabaseUser } from '../services/supabaseService';
import { evaluatePasswordStrength } from '../utils/passwordStrength';
import {
  normalizeReferralCode,
  REFERRAL_BONUS_XP,
  validateStudentPseudo,
} from '../utils/studentAuth';
import { containsUnsafeSqlOrScriptPayload } from '../utils/inputSanitizer';
import { PWAInstallButton } from './PWAControls';

type AuthMode = 'signup' | 'login';

interface AuthGateProps {
  authReady: boolean;
  user: SupabaseUser | null;
  needsRegistration: boolean;
  inviteCode?: string;
  onNameSignIn: (displayName: string, password: string) => Promise<void>;
  onNameSignUp: (
    displayName: string,
    pseudo: string,
    gradeLevel: GradeLevel,
    password: string,
    referralCode?: string
  ) => Promise<void>;
  onContinueLimited: () => void;
  onSignOut: () => Promise<void> | void;
  onCompleteRegistration: (form: {
    displayName: string;
    gradeLevel: GradeLevel;
    dailyGoalXp: number;
    role: UserRole;
    school?: string;
  }) => Promise<void>;
}

export function AuthGate({
  authReady,
  user,
  needsRegistration,
  inviteCode,
  onNameSignIn,
  onNameSignUp,
  onContinueLimited,
  onSignOut,
  onCompleteRegistration,
}: AuthGateProps) {
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [gradeLevel, setGradeLevel] = useState<GradeLevel>(user?.gradeLevel || '10e');
  const [role, setRole] = useState<UserRole>('eleve');
  const [school, setSchool] = useState('');
  const [dailyGoalXp, setDailyGoalXp] = useState(120);
  const [submitting, setSubmitting] = useState(false);

  const [authMode, setAuthMode] = useState<AuthMode>('signup');
  const [fullName, setFullName] = useState('');
  const [pseudo, setPseudo] = useState('');
  const [referralCode, setReferralCode] = useState(inviteCode || '');
  const [signupGrade, setSignupGrade] = useState<GradeLevel>('10e');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [heroFailed, setHeroFailed] = useState(false);

  if (!authReady) {
    return (
      <div className="min-h-[65vh] flex flex-col items-center justify-center text-center px-4">
        <div className="w-10 h-10 rounded-full border-2 border-[#1D4ED8] border-t-transparent animate-spin mb-4" />
        <p className="text-sm font-medium text-[#0F172A]">
          Chargement...
        </p>
      </div>
    );
  }

  // Fallback registration view only if an older account has no grade saved yet
  if (user && needsRegistration) {
    const handleSubmit = async (e: FormEvent) => {
      e.preventDefault();
      const effectiveName = displayName || user.displayName || fullName;
      if (!isValidDisplayName(effectiveName) || containsUnsafeSqlOrScriptPayload(effectiveName)) {
        setErrorMsg('Saisis un nom complet valide (2 à 50 caractères).');
        return;
      }
      if (school && containsUnsafeSqlOrScriptPayload(school)) {
        setErrorMsg('Texte invalide dans le champ établissement.');
        return;
      }
      setErrorMsg('');
      setSubmitting(true);
      try {
        await onCompleteRegistration({
          displayName: effectiveName,
          gradeLevel,
          dailyGoalXp,
          role,
          school,
        });
      } catch {
        setErrorMsg('Impossible de finaliser le profil pour le moment. Réessaie.');
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <section className="bg-white border border-[#E2E6ED] rounded-2xl p-5 space-y-5 animate-page-enter">
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E6ED] pb-4">
          <div>
            <p className="text-[11px] font-semibold text-[#1D4ED8] flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Profil élève</span>
            </p>
            <h1 className="mt-1 font-display text-xl font-semibold text-[#0F172A]">
              Choisis ta classe pour commencer
            </h1>
          </div>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="text-xs font-medium text-[#64748B] hover:text-[#0F172A] whitespace-nowrap"
          >
            Changer de compte
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="reg-name" className="block text-xs font-semibold text-[#0F172A]">
              Nom complet
            </label>
            <input
              id="reg-name"
              type="text"
              required
              minLength={2}
              maxLength={50}
              value={displayName || user.displayName || fullName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Ex. Mamadou Diallo"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-grade" className="block text-xs font-semibold text-[#0F172A]">
              Classe
            </label>
            <select
              id="reg-grade"
              value={gradeLevel}
              onChange={(e) => setGradeLevel(e.target.value as GradeLevel)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
            >
              {GRADE_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {GRADE_LABELS[lvl]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-role" className="block text-xs font-semibold text-[#0F172A]">
              Profil
            </label>
            <select
              id="reg-role"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
            >
              <option value="eleve">Élève (collège 7e–10e)</option>
              <option value="enseignant_parent">Enseignant / Parent</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="reg-school" className="block text-xs font-semibold text-[#0F172A]">
              Collège / Ville (optionnel)
            </label>
            <input
              id="reg-school"
              type="text"
              maxLength={80}
              value={school}
              onChange={(e) => setSchool(e.target.value)}
              placeholder="Ex. Collège Coleah · Conakry"
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
            />
          </div>

          <input
            type="hidden"
            value={dailyGoalXp}
            onChange={(e) => setDailyGoalXp(Number(e.target.value) || 100)}
          />

          {errorMsg && (
            <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-60 transition-colors"
          >
            {submitting ? 'Enregistrement...' : 'Entrer dans EduGui'}
          </button>
        </form>
      </section>
    );
  }

  const switchMode = (next: AuthMode) => {
    setAuthMode(next);
    setErrorMsg('');
  };

  const handleSubmitAuth = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = fullName.trim();
    if (
      containsUnsafeSqlOrScriptPayload(cleanName) ||
      containsUnsafeSqlOrScriptPayload(pseudo) ||
      containsUnsafeSqlOrScriptPayload(referralCode)
    ) {
      setErrorMsg('Saisie non autorisée.');
      return;
    }

    if (authMode === 'signup') {
      if (!isValidDisplayName(cleanName)) {
        setErrorMsg('Saisis ton nom complet (au moins 2 caractères).');
        return;
      }
      const pseudoCheck = validateStudentPseudo(pseudo);
      if (!pseudoCheck.ok) {
        setErrorMsg(pseudoCheck.error);
        return;
      }
    } else if (cleanName.replace(/^@+/, '').length < 2) {
      setErrorMsg('Saisis ton nom complet ou ton pseudo.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }

    const trimmedReferral = referralCode.trim();
    const safeReferral = trimmedReferral ? normalizeReferralCode(trimmedReferral) : '';
    if (authMode === 'signup' && trimmedReferral && !safeReferral) {
      setErrorMsg('Code parrain invalide.');
      return;
    }

    setAuthBusy(true);
    try {
      if (authMode === 'signup') {
        await onNameSignUp(
          cleanName,
          pseudo.trim(),
          signupGrade,
          password,
          safeReferral || undefined
        );
      } else {
        await onNameSignIn(cleanName, password);
      }
    } catch (err) {
      setErrorMsg(mapSupabaseAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  return (
    <div className="space-y-5 animate-page-enter" data-testid="auth-gate-locked">
      <section className="flex flex-col gap-5">
        <div className="flex flex-col justify-between bg-white border border-[#E2E6ED] rounded-2xl p-5 space-y-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#1D4ED8]">
              <GraduationCap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="text-[#1d51d8]">EduGui · Collège 7e à 10e (BEPC)</span>
            </div>

            <h1 className="font-display text-2xl font-semibold text-[#0F172A] leading-[1.15] tracking-tight">
              Inscris-toi ou connecte-toi
            </h1>

            {inviteCode && (
              <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl px-4 py-3 text-xs text-[#1E3A8A]">
                <span className="font-semibold">Invitation détectée ({inviteCode}) :</span>{' '}
                crée ton compte avec ce code pour offrir +{REFERRAL_BONUS_XP} XP à ton parrain.
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div
              role="tablist"
              aria-label="Mode d’accès"
              className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-xl"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'signup'}
                onClick={() => switchMode('signup')}
                className={`py-2.5 px-3 text-xs font-semibold rounded-lg transition-colors ${
                  authMode === 'signup'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                Créer un compte
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'login'}
                onClick={() => switchMode('login')}
                className={`py-2.5 px-3 text-xs font-semibold rounded-lg transition-colors ${
                  authMode === 'login'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                Connexion
              </button>
            </div>

            <form onSubmit={handleSubmitAuth} className="space-y-3.5" noValidate>
              <div className="space-y-1">
                <label htmlFor="auth-name" className="block text-xs font-semibold text-[#0F172A]">
                  {authMode === 'signup' ? 'Nom complet' : 'Pseudo ou nom complet'}
                </label>
                <div className="relative">
                  <User
                    className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={50}
                    autoComplete={authMode === 'signup' ? 'name' : 'username'}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={
                      authMode === 'signup'
                        ? 'Ex. Aminata Diallo'
                        : 'Ex. aminata_24 ou Aminata Diallo'
                    }
                    className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
                  />
                </div>
              </div>

              {authMode === 'signup' && (
                <>
                  <div className="space-y-1">
                    <label htmlFor="auth-pseudo" className="block text-xs font-semibold text-[#0F172A]">
                      Pseudo
                    </label>
                    <div className="relative">
                      <AtSign
                        className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-pseudo"
                        type="text"
                        required
                        minLength={3}
                        maxLength={24}
                        autoComplete="username"
                        value={pseudo}
                        onChange={(e) => setPseudo(e.target.value)}
                        placeholder="Ex. aminata_24"
                        className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
                      />
                    </div>
                    <p className="text-[11px] text-[#64748B]">
                      Sert aussi de code parrain.
                    </p>
                  </div>

                  <div className="space-y-1">
                    <label htmlFor="auth-grade" className="block text-xs font-semibold text-[#0F172A]">
                      Classe
                    </label>
                    <select
                      id="auth-grade"
                      value={signupGrade}
                      onChange={(e) => setSignupGrade(e.target.value as GradeLevel)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
                    >
                      {GRADE_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {GRADE_LABELS[lvl]}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div className="space-y-1">
                <label htmlFor="auth-password" className="block text-xs font-semibold text-[#0F172A]">
                  Mot de passe
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Au moins 6 caractères"
                    className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0F172A]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authMode === 'signup' && password.length > 0 && (() => {
                const strength = evaluatePasswordStrength(password);
                return (
                  <div className="space-y-1 pt-0.5">
                    <div className="flex items-center justify-between text-[11px] text-[#475569]">
                      <span>Robustesse du mot de passe</span>
                      <span className="font-semibold text-[#0F172A]">
                        {strength.label}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#E2E6ED] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-200 ${strength.barColor}`}
                        style={{ width: `${(strength.score / 4) * 100}%` }}
                      />
                    </div>
                  </div>
                );
              })()}

              {authMode === 'signup' && (
                <div className="space-y-1">
                  <label htmlFor="auth-referral" className="block text-xs font-semibold text-[#0F172A]">
                    Code du parrain (optionnel)
                  </label>
                  <div className="relative">
                    <Gift
                      className="w-4 h-4 text-[#1D4ED8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-referral"
                      type="text"
                      maxLength={32}
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value)}
                      placeholder="Ex. EDU-48A2C1 ou pseudo du parrain"
                      className="w-full pl-9 pr-3.5 py-2.5 text-sm bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
                    />
                  </div>
                  <p className="text-[11px] text-[#64748B]">
                    +{REFERRAL_BONUS_XP} XP offerts à ton parrain.
                  </p>
                </div>
              )}

              {errorMsg && (
                <p role="alert" className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5 leading-relaxed">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-3 px-5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-60 transition-colors"
              >
                {authBusy
                  ? 'Chargement...'
                  : authMode === 'signup'
                  ? 'Créer mon compte et commencer'
                  : 'Se connecter'}
              </button>
            </form>

            <div className="pt-2 border-t border-[#E2E6ED]">
              <button
                type="button"
                onClick={onContinueLimited}
                className="w-full py-2.5 px-4 text-xs font-semibold text-[#1E3A8A] bg-[#F1F5F9] hover:bg-[#E2E8F0] rounded-lg transition-colors inline-flex items-center justify-center gap-2"
              >
                <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Continuer sans connexion (accès limité)</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <PWAInstallButton />
            </div>
          </div>
        </div>

        <div className="relative rounded-2xl overflow-hidden border border-[#E2E6ED] bg-[#E2E8F0] min-h-[160px] max-h-[200px]">
          {!heroFailed ? (
            <img
              src={HERO_IMAGE_PATH}
              alt="Bureau d'étude EduGui pour le collège en Guinée"
              referrerPolicy="no-referrer"
              onError={() => setHeroFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-[#EFF6FF] to-[#E2E8F0] text-[#1E3A8A]">
              <GraduationCap className="w-12 h-12 mb-3 opacity-80" aria-hidden="true" />
              <p className="font-display text-lg font-semibold">EduGui</p>
            </div>
          )}

          <div className="absolute top-3 right-3 bg-white/95 backdrop-blur p-1.5 rounded-xl shadow-lg border border-white/40">
            <img src={APP_LOGO_PATH} alt="EduGui Logo" className="w-10 h-10 rounded-lg object-cover" />
          </div>
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent p-6 text-white space-y-1">
            <p className="text-xs font-medium text-slate-200">
              Programme national guinéen · 7e à 10e (BEPC)
            </p>
            <p className="font-display text-xl font-semibold">
              EduGui
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
