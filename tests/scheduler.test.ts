import { beforeEach, describe, expect, it } from "vitest";
import {
  NOT_IN_REVIEW,
  SpacedRepetitionScheduler,
  accuracy,
  afterAnswer,
  createSchedulerConfig,
  initialSchedulerState,
  isInReview,
  isMastered,
  newProgress,
  seededRandom,
  defaultSchedulerConfig,
  type AnswerResult,
  type QuestionProgress,
  type SchedulerState,
} from "../src/domain";

const MIN = 60_000;
const P = newProgress;

describe("SpacedRepetitionScheduler", () => {
  const clock = { now: 1_000_000, nowMillis() { return this.now; } };
  const sched = new SpacedRepetitionScheduler(clock);
  const ids = Array.from({ length: 10 }, (_, i) => i + 1);

  beforeEach(() => {
    clock.now = 1_000_000;
  });

  class Sim {
    progress = new Map<number, QuestionProgress>();
    state: SchedulerState = initialSchedulerState();
    random;
    constructor(readonly list: number[], seed: number) {
      this.random = seededRandom(seed);
    }
    next() {
      return sched.next(this.list, this.progress, this.state, this.random);
    }
    answer(id: number, correct: boolean): AnswerResult {
      const r = sched.recordAnswer(this.list, this.progress.get(id) ?? P(id), this.state, correct);
      this.progress = new Map(this.progress).set(id, r.progress);
      this.state = r.state;
      return r;
    }
  }
  const sim = (seed = 1, list = ids) => new Sim(list, seed);

  it("empty bank returns null", () => expect(sim(1, []).next()).toBeNull());

  it("never seen first and no immediate repeat", () => {
    const s = sim();
    let prev: number | null = null;
    for (let i = 0; i < 10; i++) {
      const id = s.next()!;
      expect(id).not.toBe(prev);
      s.answer(id, true);
      prev = id;
    }
  });

  it("cycle visits every question once then starts a new cycle", () => {
    const s = sim();
    const seen = new Set<number>();
    for (let i = 0; i < 9; i++) {
      const id = s.next()!;
      expect(seen.has(id)).toBe(false);
      seen.add(id);
      expect(s.answer(id, true).cycleCompleted).toBe(false);
    }
    const id = s.next()!;
    expect(seen.has(id)).toBe(false);
    expect(s.answer(id, true).cycleCompleted).toBe(true);
    expect(s.state.cycle).toBe(2);
    expect(s.state.seenInCycle).toEqual([]);
    expect(s.state.answeredCount).toBe(10);
  });

  it("failed question reappears after few questions", () => {
    const s = sim();
    const failed = s.next()!;
    s.answer(failed, false);
    for (let i = 0; i < 3; i++) {
      const id = s.next()!;
      expect(id).not.toBe(failed);
      s.answer(id, true);
    }
    expect(s.next()).toBe(failed);
  });

  it("failed question reappears after time", () => {
    const s = sim();
    const failed = s.next()!;
    s.answer(failed, false);
    s.answer(s.next()!, true);
    expect(s.next()).not.toBe(failed);
    clock.now += 2 * MIN;
    expect(s.next()).toBe(failed);
  });

  it("just failed is not repeated immediately even if due", () => {
    const s = sim();
    const failed = s.next()!;
    s.answer(failed, false);
    clock.now += 10 * MIN;
    expect(s.next()).not.toBe(failed);
  });

  it("intervals grow with consecutive correct answers", () => {
    const cfg = sched.config;
    let p = afterAnswer(P(1), false, 0, 1, cfg);
    const delays = [p.dueAtMillis!];
    const gaps = [p.dueAtAnswerCount! - 1];
    let count = 1;
    for (let i = 0; i < 3; i++) {
      count++;
      p = afterAnswer(p, true, 0, count, cfg);
      delays.push(p.dueAtMillis!);
      gaps.push(p.dueAtAnswerCount! - count);
    }
    expect(delays).toEqual([...delays].sort((a, b) => a - b));
    expect(new Set(delays).size).toBe(delays.length);
    expect(gaps).toEqual([...gaps].sort((a, b) => a - b));
    expect(new Set(gaps).size).toBe(gaps.length);
    expect(delays.map((d) => d / MIN)).toEqual([1, 5, 30, 180]);
    expect(gaps).toEqual([3, 8, 20, 50]);
    count++;
    p = afterAnswer(p, true, 0, count, cfg);
    expect(isInReview(p)).toBe(false);
    expect(p.dueAtMillis).toBeNull();
  });

  it("failing again resets interval", () => {
    const cfg = sched.config;
    let p = afterAnswer(P(1), false, 0, 1, cfg);
    p = afterAnswer(afterAnswer(p, true, 0, 2, cfg), true, 0, 3, cfg);
    expect(p.reviewStep).toBe(2);
    p = afterAnswer(p, false, 0, 4, cfg);
    expect(p.reviewStep).toBe(0);
    expect(p.streak).toBe(0);
    expect(p.dueAtMillis).toBe(cfg.reviewDelaysMillis[0]);
  });

  it("correct on first try never enters review", () => {
    const p = afterAnswer(P(1), true, 5, 1);
    expect(p.reviewStep).toBe(NOT_IN_REVIEW);
    expect([p.streak, p.correctCount, p.lastAnsweredAt]).toEqual([1, 1, 5]);
  });

  it("due review beats never seen", () => {
    const s = sim();
    const failed = s.next()!;
    s.answer(failed, false);
    clock.now += 5 * MIN;
    const other = s.next()!;
    expect(other).not.toBe(failed);
    s.answer(other, true);
    expect(s.next()).toBe(failed);
  });

  it("most overdue due review first", () => {
    const s = sim();
    const a = s.next()!;
    s.answer(a, false);
    clock.now += MIN / 2;
    const b = s.next()!;
    s.answer(b, false);
    s.answer(s.next()!, true);
    clock.now += 20 * MIN;
    expect(s.next()).toBe(a);
  });

  it("after never-seen exhausted, least mastered first", () => {
    const s = sim(1, [1, 2, 3]);
    s.progress = new Map([
      [1, P(1, { timesSeen: 5, correctCount: 5, streak: 5, lastAnsweredAt: 10 })],
      [2, P(2, { timesSeen: 4, correctCount: 1, wrongCount: 3, streak: 1, lastAnsweredAt: 20 })],
      [3, P(3, { timesSeen: 4, correctCount: 3, wrongCount: 1, streak: 2, lastAnsweredAt: 30 })],
    ]);
    expect(s.next()).toBe(2);
    s.state = { ...s.state, seenInCycle: [2] };
    expect(s.next()).toBe(3);
  });

  it("ties break by streak then oldest", () => {
    const s = sim(1, [1, 2, 3]);
    const mk = (id: number, at: number) =>
      P(id, { timesSeen: 2, correctCount: 1, wrongCount: 1, lastAnsweredAt: at, streak: 1 });
    s.progress = new Map([[1, mk(1, 50)], [2, mk(2, 10)], [3, mk(3, 30)]]);
    expect(s.next()).toBe(2);
  });

  it("full ties are random but seed deterministic", () => {
    const run = (seed: number) => {
      const s = sim(seed);
      return Array.from({ length: 30 }, () => {
        const id = s.next()!;
        s.answer(id, true);
        return id;
      });
    };
    expect(run(7)).toEqual(run(7));
    expect(run(7)).not.toEqual(run(8));
  });

  it("single question bank keeps working", () => {
    const s = sim(1, [42]);
    for (let i = 0; i < 3; i++) {
      expect(s.next()).toBe(42);
      expect(s.answer(42, i % 2 === 0).cycleCompleted).toBe(true);
    }
    expect(s.state.cycle).toBe(4);
  });

  it("two question bank alternates", () => {
    const s = sim(1, [1, 2]);
    let prev: number | null = null;
    for (let i = 0; i < 10; i++) {
      const id = s.next()!;
      expect(id).not.toBe(prev);
      s.answer(id, true);
      prev = id;
    }
    expect(s.state.cycle).toBe(6);
  });

  it("failed in last cycle slot still completes cycle and reappears", () => {
    const s = sim(1, [1, 2, 3]);
    for (let i = 0; i < 2; i++) s.answer(s.next()!, true);
    const last = s.next()!;
    expect(s.answer(last, false).cycleCompleted).toBe(true);
    for (let i = 0; i < 3; i++) s.answer(s.next()!, true);
    expect(s.progress.get(last)!.wrongCount).toBe(1);
  });

  it("deduplicates repeated ids", () => {
    const s = sim(1, [1, 1, 2, 2]);
    expect(s.answer(s.next()!, true).cycleCompleted).toBe(false);
    expect(s.answer(s.next()!, true).cycleCompleted).toBe(true);
  });

  it("mastered definition", () => {
    const cfg = defaultSchedulerConfig;
    expect(isMastered(P(1), cfg)).toBe(false);
    expect(isMastered(P(1, { timesSeen: 4, correctCount: 4, streak: 4 }), cfg)).toBe(true);
    expect(isMastered(P(1, { timesSeen: 4, correctCount: 4, streak: 2 }), cfg)).toBe(false);
    expect(isMastered(P(1, { timesSeen: 10, correctCount: 6, wrongCount: 4, streak: 3 }), cfg)).toBe(false);
    expect(isMastered(P(1, { timesSeen: 2, correctCount: 2, streak: 2 }), cfg)).toBe(false);
    expect(isMastered(P(1, { timesSeen: 4, correctCount: 4, streak: 4, reviewStep: 1 }), cfg)).toBe(false);
  });

  it("stats counters", () => {
    const p = afterAnswer(afterAnswer(afterAnswer(P(1), true, 1, 1), false, 2, 2), true, 3, 3);
    expect([p.timesSeen, p.correctCount, p.wrongCount, p.streak, p.lastAnsweredAt]).toEqual([3, 2, 1, 1, 3]);
    expect(accuracy(p)).toBeCloseTo(2 / 3, 9);
  });

  it("does not mutate inputs", () => {
    const p = P(1);
    const frozen = Object.freeze({ ...p });
    afterAnswer(frozen, false, 1, 1);
    expect(frozen).toEqual(p);
  });

  it("long simulation invariants", () => {
    const s = sim(3, Array.from({ length: 50 }, (_, i) => i + 1));
    const rnd = seededRandom(99);
    let prev: number | null = null;
    for (let i = 0; i < 1000; i++) {
      clock.now += rnd.nextInt(3 * MIN);
      const id = s.next()!;
      expect(id).not.toBe(prev);
      expect(id >= 1 && id <= 50).toBe(true);
      s.answer(id, rnd.nextInt(100) < 70);
      prev = id;
    }
    expect(s.state.cycle).toBeGreaterThan(5);
  });

  it("invalid config rejected", () => {
    expect(() => createSchedulerConfig({ reviewDelaysMillis: [1], reviewDelaysQuestions: [1, 2] })).toThrow();
    expect(() => createSchedulerConfig({ reviewDelaysMillis: [], reviewDelaysQuestions: [] })).toThrow();
    expect(() => createSchedulerConfig({ reviewDelaysMillis: [1], reviewDelaysQuestions: [0] })).toThrow();
  });
});
