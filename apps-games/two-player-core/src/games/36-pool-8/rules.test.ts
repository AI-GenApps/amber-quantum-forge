import { describe, expect, it } from "vitest";
import { AIM_TICKS, BEAT_TICKS, BLACK_ID, PLACE_TICKS, ROLL_TICKS, SHOT_CAP } from "./constants";
import { ball, fresh, layout, pull, run, runUntil, send, shoot } from "./helpers.testkit";
import { core, type PoolState } from "./index";
import { launchVelocity, pullPower } from "./rules";

/** Cue near the bottom, own ball 1 and rival ball 8 up the table, so a layout has something to hit. */
const SPARE = { 2: { x: 80, y: 150 }, 9: { x: 20, y: 40 } } as const;

describe("36 pool 8: setup", () => {
  it("racks 15 balls in a triangle with the black in the middle of the third row", () => {
    const state = fresh(4);
    expect(state.balls).toHaveLength(16);
    expect(state.balls.filter((b) => !b.potted)).toHaveLength(16);
    const black = ball(state, BLACK_ID);
    expect(black.x).toBeCloseTo(50, 5);
    expect(black.y).toBeGreaterThan(60);
    const rows = new Set(state.balls.filter((b) => b.id !== 0).map((b) => b.y.toFixed(2)));
    expect(rows.size).toBe(5);
    const apex = state.balls.filter((b) => b.id !== 0).sort((a, b) => a.y - b.y)[0];
    expect(apex).toMatchObject({ x: 50, y: 60 });
    const cue = ball(state, 0);
    expect(cue).toMatchObject({ x: 50, y: 140 });
  });

  it("never overlaps two balls and holds seven of each group", () => {
    for (let seed = 1; seed <= 6; seed += 1) {
      const { balls } = fresh(seed);
      for (const a of balls) {
        for (const b of balls) {
          if (a.id < b.id) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(6.4);
        }
      }
      expect(core.score?.(fresh(seed))).toEqual({ p1: 7, p2: 7 });
    }
  });

  it("shuffles the groups by seed and repeats for the same seed", () => {
    const ids = (seed: number) =>
      fresh(seed).balls.map((b) => `${b.id}@${b.x.toFixed(1)},${b.y.toFixed(1)}`);
    expect(ids(5)).toEqual(ids(5));
    expect(ids(5)).not.toEqual(ids(6));
  });

  it("turns the layout half a turn when seat 2 breaks", () => {
    const a = fresh(3, "p1");
    const b = fresh(3, "p2");
    expect(b.turn).toBe("p2");
    for (const one of a.balls) {
      const two = ball(b, one.id);
      expect(two.x).toBeCloseTo(100 - one.x, 6);
      expect(two.y).toBeCloseTo(190 - one.y, 6);
    }
  });

  it("starts in the aim stage for the first seat, nobody in hand", () => {
    const state = fresh();
    expect(state).toMatchObject({ stage: "aim", turn: "p1", inHand: false, winner: null });
    expect(core.actor(state)).toBe("p1");
    expect(core.outcome(state)).toBeNull();
  });
});

