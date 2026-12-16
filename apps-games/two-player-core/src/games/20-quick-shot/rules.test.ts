import { describe, expect, it } from "vitest";
import { boardAfter, drift, heightOf, isSmall, spawnBoard, unit } from "./boards";
import { fresh, lock, wait } from "./helpers.testkit";
import {
  BIG_RADIUS,
  core,
  initialBoards,
  metadata,
  pointsOf,
  radiusOf,
  sweepX,
  sweepY,
  targetAt,
  WIDTH,
} from "./index";
import type { Board, QuickState, Range } from "./types";

const big = (row: number, x: number, id = 0): Board => ({ id, row, x, dir: 1, small: false });
const small = (row: number, x: number, id = 0): Board => ({ id, row, x, dir: 1, small: true });

/** A state where seat 1 has exactly these boards, at step `tick`, and its first sweep began at 0. */
const withBoards = (boards: Board[], tick = 0, patch: Partial<Range> = {}): QuickState => {
  const state = fresh();
  const range: Range = { ...state.ranges.p1, boards, pending: [], ...patch };
  return { ...state, tick, ranges: { ...state.ranges, p1: range } };
};

/** The first step of a stage-2 sweep that began at `start` whose height is closest to `wanted`. */
const heightStep = (start: number, wanted: number): number => {
  let best = start;
  for (let t = start; t < start + 66; t += 1) {
    if (Math.abs(sweepY(start, t) - wanted) < Math.abs(sweepY(start, best) - wanted)) best = t;
  }
  return best;
};

/** Locks the sideways line at `x` (shifting the sweep start so it reads x right now). */
const stage2At = (state: QuickState, x: number): QuickState => {
  const range = state.ranges.p1;
  return {
    ...state,
    ranges: { ...state.ranges, p1: { ...range, stage: 2, stageStart: state.tick, lockedX: x } },
  };
};

