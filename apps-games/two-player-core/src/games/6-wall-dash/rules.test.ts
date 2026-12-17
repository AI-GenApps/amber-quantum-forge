import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match";
import {
  act,
  cell,
  custom,
  deepFreeze,
  fresh,
  makeRng,
  step,
  wall,
  wallList,
} from "./helpers.testkit";
import { core, meta as metadata, routeOf } from "./index";
import { STALL_TURNS, WALLS_PER_SEAT, type WallDashAction } from "./types";

const play = (state = fresh(), action: WallDashAction) => act(state, action);

describe("6 wall dash: setup and metadata", () => {
  it("names the game and its kind", () => {
    expect(core.id).toBe("6-wall-dash");
    expect(core.kind).toBe("turn");
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.passDevice).toBeUndefined();
    expect(metadata).toEqual({
      id: 6,
      slug: "wall-dash",
      name: "Wall Dash",
      arch: "GT",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core.bot).toBeDefined();
    expect(core.botThinkTicks).toEqual({ 1: 42, 2: 54, 3: 66 });
  });

  it("starts both pawns in the middle of their back rows with 7 walls each", () => {
    const state = fresh();
    expect(state.pawns).toEqual({ p1: cell(3, 6), p2: cell(3, 0) });
    expect(state.wallsLeft).toEqual({ p1: WALLS_PER_SEAT, p2: WALLS_PER_SEAT });
    expect(state.turn).toBe("p1");
    expect(core.actor(state)).toBe("p1");
    expect(core.outcome(state)).toBeNull();
    expect(fresh("p2").turn).toBe("p2");
    expect(routeOf(state, "p1")).toBe(6);
    expect(routeOf(state, "p2")).toBe(6);
  });

  it("lists 3 steps and 72 walls for the first move", () => {
    const actions = core.legalActions?.(fresh(), "p1") ?? [];
    expect(actions.filter((a) => a.kind === "move")).toHaveLength(3);
    expect(actions.filter((a) => a.kind === "wall")).toHaveLength(72);
    expect(core.legalActions?.(fresh(), "p2")).toEqual([]);
  });

  it("gives both seats the same view of the whole board and tells them who they are", () => {
    const state = act(fresh(), wall("flat", 2, 2));
    expect(core.view(state, "p1")).toMatchObject({ you: "p1", walls: state.walls, turn: "p2" });
    expect(core.view(state, "p2").you).toBe("p2");
    expect(core.view(state, "p2").pawns).toEqual(core.view(state, "p1").pawns);
  });
});

describe("6 wall dash: turns", () => {
  it("steps the pawn, passes the turn and does not change the old state", () => {
    const before = deepFreeze(fresh());
    const after = core.apply(before, "p1", step(cell(3, 5)), { rng: makeRng(1) });
    expect(after.pawns.p1).toBe(cell(3, 5));
    expect(after.turn).toBe("p2");
    expect(after.turns).toEqual({ p1: 1, p2: 0 });
    expect(before.pawns.p1).toBe(cell(3, 6));
    expect(after.last).toEqual({ seat: "p1", action: step(cell(3, 5)) });
  });

  it("places a wall, spends one from the supply and records who placed it", () => {
    const after = play(deepFreeze(fresh("p2")), wall("upright", 1, 4));
    expect(after.walls).toEqual([{ orient: "upright", row: 1, col: 4, seat: "p2" }]);
    expect(after.wallsLeft).toEqual({ p1: 7, p2: 6 });
    expect(after.turn).toBe("p1");
    expect(
      core.legalActions?.(after, "p1").some((a) => a.kind === "wall" && a.col === 4 && a.row === 1),
    ).toBe(false);
  });

  it("makes a wall across the pawns' column add a step to both routes", () => {
    const after = play(fresh(), wall("flat", 5, 3));
    expect(routeOf(after, "p1")).toBe(7);
    expect(routeOf(after, "p2")).toBe(7);
    expect(routeOf(play(fresh(), wall("flat", 2, 0)), "p1")).toBe(6);
  });

  it("scores nothing in the middle of a round", () => {
    expect(core.score).toBeUndefined();
  });
});

describe("6 wall dash: illegal input", () => {
  const state = fresh();
  const bad: [string, unknown][] = [
    ["a step two cells away", step(cell(3, 4))],
    ["a step to its own cell", step(cell(3, 6))],
    ["a diagonal step with no rival in the way", step(cell(4, 5))],
    ["a step off the board", step(-1)],
    ["a step past the last cell", step(49)],
    ["a fractional cell", step(38.5)],
    ["a cell that is not a number", step(Number.NaN)],
    ["a step onto the rival pawn", step(cell(3, 0))],
    ["a wall with a bad orientation", { kind: "wall", orient: "slanted", row: 1, col: 1 }],
    ["a wall off the board", wall("flat", 6, 0)],
    ["a wall at a negative anchor", wall("upright", 0, -1)],
    ["a wall with a fractional anchor", wall("flat", 1.5, 2)],
    ["an unknown action kind", { kind: "pass" }],
    ["null", null],
    ["a bare number", 7],
  ];
  it.each(bad)("refuses %s", (_name, action) => {
    expect(core.isLegal(state, "p1", action as WallDashAction)).toBe(false);
  });

  it("refuses the seat that is not on turn, and a wall on top of a wall", () => {
    expect(core.isLegal(state, "p2", step(cell(3, 1)))).toBe(false);
    const walled = play(state, wall("flat", 2, 2));
    expect(core.isLegal(walled, "p2", wall("flat", 2, 3))).toBe(false);
    expect(core.isLegal(walled, "p2", wall("upright", 2, 2))).toBe(false);
    expect(core.isLegal(walled, "p2", wall("flat", 2, 4))).toBe(true);
  });

  it("refuses a wall when the supply is empty and a wall that seals a pawn in", () => {
    expect(core.isLegal(custom({ wallsLeft: { p1: 0, p2: 7 } }), "p1", wall("flat", 2, 2))).toBe(
      false,
    );
    const nearlySealed = custom({
      walls: wallList([
        ["flat", 0, 0],
        ["flat", 0, 2],
        ["flat", 0, 4],
      ]),
    });
    expect(core.isLegal(nearlySealed, "p1", wall("upright", 0, 5))).toBe(false);
    expect(core.isLegal(nearlySealed, "p1", wall("upright", 3, 5))).toBe(true);
  });

  it("is accepted by the match runner only when legal", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    for (let i = 0; i < 200 && runner.state().match.phase !== "playing"; i += 1) runner.tick();
    expect(runner.submit("p2", step(cell(3, 1)))).toBe(false);
    expect(runner.submit("p1", step(cell(0, 0)))).toBe(false);
    expect(runner.submit("p1", step(cell(3, 5)))).toBe(true);
  });
});

