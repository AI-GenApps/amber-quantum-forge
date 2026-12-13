import { IllegalMoveError } from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import {
  applyMove,
  goalMet,
  highestTier,
  iceLeft,
  isOver,
  legalMoves,
  levelDef,
  MOVE_CAP,
  OPEN_RULES,
  parseRows,
  rulesFor,
  starsFor,
  stepWith,
} from "../src/index";
import { spawnTile } from "../src/spawn";
import { L, R, rowsOfState, stateOf } from "./helpers";

const level = (id: number, rows: string[], extra = {}) =>
  stateOf(rows, { mode: "level", level: id, ...extra });
const BLANK = ["....", "....", "....", "...."];
const withRow = (row: string, ...rest: string[]) => [row, ...(rest.length ? rest : BLANK.slice(1))];

describe("goal: reach a tier", () => {
  const goal = { kind: "tier", tier: 4 } as const;

  it("is met when the best tier reaches the target, not before", () => {
    expect(goalMet(goal, { cells: [], best: 3, score: 0 })).toBe(false);
    expect(goalMet(goal, { cells: [], best: 4, score: 0 })).toBe(true);
    expect(goalMet(goal, { cells: [], best: 5, score: 0 })).toBe(true);
    expect(goalMet(null, { cells: [], best: 12, score: 999 })).toBe(false);
  });

  it("wins the level the moment the merge creates the tier (level 1, tier 4)", () => {
    const step = applyMove(level(1, withRow("33..")), L);
    expect(step.state.status).toBe("won");
    expect(step.state.best).toBe(4);
    expect(isOver(step.state)).toBe(true);
    expect(legalMoves(step.state)).toEqual([]);
    expect(step.events.at(-1)).toEqual({ type: "won", stars: 3 });
  });

  it("does not spawn a tile on the winning move", () => {
    const step = applyMove(level(1, withRow("33..")), L);
    expect(rowsOfState(step.state)).toEqual(["4...", "....", "....", "...."]);
    expect(step.events.some((e) => e.type === "spawn")).toBe(false);
  });

  it("keeps playing one tier short of the goal", () => {
    const step = applyMove(level(1, withRow("22..")), L);
    expect(step.state.status).toBe("playing");
    expect(step.events.some((e) => e.type === "spawn")).toBe(true);
  });
});

describe("goal: clear all ice", () => {
  it("counts ice and is met only at zero", () => {
    expect(iceLeft(parseRows(["**..", "..*.", "....", "...."], 4))).toBe(3);
    expect(goalMet({ kind: "ice" }, { cells: [21], best: 0, score: 0 })).toBe(false);
    expect(goalMet({ kind: "ice" }, { cells: [0, 1], best: 0, score: 0 })).toBe(true);
  });

  it("wins when the last ice melts (level 9)", () => {
    const step = applyMove(level(9, ["1.1*", "....", "....", "...."]), R);
    expect(step.state.status).toBe("won");
    expect(iceLeft(step.state.cells)).toBe(0);
    expect(step.events.map((e) => e.type)).toContain("iceBreak");
  });

  it("does not win while some ice is left", () => {
    const step = applyMove(level(9, ["1.1*", "....", "....", "*..."]), R);
    expect(step.state.status).toBe("playing");
    expect(iceLeft(step.state.cells)).toBe(1);
  });
});

describe("goal: reach a score", () => {
  it("is met at or above the target (level 14, score 180)", () => {
    expect(goalMet({ kind: "score", score: 180 }, { cells: [], best: 0, score: 179 })).toBe(false);
    expect(goalMet({ kind: "score", score: 180 }, { cells: [], best: 0, score: 180 })).toBe(true);
  });

  it("wins on the merge that pays the last points", () => {
    const state = level(14, ["44..", "....", "....", "...."], { score: 140, moves: 3 });
    const step = applyMove(state, L);
    expect(step.state.score).toBe(188);
    expect(step.state.status).toBe("won");
  });

  it("counts ice and lock bonuses in the score", () => {
    const step = applyMove(level(14, ["1.1*", "....", "....", "...."]), R);
    expect(step.state.score).toBe(6 + 10);
  });
});

