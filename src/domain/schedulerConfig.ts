/** Tunable parameters of the spaced-repetition scheduler. */
export interface SchedulerConfig {
  /**
   * Per review step, the inclusive [min, max] range of questions answered (since the answer that
   * set the step) before the question is due again. The actual target is drawn at random in the
   * range when the answer is recorded. Reviews are count-based only (no time component).
   */
  readonly reviewQuestionRanges: readonly (readonly [number, number])[];
  readonly masteredMinStreak: number;
  readonly masteredMinSeen: number;
  readonly masteredMinAccuracy: number;
}

export const defaultSchedulerConfig: SchedulerConfig = Object.freeze<SchedulerConfig>({
  reviewQuestionRanges: [
    [15, 20],
    [30, 40],
    [60, 80],
  ],
  masteredMinStreak: 3,
  masteredMinSeen: 3,
  masteredMinAccuracy: 0.75,
});

/** Builds a validated config; throws on inconsistent review lists. */
export function createSchedulerConfig(
  overrides: Partial<SchedulerConfig> = {},
): SchedulerConfig {
  const cfg = { ...defaultSchedulerConfig, ...overrides };
  if (cfg.reviewQuestionRanges.length === 0) throw new Error("at least one review step");
  let prevMin = 0;
  for (const [lo, hi] of cfg.reviewQuestionRanges) {
    if (!Number.isInteger(lo) || !Number.isInteger(hi) || lo < 1 || hi < lo) {
      throw new Error("invalid question range");
    }
    if (lo < prevMin) throw new Error("ranges must not decrease");
    prevMin = lo;
  }
  return cfg;
}

export const reviewSteps = (c: SchedulerConfig): number => c.reviewQuestionRanges.length;
