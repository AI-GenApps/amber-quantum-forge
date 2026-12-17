import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import {
  BACK_ZONE,
  GUARD_STEPS,
  HOME_X,
  HOME_Y,
  MAX_BALL_SPEED,
  MIN_BALL_SPEED,
  NET_Y,
  PAUSE_STEPS,
  RACKET_RADIUS,
  RACKET_SPEED,
  STUCK_STEPS,
  TABLE_LENGTH,
  TABLE_WIDTH,
  TARGET_POINTS,
} from "./constants";
import { clampRacket, core as tableTennisCore, meta as tableTennisMeta } from "./index";
import { freshState, input, makeRng, rally, served, step } from "./test-helpers";
import type { TennisState } from "./types";

const core = tableTennisCore;
const speedOf = (b: { vx: number; vy: number }): number => Math.hypot(b.vx, b.vy);

describe("102 Table Tennis setup", () => {
  it("describes itself", () => {
    expect(core.id).toBe(`${tableTennisMeta.id}-${tableTennisMeta.slug}`);
    expect(tableTennisMeta).toMatchObject({ arch: "RP", minTouchPoints: 2, hasBot: true });
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
    expect(core.step).toBeDefined();
  });

  it("starts in a one second pause with both rackets at home in their own halves", () => {
    const state = freshState();
    expect(state.phase).toBe("pause");
    expect(state.pauseLeft).toBe(PAUSE_STEPS);
    expect(state.ball).toBeNull();
    expect(state.rackets.p1).toMatchObject({ x: HOME_X, y: HOME_Y });
    expect(state.rackets.p2).toMatchObject({ x: TABLE_WIDTH - HOME_X, y: TABLE_LENGTH - HOME_Y });
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(state.points).toEqual({ p1: 0, p2: 0 });
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });

  it("serves after the pause: ball in front of the server's racket, 70 units a second, toward the rival", () => {
    const one = served(3, "p1");
    expect(one.phase).toBe("rally");
    expect(one.ball && speedOf(one.ball)).toBeCloseTo(70);
    expect(one.ball?.vy).toBeLessThan(0);
    expect(one.ball?.y).toBeGreaterThan(NET_Y);
    expect(one.ball?.spin).toBe(0);
    expect(one.canHit).toEqual({ p1: false, p2: true });
    expect(one.lastHitter).toBe("p1");
    expect(one.events).toContain("serve");
    const two = served(3, "p2");
    expect(two.ball?.vy).toBeGreaterThan(0);
    expect(two.ball?.y).toBeLessThan(NET_Y);
    expect(two.canHit).toEqual({ p1: true, p2: false });
  });

  it("serves at an angle within 15 degrees of straight, seeded", () => {
    const angles = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => {
      const ball = served(seed).ball;
      return Math.abs(Math.atan2(ball?.vx ?? 9, -(ball?.vy ?? 0))) * (180 / Math.PI);
    });
    for (const angle of angles) expect(angle).toBeLessThanOrEqual(15.0001);
    expect(new Set(angles.map((a) => a.toFixed(2))).size).toBeGreaterThan(4);
    expect(JSON.stringify(served(5))).toBe(JSON.stringify(served(5)));
  });

  it("puts a serve in the server's half even when the racket stands at the net", () => {
    let state = input(freshState(), "p1", { type: "move", x: 50, y: 0 });
    state = step(state, PAUSE_STEPS);
    expect(state.rackets.p1.y).toBeCloseTo(NET_Y + RACKET_RADIUS, 0);
    expect(state.phase).toBe("rally");
    expect(state.ball?.y).toBeGreaterThan(NET_Y);
  });
});

