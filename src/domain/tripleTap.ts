import { systemClock, type Clock } from "./clock";

/**
 * Detects `requiredTaps` taps within `windowMillis` using a sliding window over the most recent
 * taps. After a detection the history is cleared, so a 4th quick tap does not trigger again.
 */
export class TripleTapDetector {
  private taps: number[] = [];

  constructor(
    private readonly clock: Clock = systemClock,
    private readonly windowMillis = 1500,
    private readonly requiredTaps = 3,
  ) {}

  /** Registers a tap; true when it completes a triple tap. */
  onTap(): boolean {
    const now = this.clock.nowMillis();
    this.taps.push(now);
    while (this.taps.length > this.requiredTaps) this.taps.shift();
    if (this.taps.length === this.requiredTaps && now - this.taps[0]! <= this.windowMillis) {
      this.taps = [];
      return true;
    }
    return false;
  }

  reset(): void {
    this.taps = [];
  }
}
