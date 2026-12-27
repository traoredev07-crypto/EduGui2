import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  memoryLocalCache,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  persistentSingleTabManager,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  ActivityHistoryItem,
  ContestEntry,
  CustomContest,
  GradeFilter,
  GradeLevel,
  GroupAssignment,
  LeaderboardEntry,
  OnlineChallenge,
  StudyGroup,
  StudyGroupMember,
  SubjectFilterId,
  Tournament,
  TournamentParticipant,
  UserProfile,
  UserProgress,
  UserRole,
} from '../types';
import {
  computeInitials,
  createEmptyProgress,
  isValidGradeLevel,
  resolveChallengeWinner,
  sanitizeDisplayName,
} from '../utils/learning';

const app = initializeApp(firebaseConfig);
function createDbInstance() {
  const isBrowser = typeof window !== 'undefined';
  const transportSettings = isBrowser
    ? {
        experimentalAutoDetectLongPolling: true,
        ignoreUndefinedProperties: true,
      }
    : { ignoreUndefinedProperties: true };

  // Prefer multi-tab persistent cache for offline learning, then single-tab, then memory cache,
  // while always preserving long-polling transport settings in sandboxed iframes and proxies.
  try {
    return initializeFirestore(
      app,
      {
        ...transportSettings,
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    try {
      return initializeFirestore(
        app,
        {
          ...transportSettings,
          localCache: persistentLocalCache({
            tabManager: persistentSingleTabManager({ forceOwnership: false }),
          }),
        },
        firebaseConfig.firestoreDatabaseId
      );
    } catch {
      try {
        return initializeFirestore(
          app,
          {
            ...transportSettings,
            localCache: memoryLocalCache(),
          },
          firebaseConfig.firestoreDatabaseId
        );
      } catch {
        return getFirestore(app, firebaseConfig.firestoreDatabaseId);
      }
    }
  }
}
export const db = createDbInstance();
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
        })) || [],
    },
    operationType,
    path,
  };
  const isOfflineErr =
    (typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      String((error as { code?: unknown }).code || '') === 'unavailable') ||
    /client is offline|Could not reach Cloud Firestore backend/i.test(errInfo.error);

  if (isOfflineErr) {
    console.warn('Firestore hors ligne (cache local actif): ', JSON.stringify(errInfo));
  } else {
    console.error('Firestore Error: ', JSON.stringify(errInfo));
  }
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
let onlineListenerAttached = false;
export async function testConnection(): Promise<void> {
  if (connectionTested) return;

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    if (typeof window !== 'undefined' && !onlineListenerAttached) {
      onlineListenerAttached = true;
      window.addEventListener(
        'online',
        () => {
          onlineListenerAttached = false;
          void testConnection();
        },
        { once: true }
      );
    }
    return;
  }

  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    const errCode =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code || '')
        : '';
    // Default-deny rule on /test/connection returns permission-denied when Firestore IS reachable.
    if (errCode === 'permission-denied') return;

    const errMsg = error instanceof Error ? error.message : String(error);
    const isOfflineLike =
      errCode === 'unavailable' ||
      /the client is offline|Could not reach Cloud Firestore backend/i.test(errMsg) ||
      (typeof navigator !== 'undefined' && !navigator.onLine);

    if (isOfflineLike) {
      // Transient network / proxy timeout: keep the app working smoothly in offline cache mode.
      console.warn('Firestore temporairement inaccessible — mode hors ligne actif.');
      connectionTested = false;
      if (typeof window !== 'undefined' && !onlineListenerAttached) {
        onlineListenerAttached = true;
        window.addEventListener(
          'online',
          () => {
            onlineListenerAttached = false;
            void testConnection();
          },
          { once: true }
        );
      }
      return;
    }
  }
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName?: string
): Promise<User> {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const trimmedName = (displayName || '').trim();
  if (trimmedName.length >= 2) {
    try {
      await updateProfile(credential.user, { displayName: trimmedName.slice(0, 50) });
    } catch {
      // Non-blocking: displayName is also captured in Stage 2 registration
    }
  }
  return credential.user;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  return credential.user;
}

export async function resetPasswordByEmail(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'auth/operation-not-allowed':
      return "La connexion par e-mail et mot de passe n'est pas encore activée. Dans la console Firebase, ouvrez Authentication → Sign-in method et activez « Email/Password ».";
    case 'auth/invalid-email':
      return 'Veuillez saisir une adresse e-mail valide.';
    case 'auth/email-already-in-use':
      return 'Un compte existe déjà avec cette adresse e-mail. Essayez de vous connecter ou réinitialisez votre mot de passe.';
    case 'auth/weak-password':
      return 'Le mot de passe est trop court : utilisez au moins 6 caractères.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Adresse e-mail ou mot de passe incorrect.';
    case 'auth/too-many-requests':
      return 'Trop de tentatives. Veuillez patienter quelques minutes avant de réessayer.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Connexion Google annulée.';
    case 'auth/popup-blocked':
      return 'Fenêtre de connexion bloquée par le navigateur. Autorisez les pop-ups ou utilisez la connexion par e-mail.';
    case 'auth/network-request-failed':
      return 'Problème de connexion réseau. Vérifiez votre accès internet et réessayez.';
    default:
      return 'Authentification impossible pour le moment. Vérifiez vos informations et réessayez.';
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  return Date.now();
}

