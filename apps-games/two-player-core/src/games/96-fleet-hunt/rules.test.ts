import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match";
import {
  act,
  cell,
  deepFreeze,
  fireAt,
  fleetA,
  fleetB,
  fleetCells,
  fresh,
  makeRng,
  placed,
  ship,
  waterOf,
} from "./helpers.testkit";
import {
  core,
  type FleetHuntAction,
  fleetError,
  meta as metadata,
  randomFleet,
  sunkShips,
} from "./index";

describe("96 fleet hunt: setup and metadata", () => {
  it("names the game, its kind and its hand-off flag", () => {
    expect(core.id).toBe("96-fleet-hunt");
    expect(core.kind).toBe("turn");
    expect(core.passDevice).toBe(true);
    expect(core.match).toEqual({ pointsToWin: 1, maxRounds: 1 });
    expect(core.bot).toBeDefined();
    expect(metadata).toEqual({
      id: 96,
      slug: "fleet-hunt",
      name: "Fleet Hunt",
      arch: "GT",
      minTouchPoints: 1,
      hasBot: true,
    });
  });

  it("starts in placement with the first seat to place", () => {
    const state = fresh("p2");
    expect(state.phase).toBe("placement");
    expect(core.actor(state)).toBe("p2");
    expect(core.outcome(state)).toBeNull();
    expect(core.legalActions?.(state, "p2")).toEqual([]);
    expect(core.score?.(state)).toEqual({ p1: 0, p2: 0 });
  });
});

describe("96 fleet hunt: placement", () => {
  it("takes the first fleet, hands over, takes the second, and the first seat fires first", () => {
    let state = act(fresh("p1"), { kind: "fleet", ships: fleetA() });
    expect(state.phase).toBe("placement");
    expect(core.actor(state)).toBe("p2");
    expect(core.view(state, "p2").placed).toEqual({ p1: true, p2: false });
    state = act(state, { kind: "fleet", ships: fleetB() });
    expect(state.phase).toBe("shooting");
    expect(core.actor(state)).toBe("p1");
  });

  it("lets seat 2 place first when it starts, and then fire first", () => {
    const state = placed("p2");
    expect(state.phase).toBe("shooting");
    expect(core.actor(state)).toBe("p2");
  });

  it("accepts fleets whose ships touch, and any random fleet", () => {
    const touching = [
      ship(0, 0, 4, true),
      ship(1, 0, 3, true),
      ship(2, 0, 3, true),
      ship(3, 0, 2, true),
    ];
    expect(fleetError(touching)).toBeNull();
    expect(core.isLegal(fresh(), "p1", { kind: "fleet", ships: touching })).toBe(true);
    for (let seed = 1; seed <= 40; seed += 1)
      expect(fleetError(randomFleet(makeRng(seed)))).toBeNull();
  });

  it("stores its own copy of the fleet, with no extra fields", () => {
    const ships = fleetA().map((s) => ({ ...s, secret: "x" }));
    const state = act(fresh(), { kind: "fleet", ships });
    expect(JSON.stringify(state.fleets.p1)).not.toContain("secret");
    expect(state.fleets.p1).toEqual(fleetA());
  });

  const bad: [string, unknown][] = [
    ["three ships", fleetA().slice(0, 3)],
    ["five ships", [...fleetA(), ship(7, 0, 2, true)]],
    [
      "wrong lengths",
      [ship(0, 0, 4, true), ship(2, 0, 4, true), ship(4, 0, 3, true), ship(6, 0, 2, true)],
    ],
    [
      "a ship over the right edge",
      [ship(0, 5, 4, true), ship(2, 0, 3, true), ship(4, 0, 3, true), ship(6, 0, 2, true)],
    ],
    [
      "a ship over the bottom edge",
      [ship(5, 0, 4, false), ship(0, 2, 3, true), ship(0, 4, 3, false), ship(6, 6, 2, true)],
    ],
    [
      "a ship at a negative position",
      [ship(-1, 0, 4, false), ship(2, 0, 3, true), ship(4, 0, 3, true), ship(6, 0, 2, true)],
    ],
    [
      "overlapping ships",
      [ship(0, 0, 4, true), ship(0, 2, 3, true), ship(4, 0, 3, true), ship(6, 0, 2, true)],
    ],
    [
      "a fractional position",
      [ship(0.5, 0, 4, true), ship(2, 0, 3, true), ship(4, 0, 3, true), ship(6, 0, 2, true)],
    ],
    [
      "a ship that is not an object",
      [null, ship(2, 0, 3, true), ship(4, 0, 3, true), ship(6, 0, 2, true)],
    ],
    [
      "a horizontal flag that is not a boolean",
      [
        { row: 0, col: 0, length: 4, horizontal: 1 },
        ship(2, 0, 3, true),
        ship(4, 0, 3, true),
        ship(6, 0, 2, true),
      ],
    ],
    ["a fleet that is not a list", "ships"],
  ];
  it.each(bad)("refuses a fleet with %s", (_name, ships) => {
    const action = { kind: "fleet", ships } as unknown as FleetHuntAction;
    expect(core.isLegal(fresh(), "p1", action)).toBe(false);
    expect(() => core.apply(fresh(), "p1", action, { rng: makeRng(1) })).toThrow(/fleet hunt:/);
  });

  it("refuses a shot before the fleets are placed, and a fleet out of turn", () => {
    expect(core.isLegal(fresh(), "p1", { kind: "fire", cell: 0 })).toBe(false);
    expect(core.isLegal(fresh(), "p2", { kind: "fleet", ships: fleetA() })).toBe(false);
    expect(core.isLegal(fresh(), "p1", null as unknown as FleetHuntAction)).toBe(false);
  });

  it("refuses a second fleet from a seat that already placed", () => {
    const state = act(fresh(), { kind: "fleet", ships: fleetA() });
    expect(core.isLegal(state, "p1", { kind: "fleet", ships: fleetA() })).toBe(false);
  });
});

