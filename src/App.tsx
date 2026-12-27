import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  HelpCircle,
  Home,
  Lock,
  Menu,
  Sparkles,
  User as UserIcon,
  X,
  Zap,
} from 'lucide-react';
import type {
  ActivityHistoryItem,
  AppView,
  Contest,
  Exercise,
  Flashcard,
  FlashcardSrsState,
  GradeLevel,
  LeaderboardEntry,
  Lesson,
  NotebookSource,
  ReminderSettings,
  SrsRating,
  SubjectFilterId,
  SubjectId,
  TechTrack,
  UserProfile,
  UserProgress,
  UserRole,
} from './types';
import {
  completeUserRegistration,
  fetchExistingUserProfileAndProgress,
  fetchUserHistory,
  onSupabaseAuthStateChanged,
  recordActivityHistory,
  saveStudentPseudo,
  saveUserProgressAndLeaderboard,
  signInWithName,
  signOutUser,
  signUpWithName,
  subscribeLeaderboard,
  testConnection,
  updateUserProfile,
  type SupabaseUser,
} from './services/supabaseService';
import {
  applyQuizOutcomeToProgress,
  applyXpToProgress,
  BADGE_CATALOG,
  createEmptyProgress,
  evaluateUnlockedBadges,
  evaluateUnlockedTrophies,
  generateChallengeCode,
  getLessonLockState,
  getOrderedLessonsForTrack,
  getTodayKey,
  mergeMissedQuestions,
  parseInviteParams,
  PASS_SCORE_THRESHOLD,
} from './utils/learning';
import {
  computeDailyReminderSummary,
  countStrictlyDueSrsCards,
  DEFAULT_REMINDER_SETTINGS,
  getOverdueFlashcards,
  loadFlashcardSrsMap,
  loadImportedStudioFlashcards,
  loadReminderSettings,
  saveFlashcardSrsMap,
  saveImportedStudioFlashcards,
  saveReminderSettings,
  scheduleFlashcardReview,
  tryTriggerDailyBrowserNotification,
} from './utils/spacedRepetition';
import { APP_LOGO_PATH, getSubjectLabel } from './data/subjects';
import { FLASHCARDS } from './data/flashcards';
import { LESSONS } from './data/lessons';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { OfflineIndicator } from './components/PWAControls';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  cacheOfflineHistory,
  cacheOfflineLeaderboard,
  cacheOfflineProfile,
  cacheOfflineProgress,
  isOfflineSyncDirty,
  loadOfflineHistory,
  loadOfflineLeaderboard,
  loadOfflineProfile,
  loadOfflineProgress,
  markOfflineSyncDirty,
} from './utils/offlineCache';
import {
  buildWeeklySundayContest,
  computeRankingStanding,
  createEmptyWeeklyLedger,
  evaluateMissedSundayContests,
  loadWeeklyContestLedger,
  saveWeeklyContestLedger,
  type WeeklyContestLedger,
} from './utils/weeklyContest';
import { HomeView } from './components/HomeView';
import { SubjectDetailView } from './components/SubjectDetailView';
import { StudyCompanion, type CompanionMood } from './components/StudyCompanion';
import { LessonsView } from './components/LessonsView';
import { ExercisesView } from './components/ExercisesView';
import { QuizView } from './components/QuizView';
import { RevisionsView } from './components/RevisionsView';
import { AnnalsView } from './components/AnnalsView';
import { ContestsView } from './components/ContestsView';
import { ChallengesView } from './components/ChallengesView';
import { GamesView } from './components/GamesView';
import { LeaderboardView } from './components/LeaderboardView';
import { ProfileView } from './components/ProfileView';
import {
  NotebookStudioView,
  buildSourceFromLesson,
  buildSourceFromTechTrack,
} from './components/NotebookStudioView';
import { TechLabView } from './components/TechLabView';
import { LanguagesView } from './components/LanguagesView';
import { OralCoachView } from './components/OralCoachView';
import { OrientationView } from './components/OrientationView';
import { ClassDashboardView } from './components/ClassDashboardView';
import { HomeworkPhotoView } from './components/HomeworkPhotoView';
import { InviteModal, type InviteTarget } from './components/InviteModal';

import { buildStudentReferralCode } from './utils/studentAuth';

const LOCAL_STUDIO_SOURCES_KEY = 'capcollege_studio_sources_v1';
const ONLINE_ONLY_VIEWS = new Set<AppView>([
  'oral',
  'concours',
  'defis',
  'devoir-photo',
  'studio',
  'classement',
  'suivi',
]);

function buildInitialNotebookSources(): NotebookSource[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_STUDIO_SOURCES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read error
  }
  const preferred = [
    LESSONS.find((l) => l.id === 'hist-independance-10e'),
    LESSONS.find((l) => l.id === 'hist-mali-8e'),
  ].filter((item): item is Lesson => Boolean(item));
  const fallback = preferred.length > 0 ? preferred : LESSONS.slice(0, 2);
  return fallback.map((l) => buildSourceFromLesson(l));
}

