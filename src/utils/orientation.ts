import type { SubjectId, UserProgress } from '../types';

export interface OrientationTrack {
  id: 'sm' | 'se' | 'ss' | 'tech-num';
  title: string;
  subtitle: string;
  fitPct: number;
  dominantSubjects: SubjectId[];
  keyStrengths: string[];
  recommendedCareers: string[];
  bepcAdvice: string;
}

export function computePostBepcOrientation(progress: UserProgress): OrientationTrack[] {
  const xp = progress.subjectXp || {};
  const val = (id: string) => Math.max(0, xp[id] || 0);

  const smRaw = val('maths') * 1.6 + val('physique') * 1.3 + val('chimie') * 0.9 + val('tech') * 0.7;
  const seRaw = val('biologie') * 1.6 + val('chimie') * 1.4 + val('physique') * 1.0 + val('maths') * 0.8;
  const ssRaw = val('francais') * 1.4 + val('histoire') * 1.3 + val('geographie') * 1.2 + val('ecm') * 1.1 + val('anglais') * 1.0;
  const techRaw = val('tech') * 1.8 + val('maths') * 1.1 + val('anglais') * 1.0 + val('physique') * 0.8;

  const maxRaw = Math.max(smRaw, seRaw, ssRaw, techRaw, 100);
  const toPct = (score: number, bonus: number) =>
    Math.min(98, Math.max(38, Math.round((score / maxRaw) * 82 + bonus)));

  const tracks: OrientationTrack[] = [
    {
      id: 'sm',
      title: 'Série SM — Sciences Mathématiques',
      subtitle: 'Lycée Guinée · 11e–Terminale SM',
      fitPct: toPct(smRaw, val('maths') > 0 ? 12 : 4),
      dominantSubjects: ['maths', 'physique', 'chimie'],
      keyStrengths: [
        'Raisonnement logique, géométrie et algèbre',
        'Modélisation physique et circuits électriques',
      ],
      recommendedCareers: [
        'Génie logiciel & Intelligence Artificielle',
        'Génie civil, mines & télécommunications',
        'Mathématiques appliquées & finance',
      ],
      bepcAdvice: 'Visez 14+/20 en Mathématiques (coeff. 4) et Physique (coeff. 2) au BEPC.',
    },
    {
      id: 'se',
      title: 'Série SE — Sciences Expérimentales',
      subtitle: 'Lycée Guinée · 11e–Terminale SE',
      fitPct: toPct(seRaw, val('biologie') > 0 ? 12 : 4),
      dominantSubjects: ['biologie', 'chimie', 'physique'],
      keyStrengths: [
        'Biologie humaine, santé et écologie',
        'Réactions chimiques et démarche expérimentale',
      ],
      recommendedCareers: [
        'Médecine, pharmacie et santé publique',
        'Agronomie, environnement & biotechnologies',
        'Génie chimique & contrôle qualité',
      ],
      bepcAdvice: 'Consolidez la Biologie, la Chimie (pH, équations-bilans) et la Physique.',
    },
    {
      id: 'ss',
      title: 'Série SS — Sciences Sociales',
      subtitle: 'Lycée Guinée · 11e–Terminale SS',
      fitPct: toPct(ssRaw, val('francais') + val('histoire') > 0 ? 12 : 4),
      dominantSubjects: ['francais', 'histoire', 'geographie', 'ecm', 'anglais'],
      keyStrengths: [
        'Expression écrite, argumentation et langues',
        'Culture civique, géopolitique et économie',
      ],
      recommendedCareers: [
        'Droit, administration publique & diplomatie',
        'Économie, gestion d’entreprise & journalisme',
        'Enseignement & sciences humaines',
      ],
      bepcAdvice: 'Soignez la rédaction en Français (coeff. 4), l’Histoire-Géo et l’Anglais.',
    },
    {
      id: 'tech-num',
      title: 'Filières Techniques & Numériques',
      subtitle: 'Formation professionnelle & Lycée technique',
      fitPct: toPct(techRaw, val('tech') > 0 ? 14 : 2),
      dominantSubjects: ['maths', 'anglais', 'physique'],
      keyStrengths: [
        'Développement Web & Mobile, Cybersécurité',
        'Data Engineering, IA appliquée et anglais technique',
      ],
      recommendedCareers: [
        'Développeur Full-Stack / Mobile',
        'Analyste Cybersécurité ou Data Engineer',
        'Technicien réseaux, énergie solaire & systèmes',
      ],
      bepcAdvice: 'Continuez les Labos Tech EduGui tout en assurant Maths et Anglais au BEPC.',
    },
  ];

  return tracks.sort((a, b) => b.fitPct - a.fitPct);
}
