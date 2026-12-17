import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import { ball, context, fresh, makeRng, table, tap, wait } from "./helpers.testkit";
import {
  BALL_LIFE_TICKS,
  BALL_RADIUS,
  CENTRE_Y,
  core,
  FLASH_TICKS,
  type GatorAction,
  type GatorState,
  halfOfY,
  isResting,
  MAX_BALLS,
  meta as metadata,
  NECK_OUT_TICKS,
  NECK_TICKS,
  POINTS_TO_WIN,
  TABLE_HEIGHT,
  TABLE_WIDTH,
  toSeatFrame,
} from "./index";

describe("70 gobble gators: setup and metadata", () => {
  it("names the game and plays one round to 50", () => {
    expect(core.id).toBe("70-gobble-gators");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(POINTS_TO_WIN).toBe(50);
    expect(metadata).toMatchObject({ id: 70, slug: "gobble-gators", arch: "RT", hasBot: true });
    expect(metadata.minTouchPoints).toBe(2);
  });

  it("starts with an empty pool and no points", () => {
    const state = fresh();
    expect(state.balls).toEqual([]);
    expect(state.scores).toEqual({ p1: 0, p2: 0 });
    expect(core.outcome(state)).toBeNull();
    expect(core.actor(state)).toBe("both");
  });

  it("is deterministic: the same rng gives the same pool", () => {
    expect(wait(fresh(), 900, makeRng(5))).toEqual(wait(fresh(), 900, makeRng(5)));
    expect(wait(fresh(), 900, makeRng(5))).not.toEqual(wait(fresh(), 900, makeRng(6)));
  });
});

describe("70 gobble gators: the dispenser and the pool", () => {
  it("drops the first ball at the centre after half a second, then one every 0.32 to 0.52 s", () => {
    let state = fresh();
    const rng = makeRng(3);
    const droppedAt: number[] = [];
    for (let i = 0; i < 1500; i += 1) {
      const before = state.nextId;
      state = core.step?.(state, { rng }) ?? state;
      if (state.nextId !== before) {
        droppedAt.push(state.tick);
        expect(state.balls.at(-1)).toMatchObject({ x: TABLE_WIDTH / 2, y: CENTRE_Y, age: 0 });
      }
      state = { ...state, balls: [] };
    }
    expect(droppedAt[0]).toBe(30);
    const gaps = droppedAt.slice(1).map((at, i) => at - (droppedAt[i] as number));
    expect(gaps.length).toBeGreaterThan(40);
    for (const gap of gaps) {
      expect(gap).toBeGreaterThanOrEqual(19);
      expect(gap).toBeLessThanOrEqual(31);
    }
  });

  it("makes coral and blue balls with equal chance", () => {
    let state = fresh();
    const rng = makeRng(8);
    let coral = 0;
    let total = 0;
    for (let i = 0; i < 60_000; i += 1) {
      const before = state.nextId;
      state = core.step?.(state, { rng }) ?? state;
      if (state.nextId !== before) {
        total += 1;
        if (state.balls.at(-1)?.colour === "p1") coral += 1;
      }
      state = { ...state, balls: [] };
    }
    expect(total).toBeGreaterThan(2000);
    expect(coral / total).toBeGreaterThan(0.45);
    expect(coral / total).toBeLessThan(0.55);
  });

  it("holds at most 14 balls and drops again as soon as there is room", () => {
    let state = fresh();
    const rng = makeRng(9);
    let peak = 0;
    for (let i = 0; i < 2000; i += 1) {
      state = core.step?.(state, { rng }) ?? state;
      state = { ...state, balls: state.balls.map((b) => ({ ...b, age: 0 })) };
      peak = Math.max(peak, state.balls.length);
    }
    expect(peak).toBe(MAX_BALLS);
    const full = { ...state, balls: state.balls.slice(1) };
    expect(wait(full, 1, rng).balls).toHaveLength(MAX_BALLS);
  });

  it("rolls every ball to rest within two seconds and keeps it inside the walls", () => {
    let state = fresh();
    const rng = makeRng(4);
    const seen = new Map<number, number>();
    for (let i = 0; i < 3000; i += 1) {
      state = core.step?.(state, { rng }) ?? state;
      for (const b of state.balls) {
        expect(b.x).toBeGreaterThanOrEqual(BALL_RADIUS);
        expect(b.x).toBeLessThanOrEqual(TABLE_WIDTH - BALL_RADIUS);
        expect(b.y).toBeGreaterThanOrEqual(BALL_RADIUS);
        expect(b.y).toBeLessThanOrEqual(TABLE_HEIGHT - BALL_RADIUS);
        if (isResting(b) && !seen.has(b.id)) seen.set(b.id, b.age);
      }
    }
    expect(seen.size).toBeGreaterThan(50);
    for (const age of seen.values()) expect(age).toBeLessThanOrEqual(120);
  });

  it("bounces off a wall and loses speed doing it", () => {
    const moving = ball(1, "p1", "p1", 0, { x: TABLE_WIDTH - BALL_RADIUS - 2, vx: 6, vy: 0 });
    const next = wait(table([moving]), 1).balls[0];
    expect(next?.vx).toBeLessThan(0);
    expect(Math.abs(next?.vx ?? 0)).toBeLessThan(6);
    expect(next?.x).toBe(TABLE_WIDTH - BALL_RADIUS);
    const top = ball(2, "p2", "p2", 0, { y: BALL_RADIUS + 1, vx: 0, vy: -5 });
    expect(wait(table([top]), 1).balls[0]?.vy).toBeGreaterThan(0);
  });

  it("lets balls cross the centre line freely", () => {
    const moving = ball(1, "p1", "p1", 0, { y: CENTRE_Y + 10, vx: 0, vy: -8 });
    const next = wait(table([moving]), 3).balls[0];
    expect(halfOfY(next?.y ?? 0)).toBe("p2");
  });

  it("removes an uneaten ball after 8 seconds", () => {
    let state = table([ball(1, "p1", "p1", 0, { age: BALL_LIFE_TICKS - 2 })]);
    state = wait(state, 1);
    expect(state.balls).toHaveLength(1);
    state = wait(state, 1);
    expect(state.balls).toHaveLength(0);
  });
});

