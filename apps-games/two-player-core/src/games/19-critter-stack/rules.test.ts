import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import { core as wobbleStackCore } from "../99-wobble-stack";
import {
  CALM_STEPS,
  FALL_Y,
  HOVER_MAX_X,
  HOVER_MIN_X,
  PIECE_CAP,
  SETTLE_CAP_STEPS,
  SLIDE_SPEED,
  TURN_STEPS,
} from "./constants";
import { core as critterStackCore, meta as critterStackMeta } from "./index";
import { hullAt } from "./sequence";
import {
  cubTower,
  dropAndSettle,
  freshState,
  input,
  makeRng,
  piece,
  step,
  stepUntil,
} from "./test-helpers";
import type { StackState } from "./types";

const core = critterStackCore;

describe("19 Critter Stack setup", () => {
  it("describes itself", () => {
    expect(core.id).toBe(`${critterStackMeta.id}-${critterStackMeta.slug}`);
    expect(critterStackMeta).toMatchObject({ arch: "RP", minTouchPoints: 1, hasBot: true });
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 2, maxRounds: 3 });
    expect(core.bot).toBeDefined();
    expect(core.step).toBeDefined();
    expect(core.legalActions).toBeDefined();
  });

  it("starts with the first seat holding the first piece above an empty platform", () => {
    const state = freshState(1, "p1");
    expect(state.phase).toBe("turn");
    expect(state.active).toBe("p1");
    expect(core.actor(state)).toBe("p1");
    expect(state.pieces).toEqual([]);
    expect(state.hover?.x).toBe(60);
    expect(state.hover?.turns).toBe(0);
    expect(state.hover?.y).toBeLessThan(100 - 28);
    expect(core.outcome(state)).toBeNull();
    expect(freshState(1, "p2").active).toBe("p2");
  });

  it("deals the same pieces to both seats and the same round for the same seed", () => {
    const a = freshState(5);
    const b = freshState(5);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(core.view(a, "p1").next).toBe(core.view(a, "p2").next);
    expect(core.view(a, "p1").next).toBe(hullAt(a.sequence, 1));
    expect(freshState(6).sequence).not.toBe(a.sequence);
  });

  it("deals Wobble Stack a different order than Critter Stack from the same seed", () => {
    const critters = freshState(5);
    const blobs = freshState(5, "p1", wobbleStackCore);
    expect(blobs.sequence).not.toBe(critters.sequence);
    const order = (s: StackState) =>
      Array.from({ length: 30 }, (_, i) => hullAt(s.sequence, i)).join();
    expect(order(blobs)).not.toBe(order(critters));
  });
});

describe("19 Critter Stack turns", () => {
  it("slides the hovering piece toward the target at the speed cap and clamps the target", () => {
    let state = input(freshState(), "p1", { type: "slide", x: 500 });
    expect(state.hover?.targetX).toBe(HOVER_MAX_X);
    state = step(state);
    expect(state.hover?.x).toBeCloseTo(60 + SLIDE_SPEED / 60);
    state = step(state, 100);
    expect(state.hover?.x).toBe(HOVER_MAX_X);
    state = input(state, "p1", { type: "slide", x: -9 });
    expect(state.hover?.targetX).toBe(HOVER_MIN_X);
    state = step(state, 120);
    expect(state.hover?.x).toBe(HOVER_MIN_X);
  });

  it("turns the piece 45 degrees a tap, eight taps to a full turn", () => {
    let state = freshState();
    for (let i = 1; i <= 8; i += 1) {
      state = input(state, "p1", { type: "rotate" });
      expect(state.hover?.turns).toBe(i % 8);
    }
  });

  it("drops the piece with its turn and hands out the next one after the settle", () => {
    let state = freshState(3);
    const first = state.hover?.hull;
    const next = core.view(state, "p1").next;
    state = input(state, "p1", { type: "rotate" });
    state = input(state, "p1", { type: "drop" });
    expect(state.phase).toBe("settle");
    expect(state.hover).toBeNull();
    expect(core.actor(state)).toBeNull();
    expect(state.pieces).toHaveLength(1);
    expect(state.pieces[0]).toMatchObject({ hull: first, owner: "p1", angle: Math.PI / 4 });
    expect(state.dropped).toEqual({ p1: 1, p2: 0 });
    const done = stepUntil(state, (s) => s.phase !== "settle");
    expect(done.phase).toBe("turn");
    expect(done.active).toBe("p2");
    expect(done.hover?.hull).toBe(next);
    expect(done.settleSteps).toBeGreaterThanOrEqual(CALM_STEPS);
    expect(done.hover?.y).toBeLessThan(done.pieces[0]?.y ?? 0);
    expect(core.outcome(done)).toBeNull();
  });

  it("alternates the dropping seat and lets the other seat's turn start from the settled tower", () => {
    let state = freshState(11, "p2");
    const seats: string[] = [];
    for (let i = 0; i < 3 && core.outcome(state) === null; i += 1) {
      seats.push(state.active);
      state = dropAndSettle(state);
    }
    expect(seats).toEqual(["p2", "p1", "p2"]);
  });

  it("drops the piece where it hangs when the turn timer runs out", () => {
    let state = input(freshState(), "p1", { type: "slide", x: 70 });
    state = step(state, TURN_STEPS - 1);
    expect(state.phase).toBe("turn");
    expect(core.view(state, "p1").turnLeft).toBe(1);
    state = step(state);
    expect(state.phase).toBe("settle");
    expect(state.pieces).toHaveLength(1);
    expect(state.pieces[0]?.x).toBeCloseTo(70, 0);
    expect(core.view(state, "p1").turnLeft).toBe(0);
  });
});

