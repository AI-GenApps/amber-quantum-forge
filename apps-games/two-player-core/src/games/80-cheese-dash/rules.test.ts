import { describe, expect, it } from "vitest";
import { placeCheese } from "./cheese";
import {
  CHEESE_MIN_FROM_MOUSE,
  CHEESE_MIN_FROM_WALL,
  CHEESE_RESPAWN,
  CHEESE_STALE,
  CHEESE_TO_WIN,
  DAZE_STEPS,
  GUARD_STEPS,
  MOUSE_RADIUS,
  RUN_SPEED,
  TURN_RATE,
  YARD_H,
  YARD_W,
} from "./constants";
import { fresh, press, wait } from "./helpers.testkit";
import { core, metadata } from "./index";
import { angleDiff, normaliseDegrees, startMouse } from "./mice";
import type { CheeseAction, CheeseState } from "./types";

/** A state with both mice parked, the cheese on a chosen spot and no paws due soon. */
const parked = (patch: Partial<CheeseState> = {}): CheeseState => ({
  ...fresh(),
  nextPawAt: 1_000_000,
  ...patch,
});

describe("80 cheese dash: metadata and setup", () => {
  it("exports the id, kind and catalog metadata", () => {
    expect(core.id).toBe("80-cheese-dash");
    expect(core.kind).toBe("realtime");
    expect(core.step).toBeDefined();
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 80,
      slug: "cheese-dash",
      name: "Cheese Dash",
      arch: "RT",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("is one round, first to 5 cheese", () => {
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(CHEESE_TO_WIN).toBe(5);
  });

  it("starts p1 bottom-left and p2 top-right, both facing the middle, with one cheese out", () => {
    const state = fresh();
    expect(state.mice.p1.x).toBeLessThan(YARD_W / 2);
    expect(state.mice.p1.y).toBeGreaterThan(YARD_H / 2);
    expect(state.mice.p2.x).toBeGreaterThan(YARD_W / 2);
    expect(state.mice.p2.y).toBeLessThan(YARD_H / 2);
    expect(state.cheese).not.toBeNull();
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
    const face = (seat: "p1" | "p2") => {
      const m = state.mice[seat];
      const toMiddle = (Math.atan2(YARD_H / 2 - m.y, YARD_W / 2 - m.x) * 180) / Math.PI;
      return Math.abs(angleDiff(m.heading, toMiddle));
    };
    expect(face("p1")).toBeLessThan(0.001);
    expect(face("p2")).toBeLessThan(0.001);
  });

  it("is a pure function of the seed", () => {
    expect(fresh(7)).toEqual(fresh(7));
    expect(fresh(7)).not.toEqual(fresh(8));
  });
});

describe("80 cheese dash: input", () => {
  it("accepts a press and a release from either seat", () => {
    const state = fresh();
    for (const seat of ["p1", "p2"] as const) {
      expect(core.isLegal(state, seat, { type: "press", down: true })).toBe(true);
      expect(core.isLegal(state, seat, { type: "press", down: false })).toBe(true);
    }
    expect(press(state, "p1").mice.p1.pressed).toBe(true);
    expect(press(press(state, "p1"), "p1", false).mice.p1.pressed).toBe(false);
    expect(press(state, "p1").mice.p2.pressed).toBe(false);
  });

  it("does not change the state it was given", () => {
    const state = fresh();
    const copy = JSON.stringify(state);
    press(state, "p1");
    wait(state, 5);
    expect(JSON.stringify(state)).toBe(copy);
  });

  it("refuses malformed actions, an unknown seat and any input once the round is decided", () => {
    const state = fresh();
    const bad: unknown[] = [
      null,
      { type: "tap" },
      { type: "press" },
      { type: "press", down: "yes" },
    ];
    for (const action of bad) {
      expect(core.isLegal(state, "p1", action as CheeseAction)).toBe(false);
      expect(() =>
        core.apply(state, "p1", action as CheeseAction, { rng: undefined as never }),
      ).toThrow(/cannot press/);
    }
    expect(core.isLegal(state, "p3" as never, { type: "press", down: true })).toBe(false);
    const done: CheeseState = { ...state, winner: "p1" };
    expect(core.isLegal(done, "p1", { type: "press", down: true })).toBe(false);
    expect(core.actor(done)).toBeNull();
    expect(core.outcome(done)).toEqual({ winner: "p1" });
    expect(wait(done, 3)).toBe(done);
  });
});

describe("80 cheese dash: steering with one press", () => {
  it("turns clockwise at 120 degrees a second while released and does not move", () => {
    const state = parked();
    const after = wait(state, 60);
    expect(after.mice.p1.x).toBe(state.mice.p1.x);
    expect(after.mice.p1.y).toBe(state.mice.p1.y);
    expect(angleDiff(state.mice.p1.heading, after.mice.p1.heading)).toBeCloseTo(120, 5);
    expect(TURN_RATE * 60).toBeCloseTo(120, 9);
  });

  it("runs straight at 150 units a second while pressed and does not turn", () => {
    const state = press(parked({ cheese: null, cheeseAt: 1_000_000 }), "p2");
    const after = wait(state, 30);
    const m0 = state.mice.p2;
    const m1 = after.mice.p2;
    expect(m1.heading).toBe(m0.heading);
    expect(Math.hypot(m1.x - m0.x, m1.y - m0.y)).toBeCloseTo(RUN_SPEED * 30, 5);
    expect(RUN_SPEED * 60).toBeCloseTo(150, 9);
  });

  it("stops at the yard walls and slides along them", () => {
    const base = parked({ cheese: null, cheeseAt: 1_000_000 });
    const sliding: CheeseState = {
      ...base,
      mice: { ...base.mice, p1: { ...base.mice.p1, x: 100, y: 300, heading: 225, pressed: true } },
    };
    const after = wait(sliding, 200);
    expect(after.mice.p1.x).toBe(MOUSE_RADIUS);
    expect(after.mice.p1.y).toBe(MOUSE_RADIUS);
    const corner = wait(
      { ...sliding, mice: { ...sliding.mice, p1: { ...sliding.mice.p1, heading: 45 } } },
      400,
    );
    expect(corner.mice.p1.x).toBe(YARD_W - MOUSE_RADIUS);
    expect(corner.mice.p1.y).toBe(YARD_H - MOUSE_RADIUS);
  });

  it("turns again the moment the press is released", () => {
    let state = press(parked({ cheese: null, cheeseAt: 1_000_000 }), "p1");
    state = wait(state, 10);
    const head = state.mice.p1.heading;
    state = wait(press(state, "p1", false), 10);
    expect(angleDiff(head, state.mice.p1.heading)).toBeCloseTo(20, 5);
  });

  it("keeps a heading in 0 to 360 and gives the shortest signed turn", () => {
    expect(normaliseDegrees(-30)).toBe(330);
    expect(normaliseDegrees(725)).toBe(5);
    expect(angleDiff(350, 10)).toBe(20);
    expect(angleDiff(10, 350)).toBe(-20);
    expect(angleDiff(0, 180)).toBe(180);
    const m = startMouse("p1");
    expect(m.heading).toBeGreaterThanOrEqual(0);
    expect(m.heading).toBeLessThan(360);
  });
});

describe("80 cheese dash: cheese", () => {
  it("is placed 120 from both mice and 40 from a wall, from the seed alone", () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const mice = fresh(seed).mice;
      for (let index = 0; index < 8; index += 1) {
        const spot = placeCheese(seed, index, mice);
        expect(spot).toEqual(placeCheese(seed, index, mice));
        expect(spot.x).toBeGreaterThanOrEqual(CHEESE_MIN_FROM_WALL);
        expect(spot.x).toBeLessThanOrEqual(YARD_W - CHEESE_MIN_FROM_WALL);
        expect(spot.y).toBeGreaterThanOrEqual(CHEESE_MIN_FROM_WALL);
        expect(spot.y).toBeLessThanOrEqual(YARD_H - CHEESE_MIN_FROM_WALL);
        for (const seat of ["p1", "p2"] as const) {
          const d = Math.hypot(spot.x - mice[seat].x, spot.y - mice[seat].y);
          expect(d).toBeGreaterThanOrEqual(CHEESE_MIN_FROM_MOUSE);
        }
      }
    }
  });

  it("falls back to the roomiest spot when no try is far enough from the mice", () => {
    const base = fresh();
    // mice on the middle line of the yard leave no spot 120 away from both on a short list of tries
    const crowded = {
      p1: { ...base.mice.p1, x: 120, y: 320 },
      p2: { ...base.mice.p2, x: 240, y: 320 },
    };
    let fallbacks = 0;
    for (let index = 0; index < 400; index += 1) {
      const spot = placeCheese(3, index, crowded);
      const room = Math.min(
        Math.hypot(spot.x - 120, spot.y - 320),
        Math.hypot(spot.x - 240, spot.y - 320),
      );
      if (room < CHEESE_MIN_FROM_MOUSE) fallbacks += 1;
    }
    expect(fallbacks).toBeLessThan(5);
  });

  it("goes to the first mouse that touches it, scores one, and a new one comes 0.6 s later", () => {
    const base = parked();
    const cheese = { x: 180, y: 320 };
    let state: CheeseState = {
      ...base,
      cheese,
      mice: { ...base.mice, p2: { ...base.mice.p2, x: 200, y: 330 } },
    };
    state = wait(state, 1);
    expect(state.scores).toEqual({ p1: 0, p2: 1 });
    expect(state.cheese).toBeNull();
    const gone = state.tick;
    state = wait(state, CHEESE_RESPAWN - 1);
    expect(state.cheese).toBeNull();
    state = wait(state, 1);
    expect(state.tick).toBe(gone + CHEESE_RESPAWN);
    expect(state.cheese).not.toBeNull();
  });

  it("breaks a tie on one step for the seat that moves first", () => {
    const base = parked();
    const both = {
      p1: { ...base.mice.p1, x: 170, y: 320 },
      p2: { ...base.mice.p2, x: 190, y: 320 },
    };
    const tied = { ...base, cheese: { x: 180, y: 320 }, mice: both };
    expect(wait(tied, 1).scores).toEqual({ p1: 1, p2: 0 });
    expect(wait({ ...tied, firstSeat: "p2" }, 1).scores).toEqual({ p1: 0, p2: 1 });
  });

  it("moves to a new spot when nobody takes it for 12 seconds", () => {
    const state = parked();
    const before = state.cheese;
    const mid = wait(state, CHEESE_STALE - 1);
    expect(mid.cheese).toEqual(before);
    const after = wait(mid, 1);
    expect(after.cheese).not.toBeNull();
    expect(after.cheese).not.toEqual(before);
    expect(after.scores).toEqual({ p1: 0, p2: 0 });
  });
});

