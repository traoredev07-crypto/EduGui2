import { useMemo, useState } from 'react';
import { AlertTriangle, ShieldAlert, ShieldCheck, Trophy } from 'lucide-react';
import type { GradeFilter, LeaderboardEntry, SubjectFilterId } from '../types';
import { SUBJECTS } from '../data/subjects';
import { getAcademicRankTitle, sortLeaderboard } from '../utils/learning';
import type { RankingStanding } from '../utils/weeklyContest';

interface LeaderboardViewProps {
  entries: LeaderboardEntry[];
  currentUserId: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  rankingStanding?: RankingStanding;
  consecutiveMissed?: number;
  penaltyPoints?: number;
  onOpenContests?: () => void;
  onSignIn: () => void;
}

export function LeaderboardView({
  entries,
  currentUserId,
  isAuthenticated,
  loading,
  rankingStanding = 'protege',
  consecutiveMissed = 0,
  penaltyPoints = 0,
  onOpenContests,
  onSignIn,
}: LeaderboardViewProps) {
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilterId>('mix');
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');

  const ranked = useMemo(
    () => sortLeaderboard(entries, subjectFilter, gradeFilter),
    [entries, subjectFilter, gradeFilter]
  );

  const getPoints = (entry: LeaderboardEntry) =>
    subjectFilter === 'mix' ? entry.points : entry.subjectPoints[subjectFilter] || 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#0F172A]">
            Classement en temps réel
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Classement général des élèves
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#E2E8F0]/70 rounded-lg self-start">
          {(['all', '7e', '8e', '9e', '10e'] as GradeFilter[]).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setGradeFilter(level)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                gradeFilter === level
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {level === 'all' ? 'Tous' : level}
            </button>
          ))}
        </div>
      </div>

      {/* Sunday Contest Standing Banner */}
      {isAuthenticated && (
        <div
          className={`rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
            rankingStanding === 'declasse'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : rankingStanding === 'en_baisse'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <span className="flex items-center gap-2 font-medium">
            {rankingStanding === 'declasse' ? (
              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : rankingStanding === 'en_baisse' ? (
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>
              {rankingStanding === 'declasse'
                ? `Déclassé : ${consecutiveMissed} concours du dimanche manqués (-${penaltyPoints} pts). Revenez dimanche pour remonter.`
                : rankingStanding === 'en_baisse'
                ? `En baisse : 1 concours du dimanche manqué (-${penaltyPoints} pts). Participez au prochain pour protéger votre rang.`
                : 'Rang protégé : le concours automatique de chaque dimanche rapporte jusqu’à +300 XP bonus et évite le déclassement.'}
            </span>
          </span>
          {onOpenContests && (
            <button
              type="button"
              onClick={onOpenContests}
              className="font-semibold underline whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              Voir le concours →
            </button>
          )}
        </div>
      )}

      {/* Subject filter bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#E2E6ED]">
        <button
          type="button"
          onClick={() => setSubjectFilter('mix')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
            subjectFilter === 'mix'
              ? 'bg-[#0F172A] text-white'
              : 'bg-white border border-[#E2E6ED] text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          Classement général
        </button>
        {SUBJECTS.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSubjectFilter(s.id)}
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

      {!isAuthenticated ? (
        <section className="bg-white border border-[#E2E6ED] rounded-2xl p-10 text-center space-y-4">
          <Trophy className="w-10 h-10 text-[#B45309] mx-auto" aria-hidden="true" />
          <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
            Rejoignez le classement en direct
          </h2>
          <p className="text-sm text-[#475569] max-w-lg mx-auto leading-relaxed">
            Connecte-toi pour voir le classement et comparer ta progression.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-6 py-3 text-sm font-semibold text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF]"
          >
            Se connecter
          </button>
        </section>
      ) : loading ? (
        <div className="bg-white border border-[#E2E6ED] rounded-2xl p-10 text-center text-sm text-[#64748B]">
          Chargement du classement…
        </div>
      ) : ranked.length === 0 ? (
        <div className="bg-white border border-[#E2E6ED] rounded-2xl p-10 text-center text-sm text-[#64748B]">
          Aucun élève classé pour ce filtre pour le moment. Terminez un quiz pour ouvrir le tableau.
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top 3 Podium */}
          {ranked.length >= 1 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {ranked.slice(0, 3).map((entry, idx) => {
                const isMe = entry.userId === currentUserId;
                const podiumLabel = idx === 0 ? '1re place' : idx === 1 ? '2e place' : '3e place';
                return (
                  <div
                    key={entry.userId}
                    className={`bg-white border rounded-2xl p-6 text-center space-y-2 ${
                      isMe ? 'border-[#1D4ED8]' : 'border-[#E2E6ED]'
                    }`}
                  >
                    <p
                      className={`text-xs font-semibold ${
                        idx === 0 ? 'text-[#B45309]' : 'text-[#64748B]'
                      }`}
                    >
                      {podiumLabel}
                    </p>
                    <div className="w-12 h-12 mx-auto rounded-full bg-[#EFF6FF] text-[#1D4ED8] font-semibold flex items-center justify-center text-sm">
                      {entry.initials}
                    </div>
                    <p className="font-display text-lg font-semibold text-[#0F172A] truncate">
                      {entry.displayName}
                      {isMe ? ' (Vous)' : ''}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {entry.gradeLevel} · {getAcademicRankTitle(entry.points)}
                    </p>
                    <p className="font-mono text-2xl font-semibold text-[#0F172A] tabular-nums pt-1">
                      {getPoints(entry).toLocaleString('fr-FR')}
                      <span className="text-xs font-sans font-normal text-[#64748B] ml-1">XP</span>
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Full Table */}
          <div className="bg-white border border-[#E2E6ED] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E6ED] bg-[#F8FAFC] text-xs text-[#64748B]">
                    <th className="py-3 px-4 font-medium w-16">Rang</th>
                    <th className="py-3 px-4 font-medium">Élève</th>
                    <th className="py-3 px-4 font-medium">Classe</th>
                    <th className="py-3 px-4 font-medium text-right">Quiz</th>
                    <th className="py-3 px-4 font-medium text-right">Duels gagnés</th>
                    <th className="py-3 px-4 font-medium text-right">Série</th>
                    <th className="py-3 px-4 font-medium text-right">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {ranked.map((entry, idx) => {
                    const isMe = entry.userId === currentUserId;
                    return (
                      <tr
                        key={entry.userId}
                        className={isMe ? 'bg-[#EFF6FF]/60' : 'hover:bg-[#F8FAFC]'}
                      >
                        <td className="py-3.5 px-4 font-mono text-xs font-semibold text-[#475569] tabular-nums">
                          #{idx + 1}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <span className="w-8 h-8 rounded-full bg-[#F1F5F9] text-[#0F172A] text-xs font-semibold flex items-center justify-center shrink-0">
                              {entry.initials}
                            </span>
                            <div className="min-w-0">
                              <p className="font-semibold text-[#0F172A] truncate">
                                {entry.displayName}
                                {isMe ? ' (Vous)' : ''}
                              </p>
                              <p className="text-xs text-[#64748B]">
                                {entry.lessonsMastered} fiches · {entry.exercisesCompleted} exercices
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-[#475569]">{entry.gradeLevel}</td>
                        <td className="py-3.5 px-4 text-right font-mono text-[#475569] tabular-nums">
                          {entry.quizzesCompleted}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-[#475569] tabular-nums">
                          {entry.challengesWon}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-[#475569] tabular-nums">
                          {entry.streak} j
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#0F172A] tabular-nums">
                          {getPoints(entry).toLocaleString('fr-FR')} XP
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
