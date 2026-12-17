import { describe, expect, it } from "vitest";
import {
  AIM_TICKS,
  BEAT_TICKS,
  DISCS_PER_SEAT,
  FLICK_SPEED,
  MAX_PULL,
  PITCH_H,
  PITCH_W,
  SLIDE_TICKS,
} from "./constants";
import { act, flick, fresh, parked, piece, step, until, withLayout } from "./helpers.testkit";
import { core, metadata, powerOf } from "./index";
import { goalOf, kickoffLayout, settle, simulate } from "./pitch";
import type { FlickState } from "./types";

const aimed = (state: FlickState): FlickState => parked(state);

/** A slide in progress with the ball already moving. */
const sliding = (state: FlickState, ball = piece(50, 12, 0, -200)): FlickState => ({
  ...withLayout(parked(state), { ball }),
  phase: "slide",
  phaseTicks: 0,
});

describe("27 flick soccer: set-up", () => {
  it("has the catalog metadata and the core id", () => {
    expect(metadata).toEqual({
      id: 27,
      slug: "flick-soccer",
      name: "Flick Soccer",
      arch: "AS",
      minTouchPoints: 2,
      hasBot: true,
    });
    expect(core.id).toBe("27-flick-soccer");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
  });

  it("starts with five discs a side, the ball on the spot and the first seat to flick", () => {
    const state = fresh(1, "p2");
    expect(state.turn).toBe("p2");
    expect(state.phase).toBe("aim");
    expect(state.layout.low).toHaveLength(DISCS_PER_SEAT);
    expect(state.layout.high).toHaveLength(DISCS_PER_SEAT);
    expect(state.layout.ball).toEqual({ x: 50, y: 90, vx: 0, vy: 0 });
    expect(core.actor(state)).toBe("p2");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });

  it("mirrors the kick-off layout by a half turn and keeps every piece on the pitch, apart", () => {
    const { low, high } = kickoffLayout();
    low.forEach((p, i) => {
      expect(high[i]?.x).toBe(PITCH_W - p.x);
      expect(high[i]?.y).toBe(PITCH_H - p.y);
    });
    const all = [...low, ...high];
    for (const [i, a] of all.entries()) {
      for (const b of all.slice(i + 1))
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(12);
    }
    const near = low.map((p) => Math.hypot(p.x - 50, p.y - 90));
    expect(near.filter((d) => d >= 22 && d <= 34.5)).toHaveLength(3);
    expect(low.map((p) => PITCH_H - p.y)).toEqual(expect.arrayContaining([14, 40]));
  });
});

