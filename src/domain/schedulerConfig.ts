/** Tunable parameters of the spaced-repetition scheduler. */
export interface SchedulerConfig {
  /** Time until a failed question is due again, per review step (increasing). */
  readonly reviewDelaysMillis: readonly number[];
  /** Questions answered until a failed question is due again, per review step. */
  readonly reviewDelaysQuestions: readonly number[];
  readonly masteredMinStreak: number;
  readonly masteredMinSeen: number;
  readonly masteredMinAccuracy: number;
}

const MINUTE = 60_000;

export const defaultSchedulerConfig: SchedulerConfig = Object.freeze({
  reviewDelaysMillis: [1, 5, 30, 180].map((m) => m * MINUTE),
  reviewDelaysQuestions: [3, 8, 20, 50],
  masteredMinStreak: 3,
  masteredMinSeen: 3,
  masteredMinAccuracy: 0.75,
});

/** Builds a validated config; throws on inconsistent review lists. */
export function createSchedulerConfig(
  overrides: Partial<SchedulerConfig> = {},
): SchedulerConfig {
  const cfg = { ...defaultSchedulerConfig, ...overrides };
  if (cfg.reviewDelaysMillis.length === 0) throw new Error("at least one review step");
  if (cfg.reviewDelaysMillis.length !== cfg.reviewDelaysQuestions.length) {
    throw new Error("delay lists must match");
  }
  if (!cfg.reviewDelaysQuestions.every((q) => q >= 1)) {
    throw new Error("question delay must be >= 1");
  }
  return cfg;
}

export const reviewSteps = (c: SchedulerConfig): number => c.reviewDelaysMillis.length;
