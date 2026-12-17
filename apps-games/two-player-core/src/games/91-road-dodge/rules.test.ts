import { describe, expect, it } from "vitest";
import { fresh, send, steer, wait, withRows } from "./helpers.testkit";
import { core, type RoadState } from "./index";
import { CHANGE_TICKS, HORIZON, ROUND_CAP } from "./rows";
import { coveredLanes } from "./rules";

const LEFT_BLOCKED = 0b001;
const MIDDLE_BLOCKED = 0b010;
const RIGHT_BLOCKED = 0b100;

describe("91 road dodge: setup", () => {
  it("starts both cars in the middle lane on the same road with nobody out", () => {
    const state = fresh();
    expect(state.cars.p1).toEqual(state.cars.p2);
    expect(state.cars.p1.lane).toBe(1);
    expect(state.result).toBeNull();
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });

  it("is deterministic: the same seed gives the same round and the same road", () => {
    expect(fresh(5)).toEqual(fresh(5));
    expect(fresh(5).rows).not.toEqual(fresh(6).rows);
    const a = wait(steer(fresh(5), "p1", 1), 300);
    const b = wait(steer(fresh(5), "p1", 1), 300);
    expect(a).toEqual(b);
  });

  it("describes the match: first to 3 rounds, at most 5", () => {
    expect(core.id).toBe("91-road-dodge");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 3, maxRounds: 5 });
  });
});

describe("91 road dodge: steering", () => {
  it("moves one lane per accepted steer and locks the car for 0.12 s", () => {
    const start = fresh();
    expect(core.isLegal(start, "p1", { type: "steer", dir: -1 })).toBe(true);
    const moved = steer(start, "p1", -1);
    expect(moved.cars.p1.lane).toBe(0);
    expect(moved.cars.p1.from).toBe(1);
    expect(moved.cars.p2.lane).toBe(1);
    expect(core.isLegal(moved, "p1", { type: "steer", dir: 1 })).toBe(false);
    expect(core.view(moved, "p1").moving).toBe(true);
    const later = wait(moved, CHANGE_TICKS);
    expect(core.view(later, "p1").moving).toBe(false);
    expect(core.isLegal(later, "p1", { type: "steer", dir: 1 })).toBe(true);
    expect(steer(later, "p1", 1).cars.p1.lane).toBe(1);
  });

  it("does nothing at the edge lanes", () => {
    const edge = wait(steer(fresh(), "p1", -1), CHANGE_TICKS);
    expect(core.isLegal(edge, "p1", { type: "steer", dir: -1 })).toBe(false);
    expect(() => steer(edge, "p1", -1)).toThrow(/cannot steer -1/);
    const right = wait(steer(fresh(), "p2", 1), CHANGE_TICKS);
    expect(core.isLegal(right, "p2", { type: "steer", dir: 1 })).toBe(false);
  });

  it("rejects malformed input and does not change the state it was given", () => {
    const state = fresh();
    const frozen = structuredClone(state);
    for (const bad of [
      { type: "steer", dir: 0 },
      { type: "steer", dir: 2 },
      { type: "tap" },
      null,
      "steer",
    ]) {
      expect(core.isLegal(state, "p1", bad as never)).toBe(false);
    }
    expect(() => send(state, "p1", { type: "steer", dir: 0 as never })).toThrow();
    steer(state, "p1", 1);
    expect(state).toEqual(frozen);
  });

  it("lists the legal steers", () => {
    expect(core.legalActions?.(fresh(), "p1")).toEqual([
      { type: "steer", dir: -1 },
      { type: "steer", dir: 1 },
    ]);
    const edge = wait(steer(fresh(), "p1", -1), CHANGE_TICKS);
    expect(core.legalActions?.(edge, "p1")).toEqual([{ type: "steer", dir: 1 }]);
    expect(core.legalActions?.(steer(fresh(), "p1", 1), "p1")).toEqual([]);
  });

  it("covers both lanes while changing", () => {
    const moved = steer(fresh(), "p1", 1);
    expect(coveredLanes(moved.cars.p1, moved.tick)).toBe(0b110);
    expect(coveredLanes(moved.cars.p1, moved.tick + CHANGE_TICKS)).toBe(0b100);
  });
});