describe("80 cheese dash: how a match ends", () => {
  const racing = (p1: number, p2: number): CheeseState => {
    const base = parked();
    return {
      ...base,
      scores: { p1, p2 },
      cheese: { x: 180, y: 320 },
      mice: { ...base.mice, p1: { ...base.mice.p1, x: 180, y: 320 } },
    };
  };

  it("is won by the first seat to its 5th cheese", () => {
    const won = wait(racing(4, 4), 1);
    expect(won.scores.p1).toBe(5);
    expect(won.winner).toBe("p1");
    expect(core.outcome(won)).toEqual({ winner: "p1" });
    const base = racing(4, 4);
    const other = wait(
      {
        ...base,
        mice: { p1: { ...base.mice.p1, x: 60, y: 600 }, p2: { ...base.mice.p2, x: 180, y: 320 } },
      },
      1,
    );
    expect(core.outcome(other)).toEqual({ winner: "p2" });
  });

  it("does not end before 5 cheese", () => {
    expect(core.outcome(wait(racing(3, 4), 1))).toBeNull();
  });

  it("ends a stalled match at 150 s: more cheese wins, equal cheese is a draw", () => {
    const stalled = (p1: number, p2: number) => ({
      ...parked({ scores: { p1, p2 } }),
      tick: GUARD_STEPS - 1,
    });
    expect(core.outcome(wait(stalled(2, 1), 1))).toEqual({ winner: "p1" });
    expect(core.outcome(wait(stalled(1, 3), 1))).toEqual({ winner: "p2" });
    expect(core.outcome(wait(stalled(2, 2), 1))).toEqual({ winner: "draw" });
    expect(core.outcome(wait(stalled(2, 2), 0))).toBeNull();
  });
});