describe("36 pool 8: inputs", () => {
  it("accepts an aim only from the seat to move", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", { type: "aim", dx: 0, dy: 20 })).toBe(true);
    expect(core.isLegal(state, "p2", { type: "aim", dx: 0, dy: 20 })).toBe(false);
    expect(() => send(state, "p2", { type: "release" })).toThrow(/not legal/);
  });

  it("rejects malformed and out of stage actions", () => {
    const state = fresh();
    const bad = [
      null,
      {},
      { type: "aim", dx: Number.NaN, dy: 1 },
      { type: "aim", dx: 1 },
      { type: "place", x: 50, y: 140 },
      { type: "jump" },
    ];
    for (const action of bad) {
      expect(core.isLegal(state, "p1", action as never)).toBe(false);
    }
    const rolling = send(send(state, "p1", pull(0, -1, 0.5)), "p1", { type: "release" });
    expect(rolling.stage).toBe("roll");
    expect(core.isLegal(rolling, "p1", { type: "aim", dx: 0, dy: 20 })).toBe(false);
    expect(core.isLegal(rolling, "p1", { type: "release" })).toBe(false);
  });

  it("holds a pull, drops it on cancel and ignores a pull that is too short", () => {
    const state = fresh();
    const held = send(state, "p1", { type: "aim", dx: 0, dy: 20 });
    expect(held.held).toEqual({ x: 0, y: 20 });
    expect(send(held, "p1", { type: "cancel" }).held).toBeNull();
    const short = send(send(state, "p1", { type: "aim", dx: 3, dy: 4 }), "p1", { type: "release" });
    expect(short.stage).toBe("aim");
    expect(short.held).toBeNull();
    expect(send(state, "p1", { type: "release" }).stage).toBe("aim");
  });

  it("maps a seat 2 pull into the world frame", () => {
    const state = fresh(1, "p2");
    const held = send(state, "p2", { type: "aim", dx: 5, dy: 20 });
    expect(held.held).toEqual({ x: -5, y: -20 });
  });

  it("launches opposite to the pull at a speed from its length", () => {
    const v = launchVelocity({ x: 0, y: 40 });
    expect(v.vx).toBeCloseTo(0, 6);
    expect(v.vy).toBeCloseTo(-200, 6);
    expect(pullPower({ x: 0, y: 80 })).toEqual({ power: 1, armed: true });
    expect(pullPower({ x: 0, y: 7 }).armed).toBe(false);
    const rolling = send(send(fresh(), "p1", { type: "aim", dx: 0, dy: 20 }), "p1", {
      type: "release",
    });
    expect(ball(rolling, 0).vy).toBeCloseTo(-100, 6);
    expect(rolling.shots).toEqual({ p1: 1, p2: 0 });
  });
});

describe("36 pool 8: potting and turns", () => {
  /** Cue at (20,20) hits ball 1 at (8,8) head on: it drops in the top-left corner pocket. */
  const potShot = (): PoolState =>
    layout(fresh(), { 0: { x: 20, y: 20 }, 1: { x: 8, y: 8 }, ...SPARE });

  it("potting an own ball on a legal shot keeps the turn", () => {
    const after = shoot(potShot(), pull(-1, -1, 0.7));
    expect(ball(after, 1).potted).toBe(true);
    expect(after.turn).toBe("p1");
    expect(after.last).toMatchObject({ seat: "p1", foul: null, kept: true });
    expect(after.inHand).toBe(false);
    expect(core.score?.(after)).toEqual({ p1: 1, p2: 1 });
  });

  it("a legal shot that pots nothing passes the turn", () => {
    const state = layout(fresh(), { 0: { x: 50, y: 120 }, 1: { x: 50, y: 70 }, ...SPARE });
    const after = shoot(state, pull(0, -1, 0.6));
    expect(after.turn).toBe("p2");
    expect(after.last).toMatchObject({ foul: null, kept: false });
    expect(after.inHand).toBe(false);
    expect(after.stage).toBe("aim");
  });

  it("a rival ball potted stays down, counts for the rival and passes the turn", () => {
    // ball 1 is driven on into rival ball 8, which drops in the corner
    const state = layout(fresh(), {
      0: { x: 24, y: 24 },
      1: { x: 14, y: 14 },
      8: { x: 8, y: 8 },
      2: { x: 90, y: 150 },
    });
    const after = shoot(state, pull(-1, -1, 0.7));
    expect(ball(after, 8).potted).toBe(true);
    expect(after.last).toMatchObject({ foul: null, kept: false });
    expect(after.turn).toBe("p2");
    expect(core.score?.(after)).toEqual({ p1: 2, p2: 0 });
  });
});

