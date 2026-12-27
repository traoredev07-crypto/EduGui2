import type { GradeLevel, HomeworkPhotoAnalysis, SubjectFilterId } from '../types';

export const ALLOWED_HOMEWORK_IMAGE_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type AllowedHomeworkImageMime = (typeof ALLOWED_HOMEWORK_IMAGE_MIMES)[number];

export const MAX_HOMEWORK_BASE64_LENGTH = 6_000_000;

export function isAllowedImageMime(mime: string): mime is AllowedHomeworkImageMime {
  return (ALLOWED_HOMEWORK_IMAGE_MIMES as readonly string[]).includes(mime.toLowerCase());
}

export function parseDataUrlImage(
  input: string,
  explicitMimeType?: string
):
  | { ok: true; mimeType: AllowedHomeworkImageMime; base64: string }
  | { ok: false; error: string } {
  const trimmed = String(input || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Aucune image fournie.' };
  }

  let mime = String(explicitMimeType || '').trim().toLowerCase();
  let base64 = trimmed;

  const dataUrlMatch = /^data:([^;]+);base64,(.+)$/is.exec(trimmed);
  if (dataUrlMatch) {
    mime = dataUrlMatch[1].trim().toLowerCase();
    base64 = dataUrlMatch[2];
  }

  if (mime === 'image/jpg') {
    mime = 'image/jpeg';
  }

  if (!isAllowedImageMime(mime)) {
    return {
      ok: false,
      error: 'Format d’image non pris en charge (utilisez JPEG, PNG ou WebP).',
    };
  }

  const cleanBase64 = base64.replace(/\s+/g, '');
  if (cleanBase64.length < 32) {
    return { ok: false, error: 'L’image transmise est vide ou incomplète.' };
  }
  if (cleanBase64.length > MAX_HOMEWORK_BASE64_LENGTH) {
    return {
      ok: false,
      error: 'L’image est trop lourde même après compression (limite 4,5 Mo).',
    };
  }

  return { ok: true, mimeType: mime, base64: cleanBase64 };
}

const SUBJECT_METHOD_NOTES: Record<SubjectFilterId, string> = {
  mix: 'Identifie automatiquement la matière exacte sur la photo parmi les 9 disciplines du collège guinéen.',
  maths:
    'Rappelle les hypothèses à vérifier avant chaque théorème (triangle rectangle pour Pythagore, droites parallèles pour Thalès), la rédaction rigoureuse (Données -> Propriété -> Conclusion) et l’exactitude des calculs.',
  physique:
    'Exige les formules littérales avant l’application numérique, la conversion stricte en unités SI (m, kg, s, V, A, Ω, W, J) et une phrase de conclusion avec unité.',
  chimie:
    'Rappelle la conservation des atomes et des masses, l’équilibrage des équations-bilans, les formules brutes des alcanes ou ions et les consignes de sécurité.',
  biologie:
    'Privilégie le vocabulaire scientifique exact (cellule, hématie, photosynthèse, vecteur, antigène), les schémas annotés et la distinction entre cause, symptôme et prévention.',
  ecm: 'Appuie-toi sur les valeurs civiques guinéennes (Travail, Justice, Solidarité), les droits/devoirs du citoyen et la structure claire d’une réponse argumentée.',
  histoire:
    'Exige le cadrage chronologique et spatial (dates exactes, acteurs, Empire du Mali, Charte de Kouroukan Fouga, Samory Touré, 2 octobre 1958, événements mondiaux) et l’ordre Introduction -> Développement -> Conclusion.',
  geographie:
    'Demande la localisation précise (4 régions naturelles de Guinée, fleuves, bassins miniers, CEDEAO, relief), la lecture de données/cartes et l’articulation facteurs physiques/humains.',
  francais:
    'Rappelle les règles de grammaire, d’orthographe et de conjugaison, l’analyse des figures de style et la méthode de rédaction/commentaire (introduction, paragraphes structurés, exemples, conclusion).',
  anglais:
    'Vérifie le temps verbal adapté (Present Simple/Continuous, Past Simple, Modaux), l’ordre des mots, l’accord sujet-verbe et la rédaction claire en anglais simple.',
};

