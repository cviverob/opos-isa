import { systemClock, type Clock } from "./clock";
import type { Random } from "./random";
import {
  accuracy,
  afterAnswer,
  isInReview,
  isNeverSeen,
  isReviewDue,
  newProgress,
  type QuestionProgress,
} from "./questionProgress";
import { defaultSchedulerConfig, type SchedulerConfig } from "./schedulerConfig";
import type { SchedulerState } from "./schedulerState";

export interface AnswerResult {
  readonly state: SchedulerState;
  readonly progress: QuestionProgress;
  readonly cycleCompleted: boolean;
}

export type ProgressMap = ReadonlyMap<number, QuestionProgress>;

/** Least-mastered first: low accuracy, short streak, answered longest ago. */
function masteryCompare(a: QuestionProgress, b: QuestionProgress): number {
  return (
    accuracy(a) - accuracy(b) ||
    a.streak - b.streak ||
    (a.lastAnsweredAt ?? -Infinity) - (b.lastAnsweredAt ?? -Infinity) ||
    0
  );
}

function pick(items: readonly QuestionProgress[], random: Random): number {
  const sorted = [...items].sort((a, b) => a.questionId - b.questionId);
  return sorted[random.nextInt(sorted.length)]!.questionId;
}

/**
 * Picks the next question and records answers. Pure given a Random and Clock.
 * Priority: (1) failed questions whose review is due, (2) never-seen questions not yet asked in
 * the cycle, (3) least-mastered questions not yet asked in the cycle. The immediately previous
 * question is never repeated unless it is the only possible choice.
 */
export class SpacedRepetitionScheduler {
  constructor(
    private readonly clock: Clock = systemClock,
    readonly config: SchedulerConfig = defaultSchedulerConfig,
  ) {}

  /** Next question id, or null when `questionIds` is empty. */
  next(
    questionIds: readonly number[],
    progress: ProgressMap,
    state: SchedulerState,
    random: Random,
  ): number | null {
    if (questionIds.length === 0) return null;
    const p = (id: number): QuestionProgress => progress.get(id) ?? newProgress(id);

    const all = [...new Set(questionIds)];
    const notLast = all.filter((id) => id !== state.lastQuestionId);
    const allowed = notLast.length > 0 ? notLast : all;

    // 1) failed questions due for review (most overdue first).
    const due = allowed.map(p).filter((q) => isReviewDue(q, state.answeredCount));
    if (due.length > 0) {
      const dueAt = (q: QuestionProgress): number => q.dueAtAnswerCount ?? Infinity;
      const oldest = Math.min(...due.map(dueAt));
      return pick(due.filter((q) => dueAt(q) === oldest), random);
    }

    const seen = new Set(state.seenInCycle);
    // Failed questions still waiting for their minimum gap are held back, unless the rest of the
    // bank is too small for the gap to make sense (then they may come back earlier, never block).
    const eligible = allowed.filter((id) => !isInReview(p(id)));
    const minGap = this.config.reviewQuestionRanges[0]![0];
    const base = eligible.length >= minGap ? eligible : allowed;
    const pending = base.filter((id) => !seen.has(id));
    const pool = (pending.length > 0 ? pending : base).map(p);

    // 2) never seen.
    const fresh = pool.filter(isNeverSeen);
    if (fresh.length > 0) return pick(fresh, random);

    // 3) least mastered.
    const best = pool.reduce((m, q) => (masteryCompare(q, m) < 0 ? q : m));
    return pick(pool.filter((q) => masteryCompare(q, best) === 0), random);
  }

  /** Applies an answer; starts a new cycle when every question has been asked in this one. */
  recordAnswer(
    questionIds: readonly number[],
    current: QuestionProgress,
    state: SchedulerState,
    correct: boolean,
    random?: Random,
  ): AnswerResult {
    const count = state.answeredCount + 1;
    const updated = afterAnswer(current, correct, this.clock.nowMillis(), count, this.config, random);
    const seen = new Set(state.seenInCycle);
    seen.add(current.questionId);
    const completed = questionIds.length > 0 && questionIds.every((id) => seen.has(id));
    return {
      state: {
        cycle: completed ? state.cycle + 1 : state.cycle,
        seenInCycle: completed ? [] : [...seen],
        answeredCount: count,
        lastQuestionId: current.questionId,
      },
      progress: updated,
      cycleCompleted: completed,
    };
  }
}