describe("70 gobble gators: eating", () => {
  it("shoots the neck out in 8 steps, eats on arrival and pulls back in 8 more", () => {
    let state = tap(table([ball(1, "p1", "p1")]), "p1", 1);
    expect(core.view(state, "p1").necks.p1).toEqual({ phase: "out", cooldown: NECK_TICKS });
    expect(state.balls[0]?.claimed).toBe("p1");
    state = wait(state, NECK_OUT_TICKS - 1);
    expect(state.scores.p1).toBe(0);
    expect(state.balls).toHaveLength(1);
    state = wait(state, 1);
    expect(state.scores.p1).toBe(2);
    expect(state.balls).toHaveLength(0);
    expect(core.view(state, "p1").necks.p1.phase).toBe("back");
    state = wait(state, NECK_TICKS - NECK_OUT_TICKS);
    expect(core.view(state, "p1").necks.p1).toEqual({ phase: "idle", cooldown: 0 });
  });

  it("scores +2 for the seat's own colour and takes 1 for the rival's, never below zero", () => {
    let state = table([
      ball(1, "p2", "p1", -80),
      ball(2, "p1", "p1", 0),
      ball(3, "p1", "p2", 0),
      ball(4, "p2", "p2", 0),
    ]);
    state = wait(tap(state, "p1", 1), NECK_TICKS);
    expect(state.scores.p1).toBe(0);
    state = wait(tap(state, "p1", 2), NECK_TICKS);
    expect(state.scores.p1).toBe(2);
    state = wait(tap(state, "p2", 3), NECK_TICKS);
    expect(state.scores.p2).toBe(0);
    state = wait(tap(state, "p2", 4), NECK_TICKS);
    expect(state.scores.p2).toBe(2);
    state = wait(tap({ ...state, balls: [ball(5, "p2", "p1")] }, "p1", 5), NECK_TICKS);
    expect(state.scores.p1).toBe(1);
  });

  it("holds a claimed ball still and keeps it from expiring until the neck arrives", () => {
    let state = table([ball(1, "p1", "p1", 0, { vx: 5, vy: 0, age: BALL_LIFE_TICKS - 1 })]);
    state = tap(state, "p1", 1);
    expect(state.balls[0]).toMatchObject({ vx: 0, vy: 0 });
    state = wait(state, NECK_OUT_TICKS - 1);
    expect(state.balls).toHaveLength(1);
    state = wait(state, 1);
    expect(state.scores.p1).toBe(2);
  });

  it("ignores a second tap while the neck is out and back, and allows it once home", () => {
    let state = table([ball(1, "p1", "p1"), ball(2, "p1", "p1", 60)]);
    state = tap(state, "p1", 1);
    expect(core.isLegal(state, "p1", { type: "tap", ball: 2 })).toBe(false);
    state = wait(state, NECK_TICKS - 1);
    expect(core.isLegal(state, "p1", { type: "tap", ball: 2 })).toBe(false);
    state = wait(state, 1);
    expect(core.isLegal(state, "p1", { type: "tap", ball: 2 })).toBe(true);
    // the other seat's neck is free the whole time
    const other = tap(table([ball(1, "p1", "p1"), ball(2, "p2", "p2")]), "p1", 1);
    expect(core.isLegal(other, "p2", { type: "tap", ball: 2 })).toBe(true);
  });

  it("does nothing, with no penalty, for a tap on empty water", () => {
    const state = table([ball(1, "p1", "p1")]);
    expect(core.isLegal(state, "p1", { type: "tap", ball: null })).toBe(true);
    expect(tap(state, "p1", null)).toEqual(state);
  });

  it("flashes the value for half a second", () => {
    let state = wait(tap(table([ball(1, "p2", "p1")]), "p1", 1), NECK_OUT_TICKS);
    expect(state.flashes.p1).toMatchObject({ value: -1, age: 0 });
    state = wait(state, FLASH_TICKS - 1);
    expect(state.flashes.p1).not.toBeNull();
    state = wait(state, 1);
    expect(state.flashes.p1).toBeNull();
  });

  it("wins at 50 points and freezes the pool", () => {
    let state: GatorState = {
      ...table([ball(1, "p1", "p1"), ball(2, "p2", "p2", 0)]),
      scores: { p1: 48, p2: 40 },
    };
    state = wait(tap(state, "p1", 1), NECK_OUT_TICKS);
    expect(state.scores.p1).toBe(50);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.actor(state)).toBeNull();
    expect(core.isLegal(state, "p2", { type: "tap", ball: 2 })).toBe(false);
    expect(wait(state, 5)).toEqual(state);
  });

  it("does not end the round at 49", () => {
    const state = wait(
      tap({ ...table([ball(1, "p2", "p2")]), scores: { p1: 0, p2: 47 } }, "p2", 1),
      NECK_OUT_TICKS,
    );
    expect(state.scores.p2).toBe(49);
    expect(core.outcome(state)).toBeNull();
  });

  it("gives a same-step finish to seat 1", () => {
    let state: GatorState = {
      ...table([ball(1, "p1", "p1"), ball(2, "p2", "p2")]),
      scores: { p1: 48, p2: 48 },
    };
    state = tap(tap(state, "p1", 1), "p2", 2);
    state = wait(state, NECK_OUT_TICKS);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(state.scores.p2).toBe(48);
  });

  it("has no draw: a round is a win or nothing", () => {
    expect(core.outcome({ ...table([]), scores: { p1: 49, p2: 49 } })).toBeNull();
  });
});

