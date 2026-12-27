import type { Contest, SubjectId, SubjectInfo } from '../types';

export const HERO_IMAGE_PATH = '/src/assets/images/hero_college_study_1798237870835.jpg';
export const APP_LOGO_PATH = '/assets/aistudio/IMG-20261226-WA0000_705f8b80.webp';
export const NOTEBOOK_STUDIO_IMAGE = '/src/assets/images/notebook_studio_desk_1798279918094.jpg';
export const TECH_WEB_IMAGE = '/src/assets/images/tech_web_mobile_1798279918661.jpg';
export const TECH_CYBER_IMAGE = '/src/assets/images/tech_cybersecurity_1798279916096.jpg';
export const TECH_DATA_IMAGE = '/src/assets/images/tech_data_engineering_1798279916929.jpg';
export const TECH_AI_IMAGE = '/src/assets/images/tech_ai_ml_1798279918854.jpg';

const SCIENCES_IMAGE = '/src/assets/images/subject_sciences_lab_1798237870644.jpg';
const HUMANITIES_IMAGE = '/src/assets/images/subject_humanities_atlas_1798237870256.jpg';
const LANGUAGES_IMAGE = '/src/assets/images/subject_languages_library_1798237871440.jpg';

export const SUBJECTS: SubjectInfo[] = [
  {
    id: 'maths',
    name: 'Mathématiques',
    shortName: 'Maths',
    group: 'Sciences',
    description: 'Calcul littéral, géométrie, théorèmes de Pythagore et Thalès, fonctions et épreuves BEPC.',
    accentHex: '#1D4ED8',
    softBgClass: 'bg-blue-50',
    textClass: 'text-blue-700',
    borderClass: 'border-blue-200',
    image: SCIENCES_IMAGE,
    bepcCoeff: 4,
  },
  {
    id: 'physique',
    name: 'Physique',
    shortName: 'Physique',
    group: 'Sciences',
    description: 'Électricité, loi d’Ohm, puissance électrique, mécanique, énergie et vitesse moyenne.',
    accentHex: '#0369A1',
    softBgClass: 'bg-sky-50',
    textClass: 'text-sky-700',
    borderClass: 'border-sky-200',
    image: SCIENCES_IMAGE,
    bepcCoeff: 2,
  },
  {
    id: 'chimie',
    name: 'Chimie',
    shortName: 'Chimie',
    group: 'Sciences',
    description: 'Atomes, molécules, bauxite/alumine, hydrocarbures (alcanes), réactions chimiques et pH.',
    accentHex: '#0F766E',
    softBgClass: 'bg-teal-50',
    textClass: 'text-teal-700',
    borderClass: 'border-teal-200',
    image: SCIENCES_IMAGE,
    bepcCoeff: 2,
  },
  {
    id: 'biologie',
    name: 'Biologie',
    shortName: 'Biologie',
    group: 'Sciences',
    description: 'Cellule, paludisme et prévention, photosynthèse, génétique et système immunitaire.',
    accentHex: '#047857',
    softBgClass: 'bg-emerald-50',
    textClass: 'text-emerald-700',
    borderClass: 'border-emerald-200',
    image: SCIENCES_IMAGE,
    bepcCoeff: 2,
  },
  {
    id: 'ecm',
    name: 'ECM',
    shortName: 'ECM',
    group: 'Humanités',
    description: 'Symboles de la Guinée (Travail, Justice, Solidarité), citoyenneté, Constitution et droits.',
    accentHex: '#4338CA',
    softBgClass: 'bg-indigo-50',
    textClass: 'text-indigo-700',
    borderClass: 'border-indigo-200',
    image: HUMANITIES_IMAGE,
    bepcCoeff: 1,
  },
  {
    id: 'histoire',
    name: 'Histoire',
    shortName: 'Histoire',
    group: 'Humanités',
    description: 'Empire du Mali et Kouroukan Fouga, Almamy Samory Touré, indépendance de 1958 et histoire mondiale.',
    accentHex: '#B45309',
    softBgClass: 'bg-amber-50',
    textClass: 'text-amber-700',
    borderClass: 'border-amber-200',
    image: HUMANITIES_IMAGE,
    bepcCoeff: 2,
  },
  {
    id: 'geographie',
    name: 'Géographie',
    shortName: 'Géographie',
    group: 'Humanités',
    description: '4 régions naturelles de Guinée, Fouta-Djalon, fleuves, bauxite/Simandou, CEDEAO et mondialisation.',
    accentHex: '#0E7490',
    softBgClass: 'bg-cyan-50',
    textClass: 'text-cyan-700',
    borderClass: 'border-cyan-200',
    image: HUMANITIES_IMAGE,
    bepcCoeff: 2,
  },
  {
    id: 'francais',
    name: 'Français',
    shortName: 'Français',
    group: 'Langues',
    description: 'Grammaire, conjugaison, figures de style, Camara Laye (L’Enfant noir) et rédaction BEPC.',
    accentHex: '#BE123C',
    softBgClass: 'bg-rose-50',
    textClass: 'text-rose-700',
    borderClass: 'border-rose-200',
    image: LANGUAGES_IMAGE,
    bepcCoeff: 4,
  },
  {
    id: 'anglais',
    name: 'Anglais',
    shortName: 'Anglais',
    group: 'Langues',
    description: 'Temps verbaux, modaux, vocabulaire de la vie quotidienne en Afrique de l’Ouest et compréhension.',
    accentHex: '#6D28D9',
    softBgClass: 'bg-violet-50',
    textClass: 'text-violet-700',
    borderClass: 'border-violet-200',
    image: LANGUAGES_IMAGE,
    bepcCoeff: 2,
  },
];

