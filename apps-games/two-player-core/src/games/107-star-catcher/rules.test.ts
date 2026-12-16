import { describe, expect, it } from "vitest";
import {
  FIRST_STAR_AT,
  GUARD_STEPS,
  IMMUNE_STEPS,
  STAR_FADE,
  STAR_GAP,
  STUN_STEPS,
  TARGET_STARS,
} from "./constants";
import { comet, fresh, hole, makeRng, quiet, send, wait } from "./helpers.testkit";
import { core, meta as metadata } from "./index";
import { outcome, winnerOf } from "./rules";
import type { StarState } from "./types";

const withStar = (state: StarState, x: number, y: number, born = 0): StarState => ({
  ...state,
  star: { x, y, id: 1, born },
  nextId: 2,
});

describe("107 star catcher: set-up", () => {
  it("has the catalog metadata and the real-time contract", () => {
    expect(metadata).toEqual({
      id: 107,
      slug: "star-catcher",
      name: "Star Catcher",
      arch: "RP",
      minTouchPoints: 2,
      hasBot: true,
    });
    expect(core.id).toBe("107-star-catcher");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
  });

  it("starts both comets at rest at their start points with two holes and no star yet", () => {
    const state = fresh(4);
    expect(state.comets.p1).toMatchObject({ x: 50, y: 130, vx: 0, vy: 0, stun: 0, immune: 0 });
    expect(state.comets.p2).toMatchObject({ x: 50, y: 30 });
    expect(state.holes).toHaveLength(2);
    expect(state.star).toBeNull();
    expect(state.stars).toEqual({ p1: 0, p2: 0 });
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(fresh(4)).toEqual(fresh(4));
    expect(fresh(4).holes).not.toEqual(fresh(5).holes);
  });
});

describe("107 star catcher: inputs", () => {
  it("accepts a stick vector and a release", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", { type: "steer", x: 0.5, y: -1 })).toBe(true);
    expect(core.isLegal(state, "p2", { type: "release" })).toBe(true);
  });

  it("rejects a stick outside -1 to 1, a non-number, an unknown action and any input after the end", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", { type: "steer", x: 1.5, y: 0 })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "steer", x: 0, y: -2 })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "steer", x: Number.NaN, y: 0 })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "steer", x: 0, y: Number.POSITIVE_INFINITY })).toBe(
      false,
    );
    expect(core.isLegal(state, "p1", { type: "boost" } as never)).toBe(false);
    const over = { ...state, stars: { p1: TARGET_STARS, p2: 0 } };
    expect(core.isLegal(over, "p1", { type: "release" })).toBe(false);
    expect(core.actor(over)).toBeNull();
  });

  it("moves each seat's comet toward the far side of its half", () => {
    const moved = wait(
      send(send(quiet(), "p1", { type: "steer", x: 0, y: 1 }), "p2", { type: "steer", x: 0, y: 1 }),
      30,
    );
    expect(moved.comets.p1.y).toBeLessThan(130);
    expect(moved.comets.p2.y).toBeGreaterThan(30);
    expect(moved.comets.p1.x).toBeCloseTo(50, 6);
  });

  it("turns the top seat's right into the world's left", () => {
    const moved = wait(send(quiet(), "p2", { type: "steer", x: 1, y: 0 }), 30);
    expect(moved.comets.p2.x).toBeLessThan(50);
    const right = wait(send(quiet(), "p1", { type: "steer", x: 1, y: 0 }), 30);
    expect(right.comets.p1.x).toBeGreaterThan(50);
  });

  it("stops pushing on release", () => {
    let state = wait(send(quiet(), "p1", { type: "steer", x: 1, y: 0 }), 30);
    state = send(state, "p1", { type: "release" });
    expect(state.comets.p1.stick).toEqual({ x: 0, y: 0 });
    const later = wait(state, 40);
    expect(Math.abs(later.comets.p1.vx)).toBeLessThan(0.01);
  });

  it("does not change the state it is given", () => {
    const state = quiet();
    const frozen = structuredClone(state);
    send(state, "p1", { type: "steer", x: 1, y: 1 });
    wait(state, 5);
    expect(state).toEqual(frozen);
  });
});

