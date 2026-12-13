import { describe, expect, it } from "vitest";
import {
  activeRows,
  applyMove,
  isFrozenCell,
  isOver,
  legalMoves,
  MAX_TIDE,
  swipesUntilRise,
  TIDE_PERIOD,
} from "../src/index";
import { board, DOWN, LEFT, play, RIGHT, rows, UP } from "./helpers";

const EMPTY = [0, 0, 0, 0];
const types = (events: readonly { type: string }[]) => events.map((e) => e.type);
const find = <T = { type: string }>(events: readonly { type: string }[], type: string) =>
  events.find((e) => e.type === type) as T | undefined;

describe("tide rise cadence", () => {
  it("is a pure function of the swipe count until a big merge happens", () => {
    const { states } = play(5, (legal, turn) => legal[turn % legal.length] as 0, 24);
    for (const state of states) {
      if (state.top < 6) expect(state.tide).toBe(Math.min(MAX_TIDE, Math.floor(state.swipes / 8)));
    }
    expect(states.length).toBeGreaterThan(9);
    expect(states[7]?.tide).toBe(0);
    expect(states[8]?.tide).toBe(1);
  });

  it("rises on swipe 8 and again on swipe 16, and reports it", () => {
    const first = board([[1, 0, 0, 0], EMPTY, EMPTY, EMPTY], { swipes: 7 });
    const step = applyMove(first, DOWN);
    expect(step.state.swipes).toBe(8);
    expect(step.state.tide).toBe(1);
    expect(find(step.events, "tide-rise")).toMatchObject({ tide: 1 });

    const second = board([[1, 0, 0, 0], EMPTY, EMPTY, EMPTY], { swipes: 15, tide: 1 });
    const again = applyMove(second, RIGHT);
    expect(again.state.tide).toBe(2);
    expect(find(again.events, "tide-rise")).toMatchObject({ tide: 2 });
  });

  it("does not rise on the swipes in between", () => {
    for (const swipes of [0, 1, 6, 8, 9, 14]) {
      const state = board([[1, 0, 0, 0], EMPTY, EMPTY, EMPTY], { swipes, tide: 0 });
      const step = applyMove(state, RIGHT);
      const rose = step.state.swipes % TIDE_PERIOD === 0;
      expect(types(step.events).includes("tide-rise")).toBe(rose);
      expect(step.state.tide).toBe(rose ? 1 : 0);
    }
  });

  it("never rises above two rows", () => {
    for (const swipes of [23, 31, 39]) {
      const state = board([[1, 0, 0, 0], EMPTY, EMPTY, EMPTY], { swipes, tide: 2 });
      const step = applyMove(state, RIGHT);
      expect(step.state.tide).toBe(2);
      expect(types(step.events)).not.toContain("tide-rise");
    }
  });

  it("freezes the tiles of the row it covers and lists them", () => {
    const state = board([EMPTY, EMPTY, [1, 0, 0, 0], [2, 0, 4, 0]], { swipes: 7 });
    const step = applyMove(state, RIGHT);
    expect(step.state.tide).toBe(1);
    expect(find<{ frozen: number[] }>(step.events, "tide-rise")?.frozen).toEqual([14, 15]);
  });

  it("counts down to the next rise for the interface", () => {
    const at = (swipes: number, tide = 0) => board([EMPTY, EMPTY, EMPTY, EMPTY], { swipes, tide });
    expect(swipesUntilRise(at(0))).toBe(8);
    expect(swipesUntilRise(at(7))).toBe(1);
    expect(swipesUntilRise(at(8, 1))).toBe(8);
    expect(swipesUntilRise(at(20, 2))).toBe(0);
  });

  it("describes which cells are under water", () => {
    expect(activeRows(0)).toBe(4);
    expect(activeRows(2)).toBe(2);
    expect([0, 7, 8, 11, 12, 15].map((cell) => isFrozenCell(1, cell))).toEqual([
      false,
      false,
      false,
      false,
      true,
      true,
    ]);
    expect(isFrozenCell(2, 8)).toBe(true);
    expect(isFrozenCell(2, 7)).toBe(false);
    expect(isFrozenCell(0, 15)).toBe(false);
  });
});