describe("96 fleet hunt: shooting", () => {
  it("answers miss, hit and sunk, and passes the turn after every shot, even a hit", () => {
    let state = placed();
    const water = waterOf(fleetB())[0] as number;
    state = fireAt(state, water);
    expect(state.last).toEqual({ seat: "p1", shot: { cell: water, result: "miss" } });
    expect(core.actor(state)).toBe("p2");
    state = fireAt(state, waterOf(fleetA())[0] as number);
    // fleetB: the 2-ship lies on row 0, columns 5 and 6.
    state = fireAt(state, cell(0, 5));
    expect(state.last?.shot.result).toBe("hit");
    expect(core.actor(state)).toBe("p2");
    state = fireAt(state, waterOf(fleetA())[1] as number);
    state = fireAt(state, cell(0, 6));
    expect(state.last?.shot.result).toBe("sunk");
    expect(core.score?.(state)).toEqual({ p1: 1, p2: 0 });
    expect(core.actor(state)).toBe("p2");
  });

  it("reveals the outline of a ship only when it is sunk", () => {
    let state = placed();
    state = fireAt(state, cell(0, 5));
    state = fireAt(state, waterOf(fleetA())[0] as number);
    expect(core.view(state, "p1").sunk).toEqual([]);
    state = fireAt(state, cell(0, 6));
    state = fireAt(state, waterOf(fleetA())[1] as number);
    expect(core.view(state, "p1").sunk).toEqual([ship(0, 5, 2, true)]);
  });

  it("refuses a cell that was already fired at, and cells off the grid", () => {
    const state = fireAt(placed(), 10);
    const next = fireAt(state, 20);
    expect(core.isLegal(next, "p1", { kind: "fire", cell: 10 })).toBe(false);
    expect(core.isLegal(next, "p1", { kind: "fire", cell: 11 })).toBe(true);
    for (const bad of [-1, 64, 1.5, Number.NaN, "3" as unknown as number]) {
      expect(core.isLegal(next, "p1", { kind: "fire", cell: bad })).toBe(false);
    }
    expect(core.isLegal(next, "p2", { kind: "fire", cell: 11 })).toBe(false);
    expect(core.isLegal(next, "p1", { kind: "fleet", ships: fleetA() })).toBe(false);
  });

  it("lists every unfired cell for the seat on turn", () => {
    const state = fireAt(placed(), 5);
    expect(core.legalActions?.(state, "p1")).toEqual([]);
    const mine = core.legalActions?.(state, "p2") ?? [];
    expect(mine).toHaveLength(64);
    const after = fireAt(fireAt(state, 6), 9);
    expect(core.legalActions?.(after, "p2")).toHaveLength(63);
  });

  it("does not change the state it was given", () => {
    const state = deepFreeze(placed());
    expect(() =>
      core.apply(state, "p1", { kind: "fire", cell: 3 }, { rng: makeRng(1) }),
    ).not.toThrow();
  });
});

