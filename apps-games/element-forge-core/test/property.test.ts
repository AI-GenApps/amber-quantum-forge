import { describe, expect, it } from "vitest";
import {
  BOOK_MASK,
  bestOf,
  CATALYST,
  CATALYST_CAP_BONUS,
  CATALYST_EVERY,
  ELEMENT_COUNT,
  encodeMoves,
  type ForgeEvent,
  isOver,
  legalMoves,
  replay,
  type State,
  scoreOf,
} from "../src/index";
import { cornerBot, type Played, play, randomBot } from "./helpers";

const SEEDS = 240;

const tiles = (state: State) => state.board.filter((cell) => cell !== 0).length;
const catalystsOn = (state: State) => state.board.filter((cell) => cell === CATALYST).length;
/** Total "mass": a material of tier t weighs 2^t, which pair merges conserve. */
const mass = (state: State) =>
  state.board.reduce(
    (sum, cell) => (cell >= 1 && cell <= ELEMENT_COUNT ? sum + 2 ** (cell - 1) : sum),
    0,
  );

const checkGame = (played: Played): void => {
  const { states, events, moves } = played;
  expect(states).toHaveLength(moves.length + 1);
  for (let i = 0; i < moves.length; i += 1) {
    const before = states[i] as State;
    const after = states[i + 1] as State;
    const stepEvents = events[i] as ForgeEvent[];

    // No illegal states.
    expect(after.board).toHaveLength(16);
    expect(
      after.board.every((cell) => Number.isInteger(cell) && cell >= 0 && cell <= CATALYST),
    ).toBe(true);
    expect(after.moves).toBe(before.moves + 1);
    expect(tiles(after)).toBeGreaterThan(0);
    expect(legalMoves(before)).toContain(moves[i]);

    // Score is monotonic and equals the points of the merges.
    expect(after.score).toBeGreaterThanOrEqual(before.score);
    const merges = stepEvents.filter((e) => e.type === "merge");
    const points = merges.reduce((sum, e) => sum + (e.type === "merge" ? e.points : 0), 0);
    expect(after.score - before.score).toBe(points);

    // One spawn per move, tile conservation.
    const spawns = stepEvents.filter((e) => e.type === "spawn" || e.type === "catalyst");
    expect(spawns).toHaveLength(1);
    const catalystTurn = after.moves % CATALYST_EVERY === 0;
    expect(stepEvents.some((e) => e.type === "catalyst")).toBe(catalystTurn);
    expect(tiles(after)).toBe(tiles(before) - merges.length + 1);

    // Catalyst bookkeeping: spawned minus consumed.
    const catalystMerges = merges.filter((e) => e.type === "merge" && e.catalyst).length;
    expect(catalystsOn(after)).toBe(catalystsOn(before) + (catalystTurn ? 1 : 0) - catalystMerges);
    expect(after.catalysts).toBe(before.catalysts + catalystMerges);

    // Mass: pair merges conserve it; a catalyst adds the upgraded tile's old weight (nothing at the cap).
    let expectedMass = mass(before);
    for (const e of merges) {
      if (e.type === "merge" && e.catalyst && e.points !== CATALYST_CAP_BONUS)
        expectedMass += 2 ** (e.tier - 1);
    }
    for (const e of stepEvents) if (e.type === "spawn") expectedMass += 2 ** e.tier;
    expect(mass(after)).toBe(expectedMass);

    // Best tier and discoveries.
    expect(after.top).toBeGreaterThanOrEqual(before.top);
    const highest = Math.max(...after.board.filter((c) => c >= 1 && c <= ELEMENT_COUNT)) - 1;
    expect(after.top).toBe(highest);
    expect(after.discovered & ~BOOK_MASK).toBe(0);
    expect(after.discovered & before.discovered).toBe(before.discovered);
    for (const cell of after.board)
      if (cell >= 1 && cell <= ELEMENT_COUNT)
        expect(after.discovered & (1 << (cell - 1))).not.toBe(0);

    // isOver agrees with legalMoves, and `over` is announced exactly when true.
    expect(isOver(after)).toBe(legalMoves(after).length === 0);
    expect(stepEvents.some((e) => e.type === "over")).toBe(isOver(after));
  }
};

describe(`property tests over ${SEEDS} seeds`, () => {
  it("random play keeps every invariant until the game ends", () => {
    let finished = 0;
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const played = play(seed, randomBot(seed));
      checkGame(played);
      if (isOver(played.final)) finished += 1;
    }
    expect(finished).toBe(SEEDS);
  });

  it("corner play (long games) keeps every invariant and sees catalysts", () => {
    let catalystMerges = 0;
    let longest = 0;
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const played = play(seed, cornerBot);
      checkGame(played);
      catalystMerges += played.final.catalysts;
      longest = Math.max(longest, played.moves.length);
    }
    expect(catalystMerges).toBeGreaterThan(SEEDS);
    expect(longest).toBeGreaterThan(CATALYST_EVERY * 4);
  });

  it("every recorded game replays to exactly its live result", () => {
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const played = play(seed, seed % 2 === 0 ? cornerBot : randomBot(seed));
      const result = replay(seed, played.moves);
      expect(result).toEqual({
        valid: true,
        finished: isOver(played.final),
        score: scoreOf(played.final),
        best: bestOf(played.final),
        movesCount: played.moves.length,
      });
      expect(encodeMoves(played.moves)).toHaveLength(played.moves.length);
    }
  });
});