describe("frozen tiles block movement and cannot merge", () => {
  it("stops a sliding tile at the water line even over an empty submerged cell", () => {
    const state = board([[1, 0, 0, 0], EMPTY, EMPTY, [0, 3, 0, 0]], { tide: 1 });
    const step = applyMove(state, DOWN);
    expect(step.state.board[8]).toBe(1);
    expect(step.state.board[12]).toBe(0);
    expect(rows(step.state)[3]).toEqual([0, 3, 0, 0]);
  });

  it("does not merge a tile with an equal frozen tile below it", () => {
    const state = board([EMPTY, EMPTY, [2, 0, 0, 0], [2, 0, 0, 0]], { tide: 1 });
    expect(legalMoves(state)).toEqual([UP, RIGHT]);
    expect(() => applyMove(state, DOWN)).toThrow();
    const up = applyMove(state, UP);
    expect(up.state.board[12]).toBe(2);
    expect(up.state.score).toBe(0);
  });

  it("keeps frozen tiles in place and unchanged for every swipe", () => {
    const state = board(
      [
        [1, 1, 2, 0],
        [0, 2, 2, 0],
        [3, 0, 3, 0],
        [4, 4, 5, 0],
      ],
      { tide: 1 },
    );
    for (const move of legalMoves(state)) {
      const step = applyMove(state, move);
      expect(rows(step.state)[3]).toEqual([4, 4, 5, 0]);
      const merges = step.events.filter((e) => e.type === "merge") as { at: number }[];
      expect(merges.some((e) => e.at >= 12)).toBe(false);
    }
  });

  it("slides inside the dry rows only when two rows are under water", () => {
    const state = board(
      [
        [0, 1, 0, 1],
        [1, 0, 0, 0],
        [5, 5, 0, 0],
        [6, 6, 0, 0],
      ],
      { tide: 2 },
    );
    const step = applyMove(state, LEFT);
    expect(rows(step.state).slice(2)).toEqual([
      [5, 5, 0, 0],
      [6, 6, 0, 0],
    ]);
    expect(step.state.board[0]).toBe(2);
    expect(step.state.board[4]).toBe(1);
  });

  it("makes an unchanged dry area an illegal swipe even if frozen tiles could move", () => {
    const state = board([[1, 2, 3, 4], EMPTY, [1, 0, 0, 0], [0, 0, 0, 2]], { tide: 2 });
    expect(legalMoves(state)).toEqual([DOWN]);
    expect(() => applyMove(state, LEFT)).toThrow();
  });
});