export const SUBJECT_MAP: Record<SubjectId, SubjectInfo> = SUBJECTS.reduce(
  (acc, s) => {
    acc[s.id] = s;
    return acc;
  },
  {} as Record<SubjectId, SubjectInfo>
);

export const BEPC_COEFFS: Record<SubjectId, number> = SUBJECTS.reduce(
  (acc, s) => {
    acc[s.id] = s.bepcCoeff;
    return acc;
  },
  {} as Record<SubjectId, number>
);

export function getSubjectLabel(id: SubjectId | 'mix' | 'tech' | 'langues'): string {
  if (id === 'mix') return 'Toutes matières';
  if (id === 'tech') return 'Tech & IA';
  if (id === 'langues') return 'Langues vivantes';
  return SUBJECT_MAP[id]?.name || id;
}

export const CONTESTS: Contest[] = [
  {
    id: 'bepc-blanc-guinee',
    title: 'BEPC Blanc National — 10e Année',
    subtitle: 'Simulation complète avec coefficients MEPU-A · 9 matières',
    subjectId: 'mix',
    gradeLevel: '10e',
    questionCount: 18,
    durationSec: 600,
    xpReward: 320,
    closesLabel: 'Épreuve type BEPC',
    isBepcFull: true,
    description:
      'Simulation officielle du BEPC guinéen couvrant les 9 disciplines avec calcul de moyenne pondérée par coefficient (Maths coeff 4, Français coeff 4, Sciences & Humanités coeff 2, ECM coeff 1).',
  },
  {
    id: 'concours-general-9',
    title: 'Grand Concours des 9 Matières',
    subtitle: 'Épreuve pluridisciplinaire · Niveau 7e à 10e année',
    subjectId: 'mix',
    gradeLevel: 'all',
    questionCount: 15,
    durationSec: 420,
    xpReward: 250,
    closesLabel: 'Session ouverte',
    description:
      'Affrontez le classement national sur un parcours équilibré mêlant sciences, humanités guinéennes et langues.',
  },
  {
    id: 'olympiades-maths',
    title: 'Olympiades de Mathématiques (Guinée)',
    subtitle: 'Logique, théorèmes et calcul · 7e à 10e année',
    subjectId: 'maths',
    gradeLevel: 'all',
    questionCount: 10,
    durationSec: 300,
    xpReward: 180,
    closesLabel: 'Session hebdomadaire',
    description:
      'Dix questions chronométrées pour tester votre maîtrise des équations, fractions, Pythagore, Thalès et probabilités.',
  },
  {
    id: 'brevet-blanc-sciences',
    title: 'Défi Sciences (Physique · Chimie · Biologie)',
    subtitle: 'Préparation BEPC · 9e et 10e année',
    subjectId: 'physique',
    gradeLevel: 'all',
    questionCount: 10,
    durationSec: 300,
    xpReward: 180,
    closesLabel: 'Session ouverte',
    description:
      'Consolidez vos réflexes scientifiques sur la loi d’Ohm, l’énergie cinétique, les hydrocarbures et la mécanique.',
  },
  {
    id: 'trophee-humanites',
    title: 'Trophée Histoire, Géo & ECM de Guinée',
    subtitle: 'Empire du Mali, 1958, Fouta-Djalon et citoyenneté',
    subjectId: 'histoire',
    gradeLevel: 'all',
    questionCount: 10,
    durationSec: 270,
    xpReward: 160,
    closesLabel: 'Session mensuelle',
    description:
      'Vérifiez votre maîtrise de la Charte de Kouroukan Fouga, de Samory Touré, de l’indépendance du 2 octobre 1958 et du monde contemporain.',
  },
  {
    id: 'duel-bilingue-langues',
    title: 'Concours Langues & Expression (BEPC)',
    subtitle: 'Orthographe, grammaire, style et littérature',
    subjectId: 'francais',
    gradeLevel: 'all',
    questionCount: 10,
    durationSec: 270,
    xpReward: 160,
    closesLabel: 'Session ouverte',
    description:
      'Perfectionnez votre précision grammaticale, vos accords et votre analyse des figures de style en temps limité.',
  },
];