describe("107 star catcher: stars", () => {
  it("shows the first star after 1 s, faded in and clear of the holes and comets", () => {
    const state = wait(fresh(2), FIRST_STAR_AT);
    expect(state.star).not.toBeNull();
    expect(state.events).toContain("spawn");
    expect(wait(fresh(2), FIRST_STAR_AT - 1).star).toBeNull();
  });

  it("cannot be taken during the 0.6 s fade-in, then goes to the first comet that touches it", () => {
    const base = withStar(quiet(), 50, 130, 0);
    expect(wait({ ...base, tick: 0 }, STAR_FADE - 2).stars).toEqual({ p1: 0, p2: 0 });
    const taken = wait({ ...base, tick: STAR_FADE - 1 }, 1);
    expect(taken.stars).toEqual({ p1: 1, p2: 0 });
    expect(taken.star).toBeNull();
    expect(taken.nextStarAt).toBe(STAR_FADE + STAR_GAP);
    expect(taken.events).toContain("star");
    expect(taken.lastStar).toEqual({ x: 50, y: 130 });
  });

  it("gives a star both touch to the closer comet", () => {
    const state = quiet({
      comets: { p1: comet({ x: 50, y: 82 }), p2: comet({ x: 50, y: 79.5 }) },
    });
    const next = wait(withStar({ ...state, tick: STAR_FADE }, 50, 80, 0), 1);
    expect(next.stars).toEqual({ p1: 0, p2: 1 });
    const other = quiet({ comets: { p1: comet({ x: 50, y: 82 }), p2: comet({ x: 50, y: 70 }) } });
    expect(wait(withStar({ ...other, tick: STAR_FADE }, 50, 79, 0), 1).stars).toEqual({
      p1: 1,
      p2: 0,
    });
  });

  it("breaks an exact tie for the seat with fewer stars, then seat 1", () => {
    const tied = quiet({
      comets: { p1: comet({ x: 46, y: 80 }), p2: comet({ x: 54, y: 80 }) },
    });
    const even = wait(withStar({ ...tied, tick: STAR_FADE }, 50, 80, 0), 1);
    expect(even.stars).toEqual({ p1: 1, p2: 0 });
    const behind = wait(
      withStar({ ...tied, stars: { p1: 3, p2: 1 }, tick: STAR_FADE }, 50, 80, 0),
      1,
    );
    expect(behind.stars).toEqual({ p1: 3, p2: 2 });
  });

  it("spawns the next star 0.5 s after one is taken, never on the same spot", () => {
    const state = wait(withStar({ ...quiet(), tick: STAR_FADE }, 50, 130, 0), 1);
    const next = wait(state, STAR_GAP);
    expect(next.star).not.toBeNull();
    expect(next.star?.id).toBe(2);
    expect(next.lastStar).toEqual({ x: 50, y: 130 });
    expect(Math.hypot((next.star?.x ?? 0) - 50, (next.star?.y ?? 0) - 130)).toBeGreaterThanOrEqual(
      15,
    );
  });

  it("wins the match at 7 stars", () => {
    const state = withStar(
      quiet({ stars: { p1: TARGET_STARS - 1, p2: 3 }, tick: STAR_FADE }),
      50,
      130,
      0,
    );
    const done = wait(state, 1);
    expect(winnerOf(done)).toBe("p1");
    expect(core.outcome(done)).toEqual({ winner: "p1" });
    expect(core.score?.(done)).toEqual({ p1: TARGET_STARS, p2: 3 });
    const other = quiet({ stars: { p1: 2, p2: TARGET_STARS } });
    expect(core.outcome(other)).toEqual({ winner: "p2" });
  });

  it("ends a stalled match: the leader wins, equal stars is a draw", () => {
    const stalled = { ...quiet(), tick: GUARD_STEPS };
    expect(outcome(stalled)).toEqual({ winner: "draw" });
    expect(outcome({ ...stalled, stars: { p1: 3, p2: 1 } })).toEqual({ winner: "p1" });
    expect(outcome({ ...stalled, stars: { p1: 1, p2: 4 } })).toEqual({ winner: "p2" });
    expect(outcome({ ...quiet(), tick: GUARD_STEPS - 1 })).toBeNull();
  });
});