describe("70 gobble gators: illegal input", () => {
  const state = table([
    ball(1, "p1", "p1"),
    ball(2, "p2", "p2"),
    ball(3, "p1", "p1", 60, { claimed: "p1" }),
  ]);
  const legal = (seat: "p1" | "p2", action: unknown): boolean =>
    core.isLegal(state, seat, action as GatorAction);

  it("refuses a ball in the rival half, an unknown ball, a claimed ball and a bad id", () => {
    expect(legal("p1", { type: "tap", ball: 2 })).toBe(false);
    expect(legal("p2", { type: "tap", ball: 1 })).toBe(false);
    expect(legal("p1", { type: "tap", ball: 99 })).toBe(false);
    expect(legal("p1", { type: "tap", ball: 3 })).toBe(false);
    expect(legal("p1", { type: "tap", ball: 1.5 })).toBe(false);
    expect(legal("p1", { type: "tap", ball: "1" })).toBe(false);
    expect(legal("p1", { type: "tap" })).toBe(false);
  });

  it("refuses an unknown action and an unknown seat", () => {
    expect(legal("p1", { type: "throw" })).toBe(false);
    expect(legal("p1", null)).toBe(false);
    expect(legal("p3" as "p1", { type: "tap", ball: 1 })).toBe(false);
  });

  it("throws a clear error when apply is given an illegal tap", () => {
    expect(() => tap(state, "p1", 2)).toThrow(/70-gobble-gators: p1 cannot tap/);
  });

  it("does not change the state it was given", () => {
    const before = JSON.stringify(state);
    tap(state, "p1", 1);
    wait(state, 10);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("70 gobble gators: legal actions and views", () => {
  it("lists empty-water taps and the free balls in the seat's half", () => {
    const state = table([
      ball(1, "p1", "p1"),
      ball(2, "p2", "p2"),
      ball(3, "p2", "p1", 40, { claimed: "p1" }),
    ]);
    expect(core.legalActions?.(state, "p1")).toEqual([
      { type: "tap", ball: null },
      { type: "tap", ball: 1 },
    ]);
    expect(core.legalActions?.(tap(state, "p2", 2), "p2")).toEqual([]);
  });

  it("shows the table in the seat's frame: seat 2 sees it turned half a turn", () => {
    const state = table([ball(1, "p1", "p1", 50), ball(2, "p2", "p2", -30)]);
    const p1 = core.view(state, "p1");
    const p2 = core.view(state, "p2");
    expect(p1.balls[0]).toMatchObject({ id: 1, mine: true, inMyHalf: true, x: 230, y: 440 });
    expect(p2.balls[0]).toMatchObject({ id: 1, mine: false, inMyHalf: false, x: 130, y: 200 });
    expect(p2.balls[1]).toMatchObject({ id: 2, mine: true, inMyHalf: true });
    expect(p2.balls[1]?.y).toBeGreaterThan(CENTRE_Y);
    expect(toSeatFrame("p2", { x: 100, y: 100 })).toEqual({ x: 260, y: 540 });
    expect(toSeatFrame("p1", { x: 100, y: 100 })).toEqual({ x: 100, y: 100 });
  });

  it("marks rolling and claimed balls and puts a flash in the seat's frame", () => {
    const state = table([ball(1, "p1", "p1", 0, { vx: 3 }), ball(2, "p1", "p1", 70)]);
    const view = core.view(tap(state, "p1", 2), "p1");
    expect(view.balls[0]).toMatchObject({ moving: true, claimed: false });
    expect(view.balls[1]).toMatchObject({ moving: false, claimed: true });
    const eaten = core.view(wait(tap(table([ball(1, "p1", "p2")]), "p2", 1), NECK_OUT_TICKS), "p2");
    expect(eaten.flashes.p2).toMatchObject({ value: -1, x: 180, y: 440 });
    expect(eaten.flashes.p1).toBeNull();
  });

  it("reports the standing through score()", () => {
    expect(core.score?.({ ...table([]), scores: { p1: 6, p2: 9 } })).toEqual({ p1: 6, p2: 9 });
  });
});

describe("70 gobble gators: a match through the runner", () => {
  it("is one round: the first seat to 50 wins the match", () => {
    const runner = createMatchRunner({ core, seed: 4, mode: "friend", makeRng });
    runner.begin();
    expect(runner.submit("p1", { type: "tap", ball: null })).toBe(false); // countdown
    let steps = 0;
    while (runner.state().match.phase !== "match-end" && steps < 400_000) {
      steps += 1;
      runner.tick();
      const game = runner.state().game;
      const target = game?.balls.find(
        (b) => b.colour === "p1" && core.isLegal(game, "p1", { type: "tap", ball: b.id }),
      );
      if (target) runner.submit("p1", { type: "tap", ball: target.id });
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.winner).toBe("p1");
    expect(match.round).toBe(1);
  });

  it("gives the same log for the same seed and inputs", () => {
    const play = () => {
      const runner = createMatchRunner({ core, seed: 9, mode: "friend", makeRng });
      runner.begin();
      for (let i = 0; i < 3000; i += 1) {
        runner.tick();
        const game = runner.state().game;
        const first = game?.balls[0];
        if (game && first && i % 7 === 0) {
          runner.submit("p1", { type: "tap", ball: first.id });
          runner.submit("p2", { type: "tap", ball: first.id });
        }
      }
      return runner.log();
    };
    const a = play();
    expect(a.length).toBeGreaterThan(5);
    expect(play()).toEqual(a);
  });

  it("needs no rng to apply a tap", () => {
    expect(tap(table([ball(1, "p1", "p1")]), "p1", 1).necks.p1).toEqual({ ball: 1, age: 0 });
    expect(context.rng).toBeDefined();
  });
});
