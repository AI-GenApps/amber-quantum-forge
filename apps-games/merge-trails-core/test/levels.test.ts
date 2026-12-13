import { describe, expect, it } from "vitest";
import { solveLevel } from "../scripts/solver";
import {
  allLevels,
  applyMove,
  CHAPTER_NAMES,
  decodeMoves,
  encodeMoves,
  ICE,
  isLevelId,
  isOver,
  KEY,
  LEVEL_BASES,
  LEVEL_COUNT,
  type LevelBase,
  LOCK,
  levelDef,
  levelSeed,
  MAX_TIER,
  newGame,
  parseRows,
  replay,
  rowsOf,
  startLevel,
} from "../src/index";
import { cellToChar, charToCell } from "../src/levels/parse";

const defs = allLevels();
const count = (cells: readonly number[], kind: number) => cells.filter((c) => c === kind).length;

describe("the campaign", () => {
  it("has 40 levels in 5 chapters of 8 with 4x4 and 5x5 boards", () => {
    expect(LEVEL_COUNT).toBe(40);
    expect(defs).toHaveLength(40);
    expect(defs.map((d) => d.id)).toEqual(Array.from({ length: 40 }, (_, i) => i + 1));
    expect(CHAPTER_NAMES).toHaveLength(5);
    for (const chapter of [1, 2, 3, 4, 5]) {
      expect(defs.filter((d) => d.chapter === chapter)).toHaveLength(8);
    }
    expect(new Set(defs.map((d) => d.size))).toEqual(new Set([4, 5]));
    expect(defs.filter((d) => d.size === 4)).toHaveLength(24);
    expect(new Set(defs.map((d) => d.name)).size).toBe(40);
    expect(new Set(defs.map((d) => d.seed)).size).toBe(40);
  });

  it("uses all three goals, ice, stones, locks and keys", () => {
    expect(new Set(defs.map((d) => d.goal.kind))).toEqual(new Set(["tier", "ice", "score"]));
    const all = defs.map((d) => parseRows(d.rows, d.size));
    for (const kind of [ICE, 20, LOCK, KEY]) expect(all.some((c) => count(c, kind) > 0)).toBe(true);
  });

  it("answers range errors for ids that are not levels", () => {
    for (const bad of [0, 41, -1, 1.5, Number.NaN]) {
      expect(isLevelId(bad)).toBe(false);
      expect(() => levelDef(bad)).toThrow(RangeError);
    }
    expect(isLevelId(40)).toBe(true);
    expect(levelSeed(3)).toBe(levelSeed(3));
    expect(levelSeed(3)).not.toBe(levelSeed(4));
  });

  it("round-trips the map notation", () => {
    for (const def of defs)
      expect(rowsOf(parseRows(def.rows, def.size), def.size)).toEqual(def.rows);
    expect(charToCell("c")).toBe(MAX_TIER);
    expect(cellToChar(1)).toBe("1");
    expect(() => charToCell("?")).toThrow(RangeError);
    expect(() => cellToChar(99)).toThrow(RangeError);
    expect(() => parseRows(["..", ".."], 3)).toThrow(RangeError);
    expect(() => parseRows(["...", "..", "..."], 3)).toThrow(RangeError);
  });
});

describe.each(defs.map((d) => [d.id, d] as const))("level %i", (_id, def) => {
  const cells = parseRows(def.rows, def.size);

  it("is well formed", () => {
    expect(def.rows).toHaveLength(def.size);
    expect(def.name.length).toBeGreaterThan(2);
    expect(def.spawnEvery).toBeGreaterThanOrEqual(1);
    expect(def.spawnTiers.every((t) => Number.isInteger(t) && t >= 1 && t <= 3)).toBe(true);
    expect(def.stars[0]).toBeGreaterThanOrEqual(1);
    expect(def.stars[0]).toBeLessThanOrEqual(def.stars[1]);
    expect(def.stars[1]).toBeLessThan(def.moveLimit);
    if (def.goal.kind === "tier") {
      expect(def.goal.tier).toBeGreaterThan(Math.max(...def.spawnTiers));
      expect(def.goal.tier).toBeLessThanOrEqual(MAX_TIER);
    }
    if (def.goal.kind === "ice") expect(count(cells, ICE)).toBeGreaterThan(0);
    if (def.goal.kind === "score") expect(def.goal.score).toBeGreaterThan(0);
    // A lock needs a key to open it.
    if (count(cells, LOCK) > 0) expect(count(cells, KEY)).toBeGreaterThanOrEqual(1);
  });

  it("starts playable and not yet won", () => {
    const state = newGame(def.seed, { mode: "level", level: def.id });
    expect(state.status).toBe("playing");
    expect(state.size).toBe(def.size);
    expect(state.level).toBe(def.id);
  });

  it("is solvable: the stored solution wins with three stars inside the move limit", () => {
    const decoded = decodeMoves(def.solution);
    expect(decoded.ok).toBe(true);
    const moves = decoded.ok ? decoded.moves : [];
    expect(moves.length).toBeGreaterThan(0);
    expect(moves.length).toBeLessThanOrEqual(def.stars[0]);
    let state = newGame(def.seed, { mode: "level", level: def.id });
    for (const move of moves) {
      expect(isOver(state)).toBe(false);
      state = applyMove(state, move).state;
    }
    expect(state.status).toBe("won");
    expect(state.stars).toBe(3);
    expect(state.moves).toBe(moves.length);
    const result = replay(def.seed, moves, { mode: "level", level: def.id });
    expect(result).toMatchObject({ valid: true, finished: true, score: state.score });
    expect(encodeMoves(moves)).toBe(def.solution);
  });
});

describe("the solver script", () => {
  it("finds the shortest win in its beam and reports nothing when the depth is too small", () => {
    const base = LEVEL_BASES[0] as LevelBase;
    const found = solveLevel(base, 500, 40);
    expect(found.moves?.length).toBeGreaterThan(0);
    expect(found.expanded).toBeGreaterThan(0);
    expect(solveLevel(base, 500, 3).moves).toBeNull();
    expect(solveLevel(base, 500, 40)).toEqual(found);
  });

  it("reproduces the stored solutions of the quick levels (tuning is in sync)", () => {
    for (const id of [9, 17, 20, 22]) {
      const def = levelDef(id);
      const found = solveLevel(LEVEL_BASES[id - 1] as LevelBase, 6000, 80);
      expect(encodeMoves(found.moves ?? [])).toBe(def.solution);
    }
  });

  it("proves the lock matters: with a stone instead, levels 20 and 22 cannot be won", () => {
    for (const id of [20, 22]) {
      const base = LEVEL_BASES[id - 1] as LevelBase;
      const noLock = {
        ...base,
        rows: base.rows.map((r) => r.replaceAll("L", "#").replaceAll("K", "1")),
      };
      expect(solveLevel(base, 3000, 60).moves).not.toBeNull();
      expect(solveLevel(noLock, 3000, 60).moves).toBeNull();
    }
  });

  it("starts a level from a map with the rules it is given", () => {
    const base = LEVEL_BASES[0] as LevelBase;
    const state = startLevel(
      base,
      { goal: base.goal, moveLimit: 3, spawnEvery: 1, spawnTiers: [1], stars: null },
      5,
    );
    expect(state.mode).toBe("level");
    expect(state.status).toBe("playing");
  });
});
