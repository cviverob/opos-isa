import type { Random } from "./random";
import { defaultSchedulerConfig, reviewSteps, type SchedulerConfig } from "./schedulerConfig";

export const NOT_IN_REVIEW = -1;

/**
 * Immutable per-question history. `reviewStep` is -1 when not in the failed-review loop;
 * otherwise an index into `config.reviewQuestionRanges`. A review is due once the global answered
 * counter reaches `dueAtAnswerCount`. `dueAtMillis` is legacy (old time-based schema): always null
 * for new data and ignored; see `migrateLegacyReview`.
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

export function isReviewDue(p: QuestionProgress, answeredCount: number): boolean {
  return (
    isInReview(p) &&
    p.dueAtAnswerCount !== null &&
    answeredCount >= p.dueAtAnswerCount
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
  random?: Random,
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
    dueAtMillis: null,
    dueAtAnswerCount: answeredCountAfter + drawGap(config, nextStep, random),
  };
}

/** Questions to wait at `step`: random in the configured range (the minimum without a Random). */
function drawGap(config: SchedulerConfig, step: number, random?: Random): number {
  const [lo, hi] = config.reviewQuestionRanges[step]!;
  return random ? lo + random.nextInt(hi - lo + 1) : lo;
}

/**
 * Soft migration of progress saved with the old schema (time OR count, steps 3/8/20/50 questions):
 * a question in review that still carries `dueAtMillis` gets a fresh count-based due date from the
 * current answered counter (step clamped to the new last step). Anything else is returned as is.
 */
export function migrateLegacyReview(
  p: QuestionProgress,
  answeredCount: number,
  config: SchedulerConfig,
  random: Random,
): QuestionProgress {
  if (!isInReview(p) || p.dueAtMillis === null) return p;
  const step = Math.min(p.reviewStep, reviewSteps(config) - 1);
  return {
    ...p,
    reviewStep: step,
    dueAtMillis: null,
    dueAtAnswerCount: answeredCount + drawGap(config, step, random),
  };
}
