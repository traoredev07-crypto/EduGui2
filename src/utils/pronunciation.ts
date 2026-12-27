export interface PronunciationEvaluation {
  accuracyPct: number;
  matchedWords: number;
  totalWords: number;
  wordResults: Array<{ word: string; matched: boolean }>;
  feedback: string;
}

function normalizeOralToken(token: string): string {
  return token
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,;:!?«»"'’()¿¡\-]/g, '')
    .trim();
}

export function scorePronunciation(expectedPhrase: string, spokenText: string): PronunciationEvaluation {
  const expectedWords = expectedPhrase
    .trim()
    .split(/\s+/)
    .filter((w) => normalizeOralToken(w).length > 0);

  if (expectedWords.length === 0) {
    return {
      accuracyPct: 0,
      matchedWords: 0,
      totalWords: 0,
      wordResults: [],
      feedback: 'Aucune phrase cible sélectionnée.',
    };
  }

  const spokenTokens = spokenText
    .trim()
    .split(/\s+/)
    .map(normalizeOralToken)
    .filter(Boolean);

  const spokenSet = new Set(spokenTokens);
  let matchedWords = 0;

  const wordResults = expectedWords.map((word) => {
    const norm = normalizeOralToken(word);
    const matched = norm.length > 0 && spokenSet.has(norm);
    if (matched) matchedWords++;
    return { word, matched };
  });

  const accuracyPct = Math.round((matchedWords / expectedWords.length) * 100);
  let feedback = 'Répétez lentement en articulant chaque syllabe.';
  if (accuracyPct >= 85) {
    feedback = 'Excellente prononciation ! Rythme et vocabulaire très maîtrisés.';
  } else if (accuracyPct >= 60) {
    feedback = 'Bon essai ! Quelques mots restent à affiner.';
  } else if (spokenTokens.length === 0) {
    feedback = 'Aucune parole détectée. Parlez plus près du micro ou saisissez votre prononciation.';
  }

  return {
    accuracyPct,
    matchedWords,
    totalWords: expectedWords.length,
    wordResults,
    feedback,
  };
}