describe("102 Table Tennis rackets", () => {
  it("clamps a finger to the seat's half, the back zone and the sides, so it never crosses the net", () => {
    expect(clampRacket("p1", { x: -50, y: 0 })).toEqual({ x: 0, y: NET_Y + RACKET_RADIUS });
    expect(clampRacket("p1", { x: 500, y: 900 })).toEqual({
      x: TABLE_WIDTH,
      y: TABLE_LENGTH + BACK_ZONE - RACKET_RADIUS,
    });
    expect(clampRacket("p2", { x: 50, y: 190 })).toEqual({ x: 50, y: NET_Y - RACKET_RADIUS });
    expect(clampRacket("p2", { x: 50, y: -90 })).toEqual({
      x: 50,
      y: RACKET_RADIUS - BACK_ZONE,
    });
  });

  it("follows the finger at no more than 170 units a second and reports its velocity", () => {
    let state = input(freshState(), "p1", { type: "move", x: 100, y: HOME_Y });
    state = step(state);
    expect(state.rackets.p1.x - HOME_X).toBeCloseTo(RACKET_SPEED / 60);
    expect(state.rackets.p1.vx).toBeCloseTo(RACKET_SPEED);
    expect(state.rackets.p1.held).toBe(true);
    state = step(state, 60);
    expect(state.rackets.p1.x).toBeCloseTo(100);
    expect(state.rackets.p1.vx).toBeCloseTo(0);
  });

  it("stops where it is when the finger lifts", () => {
    let state = input(freshState(), "p1", { type: "move", x: 100, y: HOME_Y });
    state = step(state, 5);
    const at = state.rackets.p1.x;
    state = input(state, "p1", { type: "release" });
    expect(state.rackets.p1.held).toBe(false);
    state = step(state, 20);
    expect(state.rackets.p1.x).toBeCloseTo(at + 0, 0);
    expect(state.rackets.p1.vx).toBe(0);
  });

  it("reads seat 2's finger in its own frame, so pushing up goes toward the net for both", () => {
    let state = input(freshState(), "p2", { type: "move", x: 10, y: 80 });
    state = step(state, 120);
    expect(state.rackets.p2.x).toBeCloseTo(TABLE_WIDTH - 10);
    expect(state.rackets.p2.y).toBeCloseTo(NET_Y - RACKET_RADIUS);
    const view = core.view(state, "p2");
    expect(view.own.x).toBeCloseTo(10);
    expect(view.own.y).toBeCloseTo(TABLE_LENGTH - (NET_Y - RACKET_RADIUS));
    expect(view.own.held).toBe(true);
  });
});

