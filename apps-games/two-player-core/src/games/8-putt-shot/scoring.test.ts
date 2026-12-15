import { describe, expect, it } from "vitest";
import { GOLF_TEST_CONFIG, KICK_TEST_CONFIG } from "./fixtures";
import { PUTT_SHOT_CONFIG } from "./index";
import { decide, holeResult, holeValue, totals } from "./scoring";
import type { HoleResult, PuttConfig } from "./types";

/** A finished hole: tries used and whether each seat holed out. */
const hole = (
  config: PuttConfig,
  p1: [used: number, holed: boolean],
  p2: [used: number, holed: boolean],
): HoleResult => holeResult(config, { p1: p1[0], p2: p2[0] }, { p1: p1[1], p2: p2[1] });

describe("hole results", () => {
  it("counts tries for a holed hole and the miss count for the rest", () => {
    const result = hole(PUTT_SHOT_CONFIG, [2, true], [3, false]);
    expect(result.strokes).toEqual({ p1: 2, p2: 4 });
    expect(result.points).toEqual({ p1: 1, p2: 0 });
  });

  it("scores no point when the strokes are equal", () => {
    expect(hole(PUTT_SHOT_CONFIG, [3, true], [3, true]).points).toEqual({ p1: 0, p2: 0 });
    expect(hole(PUTT_SHOT_CONFIG, [3, false], [3, false]).points).toEqual({ p1: 0, p2: 0 });
  });

  it("gives 3, 2 and 1 points for a kick holed in one, two and three, and none for a miss", () => {
    const kicks = (used: number, holed: boolean) =>
      hole(KICK_TEST_CONFIG, [used, holed], [3, false]).points.p1;
    expect([kicks(1, true), kicks(2, true), kicks(3, true), kicks(3, false)]).toEqual([3, 2, 1, 0]);
  });

  it("values fewer strokes for the strokes game and more points otherwise", () => {
    const strokes = hole(PUTT_SHOT_CONFIG, [1, true], [3, true]);
    expect(holeValue(PUTT_SHOT_CONFIG, strokes, "p1")).toBeGreaterThan(
      holeValue(PUTT_SHOT_CONFIG, strokes, "p2"),
    );
    const kicks = hole(KICK_TEST_CONFIG, [1, true], [3, true]);
    expect(holeValue(KICK_TEST_CONFIG, kicks, "p1")).toBe(3);
    expect(holeValue(KICK_TEST_CONFIG, kicks, "p2")).toBe(1);
  });

  it("totals strokes for the strokes game and points otherwise", () => {
    const history = [hole(PUTT_SHOT_CONFIG, [1, true], [3, false])];
    expect(totals(PUTT_SHOT_CONFIG, history)).toEqual({ p1: 1, p2: 4 });
    const kicks = [hole(KICK_TEST_CONFIG, [1, true], [3, true])];
    expect(totals(KICK_TEST_CONFIG, kicks)).toEqual({ p1: 3, p2: 1 });
  });
});

describe("fewest strokes over five holes", () => {
  const level = hole(PUTT_SHOT_CONFIG, [2, true], [2, true]);
  const p1Wins = hole(PUTT_SHOT_CONFIG, [1, true], [2, true]);
  const p2Wins = hole(PUTT_SHOT_CONFIG, [3, true], [1, true]);
  const five = (last: HoleResult) => [level, level, level, level, last];

  it("is undecided before the fifth hole", () => {
    expect(decide(PUTT_SHOT_CONFIG, [p1Wins, p1Wins, p1Wins, p1Wins])).toBeNull();
  });

  it("gives the match to the seat with fewer strokes after five holes", () => {
    expect(decide(PUTT_SHOT_CONFIG, five(p1Wins))).toBe("p1");
    expect(decide(PUTT_SHOT_CONFIG, five(p2Wins))).toBe("p2");
  });

  it("plays sudden death on equal totals; the seat with fewer strokes on a hole wins it", () => {
    expect(decide(PUTT_SHOT_CONFIG, five(level))).toBeNull();
    expect(decide(PUTT_SHOT_CONFIG, [...five(level), p2Wins])).toBe("p2");
    expect(decide(PUTT_SHOT_CONFIG, [...five(level), level, p1Wins])).toBe("p1");
  });

  it("is a draw when both sudden-death holes are level", () => {
    expect(decide(PUTT_SHOT_CONFIG, [...five(level), level])).toBeNull();
    expect(decide(PUTT_SHOT_CONFIG, [...five(level), level, level])).toBe("draw");
  });
});

describe("a point per hole, first to lead by two", () => {
  const cfg = GOLF_TEST_CONFIG;
  const p1 = hole(cfg, [1, true], [3, true]);
  const p2 = hole(cfg, [3, true], [1, true]);
  const tie = hole(cfg, [2, true], [2, true]);

  it("ends at once when a seat leads by two", () => {
    expect(decide(cfg, [p1])).toBeNull();
    expect(decide(cfg, [p1, p1])).toBe("p1");
    expect(decide(cfg, [p2, tie, p2])).toBe("p2");
  });

  it("gives the match to the leader after the match holes", () => {
    expect(decide(cfg, [p1, p2, p1])).toBe("p1");
    expect(decide(cfg, [p2, p1, p2])).toBe("p2");
  });

  it("plays sudden death on equal points, a won hole decides, equal throughout is a draw", () => {
    expect(decide(cfg, [p1, p2, tie])).toBeNull();
    expect(decide(cfg, [p1, p2, tie, p2])).toBe("p2");
    expect(decide(cfg, [p1, p2, tie, tie])).toBeNull();
    expect(decide(cfg, [p1, p2, tie, tie, p1])).toBe("p1");
    expect(decide(cfg, [p1, p2, tie, tie, tie])).toBe("draw");
  });
});

describe("kick points", () => {
  const cfg = KICK_TEST_CONFIG;
  const best = hole(cfg, [1, true], [2, true]);
  const worst = hole(cfg, [3, true], [1, true]);

  it("gives the match to the higher total after the match holes", () => {
    expect(decide(cfg, [best])).toBeNull();
    expect(decide(cfg, [best, best])).toBe("p1");
    expect(decide(cfg, [worst, worst])).toBe("p2");
  });

  it("plays one sudden-death hole on equal totals, then draws", () => {
    const swing = hole(cfg, [2, true], [1, true]);
    expect(decide(cfg, [best, swing])).toBeNull();
    expect(decide(cfg, [best, swing, worst])).toBe("p2");
    expect(decide(cfg, [best, swing, hole(cfg, [3, false], [3, false])])).toBe("draw");
  });
});
