/** Global scheduler state: cycle number, questions already answered in it, global counter. */
export interface SchedulerState {
  readonly cycle: number;
  readonly seenInCycle: readonly number[];
  readonly answeredCount: number;
  readonly lastQuestionId: number | null;
}

export const initialSchedulerState = (): SchedulerState => ({
  cycle: 1,
  seenInCycle: [],
  answeredCount: 0,
  lastQuestionId: null,
});
