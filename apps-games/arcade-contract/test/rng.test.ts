import { describe, expect, it } from "vitest";
import { rngFrom, rngInt, rngNext, rngPick } from "../src/index";

describe("rng", () => {
  it("is deterministic and advances the state", () => {
    const a = rngNext(rngFrom(7));
    expect(rngNext(rngFrom(7))).toEqual(a);
    expect(a.value).toBeGreaterThanOrEqual(0);
    expect(a.value).toBeLessThan(1);
    expect(a.state).not.toBe(rngFrom(7));
  });

  it("draws integers in range and covers the whole range", () => {
    let state = rngFrom(99);
    const seen = new Set<number>();
    for (let i = 0; i < 200; i += 1) {
      const draw = rngInt(state, 4);
      seen.add(draw.value);
      state = draw.state;
    }
    expect([...seen].sort()).toEqual([0, 1, 2, 3]);
  });

  it("rejects an empty range", () => {
    expect(() => rngInt(1, 0)).toThrow(RangeError);
    expect(() => rngInt(1, 1.5)).toThrow(RangeError);
    expect(() => rngPick(1, [])).toThrow(RangeError);
  });

  it("picks from a list", () => {
    expect(["a", "b", "c"]).toContain(rngPick(5, ["a", "b", "c"]).value);
  });
});
