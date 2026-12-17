import { describe, expect, it } from "vitest";
import {
  ACCEL,
  CHAR_R,
  CRACK_TICKS,
  FLOOR_H,
  FLOOR_W,
  GUARD_TICKS,
  MAX_SPEED,
  START_P1,
  START_P2,
  TILE_COUNT,
} from "./constants";
import { reachableTiles, tileIndexAt, turnTiles } from "./floor";
import {
  act,
  BROKEN,
  fresh,
  indexOf,
  place,
  placeOn,
  WHOLE,
  wait,
  withTiles,
} from "./helpers.testkit";
import { core, metadata, stickVector } from "./index";

describe("63 cracking ice: metadata and setup", () => {
  it("exports the id, kind and catalog metadata", () => {
    expect(core.id).toBe("63-cracking-ice");
    expect(core.kind).toBe("realtime");
    expect(core.step).toBeDefined();
    expect(core.bot).toBeDefined();
    expect(core.match).toEqual({});
    expect(metadata).toEqual({
      id: 63,
      slug: "cracking-ice",
      name: "Cracking Ice",
      arch: "RP",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("starts with a whole 6 by 9 floor and the characters half a turn apart", () => {
    const state = fresh();
    expect(state.tiles).toHaveLength(54);
    expect(state.tiles.every((tile) => tile === WHOLE)).toBe(true);
    expect(state.skaters.p1).toMatchObject({ x: 40, y: 136, fallen: false });
    expect(state.skaters.p2).toMatchObject({ x: 56, y: 8 });
    expect(state.skaters.p1.x + state.skaters.p2.x).toBe(FLOOR_W);
    expect(state.skaters.p1.y + state.skaters.p2.y).toBe(FLOOR_H);
    expect(START_P1.x).toBe(40);
    expect(START_P2.x).toBe(56);
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 54, p2: 54 });
  });
});

describe("63 cracking ice: input", () => {
  it("accepts a steer or a release from either seat and refuses anything else", () => {
    const state = fresh();
    for (const seat of ["p1", "p2"] as const) {
      expect(core.isLegal(state, seat, { type: "steer", x: 0.3, y: -0.2 })).toBe(true);
      expect(core.isLegal(state, seat, { type: "steer", x: 9, y: -9 })).toBe(true);
      expect(core.isLegal(state, seat, { type: "release" })).toBe(true);
    }
    const bad: unknown[] = [
      { type: "steer", x: Number.NaN, y: 0 },
      { type: "steer", x: 0, y: Number.NEGATIVE_INFINITY },
      { type: "steer", x: "1", y: 0 },
      { type: "steer", y: 1 },
      { type: "run" },
      null,
      "steer",
    ];
    for (const action of bad) expect(core.isLegal(state, "p1", action as never)).toBe(false);
    expect(core.isLegal(state, "p9" as never, { type: "release" })).toBe(false);
  });

  it("refuses all input once the round is over", () => {
    const over = { ...fresh(), winner: "p1" as const };
    expect(core.actor(over)).toBeNull();
    expect(core.isLegal(over, "p1", { type: "release" })).toBe(false);
    expect(core.step?.(over, { rng: undefined as never })).toBe(over);
  });

  it("clamps the stick to a length of one", () => {
    expect(stickVector(0.3, 0.4)).toEqual({ x: 0.3, y: 0.4 });
    expect(stickVector(1, 1).x).toBeCloseTo(Math.SQRT1_2, 9);
    expect(stickVector(5, 0)).toEqual({ x: 1, y: 0 });
    expect(stickVector(-5, -5).y).toBeCloseTo(-Math.SQRT1_2, 9);
    expect(stickVector(0, 0)).toEqual({ x: 0, y: 0 });
  });

  it("sets the target velocity in each seat's own frame", () => {
    const up = act(fresh(), "p1", { type: "steer", x: 0, y: 1 });
    expect(up.skaters.p1).toMatchObject({ tvx: 0, tvy: -MAX_SPEED });
    const right = act(fresh(), "p1", { type: "steer", x: 1, y: 0 });
    expect(right.skaters.p1.tvx).toBe(MAX_SPEED);
    const top = act(fresh(), "p2", { type: "steer", x: 0, y: 1 });
    expect(top.skaters.p2).toMatchObject({ tvx: 0, tvy: MAX_SPEED });
    const topRight = act(fresh(), "p2", { type: "steer", x: 1, y: 0 });
    expect(topRight.skaters.p2.tvx).toBe(-MAX_SPEED);
    const stopped = act(up, "p1", { type: "release" });
    expect(stopped.skaters.p1).toMatchObject({ tvx: 0, tvy: 0 });
  });

  it("does not change the state it was given", () => {
    const state = fresh();
    const copy = JSON.stringify(state);
    act(state, "p1", { type: "steer", x: 1, y: 1 });
    wait(state, 5);
    expect(JSON.stringify(state)).toBe(copy);
  });
});

describe("63 cracking ice: movement", () => {
  it("reaches full speed in about a tenth of a second and never passes the cap", () => {
    let state = act(fresh(), "p1", { type: "steer", x: 0, y: 1 });
    state = wait(state, 3);
    expect(Math.abs(state.skaters.p1.vy)).toBeCloseTo(ACCEL * 3 * (1 / 60), 5);
    state = wait(state, 20);
    expect(state.skaters.p1.vy).toBeCloseTo(-MAX_SPEED, 5);
    expect(Math.hypot(state.skaters.p1.vx, state.skaters.p1.vy)).toBeLessThanOrEqual(
      MAX_SPEED + 1e-9,
    );
  });

  it("slows to a stop on release", () => {
    let state = wait(act(fresh(), "p1", { type: "steer", x: 1, y: 0 }), 12);
    state = wait(act(state, "p1", { type: "release" }), 12);
    expect(state.skaters.p1.vx).toBeCloseTo(0, 9);
  });

  it("stops at the edge of the floor", () => {
    const state = wait(act(fresh(), "p1", { type: "steer", x: 1, y: -1 }), 120);
    expect(state.skaters.p1.x).toBeLessThanOrEqual(FLOOR_W - CHAR_R);
    expect(state.skaters.p1.y).toBeLessThanOrEqual(FLOOR_H - CHAR_R);
  });
});

describe("63 cracking ice: tiles", () => {
  it("cracks the first tile a character stands on and breaks it 0.6 s later", () => {
    let state = wait(fresh(), 1);
    const start = indexOf(2, 8);
    expect(state.tiles[start]).toBe(CRACK_TICKS);
    state = wait(state, CRACK_TICKS - 1);
    expect(state.tiles[start]).toBe(1);
    expect(core.outcome(state)).toBeNull();
    state = wait(state, 1);
    expect(state.tiles[start]).toBe(BROKEN);
    // both characters stood still, so both fall on the same step
    expect(core.outcome(state)).toEqual({ winner: "draw" });
    expect(state.skaters.p1.fallen).toBe(true);
  });

  it("does not restart the timer when the tile is stepped on again", () => {
    const base = withTiles(placeOn(placeOn(fresh(), "p1", 1, 4), "p2", 4, 4), {
      [indexOf(1, 4)]: 10,
    });
    const state = wait(base, 3);
    expect(state.tiles[indexOf(1, 4)]).toBe(7);
    const other = wait(placeOn(base, "p2", 1, 4), 1);
    expect(other.tiles[indexOf(1, 4)]).toBe(9);
  });

  it("lets a character cross a cracked tile before it breaks", () => {
    const base = withTiles(placeOn(placeOn(fresh(), "p1", 1, 4), "p2", 4, 1), {
      [indexOf(1, 4)]: 20,
    });
    const state = wait(act(base, "p1", { type: "steer", x: 1, y: 0 }), 20);
    expect(core.outcome(state)).toBeNull();
    expect(state.skaters.p1.x).toBeGreaterThan(32);
  });

  it("makes whoever stands on a tile when it breaks fall, and the other seat wins", () => {
    const base = withTiles(placeOn(placeOn(fresh(), "p1", 1, 4), "p2", 4, 1), {
      [indexOf(4, 1)]: 2,
    });
    const state = wait(base, 2);
    expect(state.skaters.p2.fallen).toBe(true);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
  });

  it("makes a character that walks onto a broken tile fall", () => {
    const base = withTiles(placeOn(placeOn(fresh(), "p1", 1, 4), "p2", 4, 1), {
      [indexOf(2, 4)]: BROKEN,
    });
    const state = wait(act(base, "p1", { type: "steer", x: 1, y: 0 }), 40);
    expect(state.skaters.p1.fallen).toBe(true);
    expect(core.outcome(state)).toEqual({ winner: "p2" });
  });

  it("draws the round when both fall on the same step", () => {
    const base = withTiles(placeOn(placeOn(fresh(), "p1", 1, 4), "p2", 4, 1), {
      [indexOf(1, 4)]: 1,
      [indexOf(4, 1)]: 1,
    });
    const state = wait(base, 1);
    expect(core.outcome(state)).toEqual({ winner: "draw" });
    expect(state.skaters.p1.fallen && state.skaters.p2.fallen).toBe(true);
  });

  it("draws the round at the 60 s guard", () => {
    const state = wait(
      {
        ...withTiles(placeOn(placeOn(fresh(), "p1", 1, 4), "p2", 4, 1), {}),
        tick: GUARD_TICKS - 1,
      },
      1,
    );
    expect(core.outcome(state)).toEqual({ winner: "draw" });
  });

  it("finds the tile under a point and nothing off the floor", () => {
    expect(tileIndexAt(0, 0)).toBe(0);
    expect(tileIndexAt(95.9, 143.9)).toBe(TILE_COUNT - 1);
    expect(tileIndexAt(-1, 5)).toBe(-1);
    expect(tileIndexAt(96, 5)).toBe(-1);
    expect(tileIndexAt(5, 144)).toBe(-1);
  });
});

describe("63 cracking ice: shove", () => {
  it("pushes two touching characters apart and bounces them", () => {
    const base = placeOn(placeOn(fresh(), "p1", 2, 4), "p2", 3, 4);
    const touching = place(place(base, "p1", 46, 72), "p2", 52, 72);
    const moving = act(act(touching, "p1", { type: "steer", x: 1, y: 0 }), "p2", {
      type: "steer",
      x: 0,
      y: 0,
    });
    const state = wait(moving, 8);
    expect(state.skaters.p2.x - state.skaters.p1.x).toBeGreaterThanOrEqual(2 * CHAR_R - 1e-9);
    expect(state.skaters.p2.vx).toBeGreaterThan(0);
  });

  it("separates two characters on the same spot", () => {
    const state = wait(place(place(fresh(), "p1", 48, 72), "p2", 48, 72), 1);
    expect(state.skaters.p1.y).not.toBe(state.skaters.p2.y);
  });

  it("can push a character over a broken tile", () => {
    const base = withTiles(place(place(fresh(), "p1", 44, 72), "p2", 51, 72), {
      [indexOf(3, 4)]: BROKEN,
    });
    const pushed = wait(act(base, "p1", { type: "steer", x: 1, y: 0 }), 12);
    expect(pushed.skaters.p2.fallen).toBe(true);
    expect(core.outcome(pushed)).toEqual({ winner: "p1" });
  });
});

describe("63 cracking ice: view and score", () => {
  it("shows the top seat the floor turned half a turn", () => {
    const state = wait(act(fresh(), "p1", { type: "steer", x: 1, y: 0 }), 5);
    const one = core.view(state, "p1");
    const two = core.view(state, "p2");
    expect(two.skaters.p2.x).toBeCloseTo(FLOOR_W - state.skaters.p2.x, 9);
    expect(two.skaters.p2.y).toBeCloseTo(40 + 96 - 0, 9);
    expect(two.skaters.p1.vx).toBeCloseTo(-state.skaters.p1.vx, 9);
    expect(two.tiles[53 - indexOf(3, 0)]).toBe(state.tiles[indexOf(3, 0)]);
    expect(turnTiles(one.tiles)).toEqual(two.tiles);
    expect(one.you).toBe("p1");
    expect(one.over).toBe(false);
  });

  it("counts the tiles each seat can still walk to, and none once fallen", () => {
    const wall = Object.fromEntries(Array.from({ length: 6 }, (_, c) => [indexOf(c, 4), BROKEN]));
    const split = withTiles(fresh(), wall);
    expect(core.score?.(split)).toEqual({ p1: 24, p2: 24 });
    expect(reachableTiles(split.tiles, indexOf(0, 4))).toBe(0);
    expect(reachableTiles(split.tiles, -1)).toBe(0);
    const dead = {
      ...split,
      skaters: { ...split.skaters, p1: { ...split.skaters.p1, fallen: true } },
    };
    expect(core.score?.(dead).p1).toBe(0);
  });

  it("plays the same round from the same inputs", () => {
    const play = () => {
      let state = fresh(3);
      for (let i = 0; i < 300; i += 1) {
        if (i % 30 === 0) {
          state = act(state, "p1", { type: "steer", x: Math.cos(i), y: Math.sin(i) });
          state = act(state, "p2", { type: "steer", x: Math.sin(i), y: Math.cos(i) });
        }
        state = wait(state, 1);
      }
      return JSON.stringify(state);
    };
    expect(play()).toBe(play());
  });
});