function AppShell() {
  const [view, setView] = useState<AppView>('accueil');
  const [subjectFocus, setSubjectFocus] = useState<SubjectFilterId>('mix');
  const [selectedSubjectId, setSelectedSubjectId] = useState<SubjectId>('maths');
  const [focusedLessonId, setFocusedLessonId] = useState<string | null>(null);
  const [focusedQuizLessonId, setFocusedQuizLessonId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [needsRegistration, setNeedsRegistration] = useState(false);
  const [guestMode, setGuestMode] = useState(false);
  const [progress, setProgress] = useState<UserProgress>(() => createEmptyProgress('pending'));
  const progressRef = useRef<UserProgress>(progress);
  const [history, setHistory] = useState<ActivityHistoryItem[]>([]);
  const [notebookSources, setNotebookSources] = useState<NotebookSource[]>(() =>
    buildInitialNotebookSources()
  );

  const [srsMap, setSrsMap] = useState<Record<string, FlashcardSrsState>>({});
  const [reminderSettings, setReminderSettings] = useState<ReminderSettings>({
    ...DEFAULT_REMINDER_SETTINGS,
  });
  const [importedStudioCards, setImportedStudioCards] = useState<Flashcard[]>([]);
  const [companionMoodOverride, setCompanionMoodOverride] = useState<CompanionMood | null>(null);
  const [companionMessageOverride, setCompanionMessageOverride] = useState<string | null>(null);

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() => loadOfflineLeaderboard());
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [weeklyLedger, setWeeklyLedger] = useState<WeeklyContestLedger>(() =>
    createEmptyWeeklyLedger()
  );
  const isOnline = useOnlineStatus();
  const currentSundayContest = useMemo(() => buildWeeklySundayContest(new Date(), 0), []);
  const rankingStanding = useMemo(() => computeRankingStanding(weeklyLedger), [weeklyLedger]);
  const [notice, setNotice] = useState<string>('');
  const [initialInviteCode, setInitialInviteCode] = useState<string | undefined>(undefined);
  const [initialContestId, setInitialContestId] = useState<string | undefined>(undefined);
  const [initialChallengeCode, setInitialChallengeCode] = useState<string | undefined>(undefined);
  const [initialGroupCode, setInitialGroupCode] = useState<string | undefined>(undefined);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteTarget, setInviteTarget] = useState<InviteTarget>({ kind: 'app' });
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? '' : prev));
    }, 3400);
  }, []);

  const reactCompanion = useCallback((mood: CompanionMood, message: string) => {
    setCompanionMoodOverride(mood);
    setCompanionMessageOverride(message);
    window.setTimeout(() => {
      setCompanionMoodOverride((prev) => (prev === mood ? null : prev));
      setCompanionMessageOverride((prev) => (prev === message ? null : prev));
    }, 4500);
  }, []);

  // Load user-scoped SRS, reminders, and imported Studio flashcards
  useEffect(() => {
    const uid = user?.uid || 'guest';
    setSrsMap(loadFlashcardSrsMap(uid));
    setReminderSettings(loadReminderSettings(uid));
    setImportedStudioCards(loadImportedStudioFlashcards(uid));
  }, [user?.uid]);

  const allFlashcards = useMemo(
    () => [...FLASHCARDS, ...importedStudioCards],
    [importedStudioCards]
  );

  const overdueFlashcards = useMemo(
    () => getOverdueFlashcards(allFlashcards, srsMap, progress.masteredCardIds),
    [allFlashcards, srsMap, progress.masteredCardIds]
  );

  const strictlyDueCount = useMemo(
    () => countStrictlyDueSrsCards(allFlashcards, srsMap),
    [allFlashcards, srsMap]
  );

  const unlockedTrophies = useMemo(
    () => evaluateUnlockedTrophies(progress),
    [progress]
  );

  // Daily browser notification trigger when flashcards are overdue
  useEffect(() => {
    if (!authReady || !user || needsRegistration || !profile) return;
    const summary = computeDailyReminderSummary(
      overdueFlashcards.length,
      strictlyDueCount,
      reminderSettings
    );
    const todayKey = getTodayKey();
    if (tryTriggerDailyBrowserNotification(summary, reminderSettings, todayKey)) {
      const updated = { ...reminderSettings, lastNotifiedDate: todayKey };
      setReminderSettings(updated);
      saveReminderSettings(user.uid, updated);
    }
  }, [
    authReady,
    user,
    needsRegistration,
    profile,
    overdueFlashcards.length,
    strictlyDueCount,
    reminderSettings,
  ]);

  // Parse deep-link invite / contest / challenge / group URL parameters once on boot
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = parseInviteParams(window.location.search);
    if (params.contest) {
      setInitialContestId(params.contest);
      setView('concours');
    } else if (params.challenge) {
      setInitialChallengeCode(params.challenge);
      setView('defis');
    } else if (params.group) {
      setInitialGroupCode(params.group);
      setView('defis');
    }
    if (params.invite) {
      setInitialInviteCode(params.invite);
    }
  }, []);

  // Validate Supabase Auth connectivity once on boot
  useEffect(() => {
    void testConnection();
  }, []);

  // Auth Readiness Gate & Strict Registration Check
  useEffect(() => {
    const unsubscribe = onSupabaseAuthStateChanged(async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setNeedsRegistration(false);
        const empty = createEmptyProgress('unauthenticated');
        progressRef.current = empty;
        setProgress(empty);
        setHistory([]);
        setLeaderboard(loadOfflineLeaderboard());
        setWeeklyLedger(createEmptyWeeklyLedger());
        setAuthReady(true);
        return;
      }

      // Immediately hydrate from offline cache so the app works even with zero internet
      const cachedProfile = loadOfflineProfile(nextUser.uid);
      const cachedProgress = loadOfflineProgress(nextUser.uid);
      const cachedHistory = loadOfflineHistory(nextUser.uid);
      const cachedLeaderboard = loadOfflineLeaderboard();
      if (cachedLeaderboard.length > 0) {
        setLeaderboard(cachedLeaderboard);
      }
      if (cachedProfile && cachedProfile.registered !== false) {
        setProfile(cachedProfile);
        setNeedsRegistration(false);
        if (cachedProgress) {
          progressRef.current = cachedProgress;
          setProgress(cachedProgress);
        }
        if (cachedHistory.length > 0) {
          setHistory(cachedHistory);
        }
      }

      // Load and evaluate weekly Sunday contest ledger for this student
      const loadedLedger = loadWeeklyContestLedger(nextUser.uid);
      const missedEval = evaluateMissedSundayContests(loadedLedger);
      saveWeeklyContestLedger(nextUser.uid, missedEval.updatedLedger);
      setWeeklyLedger(missedEval.updatedLedger);

      let activeProfile = cachedProfile;
      let activeProgress = cachedProgress || createEmptyProgress(nextUser.uid);

      try {
        if (typeof navigator === 'undefined' || navigator.onLine) {
          const res = await fetchExistingUserProfileAndProgress(nextUser);
          activeProfile = res.profile;
          activeProgress = res.progress;
          setProfile(res.profile);
          setNeedsRegistration(res.needsRegistration);
          if (res.profile && !res.needsRegistration) {
            cacheOfflineProfile(nextUser.uid, res.profile);
            // Preserve local dirty offline progress until synced
            if (isOfflineSyncDirty(nextUser.uid) && cachedProgress) {
              activeProgress = cachedProgress;
              await saveUserProgressAndLeaderboard(res.profile, cachedProgress);
              markOfflineSyncDirty(nextUser.uid, false);
            }
            cacheOfflineProgress(nextUser.uid, activeProgress);
            const remoteHistory = await fetchUserHistory(nextUser.uid).catch(() => cachedHistory);
            setHistory(remoteHistory);
            cacheOfflineHistory(nextUser.uid, remoteHistory);
          } else {
            setHistory([]);
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/client is offline|unavailable|failed to fetch/i.test(msg)) {
          console.warn('Profil chargé depuis le cache hors ligne.');
        } else {
          console.error('Failed to check user profile (using offline cache if available):', err);
        }
        if (cachedProfile) {
          activeProfile = cachedProfile;
          setProfile(cachedProfile);
          setNeedsRegistration(false);
        } else if (nextUser.displayName && nextUser.gradeLevel) {
          const fallbackProfile: UserProfile = {
            userId: nextUser.uid,
            displayName: nextUser.displayName,
            gradeLevel: nextUser.gradeLevel,
            dailyGoalXp: 100,
            role: 'eleve',
            school: '',
            registered: true,
          };
          activeProfile = fallbackProfile;
          setProfile(fallbackProfile);
          setNeedsRegistration(false);
          cacheOfflineProfile(nextUser.uid, fallbackProfile);
        } else {
          setNeedsRegistration(true);
        }
      } finally {
        // Apply missed-Sunday ranking penalty once per missed contest (never below 0 XP)
        if (missedEval.penaltyToDeduct > 0 && activeProfile && activeProfile.registered !== false) {
          const penalizedProgress: UserProgress = {
            ...activeProgress,
            totalXp: Math.max(0, activeProgress.totalXp - missedEval.penaltyToDeduct),
          };
          progressRef.current = penalizedProgress;
          setProgress(penalizedProgress);
          cacheOfflineProgress(nextUser.uid, penalizedProgress);
          markOfflineSyncDirty(nextUser.uid, true);
          reactCompanion(
            'alert',
            missedEval.updatedLedger.consecutiveMissed >= 2
              ? `Alerte déclassement : ${missedEval.newlyMissedContests.length} concours du dimanche manqué(s) (-${missedEval.penaltyToDeduct} pts).`
              : `Concours du dimanche manqué : -${missedEval.penaltyToDeduct} pts au classement. Participe au prochain !`
          );
          if (typeof navigator === 'undefined' || navigator.onLine) {
            void saveUserProgressAndLeaderboard(activeProfile, penalizedProgress)
              .then(() => markOfflineSyncDirty(nextUser.uid, false))
              .catch(() => {});
          }
        } else {
          progressRef.current = activeProgress;
          setProgress(activeProgress);
        }
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [reactCompanion]);

  // Auto-resync locally queued progress whenever internet connectivity returns
  useEffect(() => {
    if (!isOnline || !user || !profile || needsRegistration) return;
    if (!isOfflineSyncDirty(user.uid)) return;
    void saveUserProgressAndLeaderboard(profile, progressRef.current)
      .then(() => {
        markOfflineSyncDirty(user.uid, false);
        showNotice('Progression enregistrée');
      })
      .catch(() => {});
  }, [isOnline, user, profile, needsRegistration, showNotice]);

  // Real-time Leaderboard listener (gated strictly on completed registration)
  useEffect(() => {
    if (!authReady || !user || needsRegistration || !profile) return;
    if (!isOnline) {
      setLeaderboardLoading(false);
      return;
    }
    setLeaderboardLoading(true);
    const unsub = subscribeLeaderboard(
      (rows) => {
        setLeaderboard(rows);
        cacheOfflineLeaderboard(rows);
        setLeaderboardLoading(false);
      },
      () => {
        setLeaderboardLoading(false);
      }
    );
    return unsub;
  }, [authReady, user, needsRegistration, profile, isOnline]);

  // Persist Notebook Studio sources locally
  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_STUDIO_SOURCES_KEY, JSON.stringify(notebookSources.slice(0, 20)));
    } catch {
      // Ignore storage quota errors
    }
  }, [notebookSources]);

  const commitProgressUpdate = useCallback(
    async (
      updater: UserProgress | ((prev: UserProgress) => UserProgress),
      activity?: {
        kind: ActivityHistoryItem['kind'];
        title: string;
        subjectId: SubjectFilterId | 'tech' | 'langues';
        xpEarned: number;
        scoreOutOf20?: number;
      }
    ) => {
      const prevBadges = progressRef.current.badges || [];
      const prevTrophies = evaluateUnlockedTrophies(progressRef.current).map((t) => t.id);
      const baseNext = typeof updater === 'function' ? updater(progressRef.current) : updater;
      const nextBadges = evaluateUnlockedBadges(baseNext);
      const withBadges: UserProgress = {
        ...baseNext,
        badges: nextBadges,
      };
      const nextTrophies = evaluateUnlockedTrophies(withBadges);
      const newlyUnlockedBadge = BADGE_CATALOG.find(
        (b) => nextBadges.includes(b.id) && !prevBadges.includes(b.id)
      );
      const newlyUnlockedTrophy = nextTrophies.find((t) => !prevTrophies.includes(t.id));

      progressRef.current = withBadges;
      setProgress(withBadges);

      if (newlyUnlockedTrophy) {
        reactCompanion(
          'celebrating',
          `Nouveau trophée 3D débloqué : ${newlyUnlockedTrophy.title} (${newlyUnlockedTrophy.tier.toUpperCase()}) !`
        );
      } else if (newlyUnlockedBadge) {
        reactCompanion(
          'celebrating',
          `Nouveau badge débloqué : ${newlyUnlockedBadge.title} ! Continue comme ça.`
        );
      }

      if (activity) {
        const localItem: ActivityHistoryItem = {
          id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId: user?.uid || 'local-guest',
          ...activity,
          createdAtMs: Date.now(),
        };
        setHistory((prev) => {
          const nextHist = [localItem, ...prev].slice(0, 20);
          if (user) cacheOfflineHistory(user.uid, nextHist);
          return nextHist;
        });
      }

      if (user && profile) {
        cacheOfflineProfile(user.uid, profile);
        cacheOfflineProgress(user.uid, withBadges);
        markOfflineSyncDirty(user.uid, true);
        if (typeof navigator === 'undefined' || navigator.onLine) {
          try {
            await saveUserProgressAndLeaderboard(profile, withBadges);
            markOfflineSyncDirty(user.uid, false);
            if (activity) {
              await recordActivityHistory(user.uid, activity);
            }
          } catch (err) {
            console.error('Sync failed (kept in offline queue):', err);
          }
        }
      }
    },
    [user, profile, reactCompanion]
  );

  const handleSignIn = async () => {
    setGuestMode(false);
    setView('accueil');
    window.setTimeout(() => {
      const nameInput = document.getElementById('auth-name');
      nameInput?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      nameInput?.focus();
    }, 60);
    showNotice('Connecte-toi ou crée ton compte pour débloquer toutes les fonctionnalités.');
  };

  const handleContinueLimited = () => {
    setGuestMode(true);
    setView('accueil');
    showNotice('Accès limité activé : cours, exercices, quiz et jeux disponibles.');
  };

  const handleNameSignIn = async (displayName: string, password: string) => {
    setGuestMode(false);
    await signInWithName(displayName, password);
  };

  const handleNameSignUp = async (
    displayName: string,
    pseudo: string,
    gradeLevel: GradeLevel,
    password: string,
    referralCode?: string
  ) => {
    setGuestMode(false);
    const createdUser = await signUpWithName(displayName, pseudo, gradeLevel, password, referralCode);
    const initialProfile: UserProfile = {
      userId: createdUser.uid,
      displayName: createdUser.displayName || displayName,
      pseudo: createdUser.pseudo || pseudo,
      referralCode: createdUser.referralCode || buildStudentReferralCode(createdUser.uid),
      gradeLevel: createdUser.gradeLevel || gradeLevel,
      dailyGoalXp: 100,
      role: 'eleve',
      school: '',
      registered: true,
    };
    const emptyProgress = createEmptyProgress(createdUser.uid);
    cacheOfflineProfile(createdUser.uid, initialProfile);
    cacheOfflineProgress(createdUser.uid, emptyProgress);
    setProfile(initialProfile);
    setNeedsRegistration(false);
    progressRef.current = emptyProgress;
    setProgress(emptyProgress);
    try {
      await completeUserRegistration(createdUser, {
        displayName: initialProfile.displayName,
        gradeLevel: initialProfile.gradeLevel,
        dailyGoalXp: initialProfile.dailyGoalXp,
        role: 'eleve',
        school: '',
      });
    } catch {
      markOfflineSyncDirty(createdUser.uid, true);
    }
    showNotice(`Bienvenue ${initialProfile.displayName} (@${initialProfile.pseudo}) !`);
  };

  const handleSavePseudo = async (nextPseudo: string) => {
    if (!user) return;
    const updated = await saveStudentPseudo(nextPseudo);
    setUser(updated.user);
    setProfile(updated.profile);
    cacheOfflineProfile(user.uid, updated.profile);
    showNotice(`Pseudo @${updated.profile.pseudo} enregistré !`);
  };

  const handleCompleteRegistration = async (form: {
    displayName: string;
    gradeLevel: GradeLevel;
    dailyGoalXp: number;
    role: UserRole;
    school?: string;
  }) => {
    if (!user) return;
    const { profile: createdProfile, progress: loadedProgress } =
      await completeUserRegistration(user, form);
    setProfile(createdProfile);
    setNeedsRegistration(false);
    progressRef.current = loadedProgress;
    setProgress(loadedProgress);
    const remoteHistory = await fetchUserHistory(user.uid).catch(() => []);
    setHistory(remoteHistory);
    showNotice('Inscription validée ! Bienvenue sur EduGui.');
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      setGuestMode(false);
      setView('accueil');
      setMobileMenuOpen(false);
      showNotice('Vous êtes déconnecté.');
    } catch (err) {
      console.error('Sign-out error:', err);
    }
  };

  const isUnlocked = Boolean(authReady && ((user && !needsRegistration && profile) || guestMode));
  const hasFullAccess = Boolean(user && !needsRegistration && profile && isOnline);
  const missingPseudo = Boolean(user && !needsRegistration && profile && !profile.pseudo);

  const navigate = (nextView: AppView) => {
    if (!isUnlocked) return;
    if (nextView !== 'quiz') {
      setFocusedQuizLessonId(null);
    }
    setView(nextView);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openSubject = (
    targetView: 'cours' | 'exercices' | 'quiz' | 'revisions',
    subjectId: SubjectId
  ) => {
    setSubjectFocus(subjectId);
    setSelectedSubjectId(subjectId);
    if (targetView !== 'cours') setFocusedLessonId(null);
    if (targetView === 'quiz') setFocusedQuizLessonId(null);
    navigate(targetView);
  };

  const openSubjectPage = (subjectId: SubjectId) => {
    setSelectedSubjectId(subjectId);
    setSubjectFocus(subjectId);
    setFocusedLessonId(null);
    setFocusedQuizLessonId(null);
    navigate('matiere');
  };

  const openLessonSafe = (subjectId: SubjectId, lessonId: string) => {
    const target = lessonId ? LESSONS.find((l) => l.id === lessonId) : null;
    if (!target) {
      setSubjectFocus(subjectId);
      setFocusedLessonId(null);
      navigate('cours');
      return;
    }
    const passedIds = progressRef.current.passedLessonQuizIds || [];
    const lock = getLessonLockState(target, LESSONS, passedIds);
    if (!lock.unlocked) {
      const track = getOrderedLessonsForTrack(LESSONS, target.gradeLevel, target.subjectId);
      const passedSet = new Set(passedIds);
      const firstUnlocked =
        track.find((item, idx) => (idx === 0 || passedSet.has(track[idx - 1].id)) && !passedSet.has(item.id)) ||
        track[0] ||
        null;
      const reqNum = firstUnlocked
        ? getLessonLockState(firstUnlocked, LESSONS, passedIds).lessonNumber
        : lock.lessonNumber - 1;
      showNotice(
        `Leçon ${lock.lessonNumber} verrouillée : réussis d’abord le quiz de la leçon ${reqNum} (≥ ${PASS_SCORE_THRESHOLD}/20).`
      );
      setSubjectFocus(target.subjectId);
      setFocusedLessonId(firstUnlocked ? firstUnlocked.id : null);
      navigate('cours');
      return;
    }
    setSubjectFocus(target.subjectId);
    setFocusedLessonId(target.id);
    navigate('cours');
  };

  const openLessonQuiz = (lesson: Lesson) => {
    const passedIds = progressRef.current.passedLessonQuizIds || [];
    const lock = getLessonLockState(lesson, LESSONS, passedIds);
    if (!lock.unlocked) {
      openLessonSafe(lesson.subjectId, lesson.id);
      return;
    }
    setSubjectFocus(lesson.subjectId);
    setFocusedQuizLessonId(lesson.id);
    navigate('quiz');
  };

  const handleToggleLessonMastered = (lesson: Lesson) => {
    const already = progressRef.current.masteredLessonIds.includes(lesson.id);
    if (already) {
      void commitProgressUpdate((prev) => ({
        ...prev,
        masteredLessonIds: prev.masteredLessonIds.filter((id) => id !== lesson.id),
      }));
      return;
    }
    void commitProgressUpdate(
      (prev) => {
        const base = applyXpToProgress(prev, lesson.subjectId, lesson.xpReward);
        return {
          ...base,
          masteredLessonIds: [...base.masteredLessonIds, lesson.id],
        };
      },
      {
        kind: 'lesson',
        title: `Fiche : ${lesson.title}`,
        subjectId: lesson.subjectId,
        xpEarned: lesson.xpReward,
      }
    );
    showNotice(`+${lesson.xpReward} XP · Fiche maîtrisée`);
  };

  const handleCompleteExercise = (exercise: Exercise) => {
    if (progressRef.current.completedExerciseIds.includes(exercise.id)) return;
    void commitProgressUpdate(
      (prev) => {
        const base = applyXpToProgress(prev, exercise.subjectId, exercise.xpReward);
        return {
          ...base,
          completedExerciseIds: [...base.completedExerciseIds, exercise.id],
        };
      },
      {
        kind: 'exercise',
        title: `Exercice : ${exercise.title}`,
        subjectId: exercise.subjectId,
        xpEarned: exercise.xpReward,
      }
    );
    showNotice(`+${exercise.xpReward} XP · Exercice validé`);
  };

  const handleFinishQuiz = (summary: {
    subjectId: SubjectFilterId;
    lessonId?: string;
    correctCount: number;
    totalQuestions: number;
    scoreOutOf20: number;
    xpEarned: number;
    timeSec: number;
    wrongQuestionIds: string[];
    resolvedQuestionIds: string[];
  }) => {
    const prevPassed = progressRef.current.passedLessonQuizIds || [];
    void commitProgressUpdate(
      (prev) =>
        applyQuizOutcomeToProgress(prev, {
          subjectId: summary.subjectId,
          lessonId: summary.lessonId,
          xpEarned: summary.xpEarned,
          scoreOutOf20: summary.scoreOutOf20,
          wrongQuestionIds: summary.wrongQuestionIds,
          resolvedQuestionIds: summary.resolvedQuestionIds,
        }),
      {
        kind: 'quiz',
        title: `Quiz ${getSubjectLabel(summary.subjectId)}`,
        subjectId: summary.subjectId,
        xpEarned: summary.xpEarned,
        scoreOutOf20: summary.scoreOutOf20,
      }
    );

    const passedLesson = summary.lessonId
      ? LESSONS.find((l) => l.id === summary.lessonId) || null
      : null;
    const lessonLockAfter =
      passedLesson && summary.scoreOutOf20 >= PASS_SCORE_THRESHOLD
        ? getLessonLockState(
            passedLesson,
            LESSONS,
            prevPassed.includes(passedLesson.id) ? prevPassed : [...prevPassed, passedLesson.id]
          )
        : null;

    if (summary.scoreOutOf20 >= PASS_SCORE_THRESHOLD) {
      if (lessonLockAfter?.nextLesson) {
        reactCompanion(
          'celebrating',
          `Bravo ! ${summary.scoreOutOf20.toFixed(1)}/20 · La leçon « ${lessonLockAfter.nextLesson.title} » est débloquée (+${summary.xpEarned} XP).`
        );
        showNotice(`+${summary.xpEarned} XP · Leçon suivante débloquée !`);
        return;
      }
      reactCompanion(
        'celebrating',
        `Bravo ! ${summary.scoreOutOf20.toFixed(1)}/20 · Ta série de quiz grimpe (+${summary.xpEarned} XP).`
      );
    } else {
      reactCompanion(
        'encouraging',
        `Note ${summary.scoreOutOf20.toFixed(1)}/20 : ne lâche rien, revois les erreurs dans Révisions !`
      );
    }
    showNotice(`+${summary.xpEarned} XP · Note ${summary.scoreOutOf20.toFixed(1)}/20`);
  };

  const handleRateFlashcard = (card: Flashcard, rating: SrsRating) => {
    const uid = user?.uid || 'guest';
    const nextState = scheduleFlashcardReview(srsMap[card.id], card.id, rating);
    const nextMap = { ...srsMap, [card.id]: nextState };
    setSrsMap(nextMap);
    saveFlashcardSrsMap(uid, nextMap);

    if (rating === 'good' || rating === 'easy') {
      void commitProgressUpdate(
        (prev) => {
          const base = applyXpToProgress(prev, card.subjectId, 5);
          return base.masteredCardIds.includes(card.id)
            ? base
            : { ...base, masteredCardIds: [...base.masteredCardIds, card.id] };
        },
        undefined
      );
      showNotice(
        rating === 'easy'
          ? `+5 XP · Carte planifiée dans ${nextState.intervalDays} j`
          : `+5 XP · Prochaine révision dans ${nextState.intervalDays} j`
      );
    } else if (rating === 'again') {
      showNotice('Carte reprogrammée dans 10 minutes.');
    } else {
      showNotice(`Carte reprogrammée dans ${nextState.intervalDays} jour(s).`);
    }
  };

  const handleUpdateReminderSettings = (next: ReminderSettings) => {
    const uid = user?.uid || 'guest';
    setReminderSettings(next);
    saveReminderSettings(uid, next);
    showNotice(
      next.enabled
        ? `Rappel quotidien réglé à ${String(next.hour).padStart(2, '0')}h${String(
            next.minute
          ).padStart(2, '0')}.`
        : 'Rappels quotidiens désactivés.'
    );
  };

  const handleRequestBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showNotice('Notifications indisponibles ici.');
      return;
    }
    try {
      const perm = await window.Notification.requestPermission();
      const granted = perm === 'granted';
      const updated = { ...reminderSettings, browserNotifications: granted };
      const uid = user?.uid || 'guest';
      setReminderSettings(updated);
      saveReminderSettings(uid, updated);
      showNotice(
        granted
          ? 'Notifications quotidiennes activées !'
          : 'Notifications refusées.'
      );
    } catch {
      showNotice('Impossible d’activer les notifications.');
    }
  };

  const handleImportStudioFlashcards = (
    cards: Array<{ front: string; back: string; formula?: string; subjectHint?: string }>
  ) => {
    if (!cards.length) return;
    const uid = user?.uid || 'guest';
    const converted: Flashcard[] = cards.map((c, idx) => ({
      id: `studio-${Date.now()}-${idx}`,
      subjectId: 'histoire',
      gradeLevel: profile?.gradeLevel || '10e',
      front: c.front,
      back: c.back,
      formula: c.formula,
    }));
    const merged = [...converted, ...importedStudioCards].slice(0, 60);
    setImportedStudioCards(merged);
    saveImportedStudioFlashcards(uid, merged);
    showNotice(`${converted.length} flashcards IA ajoutées à Révisions !`);
    reactCompanion('happy', `${converted.length} nouvelles flashcards prêtes dans Révisions !`);
  };

  const handleToggleCardMastered = (card: Flashcard) => {
    const already = progressRef.current.masteredCardIds.includes(card.id);
    if (already) {
      void commitProgressUpdate((prev) => ({
        ...prev,
        masteredCardIds: prev.masteredCardIds.filter((id) => id !== card.id),
      }));
      return;
    }
    void commitProgressUpdate(
      (prev) => {
        const base = applyXpToProgress(prev, card.subjectId, 10);
        return {
          ...base,
          masteredCardIds: [...base.masteredCardIds, card.id],
        };
      },
      {
        kind: 'revision',
        title: `Flashcard : ${card.front}`,
        subjectId: card.subjectId,
        xpEarned: 10,
      }
    );
    showNotice('+10 XP · Carte acquise');
  };

  const handleResolveMissedQuestion = (questionId: string) => {
    void commitProgressUpdate((prev) => ({
      ...prev,
      missedQuestionIds: prev.missedQuestionIds.filter((id) => id !== questionId),
    }));
  };

  const handleUpdateExamDate = (dateStr: string) => {
    void commitProgressUpdate((prev) => ({
      ...prev,
      examTargetDate: dateStr,
    }));
    showNotice(dateStr ? 'Date d’examen enregistrée.' : 'Date d’examen effacée.');
  };

  const handleAwardRevisionXp = (subjectId: SubjectFilterId, xp: number, title: string) => {
    void commitProgressUpdate(
      (prev) => applyXpToProgress(prev, subjectId, xp),
      {
        kind: 'revision',
        title,
        subjectId,
        xpEarned: xp,
      }
    );
    showNotice(`+${xp} XP · ${title}`);
  };

  const handleAwardTechXp = (xp: number, title: string) => {
    void commitProgressUpdate(
      (prev) => applyXpToProgress(prev, 'tech', xp),
      {
        kind: 'tech',
        title,
        subjectId: 'tech',
        xpEarned: xp,
      }
    );
    showNotice(`+${xp} XP Tech · ${title}`);
  };

  const handleAwardLanguageXp = (xp: number, title: string) => {
    void commitProgressUpdate(
      (prev) => applyXpToProgress(prev, 'langues', xp),
      {
        kind: 'langues',
        title,
        subjectId: 'langues',
        xpEarned: xp,
      }
    );
    showNotice(`+${xp} XP Langues · ${title}`);
  };

  const handleAwardAnnalsXp = (subjectId: SubjectFilterId, xp: number, title: string) => {
    void commitProgressUpdate(
      (prev) => applyXpToProgress(prev, subjectId, xp),
      {
        kind: 'annales',
        title,
        subjectId,
        xpEarned: xp,
      }
    );
    showNotice(`+${xp} XP Annales · ${title}`);
  };

  const handleAwardOralXp = (xp: number, title: string) => {
    void commitProgressUpdate(
      (prev) => applyXpToProgress(prev, 'langues', xp),
      {
        kind: 'oral',
        title,
        subjectId: 'langues',
        xpEarned: xp,
      }
    );
    showNotice(`+${xp} XP Oral · ${title}`);
  };

  const openInvite = (target: InviteTarget = { kind: 'app' }) => {
    setInviteTarget(target);
    setInviteOpen(true);
    setMobileMenuOpen(false);
  };

  const handleAwardStudioXp = (xp: number, title: string) => {
    void commitProgressUpdate(
      (prev) => applyXpToProgress(prev, 'mix', xp),
      {
        kind: 'revision',
        title,
        subjectId: 'mix',
        xpEarned: xp,
      }
    );
    showNotice(`+${xp} XP · ${title}`);
  };

  const handleOpenLessonInStudio = (lesson: Lesson) => {
    const newSource = buildSourceFromLesson(lesson);
    setNotebookSources((prev) => {
      const exists = prev.some((s) => s.id === newSource.id);
      if (exists) {
        return prev.map((s) => (s.id === newSource.id ? { ...s, selected: true } : s));
      }
      return [newSource, ...prev];
    });
    showNotice(`Source ajoutée au Studio IA : ${lesson.title}`);
    navigate('studio');
  };

  const handleImportTechTrackToStudio = (track: TechTrack) => {
    const newSource = buildSourceFromTechTrack(track);
    setNotebookSources((prev) => {
      const exists = prev.some((s) => s.id === newSource.id);
      if (exists) {
        return prev.map((s) => (s.id === newSource.id ? { ...s, selected: true } : s));
      }
      return [newSource, ...prev];
    });
    showNotice(`Parcours importé dans Studio IA : ${track.title}`);
    navigate('studio');
  };

  const handleAwardHomeworkXp = (subjectId: SubjectFilterId, xp: number, title: string) => {
    void commitProgressUpdate(
      (prev) => applyXpToProgress(prev, subjectId, xp),
      {
        kind: 'exercise',
        title,
        subjectId,
        xpEarned: xp,
      }
    );
    showNotice(`+${xp} XP · Méthode expliquée`);
  };

  const handleImportHomeworkToStudio = (title: string, content: string) => {
    const newSource: NotebookSource = {
      id: `homework-${Date.now()}`,
      title: title.slice(0, 100),
      origin: 'Photo de devoir',
      content,
      wordCount: content.trim().split(/\s+/).filter(Boolean).length,
      selected: true,
    };
    setNotebookSources((prev) => [newSource, ...prev]);
    showNotice('Explication importée dans Studio IA');
    navigate('studio');
  };

  const handleAcceptSundayContest = (contestId: string) => {
    if (!user) return;
    setWeeklyLedger((prev) => {
      const next: WeeklyContestLedger = {
        ...prev,
        acceptedIds: Array.from(new Set([...prev.acceptedIds, contestId])),
        declinedIds: prev.declinedIds.filter((id) => id !== contestId),
      };
      saveWeeklyContestLedger(user.uid, next);
      return next;
    });
  };

  const handleDeclineSundayContest = (contestId: string) => {
    if (!user) return;
    setWeeklyLedger((prev) => {
      const next: WeeklyContestLedger = {
        ...prev,
        declinedIds: Array.from(new Set([...prev.declinedIds, contestId])),
        acceptedIds: prev.acceptedIds.filter((id) => id !== contestId),
      };
      saveWeeklyContestLedger(user.uid, next);
      return next;
    });
  };

  const handleContestFinished = (
    contest: Contest,
    scoreOutOf20: number,
    xpEarned: number,
    bonusXp: number,
    wrongQuestionIds: string[],
    resolvedQuestionIds: string[],
    isOfficialSunday: boolean
  ) => {
    if (isOfficialSunday && user) {
      setWeeklyLedger((prev) => {
        const prevRec = prev.completed[contest.id];
        const next: WeeklyContestLedger = {
          ...prev,
          acceptedIds: Array.from(new Set([...prev.acceptedIds, contest.id])),
          declinedIds: prev.declinedIds.filter((id) => id !== contest.id),
          consecutiveMissed: 0,
          completed: {
            ...prev.completed,
            [contest.id]:
              prevRec && prevRec.scoreOutOf20 >= scoreOutOf20
                ? prevRec
                : {
                    scoreOutOf20,
                    xpEarned,
                    bonusXp,
                    completedAtMs: Date.now(),
                  },
          },
        };
        saveWeeklyContestLedger(user.uid, next);
        return next;
      });
    }

    void commitProgressUpdate(
      (prev) =>
        applyQuizOutcomeToProgress(prev, {
          subjectId: contest.subjectId,
          xpEarned,
          scoreOutOf20,
          wrongQuestionIds,
          resolvedQuestionIds,
        }),
      {
        kind: 'contest',
        title: isOfficialSunday ? contest.title : `Préparation · ${contest.title}`,
        subjectId: contest.subjectId,
        xpEarned,
        scoreOutOf20,
      }
    );
    showNotice(
      bonusXp > 0
        ? `+${xpEarned} XP (dont +${bonusXp} bonus podium) · Concours validé`
        : `+${xpEarned} XP · Concours terminé`
    );
  };

  const handleChallengeCompleted = (params: {
    subjectId: SubjectFilterId;
    title: string;
    won: boolean;
    xpEarned: number;
  }) => {
    void commitProgressUpdate(
      (prev) => {
        const base = applyXpToProgress(prev, params.subjectId, params.xpEarned);
        return {
          ...base,
          challengesWon: base.challengesWon + (params.won ? 1 : 0),
        };
      },
      {
        kind: 'challenge',
        title: params.title,
        subjectId: params.subjectId,
        xpEarned: params.xpEarned,
      }
    );
    showNotice(`+${params.xpEarned} XP · ${params.title}`);
  };

  const handleAwardGameXp = (params: {
    subjectId: SubjectFilterId;
    xpEarned: number;
    title: string;
    kind: 'quiz' | 'exercise' | 'revision';
    scoreOutOf20?: number;
    celebrateMessage?: string;
  }) => {
    void commitProgressUpdate(
      (prev) => applyXpToProgress(prev, params.subjectId, params.xpEarned),
      {
        kind: params.kind,
        title: params.title,
        subjectId: params.subjectId,
        xpEarned: params.xpEarned,
        ...(typeof params.scoreOutOf20 === 'number' ? { scoreOutOf20: params.scoreOutOf20 } : {}),
      }
    );
    showNotice(`+${params.xpEarned} XP · ${params.title}`);
    if (params.celebrateMessage) {
      reactCompanion('celebrating', params.celebrateMessage);
    }
  };

  const handleSaveProfile = async (updates: {
    displayName: string;
    gradeLevel: GradeLevel;
    dailyGoalXp: number;
  }) => {
    if (!user) return;
    const updated = await updateUserProfile(user.uid, updates, progressRef.current, profile);
    setProfile(updated);
  };

  const openProfKadi = () => {
    if (!user) {
      showNotice('Connecte-toi pour discuter avec Macil IA.');
      setGuestMode(false);
      return;
    }
    if (!isOnline) {
      showNotice('Macil IA nécessite une connexion internet.');
      return;
    }
    window.dispatchEvent(new CustomEvent('capcollege:open-prof-kadi'));
  };

  const sundayPending = Boolean(
    user && !needsRegistration && profile && !weeklyLedger.completed[currentSundayContest.id]
  );
  const notifCount =
    (missingPseudo ? 1 : 0) + (overdueFlashcards.length > 0 ? 1 : 0) + (sundayPending ? 1 : 0);

  return (
    <div className="min-h-screen w-full max-w-[460px] mx-auto flex flex-col bg-[#F4F7FC] text-[#0F172A] shadow-[0_0_40px_rgba(15,23,42,0.08)] overflow-x-hidden relative">
      {/* Compact Android Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E6ECF5] pt-[env(safe-area-inset-top)]">
        <div className="px-3.5 h-14 flex items-center justify-between gap-2.5">
          {/* Brand wordmark + quiet descriptor */}
          <button
            type="button"
            onClick={() => isUnlocked && navigate('accueil')}
            className="flex items-center gap-2 text-left shrink-0 group focus-visible:outline-2 focus-visible:outline-[#1D4ED8] rounded-lg"
          >
            <img
              src={APP_LOGO_PATH}
              alt="Logo EduGui"
              className="w-8 h-8 rounded-lg object-cover border border-[#E2E8F0] shadow-sm shrink-0"
            />
            <div>
              <span className="block font-display text-[19px] font-bold tracking-tight leading-none text-[#0F1E5C]">
                Edu<span className="text-[#1D4ED8]">Gui</span>
              </span>
              <span className="block text-[10px] text-[#64748B] font-medium mt-0.5 leading-none">
                Collège · 7e–10e BEPC
              </span>
            </div>
          </button>

          {/* Right zone: compact XP badge + Notification Bell */}
          <div className="flex items-center gap-2 shrink-0 relative">
            {isUnlocked && profile ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate('profil')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[34px] text-[11px] font-semibold text-white bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] rounded-full shadow-[0_4px_12px_rgba(29,78,216,0.26)] active:scale-95 transition-all whitespace-nowrap shrink-0"
                >
                  <Zap className="w-3 h-3 fill-white" aria-hidden="true" />
                  <span>
                    {profile.displayName.split(' ')[0]} · {progress.totalXp.toLocaleString('fr-FR')} XP
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Notifications"
                  aria-expanded={notifOpen}
                  className="relative w-9 h-9 rounded-full bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] active:bg-[#F1F5F9] transition-colors shrink-0"
                >
                  <Bell className="w-4 h-4" aria-hidden="true" />
                  {notifCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full bg-[#F97316] ring-2 ring-white absolute top-1.5 right-1.5"
                    />
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 top-11 w-[calc(100vw-28px)] max-w-[300px] bg-white border border-[#E2E6ED] rounded-2xl shadow-xl p-3.5 space-y-2.5 z-50 animate-page-enter">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-[#0F172A]">Rappels</p>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-[#64748B] hover:text-[#0F172A]"
                        aria-label="Fermer les rappels"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    {notifCount === 0 ? (
                      <p className="text-xs text-[#64748B]">
                        Tout est à jour ! Continue sur ta lancée.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {missingPseudo && (
                          <button
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              navigate('profil');
                            }}
                            className="w-full text-left p-2.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] hover:bg-[#FEF3C7] transition-colors"
                          >
                            <p className="text-xs font-semibold text-[#92400E]">
                              Choisis ton pseudo
                            </p>
                            <p className="text-[11px] text-[#78350F] mt-0.5">
                              Ajoute ton pseudo et gagne +50 XP par parrainage.
                            </p>
                          </button>
                        )}
                        {sundayPending && (
                          <button
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              navigate('concours');
                            }}
                            className="w-full text-left p-2.5 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] transition-colors"
                          >
                            <p className="text-xs font-semibold text-[#1E3A8A]">
                              {currentSundayContest.title}
                            </p>
                            <p className="text-[11px] text-[#475569] mt-0.5">
                              {currentSundayContest.sundayLabel} · Bonus +{currentSundayContest.xpReward + currentSundayContest.winBonusXp} XP
                            </p>
                          </button>
                        )}
                        {overdueFlashcards.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              navigate('revisions');
                            }}
                            className="w-full text-left p-2.5 rounded-xl bg-[#FFFBEB] hover:bg-[#FEF3C7] transition-colors"
                          >
                            <p className="text-xs font-semibold text-[#92400E]">
                              {overdueFlashcards.length} flashcard{overdueFlashcards.length > 1 ? 's' : ''} en retard
                            </p>
                            <p className="text-[11px] text-[#64748B] mt-0.5">
                              Appuie pour réviser maintenant
                            </p>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : !user ? (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-full hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0"
              >
                S’inscrire / Connexion
              </button>
            ) : (
              <span className="text-xs font-semibold text-[#1D4ED8]">
                Inscription requise
              </span>
            )}

            {isUnlocked && (
              <button
                type="button"
                aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="lg:hidden p-2 text-[#475569] hover:text-[#0F172A] hidden"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            )}
          </div>
        </div>

        {/* Mobile menu drawer (ONLY when unlocked) */}
        {isUnlocked && mobileMenuOpen && (
          <nav
            aria-label="Menu mobile"
            className="md:hidden border-t border-[#E2E6ED] bg-white px-4 py-3 grid grid-cols-3 gap-2"
          >
            {(['accueil', 'cours', 'exercices', 'quiz', 'jeux', 'annales', 'revisions', 'langues', 'profil'] as AppView[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => navigate(id)}
                className={`px-3 py-2 text-xs font-medium rounded-lg text-center ${
                  view === id
                    ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                    : 'text-[#475569] hover:bg-[#F1F5F9]'
                }`}
              >
                {id}
              </button>
            ))}
          </nav>
        )}
      </header>

      {/* Compact Android back strip when inside a sub-screen */}
      {isUnlocked && view !== 'accueil' && (
        <div className="border-b border-[#E2E6ED] bg-white">
          <div className="px-3.5 h-10 flex items-center justify-between gap-2 text-xs text-[#64748B]">
            <button
              type="button"
              onClick={() => navigate('accueil')}
              className="inline-flex items-center gap-1.5 font-semibold text-[#1D4ED8] active:opacity-75 whitespace-nowrap shrink-0 min-h-[36px]"
            >
              <Home className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Accueil</span>
            </button>
            <button
              type="button"
              onClick={() => openInvite({ kind: 'app' })}
              className="text-xs font-medium text-[#475569] active:text-[#1D4ED8] whitespace-nowrap shrink-0 min-h-[36px] px-1"
            >
              Inviter un ami
            </button>
          </div>
        </div>
      )}

      {/* Subtle transient XP toast anchored within Android frame */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-28px)] max-w-[420px] px-4 py-2.5 rounded-xl bg-[#0F172A] text-white text-xs font-medium text-center shadow-lg no-print"
        >
          {notice}
        </div>
      )}

      <main className="flex-1 w-full px-3.5 pt-4 pb-24">
        {!isUnlocked ? (
          <AuthGate
            authReady={authReady}
            user={user}
            needsRegistration={needsRegistration}
            inviteCode={initialInviteCode || initialContestId || initialChallengeCode || initialGroupCode}
            onNameSignIn={handleNameSignIn}
            onNameSignUp={handleNameSignUp}
            onContinueLimited={handleContinueLimited}
            onSignOut={handleSignOut}
            onCompleteRegistration={handleCompleteRegistration}
          />
        ) : ONLINE_ONLY_VIEWS.has(view) && !hasFullAccess ? (
          <section
            data-testid="limited-access-lock"
            className="bg-white border border-[#E2E6ED] rounded-2xl p-6 text-center space-y-4 animate-page-enter"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                {!user ? 'Compte requis pour cette section' : 'Connexion internet requise'}
              </h2>
              <p className="text-xs text-[#475569] leading-relaxed">
                {!user
                  ? 'Connecte-toi pour accéder à cette section.'
                  : 'Reconnecte internet pour accéder à cette section.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              {!user && (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="px-4 py-2.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF]"
                >
                  Se connecter / S’inscrire
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('accueil')}
                className="px-4 py-2.5 text-xs font-semibold text-[#1E3A8A] bg-[#F1F5F9] rounded-lg hover:bg-[#E2E8F0]"
              >
                Retour à l’accueil
              </button>
            </div>
          </section>
        ) : (
          <>
            {view === 'accueil' && (
              <HomeView
                profile={profile}
                progress={progress}
                isAuthenticated={Boolean(user)}
                isOnline={isOnline}
                missingPseudo={missingPseudo}
                overdueFlashcardsCount={overdueFlashcards.length}
                unlockedTrophiesCount={unlockedTrophies.length}
                sundayContest={currentSundayContest}
                sundayCompleted={Boolean(weeklyLedger.completed[currentSundayContest.id])}
                rankingStanding={rankingStanding}
                onNavigate={navigate}
                onOpenSubject={openSubject}
                onOpenSubjectPage={openSubjectPage}
                onOpenLesson={openLessonSafe}
                onOpenProfKadi={openProfKadi}
                onSignIn={() => void handleSignIn()}
                onOpenInvite={() => openInvite({ kind: 'app' })}
                onSavePseudo={handleSavePseudo}
              />
            )}

            {view === 'matiere' && (
              <SubjectDetailView
                subjectId={selectedSubjectId}
                gradeLevel={profile?.gradeLevel || '10e'}
                progress={progress}
                allFlashcards={allFlashcards}
                srsMap={srsMap}
                onBack={() => navigate('accueil')}
                onSelectSubject={(id) => openSubjectPage(id)}
                onOpenLesson={openLessonSafe}
                onOpenExercises={(subj) => {
                  setSubjectFocus(subj);
                  navigate('exercices');
                }}
                onOpenQuiz={(subj) => {
                  setSubjectFocus(subj);
                  setFocusedQuizLessonId(null);
                  navigate('quiz');
                }}
                onOpenRevisions={(subj) => {
                  setSubjectFocus(subj);
                  navigate('revisions');
                }}
                onOpenStudio={() => navigate('studio')}
                onOpenAnnales={() => navigate('annales')}
              />
            )}

            {view === 'cours' && (
              <LessonsView
                key={`${subjectFocus}-${focusedLessonId || 'list'}`}
                initialSubject={subjectFocus}
                initialLessonId={focusedLessonId}
                masteredLessonIds={progress.masteredLessonIds}
                passedLessonQuizIds={progress.passedLessonQuizIds || []}
                defaultGradeLevel={profile?.gradeLevel}
                onToggleMastered={handleToggleLessonMastered}
                onStartQuiz={(subj) => {
                  setSubjectFocus(subj);
                  setFocusedQuizLessonId(null);
                  navigate('quiz');
                }}
                onStartLessonQuiz={openLessonQuiz}
                onOpenInStudio={handleOpenLessonInStudio}
              />
            )}

            {view === 'exercices' && (
              <ExercisesView
                key={subjectFocus}
                initialSubject={subjectFocus}
                completedExerciseIds={progress.completedExerciseIds}
                onCompleteExercise={handleCompleteExercise}
              />
            )}

            {view === 'quiz' && (
              <QuizView
                key={`${subjectFocus}-${focusedQuizLessonId || 'general'}`}
                initialSubject={subjectFocus}
                lesson={
                  focusedQuizLessonId
                    ? LESSONS.find((l) => l.id === focusedQuizLessonId) || null
                    : null
                }
                passedLessonQuizIds={progress.passedLessonQuizIds || []}
                onOpenLesson={(targetLesson) => openLessonSafe(targetLesson.subjectId, targetLesson.id)}
                onClearLessonQuiz={() => setFocusedQuizLessonId(null)}
                onFinishQuiz={handleFinishQuiz}
              />
            )}

            {view === 'revisions' && (
              <RevisionsView
                key={subjectFocus}
                initialSubject={subjectFocus}
                progress={progress}
                importedStudioCards={importedStudioCards}
                srsMap={srsMap}
                reminderSettings={reminderSettings}
                onRateFlashcard={handleRateFlashcard}
                onUpdateReminderSettings={handleUpdateReminderSettings}
                onRequestBrowserNotifications={() => void handleRequestBrowserNotifications()}
                onToggleCardMastered={handleToggleCardMastered}
                onResolveMissedQuestion={handleResolveMissedQuestion}
                onUpdateExamDate={handleUpdateExamDate}
                onAwardRevisionXp={handleAwardRevisionXp}
              />
            )}

            {view === 'annales' && (
              <AnnalsView
                initialExamType={profile?.gradeLevel === '7e' ? 'entree7e' : 'bepc'}
                onAwardAnnalsXp={handleAwardAnnalsXp}
              />
            )}

            {view === 'langues' && (
              <LanguagesView
                langXp={progress.subjectXp.langues || 0}
                onAwardLanguageXp={handleAwardLanguageXp}
              />
            )}

            {view === 'oral' && (
              <OralCoachView onAwardOralXp={handleAwardOralXp} />
            )}

            {view === 'concours' && (
              <ContestsView
                isAuthenticated={Boolean(user)}
                authReady={authReady}
                profile={profile}
                leaderboard={leaderboard}
                weeklyLedger={weeklyLedger}
                isOnline={isOnline}
                onAcceptSundayContest={handleAcceptSundayContest}
                onDeclineSundayContest={handleDeclineSundayContest}
                onSignIn={() => void handleSignIn()}
                onContestFinished={handleContestFinished}
              />
            )}

            {view === 'defis' && (
              <ChallengesView
                isAuthenticated={Boolean(user)}
                authReady={authReady}
                profile={profile}
                currentPoints={progress.totalXp}
                initialChallengeCode={initialChallengeCode}
                initialGroupCode={initialGroupCode}
                onSignIn={() => void handleSignIn()}
                onInviteTarget={(target) => openInvite(target)}
                onChallengeCompleted={handleChallengeCompleted}
              />
            )}

            {view === 'jeux' && (
              <GamesView
                userId={user?.uid || 'guest'}
                gradeLevel={profile?.gradeLevel || '10e'}
                flashcards={allFlashcards}
                onAwardGameXp={handleAwardGameXp}
              />
            )}

            {view === 'studio' && (
              <NotebookStudioView
                gradeLevel={profile?.gradeLevel || '10e'}
                sources={notebookSources}
                onUpdateSources={setNotebookSources}
                onAwardXp={handleAwardStudioXp}
                onImportFlashcardsToRevisions={handleImportStudioFlashcards}
              />
            )}

            {view === 'devoir-photo' && (
              <HomeworkPhotoView
                defaultGrade={profile?.gradeLevel || '10e'}
                onAwardHomeworkXp={handleAwardHomeworkXp}
                onImportToStudio={handleImportHomeworkToStudio}
              />
            )}

            {view === 'tech' && (
              <TechLabView
                onAwardTechXp={handleAwardTechXp}
                onImportTrackToStudio={handleImportTechTrackToStudio}
              />
            )}

            {view === 'suivi' && profile && (
              <ClassDashboardView
                profile={profile}
                progress={progress}
                isAuthenticated={Boolean(user)}
                onNavigate={navigate}
                onStartSubjectQuiz={(subj) => {
                  setSubjectFocus(subj);
                  navigate('quiz');
                }}
              />
            )}

            {view === 'orientation' && (
              <OrientationView
                progress={progress}
                onOpenSubject={openSubject}
                onNavigate={navigate}
              />
            )}

            {view === 'classement' && (
              <LeaderboardView
                entries={leaderboard}
                currentUserId={user?.uid || null}
                isAuthenticated={Boolean(user)}
                loading={leaderboardLoading}
                rankingStanding={rankingStanding}
                consecutiveMissed={weeklyLedger.consecutiveMissed}
                penaltyPoints={weeklyLedger.totalPenaltyPoints}
                onOpenContests={() => navigate('concours')}
                onSignIn={() => void handleSignIn()}
              />
            )}

            {view === 'profil' && (
              <ProfileView
                profile={profile}
                progress={progress}
                history={history}
                isAuthenticated={Boolean(user)}
                missingPseudo={missingPseudo}
                reminderSettings={reminderSettings}
                overdueFlashcardsCount={overdueFlashcards.length}
                onUpdateReminderSettings={handleUpdateReminderSettings}
                onRequestBrowserNotifications={() => void handleRequestBrowserNotifications()}
                onSignIn={() => void handleSignIn()}
                onSignOut={() => void handleSignOut()}
                onSaveProfile={handleSaveProfile}
                onSavePseudo={handleSavePseudo}
                onUpdateExamDate={handleUpdateExamDate}
                onOpenInvite={() => openInvite({ kind: 'app' })}
              />
            )}
          </>
        )}
      </main>

      {/* Fixed Android Bottom Navigation Bar with raised center Macil button */}
      {isUnlocked && (
        <nav
          aria-label="Navigation rapide en bas"
          className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[460px] z-30 bg-white/95 backdrop-blur-md border-t border-[#E6ECF5] shadow-[0_-6px_24px_rgba(15,23,42,0.06)] pb-[env(safe-area-inset-bottom)] no-print"
        >
          <div className="px-2 h-16 grid grid-cols-5 items-center relative">
            <button
              type="button"
              onClick={() => navigate('accueil')}
              className={`flex flex-col items-center justify-center gap-1 min-h-[48px] transition-colors ${
                view === 'accueil' ? 'text-[#1D4ED8]' : 'text-[#64748B] active:text-[#0F172A]'
              }`}
            >
              <Home className="w-5 h-5" strokeWidth={view === 'accueil' ? 2.4 : 1.8} aria-hidden="true" />
              <span className={`text-[11px] leading-none ${view === 'accueil' ? 'font-bold' : 'font-medium'}`}>
                Accueil
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('cours')}
              className={`flex flex-col items-center justify-center gap-1 min-h-[48px] transition-colors ${
                view === 'cours' || view === 'matiere' ? 'text-[#1D4ED8]' : 'text-[#64748B] active:text-[#0F172A]'
              }`}
            >
              <BookOpen className="w-5 h-5" strokeWidth={view === 'cours' || view === 'matiere' ? 2.4 : 1.8} aria-hidden="true" />
              <span className={`text-[11px] leading-none ${view === 'cours' || view === 'matiere' ? 'font-bold' : 'font-medium'}`}>
                Cours
              </span>
            </button>

            {/* Center raised Macil AI button */}
            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={openProfKadi}
                aria-label="Parler à Macil"
                className="-mt-7 w-14 h-14 rounded-full bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white flex items-center justify-center shadow-[0_8px_22px_rgba(29,78,216,0.42)] ring-4 ring-white hover:scale-105 active:scale-95 transition-transform"
              >
                <Sparkles className="w-6 h-6" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => navigate('quiz')}
              className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors ${
                view === 'quiz' ? 'text-[#1D4ED8]' : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <HelpCircle className="w-5 h-5" strokeWidth={view === 'quiz' ? 2.4 : 1.8} aria-hidden="true" />
              <span className={`text-[11px] leading-none ${view === 'quiz' ? 'font-bold' : 'font-medium'}`}>
                Quiz
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigate('profil')}
              className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors ${
                view === 'profil' ? 'text-[#1D4ED8]' : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <UserIcon className="w-5 h-5" strokeWidth={view === 'profil' ? 2.4 : 1.8} aria-hidden="true" />
              <span className={`text-[11px] leading-none ${view === 'profil' ? 'font-bold' : 'font-medium'}`}>
                Profil
              </span>
            </button>
          </div>
        </nav>
      )}

      <OfflineIndicator />

      <StudyCompanion
        currentView={view}
        isUnlocked={hasFullAccess}
        displayName={profile?.displayName || ''}
        gradeLevel={profile?.gradeLevel || '10e'}
        subjectLabel={view === 'matiere' || view === 'cours' || view === 'exercices' || view === 'quiz' ? getSubjectLabel(selectedSubjectId) : undefined}
        streak={progress.streak}
        overdueCount={isUnlocked ? overdueFlashcards.length : 0}
        consecutiveQuizPasses={progress.consecutiveQuizPasses || 0}
        totalXp={progress.totalXp}
        moodOverride={companionMoodOverride}
        messageOverride={companionMessageOverride}
        onNavigate={navigate}
      />

      {isUnlocked && (
        <InviteModal
          open={inviteOpen}
          onClose={() => setInviteOpen(false)}
          userCode={
            profile?.referralCode ||
            (user ? buildStudentReferralCode(user.uid) : generateChallengeCode(0.57))
          }
          displayName={profile?.displayName || 'Un élève EduGui'}
          initialTarget={inviteTarget}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