describe("27 flick soccer: inputs", () => {
  it("accepts an aim, release and cancel from the seat to move in its aim phase", () => {
    const state = aimed(fresh());
    expect(core.isLegal(state, "p1", { type: "aim", disc: 0, dx: 0, dy: 20 })).toBe(true);
    expect(core.isLegal(state, "p1", { type: "release" })).toBe(true);
    expect(core.isLegal(state, "p1", { type: "cancel" })).toBe(true);
  });

  it("refuses the other seat, bad discs, bad numbers and unknown actions", () => {
    const state = aimed(fresh());
    const bad = (action: unknown, seat: "p1" | "p2" = "p1") =>
      core.isLegal(state, seat, action as never);
    expect(bad({ type: "aim", disc: 0, dx: 0, dy: 20 }, "p2")).toBe(false);
    expect(bad({ type: "release" }, "p2")).toBe(false);
    expect(bad({ type: "aim", disc: 5, dx: 0, dy: 20 })).toBe(false);
    expect(bad({ type: "aim", disc: -1, dx: 0, dy: 20 })).toBe(false);
    expect(bad({ type: "aim", disc: 1.5, dx: 0, dy: 20 })).toBe(false);
    expect(bad({ type: "aim", disc: 0, dx: Number.NaN, dy: 20 })).toBe(false);
    expect(bad({ type: "aim", disc: 0, dx: 0, dy: Number.POSITIVE_INFINITY })).toBe(false);
    expect(bad({ type: "aim", disc: 0, dx: "3", dy: 1 })).toBe(false);
    expect(bad({ type: "kick" })).toBe(false);
    expect(bad(null)).toBe(false);
    expect(bad("release")).toBe(false);
  });

  it("refuses everything while the pieces slide or the match is decided", () => {
    const sliding1 = sliding(fresh());
    expect(core.actor(sliding1)).toBeNull();
    expect(core.isLegal(sliding1, "p1", { type: "release" })).toBe(false);
    const over = { ...fresh(), phase: "over" as const, winner: "p1" as const };
    expect(core.actor(over)).toBeNull();
    expect(core.isLegal(over, "p1", { type: "release" })).toBe(false);
    expect(() => act(over, "p1", { type: "release" })).toThrow(/cannot send release/);
  });

  it("throws on an illegal apply with the action named", () => {
    expect(() => act(fresh(), "p2", { type: "cancel" })).toThrow(/p2 cannot send cancel/);
  });

  it("holds a pull clamped to full power and drops it on cancel or a short release", () => {
    let state = act(aimed(fresh()), "p1", { type: "aim", disc: 2, dx: 300, dy: 400 });
    expect(state.pull?.disc).toBe(2);
    expect(Math.hypot(state.pull?.dx ?? 0, state.pull?.dy ?? 0)).toBeCloseTo(MAX_PULL, 6);
    expect(powerOf(300, 400)).toBe(1);
    expect(powerOf(0, 20)).toBeCloseTo(0.5, 6);
    state = act(state, "p1", { type: "cancel" });
    expect(state.pull).toBeNull();
    state = act(state, "p1", { type: "aim", disc: 0, dx: 3, dy: 4 });
    const short = act(state, "p1", { type: "release" });
    expect(short.pull).toBeNull();
    expect(short.phase).toBe("aim");
    expect(short.flicks).toEqual({ p1: 0, p2: 0 });
    expect(act(aimed(fresh()), "p1", { type: "release" }).phase).toBe("aim");
  });
});

describe("27 flick soccer: the flick", () => {
  it("launches the disc opposite to the pull at 240 x power units per second", () => {
    const state = flick(aimed(fresh()), 0, 0, 20);
    expect(state.phase).toBe("slide");
    expect(state.flicks).toEqual({ p1: 1, p2: 0 });
    expect(state.lastFlick).toEqual({ seat: "p1", disc: 0, power: 0.5 });
    const disc = state.layout.low[0];
    expect(disc?.vx).toBeCloseTo(0, 6);
    expect(disc?.vy).toBeCloseTo(-FLICK_SPEED * 0.5, 6);
    expect(state.pull).toBeNull();
    expect(core.actor(state)).toBeNull();
  });

  it("turns the pull for seat 2: the same pull flies toward seat 1's goal", () => {
    const state = flick(aimed(fresh(1, "p2")), 3, 0, 40);
    const disc = state.layout.high[3];
    expect(disc?.vy).toBeCloseTo(FLICK_SPEED, 6);
    expect(disc?.vx).toBeCloseTo(0, 6);
    expect(state.flicks).toEqual({ p1: 0, p2: 1 });
  });

  it("slides to rest, then hands the turn over after a beat", () => {
    let state = flick(aimed(fresh()), 0, 0, 20);
    state = until(state, "beat");
    expect(state.phase).toBe("beat");
    expect(state.layout.low.every((p) => p.vx === 0 && p.vy === 0)).toBe(true);
    const moved = state.layout.low[0];
    expect(moved?.y).toBeLessThan(150);
    state = step(state, BEAT_TICKS);
    expect(state.phase).toBe("aim");
    expect(state.turn).toBe("p2");
    expect(state.phaseTicks).toBe(0);
  });

  it("bounces a piece off the walls and never lets it leave the pitch", () => {
    let state = flick(aimed(fresh()), 0, -30, 30);
    const seen: number[] = [];
    for (let i = 0; i < 600 && state.phase === "slide"; i += 1) {
      state = step(state);
      for (const p of [...state.layout.low, ...state.layout.high, state.layout.ball]) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThanOrEqual(PITCH_W);
        seen.push(p.x);
      }
    }
    expect(state.phase).not.toBe("slide");
  });

  it("stops everything after 7 s of sliding", () => {
    const state: FlickState = {
      ...withLayout(parked(fresh()), { ball: piece(50, 90, 0, 40) }),
      phase: "slide",
      phaseTicks: SLIDE_TICKS - 1,
    };
    const next = step(state);
    expect(next.phase).toBe("beat");
    expect(next.layout.ball.vy).toBe(0);
  });

  it("hits the ball: a disc flicked at the ball sends it away", () => {
    const state = flick(fresh(), 0, 0, 40);
    const done = until(state, "beat");
    expect(done.layout.ball.y).toBeLessThan(90);
  });
});

