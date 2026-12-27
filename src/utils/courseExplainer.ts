import type { GradeLevel } from '../types';

export type VoiceExplainMode = 'single' | 'dialogue';
export type ExplainStyle = 'clear' | 'detailed';

export interface CourseExplanationResult {
  title: string;
  tldr: string;
  keyPoints: string[];
  detailedExplanation: string;
  examTips: string[];
  spokenScript: string;
  dialogueTurns: Array<{ speaker: string; line: string }>;
}

export function validateCourseInput(
  raw: string
): { ok: true; text: string } | { ok: false; error: string } {
  const cleaned = raw.trim();
  if (cleaned.length < 20) {
    return {
      ok: false,
      error:
        'Veuillez coller un cours ou sélectionner au moins une source (minimum 20 caractères).',
    };
  }
  return {
    ok: true,
    text: cleaned.slice(0, 12000),
  };
}

export function sanitizeSpokenText(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_`>~]/g, ' ')
    .replace(/\[S\d+\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildCourseExplainerPrompt(params: {
  title?: string;
  content: string;
  gradeLevel: GradeLevel;
  subjectLabel?: string;
  voiceMode?: VoiceExplainMode;
  style?: ExplainStyle;
}): string {
  const grade = params.gradeLevel || '10e';
  const subject = (params.subjectLabel || 'Programme Collège Guinée').trim().slice(0, 80);
  const titleHint = params.title ? `Titre indiqué : ${params.title.trim().slice(0, 120)}\n` : '';
  const detailNote =
    params.style === 'detailed'
      ? 'Donne une explication approfondie avec plusieurs exemples progressifs et le raisonnement complet.'
      : 'Donne une explication claire, directe et facile à mémoriser avec un exemple concret.';
  const audioInstruction =
    params.voiceMode === 'dialogue'
      ? `Remplis "dialogueTurns" avec 6 à 8 répliques naturelles entre "Mamadou" (élève curieux) et "Aissatou" (professeure pédagogue), ET écris aussi un court résumé oral dans "spokenScript".`
      : `Remplis "spokenScript" avec un discours oral fluide en français (100 à 150 mots), sans aucun symbole Markdown (*, #, -, etc.), prêt à être lu à voix haute par un professeur bienveillant. Laisse "dialogueTurns" vide [].`;

  return `${titleHint}Niveau de l’élève : ${grade} année (collège en Guinée · MEPU-A / INRAP).
Discipline : ${subject}.
Consigne : Résume et explique le cours ci-dessous pour que l’élève le comprenne vite et le réussisse au devoir / BEPC.
${detailNote}
${audioInstruction}

COURS À RÉSUMER ET EXPLIQUER :
${params.content}`;
}

export function normalizeCourseExplanation(raw: unknown): CourseExplanationResult {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const toStringList = (val: unknown, max: number): string[] =>
    Array.isArray(val)
      ? val
          .map((item) => String(item || '').trim())
          .filter(Boolean)
          .slice(0, max)
      : [];

  const dialogueTurns = Array.isArray(obj.dialogueTurns)
    ? obj.dialogueTurns
        .map((turn, idx) => {
          const t = turn && typeof turn === 'object' ? (turn as Record<string, unknown>) : {};
          const line = sanitizeSpokenText(String(t.line || ''));
          if (!line) return null;
          const speaker = idx % 2 === 0 ? 'Mamadou' : 'Aissatou';
          return { speaker, line: line.slice(0, 420) };
        })
        .filter((x): x is { speaker: string; line: string } => x !== null)
        .slice(0, 8)
    : [];

  const rawSpoken = sanitizeSpokenText(String(obj.spokenScript || ''));
  const tldr = String(obj.tldr || '').trim() || 'Synthèse du cours générée par EduGui.';

  return {
    title: String(obj.title || 'Résumé & Explication du cours').trim().slice(0, 120),
    tldr,
    keyPoints: toStringList(obj.keyPoints, 6),
    detailedExplanation:
      String(obj.detailedExplanation || '').trim() ||
      'Relisez les définitions principales et appliquez la formule ou règle sur un exemple simple.',
    examTips: toStringList(obj.examTips, 5),
    spokenScript: (rawSpoken || sanitizeSpokenText(tldr)).slice(0, 1600),
    dialogueTurns,
  };
}