function coerceGradeLevel(raw: unknown, fallback: GradeLevel = '10e'): GradeLevel {
  if (typeof raw === 'string' && isValidGradeLevel(raw)) {
    return raw;
  }
  return fallback;
}

function parseProgressSnap(uid: string, d: Record<string, unknown>): UserProgress {
  return {
    userId: uid,
    totalXp: typeof d.totalXp === 'number' ? d.totalXp : 0,
    streak: typeof d.streak === 'number' ? d.streak : 0,
    lastStudyDate: typeof d.lastStudyDate === 'string' ? d.lastStudyDate : '',
    masteredLessonIds: Array.isArray(d.masteredLessonIds) ? d.masteredLessonIds : [],
    completedExerciseIds: Array.isArray(d.completedExerciseIds) ? d.completedExerciseIds : [],
    masteredCardIds: Array.isArray(d.masteredCardIds) ? d.masteredCardIds : [],
    missedQuestionIds: Array.isArray(d.missedQuestionIds) ? d.missedQuestionIds : [],
    examTargetDate: typeof d.examTargetDate === 'string' ? d.examTargetDate : '',
    quizzesCompleted: typeof d.quizzesCompleted === 'number' ? d.quizzesCompleted : 0,
    challengesWon: typeof d.challengesWon === 'number' ? d.challengesWon : 0,
    bestQuizScore: typeof d.bestQuizScore === 'number' ? d.bestQuizScore : 0,
    consecutiveQuizPasses: typeof d.consecutiveQuizPasses === 'number' ? d.consecutiveQuizPasses : 0,
    bestQuizWinStreak: typeof d.bestQuizWinStreak === 'number' ? d.bestQuizWinStreak : 0,
    subjectXp: d.subjectXp && typeof d.subjectXp === 'object' ? (d.subjectXp as Record<string, number>) : {},
    badges: Array.isArray(d.badges) ? d.badges : [],
  };
}

function coerceRole(raw: unknown): UserRole {
  return raw === 'enseignant_parent' ? 'enseignant_parent' : 'eleve';
}

