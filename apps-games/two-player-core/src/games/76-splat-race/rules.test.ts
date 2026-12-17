import { describe, expect, it } from "vitest";
import { countBoard, fresh, makeRng, send, stick, wait } from "./helpers.testkit";
import {
  BOARD_H,
  BOARD_W,
  BRUSH_RADIUS,
  boardVector,
  CELL_COUNT,
  core,
  MAX_SPEED,
  metadata,
  ROUND_STEPS,
  type SplatState,
} from "./index";
import { applyStick } from "./rules";

describe("76 splat race: metadata and setup", () => {
  it("exports the id, kind, match config and catalog metadata", () => {
    expect(core.id).toBe("76-splat-race");
    expect(core.kind).toBe("realtime");
    expect(core.match).toEqual({ pointsToWin: 2, maxRounds: 3 });
    expect(core.step).toBeDefined();
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 76,
      slug: "splat-race",
      name: "Splat Race",
      arch: "RT",
      minTouchPoints: 2,
      hasBot: true,
    });
  });

  it("uses a 24 by 42 board, a 45 s round and a 7 cells a second top speed", () => {
    expect([BOARD_W, BOARD_H, CELL_COUNT]).toEqual([24, 42, 1008]);
    expect(ROUND_STEPS).toBe(45 * 60);
    expect(MAX_SPEED * 60).toBeCloseTo(7, 10);
    expect(BRUSH_RADIUS).toBe(1.6);
  });

  it("starts with an empty board, seat 1 at the bottom centre and seat 2 at the top centre", () => {
    const state = fresh();
    expect(state.board.every((owner) => owner === 0)).toBe(true);
    expect(state.rollers.p1.x).toBe(12);
    expect(state.rollers.p1.y).toBeGreaterThan(BOARD_H - 2);
    expect(state.rollers.p2).toEqual({ x: 12, y: BRUSH_RADIUS });
    expect(core.actor(state)).toBe("both");
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });
});

describe("76 splat race: the stick input", () => {
  it("accepts any stick from -1 to 1 on both axes, released or held", () => {
    const state = fresh();
    for (const [x, y] of [
      [0, 0],
      [1, -1],
      [-1, 1],
      [0.3, -0.7],
    ] as const) {
      expect(core.isLegal(state, "p1", { type: "stick", x, y })).toBe(true);
      expect(core.isLegal(state, "p2", { type: "stick", x, y })).toBe(true);
    }
  });

  it("rejects out of range, non finite and malformed input", () => {
    const state = fresh();
    for (const bad of [
      { type: "stick", x: 1.01, y: 0 },
      { type: "stick", x: 0, y: -1.5 },
      { type: "stick", x: Number.NaN, y: 0 },
      { type: "stick", x: 0, y: Number.POSITIVE_INFINITY },
      { type: "stick", x: "1", y: 0 },
      { type: "stick", x: 1 },
      { type: "tap", x: 0, y: 0 },
      null,
      undefined,
      "stick",
    ]) {
      expect(core.isLegal(state, "p1", bad as never)).toBe(false);
    }
    expect(() => applyStick(state, "p1", { type: "stick", x: 2, y: 0 })).toThrow(
      /p1 sent a bad stick/,
    );
  });

  it("writes the held stick into the state without moving the roller", () => {
    const state = stick(fresh(), "p1", 0.5, -0.5);
    expect(state.sticks.p1).toEqual({ x: 0.5, y: -0.5 });
    expect(state.sticks.p2).toEqual({ x: 0, y: 0 });
    expect(state.rollers).toEqual(fresh().rollers);
  });

  it("maps the seat frame to the board: seat 2's vector is negated", () => {
    expect(boardVector("p1", { x: 0.2, y: -1 })).toEqual({ x: 0.2, y: -1 });
    expect(boardVector("p2", { x: 0.2, y: -1 })).toEqual({ x: -0.2, y: 1 });
  });
});

