import { describe, expect, it } from "vitest";
import { act, deepFreeze, fresh, makeRng, rolled, seedRolling } from "./helpers.testkit";
import {
  actionError,
  canMake,
  core,
  FULL_SCORE,
  isValidShut,
  meta as metadata,
  type ShutAction,
  type ShutState,
  standing,
  subsetsSumming,
  sumOf,
  view,
} from "./index";

const roll: ShutAction = { type: "roll" };
const shut = (...tiles: number[]): ShutAction => ({ type: "shut", tiles });

describe("92 shut the box: metadata and set-up", () => {
  it("describes the game for the catalog", () => {
    expect(metadata).toEqual({
      id: 92,
      slug: "shut-the-box",
      name: "Shut the Box",
      arch: "CD",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core.id).toBe("92-shut-the-box");
    expect(core.kind).toBe("turn");
    expect(core.match).toEqual({ pointsToWin: 2, maxRounds: 3 });
    expect(core.passDevice).toBeUndefined();
  });

  it("starts both rails with tiles 1 to 12 open and the first seat to roll", () => {
    for (const first of ["p1", "p2"] as const) {
      const state = fresh(first);
      expect(state.open.p1).toHaveLength(12);
      expect(state.open.p2).toEqual(state.open.p1);
      expect(core.actor(state)).toBe(first);
      expect(state.phase).toBe("roll");
      expect(sumOf(state.open.p1)).toBe(FULL_SCORE);
      expect(core.outcome(state)).toBeNull();
      expect(standing(state)).toEqual({ p1: 78, p2: 78 });
    }
  });
});

describe("92 shut the box: sets of tiles", () => {
  it("lists every set of open tiles that adds up to the roll", () => {
    expect(subsetsSumming([1, 2, 3, 4], 5)).toEqual([
      [1, 4],
      [2, 3],
    ]);
    expect(subsetsSumming([2, 3], 4)).toEqual([]);
    expect(subsetsSumming([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 12)).toHaveLength(15);
    expect(canMake([5, 6], 11)).toBe(true);
    expect(canMake([5, 6], 7)).toBe(false);
  });

  it("validates a shut: open, distinct, non-empty, the right sum", () => {
    expect(isValidShut([1, 2, 5], [1, 5], 6)).toBe(true);
    expect(isValidShut([1, 2, 5], [], 0)).toBe(false);
    expect(isValidShut([1, 2, 5], [3, 3], 6)).toBe(false);
    expect(isValidShut([1, 2, 5], [5, 5], 10)).toBe(false);
    expect(isValidShut([1, 2, 5], [1, 4], 5)).toBe(false);
    expect(isValidShut([1, 2, 5], [1.5, 4.5], 6)).toBe(false);
    expect(isValidShut([1, 2, 5], [2], 6)).toBe(false);
  });
});

describe("92 shut the box: rolling and shutting", () => {
  it("rolls two dice, 2 to 12, and waits for a shut when the roll can be made", () => {
    const state = act(fresh(), "p1", roll, seedRolling(7));
    expect(state.dice).not.toBeNull();
    const [a, b] = state.dice as readonly [number, number];
    expect(a + b).toBe(7);
    expect(state.phase).toBe("shut");
    expect(state.stuck).toBe(false);
    expect(core.legalActions?.(state, "p1")).toHaveLength(subsetsSumming(state.open.p1, 7).length);
  });

  it("shuts the chosen tiles and asks for the next roll", () => {
    const start = rolled(fresh(), [3, 4]);
    const next = act(start, "p1", shut(1, 6));
    expect(next.open.p1).toEqual([2, 3, 4, 5, 7, 8, 9, 10, 11, 12]);
    expect(next.open.p2).toHaveLength(12);
    expect(next.phase).toBe("roll");
    expect(core.actor(next)).toBe("p1");
  });

  it("never changes the state it is given", () => {
    const start = deepFreeze(rolled(fresh(), [3, 4]));
    expect(() => act(start, "p1", shut(7))).not.toThrow();
    const before = deepFreeze(fresh());
    expect(() => act(before, "p1", roll)).not.toThrow();
  });

  it("ends the turn by itself when the roll cannot be made, and hands over", () => {
    let state = rolled(fresh("p1"), [6, 6], [1, 2, 3]);
    state = { ...state, phase: "roll", dice: null };
    const seed = seedRolling(12);
    const after = act(state, "p1", roll, seed);
    expect(after.stuck).toBe(true);
    expect(after.dice).not.toBeNull();
    expect(after.scores.p1).toBe(6);
    expect(after.turn).toBe("p2");
    expect(after.phase).toBe("roll");
    expect(core.outcome(after)).toBeNull();
    expect(core.legalActions?.(after, "p1")).toEqual([]);
  });

  it("scores a box shut as 0 and gives the turn to the rival", () => {
    const state = rolled(fresh("p1"), [1, 2], [3]);
    const after = act(state, "p1", shut(3));
    expect(after.open.p1).toEqual([]);
    expect(after.scores.p1).toBe(0);
    expect(after.turn).toBe("p2");
    expect(view(after, "p2").target).toBe(0);
  });
});

describe("92 shut the box: deciding the round", () => {
  const secondSeatTurn = (firstScore: number, open: readonly number[]): ShutState => {
    const base = fresh("p1");
    return {
      ...base,
      turn: "p2",
      scores: { p1: firstScore, p2: null },
      open: { p1: [], p2: open },
    };
  };

  it("lets the second seat win the moment its open tiles fall below the first score", () => {
    const state = {
      ...secondSeatTurn(10, [1, 2, 3, 9]),
      phase: "shut" as const,
      dice: [4, 5] as const,
    };
    const after = act(state, "p2", shut(9));
    expect(after.open.p2).toEqual([1, 2, 3]);
    expect(after.scores.p2).toBe(6);
    expect(core.outcome(after)).toEqual({ winner: "p2" });
    expect(core.actor(after)).toBeNull();
  });

  it("keeps the second seat rolling while its score is not yet lower", () => {
    const state = {
      ...secondSeatTurn(5, [1, 2, 3, 9]),
      phase: "shut" as const,
      dice: [4, 5] as const,
    };
    const after = act(state, "p2", shut(9));
    expect(after.open.p2).toEqual([1, 2, 3]);
    expect(core.outcome(after)).toBeNull();
    expect(after.phase).toBe("roll");
    expect(after.turn).toBe("p2");
  });

  it("gives the round to the first seat when the second is stuck on a higher score", () => {
    const state = { ...secondSeatTurn(4, [8, 9]), phase: "roll" as const };
    const after = act(state, "p2", roll, seedRolling(2));
    expect(after.stuck).toBe(true);
    expect(after.scores.p2).toBe(17);
    expect(core.outcome(after)).toEqual({ winner: "p1" });
  });

  it("draws the round on equal scores", () => {
    const state = { ...secondSeatTurn(8, [8, 9]), phase: "roll" as const };
    const withNine = { ...state, open: { ...state.open, p2: [8] } };
    const after = act(withNine, "p2", roll, seedRolling(2));
    expect(after.scores.p2).toBe(8);
    expect(core.outcome(after)).toEqual({ winner: "draw" });
  });

  it("draws the round when both seats shut the box", () => {
    const state = {
      ...secondSeatTurn(0, [3]),
      phase: "shut" as const,
      dice: [1, 2] as const,
    };
    const after = act(state, "p2", shut(3));
    expect(core.outcome(after)).toEqual({ winner: "draw" });
  });

  it("lets the second seat beat a shut box only by shutting nothing less: it can at best draw", () => {
    const state = { ...secondSeatTurn(0, [3, 4]), phase: "shut" as const, dice: [1, 2] as const };
    const after = act(state, "p2", shut(3));
    expect(core.outcome(after)).toBeNull();
    expect(after.open.p2).toEqual([4]);
  });

  it("a whole round from the first roll to the result ends in a decided outcome", () => {
    const rng = makeRng(77);
    let state = fresh("p2", 77);
    let steps = 0;
    while (core.outcome(state) === null && steps < 500) {
      const seat = core.actor(state);
      if (seat === null || seat === "both") throw new Error("no actor");
      const options = core.legalActions?.(state, seat) ?? [];
      state = core.apply(state, seat, rng.pick(options), { rng });
      steps += 1;
    }
    expect(core.outcome(state)).not.toBeNull();
    expect(state.scores.p1).not.toBeNull();
    expect(state.scores.p2).not.toBeNull();
  });
});

describe("92 shut the box: illegal inputs", () => {
  it("refuses a roll while a shut is due, and a shut before a roll", () => {
    expect(actionError(rolled(fresh(), [3, 4]), "p1", roll)).toMatch(/shut tiles before rolling/);
    expect(actionError(fresh(), "p1", shut(1))).toMatch(/roll the dice first/);
  });

  it("refuses the seat that is not on turn", () => {
    expect(core.isLegal(fresh("p1"), "p2", roll)).toBe(false);
    expect(actionError(fresh("p1"), "p2", roll)).toMatch(/not this seat's turn/);
  });

  it("refuses tiles that do not match the roll, are shut, repeated or missing", () => {
    const state = rolled(fresh(), [3, 4], [1, 2, 3, 5, 7]);
    expect(core.isLegal(state, "p1", shut(7))).toBe(true);
    expect(core.isLegal(state, "p1", shut(2, 5))).toBe(true);
    expect(core.isLegal(state, "p1", shut(1, 6))).toBe(false); // 6 is already shut
    expect(core.isLegal(state, "p1", shut(3, 4))).toBe(false); // 4 is not open
    expect(core.isLegal(state, "p1", shut(5))).toBe(false); // wrong sum
    expect(core.isLegal(state, "p1", shut())).toBe(false);
    expect(core.isLegal(state, "p1", shut(7, 7))).toBe(false);
    expect(core.isLegal(state, "p1", shut(0, 7))).toBe(false);
    expect(actionError(state, "p1", { type: "shut", tiles: "7" as unknown as number[] })).toMatch(
      /must be a list/,
    );
  });

  it("refuses everything once the round is over", () => {
    const state = { ...fresh(), phase: "done" as const, winner: "p1" as const };
    expect(core.isLegal(state, "p1", roll)).toBe(false);
    expect(actionError(state, "p1", roll)).toMatch(/over/);
    expect(core.legalActions?.(state, "p1")).toEqual([]);
  });

  it("throws a clear error when apply is forced with an illegal action", () => {
    expect(() => act(fresh("p1"), "p2", roll)).toThrow(/shut the box: it is not this seat's turn/);
    expect(() => act(rolled(fresh(), [3, 4]), "p1", shut(1))).toThrow(/add up to the roll/);
  });

  it("lists nothing when the dice are missing in the shut phase", () => {
    const odd: ShutState = { ...fresh(), phase: "shut", dice: null };
    expect(core.legalActions?.(odd, "p1")).toEqual([]);
  });
});

describe("92 shut the box: views and determinism", () => {
  it("shows both rails, the dice and the first seat's score to either seat", () => {
    const state = rolled(fresh("p2"), [2, 6]);
    for (const seat of ["p1", "p2"] as const) {
      const v = core.view(state, seat);
      expect(v.you).toBe(seat);
      expect(v.firstSeat).toBe("p2");
      expect(v.open).toEqual(state.open);
      expect(v.dice).toEqual([2, 6]);
      expect(v.target).toBeNull();
    }
  });

  it("gives the same round for the same seed and a different one for another", () => {
    const a = act(fresh("p1", 5), "p1", roll, 5);
    const b = act(fresh("p1", 5), "p1", roll, 5);
    expect(b).toEqual(a);
    const rolls = new Set(
      Array.from({ length: 40 }, (_, seed) =>
        (act(fresh(), "p1", roll, seed).dice ?? []).join("-"),
      ),
    );
    expect(rolls.size).toBeGreaterThan(5);
  });
});