describe("20 quick shot: metadata and setup", () => {
  it("exports the id, kind, match setup and catalog metadata", () => {
    expect(core.id).toBe("20-quick-shot");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 20,
      slug: "quick-shot",
      name: "Quick Shot",
      arch: "AS",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("starts both seats on the same four boards: one per row, one of them small", () => {
    for (let seed = 1; seed <= 25; seed += 1) {
      const state = fresh(seed);
      expect(state.ranges.p1.boards).toEqual(state.ranges.p2.boards);
      const boards = state.ranges.p1.boards;
      expect(boards).toHaveLength(4);
      expect(boards.map((b) => b.row).sort()).toEqual([0, 1, 2, 3]);
      expect(boards.filter((b) => b.small)).toHaveLength(1);
      for (const board of boards) {
        expect(board.x).toBeGreaterThanOrEqual(radiusOf(board));
        expect(board.x).toBeLessThanOrEqual(WIDTH - radiusOf(board));
      }
    }
    expect(core.actor(fresh())).toBe("both");
    expect(core.outcome(fresh())).toBeNull();
    expect(core.score?.(fresh())).toEqual({ p1: 0, p2: 0 });
  });

  it("is seeded: the same seed gives the same boards, another seed other ones", () => {
    expect(fresh(3).ranges.p1.boards).toEqual(fresh(3).ranges.p1.boards);
    expect(fresh(3).ranges.p1.boards).not.toEqual(fresh(4).ranges.p1.boards);
    expect(initialBoards(5)).toEqual(initialBoards(5));
    expect(unit(5, 1, 2)).toBe(unit(5, 1, 2));
  });

  it("makes one board in four small, and small boards worth double", () => {
    for (let plan = 1; plan <= 10; plan += 1) {
      for (let group = 0; group < 6; group += 1) {
        const smalls = [0, 1, 2, 3].filter((i) => isSmall(plan, group * 4 + i));
        expect(smalls).toHaveLength(1);
      }
    }
    expect([radiusOf(big(0, 0)), radiusOf(small(0, 0))]).toEqual([30, 17]);
    expect([pointsOf(big(0, 0)), pointsOf(small(0, 0))]).toEqual([1, 2]);
    expect(heightOf(big(2, 0))).toBe(185);
  });
});

describe("20 quick shot: the sweeping lines", () => {
  it("sweeps the sideways line left to right and back in 1.4 s", () => {
    expect(sweepX(0, 0)).toBe(0);
    expect(sweepX(0, 42)).toBeCloseTo(360, 9);
    expect(sweepX(0, 84)).toBeCloseTo(0, 9);
    expect(sweepX(10, 31)).toBeCloseTo(180, 9);
  });

  it("sweeps the height line bottom to top and back in 1.1 s", () => {
    expect(sweepY(0, 0)).toBe(0);
    expect(sweepY(0, 33)).toBeCloseTo(300, 9);
    expect(sweepY(0, 66)).toBeCloseTo(0, 9);
  });

  it("shows the active line in the view, x in stage 1 and height in stage 2", () => {
    const state = wait(fresh(), 10);
    expect(core.view(state, "p1").marker).toBeCloseTo(sweepX(0, 10), 9);
    const second = stage2At(state, 100);
    expect(core.view(second, "p1").marker).toBeCloseTo(sweepY(10, 10), 9);
  });
});

describe("20 quick shot: boards", () => {
  it("drift sideways at 30 points a second and turn at the edges", () => {
    const board = big(0, 100);
    expect(drift(board).x).toBeCloseTo(100.5, 9);
    expect(boardAfter(board, 60).x).toBeCloseTo(130, 9);
    const atRight = { ...big(0, WIDTH - BIG_RADIUS - 0.2), dir: 1 as const };
    expect(drift(atRight)).toMatchObject({ x: WIDTH - BIG_RADIUS, dir: -1 });
    const atLeft = { ...big(0, BIG_RADIUS + 0.2), dir: -1 as const };
    expect(drift(atLeft)).toMatchObject({ x: BIG_RADIUS, dir: 1 });
    expect(boardAfter({ ...big(0, 340), dir: 1 }, 120).x).toBeLessThan(330);
  });

  it("moves every board of both seats each step", () => {
    const before = fresh();
    const after = wait(before, 10);
    for (const seat of ["p1", "p2"] as const) {
      before.ranges[seat].boards.forEach((b, i) => {
        expect(Math.abs((after.ranges[seat].boards[i]?.x ?? 0) - b.x)).toBeLessThanOrEqual(5.0001);
      });
    }
  });

  it("brings a hit board back 0.6 s later, at a free row and an edge", () => {
    const boards = initialBoards(9);
    const target = boards[0] as Board;
    const at = heightStep(0, heightOf(target));
    let state = stage2At(withBoards([...boards], 0), target.x);
    state = { ...state, tick: at };
    state = lock(state, "p1");
    expect(state.ranges.p1.boards).toHaveLength(3);
    expect(state.ranges.p1.pending).toEqual([at + 36]);
    const back = wait(state, 36).ranges.p1;
    expect(back.boards).toHaveLength(4);
    expect(back.pending).toEqual([]);
    const fresher = back.boards.find((b) => b.id === 4) as Board;
    expect(fresher.row).toBe(target.row);
    expect(
      [radiusOf(fresher), WIDTH - radiusOf(fresher)].some((x) => Math.abs(x - fresher.x) < 1),
    ).toBe(true);
    expect(back.spawned).toBe(5);
    expect(spawnBoard(9, 4, [target.row])).toMatchObject({ id: 4, row: target.row });
  });

  it("gives both seats the same respawn list", () => {
    const base = fresh(6);
    const shoot = (seat: "p1" | "p2", at: number): QuickState => {
      const target = base.ranges[seat].boards[0] as Board;
      const range = base.ranges[seat];
      const state: QuickState = {
        ...base,
        tick: heightStep(at, heightOf(target)),
        ranges: {
          ...base.ranges,
          [seat]: { ...range, stage: 2 as const, stageStart: at, lockedX: target.x },
        },
      };
      return wait(lock(state, seat), 40);
    };
    const one = shoot("p1", 0).ranges.p1.boards.find((b) => b.id === 4);
    const two = shoot("p2", 5).ranges.p2.boards.find((b) => b.id === 4);
    expect(one?.small).toBe(two?.small);
    expect(one?.row).toBe(two?.row);
  });
});

describe("20 quick shot: shooting", () => {
  it("locks the sideways line on the first tap, then fires on the second", () => {
    const state = wait(fresh(), 21);
    const locked = lock(state, "p1");
    expect(locked.ranges.p1.stage).toBe(2);
    expect(locked.ranges.p1.lockedX).toBeCloseTo(sweepX(0, 21), 9);
    expect(locked.ranges.p1.stageStart).toBe(21);
    expect(locked.ranges.p2.stage).toBe(1);
    const fired = lock(wait(locked, 10), "p1");
    expect(fired.ranges.p1.stage).toBe(1);
    expect(fired.ranges.p1.lastShot).toMatchObject({ tick: 31 });
  });

  it("hits a big board for 1 point and starts the next shot at once", () => {
    const board = big(1, 180);
    const at = heightStep(21, 115);
    const state = lock({ ...stage2At(withBoards([board], 21), 180), tick: at }, "p1");
    expect(state.points).toEqual({ p1: 1, p2: 0 });
    expect(state.ranges.p1.lastShot?.hit).toBe(0);
    expect(state.ranges.p1.stage).toBe(1);
    expect(state.ranges.p1.stageStart).toBe(at);
    expect(state.ranges.p1.recoveryUntil).toBe(0);
    expect(core.isLegal(state, "p1", { type: "lock" })).toBe(true);
  });

  it("hits a small board for 2 points within its radius plus 4", () => {
    const at = heightStep(21, 115);
    const shotAt = (dx: number) =>
      lock({ ...stage2At(withBoards([small(1, 180)], 21), 180 + dx), tick: at }, "p1");
    expect(shotAt(20).points.p1).toBe(2);
    expect(shotAt(22).points.p1).toBe(0);
    expect(shotAt(-20).points.p1).toBe(2);
  });

  it("misses cost 0.4 s: no lock is accepted, then the sweep starts afresh", () => {
    const at = heightStep(21, 115);
    const state = lock({ ...stage2At(withBoards([big(1, 300)], 21), 20), tick: at }, "p1");
    expect(state.points.p1).toBe(0);
    expect(state.ranges.p1.lastShot?.hit).toBeNull();
    expect(state.ranges.p1.recoveryUntil).toBe(at + 24);
    expect(state.ranges.p1.boards).toHaveLength(1);
    expect(core.isLegal(state, "p1", { type: "lock" })).toBe(false);
    expect(core.isLegal(state, "p2", { type: "lock" })).toBe(true);
    const almost = wait(state, 23);
    expect(core.isLegal(almost, "p1", { type: "lock" })).toBe(false);
    const ready = wait(state, 24);
    expect(core.isLegal(ready, "p1", { type: "lock" })).toBe(true);
    expect(ready.ranges.p1.stageStart).toBe(at + 24);
    expect(core.view(ready, "p1").marker).toBeCloseTo(0, 9);
  });

  it("scores the nearer centre when two boards overlap the shot", () => {
    const near = big(1, 190, 7);
    const far = small(1, 170, 8);
    expect(targetAt([far, near], 186, 115)?.id).toBe(7);
    expect(targetAt([near, far], 176, 115)?.id).toBe(8);
    expect(targetAt([near], 300, 115)).toBeNull();
    expect(targetAt([], 100, 100)).toBeNull();
  });

  it("locks itself after 3 s: the sideways line, then the shot", () => {
    let state = wait(fresh(), 179);
    expect(state.ranges.p1.stage).toBe(1);
    state = wait(state, 1);
    expect(state.ranges.p1.stage).toBe(2);
    expect(state.ranges.p1.lockedX).toBeCloseTo(sweepX(0, 180), 9);
    expect(state.ranges.p2.stage).toBe(2);
    const shot = wait(state, 180);
    expect(shot.ranges.p1.lastShot?.tick).toBe(360);
    expect(shot.ranges.p1.stage).toBe(1);
  });

  it("does not auto-lock during the recovery", () => {
    const state = { ...fresh(), tick: 100 };
    const range = { ...state.ranges.p1, recoveryUntil: 400, stageStart: 400 };
    const waiting = wait({ ...state, ranges: { ...state.ranges, p1: range } }, 200);
    expect(waiting.ranges.p1.stage).toBe(1);
    expect(waiting.ranges.p1.lastShot).toBeNull();
  });

  it("does not change the previous state", () => {
    const state = fresh();
    const frozen = JSON.stringify(state);
    lock(state, "p1");
    wait(state, 20);
    expect(JSON.stringify(state)).toBe(frozen);
  });
});

describe("20 quick shot: winning and the guard", () => {
  const finish = (points: number, boards: Board[], seat: "p1" | "p2" = "p1") => {
    const state = withBoards(boards, 21);
    const at = heightStep(21, 115);
    const set: QuickState = {
      ...stage2At(state, boards[0]?.x ?? 0),
      tick: at,
      points: { ...state.points, [seat]: points },
    };
    return lock(set, "p1");
  };

  it("gives the round to the first seat to 10 points", () => {
    const done = finish(9, [big(1, 180)]);
    expect(core.outcome(done)).toEqual({ winner: "p1" });
    expect(core.actor(done)).toBeNull();
    expect(wait(done, 10)).toEqual(done);
    expect(core.isLegal(done, "p2", { type: "lock" })).toBe(false);
  });

  it("counts a small board as two points toward 10", () => {
    expect(core.outcome(finish(8, [small(1, 180)]))).toEqual({ winner: "p1" });
    expect(core.outcome(finish(7, [small(1, 180)]))).toBeNull();
  });

  it("gives a same-step 10 to the seat that moves first this round", () => {
    for (const firstSeat of ["p1", "p2"] as const) {
      const base = fresh(1, firstSeat);
      const tick = 179;
      const ranges = (["p1", "p2"] as const).map((seat) => ({
        seat,
        range: {
          ...base.ranges[seat],
          boards: [big(2, 180)],
          stage: 2 as const,
          stageStart: tick - 180 + 1,
          lockedX: 180,
        },
      }));
      // both seats' second lock comes due at step 180, where the height line reads about 164
      const state: QuickState = {
        ...base,
        tick,
        points: { p1: 9, p2: 9 },
        ranges: { p1: ranges[0]?.range as Range, p2: ranges[1]?.range as Range },
      };
      const next = wait(state, 1);
      expect(next.points.p1 + next.points.p2).toBeGreaterThanOrEqual(10);
      expect(core.outcome(next)).toEqual({ winner: firstSeat });
    }
  });

  it("gives the lead to the leader after 90 s", () => {
    const base = { ...fresh(), points: { p1: 3, p2: 5 }, tick: 5399 };
    expect(core.outcome(base)).toBeNull();
    expect(core.outcome(wait(base, 1))).toEqual({ winner: "p2" });
    expect(core.outcome(wait({ ...base, points: { p1: 6, p2: 5 } }, 1))).toEqual({ winner: "p1" });
  });

  it("goes to sudden death on level points: the next point wins, a miss does not", () => {
    const level = { ...fresh(), points: { p1: 4, p2: 4 }, tick: 5399 };
    const dead = wait(level, 1);
    expect(dead.suddenDeath).toBe(true);
    expect(core.outcome(dead)).toBeNull();
    expect(core.view(dead, "p2").suddenDeath).toBe(true);
    const state = withBoards([big(1, 180)], 5400, { stageStart: 5400 });
    const at = heightStep(5421, 115);
    const decisive = lock(
      {
        ...stage2At({ ...state, tick: 5421, suddenDeath: true, points: { p1: 4, p2: 4 } }, 180),
        tick: at,
      },
      "p1",
    );
    expect(core.outcome(decisive)).toEqual({ winner: "p1" });
    const missed = lock(
      { ...stage2At({ ...state, tick: 5421, suddenDeath: true }, 20), tick: at },
      "p1",
    );
    expect(core.outcome(missed)).toBeNull();
  });
});

describe("20 quick shot: illegal input and views", () => {
  it("refuses locks after the win and malformed actions", () => {
    const over = { ...fresh(), winner: "p2" as const };
    expect(core.isLegal(over, "p1", { type: "lock" })).toBe(false);
    expect(core.isLegal(fresh(), "p1", { type: "fire" } as never)).toBe(false);
    expect(core.isLegal(fresh(), "p1", null as never)).toBe(false);
    expect(core.isLegal(fresh(), "p3" as never, { type: "lock" })).toBe(false);
    expect(core.legalActions?.(over, "p1")).toEqual([]);
    expect(core.legalActions?.(fresh(), "p1")).toEqual([{ type: "lock" }]);
  });

  it("shows a seat its own range and both points, and nothing of the plan", () => {
    const state = { ...fresh(), points: { p1: 2, p2: 5 } };
    const view = core.view(state, "p2");
    expect(view.you).toBe("p2");
    expect(view.range).toBe(state.ranges.p2);
    expect(view.points).toEqual({ p1: 2, p2: 5 });
    expect(Object.keys(view)).not.toContain("plan");
  });
});

describe("20 quick shot: determinism", () => {
  it("plays the same taps to the same state, whatever the rng", () => {
    const play = (seed: number) => {
      let state = fresh(seed);
      for (let i = 0; i < 600; i += 1) {
        if (i % 37 === 0 && core.isLegal(state, "p1", { type: "lock" })) state = lock(state, "p1");
        if (i % 53 === 0 && core.isLegal(state, "p2", { type: "lock" })) state = lock(state, "p2");
        state = wait(state, 1);
      }
      return state;
    };
    expect(play(4)).toEqual(play(4));
    expect(play(4)).not.toEqual(play(5));
  });
});
