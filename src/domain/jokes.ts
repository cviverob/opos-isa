import type { Random } from "./random";

export interface Joke {
  readonly id: number;
  readonly text: string;
  readonly emoji: string;
  /** Gradient [start, end] for the dialog illustration. */
  readonly colors: readonly [string, string];
}

/** A joke is offered every this many consecutive correct answers. */
export const JOKE_EVERY = 5;

export interface JokeStreakResult {
  readonly jokeStreak: number;
  /** True when a joke must be shown now (the streak has been reset already). */
  readonly jokeDue: boolean;
}

/** Joke streak: +1 per correct answer, reset on a wrong one and right after a joke is due. */
export function advanceJokeStreak(
  jokeStreak: number,
  correct: boolean,
  every: number = JOKE_EVERY,
): JokeStreakResult {
  if (!correct) return { jokeStreak: 0, jokeDue: false };
  const next = jokeStreak + 1;
  return next >= every ? { jokeStreak: 0, jokeDue: true } : { jokeStreak: next, jokeDue: false };
}

export interface JokePick {
  readonly joke: Joke;
  /** New shown-log (ids) to persist. */
  readonly shown: readonly number[];
}

/**
 * Picks a not-yet-shown joke at random. Stale ids (no longer in the bank) are dropped; the log
 * restarts only when every joke of the bank has been shown. Null if the bank is empty.
 */
export function pickJoke(
  jokes: readonly Joke[],
  shownIds: readonly number[],
  random: Random,
): JokePick | null {
  if (jokes.length === 0) return null;
  const valid = new Set(jokes.map((j) => j.id));
  let shown = new Set(shownIds.filter((id) => valid.has(id)));
  if (shown.size >= valid.size) shown = new Set();
  const available = jokes.filter((j) => !shown.has(j.id));
  const joke = available[random.nextInt(available.length)]!;
  return { joke, shown: [...shown, joke.id] };
}

/** Validates/parses a jokes.json payload, discarding malformed or duplicate entries. */
export function parseJokes(data: unknown): Joke[] {
  if (!Array.isArray(data)) return [];
  const seen = new Set<number>();
  const out: Joke[] = [];
  for (const raw of data) {
    if (typeof raw !== "object" || raw === null) continue;
    const r = raw as Record<string, unknown>;
    const { id, text, emoji, colors } = r;
    if (typeof id !== "number" || !Number.isInteger(id) || seen.has(id)) continue;
    if (typeof text !== "string" || !text.trim() || typeof emoji !== "string" || !emoji) continue;
    const c =
      Array.isArray(colors) && colors.length === 2 && colors.every((x) => typeof x === "string")
        ? ([colors[0], colors[1]] as [string, string])
        : (["#FDCB6E", "#FF7675"] as [string, string]);
    seen.add(id);
    out.push({ id, text, emoji, colors: c });
  }
  return out;
}

/** Stateful convenience wrapper holding the bank and the shown-log; persistence is the caller's. */
export class JokeRepository {
  private shown: readonly number[];

  constructor(
    private readonly jokes: readonly Joke[],
    shownIds: readonly number[],
    private readonly random: Random,
  ) {
    this.shown = shownIds;
  }

  get shownIds(): readonly number[] {
    return this.shown;
  }

  nextJoke(): Joke | null {
    const pick = pickJoke(this.jokes, this.shown, this.random);
    if (!pick) return null;
    this.shown = pick.shown;
    return pick.joke;
  }
}