describe("102 Table Tennis hits", () => {
  const racketAt = (state: TennisState, x: number, y: number): TennisState => ({
    ...state,
    rackets: {
      ...state.rackets,
      p1: { ...state.rackets.p1, x, y, tx: x, ty: y },
    },
  });

  it("sends the ball away along the line from the racket's centre through the ball", () => {
    const state = racketAt(
      rally(
        { x: 50, y: 118, vx: 0, vy: 100 },
        { canHit: { p1: true, p2: true }, lastHitter: "p2" },
      ),
      50,
      132,
    );
    const hit = step(state, 3);
    expect(hit.lastHitter).toBe("p1");
    expect(hit.ball?.vy).toBeLessThan(0);
    expect(Math.abs(hit.ball?.vx ?? 1)).toBeLessThan(1);
    expect(speedOf(hit.ball ?? { vx: 0, vy: 0 })).toBeCloseTo(100, 0);
    expect(hit.canHit.p1).toBe(false);
    expect(hit.rallyHits).toBe(1);
    expect(hit.events).not.toContain("point");
  });

  it("leaves sideways when it touches the racket off centre", () => {
    const state = racketAt(
      rally(
        { x: 58, y: 120, vx: 0, vy: 100 },
        { canHit: { p1: true, p2: true }, lastHitter: "p2" },
      ),
      50,
      132,
    );
    const hit = step(state, 4);
    expect(hit.ball?.vx).toBeGreaterThan(20);
  });

  it("adds the racket's push to the speed and turns a sideways swing into spin", () => {
    const base = rally(
      { x: 50, y: 118, vx: 0, vy: 90 },
      { canHit: { p1: true, p2: true }, lastHitter: "p2" },
    );
    const still = step(racketAt(base, 50, 132), 3);
    let pushed = racketAt(base, 50, 140);
    pushed = input(pushed, "p1", { type: "move", x: 50, y: 85 });
    pushed = step(pushed, 3);
    expect(speedOf(pushed.ball ?? { vx: 0, vy: 0 })).toBeGreaterThan(
      speedOf(still.ball ?? { vx: 0, vy: 0 }) + 20,
    );
    expect(speedOf(pushed.ball ?? { vx: 0, vy: 0 })).toBeLessThanOrEqual(MAX_BALL_SPEED + 0.001);
    expect(still.ball?.spin).toBeCloseTo(0, 5);
    let swept = racketAt(base, 40, 132);
    swept = input(swept, "p1", { type: "move", x: 100, y: 132 });
    swept = step(swept, 6);
    expect(Math.abs(swept.ball?.spin ?? 0)).toBeGreaterThan(0.3);
    expect(Math.abs(swept.ball?.spin ?? 0)).toBeLessThanOrEqual(1);
  });

  it("never lets the ball leave slower than 70", () => {
    const slow = racketAt(
      rally({ x: 50, y: 118, vx: 0, vy: 10 }, { canHit: { p1: true, p2: true }, lastHitter: "p2" }),
      50,
      132,
    );
    const hit = step(slow, 40);
    expect(speedOf(hit.ball ?? { vx: 0, vy: 0 })).toBeGreaterThanOrEqual(MIN_BALL_SPEED - 0.001);
  });

  it("does not let a racket hit twice before the ball has crossed the net", () => {
    const state = racketAt(
      rally({ x: 50, y: 124, vx: 0, vy: 1 }, { canHit: { p1: false, p2: true }, lastHitter: "p1" }),
      50,
      132,
    );
    const later = step(state, 2);
    expect(later.rallyHits).toBe(0);
    expect(later.lastHitter).toBe("p1");
  });

  it("gives the lock back when the ball crosses the net line", () => {
    const state = rally(
      { x: 50, y: NET_Y + 0.5, vx: 0, vy: -70 },
      { canHit: { p1: false, p2: true }, lastHitter: "p1" },
    );
    const crossed = step(state, 1);
    expect(crossed.canHit).toEqual({ p1: true, p2: true });
    expect(crossed.events).toContain("net");
  });

  it("cannot be tunnelled through by a fast ball and a racket moving toward each other", () => {
    let state = racketAt(
      rally(
        { x: 50, y: 100, vx: 0, vy: 130 },
        { canHit: { p1: true, p2: true }, lastHitter: "p2" },
      ),
      50,
      140,
    );
    state = input(state, "p1", { type: "move", x: 50, y: 89 });
    const after = step(state, 8);
    expect(after.rallyHits).toBe(1);
  });

  it("speeds the ball by 5 per cent a hit once a rally passes 12 hits", () => {
    const base = rally(
      { x: 50, y: 118, vx: 0, vy: 90 },
      { canHit: { p1: true, p2: true }, lastHitter: "p2", rallyHits: 13 },
    );
    const quick = step(racketAt(base, 50, 132), 3);
    const plain = step(racketAt({ ...base, rallyHits: 3 }, 50, 132), 3);
    expect(speedOf(quick.ball ?? { vx: 0, vy: 0 })).toBeGreaterThan(
      speedOf(plain.ball ?? { vx: 0, vy: 0 }) * 1.04,
    );
  });
});

