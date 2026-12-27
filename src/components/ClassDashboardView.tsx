import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ClipboardList,
  PlusCircle,
  Printer,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type {
  AppView,
  GradeFilter,
  GroupAssignment,
  StudyGroup,
  StudyGroupMember,
  SubjectFilterId,
  SubjectId,
  UserProfile,
  UserProgress,
} from '../types';
import {
  createGroupAssignment,
  createStudyGroup,
  subscribeGroupAssignments,
  subscribeGroupMembers,
  subscribeStudyGroups,
} from '../services/supabaseService';
import { SUBJECTS, SUBJECT_MAP } from '../data/subjects';
import { QUIZ_QUESTIONS } from '../data/quizzes';
import {
  computeDaysUntilExam,
  generateChallengeCode,
  getAcademicRankTitle,
  getRecommendedRevisionSubjects,
} from '../utils/learning';

interface ClassDashboardViewProps {
  profile: UserProfile;
  progress: UserProgress;
  isAuthenticated: boolean;
  onNavigate: (view: AppView) => void;
  onStartSubjectQuiz: (subjectId: SubjectFilterId) => void;
}

export function ClassDashboardView({
  profile,
  progress,
  isAuthenticated,
  onNavigate,
  onStartSubjectQuiz,
}: ClassDashboardViewProps) {
  const [tab, setTab] = useState<'prof' | 'parent'>(
    profile.role === 'enseignant_parent' ? 'prof' : 'parent'
  );
  const [groups, setGroups] = useState<StudyGroup[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [members, setMembers] = useState<StudyGroupMember[]>([]);
  const [assignments, setAssignments] = useState<GroupAssignment[]>([]);
  const [statusMsg, setStatusMsg] = useState('');

  // New class group form
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupGrade, setNewGroupGrade] = useState<GradeFilter>('10e');

  // New assignment form
  const [asgTitle, setAsgTitle] = useState('');
  const [asgType, setAsgType] = useState<'quiz' | 'bepc' | 'entree7e'>('bepc');
  const [asgSubject, setAsgSubject] = useState<SubjectFilterId>('maths');
  const [asgDueDate, setAsgDueDate] = useState('');
  const [asgCount, setAsgCount] = useState(10);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    const unsub = subscribeStudyGroups(
      (rows) => {
        setGroups(rows);
        if (rows.length > 0) {
          const own = rows.find((g) => g.creatorId === profile.userId);
          setSelectedGroupId((prev) => prev || (own || rows[0]).id);
        }
      },
      () => {}
    );
    return unsub;
  }, [isAuthenticated, profile.userId]);

  useEffect(() => {
    if (!isAuthenticated || !selectedGroupId) {
      setMembers([]);
      setAssignments([]);
      return;
    }
    const unsubMembers = subscribeGroupMembers(selectedGroupId, setMembers, () => {});
    const unsubAsg = subscribeGroupAssignments(selectedGroupId, setAssignments, () => {});
    return () => {
      unsubMembers();
      unsubAsg();
    };
  }, [isAuthenticated, selectedGroupId]);

  const activeGroup = groups.find((g) => g.id === selectedGroupId) || null;
  const isGroupOwner = Boolean(activeGroup && activeGroup.creatorId === profile.userId);

  const classAverageXp = useMemo(() => {
    if (members.length === 0) return 0;
    return Math.round(members.reduce((sum, m) => sum + m.points, 0) / members.length);
  }, [members]);

  const weakSubjects = useMemo(() => {
    const missed = QUIZ_QUESTIONS.filter((q) => progress.missedQuestionIds.includes(q.id));
    return getRecommendedRevisionSubjects(progress, missed).slice(0, 4);
  }, [progress]);

  const daysUntilExam = computeDaysUntilExam(progress.examTargetDate);
  const rankTitle = getAcademicRankTitle(progress.totalXp);

  const handleCreateGroup = async (e: FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    setBusy(true);
    setStatusMsg('');
    try {
      const code = generateChallengeCode();
      const grp = await createStudyGroup({
        code,
        name: newGroupName.trim(),
        gradeLevel: newGroupGrade,
        profile,
        points: progress.totalXp,
      });
      setSelectedGroupId(grp.id);
      setNewGroupName('');
      setStatusMsg(`Classe « ${grp.name} » créée (code ${grp.code}).`);
    } catch {
      setStatusMsg('Impossible de créer la classe pour le moment. Réessayez.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAssignment = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeGroup || !isGroupOwner || asgTitle.trim().length < 3) return;
    setBusy(true);
    setStatusMsg('');
    try {
      await createGroupAssignment({
        groupId: activeGroup.id,
        title: asgTitle.trim(),
        examType: asgType,
        subjectId: asgSubject,
        dueDate: asgDueDate || 'Fin du mois',
        questionCount: asgCount,
        profile,
      });
      setAsgTitle('');
      setStatusMsg('Devoir publié pour tous les élèves du groupe.');
    } catch {
      setStatusMsg('Impossible de publier ce devoir pour le moment. Réessayez.');
    } finally {
      setBusy(false);
    }
  };

  const launchAssignment = (asg: GroupAssignment) => {
    if (asg.examType === 'bepc' || asg.examType === 'entree7e') {
      onNavigate('annales');
    } else {
      onStartSubjectQuiz(asg.subjectId);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#0F172A]">
            Tableau de bord Professeur &amp; Suivi Parent
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Pilotez une classe guinéenne, publiez des devoirs ciblés ou imprimez le bulletin de progression en PDF.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] no-print self-start"
        >
          <Printer className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
          <span>Imprimer le bulletin / PDF</span>
        </button>
      </div>

      {/* Mode Switch */}
      <div className="flex flex-wrap gap-2 border-b border-[#E2E6ED] pb-3 no-print">
        <button
          type="button"
          onClick={() => setTab('prof')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
            tab === 'prof'
              ? 'bg-[#1D4ED8] text-white'
              : 'bg-white border border-[#E2E6ED] text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          <Users className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Vue Professeur (Classes &amp; Devoirs)</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('parent')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors ${
            tab === 'parent'
              ? 'bg-[#0F172A] text-white'
              : 'bg-white border border-[#E2E6ED] text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Vue Parent &amp; Bulletin élève</span>
        </button>
      </div>

      {statusMsg && (
        <p role="status" className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-2.5 no-print">
          {statusMsg}
        </p>
      )}

      {tab === 'prof' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Select or Create Class */}
          <div className="lg:col-span-5 space-y-6">
            <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                Vos groupes de classe
              </h2>
              {groups.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  Aucun groupe disponible. Créez votre première classe ci-dessous.
                </p>
              ) : (
                <div className="space-y-2">
                  {groups.map((grp) => (
                    <button
                      key={grp.id}
                      type="button"
                      onClick={() => setSelectedGroupId(grp.id)}
                      className={`w-full text-left px-4 py-3 rounded-xl border transition-colors ${
                        grp.id === selectedGroupId
                          ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                          : 'border-[#E2E6ED] bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#0F172A]">{grp.name}</span>
                        <span className="font-mono text-[#1D4ED8]">{grp.code}</span>
                      </div>
                      <p className="text-[11px] text-[#64748B] mt-0.5">
                        Niveau : {grp.gradeLevel === 'all' ? 'Multi-niveaux' : grp.gradeLevel} ·{' '}
                        {grp.creatorId === profile.userId ? 'Vous êtes responsable' : `Créé par ${grp.creatorName}`}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </section>

            <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-4 no-print">
              <h2 className="font-display text-lg font-semibold text-[#0F172A] flex items-center gap-2">
                <PlusCircle className="w-4 h-4 text-[#1D4ED8]" aria-hidden="true" />
                <span>Créer une nouvelle classe</span>
              </h2>
              <form onSubmit={handleCreateGroup} className="space-y-3">
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="Ex. 10e Année B — Collège Kipé"
                  className="w-full px-3.5 py-2 text-sm border border-[#CBD5E1] rounded-lg"
                />
                <select
                  value={newGroupGrade}
                  onChange={(e) => setNewGroupGrade(e.target.value as GradeFilter)}
                  className="w-full px-3.5 py-2 text-sm border border-[#CBD5E1] rounded-lg bg-white"
                >
                  <option value="10e">10e année (BEPC)</option>
                  <option value="9e">9e année</option>
                  <option value="8e">8e année</option>
                  <option value="7e">7e année</option>
                  <option value="all">Toutes classes</option>
                </select>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:opacity-50"
                >
                  Créer la classe et générer le code
                </button>
              </form>
            </section>
          </div>

          {/* Right: Class KPIs, Members & Assignments */}
          <div className="lg:col-span-7 space-y-6">
            {activeGroup ? (
              <>
                <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#1D4ED8]">
                        Code classe : {activeGroup.code}
                      </p>
                      <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
                        {activeGroup.name}
                      </h2>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-[#64748B]">Moyenne du groupe</p>
                      <p className="font-mono text-xl font-semibold text-[#0F172A] tabular-nums">
                        {classAverageXp} XP
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-[#E2E6ED] pt-4">
                    <h3 className="text-xs font-semibold text-[#0F172A] mb-2">
                      Élèves inscrits ({members.length})
                    </h3>
                    <div className="space-y-2 max-h-56 overflow-y-auto">
                      {members.map((m, idx) => (
                        <div
                          key={m.userId}
                          className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-[#F8FAFC]"
                        >
                          <span className="font-medium text-[#0F172A]">
                            {idx + 1}. {m.displayName} ({m.gradeLevel})
                          </span>
                          <span className="font-mono font-semibold text-[#1D4ED8] tabular-nums">
                            {m.points} XP
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>

                <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 space-y-4">
                  <h3 className="font-display text-lg font-semibold text-[#0F172A] flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                    <span>Devoirs et évaluations assignés ({assignments.length})</span>
                  </h3>

                  {assignments.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      Aucun devoir assigné pour cette classe.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {assignments.map((asg) => (
                        <div
                          key={asg.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-[#E2E6ED] rounded-xl p-4"
                        >
                          <div>
                            <p className="text-sm font-semibold text-[#0F172A]">{asg.title}</p>
                            <p className="text-xs text-[#64748B]">
                              {asg.examType === 'bepc'
                                ? 'Annale BEPC'
                                : asg.examType === 'entree7e'
                                ? 'Entrée en 7e'
                                : 'Quiz ciblé'}{' '}
                              · {asg.subjectId === 'mix' ? 'Multi-matières' : SUBJECT_MAP[asg.subjectId].name} · Échéance : {asg.dueDate}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => launchAssignment(asg)}
                            className="px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] whitespace-nowrap no-print"
                          >
                            Lancer le devoir →
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {isGroupOwner && (
                    <form onSubmit={handleCreateAssignment} className="pt-4 border-t border-[#E2E6ED] space-y-3 no-print">
                      <p className="text-xs font-semibold text-[#0F172A]">
                        Assigner un nouveau devoir à la classe
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          required
                          minLength={3}
                          maxLength={100}
                          value={asgTitle}
                          onChange={(e) => setAsgTitle(e.target.value)}
                          placeholder="Ex. Devoir Thalès & Équations"
                          className="px-3 py-2 text-xs border border-[#CBD5E1] rounded-lg"
                        />
                        <select
                          value={asgType}
                          onChange={(e) =>
                            setAsgType(e.target.value as 'quiz' | 'bepc' | 'entree7e')
                          }
                          className="px-3 py-2 text-xs border border-[#CBD5E1] rounded-lg bg-white"
                        >
                          <option value="bepc">Annale BEPC (10e)</option>
                          <option value="entree7e">Entrée en 7e (CEE)</option>
                          <option value="quiz">Quiz chronométré</option>
                        </select>
                        <select
                          value={asgSubject}
                          onChange={(e) => setAsgSubject(e.target.value as SubjectFilterId)}
                          className="px-3 py-2 text-xs border border-[#CBD5E1] rounded-lg bg-white"
                        >
                          <option value="mix">Toutes matières</option>
                          {SUBJECTS.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                        <div className="flex gap-2">
                          <input
                            type="date"
                            value={asgDueDate}
                            onChange={(e) => setAsgDueDate(e.target.value)}
                            className="flex-1 px-3 py-2 text-xs border border-[#CBD5E1] rounded-lg"
                          />
                          <input
                            type="number"
                            min={5}
                            max={25}
                            value={asgCount}
                            onChange={(e) => setAsgCount(Number(e.target.value) || 10)}
                            aria-label="Nombre de questions"
                            className="w-16 px-2 py-2 text-xs border border-[#CBD5E1] rounded-lg"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={busy}
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-lg hover:bg-[#115E59]"
                      >
                        Publier le devoir pour la classe
                      </button>
                    </form>
                  )}
                </section>
              </>
            ) : (
              <div className="bg-white border border-[#E2E6ED] rounded-2xl p-8 text-center text-sm text-[#64748B]">
                Sélectionnez ou créez une classe à gauche pour consulter ses élèves et publier des devoirs.
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Parent / Student Printable Progress Bulletin */
        <article className="bg-white border border-[#E2E6ED] rounded-2xl p-6 sm:p-8 space-y-6">
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E6ED] pb-5">
            <div>
              <p className="text-xs font-semibold text-[#1D4ED8]">
                Bulletin pédagogique individuel · EduGui Guinée
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-[#0F172A]">
                {profile.displayName} · Classe de {profile.gradeLevel} année
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                {profile.school ? `${profile.school} · ` : ''}Niveau académique : {rankTitle}
                {daysUntilExam !== null ? ` · Échéance examen : J-${Math.max(0, daysUntilExam)}` : ''}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-[#64748B]">Score total</p>
              <p className="font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                {progress.totalXp.toLocaleString('fr-FR')} XP
              </p>
            </div>
          </header>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="border border-[#E2E6ED] rounded-xl p-4">
              <p className="text-xs text-[#64748B]">Série active</p>
              <p className="mt-1 font-mono text-xl font-semibold text-[#0F172A]">
                {progress.streak} j
              </p>
            </div>
            <div className="border border-[#E2E6ED] rounded-xl p-4">
              <p className="text-xs text-[#64748B]">Meilleure note</p>
              <p className="mt-1 font-mono text-xl font-semibold text-[#0F172A]">
                {progress.bestQuizScore > 0 ? `${progress.bestQuizScore.toFixed(1)}/20` : '—'}
              </p>
            </div>
            <div className="border border-[#E2E6ED] rounded-xl p-4">
              <p className="text-xs text-[#64748B]">Fiches maîtrisées</p>
              <p className="mt-1 font-mono text-xl font-semibold text-[#0F172A]">
                {progress.masteredLessonIds.length}
              </p>
            </div>
            <div className="border border-[#E2E6ED] rounded-xl p-4">
              <p className="text-xs text-[#64748B]">Exercices validés</p>
              <p className="mt-1 font-mono text-xl font-semibold text-[#0F172A]">
                {progress.completedExerciseIds.length}
              </p>
            </div>
          </div>

          <section className="space-y-3">
            <h3 className="font-display text-lg font-semibold text-[#0F172A]">
              Points à renforcer en priorité à la maison
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {weakSubjects.map((item) => {
                const subj = SUBJECT_MAP[item.subjectId as SubjectId];
                return (
                  <div
                    key={item.subjectId}
                    className="flex items-center justify-between gap-3 border border-[#E2E6ED] rounded-xl p-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#0F172A]">{subj.name}</p>
                      <p className="text-xs text-[#64748B]">{item.reason}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onStartSubjectQuiz(item.subjectId)}
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline no-print shrink-0"
                    >
                      Réviser →
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </article>
      )}
    </div>
  );
}