export async function fetchExistingUserProfileAndProgress(
  user: User
): Promise<{ profile: UserProfile | null; progress: UserProgress; needsRegistration: boolean }> {
  const uid = user.uid;
  let profile: UserProfile | null = null;
  let progress: UserProgress = createEmptyProgress(uid);

  try {
    const profileSnap = await getDoc(doc(db, 'users', uid));
    if (!profileSnap.exists()) {
      return { profile: null, progress, needsRegistration: true };
    }
    const data = profileSnap.data();
    profile = {
      userId: uid,
      email: typeof data.email === 'string' ? data.email : undefined,
      displayName: String(data.displayName || user.displayName || 'Élève'),
      gradeLevel: coerceGradeLevel(data.gradeLevel, '10e'),
      dailyGoalXp: typeof data.dailyGoalXp === 'number' ? data.dailyGoalXp : 100,
      role: coerceRole(data.role),
      school: typeof data.school === 'string' ? data.school : '',
      registered: data.registered === false ? false : true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  try {
    const progressSnap = await getDoc(doc(db, 'users', uid, 'progress', 'state'));
    if (progressSnap.exists()) {
      progress = parseProgressSnap(uid, progressSnap.data());
    } else {
      await setDoc(doc(db, 'users', uid, 'progress', 'state'), {
        ...progress,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/progress/state`);
  }

  if (profile) {
    // Non-blocking so slow/offline networks never stall app boot hydration
    void syncLeaderboardEntry(profile, progress).catch(() => {});
  }

  return {
    profile,
    progress,
    needsRegistration: profile?.registered === false,
  };
}

export async function completeUserRegistration(
  user: User,
  form: {
    displayName: string;
    gradeLevel: GradeLevel;
    dailyGoalXp: number;
    role: UserRole;
    school?: string;
  }
): Promise<{ profile: UserProfile; progress: UserProgress }> {
  const uid = user.uid;
  const safeName = sanitizeDisplayName(form.displayName) || 'Élève';
  const safeGoal = Math.max(20, Math.min(2000, Math.round(form.dailyGoalXp)));
  const safeSchool = (form.school || '').trim().slice(0, 80);

  const profile: UserProfile = {
    userId: uid,
    email: user.email || undefined,
    displayName: safeName,
    gradeLevel: form.gradeLevel,
    dailyGoalXp: safeGoal,
    role: form.role,
    school: safeSchool,
    registered: true,
  };

  try {
    const existingSnap = await getDoc(doc(db, 'users', uid));
    if (existingSnap.exists()) {
      await updateDoc(doc(db, 'users', uid), {
        displayName: safeName,
        gradeLevel: form.gradeLevel,
        dailyGoalXp: safeGoal,
        role: form.role,
        school: safeSchool,
        registered: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'users', uid), {
        userId: uid,
        ...(user.email ? { email: user.email.slice(0, 200) } : {}),
        displayName: safeName,
        gradeLevel: form.gradeLevel,
        dailyGoalXp: safeGoal,
        role: form.role,
        school: safeSchool,
        registered: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  let progress = createEmptyProgress(uid);
  try {
    const progressSnap = await getDoc(doc(db, 'users', uid, 'progress', 'state'));
    if (progressSnap.exists()) {
      progress = parseProgressSnap(uid, progressSnap.data());
    } else {
      await setDoc(doc(db, 'users', uid, 'progress', 'state'), {
        ...progress,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/progress/state`);
  }

  await syncLeaderboardEntry(profile, progress);
  return { profile, progress };
}

export async function updateUserProfile(
  uid: string,
  updates: {
    displayName: string;
    gradeLevel: GradeLevel;
    dailyGoalXp: number;
    role?: UserRole;
    school?: string;
  },
  progress: UserProgress,
  existingProfile?: UserProfile | null
): Promise<UserProfile> {
  const safeName = sanitizeDisplayName(updates.displayName);
  const safeGoal = Math.max(20, Math.min(2000, Math.round(updates.dailyGoalXp)));
  const safeRole = updates.role
    ? coerceRole(updates.role)
    : existingProfile?.role;
  const safeSchool =
    typeof updates.school === 'string'
      ? updates.school.trim().slice(0, 80)
      : existingProfile?.school;
  const profilePath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: safeName,
      gradeLevel: updates.gradeLevel,
      dailyGoalXp: safeGoal,
      ...(updates.role ? { role: coerceRole(updates.role) } : {}),
      ...(typeof updates.school === 'string' ? { school: updates.school.trim().slice(0, 80) } : {}),
      registered: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, profilePath);
  }
  const nextProfile: UserProfile = {
    userId: uid,
    email: existingProfile?.email,
    displayName: safeName,
    gradeLevel: updates.gradeLevel,
    dailyGoalXp: safeGoal,
    role: safeRole,
    school: safeSchool,
    registered: true,
  };
  await syncLeaderboardEntry(nextProfile, progress);
  return nextProfile;
}

export async function saveUserProgressAndLeaderboard(
  profile: UserProfile,
  progress: UserProgress
): Promise<void> {
  const uid = profile.userId;
  const payload = {
    userId: uid,
    totalXp: Math.max(0, Math.min(1000000, Math.round(progress.totalXp))),
    streak: Math.max(0, Math.min(3650, Math.round(progress.streak))),
    lastStudyDate: progress.lastStudyDate.slice(0, 20),
    masteredLessonIds: progress.masteredLessonIds.slice(0, 300),
    completedExerciseIds: progress.completedExerciseIds.slice(0, 2000),
    masteredCardIds: progress.masteredCardIds.slice(0, 300),
    missedQuestionIds: (progress.missedQuestionIds || []).slice(0, 80),
    examTargetDate: (progress.examTargetDate || '').slice(0, 20),
    quizzesCompleted: Math.max(0, Math.min(50000, Math.round(progress.quizzesCompleted))),
    challengesWon: Math.max(0, Math.min(50000, Math.round(progress.challengesWon))),
    bestQuizScore: Math.max(0, Math.min(20, Number(progress.bestQuizScore) || 0)),
    consecutiveQuizPasses: Math.max(0, Math.min(5000, Math.round(progress.consecutiveQuizPasses || 0))),
    bestQuizWinStreak: Math.max(0, Math.min(5000, Math.round(progress.bestQuizWinStreak || 0))),
    subjectXp: progress.subjectXp,
    badges: progress.badges.slice(0, 40),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'progress', 'state'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/progress/state`);
  }

  await syncLeaderboardEntry(profile, progress);
}

export async function syncLeaderboardEntry(
  profile: UserProfile,
  progress: UserProgress
): Promise<void> {
  const uid = profile.userId;
  const safeName = sanitizeDisplayName(profile.displayName) || 'Élève';
  const entry = {
    userId: uid,
    displayName: safeName,
    initials: computeInitials(safeName),
    gradeLevel: coerceGradeLevel(profile.gradeLevel, '10e'),
    points: Math.max(0, Math.min(1000000, Math.round(progress.totalXp))),
    streak: Math.max(0, Math.min(3650, Math.round(progress.streak))),
    quizzesCompleted: Math.max(0, Math.min(50000, Math.round(progress.quizzesCompleted))),
    exercisesCompleted: Math.max(0, Math.min(50000, progress.completedExerciseIds.length)),
    lessonsMastered: Math.max(0, Math.min(5000, progress.masteredLessonIds.length)),
    challengesWon: Math.max(0, Math.min(50000, Math.round(progress.challengesWon))),
    badgeCount: Math.max(0, Math.min(50, progress.badges.length)),
    subjectPoints: progress.subjectXp,
    isPublic: true,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'leaderboard', uid), entry);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leaderboard/${uid}`);
  }
}

export async function recordActivityHistory(
  uid: string,
  item: {
    kind: ActivityHistoryItem['kind'];
    title: string;
    subjectId: SubjectFilterId | 'tech' | 'langues';
    xpEarned: number;
    scoreOutOf20?: number;
  }
): Promise<void> {
  const entryId = `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const path = `users/${uid}/history/${entryId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'history', entryId), {
      userId: uid,
      kind: item.kind,
      title: item.title.slice(0, 120),
      subjectId: item.subjectId,
      xpEarned: Math.max(0, Math.min(2000, Math.round(item.xpEarned))),
      ...(typeof item.scoreOutOf20 === 'number'
        ? { scoreOutOf20: Math.max(0, Math.min(20, item.scoreOutOf20)) }
        : {}),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserHistory(uid: string): Promise<ActivityHistoryItem[]> {
  const path = `users/${uid}/history`;
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', uid),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          kind: data.kind,
          title: String(data.title || ''),
          subjectId: data.subjectId || 'mix',
          xpEarned: typeof data.xpEarned === 'number' ? data.xpEarned : 0,
          scoreOutOf20: typeof data.scoreOutOf20 === 'number' ? data.scoreOutOf20 : undefined,
          createdAtMs: toMillis(data.createdAt),
        };
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
      .slice(0, 20);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeLeaderboard(
  onData: (entries: LeaderboardEntry[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'leaderboard';
  const q = query(
    collection(db, path),
    where('isPublic', '==', true),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: LeaderboardEntry[] = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            userId: String(d.userId || docSnap.id),
            displayName: String(d.displayName || 'Élève'),
            initials: String(d.initials || 'EL'),
            gradeLevel: coerceGradeLevel(d.gradeLevel, '10e'),
            points: typeof d.points === 'number' ? d.points : 0,
            streak: typeof d.streak === 'number' ? d.streak : 0,
            quizzesCompleted: typeof d.quizzesCompleted === 'number' ? d.quizzesCompleted : 0,
            exercisesCompleted: typeof d.exercisesCompleted === 'number' ? d.exercisesCompleted : 0,
            lessonsMastered: typeof d.lessonsMastered === 'number' ? d.lessonsMastered : 0,
            challengesWon: typeof d.challengesWon === 'number' ? d.challengesWon : 0,
            badgeCount: typeof d.badgeCount === 'number' ? d.badgeCount : 0,
            subjectPoints: d.subjectPoints && typeof d.subjectPoints === 'object' ? d.subjectPoints : {},
            isPublic: Boolean(d.isPublic),
            updatedAtMs: toMillis(d.updatedAt),
          };
        })
        .sort((a, b) => b.points - a.points)
        .slice(0, 50);
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeChallenges(
  onData: (challenges: OnlineChallenge[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'challenges';
  const q = query(
    collection(db, path),
    where('isPublic', '==', true),
    limit(60)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: OnlineChallenge[] = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            code: String(d.code || ''),
            title: String(d.title || 'Défi EduGui'),
            subjectId: d.subjectId || 'mix',
            gradeLevel: (d.gradeLevel === 'all' ? 'all' : coerceGradeLevel(d.gradeLevel, '10e')) as GradeFilter,
            questionIds: Array.isArray(d.questionIds) ? d.questionIds : [],
            creatorId: String(d.creatorId || ''),
            creatorName: String(d.creatorName || 'Élève'),
            creatorScore: typeof d.creatorScore === 'number' ? d.creatorScore : 0,
            creatorTimeSec: typeof d.creatorTimeSec === 'number' ? d.creatorTimeSec : 0,
            creatorFinished: Boolean(d.creatorFinished),
            opponentId: String(d.opponentId || ''),
            opponentName: String(d.opponentName || ''),
            opponentScore: typeof d.opponentScore === 'number' ? d.opponentScore : 0,
            opponentTimeSec: typeof d.opponentTimeSec === 'number' ? d.opponentTimeSec : 0,
            opponentFinished: Boolean(d.opponentFinished),
            winnerId: String(d.winnerId || ''),
            status: d.status || 'open',
            isPublic: Boolean(d.isPublic),
            createdAtMs: toMillis(d.createdAt),
            updatedAtMs: toMillis(d.updatedAt),
          };
        })
        .sort((a, b) => (b.updatedAtMs || 0) - (a.updatedAtMs || 0))
        .slice(0, 25);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createOnlineChallenge(params: {
  code: string;
  title: string;
  subjectId: SubjectFilterId;
  gradeLevel: GradeFilter;
  questionIds: string[];
  profile: UserProfile;
}): Promise<OnlineChallenge> {
  const challengeId = `ch-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const path = `challenges/${challengeId}`;
  const docData = {
    code: params.code.toUpperCase().slice(0, 12),
    title: params.title.slice(0, 100),
    subjectId: params.subjectId,
    gradeLevel: params.gradeLevel,
    questionIds: params.questionIds.slice(0, 15),
    creatorId: params.profile.userId,
    creatorName: sanitizeDisplayName(params.profile.displayName) || 'Élève',
    creatorScore: 0,
    creatorTimeSec: 0,
    creatorFinished: false,
    opponentId: '',
    opponentName: '',
    opponentScore: 0,
    opponentTimeSec: 0,
    opponentFinished: false,
    winnerId: '',
    status: 'open' as const,
    isPublic: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'challenges', challengeId), docData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: challengeId,
    ...docData,
    createdAtMs: Date.now(),
    updatedAtMs: Date.now(),
  };
}

export async function joinOnlineChallenge(
  challengeId: string,
  profile: UserProfile
): Promise<void> {
  const path = `challenges/${challengeId}`;
  try {
    await updateDoc(doc(db, 'challenges', challengeId), {
      opponentId: profile.userId,
      opponentName: sanitizeDisplayName(profile.displayName) || 'Élève',
      status: 'active',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitChallengeResult(
  challenge: OnlineChallenge,
  userId: string,
  score: number,
  timeSec: number
): Promise<{ winnerId: string; status: 'open' | 'active' | 'finished' }> {
  const isCreator = challenge.creatorId === userId;
  const safeScore = Math.max(0, Math.min(20, Math.round(score)));
  const safeTime = Math.max(0, Math.min(3600, Math.round(timeSec)));

  const nextState = resolveChallengeWinner({
    creatorId: challenge.creatorId,
    creatorScore: isCreator ? safeScore : challenge.creatorScore,
    creatorTimeSec: isCreator ? safeTime : challenge.creatorTimeSec,
    creatorFinished: isCreator ? true : challenge.creatorFinished,
    opponentId: challenge.opponentId,
    opponentScore: !isCreator ? safeScore : challenge.opponentScore,
    opponentTimeSec: !isCreator ? safeTime : challenge.opponentTimeSec,
    opponentFinished: !isCreator ? true : challenge.opponentFinished,
  });

  const path = `challenges/${challenge.id}`;
  try {
    if (isCreator) {
      await updateDoc(doc(db, 'challenges', challenge.id), {
        creatorScore: safeScore,
        creatorTimeSec: safeTime,
        creatorFinished: true,
        winnerId: nextState.winnerId,
        status: nextState.status,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'challenges', challenge.id), {
        opponentScore: safeScore,
        opponentTimeSec: safeTime,
        opponentFinished: true,
        winnerId: nextState.winnerId,
        status: nextState.status,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  return nextState;
}

export async function submitContestScore(params: {
  contestId: string;
  profile: UserProfile;
  score: number;
  totalQuestions: number;
  scoreOutOf20: number;
  timeSec: number;
}): Promise<void> {
  const path = `contests/${params.contestId}/entries/${params.profile.userId}`;
  const ref = doc(db, 'contests', params.contestId, 'entries', params.profile.userId);
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const prevScore = Number(existingSnap.data().score || 0);
      if (params.score < prevScore) return;
      await updateDoc(ref, {
        displayName: sanitizeDisplayName(params.profile.displayName) || 'Élève',
        gradeLevel: coerceGradeLevel(params.profile.gradeLevel, '10e'),
        score: Math.round(params.score),
        totalQuestions: Math.round(params.totalQuestions),
        scoreOutOf20: Number(params.scoreOutOf20),
        timeSec: Math.max(0, Math.min(7200, Math.round(params.timeSec))),
        isPublic: true,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: params.profile.userId,
        contestId: params.contestId,
        displayName: sanitizeDisplayName(params.profile.displayName) || 'Élève',
        gradeLevel: coerceGradeLevel(params.profile.gradeLevel, '10e'),
        score: Math.round(params.score),
        totalQuestions: Math.round(params.totalQuestions),
        scoreOutOf20: Number(params.scoreOutOf20),
        timeSec: Math.max(0, Math.min(7200, Math.round(params.timeSec))),
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeContestEntries(
  contestId: string,
  onData: (entries: ContestEntry[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `contests/${contestId}/entries`;
  const q = query(
    collection(db, path),
    where('isPublic', '==', true),
    limit(60)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const entries: ContestEntry[] = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            userId: String(d.userId || docSnap.id),
            contestId: String(d.contestId || contestId),
            displayName: String(d.displayName || 'Élève'),
            gradeLevel: coerceGradeLevel(d.gradeLevel, '10e'),
            score: typeof d.score === 'number' ? d.score : 0,
            totalQuestions: typeof d.totalQuestions === 'number' ? d.totalQuestions : 10,
            scoreOutOf20: typeof d.scoreOutOf20 === 'number' ? d.scoreOutOf20 : 0,
            timeSec: typeof d.timeSec === 'number' ? d.timeSec : 0,
            isPublic: Boolean(d.isPublic),
            updatedAtMs: toMillis(d.updatedAt),
          };
        })
        .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.timeSec - b.timeSec))
        .slice(0, 20);
      onData(entries);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

// --- Groupes de classe ---

export function subscribeStudyGroups(
  onData: (groups: StudyGroup[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'studyGroups';
  const q = query(
    collection(db, path),
    where('isPublic', '==', true),
    limit(60)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: StudyGroup[] = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            code: String(d.code || ''),
            name: String(d.name || 'Groupe de classe'),
            gradeLevel: (d.gradeLevel === 'all' ? 'all' : coerceGradeLevel(d.gradeLevel, '10e')) as GradeFilter,
            creatorId: String(d.creatorId || ''),
            creatorName: String(d.creatorName || 'Élève'),
            isPublic: Boolean(d.isPublic),
            createdAtMs: toMillis(d.createdAt),
          };
        })
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
        .slice(0, 25);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeGroupMembers(
  groupId: string,
  onData: (members: StudyGroupMember[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `studyGroups/${groupId}/members`;
  const q = query(
    collection(db, path),
    where('isPublic', '==', true),
    limit(60)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const members: StudyGroupMember[] = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            userId: String(d.userId || docSnap.id),
            groupId: String(d.groupId || groupId),
            displayName: String(d.displayName || 'Élève'),
            gradeLevel: coerceGradeLevel(d.gradeLevel, '10e'),
            points: typeof d.points === 'number' ? d.points : 0,
            joinedAtMs: toMillis(d.updatedAt),
          };
        })
        .sort((a, b) => b.points - a.points)
        .slice(0, 30);
      onData(members);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createStudyGroup(params: {
  code: string;
  name: string;
  gradeLevel: GradeFilter;
  profile: UserProfile;
  points: number;
}): Promise<StudyGroup> {
  const groupId = `grp-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const safeCode = params.code.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
  const safeName = params.name.trim().slice(0, 80);
  const creatorName = sanitizeDisplayName(params.profile.displayName) || 'Élève';
  try {
    await setDoc(doc(db, 'studyGroups', groupId), {
      code: safeCode,
      name: safeName,
      gradeLevel: params.gradeLevel,
      creatorId: params.profile.userId,
      creatorName,
      isPublic: true,
      createdAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'studyGroups', groupId, 'members', params.profile.userId), {
      userId: params.profile.userId,
      groupId,
      displayName: creatorName,
      gradeLevel: coerceGradeLevel(params.profile.gradeLevel, '10e'),
      points: Math.max(0, Math.min(1000000, Math.round(params.points))),
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `studyGroups/${groupId}`);
  }
  return {
    id: groupId,
    code: safeCode,
    name: safeName,
    gradeLevel: params.gradeLevel,
    creatorId: params.profile.userId,
    creatorName,
    isPublic: true,
    createdAtMs: Date.now(),
  };
}

export async function joinStudyGroup(
  groupId: string,
  profile: UserProfile,
  points: number
): Promise<void> {
  const path = `studyGroups/${groupId}/members/${profile.userId}`;
  const ref = doc(db, 'studyGroups', groupId, 'members', profile.userId);
  try {
    const snap = await getDoc(ref);
    const payload = {
      displayName: sanitizeDisplayName(profile.displayName) || 'Élève',
      gradeLevel: coerceGradeLevel(profile.gradeLevel, '10e'),
      points: Math.max(0, Math.min(1000000, Math.round(points))),
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        userId: profile.userId,
        groupId,
        ...payload,
        isPublic: true,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Tournois multijoueurs ---

export function subscribeTournaments(
  onData: (tournaments: Tournament[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'tournaments';
  const q = query(
    collection(db, path),
    where('isPublic', '==', true),
    limit(60)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Tournament[] = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            title: String(d.title || 'Tournoi EduGui'),
            subjectId: d.subjectId || 'mix',
            gradeLevel: (d.gradeLevel === 'all' ? 'all' : coerceGradeLevel(d.gradeLevel, '10e')) as GradeFilter,
            questionIds: Array.isArray(d.questionIds) ? d.questionIds : [],
            creatorId: String(d.creatorId || ''),
            creatorName: String(d.creatorName || 'Élève'),
            status: d.status === 'finished' ? ('finished' as const) : ('open' as const),
            isPublic: Boolean(d.isPublic),
            createdAtMs: toMillis(d.createdAt),
          };
        })
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
        .slice(0, 20);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeTournamentParticipants(
  tournamentId: string,
  onData: (participants: TournamentParticipant[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `tournaments/${tournamentId}/participants`;
  const q = query(
    collection(db, path),
    where('isPublic', '==', true),
    limit(60)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: TournamentParticipant[] = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            userId: String(d.userId || docSnap.id),
            tournamentId: String(d.tournamentId || tournamentId),
            displayName: String(d.displayName || 'Élève'),
            gradeLevel: coerceGradeLevel(d.gradeLevel, '10e'),
            score: typeof d.score === 'number' ? d.score : 0,
            timeSec: typeof d.timeSec === 'number' ? d.timeSec : 0,
            isPublic: Boolean(d.isPublic),
            updatedAtMs: toMillis(d.updatedAt),
          };
        })
        .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.timeSec - b.timeSec))
        .slice(0, 30);
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createTournament(params: {
  title: string;
  subjectId: SubjectFilterId;
  gradeLevel: GradeFilter;
  questionIds: string[];
  profile: UserProfile;
}): Promise<Tournament> {
  const tournamentId = `trn-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const safeTitle = params.title.trim().slice(0, 100);
  const creatorName = sanitizeDisplayName(params.profile.displayName) || 'Élève';
  try {
    await setDoc(doc(db, 'tournaments', tournamentId), {
      title: safeTitle,
      subjectId: params.subjectId,
      gradeLevel: params.gradeLevel,
      questionIds: params.questionIds.slice(0, 15),
      creatorId: params.profile.userId,
      creatorName,
      status: 'open',
      isPublic: true,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `tournaments/${tournamentId}`);
  }
  return {
    id: tournamentId,
    title: safeTitle,
    subjectId: params.subjectId,
    gradeLevel: params.gradeLevel,
    questionIds: params.questionIds.slice(0, 15),
    creatorId: params.profile.userId,
    creatorName,
    status: 'open',
    isPublic: true,
    createdAtMs: Date.now(),
  };
}

export async function submitTournamentScore(params: {
  tournamentId: string;
  profile: UserProfile;
  score: number;
  timeSec: number;
}): Promise<void> {
  const path = `tournaments/${params.tournamentId}/participants/${params.profile.userId}`;
  const ref = doc(db, 'tournaments', params.tournamentId, 'participants', params.profile.userId);
  const safeScore = Math.max(0, Math.min(20, Math.round(params.score)));
  const safeTime = Math.max(0, Math.min(3600, Math.round(params.timeSec)));
  const displayName = sanitizeDisplayName(params.profile.displayName) || 'Élève';
  const gradeLevel = coerceGradeLevel(params.profile.gradeLevel, '10e');

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const prevScore = Number(snap.data().score || 0);
      if (safeScore < prevScore) return;
      await updateDoc(ref, {
        displayName,
        gradeLevel,
        score: safeScore,
        timeSec: safeTime,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        userId: params.profile.userId,
        tournamentId: params.tournamentId,
        displayName,
        gradeLevel,
        score: safeScore,
        timeSec: safeTime,
        isPublic: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Concours personnalisés (communautaires) ---

export function subscribeCustomContests(
  onData: (contests: CustomContest[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'customContests';
  const q = query(
    collection(db, path),
    where('isPublic', '==', true),
    limit(60)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: CustomContest[] = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            code: String(d.code || 'CONC-OPEN'),
            title: String(d.title || 'Concours communautaire'),
            subtitle: String(d.subtitle || 'Épreuve chronométrée'),
            subjectId: (d.subjectId || 'mix') as SubjectFilterId,
            gradeLevel: (d.gradeLevel === 'all' ? 'all' : coerceGradeLevel(d.gradeLevel, '10e')) as GradeFilter,
            questionCount: typeof d.questionCount === 'number' ? d.questionCount : 10,
            durationSec: typeof d.durationSec === 'number' ? d.durationSec : 300,
            xpReward: typeof d.xpReward === 'number' ? d.xpReward : 180,
            creatorId: String(d.creatorId || ''),
            creatorName: String(d.creatorName || 'Organisateur'),
            isBepcFull: Boolean(d.isBepcFull),
            isPublic: Boolean(d.isPublic),
            createdAtMs: toMillis(d.createdAt),
          };
        })
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
        .slice(0, 20);
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createCustomContest(params: {
  code: string;
  title: string;
  subtitle: string;
  subjectId: SubjectFilterId;
  gradeLevel: GradeFilter;
  questionCount: number;
  durationSec: number;
  xpReward: number;
  isBepcFull?: boolean;
  profile: UserProfile;
}): Promise<CustomContest> {
  const contestId = `cc-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const safeCode = params.code.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
  const safeTitle = params.title.trim().slice(0, 100);
  const safeSubtitle = params.subtitle.trim().slice(0, 120) || 'Concours ouvert';
  const safeCount = Math.max(5, Math.min(25, Math.round(params.questionCount)));
  const safeDuration = Math.max(120, Math.min(3600, Math.round(params.durationSec)));
  const safeXp = Math.max(50, Math.min(500, Math.round(params.xpReward)));
  const creatorName = sanitizeDisplayName(params.profile.displayName) || 'Organisateur';

  const payload = {
    code: safeCode,
    title: safeTitle,
    subtitle: safeSubtitle,
    subjectId: params.subjectId,
    gradeLevel: params.gradeLevel,
    questionCount: safeCount,
    durationSec: safeDuration,
    xpReward: safeXp,
    creatorId: params.profile.userId,
    creatorName,
    isBepcFull: Boolean(params.isBepcFull),
    isPublic: true,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'customContests', contestId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `customContests/${contestId}`);
  }

  return {
    id: contestId,
    code: safeCode,
    title: safeTitle,
    subtitle: safeSubtitle,
    subjectId: params.subjectId,
    gradeLevel: params.gradeLevel,
    questionCount: safeCount,
    durationSec: safeDuration,
    xpReward: safeXp,
    creatorId: params.profile.userId,
    creatorName,
    isBepcFull: Boolean(params.isBepcFull),
    isPublic: true,
    createdAtMs: Date.now(),
  };
}

// --- Devoirs de classe (Tableau de bord Professeur / Parent) ---

export function subscribeGroupAssignments(
  groupId: string,
  onData: (assignments: GroupAssignment[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `studyGroups/${groupId}/assignments`;
  const q = query(
    collection(db, path),
    where('isPublic', '==', true),
    limit(60)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: GroupAssignment[] = snapshot.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            groupId: String(d.groupId || groupId),
            title: String(d.title || 'Devoir surveillé'),
            examType:
              d.examType === 'bepc' || d.examType === 'entree7e' ? d.examType : 'quiz',
            subjectId: (d.subjectId || 'mix') as SubjectFilterId,
            dueDate: String(d.dueDate || ''),
            questionCount: typeof d.questionCount === 'number' ? d.questionCount : 10,
            creatorId: String(d.creatorId || ''),
            creatorName: String(d.creatorName || 'Enseignant'),
            isPublic: Boolean(d.isPublic),
            createdAtMs: toMillis(d.createdAt),
          };
        })
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
        .slice(0, 20);
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createGroupAssignment(params: {
  groupId: string;
  title: string;
  examType: 'quiz' | 'bepc' | 'entree7e';
  subjectId: SubjectFilterId;
  dueDate: string;
  questionCount: number;
  profile: UserProfile;
}): Promise<GroupAssignment> {
  const assignmentId = `asg-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const safeTitle = params.title.trim().slice(0, 100);
  const safeDue = params.dueDate.trim().slice(0, 20);
  const safeCount = Math.max(5, Math.min(25, Math.round(params.questionCount)));
  const creatorName = sanitizeDisplayName(params.profile.displayName) || 'Enseignant';

  const payload = {
    groupId: params.groupId,
    title: safeTitle,
    examType: params.examType,
    subjectId: params.subjectId,
    dueDate: safeDue,
    questionCount: safeCount,
    creatorId: params.profile.userId,
    creatorName,
    isPublic: true,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'studyGroups', params.groupId, 'assignments', assignmentId), payload);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.CREATE,
      `studyGroups/${params.groupId}/assignments/${assignmentId}`
    );
  }

  return {
    id: assignmentId,
    groupId: params.groupId,
    title: safeTitle,
    examType: params.examType,
    subjectId: params.subjectId,
    dueDate: safeDue,
    questionCount: safeCount,
    creatorId: params.profile.userId,
    creatorName,
    isPublic: true,
    createdAtMs: Date.now(),
  };
}