describe("102 Table Tennis points", () => {
  it("scores for seat 1 when the ball passes seat 2's end line, then pauses and serves", () => {
    const state = rally({ x: 50, y: 0.5, vx: 0, vy: -90 }, { lastHitter: "p1" });
    const scored = step(state);
    expect(scored.points).toEqual({ p1: 1, p2: 0 });
    expect(scored.phase).toBe("pause");
    expect(scored.ball).toBeNull();
    expect(scored.lastPoint).toBe("p1");
    expect(scored.events).toContain("point");
    expect(scored.server).toBe("p2");
    const next = step(scored, PAUSE_STEPS);
    expect(next.phase).toBe("rally");
    expect(next.ball?.vy).toBeGreaterThan(0);
  });

  it("scores for seat 2 when the ball passes seat 1's end line", () => {
    const scored = step(
      rally({ x: 50, y: TABLE_LENGTH - 0.5, vx: 0, vy: 90 }, { lastHitter: "p2" }),
    );
    expect(scored.points).toEqual({ p1: 0, p2: 1 });
    expect(scored.server).toBe("p2");
  });

  it("gives the point to the other seat when the last hitter sends it over a side line", () => {
    const left = step(rally({ x: 0.5, y: 100, vx: -90, vy: 0 }, { lastHitter: "p1" }));
    expect(left.points).toEqual({ p1: 0, p2: 1 });
    expect(left.events).toContain("out");
    const right = step(rally({ x: TABLE_WIDTH - 0.5, y: 40, vx: 90, vy: 0 }, { lastHitter: "p2" }));
    expect(right.points).toEqual({ p1: 1, p2: 0 });
  });

  it("alternates the serve every point", () => {
    let state = rally({ x: 50, y: 0.5, vx: 0, vy: -90 });
    const servers: string[] = [];
    for (let i = 0; i < 4; i += 1) {
      state = step(state);
      servers.push(state.server);
      state = {
        ...state,
        phase: "rally",
        ball: { x: 50, y: 0.5, vx: 0, vy: -90, spin: 0 },
        lastHitter: "p1",
      };
    }
    expect(servers).toEqual(["p2", "p1", "p2", "p1"]);
    expect(step(freshState(1, "p2")).server).toBe("p2");
  });

  it("scores for the other seat when the ball does not cross the net within 3 s of a hit", () => {
    const state = rally(
      { x: 50, y: 110, vx: 0, vy: 0 },
      { lastHitter: "p1", sinceHit: STUCK_STEPS - 1 },
    );
    const stuck = step(state);
    expect(stuck.points).toEqual({ p1: 0, p2: 1 });
    expect(stuck.events).toContain("stuck");
    expect(step(rally({ x: 50, y: 110 }, { lastHitter: "p1", sinceHit: 10 })).points).toEqual({
      p1: 0,
      p2: 0,
    });
  });

  it("curves a spun ball into the side line", () => {
    let state = rally({ x: 90, y: 100, vx: 0, vy: -80, spin: 1 }, { lastHitter: "p1" });
    state = step(state, 15);
    expect(state.ball?.x).toBeGreaterThan(90);
  });
});

describe("102 Table Tennis win and draw", () => {
  const nearlyWon = (seat: "p1" | "p2", mine = TARGET_POINTS - 1, other = 3): TennisState => ({
    ...rally(
      seat === "p1"
        ? { x: 50, y: 0.5, vx: 0, vy: -90 }
        : { x: 50, y: TABLE_LENGTH - 0.5, vx: 0, vy: 90 },
      { lastHitter: seat },
    ),
    points: seat === "p1" ? { p1: mine, p2: other } : { p1: other, p2: mine },
  });

  it("is won by the first seat to 7 points, with no win by two", () => {
    for (const seat of ["p1", "p2"] as const) {
      const won = step(nearlyWon(seat, 6, 6));
      expect(won.phase).toBe("over");
      expect(won.winner).toBe(seat);
      expect(core.outcome(won)).toEqual({ winner: seat });
      expect(core.actor(won)).toBeNull();
    }
    expect(step(nearlyWon("p1", 5, 6)).winner).toBeNull();
  });

  it("refuses inputs once the match is won, and stays frozen", () => {
    const won = step(nearlyWon("p1"));
    expect(core.isLegal(won, "p1", { type: "release" })).toBe(false);
    expect(() => input(won, "p1", { type: "release" })).toThrow(/refuse/);
    const later = step(won, 10);
    expect(later.points).toEqual(won.points);
    expect(later.tick).toBe(won.tick + 10);
    expect(later.winner).toBe("p1");
  });

  it("ends a stalled match after 150 s: the leader wins, level points are a drawn match", () => {
    const base = { ...freshState(), tick: GUARD_STEPS - 1 };
    const leader = step({ ...base, points: { p1: 2, p2: 5 } });
    expect(leader.winner).toBe("p2");
    expect(core.outcome(leader)).toEqual({ winner: "p2" });
    expect(step({ ...base, points: { p1: 4, p2: 3 } }).winner).toBe("p1");
    const level = step({ ...base, points: { p1: 3, p2: 3 } });
    expect(level.winner).toBe("draw");
    expect(core.outcome(level)).toEqual({ winner: "draw" });
  });
});