describe("19 Critter Stack illegal inputs", () => {
  it("ignores the seat that is not on turn", () => {
    const state = freshState(1, "p1");
    for (const action of [
      { type: "slide", x: 50 },
      { type: "rotate" },
      { type: "drop" },
    ] as const) {
      expect(core.isLegal(state, "p2", action)).toBe(false);
      expect(core.isLegal(state, "p1", action)).toBe(true);
    }
    expect(() => input(state, "p2", { type: "drop" })).toThrow(/refuse/);
  });

  it("refuses every input while the pieces settle or after the round", () => {
    const settling = input(freshState(), "p1", { type: "drop" });
    expect(core.isLegal(settling, "p1", { type: "drop" })).toBe(false);
    expect(core.isLegal(settling, "p2", { type: "rotate" })).toBe(false);
    expect(core.legalActions?.(settling, "p1")).toEqual([]);
    expect(() => input(settling, "p1", { type: "rotate" })).toThrow(/refuse/);
  });

  it("refuses a slide that is not a finite number and unknown action types", () => {
    const state = freshState();
    expect(core.isLegal(state, "p1", { type: "slide", x: Number.NaN })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "slide", x: Number.POSITIVE_INFINITY })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "fly" } as never)).toBe(false);
    expect(core.isLegal(state, "p1", null as never)).toBe(false);
  });

  it("leaves the state alone when an input is applied (no mutation)", () => {
    const state = freshState();
    const before = JSON.stringify(state);
    input(state, "p1", { type: "slide", x: 33 });
    input(state, "p1", { type: "rotate" });
    input(state, "p1", { type: "drop" });
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("19 Critter Stack wins, draws and falls", () => {
  const dropOffTheEdge = (): StackState => {
    let state = input(freshState(2, "p1"), "p1", { type: "slide", x: HOVER_MIN_X });
    state = step(state, 60);
    return stepUntil(input(state, "p1", { type: "drop" }), (s) => s.phase === "done");
  };

  it("loses the round for the seat whose piece goes off the platform", () => {
    const state = dropOffTheEdge();
    expect(state.phase).toBe("done");
    expect(state.loser).toBe("p1");
    expect(state.pieces.some((p) => p.y > FALL_Y)).toBe(true);
    expect(core.outcome(state)).toEqual({ winner: "p2" });
    expect(core.actor(state)).toBeNull();
    expect(state.events).toContain("fall");
  });

  it("gives the round to seat 1 when seat 2 falls", () => {
    let state = freshState(2, "p2");
    state = input(state, "p2", { type: "slide", x: HOVER_MAX_X });
    state = step(state, 60);
    state = stepUntil(input(state, "p2", { type: "drop" }), (s) => s.phase === "done");
    expect(core.outcome(state)).toEqual({ winner: "p1" });
  });

  it("freezes after the round is decided", () => {
    const state = dropOffTheEdge();
    const later = step(state, 30);
    expect(later.pieces).toEqual(state.pieces);
    expect(later.tick).toBe(state.tick + 30);
    expect(core.outcome(later)).toEqual({ winner: "p2" });
    expect(core.isLegal(later, "p1", { type: "drop" })).toBe(false);
  });

  it("counts a fall in the next turn against the seat that dropped last", () => {
    const start = freshState(4, "p1");
    const state: StackState = {
      ...start,
      pieces: [piece(0, "cub", 60, 94.5), piece(1, "puff", 95, 110)],
      lastDropper: "p1",
      active: "p2",
      dealt: 3,
    };
    const after = step(state, 40);
    expect(after.loser).toBe("p1");
    expect(core.outcome(after)).toEqual({ winner: "p2" });
  });

  it("calls a tower of 24 pieces without a fall a drawn replay with no point", () => {
    const start = freshState(4, "p1");
    const tower = cubTower(PIECE_CAP);
    const settling: StackState = {
      ...start,
      phase: "settle",
      hover: null,
      pieces: tower,
      lastDropper: "p1",
      calmSteps: CALM_STEPS - 1,
      dealt: PIECE_CAP + 1,
    };
    const done = step(settling);
    expect(done.phase).toBe("done");
    expect(done.capped).toBe(true);
    expect(done.loser).toBeNull();
    expect(core.outcome(done)).toEqual({ winner: "draw" });
    expect(done.events).toContain("cap");
  });

  it("passes the turn after 4 s even if a piece is still moving", () => {
    const start = freshState(4, "p1");
    const state: StackState = {
      ...start,
      phase: "settle",
      hover: null,
      pieces: [piece(0, "cub", 60, -3000)],
      lastDropper: "p1",
      dealt: 2,
    };
    const done = step(state, SETTLE_CAP_STEPS);
    expect(done.phase).toBe("turn");
    expect(done.active).toBe("p2");
    expect(done.settleSteps).toBe(SETTLE_CAP_STEPS);
  });
});

describe("19 Critter Stack views", () => {
  it("shows every piece, the hover, the next piece and the counts to both seats alike", () => {
    let state = freshState(8);
    state = dropAndSettle(state);
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect(one.you).toBe("p1");
    expect(two.you).toBe("p2");
    expect({ ...one, you: "x" }).toEqual({ ...two, you: "x" });
    expect(one.pieces).toHaveLength(1);
    expect(one.active).toBe("p2");
    expect(one.turn).toBe(2);
    expect(one.dropped).toEqual({ p1: 1, p2: 0 });
    expect(one.top).toBeLessThan(100);
    expect(one.hover).not.toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 1, p2: 0 });
  });

  it("lists rotate, drop and nine slides as the legal actions", () => {
    const actions = core.legalActions?.(freshState(), "p1") ?? [];
    expect(actions).toHaveLength(11);
    const slides = actions.filter((a) => a.type === "slide");
    expect(slides).toHaveLength(9);
    for (const action of actions) expect(core.isLegal(freshState(), "p1", action)).toBe(true);
    expect(core.legalActions?.(freshState(), "p2")).toEqual([]);
  });
});

