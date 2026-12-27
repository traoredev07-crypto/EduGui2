import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Copy, Share2, Swords, Timer, Trophy, UserPlus, Users } from 'lucide-react';
import type {
  GradeFilter,
  OnlineChallenge,
  QuizQuestion,
  StudyGroup,
  StudyGroupMember,
  SubjectFilterId,
  Tournament,
  TournamentParticipant,
  UserProfile,
} from '../types';
import { QUIZ_QUESTIONS } from '../data/quizzes';
import { SUBJECTS, SUBJECT_MAP, getSubjectLabel } from '../data/subjects';
import {
  formatDuration,
  generateChallengeCode,
  selectQuizQuestions,
} from '../utils/learning';
import {
  createOnlineChallenge,
  createStudyGroup,
  createTournament,
  joinOnlineChallenge,
  joinStudyGroup,
  submitChallengeResult,
  submitTournamentScore,
  subscribeChallenges,
  subscribeGroupMembers,
  subscribeStudyGroups,
  subscribeTournamentParticipants,
  subscribeTournaments,
} from '../services/supabaseService';

interface ChallengesViewProps {
  isAuthenticated: boolean;
  authReady: boolean;
  profile: UserProfile | null;
  currentPoints: number;
  initialChallengeCode?: string;
  initialGroupCode?: string;
  onSignIn: () => void;
  onInviteTarget?: (target: {
    kind: 'challenge' | 'group' | 'app';
    code?: string;
    label?: string;
  }) => void;
  onChallengeCompleted: (params: {
    subjectId: SubjectFilterId;
    title: string;
    won: boolean;
    xpEarned: number;
  }) => void;
}

