import { ArrowRight, Compass, Cpu, GraduationCap } from 'lucide-react';
import type { AppView, SubjectId, UserProgress } from '../types';
import { SUBJECT_MAP } from '../data/subjects';
import { computePostBepcOrientation } from '../utils/orientation';

interface OrientationViewProps {
  progress: UserProgress;
  onOpenSubject: (view: 'cours' | 'exercices' | 'quiz', subjectId: SubjectId) => void;
  onNavigate: (view: AppView) => void;
}

export function OrientationView({
  progress,
  onOpenSubject,
  onNavigate,
}: OrientationViewProps) {
  const tracks = computePostBepcOrientation(progress);
  const topTrack = tracks[0];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#0F172A]">
          Guide d’orientation post-BEPC · Lycées &amp; Filières
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Recommandation personnalisée selon vos points d’expérience dans les 9 matières du collège guinéen et les Labos Tech.
        </p>
      </div>

      {topTrack && (
        <section className="bg-white border border-[#E2E6ED] rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold text-[#1D4ED8] flex items-center gap-1.5">
              <Compass className="w-4 h-4" aria-hidden="true" />
              <span>Profil dominant actuel</span>
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F172A]">
              {topTrack.title}
            </h2>
            <p className="text-sm text-[#475569]">{topTrack.bepcAdvice}</p>
          </div>
          <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-xl px-6 py-4 text-center shrink-0">
            <p className="text-xs font-medium text-[#1E40AF]">Affinité estimée</p>
            <p className="font-mono text-3xl font-semibold text-[#1D4ED8] tabular-nums">
              {topTrack.fitPct}%
            </p>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {tracks.map((track, idx) => (
          <article
            key={track.id}
            className="bg-white border border-[#E2E6ED] rounded-2xl p-6 flex flex-col justify-between space-y-5"
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#64748B]">
                    Option #{idx + 1} · {track.subtitle}
                  </p>
                  <h3 className="mt-1 font-display text-xl font-semibold text-[#0F172A]">
                    {track.title}
                  </h3>
                </div>
                <span className="font-mono text-sm font-semibold text-[#1D4ED8] tabular-nums">
                  {track.fitPct}%
                </span>
              </div>

              <div className="h-2 w-full bg-[#F1F5F9] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#1D4ED8] rounded-full"
                  style={{ width: `${track.fitPct}%` }}
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#0F172A]">Matières clés</p>
                <div className="flex flex-wrap gap-2">
                  {track.dominantSubjects.map((sid) => (
                    <button
                      key={sid}
                      type="button"
                      onClick={() => onOpenSubject('cours', sid)}
                      className="px-2.5 py-1 text-xs font-medium rounded-md bg-[#F8FAFC] border border-[#E2E6ED] text-[#0F172A] hover:border-[#1D4ED8]"
                    >
                      {SUBJECT_MAP[sid].shortName} · {progress.subjectXp[sid] || 0} XP
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#0F172A]">Débouchés en Guinée &amp; à l’international</p>
                <ul className="text-xs text-[#475569] space-y-1 list-disc list-inside">
                  {track.recommendedCareers.map((career) => (
                    <li key={career}>{career}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="pt-4 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
              <span className="text-xs text-[#64748B] flex items-center gap-1.5">
                {track.id === 'tech-num' ? (
                  <Cpu className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                ) : (
                  <GraduationCap className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                )}
                <span>{track.bepcAdvice}</span>
              </span>
              <button
                type="button"
                onClick={() =>
                  track.id === 'tech-num'
                    ? onNavigate('tech')
                    : onOpenSubject('quiz', track.dominantSubjects[0])
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] whitespace-nowrap shrink-0"
              >
                <span>Renforcer</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
