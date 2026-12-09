import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  advanceJokeStreak,
  JokeRepository,
  parseJokes,
  pickJoke,
  seededRandom,
  type Joke,
} from "../src/domain";

const bank = (n: number): Joke[] =>
  Array.from({ length: n }, (_, i) => ({ id: 100 + i, text: `j${i}`, emoji: "😀", colors: ["#000", "#fff"] as const }));

describe("jokes.json", () => {
  const raw = JSON.parse(readFileSync("public/jokes.json", "utf-8"));
  const jokes = parseJokes(raw);
  it("has >=300 valid unique jokes of bounded length", () => {
    expect(raw.length).toBeGreaterThanOrEqual(300);
    expect(jokes.length).toBe(raw.length);
    expect(new Set(jokes.map((j) => j.text.toLowerCase())).size).toBe(jokes.length);
    for (const j of jokes) {
      expect(j.text.length).toBeLessThanOrEqual(150);
      expect(j.emoji).not.toBe("");
    }
  });
  it("includes celador/hospital winks", () => {
    expect(jokes.filter((j) => /celador|camilla|ascensor|urgencias/i.test(j.text)).length).toBeGreaterThanOrEqual(30);
  });
});

describe("advanceJokeStreak", () => {
  it("fires every 5 correct answers and resets", () => {
    let s = 0;
    const due: boolean[] = [];
    for (let i = 0; i < 10; i++) {
      const r = advanceJokeStreak(s, true);
      s = r.jokeStreak;
      due.push(r.jokeDue);
    }
    expect(due.map((d, i) => (d ? i + 1 : 0)).filter(Boolean)).toEqual([5, 10]);
    expect(s).toBe(0);
  });
  it("resets on a wrong answer", () => {
    expect(advanceJokeStreak(4, false)).toEqual({ jokeStreak: 0, jokeDue: false });
    expect(advanceJokeStreak(3, true)).toEqual({ jokeStreak: 4, jokeDue: false });
  });
});

describe("pickJoke / JokeRepository", () => {
  it("never repeats until exhausted, then restarts", () => {
    const repo = new JokeRepository(bank(5), [], seededRandom(1));
    const first = Array.from({ length: 5 }, () => repo.nextJoke()!.id);
    expect(new Set(first).size).toBe(5);
    expect(repo.shownIds.length).toBe(5);
    const sixth = repo.nextJoke()!;
    expect(repo.shownIds).toEqual([sixth.id]);
  });
  it("ignores stale ids so they never block exhaustion", () => {
    const jokes = bank(3);
    const pick = pickJoke(jokes, [999, 100, 101], seededRandom(2))!;
    expect(pick.joke.id).toBe(102);
    expect([...pick.shown].sort()).toEqual([100, 101, 102]);
    const again = pickJoke(jokes, [999, 100, 101, 102], seededRandom(2))!;
    expect(again.shown.length).toBe(1);
  });
  it("respects the persisted log and handles empty bank", () => {
    expect(pickJoke([], [], seededRandom(1))).toBeNull();
    expect(new JokeRepository([], [], seededRandom(1)).nextJoke()).toBeNull();
    const p = pickJoke(bank(4), [100, 101, 103], seededRandom(9))!;
    expect(p.joke.id).toBe(102);
  });
  it("is deterministic with the same seed", () => {
    const a = new JokeRepository(bank(50), [], seededRandom(7));
    const b = new JokeRepository(bank(50), [], seededRandom(7));
    expect([a.nextJoke()!.id, a.nextJoke()!.id]).toEqual([b.nextJoke()!.id, b.nextJoke()!.id]);
  });
});

describe("parseJokes", () => {
  it("drops malformed and duplicate-id entries", () => {
    const out = parseJokes([
      { id: 1, text: "a", emoji: "x", colors: ["#1", "#2"] },
      { id: 1, text: "dup", emoji: "x" },
      { id: "2", text: "b", emoji: "x" },
      { id: 3, text: "", emoji: "x" },
      { id: 4, text: "ok", emoji: "y" },
      null,
    ]);
    expect(out.map((j) => j.id)).toEqual([1, 4]);
    expect(parseJokes("nope")).toEqual([]);
  });
});
