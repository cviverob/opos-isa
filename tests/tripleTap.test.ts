import { describe, expect, it } from "vitest";
import { TripleTapDetector } from "../src/domain";

describe("TripleTapDetector", () => {
  const make = () => {
    let now = 0;
    const d = new TripleTapDetector({ nowMillis: () => now });
    const tap = (at: number) => {
      now = at;
      return d.onTap();
    };
    return { d, tap };
  };

  it("three quick taps trigger", () => {
    const { tap } = make();
    expect([tap(0), tap(300), tap(600)]).toEqual([false, false, true]);
  });
  it("exactly at limit triggers", () => {
    const { tap } = make();
    expect([tap(0), tap(700), tap(1500)]).toEqual([false, false, true]);
  });
  it("just over limit does not", () => {
    const { tap } = make();
    expect([tap(0), tap(700), tap(1501)]).toEqual([false, false, false]);
  });
  it("slow taps never trigger", () => {
    const { tap } = make();
    for (let i = 0; i <= 10; i++) expect(tap(i * 1000)).toBe(false);
  });
  it("sliding window ignores old tap", () => {
    const { tap } = make();
    expect([tap(0), tap(1400), tap(2000)]).toEqual([false, false, false]);
    expect(tap(2500)).toBe(true);
  });
  it("history clears after trigger", () => {
    const { tap } = make();
    tap(0);
    tap(100);
    expect(tap(200)).toBe(true);
    expect([tap(300), tap(400), tap(500)]).toEqual([false, false, true]);
  });
  it("two taps are not enough", () => {
    const { tap } = make();
    expect([tap(0), tap(10)]).toEqual([false, false]);
  });
  it("reset discards taps", () => {
    const { d, tap } = make();
    tap(0);
    tap(10);
    d.reset();
    expect([tap(20), tap(30)]).toEqual([false, false]);
  });
});