export function buildHomeworkPrompt(
  subjectId: SubjectFilterId,
  gradeLevel: GradeLevel,
  studentQuestion?: string
): string {
  const note = String(studentQuestion || '').trim().slice(0, 800);
  const subjectHint =
    subjectId === 'mix'
      ? 'Matière sélectionnée : Détection automatique'
      : `Matière sélectionnée par l’élève : ${subjectId}`;

  return [
    `Analyse cette photo d’un devoir de collège (programme officiel guinéen MEPU-A / INRAP, classe de ${gradeLevel} année).`,
    subjectHint,
    `Exigences disciplinaires : ${SUBJECT_METHOD_NOTES[subjectId] || SUBJECT_METHOD_NOTES.mix}`,
    note ? `Question ou précision de l’élève : "${note}"` : '',
    'Consignes strictes :',
    '1. Si l’image est floue, coupée ou illisible, dis-le franchement dans "summary" et indique comment reprendre une photo nette sans inventer d’énoncé.',
    '2. Explique COMMENT faire étape par étape (méthode reproductible) et quelles RÈGLES officielles, formules, unités ou normes de rédaction l’élève doit impérativement respecter.',
    '3. Donne un démarrage guidé ("guidedStarter") pour lancer l’élève sans remplacer sa réflexion.',
    '4. Réponds uniquement en français pédagogique clair (sauf citations d’anglais si le devoir est en anglais) et respecte strictement le schéma JSON demandé.',
  ]
    .filter(Boolean)
    .join('\n');
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  const text = typeof val === 'string' ? val.trim() : '';
  return text ? text.slice(0, maxLen) : fallback;
}

function clampStringArray(val: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => clampString(item, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function normalizeHomeworkAnalysis(raw: unknown): HomeworkPhotoAnalysis {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};

  const stepsRaw = Array.isArray(obj.stepByStepMethod) ? obj.stepByStepMethod : [];
  const stepByStepMethod = stepsRaw
    .slice(0, 8)
    .map((entry, idx) => {
      const rec = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
      const stepTitle = clampString(rec.stepTitle, 140, `Étape ${idx + 1}`);
      const explanation = clampString(rec.explanation, 800);
      const exampleOrFormula = clampString(rec.exampleOrFormula, 360);
      if (!explanation) return null;
      return {
        stepTitle,
        explanation,
        ...(exampleOrFormula ? { exampleOrFormula } : {}),
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const checksRaw = Array.isArray(obj.selfCheckQuestions) ? obj.selfCheckQuestions : [];
  const selfCheckQuestions = checksRaw
    .slice(0, 4)
    .map((entry) => {
      const rec = entry && typeof entry === 'object' ? (entry as Record<string, unknown>) : {};
      const question = clampString(rec.question, 300);
      const expectedIdea = clampString(rec.expectedIdea, 400);
      if (!question || !expectedIdea) return null;
      return { question, expectedIdea };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  return {
    detectedSubject: clampString(obj.detectedSubject, 80, 'Matière du collège'),
    chapterTopic: clampString(obj.chapterTopic, 140, 'Méthodologie & application'),
    summary: clampString(
      obj.summary,
      900,
      'Analyse du devoir importé par photo.'
    ),
    rulesToRespect: clampStringArray(obj.rulesToRespect, 8, 320),
    stepByStepMethod,
    commonTraps: clampStringArray(obj.commonTraps, 6, 280),
    guidedStarter: clampString(
      obj.guidedStarter,
      900,
      'Commencez par relever toutes les données de l’énoncé et identifier la question exacte.'
    ),
    selfCheckQuestions,
  };
}

export function formatHomeworkAnalysisForStudio(analysis: HomeworkPhotoAnalysis): string {
  const rules = analysis.rulesToRespect.map((r, i) => `${i + 1}. ${r}`).join('\n');
  const steps = analysis.stepByStepMethod
    .map(
      (s, i) =>
        `Étape ${i + 1} — ${s.stepTitle}\n${s.explanation}${
          s.exampleOrFormula ? `\nExemple / Formule : ${s.exampleOrFormula}` : ''
        }`
    )
    .join('\n\n');
  const traps = analysis.commonTraps.map((t) => `- ${t}`).join('\n');

  return [
    `Devoir analysé : ${analysis.detectedSubject} — ${analysis.chapterTopic}`,
    `\nRésumé de l'énoncé :\n${analysis.summary}`,
    rules ? `\nRègles à respecter :\n${rules}` : '',
    steps ? `\nMéthode étape par étape :\n${steps}` : '',
    traps ? `\nPièges fréquents à éviter :\n${traps}` : '',
    `\nPiste de démarrage :\n${analysis.guidedStarter}`,
  ]
    .filter(Boolean)
    .join('\n');
}
