export type SubjectId =
  | 'maths'
  | 'physique'
  | 'chimie'
  | 'biologie'
  | 'ecm'
  | 'histoire'
  | 'francais'
  | 'anglais'
  | 'geographie';

export type SubjectFilterId = SubjectId | 'mix';
// Système éducatif guinéen (MEPU-A / INRAP) : 7e à 10e année (BEPC)
export type GradeLevel = '7e' | '8e' | '9e' | '10e';
export type GradeFilter = 'all' | GradeLevel;
export type Difficulty = 'Facile' | 'Moyen' | 'Difficile';
export type SubjectGroup = 'Sciences' | 'Humanités' | 'Langues';

export type AppView =
  | 'accueil'
  | 'cours'
  | 'exercices'
  | 'quiz'
  | 'revisions'
  | 'annales'
  | 'concours'
  | 'defis'
  | 'jeux'
  | 'classement'
  | 'studio'
  | 'devoir-photo'
  | 'tech'
  | 'langues'
  | 'oral'
  | 'suivi'
  | 'orientation'
  | 'matiere'
  | 'profil';

export interface SubjectInfo {
  id: SubjectId;
  name: string;
  shortName: string;
  group: SubjectGroup;
  description: string;
  accentHex: string;
  softBgClass: string;
  textClass: string;
  borderClass: string;
  image: string;
  bepcCoeff: number;
}

export interface LessonSection {
  heading: string;
  body: string;
  formula?: string;
  example?: string;
}

export interface Lesson {
  id: string;
  subjectId: SubjectId;
  gradeLevel: GradeLevel;
  order?: number;
  title: string;
  summary: string;
  durationMin: number;
  xpReward: number;
  objectives: string[];
  sections: LessonSection[];
  keyTakeaway: string;
  sources?: string[];
}

export type ExerciseType = 'qcm' | 'numeric' | 'text';

export interface Exercise {
  id: string;
  subjectId: SubjectId;
  gradeLevel: GradeLevel;
  difficulty: Difficulty;
  title: string;
  statement: string;
  type: ExerciseType;
  choices?: string[];
  correctAnswer: string;
  unit?: string;
  tolerance?: number;
  hint: string;
  solutionSteps: string[];
  xpReward: number;
}

export interface QuizQuestion {
  id: string;
  subjectId: SubjectId;
  gradeLevel: GradeLevel;
  lessonId?: string;
  difficulty: Difficulty;
  question: string;
  choices: string[];
  correctIndex: number;
  explanation: string;
}

export interface Flashcard {
  id: string;
  subjectId: SubjectId;
  gradeLevel: GradeLevel;
  front: string;
  back: string;
  formula?: string;
}

export interface Contest {
  id: string;
  title: string;
  subtitle: string;
  subjectId: SubjectFilterId;
  gradeLevel: GradeFilter;
  questionCount: number;
  durationSec: number;
  xpReward: number;
  closesLabel: string;
  description: string;
  isBepcFull?: boolean;
}

export interface BadgeInfo {
  id: string;
  title: string;
  description: string;
  category: 'Progression' | 'Excellence' | 'Compétition';
}

export type TrophyTier = 'bronze' | 'argent' | 'or' | 'diamant';

export interface TrophyInfo {
  id: string;
  tier: TrophyTier;
  title: string;
  description: string;
  unlockType: 'xp' | 'streak_quiz';
  threshold: number;
}

export type SrsRating = 'again' | 'hard' | 'good' | 'easy';

export interface FlashcardSrsState {
  cardId: string;
  reps: number;
  intervalDays: number;
  easeFactor: number;
  dueAtMs: number;
  lastReviewedAtMs: number;
}

export interface ReminderSettings {
  enabled: boolean;
  hour: number;
  minute: number;
  browserNotifications: boolean;
  lastNotifiedDate: string;
}