describe("stars", () => {
  const stars: [number, number] = [11, 15];
  it("gives three, two or one star by the number of moves", () => {
    expect([1, 11].map((m) => starsFor(m, stars))).toEqual([3, 3]);
    expect([12, 15].map((m) => starsFor(m, stars))).toEqual([2, 2]);
    expect([16, 99].map((m) => starsFor(m, stars))).toEqual([1, 1]);
    expect(starsFor(5, null)).toBe(0);
  });

  it("awards the level's own thresholds at the moment of the win (level 1: 11 / 15)", () => {
    const win = (before: number) =>
      applyMove(level(1, withRow("33.."), { moves: before }), L).state;
    expect(win(9).stars).toBe(3);
    expect(win(10).stars).toBe(3);
    expect(win(11).stars).toBe(2);
    expect(win(14).stars).toBe(2);
    expect(win(15).stars).toBe(1);
    expect(win(18).stars).toBe(1);
  });

  it("is zero while playing and in the open modes", () => {
    expect(applyMove(level(1, withRow("22..")), L).state.stars).toBe(0);
    expect(applyMove(stateOf(["22..", "....", "....", "...."]), L).state.stars).toBe(0);
  });
});

describe("move limits", () => {
  it("loses when the limit is reached without the goal (level 1 allows 20 moves)", () => {
    expect(levelDef(1).moveLimit).toBe(20);
    const step = applyMove(level(1, withRow("22.."), { moves: 19 }), L);
    expect(step.state.status).toBe("outOfMoves");
    expect(step.events.at(-1)).toEqual({ type: "lost", reason: "outOfMoves" });
    expect(isOver(step.state)).toBe(true);
  });

  it("still plays on at one move below the limit", () => {
    expect(applyMove(level(1, withRow("22.."), { moves: 18 }), L).state.status).toBe("playing");
  });

  it("lets a win on the very last move count", () => {
    const step = applyMove(level(1, withRow("33.."), { moves: 19 }), L);
    expect(step.state.status).toBe("won");
    expect(step.state.stars).toBe(1);
  });

  it("stops endless and daily games at the move cap", () => {
    const capped = applyMove(stateOf(["1.1.", "....", "....", "...."], { moves: MOVE_CAP - 1 }), L);
    expect(capped.state.status).toBe("outOfMoves");
    expect(OPEN_RULES.moveLimit).toBe(MOVE_CAP);
  });
});

describe("losing by being stuck", () => {
  it("ends the game when the spawn fills the last cell and nothing can merge", () => {
    const state = level(1, ["2323", "3232", "2323", "3.23"], { moves: 2 });
    const step = applyMove(state, L);
    expect(step.state.status).toBe("stuck");
    expect(rowsOfState(step.state)[3]).toBe("3231");
    expect(step.events.at(-1)).toEqual({ type: "lost", reason: "stuck" });
    expect(legalMoves(step.state)).toEqual([]);
  });

  it("refuses every move once the game is over", () => {
    const over = applyMove(level(1, withRow("33..")), L).state;
    for (const move of [0, 1, 2, 3]) expect(() => applyMove(over, move)).toThrow(IllegalMoveError);
  });
});

describe("spawns", () => {
  it("level 6 spawns after every second move only", () => {
    expect(rulesFor({ mode: "level", level: 6 }).spawnEvery).toBe(2);
    const start = level(6, ["1...", "....", "....", "2..."]);
    const one = applyMove(start, R);
    expect(one.events.some((e) => e.type === "spawn")).toBe(false);
    const two = applyMove(one.state, L);
    expect(two.events.filter((e) => e.type === "spawn")).toHaveLength(1);
  });

  it("only spawns the level's tiers on empty cells", () => {
    const step = applyMove(level(1, ["1...", "....", "....", "...."]), R);
    const spawn = step.events.find((e) => e.type === "spawn");
    expect(spawn).toMatchObject({ tier: 1 });
    expect(highestTier(step.state.cells)).toBe(1);
  });

  it("draws nothing when there is no free cell or no tier", () => {
    const full = parseRows(["1111", "2222", "3333", "4444"], 4);
    expect(spawnTile(full, 99, [1])).toEqual({ cells: full, rng: 99, spawned: null });
    expect(spawnTile([0, 0], 99, [])).toEqual({ cells: [0, 0], rng: 99, spawned: null });
  });

  it("stepWith with its own rules follows them", () => {
    const rules = {
      goal: { kind: "tier", tier: 2 },
      moveLimit: 5,
      spawnEvery: 0,
      spawnTiers: [1],
      stars: [1, 2],
    } as const;
    const step = stepWith(stateOf(["1.1.", "....", "....", "...."]), L, rules);
    expect(step.state.status).toBe("won");
    expect(step.state.stars).toBe(3);
  });
});

describe("illegal moves", () => {
  it("rejects non-directions and swipes that change nothing", () => {
    const state = stateOf(["1...", "....", "....", "...."]);
    for (const bad of [-1, 4, 1.5, Number.NaN, "1", null, undefined, { illegal: true }]) {
      expect(() => applyMove(state, bad as unknown as number)).toThrow(IllegalMoveError);
    }
    expect(() => applyMove(state, L)).toThrow(IllegalMoveError);
    expect(legalMoves(state)).toEqual([1, 2]);
  });
});
