import { checkCoreContract } from "@web-games/arcade-contract";
import { describe, expect, it } from "vitest";
import {
  CELL_COUNT,
  CELLS,
  core,
  DIRECTIONS,
  isOver,
  legalMoves,
  MAX_TIER,
  newGame,
  replay,
  rotateCell,
  type State,
  slideBoard,
  tierValue,
} from "../src/index";
import { playRandom } from "./helpers";

const SEEDS = Array.from({ length: 220 }, (_, i) => i * 7919 + 13);
const cache = new Map<number, ReturnType<typeof playRandom>>();
const gameOf = (seed: number) => {
  let game = cache.get(seed);
  if (game === undefined) {
    game = playRandom(newGame(seed), seed);
    cache.set(seed, game);
  }
  return game;
};
const units = (cells: readonly number[]) =>
  cells.reduce((sum, tier) => sum + (tier > 0 ? tierValue(tier) : 0), 0);

describe("properties over 220 random games", () => {
  it("never reaches an illegal state, and scores and tiers only grow", () => {
    for (const seed of SEEDS) {
      const game = gameOf(seed);
      let previous: State | undefined;
      for (const state of game.states) {
        expect(state.cells).toHaveLength(CELL_COUNT);
        expect(state.cells.every((t) => Number.isInteger(t) && t >= 0 && t <= MAX_TIER)).toBe(true);
        expect(state.best).toBe(Math.max(...state.cells, previous?.best ?? 0));
        expect(Math.max(...state.cells)).toBeGreaterThan(0);
        expect(JSON.parse(JSON.stringify(state))).toEqual(state);
        if (previous !== undefined) {
          expect(state.score).toBeGreaterThanOrEqual(previous.score);
          expect(state.best).toBeGreaterThanOrEqual(previous.best);
          expect(state.moves).toBe(previous.moves + 1);
        }
        previous = state;
      }
      const last = game.states.at(-1) as State;
      expect(isOver(last)).toBe(true);
      expect(legalMoves(last)).toEqual([]);
    }
  });

  it("conserves tile units: the board always holds exactly what was spawned", () => {
    for (const seed of SEEDS) {
      const game = gameOf(seed);
      let spawned = units((game.states[0] as State).cells);
      game.events.forEach((events, i) => {
        for (const e of events) if (e.type === "spawn") spawned += tierValue(e.tier);
        expect(units((game.states[i + 1] as State).cells)).toBe(spawned);
      });
    }
  });

  it("spawns exactly one tile per move, on a cell the slide left empty", () => {
    for (const seed of SEEDS) {
      const game = gameOf(seed);
      game.events.forEach((events, i) => {
        const before = game.states[i] as State;
        const after = game.states[i + 1] as State;
        const spawns = events.filter((e) => e.type === "spawn");
        expect(spawns).toHaveLength(1);
        const merges = events.filter((e) => e.type === "merge").length;
        const count = (s: State) => s.cells.filter((t) => t !== 0).length;
        expect(count(after)).toBe(count(before) - merges + 1);
        const touched = events.flatMap((e) =>
          e.type === "move" || e.type === "merge" ? [e.to] : [],
        );
        const spawn = spawns[0];
        if (spawn?.type === "spawn") expect(touched).not.toContain(spawn.cell);
      });
    }
  });

  it("scores exactly the gains of the merge events", () => {
    for (const seed of SEEDS) {
      const game = gameOf(seed);
      let score = 0;
      game.events.forEach((events, i) => {
        for (const e of events) if (e.type === "merge") score += e.gain;
        expect((game.states[i + 1] as State).score).toBe(score);
      });
    }
  });

  it("replays every recorded game to the same score and tier as live play", () => {
    for (const seed of SEEDS) {
      const game = gameOf(seed);
      const last = game.states.at(-1) as State;
      expect(replay(seed, game.moves)).toEqual({
        valid: true,
        finished: true,
        score: last.score,
        best: last.best,
        movesCount: game.moves.length,
      });
    }
  });

  it("slides symmetrically when the board is turned (sampled along every game)", () => {
    for (const seed of SEEDS.slice(0, 60)) {
      const game = gameOf(seed);
      game.states.forEach((state, i) => {
        if (i % 4 !== 0) return;
        const turned = new Array<number>(CELL_COUNT).fill(0);
        CELLS.forEach((_, cell) => {
          turned[rotateCell(cell, 1)] = state.cells[cell] as number;
        });
        for (const direction of DIRECTIONS) {
          const a = slideBoard(state.cells, direction);
          const b = slideBoard(turned, DIRECTIONS[(direction + 1) % 6] as 0);
          expect(b.gain).toBe(a.gain);
          expect(b.changed).toBe(a.changed);
          a.cells.forEach((tier, cell) => {
            expect(b.cells[rotateCell(cell, 1)]).toBe(tier);
          });
        }
      });
    }
  });

  it("satisfies the arcade contract on every seed", () => {
    for (const seed of SEEDS) {
      expect(checkCoreContract(core, { seed, maxMoves: 120 })).toEqual([]);
    }
  });

  it("lists exactly the directions that apply", () => {
    for (const seed of SEEDS.slice(0, 40)) {
      for (const state of playRandom(newGame(seed), seed, 40).states) {
        const legal = legalMoves(state);
        expect([...legal]).toEqual([...legal].sort());
        for (const direction of DIRECTIONS) {
          expect(legal.includes(direction)).toBe(slideBoard(state.cells, direction).changed);
        }
      }
    }
  });
});