export function ChallengesView({
  isAuthenticated,
  authReady,
  profile,
  currentPoints,
  initialChallengeCode,
  initialGroupCode,
  onSignIn,
  onInviteTarget,
  onChallengeCompleted,
}: ChallengesViewProps) {
  const [sectionTab, setSectionTab] = useState<'duels' | 'groups' | 'tournaments'>('duels');

  // Duels state
  const [challenges, setChallenges] = useState<OnlineChallenge[]>([]);
  const [loading, setLoading] = useState(false);
  const [createSubject, setCreateSubject] = useState<SubjectFilterId>('mix');
  const [createGrade, setCreateGrade] = useState<GradeFilter>('all');
  const [createCount, setCreateCount] = useState<number>(5);
  const [joinCode, setJoinCode] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Active duel/tournament runner
  const [activeChallenge, setActiveChallenge] = useState<OnlineChallenge | null>(null);
  const [activeTournament, setActiveTournament] = useState<Tournament | null>(null);
  const [duelQuestions, setDuelQuestions] = useState<QuizQuestion[]>([]);
  const [duelIdx, setDuelIdx] = useState(0);
  const [duelScore, setDuelScore] = useState(0);
  const [duelElapsed, setDuelElapsed] = useState(0);
  const [duelChoice, setDuelChoice] = useState<number | null>(null);
  const [duelPhase, setDuelPhase] = useState<'lobby' | 'playing' | 'summary'>('lobby');
  const [duelOutcome, setDuelOutcome] = useState<string>('');

  // Study Groups state
  const [groups, setGroups] = useState<StudyGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [groupMembers, setGroupMembers] = useState<StudyGroupMember[]>([]);
  const [groupNameInput, setGroupNameInput] = useState('');
  const [groupGradeInput, setGroupGradeInput] = useState<GradeFilter>('10e');
  const [groupJoinCode, setGroupJoinCode] = useState('');

  // Tournaments state
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState<string | null>(null);
  const [tournamentParticipants, setTournamentParticipants] = useState<TournamentParticipant[]>([]);
  const [tournamentTitleInput, setTournamentTitleInput] = useState('');
  const [tournamentSubjectInput, setTournamentSubjectInput] = useState<SubjectFilterId>('mix');

  useEffect(() => {
    if (!authReady || !isAuthenticated) {
      setChallenges([]);
      setGroups([]);
      setTournaments([]);
      return;
    }
    setLoading(true);
    const unsubCh = subscribeChallenges(
      (rows) => {
        setChallenges(rows);
        setLoading(false);
      },
      () => setLoading(false)
    );
    const unsubGrp = subscribeStudyGroups(
      (rows) => {
        setGroups(rows);
        if (rows.length > 0 && !selectedGroupId) setSelectedGroupId(rows[0].id);
      },
      () => {}
    );
    const unsubTrn = subscribeTournaments(
      (rows) => {
        setTournaments(rows);
        if (rows.length > 0 && !selectedTournamentId) setSelectedTournamentId(rows[0].id);
      },
      () => {}
    );
    return () => {
      unsubCh();
      unsubGrp();
      unsubTrn();
    };
  }, [authReady, isAuthenticated]);

  useEffect(() => {
    if (initialChallengeCode) {
      setSectionTab('duels');
      setJoinCode(initialChallengeCode.toUpperCase());
    }
  }, [initialChallengeCode]);

  useEffect(() => {
    if (initialGroupCode) {
      setSectionTab('groups');
      setGroupJoinCode(initialGroupCode.toUpperCase());
    }
  }, [initialGroupCode]);

  useEffect(() => {
    if (!authReady || !isAuthenticated || !selectedGroupId) {
      setGroupMembers([]);
      return;
    }
    return subscribeGroupMembers(selectedGroupId, setGroupMembers, () => {});
  }, [authReady, isAuthenticated, selectedGroupId]);

  useEffect(() => {
    if (!authReady || !isAuthenticated || !selectedTournamentId) {
      setTournamentParticipants([]);
      return;
    }
    return subscribeTournamentParticipants(selectedTournamentId, setTournamentParticipants, () => {});
  }, [authReady, isAuthenticated, selectedTournamentId]);

  useEffect(() => {
    if (duelPhase !== 'playing') return;
    const id = window.setInterval(() => setDuelElapsed((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [duelPhase]);

  const startDuel = (challenge: OnlineChallenge) => {
    const resolved = challenge.questionIds
      .map((id) => QUIZ_QUESTIONS.find((q) => q.id === id))
      .filter((q): q is QuizQuestion => Boolean(q));
    const finalQuestions =
      resolved.length > 0
        ? resolved
        : selectQuizQuestions(QUIZ_QUESTIONS, challenge.subjectId, challenge.gradeLevel, 5);

    setActiveTournament(null);
    setActiveChallenge(challenge);
    setDuelQuestions(finalQuestions);
    setDuelIdx(0);
    setDuelScore(0);
    setDuelElapsed(0);
    setDuelChoice(null);
    setDuelOutcome('');
    setDuelPhase('playing');
  };

  const startTournamentPlay = (trn: Tournament) => {
    const resolved = trn.questionIds
      .map((id) => QUIZ_QUESTIONS.find((q) => q.id === id))
      .filter((q): q is QuizQuestion => Boolean(q));
    const finalQuestions =
      resolved.length > 0
        ? resolved
        : selectQuizQuestions(QUIZ_QUESTIONS, trn.subjectId, trn.gradeLevel, 8);

    setActiveChallenge(null);
    setActiveTournament(trn);
    setDuelQuestions(finalQuestions);
    setDuelIdx(0);
    setDuelScore(0);
    setDuelElapsed(0);
    setDuelChoice(null);
    setDuelOutcome('');
    setDuelPhase('playing');
  };

  const handleCreate = async () => {
    if (!profile) {
      onSignIn();
      return;
    }
    setErrorMsg('');
    const picked = selectQuizQuestions(QUIZ_QUESTIONS, createSubject, createGrade, createCount);
    const code = generateChallengeCode();
    const title = `Duel ${getSubjectLabel(createSubject)}${
      createGrade !== 'all' ? ` · ${createGrade}` : ''
    }`;

    try {
      const created = await createOnlineChallenge({
        code,
        title,
        subjectId: createSubject,
        gradeLevel: createGrade,
        questionIds: picked.map((q) => q.id),
        profile,
      });
      startDuel(created);
    } catch (err) {
      setErrorMsg('Impossible de créer le défi pour le moment. Réessayez.');
      console.error(err);
    }
  };

  const handleJoin = async (challenge: OnlineChallenge) => {
    if (!profile) {
      onSignIn();
      return;
    }
    setErrorMsg('');
    if (challenge.creatorId === profile.userId && !challenge.creatorFinished) {
      startDuel(challenge);
      return;
    }
    if (challenge.opponentId === profile.userId && !challenge.opponentFinished) {
      startDuel(challenge);
      return;
    }
    if (challenge.status === 'open' && !challenge.opponentId && challenge.creatorId !== profile.userId) {
      try {
        await joinOnlineChallenge(challenge.id, profile);
        startDuel({
          ...challenge,
          opponentId: profile.userId,
          opponentName: profile.displayName,
          status: 'active',
        });
      } catch (err) {
        setErrorMsg('Ce défi n’est plus disponible.');
        console.error(err);
      }
    }
  };

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = joinCode.trim().toUpperCase();
    if (!normalized) return;
    const match = challenges.find((c) => c.code.toUpperCase() === normalized);
    if (!match) {
      setErrorMsg(`Aucun défi trouvé avec le code « ${normalized} ».`);
      return;
    }
    void handleJoin(match);
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !groupNameInput.trim()) return;
    setErrorMsg('');
    try {
      const code = `GRP-${generateChallengeCode().replace('CAP-', '')}`;
      const created = await createStudyGroup({
        code,
        name: groupNameInput.trim(),
        gradeLevel: groupGradeInput,
        profile,
        points: currentPoints,
      });
      setGroupNameInput('');
      setSelectedGroupId(created.id);
    } catch {
      setErrorMsg('Impossible de créer le groupe de classe.');
    }
  };

  const handleJoinGroupByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !groupJoinCode.trim()) return;
    setErrorMsg('');
    const norm = groupJoinCode.trim().toUpperCase();
    const found = groups.find((g) => g.code.toUpperCase() === norm);
    if (!found) {
      setErrorMsg(`Aucun groupe trouvé pour le code « ${norm} ».`);
      return;
    }
    try {
      await joinStudyGroup(found.id, profile, currentPoints);
      setSelectedGroupId(found.id);
      setGroupJoinCode('');
    } catch {
      setErrorMsg('Erreur lors de l’adhésion au groupe.');
    }
  };

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !tournamentTitleInput.trim()) return;
    setErrorMsg('');
    try {
      const picked = selectQuizQuestions(QUIZ_QUESTIONS, tournamentSubjectInput, 'all', 8);
      const created = await createTournament({
        title: tournamentTitleInput.trim(),
        subjectId: tournamentSubjectInput,
        gradeLevel: 'all',
        questionIds: picked.map((q) => q.id),
        profile,
      });
      setTournamentTitleInput('');
      setSelectedTournamentId(created.id);
      startTournamentPlay(created);
    } catch {
      setErrorMsg('Impossible de créer le tournoi.');
    }
  };

  const handleDuelAnswer = (idx: number) => {
    if (duelChoice !== null) return;
    setDuelChoice(idx);
    if (idx === duelQuestions[duelIdx].correctIndex) {
      setDuelScore((s) => s + 1);
    }
  };

  const handleDuelNext = async () => {
    if (duelIdx + 1 < duelQuestions.length) {
      setDuelIdx((i) => i + 1);
      setDuelChoice(null);
      return;
    }

    if (!profile) return;
    const finalScore = duelScore;

    if (activeTournament) {
      try {
        await submitTournamentScore({
          tournamentId: activeTournament.id,
          profile,
          score: finalScore,
          timeSec: duelElapsed,
        });
        const xpEarned = finalScore * 15 + 30;
        setDuelOutcome(`Score enregistré dans le tournoi en direct ! +${xpEarned} XP.`);
        onChallengeCompleted({
          subjectId: activeTournament.subjectId,
          title: `Tournoi : ${activeTournament.title}`,
          won: finalScore >= Math.ceil(duelQuestions.length * 0.7),
          xpEarned,
        });
      } catch {
        setDuelOutcome('Score enregistré localement.');
      }
      setDuelPhase('summary');
      return;
    }

    if (!activeChallenge) return;
    try {
      const result = await submitChallengeResult(
        activeChallenge,
        profile.userId,
        finalScore,
        duelElapsed
      );
      const won = result.status === 'finished' && result.winnerId === profile.userId;
      const xpEarned = won
        ? 100
        : result.status === 'finished' && result.winnerId === 'draw'
        ? 60
        : 40;
      setDuelOutcome(
        result.status !== 'finished'
          ? 'Votre score est enregistré en temps réel ! En attente de votre adversaire.'
          : result.winnerId === 'draw'
          ? 'Égalité parfaite ! +60 XP attribués.'
          : won
          ? 'Victoire remportée ! +100 XP attribués.'
          : 'Duel terminé. +40 XP de participation attribués.'
      );
      onChallengeCompleted({
        subjectId: activeChallenge.subjectId,
        title: activeChallenge.title,
        won,
        xpEarned,
      });
    } catch (err) {
      console.error(err);
      setDuelOutcome('Score enregistré localement.');
    }
    setDuelPhase('summary');
  };

  const copyCode = async (code: string, id: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard API may be blocked in restricted iframes
    }
  };

  if (duelPhase === 'playing' && (activeChallenge || activeTournament) && duelQuestions[duelIdx]) {
    const q = duelQuestions[duelIdx];
    const headerTitle = activeChallenge ? activeChallenge.title : activeTournament!.title;
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4 bg-white border border-[#E2E6ED] rounded-xl px-5 py-3.5 text-sm">
          <div>
            {activeChallenge && (
              <p className="text-xs text-[#64748B]">
                Code <span className="font-mono font-semibold text-[#0F172A]">{activeChallenge.code}</span>
              </p>
            )}
            <p className="font-semibold text-[#0F172A]">{headerTitle}</p>
          </div>
          <div className="flex items-center gap-4 font-mono tabular-nums">
            <span className="text-[#1D4ED8] font-semibold">
              {duelScore}/{duelQuestions.length}
            </span>
            <span className="inline-flex items-center gap-1 text-[#0F172A]">
              <Timer className="w-4 h-4" aria-hidden="true" />
              {formatDuration(duelElapsed)}
            </span>
          </div>
        </div>

        <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 sm:p-8 space-y-6">
          <p className="text-xs text-[#64748B]">
            Question {duelIdx + 1} sur {duelQuestions.length} · {SUBJECT_MAP[q.subjectId].name}
          </p>
          <h2 className="font-display text-2xl font-semibold text-[#0F172A] leading-snug">
            {q.question}
          </h2>
          <div className="space-y-2.5">
            {q.choices.map((choice, idx) => {
              const isSelected = duelChoice === idx;
              const isRight = idx === q.correctIndex;
              let cls = 'bg-[#F8FAFC] border-[#E2E6ED] text-[#0F172A] hover:border-[#1D4ED8]';
              if (duelChoice !== null) {
                if (isRight) cls = 'bg-emerald-50 border-emerald-500 text-emerald-900';
                else if (isSelected) cls = 'bg-rose-50 border-rose-500 text-rose-900';
                else cls = 'bg-white border-[#E2E6ED] text-[#94A3B8]';
              }
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={duelChoice !== null}
                  onClick={() => handleDuelAnswer(idx)}
                  className={`w-full text-left px-4 py-3.5 rounded-xl border text-sm font-medium transition-colors ${cls}`}
                >
                  {choice}
                </button>
              );
            })}
          </div>
          {duelChoice !== null && (
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => void handleDuelNext()}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF]"
              >
                <span>
                  {duelIdx + 1 < duelQuestions.length ? 'Question suivante' : 'Valider ma manche'}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </section>
      </div>
    );
  }

  if (duelPhase === 'summary' && (activeChallenge || activeTournament)) {
    return (
      <div className="max-w-xl mx-auto bg-white border border-[#E2E6ED] rounded-2xl p-8 text-center space-y-5">
        <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" aria-hidden="true" />
        <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
          {activeTournament ? 'Score de tournoi enregistré' : 'Duel enregistré'}
        </h2>
        <p className="font-mono text-4xl font-semibold text-[#0F172A] tabular-nums">
          {duelScore}/{duelQuestions.length}
        </p>
        <p className="text-sm text-[#475569]">{duelOutcome}</p>
        {activeChallenge && (
          <div className="space-y-3">
            <p className="text-xs text-[#64748B]">
              Partagez le code{' '}
              <span className="font-mono font-semibold text-[#0F172A]">{activeChallenge.code}</span>{' '}
              à un camarade pour qu’il rejoigne votre duel.
            </p>
            {onInviteTarget && (
              <button
                type="button"
                onClick={() =>
                  onInviteTarget({
                    kind: 'challenge',
                    code: activeChallenge.code,
                    label: activeChallenge.title,
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#1D4ED8] bg-[#EFF6FF] rounded-lg hover:bg-blue-100"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Partager le lien du duel</span>
              </button>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            setDuelPhase('lobby');
            setActiveChallenge(null);
            setActiveTournament(null);
          }}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF]"
        >
          Retour aux défis &amp; groupes
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#0F172A]">
            Défis, groupes de classe &amp; tournois
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Affrontez vos camarades en duel 1v1, créez le classement privé de votre classe ou participez à un tournoi en direct.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 self-start">
          {onInviteTarget && (
            <button
              type="button"
              onClick={() => onInviteTarget({ kind: 'challenge', code: joinCode || undefined })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] bg-[#EFF6FF] rounded-lg hover:bg-blue-100 whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Inviter des amis</span>
            </button>
          )}
          <div className="flex items-center gap-1 p-1 bg-[#E2E8F0]/70 rounded-lg">
            {(
              [
                { id: 'duels', label: 'Duels 1v1' },
                { id: 'groups', label: 'Groupes de classe' },
                { id: 'tournaments', label: 'Tournois' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSectionTab(t.id)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  sectionTab === t.id
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {!isAuthenticated ? (
        <section className="bg-white border border-[#E2E6ED] rounded-2xl p-10 text-center space-y-4">
          <Swords className="w-10 h-10 text-[#1D4ED8] mx-auto" aria-hidden="true" />
          <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
            Connectez-vous pour rejoindre défis, groupes et tournois
          </h2>
          <p className="text-sm text-[#475569] max-w-lg mx-auto leading-relaxed">
            Connecte-toi pour défier tes camarades.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-6 py-3 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF]"
          >
            Se connecter
          </button>
        </section>
      ) : sectionTab === 'duels' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-5">
            <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-xl font-semibold text-[#0F172A]">Créer un duel 1v1</h2>

              <div className="space-y-2">
                <label htmlFor="challenge-subject" className="text-xs font-semibold text-[#0F172A] block">
                  Matière
                </label>
                <select
                  id="challenge-subject"
                  value={createSubject}
                  onChange={(e) => setCreateSubject(e.target.value as SubjectFilterId)}
                  className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg text-[#0F172A]"
                >
                  <option value="mix">Toutes matières (Mix)</option>
                  {SUBJECTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <label htmlFor="challenge-grade" className="text-xs font-semibold text-[#0F172A] block">
                    Niveau
                  </label>
                  <select
                    id="challenge-grade"
                    value={createGrade}
                    onChange={(e) => setCreateGrade(e.target.value as GradeFilter)}
                    className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg text-[#0F172A]"
                  >
                    <option value="all">Tous niveaux</option>
                    <option value="7e">7e année</option>
                    <option value="8e">8e année</option>
                    <option value="9e">9e année</option>
                    <option value="10e">10e année (BEPC)</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label htmlFor="challenge-count" className="text-xs font-semibold text-[#0F172A] block">
                    Questions
                  </label>
                  <select
                    id="challenge-count"
                    value={createCount}
                    onChange={(e) => setCreateCount(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg text-[#0F172A]"
                  >
                    <option value={5}>5 questions</option>
                    <option value={10}>10 questions</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleCreate()}
                className="w-full py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors"
              >
                Créer et jouer maintenant
              </button>
            </section>

            <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-3">
              <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                Rejoindre avec un code
              </h2>
              <form onSubmit={handleJoinByCode} className="flex gap-2">
                <input
                  type="text"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Ex : CAP-4829"
                  className="flex-1 px-3 py-2 text-sm font-mono bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg uppercase"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] rounded-lg hover:bg-slate-800 whitespace-nowrap"
                >
                  Rejoindre
                </button>
              </form>
              {errorMsg && <p className="text-xs text-rose-700">{errorMsg}</p>}
            </section>
          </div>

          <section className="lg:col-span-7 bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E6ED] pb-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[#0F172A]">Salons de défis en direct</h2>
              </div>
              <span className="text-xs text-[#64748B] tabular-nums">
                {challenges.length} salon{challenges.length > 1 ? 's' : ''}
              </span>
            </div>

            {loading ? (
              <p className="py-8 text-center text-xs text-[#64748B]">Chargement…</p>
            ) : challenges.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#64748B]">
                Aucun défi ouvert pour le moment. Créez le premier duel à gauche.
              </p>
            ) : (
              <div className="divide-y divide-[#F1F5F9]">
                {challenges.map((ch) => {
                  const isMine = profile?.userId === ch.creatorId;
                  const isOpponent = profile?.userId === ch.opponentId;
                  const canJoin = ch.status === 'open' && !isMine && !ch.opponentId;
                  const canPlayMine = isMine && !ch.creatorFinished;
                  const canPlayOpp = isOpponent && !ch.opponentFinished;
                  const statusLabel =
                    ch.status === 'open' ? 'Ouvert' : ch.status === 'active' ? 'En cours' : 'Terminé';

                  return (
                    <div
                      key={ch.id}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                          <span className="font-mono font-semibold text-[#0F172A]">{ch.code}</span>
                          <button
                            type="button"
                            onClick={() => void copyCode(ch.code, ch.id)}
                            aria-label={`Copier le code ${ch.code}`}
                            className="text-[#64748B] hover:text-[#1D4ED8]"
                          >
                            <Copy className="w-3 h-3" aria-hidden="true" />
                          </button>
                          {copiedId === ch.id && (
                            <span className="text-emerald-700 font-medium">Copié</span>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{statusLabel}</span>
                        </div>
                        <p className="text-sm font-semibold text-[#0F172A]">{ch.title}</p>
                        <p className="text-xs text-[#475569] tabular-nums">
                          {ch.creatorName} (
                          {ch.creatorFinished
                            ? `${ch.creatorScore}/${ch.questionIds.length}`
                            : 'en attente'}
                          )
                          {' vs '}
                          {ch.opponentName
                            ? `${ch.opponentName} (${
                                ch.opponentFinished
                                  ? `${ch.opponentScore}/${ch.questionIds.length}`
                                  : 'en attente'
                              })`
                            : 'Adversaire recherché'}
                        </p>
                      </div>

                      <div className="shrink-0 flex items-center gap-2">
                        {onInviteTarget && ch.status !== 'finished' && (
                          <button
                            type="button"
                            onClick={() =>
                              onInviteTarget({
                                kind: 'challenge',
                                code: ch.code,
                                label: ch.title,
                              })
                            }
                            aria-label={`Inviter un ami au défi ${ch.code}`}
                            className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-[#475569] bg-[#F1F5F9] rounded-lg hover:text-[#1D4ED8] whitespace-nowrap"
                          >
                            <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Inviter</span>
                          </button>
                        )}
                        {canJoin || canPlayMine || canPlayOpp ? (
                          <button
                            type="button"
                            onClick={() => void handleJoin(ch)}
                            className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] whitespace-nowrap"
                          >
                            {canJoin ? 'Relever le défi' : 'Jouer ma manche'}
                          </button>
                        ) : (
                          <span className="text-xs font-medium text-[#64748B]">
                            {ch.winnerId === 'draw'
                              ? 'Égalité'
                              : ch.winnerId === ch.creatorId
                              ? `Vainqueur : ${ch.creatorName}`
                              : ch.winnerId === ch.opponentId
                              ? `Vainqueur : ${ch.opponentName}`
                              : 'En attente'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      ) : sectionTab === 'groups' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-5">
            <form
              onSubmit={handleCreateGroup}
              className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-4"
            >
              <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                Créer un groupe de classe
              </h2>
              <input
                type="text"
                value={groupNameInput}
                onChange={(e) => setGroupNameInput(e.target.value)}
                placeholder="Ex : 10e Année B · Collège Donka"
                className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg"
              />
              <select
                value={groupGradeInput}
                onChange={(e) => setGroupGradeInput(e.target.value as GradeFilter)}
                className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg"
              >
                <option value="all">Tous niveaux</option>
                <option value="7e">7e année</option>
                <option value="8e">8e année</option>
                <option value="9e">9e année</option>
                <option value="10e">10e année (BEPC)</option>
              </select>
              <button
                type="submit"
                className="w-full py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg"
              >
                Créer le groupe
              </button>
            </form>

            <form
              onSubmit={handleJoinGroupByCode}
              className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-3"
            >
              <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                Rejoindre un groupe par code
              </h2>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={groupJoinCode}
                  onChange={(e) => setGroupJoinCode(e.target.value.toUpperCase())}
                  placeholder="Ex : GRP-4F9K"
                  className="flex-1 px-3 py-2 text-sm font-mono bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg uppercase"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F172A] rounded-lg"
                >
                  Rejoindre
                </button>
              </div>
              {errorMsg && <p className="text-xs text-rose-700">{errorMsg}</p>}
            </form>
          </div>

          <section className="lg:col-span-7 bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-xl font-semibold text-[#0F172A]">
              Groupes &amp; classement privé de classe
            </h2>
            {groups.length === 0 ? (
              <p className="text-sm text-[#64748B]">
                Aucun groupe créé pour le moment. Lancez le vôtre et partagez le code à vos camarades.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  {groups.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSelectedGroupId(g.id)}
                      className={`px-3 py-2 text-xs rounded-lg border text-left ${
                        selectedGroupId === g.id
                          ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8] font-semibold'
                          : 'bg-[#F8FAFC] border-[#E2E6ED]'
                      }`}
                    >
                      {g.name} · <span className="font-mono">{g.code}</span>
                    </button>
                  ))}
                </div>

                {selectedGroupId && profile && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E6ED]">
                    <span className="text-xs text-[#64748B]">
                      {groupMembers.length} membre{groupMembers.length > 1 ? 's' : ''} classé
                      {groupMembers.length > 1 ? 's' : ''}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {onInviteTarget && (() => {
                        const selGrp = groups.find((g) => g.id === selectedGroupId);
                        if (!selGrp) return null;
                        return (
                          <button
                            type="button"
                            onClick={() =>
                              onInviteTarget({
                                kind: 'group',
                                code: selGrp.code,
                                label: selGrp.name,
                              })
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#EFF6FF] text-[#1D4ED8] hover:bg-blue-100"
                          >
                            <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Inviter dans ce groupe</span>
                          </button>
                        );
                      })()}
                      <button
                        type="button"
                        onClick={() => void joinStudyGroup(selectedGroupId, profile, currentPoints)}
                        className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#0F766E] text-white"
                      >
                        Mettre à jour mon score dans ce groupe
                      </button>
                    </div>
                  </div>
                )}

                <div className="divide-y divide-[#F1F5F9]">
                  {groupMembers.map((m, idx) => (
                    <div key={m.userId} className="py-3 flex items-center justify-between text-sm">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs text-[#64748B]">#{idx + 1}</span>
                        <div>
                          <p className="font-semibold text-[#0F172A]">{m.displayName}</p>
                          <p className="text-xs text-[#64748B]">{m.gradeLevel} année</p>
                        </div>
                      </div>
                      <span className="font-mono font-semibold text-[#1D4ED8]">
                        {m.points.toLocaleString('fr-FR')} XP
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      ) : (
        /* TOURNAMENTS */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateTournament}
            className="lg:col-span-5 bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-4"
          >
            <h2 className="font-display text-xl font-semibold text-[#0F172A]">
              Organiser un tournoi multijoueurs
            </h2>
            <input
              type="text"
              value={tournamentTitleInput}
              onChange={(e) => setTournamentTitleInput(e.target.value)}
              placeholder="Ex : Coupe BEPC Maths & Sciences — Conakry"
              className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg"
            />
            <select
              value={tournamentSubjectInput}
              onChange={(e) => setTournamentSubjectInput(e.target.value as SubjectFilterId)}
              className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#E2E6ED] rounded-lg"
            >
              <option value="mix">Toutes matières (Mix)</option>
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="w-full py-2.5 text-sm font-semibold text-white bg-[#B45309] rounded-lg hover:bg-[#92400E]"
            >
              Créer le tournoi et jouer (8 questions)
            </button>
          </form>

          <section className="lg:col-span-7 bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-2 border-b border-[#E2E6ED] pb-3">
              <Trophy className="w-4 h-4 text-[#B45309]" />
              <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                Tournois ouverts en direct
              </h2>
            </div>

            {tournaments.length === 0 ? (
              <p className="text-sm text-[#64748B]">
                Aucun tournoi en cours. Créez le premier tournoi multijoueurs à gauche.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="space-y-2">
                  {tournaments.map((trn) => (
                    <div
                      key={trn.id}
                      className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                        selectedTournamentId === trn.id
                          ? 'border-[#1D4ED8] bg-[#EFF6FF]/40'
                          : 'border-[#E2E6ED]'
                      }`}
                    >
                      <div>
                        <button
                          type="button"
                          onClick={() => setSelectedTournamentId(trn.id)}
                          className="text-sm font-semibold text-[#0F172A] hover:text-[#1D4ED8] text-left"
                        >
                          {trn.title}
                        </button>
                        <p className="text-xs text-[#64748B]">
                          {getSubjectLabel(trn.subjectId)} · Par {trn.creatorName}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => startTournamentPlay(trn)}
                        className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1D4ED8] text-white shrink-0"
                      >
                        Participer
                      </button>
                    </div>
                  ))}
                </div>

                {selectedTournamentId && (
                  <div className="pt-3 border-t border-[#E2E6ED] space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                      Podium du tournoi sélectionné
                    </h3>
                    {tournamentParticipants.length === 0 ? (
                      <p className="text-xs text-[#64748B]">Aucun score soumis pour l’instant.</p>
                    ) : (
                      <div className="divide-y divide-[#F1F5F9]">
                        {tournamentParticipants.map((p, idx) => (
                          <div key={p.userId} className="py-2 flex justify-between text-xs">
                            <span className="font-medium text-[#0F172A]">
                              #{idx + 1} {p.displayName} ({p.gradeLevel})
                            </span>
                            <span className="font-mono text-[#1D4ED8]">
                              {p.score}/8 · {formatDuration(p.timeSec)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