describe("102 Table Tennis illegal inputs", () => {
  it("refuses a move that is not a finite point and unknown inputs", () => {
    const state = freshState();
    expect(core.isLegal(state, "p1", { type: "move", x: Number.NaN, y: 100 })).toBe(false);
    expect(core.isLegal(state, "p2", { type: "move", x: 10, y: Number.POSITIVE_INFINITY })).toBe(
      false,
    );
    expect(core.isLegal(state, "p1", { type: "dive" } as never)).toBe(false);
    expect(core.isLegal(state, "p1", null as never)).toBe(false);
    expect(core.isLegal(state, "p3" as never, { type: "release" })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "move", x: 10, y: 10 })).toBe(true);
    expect(() => input(state, "p1", { type: "move", x: Number.NaN, y: 0 })).toThrow(/refuse/);
  });

  it("clamps an out-of-range move instead of refusing it", () => {
    const state = input(freshState(), "p1", { type: "move", x: 900, y: -900 });
    expect(state.rackets.p1.tx).toBe(TABLE_WIDTH);
    expect(state.rackets.p1.ty).toBe(NET_Y + RACKET_RADIUS);
  });

  it("does not change the state it is given", () => {
    const state = freshState();
    const before = JSON.stringify(state);
    input(state, "p1", { type: "move", x: 10, y: 120 });
    input(state, "p2", { type: "release" });
    step(state, 5);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("102 Table Tennis views and determinism", () => {
  it("shows each seat the table in its own frame: its end line at the bottom", () => {
    const state = rally({ x: 30, y: 20, vx: 10, vy: -50, spin: 0.3 }, { lastHitter: "p2" });
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect(one.ball).toEqual({ x: 30, y: 20, vx: 10, vy: -50, spin: 0.3 });
    expect(two.ball).toEqual({ x: 70, y: 140, vx: -10, vy: 50, spin: 0.3 });
    expect(two.own.y).toBeCloseTo(HOME_Y);
    expect(two.rival.y).toBeCloseTo(TABLE_LENGTH - HOME_Y);
    expect(one.targetPoints).toBe(7);
    expect(one.canHit).toBe(true);
    expect(two.lastHitter).toBe("p2");
    expect(core.view(freshState(), "p1").ball).toBeNull();
  });

  it("gives the same match for the same seed and inputs", () => {
    const play = (): string => {
      let state = freshState(9);
      for (let i = 0; i < 400; i += 1) {
        if (i % 25 === 0)
          state = input(state, "p1", { type: "move", x: (i * 7) % 100, y: 110 + (i % 40) });
        if (i % 40 === 0)
          state = input(state, "p2", { type: "move", x: (i * 3) % 100, y: 20 + (i % 30) });
        state = step(state, 1, 9);
      }
      return JSON.stringify(state);
    };
    expect(play()).toBe(play());
  });

  it("plays through the match runner and ends on points", () => {
    const runner = createMatchRunner({ core, seed: 4, mode: "friend", makeRng });
    runner.begin();
    let guard = 0;
    while (runner.state().match.phase !== "match-end" && guard < 40_000) {
      guard += 1;
      runner.tick();
    }
    const match = runner.state().match;
    expect(match.phase).toBe("match-end");
    expect(["p1", "p2"]).toContain(match.winner);
    expect(match.scores.p1 + match.scores.p2).toBe(1);
  });
});
