/** Time source injected into the domain so logic is deterministic in tests. */
export interface Clock {
  nowMillis(): number;
}

export const systemClock: Clock = { nowMillis: () => Date.now() };