describe("91 road dodge: crashes and the winner", () => {
  const road = (mask: number) => withRows([{ id: 0, at: 20, mask }]);

  it("lets a car pass a row that blocks other lanes", () => {
    const state = wait(road(LEFT_BLOCKED | RIGHT_BLOCKED), 40);
    expect(state.result).toBeNull();
    expect(state.cursor).toBe(1);
  });

  it("crashes only the car that sits in a blocked lane, and that seat loses", () => {
    const state = wait(steer(road(MIDDLE_BLOCKED), "p1", -1), 7);
    const done = wait(state, 13);
    expect(done.cars.p1.crashedAt).toBeNull();
    expect(done.cars.p2.crashedAt).toBe(20);
    expect(done.result).toBe("p1");
    expect(core.outcome(done)).toEqual({ winner: "p1" });
    expect(core.actor(done)).toBeNull();
    expect(core.score?.(done)).toEqual({ p1: 20, p2: 20 });
  });

  it("draws the round when both cars crash on the same step", () => {
    const done = wait(road(MIDDLE_BLOCKED), 25);
    expect(done.result).toBe("draw");
    expect(core.outcome(done)).toEqual({ winner: "draw" });
  });

  it("hits a car that is still changing lane when the row arrives", () => {
    const moving = wait(road(LEFT_BLOCKED), 15);
    const turned = wait(steer(moving, "p1", -1), 6);
    expect(turned.cars.p1.crashedAt).toBe(20);
    expect(turned.result).toBe("p2");
    const clear = wait(withRows([{ id: 0, at: 30, mask: LEFT_BLOCKED }]), 10);
    expect(wait(steer(clear, "p1", 1), 20).cars.p1.crashedAt).toBeNull();
  });

  it("scores survival time while running and stops at the crash", () => {
    const state = wait(steer(road(MIDDLE_BLOCKED), "p1", 1), 30);
    expect(state.result).toBe("p1");
    expect(core.score?.(wait(state, 50))).toEqual({ p1: 20, p2: 20 });
    const live = wait(withRows([{ id: 0, at: 500, mask: 1 }]), 12);
    expect(core.score?.(live)).toEqual({ p1: 12, p2: 12 });
    expect(core.view(live, "p2").survival).toEqual({ p1: 12, p2: 12 });
  });

  it("refuses steers and ignores steps once the round is decided", () => {
    const done = wait(steer(road(MIDDLE_BLOCKED), "p1", -1), 40);
    expect(done.result).toBe("p1");
    expect(core.isLegal(done, "p1", { type: "steer", dir: 1 })).toBe(false);
    expect(core.step?.(done, { rng: { next: () => 0 } as never })).toBe(done);
  });

  it("refuses steers from a crashed car", () => {
    const half: RoadState = {
      ...wait(road(MIDDLE_BLOCKED), 25),
      result: null,
    };
    expect(core.isLegal(half, "p1", { type: "steer", dir: 1 })).toBe(false);
  });

  it("draws the round at the 60 s cap when both cars are still alive", () => {
    const empty = withRows([]);
    const almost = wait(empty, ROUND_CAP - 1);
    expect(almost.result).toBeNull();
    expect(wait(almost, 1).result).toBe("draw");
  });
});

describe("91 road dodge: view", () => {
  it("shows the rows within 1.5 s with their distance at the current speed", () => {
    const state = withRows([
      { id: 0, at: 30, mask: 1 },
      { id: 1, at: 90, mask: 2 },
      { id: 2, at: 110, mask: 4 },
    ]);
    const view = core.view(state, "p1");
    expect(view.rows.map((row) => row.id)).toEqual([0, 1]);
    expect(view.rows[0]).toEqual({ id: 0, mask: 1, ticks: 30, distance: 130 });
    expect(view.rows.every((row) => row.ticks <= HORIZON)).toBe(true);
    expect(view.speed).toBe(260);
    expect(view.you).toBe("p1");
    expect(view.lane).toBe(1);
    expect(view.crashed).toBe(false);
    const later = wait(state, 31);
    expect(core.view(later, "p1").rows.map((row) => row.id)).toEqual([1, 2]);
  });

  it("is the same road for both seats and reports a crash on the crashed seat", () => {
    const state = wait(steer(withRows([{ id: 0, at: 20, mask: MIDDLE_BLOCKED }]), "p1", 1), 8);
    expect(core.view(state, "p1").rows).toEqual(core.view(state, "p2").rows);
    const done = wait(state, 20);
    expect(core.view(done, "p2").crashed).toBe(true);
    expect(core.view(done, "p1").crashed).toBe(false);
    expect(core.view(done, "p1").result).toBe("p1");
  });
});
