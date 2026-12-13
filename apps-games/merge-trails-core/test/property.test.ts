import { describe, expect, it } from "vitest";
import {
  EMPTY,
  ICE,
  isOver,
  isTier,
  KEY,
  LEVEL_COUNT,
  LOCK,
  legalMoves,
  levelSeed,
  MAX_TIER,
  type Options,
  replay,
  STONE,
  type State,
  type TrailEvent,
} from "../src/index";
import { type Played, randomGame } from "./helpers";

const VALID = new Set<number>([EMPTY, STONE, ICE, LOCK, KEY]);
const mass = (cells: readonly number[]) =>
  cells.reduce((sum, c) => sum + (isTier(c) ? 2 ** (c - 1) : 0), 0);
const where = (cells: readonly number[], kind: number) =>
  cells.flatMap((c, i) => (c === kind ? [i] : []));
const near = (a: number, b: number, size: number) => {
  const dr = Math.abs(Math.floor(a / size) - Math.floor(b / size));
  const dc = Math.abs((a % size) - (b % size));
  return dr + dc === 1;
};

/** Every rule the core promises, checked on every step of one recorded game. */
const check = (g: Played): void => {
  g.moves.forEach((move, i) => {
    const before = g.states[i] as State;
    const after = g.states[i + 1] as State;
    const events = g.events[i] as TrailEvent[];
    const size = before.size;

    // No illegal state: valid codes, same board shape, JSON stays JSON.
    expect(after.cells).toHaveLength(size * size);
    for (const c of after.cells) expect(VALID.has(c) || (c >= 1 && c <= MAX_TIER)).toBe(true);
    expect(JSON.parse(JSON.stringify(after))).toEqual(after);

    // Score and best never go down; one more move; the move was listed as legal.
    expect(after.score).toBeGreaterThanOrEqual(before.score);
    expect(after.best).toBeGreaterThanOrEqual(before.best);
    expect(after.moves).toBe(before.moves + 1);
    expect(legalMoves(before)).toContain(move);

    // Stones never move and never vanish.
    expect(where(after.cells, STONE)).toEqual(where(before.cells, STONE));

    // Tile conservation: merges keep the mass, only spawns add some.
    const spawned = events.flatMap((e) => (e.type === "spawn" ? [2 ** (e.tier - 1)] : []));
    expect(mass(after.cells)).toBe(mass(before.cells) + spawned.reduce((a, b) => a + b, 0));
    expect(events.filter((e) => e.type === "spawn").length).toBeLessThanOrEqual(1);

    // Ice only appears at the start and only breaks next to a merge of this very move.
    const merges = events.flatMap((e) => (e.type === "merge" ? [e.cell] : []));
    const broken = events.flatMap((e) => (e.type === "iceBreak" ? [e.cell] : []));
    const iceBefore = where(before.cells, ICE);
    const iceAfter = where(after.cells, ICE);
    expect(iceBefore.filter((c) => !iceAfter.includes(c)).sort()).toEqual([...broken].sort());
    expect(iceAfter.every((c) => iceBefore.includes(c))).toBe(true);
    for (const cell of broken) {
      expect(merges.some((m) => near(m, cell, size))).toBe(true);
    }
    // A merge next to ice always melts it.
    for (const cell of iceBefore) {
      if (merges.some((m) => near(m, cell, size))) expect(broken).toContain(cell);
    }

    // Locks only open when a key is used up there; keys are never created.
    const opened = events.flatMap((e) => (e.type === "lockOpen" ? [e.cell] : []));
    const locksBefore = where(before.cells, LOCK);
    const locksAfter = where(after.cells, LOCK);
    expect(locksBefore.filter((c) => !locksAfter.includes(c)).sort()).toEqual([...opened].sort());
    expect(locksAfter.every((c) => locksBefore.includes(c))).toBe(true);
    expect(where(before.cells, KEY).length - where(after.cells, KEY).length).toBe(opened.length);

    // The game is over exactly when no move is legal.
    expect(isOver(after)).toBe(legalMoves(after).length === 0);
  });

  // Replay of the recorded game equals live play.
  const last = g.states.at(-1) as State;
  expect(replay(g.seed, g.moves, g.options)).toMatchObject({
    valid: true,
    score: last.score,
    best: last.best,
    finished: isOver(last),
  });
};

describe("property tests over many seeds", () => {
  it("endless 4x4: 250 seeds", () => {
    for (let seed = 0; seed < 250; seed += 1) check(randomGame(seed, {}, 160));
  });

  it("endless 5x5: 100 seeds", () => {
    for (let seed = 1000; seed < 1100; seed += 1)
      check(randomGame(seed, { mode: "endless", size: 5 }, 160));
  });

  it("daily boards (stones, ice, lock, key): 250 seeds", () => {
    for (let seed = 5000; seed < 5250; seed += 1) check(randomGame(seed, { mode: "daily" }, 160));
  });

  it("all 40 levels with their own seed and five more seeds each: 240 games", () => {
    for (let id = 1; id <= LEVEL_COUNT; id += 1) {
      const options: Options = { mode: "level", level: id };
      check(randomGame(levelSeed(id), options, 120));
      for (let extra = 1; extra <= 5; extra += 1) check(randomGame(id * 100 + extra, options, 120));
    }
  });

  it("random play ends games: stuck or out of moves, never in an invalid state", () => {
    const g = randomGame(9, { mode: "endless" }, 5000);
    expect(isOver(g.states.at(-1) as State)).toBe(true);
    expect(["stuck", "outOfMoves"]).toContain((g.states.at(-1) as State).status);
  });
});