describe("76 splat race: rollers", () => {
  it("moves seat 1 up the board at 7 cells a second and stops when the finger lifts", () => {
    let state = stick(fresh(), "p1", 0, -1);
    state = wait(state, 60);
    expect(state.rollers.p1.y).toBeCloseTo(BOARD_H - BRUSH_RADIUS - 7, 6);
    expect(state.rollers.p1.x).toBe(12);
    state = wait(stick(state, "p1", 0, 0), 30);
    expect(state.rollers.p1.y).toBeCloseTo(BOARD_H - BRUSH_RADIUS - 7, 6);
  });

  it("turns up toward the rival for both seats: seat 2 moves down the board", () => {
    const state = wait(stick(stick(fresh(), "p1", 0, -1), "p2", 0, -1), 30);
    expect(state.rollers.p1.y).toBeLessThan(BOARD_H - BRUSH_RADIUS);
    expect(state.rollers.p2.y).toBeGreaterThan(BRUSH_RADIUS);
    expect(state.rollers.p2.y - BRUSH_RADIUS).toBeCloseTo(
      BOARD_H - BRUSH_RADIUS - state.rollers.p1.y,
      6,
    );
    // seat 2's right is the board's left
    const side = wait(stick(fresh(), "p2", 1, 0), 30);
    expect(side.rollers.p2.x).toBeLessThan(12);
  });

  it("caps the speed on a diagonal and scales it with a partial stick", () => {
    const diagonal = wait(stick(fresh(), "p1", 1, -1), 60);
    const travelled = Math.hypot(
      diagonal.rollers.p1.x - 12,
      diagonal.rollers.p1.y - fresh().rollers.p1.y,
    );
    expect(travelled).toBeCloseTo(7, 6);
    const half = wait(stick(fresh(), "p1", 0, -0.5), 60);
    expect(fresh().rollers.p1.y - half.rollers.p1.y).toBeCloseTo(3.5, 6);
  });

  it("keeps the roller on the board", () => {
    const left = wait(stick(fresh(), "p1", -1, 0), 600);
    expect(left.rollers.p1.x).toBe(0);
    const up = wait(stick(fresh(), "p1", 0, -1), 900);
    expect(up.rollers.p1.y).toBe(0);
    const down = wait(stick(fresh(), "p2", 0, 1), 900);
    expect(down.rollers.p2.y).toBe(0);
    const right = wait(stick(fresh(), "p1", 1, 0), 600);
    expect(right.rollers.p1.x).toBe(BOARD_W);
    expect(right.rollers.p1.y).toBe(fresh().rollers.p1.y);
  });
});

describe("76 splat race: painting", () => {
  it("paints a disc of cells in the seat's colour, and keeps the running totals right", () => {
    const state = wait(fresh(), 1);
    // a disc of radius 1.6 against the board edge: about eight cell centres
    expect(state.cells.p1).toBeGreaterThanOrEqual(6);
    expect(state.cells.p1).toBeLessThanOrEqual(12);
    expect(state.cells.p2).toBe(state.cells.p1);
    expect(countBoard(state)).toEqual(state.cells);
    const index = Math.floor(state.rollers.p1.y) * BOARD_W + 12;
    expect(state.board[index]).toBe(1);
    expect(state.stamp[index]).toBe(1);
    expect(state.board[Math.floor(state.rollers.p2.y) * BOARD_W + 12]).toBe(2);
  });

  it("paints a stripe behind a moving roller and counts it", () => {
    const state = wait(stick(fresh(), "p1", 0, -1), 120);
    expect(state.cells.p1).toBeGreaterThan(50);
    expect(countBoard(state)).toEqual(state.cells);
  });

  it("overwrites the rival's paint, and the other seat's total drops", () => {
    // seat 2 paints a short stripe along the top edge and parks; seat 1 then drives up through it
    let state = wait(stick(fresh(), "p2", -1, 0), 60);
    state = wait(stick(state, "p2", 0, 0), 10);
    const before = state.cells.p2;
    const painted = state.cells.p1;
    state = wait(stick(state, "p1", 0, -1), 340);
    expect(state.rollers.p1.y).toBeLessThan(BRUSH_RADIUS + 0.1);
    expect(state.cells.p2).toBeLessThan(before);
    expect(state.cells.p1).toBeGreaterThan(painted);
    expect(countBoard(state)).toEqual(state.cells);
  });

  it("cannot overwrite the cells under a brush that is sitting on them", () => {
    let state = wait(fresh(), 3);
    const guarded = state.cells.p2;
    state = wait(stick(state, "p1", 0, -1), 340);
    expect(state.cells.p2).toBe(guarded);
  });

  it("leaves a cell both brushes reach on the same step as it was", () => {
    const together: SplatState = {
      ...fresh(),
      rollers: { p1: { x: 10, y: 20 }, p2: { x: 11, y: 20 } },
    };
    const next = wait(together, 1);
    const shared = 20 * BOARD_W + 10;
    expect(next.board[shared]).toBe(0);
    expect(next.board[20 * BOARD_W + 8]).toBe(1);
    expect(next.board[20 * BOARD_W + 12]).toBe(2);
    expect(next.cells.p1).toBe(next.cells.p2);
    // a shared cell that already has an owner keeps that owner
    const owned = { ...together, board: together.board.slice() };
    owned.board[shared] = 2;
    expect(wait(owned, 1).board[shared]).toBe(2);
  });

  it("does not copy the board when nothing changes, and never edits the old one", () => {
    const first = wait(fresh(), 1);
    const second = wait(first, 1);
    expect(second.board).toBe(first.board);
    expect(second.stamp).toBe(first.stamp);
    const snapshot = first.board.slice();
    const moved = wait(stick(first, "p1", 1, 0), 10);
    expect(first.board).toEqual(snapshot);
    expect(moved.board).not.toBe(first.board);
  });

  it("keeps the totals equal to the board under random driving", () => {
    const rng = makeRng(4);
    let state = fresh();
    for (let i = 0; i < 900; i += 1) {
      if (i % 40 === 0) {
        state = stick(state, "p1", rng.float(-1, 1), rng.float(-1, 1));
        state = stick(state, "p2", rng.float(-1, 1), rng.float(-1, 1));
      }
      state = wait(state, 1);
    }
    expect(countBoard(state)).toEqual(state.cells);
    expect(state.cells.p1 + state.cells.p2).toBeLessThanOrEqual(CELL_COUNT);
  });
});