describe("36 pool 8: fouls", () => {
  it("a wrong first contact is a foul and gives the rival the cue ball in hand", () => {
    const state = layout(fresh(), {
      0: { x: 50, y: 120 },
      8: { x: 50, y: 80 },
      1: { x: 20, y: 40 },
      9: { x: 80, y: 40 },
    });
    const after = shoot(state, pull(0, -1, 0.6));
    expect(after.last).toMatchObject({ foul: "wrong-ball", kept: false });
    expect(after.turn).toBe("p2");
    expect(after.stage).toBe("place");
    expect(after.inHand).toBe(true);
  });

  it("missing every ball is a wrong ball foul", () => {
    const state = layout(fresh(), {
      0: { x: 50, y: 120 },
      1: { x: 20, y: 40 },
      8: { x: 80, y: 40 },
    });
    const after = shoot(state, pull(0, -1, 0.5));
    expect(after.last?.foul).toBe("wrong-ball");
  });

  it("a shot where nothing reaches a cushion or drops is a foul", () => {
    const state = layout(fresh(), {
      0: { x: 50, y: 100 },
      1: { x: 50, y: 80 },
      8: { x: 20, y: 40 },
    });
    const after = shoot(state, pull(0, -1, 0.25));
    expect(after.last?.foul).toBe("no-cushion");
    expect(after.stage).toBe("place");
  });

  it("potting the cue ball is a scratch: it comes back at the rival's head spot", () => {
    const state = layout(fresh(), {
      0: { x: 20, y: 20 },
      1: { x: 40, y: 150 },
      8: { x: 70, y: 150 },
    });
    const hit = run(send(send(state, "p1", pull(-1, -1, 0.6)), "p1", { type: "release" }), 1);
    expect(hit.stage).toBe("roll");
    const after = shoot(state, pull(-1, -1, 0.6));
    expect(after.last?.foul).toBe("scratch");
    expect(after.last?.potted).toContain(0);
    expect(after.turn).toBe("p2");
    expect(after.inHand).toBe(true);
    const cue = ball(after, 0);
    expect(cue.potted).toBe(false);
    expect(cue.x).toBeCloseTo(50, 5);
    expect(cue.y).toBeCloseTo(50, 5);
  });

  it("finds a free spot when the head spot is taken", () => {
    const state = layout(fresh(), {
      0: { x: 20, y: 20 },
      1: { x: 50, y: 52 },
      8: { x: 70, y: 150 },
    });
    const after = shoot(state, pull(-1, -1, 0.6));
    expect(after.last?.foul).toBe("scratch");
    const cue = ball(after, 0);
    expect(Math.hypot(cue.x - 50, cue.y - 52)).toBeGreaterThanOrEqual(6.4);
  });

  it("a timed out turn with no pull is a foul; a pull in place is shot", () => {
    const state = fresh();
    const late = run({ ...state, stageTick: -AIM_TICKS }, 1);
    expect(late.last).toMatchObject({ seat: "p1", foul: "timeout" });
    expect(late.turn).toBe("p2");
    expect(late.inHand).toBe(true);
    expect(late.shots.p1).toBe(1);
    const held = send(state, "p1", pull(0, -1, 0.5));
    const shot = run({ ...held, stageTick: -AIM_TICKS }, 1);
    expect(shot.stage).toBe("roll");
  });
});