describe("27 flick soccer: goals", () => {
  it("scores for the seat whose rival's goal the ball enters, and keeps the turn rule", () => {
    const state = until(sliding(fresh()), "beat");
    expect(state.goals).toEqual({ p1: 1, p2: 0 });
    expect(state.scored).toBe("p1");
    expect(core.outcome(state)).toBeNull();
    const next = step(state, BEAT_TICKS);
    expect(next.phase).toBe("aim");
    expect(next.scored).toBeNull();
    expect(next.layout).toEqual(kickoffLayout());
    expect(next.turn).toBe("p2");
  });

  it("counts a ball hit into its own goal for the rival", () => {
    const state = until(sliding(fresh(), piece(50, 168, 0, 200)), "beat");
    expect(state.goals).toEqual({ p1: 0, p2: 1 });
    expect(state.scored).toBe("p2");
  });

  it("scores when a fast ball would rebound off the net back wall in one step", () => {
    const state = until(sliding(fresh(), piece(50, 177, 0, 300)), "beat");
    expect(state.goals.p2).toBe(1);
  });

  it("does not score a ball that only touches a post or is beside the mouth", () => {
    expect(goalOf(piece(20, 190))).toBeNull();
    expect(goalOf(piece(50, 150))).toBeNull();
    expect(goalOf(piece(50, 183.5))).toBe("low");
    expect(goalOf(piece(50, -3.5))).toBe("high");
    const post = until(sliding(fresh(), piece(25, 20, 0, -150)), "beat");
    expect(post.goals).toEqual({ p1: 0, p2: 0 });
  });

  it("ends the match at the third goal with that seat the winner", () => {
    const base = sliding(fresh());
    const state = step({ ...base, goals: { p1: 2, p2: 1 } }, 40);
    expect(state.phase).toBe("over");
    expect(state.winner).toBe("p1");
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.view(state, "p2").winner).toBe("p1");
    expect(step(state, 5)).toBe(state);
  });

  it("ends in sudden death at the first goal of the extra flicks", () => {
    const base = { ...sliding(fresh()), flicks: { p1: 12, p2: 12 }, goals: { p1: 1, p2: 1 } };
    const launched = flick({ ...base, phase: "aim" as const }, 0, 0, 20);
    expect(launched.extra).toBe(true);
    const state = step({ ...base, extra: true }, 40);
    expect(state.winner).toBe("p1");
    expect(state.goals).toEqual({ p1: 2, p2: 1 });
  });

  it("nudges a disc that rests in a goal mouth back onto the pitch", () => {
    const layout = settle({
      low: [piece(50, 183, 0, 4), piece(10, 100)],
      high: [piece(50, -2), piece(60, 50, 3, 3)],
      ball: piece(40, 40, 1, 1),
    });
    expect(layout.low[0]).toEqual({ x: 50, y: 172, vx: 0, vy: 0 });
    expect(layout.high[0]).toEqual({ x: 50, y: 8, vx: 0, vy: 0 });
    expect(layout.low[1]).toEqual({ x: 10, y: 100, vx: 0, vy: 0 });
    expect(layout.high[1]?.vx).toBe(0);
    expect(layout.ball.vy).toBe(0);
  });

  it("lets a disc slide into the net pocket, which stops it at the back wall", () => {
    let state: FlickState = {
      ...withLayout(parked(fresh()), {
        low: [
          piece(50, 170, 0, 200),
          piece(10, 100),
          piece(25, 100),
          piece(75, 100),
          piece(90, 100),
        ],
        ball: piece(20, 40),
      }),
      phase: "slide",
      phaseTicks: 0,
    };
    let deepest = 0;
    for (let i = 0; i < 12; i += 1) {
      state = step(state);
      deepest = Math.max(deepest, state.layout.low[0]?.y ?? 0);
    }
    expect(deepest).toBeGreaterThan(PITCH_H);
    expect(deepest).toBeLessThanOrEqual(PITCH_H + 2);
    expect(state.goals).toEqual({ p1: 0, p2: 0 });
  });
});