export interface ActivityHistoryItem {
  id: string;
  userId: string;
  kind:
    | 'lesson'
    | 'exercise'
    | 'quiz'
    | 'revision'
    | 'annales'
    | 'oral'
    | 'contest'
    | 'challenge'
    | 'tech'
    | 'langues';
  title: string;
  subjectId: SubjectFilterId | 'tech' | 'langues';
  xpEarned: number;
  scoreOutOf20?: number;
  createdAtMs: number;
}

export type UserRole = 'eleve' | 'enseignant_parent';

export interface UserProfile {
  userId: string;
  email?: string;
  displayName: string;
  pseudo?: string;
  referralCode?: string;
  referredByCode?: string;
  referralsCount?: number;
  referralBonusXp?: number;
  gradeLevel: GradeLevel;
  dailyGoalXp: number;
  role?: UserRole;
  school?: string;
  registered?: boolean;
}

export interface UserProgress {
  userId: string;
  totalXp: number;
  streak: number;
  lastStudyDate: string;
  masteredLessonIds: string[];
  passedLessonQuizIds?: string[];
  completedExerciseIds: string[];
  masteredCardIds: string[];
  missedQuestionIds: string[];
  examTargetDate: string;
  quizzesCompleted: number;
  challengesWon: number;
  bestQuizScore: number;
  consecutiveQuizPasses?: number;
  bestQuizWinStreak?: number;
  subjectXp: Record<string, number>;
  badges: string[];
}

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  initials: string;
  gradeLevel: GradeLevel;
  points: number;
  streak: number;
  quizzesCompleted: number;
  exercisesCompleted: number;
  lessonsMastered: number;
  challengesWon: number;
  badgeCount: number;
  subjectPoints: Record<string, number>;
  isPublic: boolean;
  updatedAtMs?: number;
}

