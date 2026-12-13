import { isSquareAttacked } from "../attacks";
import { createPosition, parseFen } from "../fen";
import { legalMoves } from "../movegen";
import { makeMove, unmakeMove } from "../position";
import { fnv1a, mulberry32, nextInt, type Rng } from "../rng";
import {
  BISHOP,
  BLACK,
  KING,
  KNIGHT,
  type Move,
  MoveFlag,
  PAWN,
  type Position,
  packMove,
  QUEEN,
  WHITE,
} from "../types";
import { countPieces, parsePlacement, squaresPlacement } from "./placement";
import { GENERATOR_VERSION, MAX_PIECES, MIN_PIECES, type TrainingTier, tierConfig } from "./tiers";

export interface TrainingPosition {
  readonly fen: string;
  readonly placement: string;
  readonly pieces: number;
  readonly tier: TrainingTier;
  readonly studySeconds: number;
  readonly seed: number;
  readonly generatorVersion: number;
}

const MAX_PLIES = 240;
const ATTEMPTS = 24;
const VALUES = [0, 1, 3, 3, 5, 9, 0];
const CENTRAL_FILES = [2, 3, 4, 5];

const worth = (piece: number): number => VALUES[piece & 7] ?? 0;

const weigh = (position: Position, move: Move, plies: number, hunting: boolean): number => {
  const { board, turn } = position;
  const piece = board[move.from] ?? 0;
  const type = piece & 7;
  const victim = move.flags & MoveFlag.EnPassant ? PAWN : (board[move.to] ?? 0) & 7;
  let weight = 10;
  if (victim !== 0) weight += hunting ? 40 + worth(victim) * 10 : 10;
  if (move.promotion !== 0) weight += move.promotion === QUEEN ? 30 : -9;
  const backRank = turn === WHITE ? 0 : 7;
  const homeRank = move.from >> 3 === backRank;
  if ((type === KNIGHT || type === BISHOP) && homeRank) weight += 20;
  if (type === PAWN && CENTRAL_FILES.includes(move.from & 7)) weight += 12;
  if (type === KING) weight = hunting && plies < 30 ? 3 : 8;
  if (type >= 4 && type < 6 && plies < 16) weight = Math.min(weight, 5);
  const undo = makeMove(position, move);
  const exposed = isSquareAttacked(board, move.to, turn === WHITE ? BLACK : WHITE);
  unmakeMove(position, move, undo);
  if (exposed && worth(victim) < worth(piece)) weight = Math.floor(weight / 4);
  return Math.max(1, weight);
};

const choose = (moves: readonly Move[], weights: readonly number[], rng: Rng): Move => {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let roll = nextInt(rng, total);
  for (let i = 0; i < moves.length; i++) {
    roll -= weights[i] ?? 0;
    if (roll < 0) return moves[i] as Move;
  }
  return moves[moves.length - 1] as Move;
};

const pickMove = (position: Position, plies: number, target: number, rng: Rng): Move | null => {
  const count = countPieces(position.board);
  const quiet = count <= target;
  const hunting = count > target;
  let moves = legalMoves(position)
    .filter((move) => !(move.flags & MoveFlag.Castle))
    .sort((a, b) => packMove(a) - packMove(b));
  if (quiet) {
    const calm = moves.filter((move) => !(move.flags & (MoveFlag.Capture | MoveFlag.EnPassant)));
    if (calm.length > 0) moves = calm;
  }
  if (moves.length === 0) return null;
  return choose(
    moves,
    moves.map((move) => weigh(position, move, plies, hunting)),
    rng,
  );
};

const withTurn = (board: ArrayLike<number>, turn: 0 | 1): string | null => {
  const fen = `${squaresPlacement(board)} ${turn === WHITE ? "w" : "b"} - - 0 1`;
  return parseFen(fen).ok ? fen : null;
};

const finish = (position: Position, target: number, rng: Rng): string | null => {
  const board = Array.from(position.board);
  while (countPieces(board) > target) {
    const removable: number[] = [];
    for (let square = 0; square < 64; square++) {
      const piece = board[square] ?? 0;
      if (piece !== 0 && (piece & 7) !== KING) removable.push(square);
    }
    if (removable.length === 0) break;
    board[removable[nextInt(rng, removable.length)] as number] = 0;
  }
  return withTurn(board, position.turn) ?? withTurn(board, position.turn === WHITE ? BLACK : WHITE);
};

const play = (target: number, rng: Rng): string | null => {
  const position = createPosition();
  const minPlies = 10 + nextInt(rng, 14);
  let plies = 0;
  while (plies < MAX_PLIES) {
    if (plies >= minPlies && countPieces(position.board) <= target) break;
    const move = pickMove(position, plies, target, rng);
    if (move === null) break;
    makeMove(position, move);
    plies++;
  }
  return finish(position, target, rng);
};

const describePosition = (fen: string, tier: TrainingTier, seed: number): TrainingPosition => ({
  fen,
  placement: fen.split(" ")[0] ?? "",
  pieces: countPieces(parsePlacement(fen) ?? []),
  tier,
  studySeconds: tierConfig(tier).studySeconds,
  seed,
  generatorVersion: GENERATOR_VERSION,
});

export const clampPieces = (pieces: number): number =>
  Math.max(MIN_PIECES, Math.min(MAX_PIECES, Math.trunc(pieces)));

export const generateWithCount = (
  pieces: number,
  seed: number,
  tier: TrainingTier,
  studySeconds?: number,
): TrainingPosition => {
  const target = clampPieces(pieces);
  const rng = mulberry32(fnv1a(`ch-training:${GENERATOR_VERSION}:${target}:${seed >>> 0}`));
  let fen: string | null = null;
  for (let attempt = 0; attempt < ATTEMPTS && fen === null; attempt++) fen = play(target, rng);
  fen ??= finish(createPosition(), target, rng);
  if (fen === null) throw new Error("training generator failed to build a position");
  const base = describePosition(fen, tier, seed >>> 0);
  return studySeconds === undefined ? base : { ...base, studySeconds };
};

export const generatePosition = (tier: TrainingTier, seed: number): TrainingPosition => {
  const config = tierConfig(tier);
  const rng = mulberry32(fnv1a(`ch-training-count:${GENERATOR_VERSION}:${tier}:${seed >>> 0}`));
  const span = config.maxPieces - config.minPieces + 1;
  return generateWithCount(config.minPieces + nextInt(rng, span), seed, tier);
};
