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
  type StepResult,
  type VersionedSave,
} from "@web-games/arcade-contract";

/**
 * A test-only core whose legality depends on the seed: at every step one of the four moves is
 * forbidden, chosen by the seeded RNG. A move list recorded on one board is therefore almost never
 * valid on another, which is what lets the tests prove the server replays against ITS daily seed.
 */
export const FAKE_GAME_ID = "fake-game";
export const FAKE_TURNS = 6;
const KINDS = 4;

type Move = number;
interface State {
  readonly rng: number;
  readonly moves: number;
  readonly score: number;
  readonly best: number;
}
interface Save extends VersionedSave {
  readonly coins: number;
}

const forbiddenMove = (state: State): number => rngInt(state.rng, KINDS).value;
const isOver = (state: State): boolean => state.moves >= FAKE_TURNS;

export const fakeCore: GameCore<State, Move, Save> = {
  gameId: FAKE_GAME_ID,
  saveVersion: 2,
  dailyOptions: {},
  newGame: (seed): State => ({ rng: rngFrom(seed), moves: 0, score: 0, best: 0 }),
  applyMove: (state, move): StepResult<State> => {
    const draw = rngInt(state.rng, KINDS);
    if (isOver(state) || !Number.isInteger(move) || move < 0 || move >= KINDS) {
      throw new IllegalMoveError();
    }
    if (move === draw.value) throw new IllegalMoveError("forbidden move");
    const gain = (move + 1) * 10;
    return {
      state: {
        rng: draw.state,
        moves: state.moves + 1,
        score: state.score + gain,
        best: Math.max(state.best, gain),
      },
      events: [],
    };
  },
  legalMoves: (state) =>
    isOver(state)
      ? []
      : Array.from({ length: KINDS }, (_, move) => move).filter(
          (move) => move !== forbiddenMove(state),
        ),
  isOver,
  scoreOf: (state) => state.score,
  bestOf: (state) => state.best,
  replay: (seed, moves, options) => replayWith(fakeCore, seed, moves, options),
  encodeMoves: (moves) => encodeInts(moves),
  decodeMoves: (encoded): DecodeResult<Move> => {
    const ints = decodeInts(encoded);
    return ints === null
      ? { ok: false, error: "not an encoded move list" }
      : { ok: true, moves: ints };
  },
  emptySave: () => ({ version: 2, coins: 0 }),
  validateSave: (input): SaveResult<Save> => {
    if (typeof input !== "object" || input === null || Array.isArray(input)) {
      return { ok: false, error: "save must be an object" };
    }
    const { version, coins } = input as Record<string, unknown>;
    if (version !== 2) return { ok: false, error: "unsupported save version" };
    if (typeof coins !== "number" || !Number.isInteger(coins) || coins < 0) {
      return { ok: false, error: "coins must be an integer >= 0" };
    }
    return { ok: true, value: { version: 2, coins } };
  },
  dailySeed: (utcDate) => dailySeedFor(FAKE_GAME_ID, utcDate),
};

/** The best (highest-scoring) full legal game on a board: every turn plays the strongest legal move. */
export const playGame = (
  seed: number,
  pick: (legal: readonly number[], turn: number) => number = (legal) => Math.max(...legal),
): { moves: number[]; score: number } => {
  let state = fakeCore.newGame(seed);
  const moves: number[] = [];
  while (!fakeCore.isOver(state)) {
    const move = pick(fakeCore.legalMoves(state), moves.length);
    moves.push(move);
    state = fakeCore.applyMove(state, move).state;
  }
  return { moves, score: fakeCore.scoreOf(state) };
};