describe("107 star catcher: black holes", () => {
  const swallowed = (stars = { p1: 3, p2: 2 }) =>
    wait(
      quiet({
        holes: [hole(50, 125), hole(10, 10)],
        stars,
        comets: { p1: comet({ x: 50, y: 130 }), p2: comet({ x: 50, y: 30 }) },
      }),
      1,
    );

  it("swallows a comet whose centre is within a hole: it loses a star and is stunned", () => {
    const state = swallowed();
    expect(state.stars).toEqual({ p1: 2, p2: 2 });
    expect(state.comets.p1.stun).toBe(STUN_STEPS);
    expect(state.events).toContain("swallow");
  });

  it("never takes a seat below zero stars", () => {
    expect(swallowed({ p1: 0, p2: 0 }).stars).toEqual({ p1: 0, p2: 0 });
  });

  it("keeps a stunned comet out of play, then respawns it with 1 s of immunity", () => {
    let state = swallowed();
    const before = state.comets.p1;
    state = wait(state, STUN_STEPS - 1);
    expect(state.comets.p1.stun).toBe(1);
    expect(state.comets.p1.x).toBe(before.x);
    state = wait(state, 1);
    expect(state.comets.p1).toMatchObject({ x: 50, y: 130, stun: 0, immune: IMMUNE_STEPS });
    expect(state.events).toContain("respawn");
    expect(wait(state, IMMUNE_STEPS).comets.p1.immune).toBe(0);
  });

  it("does not swallow a comet that is immune, and a stunned comet cannot take a star", () => {
    const immune = wait(
      quiet({
        holes: [hole(50, 130), hole(10, 10)],
        comets: { p1: comet({ immune: 30 }), p2: comet({ x: 50, y: 30 }) },
      }),
      1,
    );
    expect(immune.comets.p1.stun).toBe(0);
    const out = quiet({
      comets: { p1: comet({ stun: 20, x: 50, y: 130 }), p2: comet({ x: 10, y: 10 }) },
    });
    expect(wait(withStar({ ...out, tick: STAR_FADE }, 50, 130, 0), 1).stars).toEqual({
      p1: 0,
      p2: 0,
    });
  });

  it("keeps the held stick through a stun", () => {
    const state = swallowed();
    const held = send(state, "p1", { type: "steer", x: 0, y: 1 });
    const back = wait(held, STUN_STEPS);
    expect(back.comets.p1.stick).toEqual({ x: 0, y: -1 });
  });
});

describe("107 star catcher: views", () => {
  const state = withStar(
    quiet({
      stars: { p1: 2, p2: 5 },
      tick: 18,
      comets: { p1: comet({ x: 30, y: 120, vx: 5, vy: -3 }), p2: comet({ x: 70, y: 40 }) },
    }),
    20,
    100,
    0,
  );

  it("shows seat 1 the field as it is", () => {
    const view = core.view(state, "p1");
    expect(view.own).toMatchObject({ x: 30, y: 120, vx: 5, vy: -3, stars: 2 });
    expect(view.rival).toMatchObject({ x: 70, y: 40, stars: 5 });
    expect(view.star).toMatchObject({ x: 20, y: 100, id: 1, fade: 0.5 });
    expect(view.holes[0]).toMatchObject({ x: 20, y: 80 });
    expect(view.target).toBe(TARGET_STARS);
    expect([view.width, view.height]).toEqual([100, 160]);
  });

  it("turns the field half a turn for the top seat", () => {
    const view = core.view(state, "p2");
    expect(view.own).toMatchObject({ x: 30, y: 120, stars: 5 });
    expect(view.rival).toMatchObject({ x: 70, y: 40, vx: -5, vy: 3, stars: 2 });
    expect(view.star).toMatchObject({ x: 80, y: 60 });
    expect(view.holes[0]).toMatchObject({ x: 80, y: 80 });
  });

  it("caps the fade at 1 and shows no star when there is none", () => {
    expect(core.view({ ...state, tick: 500 }, "p1").star?.fade).toBe(1);
    expect(core.view(quiet(), "p1").star).toBeNull();
  });
});

describe("107 star catcher: determinism", () => {
  it("replays the same round from the same seed and inputs", () => {
    const play = () => {
      let state = fresh(7);
      const rng = makeRng(3);
      for (let i = 0; i < 900; i += 1) {
        if (i === 10) state = send(state, "p1", { type: "steer", x: 1, y: 1 });
        if (i === 20) state = send(state, "p2", { type: "steer", x: -1, y: 0.5 });
        state = core.step?.(state, { rng }) ?? state;
      }
      return state;
    };
    expect(play()).toEqual(play());
  });
});