describe("96 fleet hunt: winning", () => {
  /** Seat 1 fires at every cell of seat 2's fleet; seat 2 fires at water. */
  const sinkAll = (stopBefore = 0) => {
    let state = placed();
    const targets = fleetCells(fleetB());
    const water = waterOf(fleetA());
    for (let i = 0; i < targets.length - stopBefore; i += 1) {
      state = fireAt(state, targets[i] as number);
      if (core.outcome(state) === null) state = fireAt(state, water[i] as number);
    }
    return state;
  };

  it("gives the round to the seat that sinks all four ships, with no extra turn for the loser", () => {
    const state = sinkAll();
    expect(state.winner).toBe("p1");
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.actor(state)).toBeNull();
    expect(core.legalActions?.(state, "p2")).toEqual([]);
    expect(core.isLegal(state, "p2", { kind: "fire", cell: 30 })).toBe(false);
    expect(core.score?.(state)).toEqual({ p1: 4, p2: 0 });
    expect(core.view(state, "p2").winner).toBe("p1");
  });

  it("is not over while one cell of one ship is left", () => {
    const state = sinkAll(1);
    expect(core.outcome(state)).toBeNull();
    expect(core.score?.(state)).toEqual({ p1: 3, p2: 0 });
  });

  it("lets seat 2 win too", () => {
    let state = placed();
    const targets = fleetCells(fleetA());
    const water = waterOf(fleetB());
    state = fireAt(state, water[0] as number);
    for (let i = 0; i < targets.length; i += 1) {
      state = fireAt(state, targets[i] as number);
      if (core.outcome(state) === null) state = fireAt(state, water[i + 1] as number);
    }
    expect(core.outcome(state)).toEqual({ winner: "p2" });
  });

  it("has no draw: a full board of shots always ends with a winner", () => {
    let state = placed();
    for (let i = 0; i < 64 && core.outcome(state) === null; i += 1) {
      state = fireAt(state, i);
      if (core.outcome(state) === null) state = fireAt(state, 63 - i);
    }
    expect(core.outcome(state)?.winner).not.toBe("draw");
    expect(core.outcome(state)).not.toBeNull();
  });

  it("sunkShips counts a ship only when every cell was fired", () => {
    const fired = new Set(fleetCells(fleetB()).slice(0, 4));
    expect(sunkShips(fleetB(), fired)).toHaveLength(1);
    expect(sunkShips(fleetB(), new Set())).toEqual([]);
  });
});

describe("96 fleet hunt: hidden information", () => {
  it("never shows the rival fleet: views of two different rival fleets are identical until a ship sinks", () => {
    const a = placed("p1", fleetA(), fleetB());
    const b = placed("p1", fleetA(), randomFleet(makeRng(5)));
    const miss = fleetCells(fleetB()).concat(fleetCells(randomFleet(makeRng(5))));
    const water = Array.from({ length: 64 }, (_, i) => i).find((i) => !miss.includes(i)) as number;
    expect(core.view(fireAt(a, water), "p1")).toEqual(core.view(fireAt(b, water), "p1"));
    expect(core.view(a, "p1")).toEqual(core.view(b, "p1"));
  });

  it("shows the rival fleet nowhere in the text of the view, even mid-game", () => {
    let state = placed();
    state = fireAt(state, cell(4, 0));
    const text = JSON.stringify(core.view(state, "p1"));
    expect(text).not.toContain('"ships"');
    expect(core.view(state, "p1").fleet).toEqual(fleetA());
    expect(core.view(state, "p1").sunk).toEqual([]);
  });

  it("shows each seat the shots on its own grid with their answers", () => {
    let state = placed();
    state = fireAt(state, cell(0, 5));
    state = fireAt(state, cell(0, 0));
    expect(core.view(state, "p2").incoming).toEqual([{ cell: cell(0, 5), result: "hit" }]);
    expect(core.view(state, "p1").incoming).toEqual([{ cell: cell(0, 0), result: "hit" }]);
    expect(core.view(state, "p1").shots).toEqual([{ cell: cell(0, 5), result: "hit" }]);
    expect(core.view(state, "p1").you).toBe("p1");
    expect(core.view(state, "p2").you).toBe("p2");
  });

  it("hides a fleet that has not been placed yet", () => {
    const state = act(fresh(), { kind: "fleet", ships: fleetA() });
    expect(core.view(state, "p2").fleet).toBeNull();
    expect(core.view(state, "p2").sunk).toEqual([]);
    expect(core.view(state, "p1").fleet).toEqual(fleetA());
  });
});

describe("96 fleet hunt: the pass-the-device hand-off in a friend match", () => {
  it("holds for the other seat after every action until the device is released", () => {
    const runner = createMatchRunner({ core, seed: 9, mode: "friend", makeRng });
    runner.begin();
    for (let i = 0; i < 400 && runner.state().match.phase !== "playing"; i += 1) runner.tick();
    const first = runner.state().game?.turn ?? "p1";
    const second = first === "p1" ? "p2" : "p1";
    expect(runner.submit(first, { kind: "fleet", ships: fleetA() })).toBe(true);
    expect(runner.state().holdFor).toBe(second);
    expect(runner.submit(second, { kind: "fleet", ships: fleetB() })).toBe(false);
    runner.release();
    expect(runner.submit(second, { kind: "fleet", ships: fleetB() })).toBe(true);
    expect(runner.state().holdFor).toBe(first);
    runner.release();
    expect(runner.submit(first, { kind: "fire", cell: cell(0, 5) })).toBe(true);
    expect(runner.view(first)?.shots).toEqual([{ cell: cell(0, 5), result: "hit" }]);
  });
});
