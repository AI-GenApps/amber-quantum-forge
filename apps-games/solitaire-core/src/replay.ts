import { decodeMoves } from "./codec";
import { newGame } from "./deal";
import { applyMove, isWon } from "./game";
import {
  type DealSpec,
  defaultOptions,
  type GameOptions,
  type GameState,
  isValidSeed,
  MOVE_KINDS,
  type Move,
  type VariantId,
} from "./types";

export type ReplayErrorCode =
  | "bad-deal"
  | "bad-encoding"
  | "bad-move"
  | "illegal-move"
  | "after-win";

export interface ReplayError {
  readonly code: ReplayErrorCode;
  readonly index: number;
  readonly message: string;
}

export interface ReplaySuccess {
  readonly ok: true;
  readonly state: GameState;
  readonly moves: number;
  readonly score: number;
  readonly won: boolean;
}

export interface ReplayFailure {
  readonly ok: false;
  readonly error: ReplayError;
}

export type ReplayResult = ReplaySuccess | ReplayFailure;

const fail = (code: ReplayErrorCode, index: number, message: string): ReplayFailure => ({
  ok: false,
  error: { code, index, message },
});

const wellFormed = (m: unknown): m is Move => {
  if (typeof m !== "object" || m === null) return false;
  const move = m as Record<string, unknown>;
  return (
    typeof move.kind === "string" &&
    (MOVE_KINDS as readonly string[]).includes(move.kind) &&
    Number.isInteger(move.from) &&
    Number.isInteger(move.to) &&
    Number.isInteger(move.count)
  );
};

export const replay = (deal: DealSpec, input: readonly Move[] | string): ReplayResult => {
  if (!isValidSeed(deal.seed)) return fail("bad-deal", -1, "seed out of range");
  let moves: readonly Move[];
  if (typeof input === "string") {
    const decoded = decodeMoves(input);
    if (!decoded.ok) return fail("bad-encoding", decoded.index, "move list cannot be decoded");
    moves = decoded.moves;
  } else {
    moves = input;
  }
  let state = newGame(deal);
  for (let index = 0; index < moves.length; index++) {
    const next = moves[index];
    if (!wellFormed(next)) return fail("bad-move", index, "malformed move");
    if (isWon(state)) return fail("after-win", index, "move after the deal was won");
    const applied = applyMove(state, next);
    if (applied === null) return fail("illegal-move", index, `illegal ${next.kind} move`);
    state = applied;
  }
  return { ok: true, state, moves: state.moves, score: state.score, won: isWon(state) };
};

export const replayFor = (
  variant: VariantId,
  seed: number,
  moves: readonly Move[] | string,
  options: GameOptions = defaultOptions(variant),
): ReplayResult => {
  if (options.variant !== variant) return fail("bad-deal", -1, "options do not match variant");
  return replay({ options, seed }, moves);
};