describe("36 pool 8: ball in hand", () => {
  const inHand = (): PoolState => {
    const base = layout(fresh(), {
      0: { x: 20, y: 20 },
      1: { x: 40, y: 150 },
      8: { x: 70, y: 150 },
    });
    const fouled = shoot(base, pull(-1, -1, 0.6));
    expect(fouled.stage).toBe("place");
    return fouled;
  };

  it("places the cue ball anywhere free, then aims", () => {
    const state = inHand();
    expect(core.isLegal(state, "p2", { type: "place", x: 30, y: 60 })).toBe(true);
    expect(core.isLegal(state, "p1", { type: "place", x: 30, y: 60 })).toBe(false);
    const moved = send(state, "p2", { type: "place", x: 30, y: 60 });
    // seat 2's frame is turned half a turn
    expect(ball(moved, 0)).toMatchObject({ x: 70, y: 130 });
    const confirmed = send(moved, "p2", { type: "release" });
    expect(confirmed.stage).toBe("aim");
    expect(confirmed.inHand).toBe(false);
  });

  it("refuses a spot on another ball, off the table, in a pocket or not a number", () => {
    const state = inHand();
    for (const spot of [
      { x: 60, y: 40 },
      { x: 2, y: 100 },
      { x: 3.5, y: 3.5 },
      { x: 0, y: 0 },
      { x: Number.NaN, y: 10 },
    ]) {
      expect(core.isLegal(state, "p2", { type: "place", ...spot })).toBe(false);
    }
    expect(core.isLegal(state, "p2", { type: "aim", dx: 0, dy: 20 })).toBe(false);
    expect(core.isLegal(state, "p2", { type: "cancel" })).toBe(false);
  });

  it("keeps the placed spot when the 12 s run out", () => {
    const state = inHand();
    const late = run({ ...state, stageTick: state.tick - PLACE_TICKS }, 1);
    expect(late.stage).toBe("aim");
    expect(late.inHand).toBe(false);
  });

  it("waits out the result beat before the next stage", () => {
    const base = layout(fresh(), {
      0: { x: 20, y: 20 },
      1: { x: 40, y: 150 },
      8: { x: 70, y: 150 },
    });
    const settled = runUntil(send(send(base, "p1", pull(-1, -1, 0.6)), "p1", { type: "release" }), [
      "beat",
    ]);
    expect(settled.stage).toBe("beat");
    expect(core.isLegal(settled, settled.turn, { type: "release" })).toBe(false);
    expect(run(settled, BEAT_TICKS - 1).stage).toBe("beat");
    expect(run(settled, BEAT_TICKS).stage).toBe("place");
  });
});

describe("36 pool 8: the black ball and the end", () => {
  it("potting the black after clearing the group wins", () => {
    const state = layout(fresh(), {
      0: { x: 20, y: 20 },
      15: { x: 8, y: 8 },
      8: { x: 90, y: 150 },
    });
    const after = shoot(state, pull(-1, -1, 0.7));
    expect(after.winner).toBe("p1");
    expect(after.ending).toBe("black-won");
    expect(core.outcome(after)).toEqual({ winner: "p1" });
    expect(core.actor(after)).toBeNull();
    expect(core.view(state, "p1").legalFirst).toEqual([15]);
  });

  it("potting the black early loses for the shooter", () => {
    const state = layout(fresh(), {
      0: { x: 20, y: 20 },
      15: { x: 8, y: 8 },
      1: { x: 90, y: 150 },
      8: { x: 90, y: 100 },
    });
    const after = shoot(state, pull(-1, -1, 0.7));
    expect(after.winner).toBe("p2");
    expect(after.ending).toBe("black-foul");
  });

  it("an early black reached by an own ball loses without a foul", () => {
    const state = layout(fresh(), {
      0: { x: 20, y: 20 },
      1: { x: 12, y: 12 },
      15: { x: 5, y: 5 },
      8: { x: 90, y: 150 },
    });
    const after = shoot(state, pull(-1, -1, 0.6));
    expect(after.winner).toBe("p2");
    expect(after.ending).toBe("black-early");
  });

  it("potting the black on the same shot as the cue ball loses", () => {
    const base = layout(fresh(), {
      0: { x: 50, y: 100 },
      15: { x: 50, y: 80 },
      8: { x: 90, y: 150 },
    });
    const settling: PoolState = {
      ...base,
      stage: "roll",
      stageTick: base.tick,
      shot: { firstContact: 15, cushion: true, potted: [0, 15], ownBefore: 0 },
    };
    const after = run(settling, 1);
    expect(after.winner).toBe("p2");
    expect(after.ending).toBe("black-foul");
  });

  it("the shot cap goes to the seat with fewer balls left, or a draw when level", () => {
    const base = layout(fresh(), {
      0: { x: 20, y: 20 },
      1: { x: 90, y: 150 },
      2: { x: 90, y: 100 },
      8: { x: 70, y: 150 },
      15: { x: 60, y: 100 },
    });
    const capped = { ...base, shots: { p1: SHOT_CAP - 1, p2: SHOT_CAP } };
    const a = shoot(capped, pull(1, 0, 0.4));
    expect(a.ending).toBe("cap");
    expect(a.winner).toBe("p2");
    const evenBase = layout(fresh(), {
      0: { x: 20, y: 20 },
      1: { x: 90, y: 150 },
      8: { x: 70, y: 150 },
      15: { x: 60, y: 100 },
    });
    const b = shoot({ ...evenBase, shots: { p1: SHOT_CAP - 1, p2: SHOT_CAP } }, pull(1, 0, 0.4));
    expect(b.draw).toBe(true);
    expect(core.outcome(b)).toEqual({ winner: "draw" });
    const fewer = layout(fresh(), {
      0: { x: 20, y: 20 },
      1: { x: 90, y: 150 },
      8: { x: 70, y: 150 },
      9: { x: 70, y: 100 },
      15: { x: 60, y: 100 },
    });
    const c = shoot({ ...fewer, shots: { p1: SHOT_CAP - 1, p2: SHOT_CAP } }, pull(1, 0, 0.4));
    expect(c.winner).toBe("p1");
  });

  it("a timed out turn can also reach the cap", () => {
    const base = layout(fresh(), {
      0: { x: 20, y: 20 },
      1: { x: 90, y: 150 },
      8: { x: 70, y: 150 },
      15: { x: 60, y: 100 },
    });
    const late = run(
      { ...base, shots: { p1: SHOT_CAP - 1, p2: SHOT_CAP }, stageTick: -AIM_TICKS },
      1,
    );
    expect(late.stage).toBe("over");
    expect(late.draw).toBe(true);
  });

  it("stops rolling after 15 s whatever the balls are doing", () => {
    const base = layout(fresh(), {
      0: { x: 50, y: 100 },
      1: { x: 20, y: 30 },
      8: { x: 70, y: 40 },
    });
    const moving: PoolState = {
      ...base,
      stage: "roll",
      stageTick: base.tick - ROLL_TICKS + 1,
      balls: base.balls.map((b) => (b.id === 0 ? { ...b, vx: 60, vy: 60 } : b)),
    };
    const done = run(moving, 1);
    expect(done.stage === "beat" || done.stage === "over").toBe(true);
    expect(done.balls.every((b) => b.vx === 0 && b.vy === 0)).toBe(true);
  });

  it("does nothing once the round is over", () => {
    const over = { ...fresh(), stage: "over" as const, winner: "p1" as const };
    expect(run(over, 5)).toEqual(over);
    expect(core.isLegal(over, "p1", { type: "release" })).toBe(false);
  });
});

