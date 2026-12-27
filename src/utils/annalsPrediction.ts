import type {
  ExamAttemptRecord,
  ExamType,
  MonthlyExamAnalysis,
  PastExamPaper,
  PredictedQuestionInsight,
  SubjectExamInsight,
  SubjectId,
} from '../types';

export function getCurrentMonthKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function shouldRefreshMonthlyAnalysis(
  lastRunMonthKey: string | null | undefined,
  now: Date = new Date()
): boolean {
  const current = getCurrentMonthKey(now);
  return lastRunMonthKey !== current;
}

export function runMonthlyExamAnalysis(
  papers: PastExamPaper[],
  attempts: ExamAttemptRecord[],
  examTypeFilter: ExamType | 'all' = 'all',
  now: Date = new Date()
): MonthlyExamAnalysis {
  const scopedPapers =
    examTypeFilter === 'all'
      ? papers
      : papers.filter((p) => p.examType === examTypeFilter);

  const monthKey = getCurrentMonthKey(now);
  const bySubject = new Map<
    SubjectId,
    {
      papers: PastExamPaper[];
      officialRates: number[];
      userCorrect: number;
      userTotal: number;
    }
  >();

  for (const paper of scopedPapers) {
    const existing = bySubject.get(paper.subjectId) || {
      papers: [],
      officialRates: [],
      userCorrect: 0,
      userTotal: 0,
    };
    existing.papers.push(paper);
    existing.officialRates.push(paper.historicalSuccessRatePct);
    bySubject.set(paper.subjectId, existing);
  }

  for (const attempt of attempts) {
    if (examTypeFilter !== 'all' && attempt.examType !== examTypeFilter) continue;
    const entry = bySubject.get(attempt.subjectId);
    if (!entry) continue;
    entry.userCorrect += Math.max(0, attempt.correctCount);
    entry.userTotal += Math.max(0, attempt.totalQuestions);
  }

  const subjectInsights: SubjectExamInsight[] = Array.from(bySubject.entries())
    .map(([subjectId, data]) => {
      const officialAvg =
        data.officialRates.reduce((sum, v) => sum + v, 0) /
        Math.max(1, data.officialRates.length);
      const officialSuccessRatePct = Math.round(officialAvg);
      const userSuccessRatePct =
        data.userTotal > 0
          ? Math.round((data.userCorrect / data.userTotal) * 100)
          : null;
      const blendedSuccessRatePct =
        userSuccessRatePct === null
          ? officialSuccessRatePct
          : Math.round(officialSuccessRatePct * 0.65 + userSuccessRatePct * 0.35);

      let priority: SubjectExamInsight['priority'] = 'Solide';
      if (blendedSuccessRatePct < 58) {
        priority = 'Critique';
      } else if (blendedSuccessRatePct < 68) {
        priority = 'À renforcer';
      }

      return {
        subjectId,
        paperCount: data.papers.length,
        officialSuccessRatePct,
        userSuccessRatePct,
        blendedSuccessRatePct,
        priority,
      };
    })
    .sort((a, b) => a.blendedSuccessRatePct - b.blendedSuccessRatePct);

  // Track topic frequency across years per (examType, subjectId, topicTag)
  const yearsByExamType = new Map<ExamType, Set<number>>();
  for (const p of scopedPapers) {
    const s = yearsByExamType.get(p.examType) || new Set<number>();
    s.add(p.year);
    yearsByExamType.set(p.examType, s);
  }

  const topicMap = new Map<
    string,
    {
      examType: ExamType;
      subjectId: SubjectId;
      topicTag: string;
      years: Set<number>;
      latestSampleQuestion: PastExamPaper['questions'][number];
      avgHistoricalRate: number[];
    }
  >();

  for (const paper of scopedPapers) {
    for (const q of paper.questions) {
      const key = `${paper.examType}::${paper.subjectId}::${q.topicTag}`;
      const cur = topicMap.get(key);
      if (!cur) {
        topicMap.set(key, {
          examType: paper.examType,
          subjectId: paper.subjectId,
          topicTag: q.topicTag,
          years: new Set([paper.year]),
          latestSampleQuestion: q,
          avgHistoricalRate: [paper.historicalSuccessRatePct],
        });
      } else {
        cur.years.add(paper.year);
        cur.avgHistoricalRate.push(paper.historicalSuccessRatePct);
        if (paper.year >= Math.max(...Array.from(cur.years))) {
          cur.latestSampleQuestion = q;
        }
      }
    }
  }

  const predictedQuestions: PredictedQuestionInsight[] = Array.from(topicMap.entries())
    .map(([key, item]) => {
      const yearsAppeared = Array.from(item.years).sort((a, b) => a - b);
      const totalYears = Math.max(1, (yearsByExamType.get(item.examType) || new Set()).size);
      const allYearsSorted = Array.from(yearsByExamType.get(item.examType) || []).sort(
        (a, b) => b - a
      );
      const latestYear = allYearsSorted[0] || 2025;
      const occurrences = yearsAppeared.length;

      // Recurrence ratio + cycle boost (topics frequent across sessions OR due for cycle return)
      const frequencyRatio = occurrences / totalYears;
      const missingLatestBoost = !yearsAppeared.includes(latestYear) && occurrences >= 1 ? 14 : 6;
      const avgSuccess =
        item.avgHistoricalRate.reduce((a, b) => a + b, 0) /
        Math.max(1, item.avgHistoricalRate.length);
      const difficultyBoost = avgSuccess < 60 ? 10 : 4;

      // Deterministic monthly variation (0..4) so each monthly audit stays fresh & reproducible
      const monthNum = Number(monthKey.split('-')[1] || 1);
      const monthlyShift = (monthNum + item.topicTag.length) % 4;

      const rawProb = Math.round(
        Math.min(
          96,
          Math.max(52, 48 + frequencyRatio * 34 + missingLatestBoost + difficultyBoost + monthlyShift)
        )
      );

      const examLabel = item.examType === 'bepc' ? 'BEPC' : 'Entrée en 7e';
      const reason =
        occurrences >= 2
          ? `Thème tombé ${occurrences} fois (${yearsAppeared.join(', ')}) au ${examLabel} avec un taux de réussite moyen de ${Math.round(avgSuccess)}%.`
          : `Thème récurrent du programme ${examLabel} absent de la dernière session ou discriminant (${Math.round(avgSuccess)}% de réussite).`;

      return {
        id: `pred-${key.replace(/[^a-zA-Z0-9]/g, '-')}`,
        examType: item.examType,
        subjectId: item.subjectId,
        topicTag: item.topicTag,
        occurrences,
        totalYearsCovered: totalYears,
        yearsAppeared,
        probabilityPct: rawProb,
        predictedPrompt: `${item.topicTag} — Sujet probable (${examLabel})`,
        reason,
        sampleQuestion: item.latestSampleQuestion,
      };
    })
    .sort((a, b) => {
      if (b.probabilityPct !== a.probabilityPct) return b.probabilityPct - a.probabilityPct;
      return b.occurrences - a.occurrences;
    });

  return {
    monthKey,
    generatedAtIso: now.toISOString(),
    examType: examTypeFilter,
    papersAnalyzed: scopedPapers.length,
    subjectInsights,
    predictedQuestions,
  };
}
