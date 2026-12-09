import { defaultSchedulerConfig, reviewSteps, type SchedulerConfig } from "./schedulerConfig";

export const NOT_IN_REVIEW = -1;

/**
 * Immutable per-question history. `reviewStep` is -1 when not in the failed-review loop;
 * otherwise an index into the config delay lists. A review is due when EITHER the time OR the
 * question-count threshold has been reached.
 */
export interface QuestionProgress {
  readonly questionId: number;
  readonly timesSeen: number;
  readonly correctCount: number;
  readonly wrongCount: number;
  readonly lastAnsweredAt: number | null;
  readonly streak: number;
  readonly reviewStep: number;
  readonly dueAtMillis: number | null;
  readonly dueAtAnswerCount: number | null;
}

export function newProgress(
  questionId: number,
  overrides: Partial<QuestionProgress> = {},
): QuestionProgress {
  return {
    questionId,
    timesSeen: 0,
    correctCount: 0,
    wrongCount: 0,
    lastAnsweredAt: null,
    streak: 0,
    reviewStep: NOT_IN_REVIEW,
    dueAtMillis: null,
    dueAtAnswerCount: null,
    ...overrides,
  };
}

export const isInReview = (p: QuestionProgress): boolean => p.reviewStep >= 0;
export const isNeverSeen = (p: QuestionProgress): boolean => p.timesSeen === 0;

/** Fraction of correct answers, 0 when never seen. */
export const accuracy = (p: QuestionProgress): number =>
  p.timesSeen === 0 ? 0 : p.correctCount / p.timesSeen;

export function isReviewDue(p: QuestionProgress, nowMillis: number, answeredCount: number): boolean {
  return (
    isInReview(p) &&
    ((p.dueAtMillis !== null && nowMillis >= p.dueAtMillis) ||
      (p.dueAtAnswerCount !== null && answeredCount >= p.dueAtAnswerCount))
  );
}

/** Mastered: not pending review, enough evidence, high accuracy and a solid streak. */
export function isMastered(
  p: QuestionProgress,
  config: SchedulerConfig = defaultSchedulerConfig,
): boolean {
  return (
    !isInReview(p) &&
    p.timesSeen >= config.masteredMinSeen &&
    p.streak >= config.masteredMinStreak &&
    accuracy(p) >= config.masteredMinAccuracy
  );
}

/** Progress after answering; `answeredCountAfter` is the global counter INCLUDING this answer. */
export function afterAnswer(
  p: QuestionProgress,
  correct: boolean,
  nowMillis: number,
  answeredCountAfter: number,
  config: SchedulerConfig = defaultSchedulerConfig,
): QuestionProgress {
  const base: QuestionProgress = {
    ...p,
    timesSeen: p.timesSeen + 1,
    correctCount: p.correctCount + (correct ? 1 : 0),
    wrongCount: p.wrongCount + (correct ? 0 : 1),
    lastAnsweredAt: nowMillis,
    streak: correct ? p.streak + 1 : 0,
  };
  const nextStep = !correct ? 0 : isInReview(p) ? p.reviewStep + 1 : NOT_IN_REVIEW;
  if (nextStep < 0 || nextStep >= reviewSteps(config)) {
    return { ...base, reviewStep: NOT_IN_REVIEW, dueAtMillis: null, dueAtAnswerCount: null };
  }
  return {
    ...base,
    reviewStep: nextStep,
    dueAtMillis: nowMillis + config.reviewDelaysMillis[nextStep]!,
    dueAtAnswerCount: answeredCountAfter + config.reviewDelaysQuestions[nextStep]!,
  };
}
