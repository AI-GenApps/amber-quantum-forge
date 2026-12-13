import {
  type DecodeResult,
  dailySeedFor,
  decodeInts,
  encodeInts,
  type GameCore,
  IllegalMoveError,
  replayWith,
  rngFrom,
  rngInt,
  type SaveResult,
  type VersionedSave,
} from "../../src/index";

/** A toy core for the contract tests: add 1, 2 or 3 and collect a seeded bonus until 20. */
export interface CounterState {
  readonly total: number;
  readonly bonus: number;
  readonly rng: number;
}
export type CounterMove = 0 | 1 | 2;
export interface CounterSave extends VersionedSave {
  readonly games: number;
}
export type CounterOptions = { goal: number };

const GOAL = 20;

const newGame = (seed: number, options?: CounterOptions): CounterState => {
  void options;
  return { total: 0, bonus: 0, rng: rngFrom(seed) };
};
const isOver = (s: CounterState): boolean => s.total >= GOAL;

export const counterCore: GameCore<CounterState, CounterMove, CounterSave, CounterOptions> = {
  gameId: "counter-test",
  saveVersion: 2,
  dailyOptions: { goal: GOAL },
  newGame,
  applyMove(state, move) {
    if (isOver(state) || ![0, 1, 2].includes(move)) throw new IllegalMoveError();
    const draw = rngInt(state.rng, 2);
    const next = {
      total: state.total + move + 1,
      bonus: state.bonus + draw.value,
      rng: draw.state,
    };
    return { state: next, events: [{ type: "add" }] };
  },
  legalMoves: (s) => (isOver(s) ? [] : [0, 1, 2]),
  isOver,
  scoreOf: (s) => s.total + s.bonus,
  bestOf: (s) => s.bonus,
  replay: (seed, moves, options) => replayWith(counterCore, seed, moves, options),
  encodeMoves: (moves) => encodeInts(moves),
  decodeMoves(encoded): DecodeResult<CounterMove> {
    const ints = decodeInts(encoded);
    if (ints === null || ints.some((n) => n > 2)) return { ok: false, error: "bad moves" };
    return { ok: true, moves: ints as CounterMove[] };
  },
  emptySave: () => ({ version: 2, games: 0 }),
  validateSave(input): SaveResult<CounterSave> {
    if (typeof input !== "object" || input === null) return { ok: false, error: "not an object" };
    const { version, games } = input as Record<string, unknown>;
    if (typeof games !== "number" || (version !== 1 && version !== 2)) {
      return { ok: false, error: "bad save" };
    }
    return { ok: true, value: { version: 2, games } };
  },
  dailySeed: (date) => dailySeedFor("counter-test", date),
};