describe("80 cheese dash: view", () => {
  it("shows both mice, the cheese, the paws and the counts to either seat", () => {
    let state = parked();
    state = { ...state, nextPawAt: 1 };
    state = wait(state, 1);
    const view = core.view(state, "p2");
    expect(view.you).toBe("p2");
    expect(view.mice).toEqual(state.mice);
    expect(view.cheese).toEqual(state.cheese);
    expect(view.scores).toEqual(state.scores);
    expect(view.paws).toHaveLength(1);
    expect(view.paws[0]?.phase).toBe("telegraph");
    expect(core.view(state, "p1").paws).toEqual(view.paws);
  });

  it("dazes a mouse for 1.5 s: it cannot move or turn", () => {
    const base = parked({ cheese: null, cheeseAt: 1_000_000 });
    const dazed: CheeseState = {
      ...base,
      mice: { ...base.mice, p1: { ...base.mice.p1, dazed: DAZE_STEPS, pressed: true } },
    };
    const after = wait(dazed, DAZE_STEPS - 1);
    expect(after.mice.p1.x).toBe(dazed.mice.p1.x);
    expect(after.mice.p1.heading).toBe(dazed.mice.p1.heading);
    expect(after.mice.p1.dazed).toBe(1);
    const free = wait(after, 2);
    expect(free.mice.p1.dazed).toBe(0);
    expect(free.mice.p1.x).not.toBe(dazed.mice.p1.x);
  });
});