describe("36 pool 8: legal actions", () => {
  it("lists only actions the rules accept, per stage and seat", () => {
    const aiming = fresh();
    const listed = core.legalActions?.(aiming, "p1") ?? [];
    expect(listed.length).toBeGreaterThan(3);
    for (const action of listed) expect(core.isLegal(aiming, "p1", action)).toBe(true);
    expect(core.legalActions?.(aiming, "p2")).toEqual([]);
    const base = layout(fresh(), {
      0: { x: 20, y: 20 },
      1: { x: 40, y: 150 },
      8: { x: 70, y: 150 },
    });
    const placing = shoot(base, pull(-1, -1, 0.6));
    const spots = core.legalActions?.(placing, "p2") ?? [];
    expect(spots.some((a) => a.type === "place")).toBe(true);
    for (const action of spots) expect(core.isLegal(placing, "p2", action)).toBe(true);
  });
});

describe("36 pool 8: determinism", () => {
  it("plays the same rolls from the same seed and inputs", () => {
    const play = () => {
      let state = fresh(9);
      state = send(state, "p1", pull(0.1, -1, 1));
      state = send(state, "p1", { type: "release" });
      return runUntil(state, ["place", "aim", "over"]);
    };
    expect(play()).toEqual(play());
    expect(play().last).not.toBeNull();
  });

  it("a break from either seat moves the rack", () => {
    for (const seat of ["p1", "p2"] as const) {
      const state = fresh(2, seat);
      const after = shoot(state, pull(0, -1, 1));
      expect(after.balls.some((b, i) => b.x !== (state.balls[i] as { x: number }).x)).toBe(true);
    }
  });
});
