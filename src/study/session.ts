import {
  SpacedRepetitionScheduler,
  advanceJokeStreak,
  newProgress,
  pickJoke,
  migrateLegacyReview,
  optionOrderFor,
  systemClock,
  systemRandom,
  type Clock,
  type Joke,
  type Random,
  type QuestionProgress,
} from '../domain';
import { defaultState, type AppState, type CurrentQuestion, type Settings } from '../data/state';
import type { StateRepository } from '../data/repository';

export interface Question {
  readonly id: number;
  readonly text: string;
  readonly options: readonly string[];
  readonly correctIndex: number;
}

export interface AnswerOutcome {
  readonly correct: boolean;
  /** True when a joke dialog must be shown now (every 5 correct in a row and the bank is not empty). */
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
    private readonly repo: Pick<StateRepository, 'saveAnswer' | 'saveProgress' | 'saveCurrent' | 'saveScheduler' | 'savePendingJoke' | 'saveSettings' | 'resetProgress'>,
    private readonly random: Random = systemRandom,
    clock: Clock = systemClock,
    private readonly jokes: readonly Joke[] = [],
  ) {
    this.state = initial;
    this.scheduler = new SpacedRepetitionScheduler(clock);
    this.byId = new Map(questions.map((q) => [q.id, q]));
    this.ids = questions.map((q) => q.id);
    this.migrateLegacyReviews();
    // Drop a stale in-progress question (bank changed) and make sure one exists.
    if (!initial.current || !this.byId.has(initial.current.questionId)) this.state = { ...this.state, current: null };
    if (!this.state.current) this.advance();
    // A pending joke whose id left the bank cannot be shown: drop it.
    if (initial.pendingJoke !== null && !this.pendingJoke) {
      this.state = { ...this.state, pendingJoke: null };
      void this.repo.savePendingJoke(null);
    }
  }

  /** Re-dates reviews saved with the old time-based schema (see `migrateLegacyReview`). */
  private migrateLegacyReviews(): void {
    const count = this.state.scheduler.answeredCount;
    const progress = { ...this.state.progress };
    let changed = false;
    for (const [key, p] of Object.entries(progress)) {
      const m = migrateLegacyReview(p, count, this.scheduler.config, this.random);
      if (m !== p) {
        progress[Number(key)] = m;
        changed = true;
        void this.repo.saveProgress(m);
      }
    }
    if (changed) this.state = { ...this.state, progress };
  }

  /** Joke waiting to be dismissed (picked at the 5th correct answer; restored after a reload). */
  get pendingJoke(): Joke | null {
    const id = this.state.pendingJoke;
    return id === null ? null : (this.jokes.find((j) => j.id === id) ?? null);
  }

  /** Closes the joke dialog and continues with the next question. */
  dismissJoke(): void {
    if (this.state.pendingJoke === null) return;
    this.state = { ...this.state, pendingJoke: null };
    void this.repo.savePendingJoke(null);
    this.next();
  }

  /** Persists new settings. Shuffle applies from the next question; the one in progress keeps its order. */
  updateSettings(patch: Partial<Settings>): void {
    const settings = { ...this.state.settings, ...patch };
    this.state = { ...this.state, settings };
    void this.repo.saveSettings(settings);
  }

  /** Clears all study progress (keeps settings) and starts over with a fresh question. */
  async resetProgress(): Promise<void> {
    this.state = { ...defaultState(), settings: this.state.settings };
    await this.repo.resetProgress();
    this.advance();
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
    const res = this.scheduler.recordAnswer(this.ids, prev, this.state.scheduler, correct, this.random);
    const current = { ...c, answeredIndex: position };
    const current0 = this.state.streaks;
    const streak = correct ? current0.current + 1 : 0;
    const joke = advanceJokeStreak(current0.jokeStreak, correct);
    const streaks = {
      current: streak,
      best: Math.max(current0.best, streak),
      jokeStreak: joke.jokeStreak,
    };
    let jokesShown = this.state.jokesShown;
    let pendingJoke = this.state.pendingJoke;
    let jokeDue = false;
    if (joke.jokeDue) {
      const pick = pickJoke(this.jokes, jokesShown, this.random);
      if (pick) {
        jokeDue = true;
        jokesShown = pick.shown;
        pendingJoke = pick.joke.id;
      }
    }
    this.state = {
      ...this.state,
      jokesShown,
      pendingJoke,
      progress: { ...this.state.progress, [q.id]: res.progress },
      scheduler: res.state,
      streaks,
      current,
    };
    void this.repo.saveAnswer({ progress: res.progress, scheduler: res.state, streaks, current, jokesShown, pendingJoke });
    return { correct, jokeDue, cycleCompleted: res.cycleCompleted };
  }

  /** Moves to the next question (only after answering). */
  next(): void {
    if (this.answeredIndex === null) return;
    this.advance();
  }
}