export interface OnlineChallenge {
  id: string;
  code: string;
  title: string;
  subjectId: SubjectFilterId;
  gradeLevel: GradeFilter;
  questionIds: string[];
  creatorId: string;
  creatorName: string;
  creatorScore: number;
  creatorTimeSec: number;
  creatorFinished: boolean;
  opponentId: string;
  opponentName: string;
  opponentScore: number;
  opponentTimeSec: number;
  opponentFinished: boolean;
  winnerId: string;
  status: 'open' | 'active' | 'finished';
  isPublic: boolean;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface ContestEntry {
  userId: string;
  contestId: string;
  displayName: string;
  gradeLevel: GradeLevel;
  score: number;
  totalQuestions: number;
  scoreOutOf20: number;
  timeSec: number;
  isPublic: boolean;
  updatedAtMs?: number;
}

export interface StudyGroup {
  id: string;
  code: string;
  name: string;
  gradeLevel: GradeFilter;
  creatorId: string;
  creatorName: string;
  isPublic: boolean;
  createdAtMs?: number;
}

export interface StudyGroupMember {
  userId: string;
  groupId: string;
  displayName: string;
  gradeLevel: GradeLevel;
  points: number;
  joinedAtMs?: number;
}

export interface Tournament {
  id: string;
  title: string;
  subjectId: SubjectFilterId;
  gradeLevel: GradeFilter;
  questionIds: string[];
  creatorId: string;
  creatorName: string;
  status: 'open' | 'finished';
  isPublic: boolean;
  createdAtMs?: number;
}

export interface TournamentParticipant {
  userId: string;
  tournamentId: string;
  displayName: string;
  gradeLevel: GradeLevel;
  score: number;
  timeSec: number;
  isPublic: boolean;
  updatedAtMs?: number;
}

export type TechTrackId = 'web-mobile' | 'cybersecurity' | 'data-engineering' | 'ai-ml';

export interface TechModule {
  id: string;
  title: string;
  summary: string;
  theory: string[];
  keyTakeaway: string;
  codeExample?: string;
}

export interface TechSourceRef {
  title: string;
  publisher: string;
  url: string;
}

export interface TechTrack {
  id: TechTrackId;
  title: string;
  subtitle: string;
  levelLabel: string;
  image: string;
  accentHex: string;
  overview: string;
  modules: TechModule[];
  sources: TechSourceRef[];
  labTitle: string;
  labDescription: string;
}

export interface NotebookSource {
  id: string;
  title: string;
  origin: string;
  content: string;
  wordCount: number;
  selected: boolean;
}

export interface CustomContest {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  subjectId: SubjectFilterId;
  gradeLevel: GradeFilter;
  questionCount: number;
  durationSec: number;
  xpReward: number;
  creatorId: string;
  creatorName: string;
  isBepcFull?: boolean;
  isPublic: boolean;
  createdAtMs?: number;
}

export type LanguageId =
  | 'espagnol'
  | 'arabe'
  | 'allemand'
  | 'mandarin'
  | 'soussou'
  | 'pular'
  | 'maninka';

export interface LanguageVocabItem {
  phrase: string;
  phonetic?: string;
  meaning: string;
  usage: string;
}

export interface LanguageQuizQuestion {
  id: string;
  prompt: string;
  choices: string[];
  correctIndex: number;
  explanation: string;
}

export interface LanguageCourse {
  id: LanguageId;
  name: string;
  nativeName: string;
  category: 'Internationale' | 'Nationale (Guinée)';
  speechLang?: string;
  accentHex: string;
  levelLabel: string;
  description: string;
  grammarTips: string[];
  vocabulary: LanguageVocabItem[];
  dialogueTitle: string;
  dialogueLines: Array<{ speaker: string; text: string; translation: string }>;
  quiz: LanguageQuizQuestion[];
}

export type ExamType = 'bepc' | 'entree7e';

export interface PastExamQuestion {
  id: string;
  topicTag: string;
  question: string;
  choices: string[];
  correctIndex: number;
  explanation: string;
}

export interface PastExamPaper {
  id: string;
  examType: ExamType;
  year: number;
  subjectId: SubjectId;
  title: string;
  durationMin: number;
  coeff: number;
  historicalSuccessRatePct: number;
  topicTags: string[];
  officialPromptSummary: string;
  modelSolution: string[];
  questions: PastExamQuestion[];
}

export interface ExamAttemptRecord {
  paperId: string;
  examType: ExamType;
  subjectId: SubjectId;
  correctCount: number;
  totalQuestions: number;
  attemptedAtMs: number;
}

export interface SubjectExamInsight {
  subjectId: SubjectId;
  paperCount: number;
  officialSuccessRatePct: number;
  userSuccessRatePct: number | null;
  blendedSuccessRatePct: number;
  priority: 'Critique' | 'À renforcer' | 'Solide';
}

export interface PredictedQuestionInsight {
  id: string;
  examType: ExamType;
  subjectId: SubjectId;
  topicTag: string;
  occurrences: number;
  totalYearsCovered: number;
  yearsAppeared: number[];
  probabilityPct: number;
  predictedPrompt: string;
  reason: string;
  sampleQuestion: PastExamQuestion;
}

export interface MonthlyExamAnalysis {
  monthKey: string;
  generatedAtIso: string;
  examType: ExamType | 'all';
  papersAnalyzed: number;
  subjectInsights: SubjectExamInsight[];
  predictedQuestions: PredictedQuestionInsight[];
}

export interface GroupAssignment {
  id: string;
  groupId: string;
  title: string;
  examType: 'quiz' | 'bepc' | 'entree7e';
  subjectId: SubjectFilterId;
  dueDate: string;
  questionCount: number;
  creatorId: string;
  creatorName: string;
  isPublic: boolean;
  createdAtMs?: number;
}

export interface HomeworkStep {
  stepTitle: string;
  explanation: string;
  exampleOrFormula?: string;
}

export interface HomeworkSelfCheck {
  question: string;
  expectedIdea: string;
}

export interface HomeworkPhotoAnalysis {
  detectedSubject: string;
  chapterTopic: string;
  summary: string;
  rulesToRespect: string[];
  stepByStepMethod: HomeworkStep[];
  commonTraps: string[];
  guidedStarter: string;
  selfCheckQuestions: HomeworkSelfCheck[];
}

