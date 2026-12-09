import { isMastered, type QuestionProgress } from './questionProgress';

export interface StudyStats {
  readonly total: number;
  /** Questions answered at least once. */
  readonly seen: number;
  readonly mastered: number;
  /** Questions not yet mastered (total - mastered). */
  readonly pending: number;
  readonly neverSeen: number;
  readonly totalAnswers: number;
  readonly correctAnswers: number;
  /** Rounded 0..100; null when nothing has been answered. */
  readonly accuracyPct: number | null;
}

export function computeStats(
  questionIds: readonly number[],
  progress: Readonly<Record<number, QuestionProgress>>,
): StudyStats {
  let seen = 0, mastered = 0, totalAnswers = 0, correctAnswers = 0;
  for (const id of questionIds) {
    const p = progress[id];
    if (!p || p.timesSeen === 0) continue;
    seen++;
    totalAnswers += p.timesSeen;
    correctAnswers += p.correctCount;
    if (isMastered(p)) mastered++;
  }
  const total = questionIds.length;
  return {
    total,
    seen,
    mastered,
    pending: total - mastered,
    neverSeen: total - seen,
    totalAnswers,
    correctAnswers,
    accuracyPct: totalAnswers === 0 ? null : Math.round((correctAnswers / totalAnswers) * 100),
  };
}