describe("6 wall dash: winning", () => {
  it("gives seat 1 the round when its pawn reaches the top row", () => {
    const state = custom({ pawns: { p1: cell(3, 1), p2: cell(0, 0) } });
    const won = play(state, step(cell(3, 0)));
    expect(won.winner).toBe("p1");
    expect(won.endedBy).toBe("goal");
    expect(core.outcome(won)).toEqual({ winner: "p1" });
    expect(core.actor(won)).toBeNull();
    expect(core.legalActions?.(won, "p2")).toEqual([]);
    expect(core.isLegal(won, "p2", step(cell(1, 0)))).toBe(false);
  });

  it("gives seat 2 the round when its pawn reaches the bottom row", () => {
    const state = custom({ turn: "p2", pawns: { p1: cell(6, 6), p2: cell(2, 5) } });
    const won = play(state, step(cell(2, 6)));
    expect(core.outcome(won)).toEqual({ winner: "p2" });
  });

  it("wins by jumping onto the goal row over the rival pawn", () => {
    const state = custom({ pawns: { p1: cell(3, 2), p2: cell(3, 1) } });
    expect(core.isLegal(state, "p1", step(cell(3, 0)))).toBe(true);
    expect(core.outcome(play(state, step(cell(3, 0))))).toEqual({ winner: "p1" });
  });

  it("does not end the round on a wall, even one placed by the leader", () => {
    const state = custom({ pawns: { p1: cell(3, 1), p2: cell(0, 0) } });
    expect(core.outcome(play(state, wall("flat", 4, 4)))).toBeNull();
  });
});

describe("6 wall dash: the stall guard and draws", () => {
  const almost = (pawns: { p1: number; p2: number }, turn: "p1" | "p2" = "p2") =>
    custom({ turn, pawns, turns: { p1: STALL_TURNS, p2: STALL_TURNS - 1 } });

  it("ends a round after 60 turns per seat: the shorter route wins", () => {
    const seatOne = play(almost({ p1: cell(3, 3), p2: cell(0, 0) }), step(cell(1, 0)));
    expect(seatOne.endedBy).toBe("stall");
    expect(core.outcome(seatOne)).toEqual({ winner: "p1" });
    const seatTwo = play(almost({ p1: cell(0, 5), p2: cell(4, 4) }), step(cell(4, 5)));
    expect(core.outcome(seatTwo)).toEqual({ winner: "p2" });
  });

  it("calls equal routes a drawn round, and a drawn round a drawn match", () => {
    const drawn = play(almost({ p1: cell(5, 4), p2: cell(3, 2) }), step(cell(2, 2)));
    expect(drawn.winner).toBe("draw");
    expect(core.outcome(drawn)).toEqual({ winner: "draw" });
    expect(core.actor(drawn)).toBeNull();
  });

  it("does not stall before the limit", () => {
    const state = custom({ turn: "p2", turns: { p1: STALL_TURNS, p2: STALL_TURNS - 2 } });
    expect(play(state, step(cell(3, 1))).winner).toBeNull();
  });

  it("ends the match as a draw through the runner", () => {
    const runner = createMatchRunner({ core, seed: 5, mode: "friend", makeRng });
    runner.begin();
    for (let i = 0; i < 400 && runner.state().match.phase !== "playing"; i += 1) runner.tick();
    expect(runner.state().match.phase).toBe("playing");
    // Seat 1 and seat 2 shuffle sideways and back for 60 turns each: both routes stay equal.
    const dance = [
      ["p1", cell(2, 6)],
      ["p2", cell(2, 0)],
      ["p1", cell(3, 6)],
      ["p2", cell(3, 0)],
    ] as const;
    for (let i = 0; i < STALL_TURNS * 2; i += 1) {
      const [seat, to] = dance[i % 4] as (typeof dance)[number];
      expect(runner.submit(seat, step(to))).toBe(true);
    }
    expect(runner.state().match.lastOutcome).toEqual({ winner: "draw" });
    for (let i = 0; i < 400 && runner.state().match.phase !== "match-end"; i += 1) runner.tick();
    expect(runner.state().match.winner).toBe("draw");
  });
});