describe("19 Critter Stack determinism", () => {
  const play = (): string => {
    let state = freshState(21);
    for (let turn = 0; turn < 3 && core.outcome(state) === null; turn += 1) {
      state = input(state, state.active, { type: "slide", x: 55 + turn * 4 });
      state = step(state, 80);
      state = input(state, state.active, { type: "rotate" });
      state = dropAndSettle(state);
    }
    return JSON.stringify(state);
  };

  it("gives the same tower for the same seed and the same inputs", () => {
    expect(play()).toBe(play());
  });

  it("does not use the generator after the deal, so the rng stream cannot change a round", () => {
    const a = step(freshState(2), 50);
    const b = core.step?.(freshState(2), { rng: makeRng(999) });
    expect(JSON.stringify(step(freshState(2), 1))).toBe(JSON.stringify(b));
    expect(a.tick).toBe(50);
  });
});

describe("19 Critter Stack in a match", () => {
  it("plays a scripted match through the runner and ends it on points", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    let guard = 0;
    while (runner.state().match.phase !== "match-end" && guard < 120_000) {
      guard += 1;
      const { match, game } = runner.state();
      if (match.phase === "playing" && game !== null && game.phase === "turn") {
        // Both seats always slide to the far left edge and drop: the dropper loses every round.
        if (game.hover && game.hover.targetX !== HOVER_MIN_X) {
          runner.submit(game.active, { type: "slide", x: HOVER_MIN_X });
        } else if (game.hover && game.hover.x === HOVER_MIN_X) {
          runner.submit(game.active, { type: "drop" });
        }
      }
      runner.tick();
    }
    const finished = runner.state().match;
    expect(finished.phase).toBe("match-end");
    expect(finished.winner === "p1" || finished.winner === "p2").toBe(true);
    expect(finished.scores.p1 + finished.scores.p2).toBeGreaterThanOrEqual(2);
  });
});