describe("76 splat race: the round result", () => {
  it("runs for exactly 45 s", () => {
    const almost = wait(fresh(), ROUND_STEPS - 1);
    expect(almost.done).toBe(false);
    expect(core.outcome(almost)).toBeNull();
    expect(core.view(almost, "p1").remaining).toBe(1);
    const done = wait(almost, 1);
    expect(done.done).toBe(true);
    expect(done.tick).toBe(ROUND_STEPS);
    expect(core.view(done, "p1").remaining).toBe(0);
  });

  it("gives the round to the seat with more cells", () => {
    const run = (seat: "p1" | "p2") => {
      let state = stick(fresh(), seat, 0, -1);
      state = wait(state, 300);
      state = stick(state, seat, 1, 0);
      return wait(state, ROUND_STEPS);
    };
    expect(core.outcome(run("p1"))).toEqual({ winner: "p1" });
    expect(core.outcome(run("p2"))).toEqual({ winner: "p2" });
  });

  it("calls two idle seats a drawn round, which gives no point", () => {
    const done = wait(fresh(), ROUND_STEPS);
    expect(done.cells.p1).toBe(done.cells.p2);
    expect(core.outcome(done)).toEqual({ winner: "draw" });
  });

  it("is locked once the round is over", () => {
    const done = wait(fresh(), ROUND_STEPS);
    expect(core.actor(done)).toBeNull();
    expect(core.isLegal(done, "p1", { type: "stick", x: 0, y: 0 })).toBe(false);
    expect(() => applyStick(done, "p1", { type: "stick", x: 0, y: 0 })).toThrow();
    expect(wait(done, 5)).toBe(done);
  });

  it("shows each seat the public board, both rollers, its own stick and the shares", () => {
    const state = wait(stick(stick(fresh(), "p1", 0.4, -0.2), "p2", 0.1, 0.1), 40);
    const view = core.view(state, "p2");
    expect(view.you).toBe("p2");
    expect(view.stick).toEqual({ x: 0.1, y: 0.1 });
    expect(core.view(state, "p1").stick).toEqual({ x: 0.4, y: -0.2 });
    expect(view.rollers).toEqual(state.rollers);
    expect(view.board).toBe(state.board);
    expect(view.shares.p1).toBeCloseTo(state.cells.p1 / CELL_COUNT, 10);
    expect(core.score?.(state)).toEqual(view.shares);
    expect(view.tick).toBe(40);
  });
});

describe("76 splat race: determinism", () => {
  it("gives the same state for the same inputs", () => {
    const play = () => {
      let state = fresh(3);
      state = send(state, "p1", { type: "stick", x: 0.7, y: -0.4 });
      state = wait(state, 200);
      state = send(state, "p2", { type: "stick", x: -0.2, y: 1 });
      return wait(state, 400);
    };
    expect(play()).toEqual(play());
  });
});