describe("27 flick soccer: the aim clock and the flick cap", () => {
  it("launches a held pull when the 10 s run out", () => {
    let state = act(aimed(fresh()), "p1", { type: "aim", disc: 0, dx: 0, dy: 30 });
    state = step(state, AIM_TICKS);
    expect(state.phase).toBe("slide");
    expect(state.flicks.p1).toBe(1);
  });

  it("skips the turn, and counts it, when no pull is in place", () => {
    const state = step(aimed(fresh()), AIM_TICKS);
    expect(state.phase).toBe("beat");
    expect(state.flicks).toEqual({ p1: 1, p2: 0 });
    expect(step(state, BEAT_TICKS).turn).toBe("p2");
    expect(core.view(fresh(), "p1").aimLeft).toBe(AIM_TICKS);
    expect(core.view(state, "p1").aimLeft).toBe(0);
  });

  it("gives the win to the leader after 12 flicks each", () => {
    const state: FlickState = {
      ...aimed(fresh()),
      phase: "beat",
      phaseTicks: BEAT_TICKS - 1,
      flicks: { p1: 12, p2: 12 },
      goals: { p1: 2, p2: 1 },
    };
    const next = step(state);
    expect(next.phase).toBe("over");
    expect(next.winner).toBe("p1");
  });

  it("plays on in sudden death when level, and draws after 4 more flicks each", () => {
    const level: FlickState = {
      ...aimed(fresh()),
      phase: "beat",
      phaseTicks: BEAT_TICKS - 1,
      flicks: { p1: 12, p2: 12 },
      goals: { p1: 1, p2: 1 },
    };
    const extra = step(level);
    expect(extra.phase).toBe("aim");
    expect(extra.winner).toBeNull();
    const last = step({ ...level, flicks: { p1: 16, p2: 16 } });
    expect(last.phase).toBe("over");
    expect(last.winner).toBe("draw");
    expect(core.outcome(last)).toEqual({ winner: "draw" });
    const midway = step({ ...level, flicks: { p1: 13, p2: 12 } });
    expect(midway.phase).toBe("aim");
  });
});

describe("27 flick soccer: view", () => {
  it("shows seat 2 the pitch turned half a turn, with its own discs at the bottom", () => {
    const state = aimed(fresh(1, "p2"));
    const p2 = core.view(state, "p2");
    expect(p2.you).toBe("p2");
    expect(p2.myTurn).toBe(true);
    expect(p2.me[0]).toMatchObject({ x: 20, y: 170 });
    expect(p2.rival[0]).toMatchObject({ x: 80, y: 10 });
    const p1 = core.view(state, "p1");
    expect(p1.myTurn).toBe(false);
    expect(p1.me[0]).toMatchObject({ x: 20, y: 170 });
    expect(p1.rival[0]).toMatchObject({ x: 80, y: 10 });
  });

  it("shows the held pull only to the seat that holds it", () => {
    const state = act(aimed(fresh()), "p1", { type: "aim", disc: 1, dx: 5, dy: 25 });
    expect(core.view(state, "p1").pull).toEqual({ disc: 1, dx: 5, dy: 25 });
    expect(core.view(state, "p2").pull).toBeNull();
    expect(core.view(state, "p1").over).toBe(false);
  });
});

describe("27 flick soccer: determinism", () => {
  it("replays the same flicks into the same state", () => {
    const play = () => {
      let state = fresh(7);
      for (let turn = 0; turn < 6; turn += 1) {
        state = flick(state, turn % DISCS_PER_SEAT, (turn - 2) * 6, 25);
        state = step(until(state, "beat"), BEAT_TICKS);
      }
      return state;
    };
    expect(play()).toEqual(play());
  });

  it("simulates a flick the same way every time", () => {
    const rng = { next: () => 0.5 } as never;
    const start = flick(aimed(fresh()), 0, 0, 30).layout;
    expect(simulate(start, 300, rng)).toEqual(simulate(start, 300, rng));
    expect(simulate(start, 5, rng).ticks).toBe(5);
  });
});
