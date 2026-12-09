import {
  SpacedRepetitionScheduler,
  advanceJokeStreak,
  newProgress,
  optionOrderFor,
  systemClock,
  systemRandom,
  type Clock,
  type Random,
  type QuestionProgress,
} from '../domain';
import type { AppState, CurrentQuestion } from '../data/state';
import type { StateRepository } from '../data/repository';

export interface Question {
  readonly id: number;
  readonly text: string;
  readonly options: readonly string[];
  readonly correctIndex: number;
}

export interface AnswerOutcome {
  readonly correct: boolean;
  /** True when a joke should be shown now (every 5 correct in a row). */
  readonly jokeDue: boolean;
  readonly cycleCompleted: boolean;
}

/** Orchestrates scheduler + persistence for the study screen. Holds mutable app state. */
export class StudySession {
  state: AppState;
  private readonly scheduler: SpacedRepetitionScheduler;
  private readonly byId: Map<number, Question>;
  private readonly ids: number[];

  constructor(
    readonly questions: readonly Question[],
    initial: AppState,
    private readonly repo: Pick<StateRepository, 'saveAnswer' | 'saveCurrent' | 'saveScheduler'>,
    private readonly random: Random = systemRandom,
    clock: Clock = systemClock,
  ) {
    this.state = initial;
    this.scheduler = new SpacedRepetitionScheduler(clock);
    this.byId = new Map(questions.map((q) => [q.id, q]));
    this.ids = questions.map((q) => q.id);
    // Drop a stale in-progress question (bank changed) and make sure one exists.
    if (!initial.current || !this.byId.has(initial.current.questionId)) this.state = { ...initial, current: null };
    if (!this.state.current) this.advance();
  }

  get cycle(): number {
    return this.state.scheduler.cycle;
  }

  get question(): Question | null {
    const c = this.state.current;
    return c ? (this.byId.get(c.questionId) ?? null) : null;
  }

  /** Options in displayed order. */
  get displayedOptions(): string[] {
    const q = this.question;
    const c = this.state.current;
    return q && c ? c.optionOrder.map((i) => q.options[i]!) : [];
  }

  /** Displayed position of the correct option. */
  get correctPosition(): number {
    const q = this.question;
    const c = this.state.current;
    return q && c ? c.optionOrder.indexOf(q.correctIndex) : -1;
  }

  get answeredIndex(): number | null {
    return this.state.current?.answeredIndex ?? null;
  }

  private advance(): void {
    const progress = new Map(Object.values(this.state.progress).map((p) => [p.questionId, p]));
    const id = this.scheduler.next(this.ids, progress, this.state.scheduler, this.random);
    if (id === null) return;
    const q = this.byId.get(id)!;
    const current: CurrentQuestion = {
      questionId: id,
      optionOrder: optionOrderFor(q.options, this.state.settings.shuffleOptions, this.random),
      answeredIndex: null,
    };
    this.state = { ...this.state, current };
    void this.repo.saveCurrent(current);
  }

  /** Answers with a displayed position. Ignored if already answered. */
  answer(position: number): AnswerOutcome | null {
    const q = this.question;
    const c = this.state.current;
    if (!q || !c || c.answeredIndex !== null || position < 0 || position >= c.optionOrder.length) return null;
    const correct = c.optionOrder[position] === q.correctIndex;
    const prev: QuestionProgress = this.state.progress[q.id] ?? newProgress(q.id);
    const res = this.scheduler.recordAnswer(this.ids, prev, this.state.scheduler, correct);
    const current = { ...c, answeredIndex: position };
    const current0 = this.state.streaks;
    const streak = correct ? current0.current + 1 : 0;
    const joke = advanceJokeStreak(current0.jokeStreak, correct);
    const streaks = {
      current: streak,
      best: Math.max(current0.best, streak),
      jokeStreak: joke.jokeStreak,
    };
    this.state = {
      ...this.state,
      progress: { ...this.state.progress, [q.id]: res.progress },
      scheduler: res.state,
      streaks,
      current,
    };
    void this.repo.saveAnswer({ progress: res.progress, scheduler: res.state, streaks, current });
    return { correct, jokeDue: joke.jokeDue, cycleCompleted: res.cycleCompleted };
  }

  /** Moves to the next question (only after answering). */
  next(): void {
    if (this.answeredIndex === null) return;
    this.advance();
  }
}