describe("recede on a big merge", () => {
  it("recedes one row when a merge creates tier 6, and thaws that row", () => {
    const state = board([[5, 5, 0, 0], EMPTY, EMPTY, [1, 2, 0, 3]], { tide: 1, swipes: 3 });
    const step = applyMove(state, LEFT);
    expect(step.state.tide).toBe(0);
    expect(find(step.events, "tide-recede")).toMatchObject({ tide: 0, thawed: [12, 13, 15] });
    expect(step.state.top).toBe(6);
  });

  it("recedes for tiers above 6 as well, but not for tier 5", () => {
    const seven = board([[6, 6, 0, 0], EMPTY, EMPTY, [1, 0, 0, 0]], { tide: 1 });
    expect(applyMove(seven, LEFT).state.tide).toBe(0);
    const five = board([[4, 4, 0, 0], EMPTY, EMPTY, [1, 0, 0, 0]], { tide: 1 });
    const step = applyMove(five, LEFT);
    expect(step.state.tide).toBe(1);
    expect(types(step.events)).not.toContain("tide-recede");
  });

  it("recedes only one row per swipe, even with two big merges", () => {
    const wet = board([[5, 5, 0, 0], [5, 5, 0, 0], EMPTY, EMPTY], { tide: 2 });
    const step = applyMove(wet, LEFT);
    expect(step.events.filter((e) => e.type === "merge")).toHaveLength(2);
    expect(step.state.tide).toBe(1);
    expect(step.events.filter((e) => e.type === "tide-recede")).toHaveLength(1);
  });

  it("does nothing to a tide that is already at zero", () => {
    const state = board([[5, 5, 0, 0], EMPTY, EMPTY, EMPTY]);
    const step = applyMove(state, LEFT);
    expect(step.state.tide).toBe(0);
    expect(types(step.events)).not.toContain("tide-recede");
  });

  it("thaws the highest submerged row first and keeps the bottom row frozen", () => {
    const state = board([[5, 5, 0, 0], EMPTY, [1, 0, 2, 0], [3, 3, 0, 4]], { tide: 2, swipes: 3 });
    const step = applyMove(state, LEFT);
    expect(step.state.tide).toBe(1);
    expect(find<{ thawed: number[] }>(step.events, "tide-recede")?.thawed).toEqual([8, 10]);
    expect(isFrozenCell(step.state.tide, 8)).toBe(false);
    expect(isFrozenCell(step.state.tide, 12)).toBe(true);
    expect(rows(step.state)[3]).toEqual([3, 3, 0, 4]);
  });

  it("lets thawed tiles move and merge on the next swipe", () => {
    const state = board([[5, 5, 0, 0], EMPTY, [2, 0, 2, 0], [3, 0, 0, 0]], { tide: 2, swipes: 3 });
    const receded = applyMove(state, LEFT).state;
    expect(receded.tide).toBe(1);
    const next = applyMove(receded, LEFT);
    expect(next.state.board[8]).toBe(3);
    expect(next.events).toContainEqual({ type: "merge", at: 8, tier: 3, points: 8 });
  });

  it("recedes before it rises when both happen on the same swipe", () => {
    const state = board([[5, 5, 0, 0], EMPTY, EMPTY, [1, 0, 0, 0]], { tide: 1, swipes: 7 });
    const step = applyMove(state, LEFT);
    expect(step.state.tide).toBe(1);
    expect(types(step.events).filter((t) => t.startsWith("tide"))).toEqual([
      "tide-recede",
      "tide-rise",
    ]);
  });

  it("spawns only above the water that is left after the move", () => {
    const state = board([[5, 5, 0, 0], EMPTY, EMPTY, EMPTY], { tide: 0, swipes: 7 });
    for (let rng = 0; rng < 40; rng += 1) {
      const step = applyMove({ ...state, rng }, LEFT);
      const spawn = find<{ at: number }>(step.events, "spawn") as { at: number };
      expect(spawn.at).toBeLessThan(12);
    }
  });
});

describe("game over with frozen rows", () => {
  const dry = [
    [1, 2, 1, 2],
    [2, 1, 2, 1],
  ];

  it("is over when the dry rows are locked, though frozen tiles could still merge or move", () => {
    const state = board([...dry, [3, 3, 0, 0], [4, 4, 0, 0]], { tide: 2 });
    expect(legalMoves(state)).toEqual([]);
    expect(isOver(state)).toBe(true);
  });

  it("is over with one frozen row holding empty cells", () => {
    const state = board(
      [
        [1, 2, 1, 2],
        [2, 1, 2, 1],
        [1, 2, 1, 2],
        [0, 0, 5, 5],
      ],
      { tide: 1 },
    );
    expect(isOver(state)).toBe(true);
  });

  it("is not over when only the dry rows can still merge", () => {
    const state = board(
      [
        [1, 1, 3, 2],
        [2, 4, 2, 4],
        [3, 3, 0, 0],
        [4, 4, 0, 0],
      ],
      { tide: 2 },
    );
    expect(isOver(state)).toBe(false);
    expect(legalMoves(state)).toEqual([RIGHT, LEFT]);
  });

  it("ends the game when the rising water leaves no room and no merge", () => {
    const state = board(
      [
        [1, 2, 1, 2],
        [2, 1, 2, 1],
        [1, 2, 1, 2],
        [0, 3, 0, 0],
      ],
      { swipes: 7 },
    );
    const step = applyMove(state, LEFT);
    expect(step.state.tide).toBe(1);
    expect(types(step.events)).toContain("tide-rise");
    expect(types(step.events)).not.toContain("spawn");
    expect(types(step.events).at(-1)).toBe("game-over");
    expect(isOver(step.state)).toBe(true);
  });

  it("is not over after a rise that leaves a merge, even without a free cell", () => {
    const state = board(
      [
        [1, 2, 1, 2],
        [2, 1, 2, 1],
        [2, 4, 1, 4],
        [1, 1, 3, 4],
      ],
      { swipes: 7 },
    );
    const step = applyMove(state, LEFT);
    expect(step.state.tide).toBe(1);
    expect(types(step.events)).not.toContain("spawn");
    expect(isOver(step.state)).toBe(false);
    expect(legalMoves(step.state)).toEqual([UP, DOWN]);
  });
});
