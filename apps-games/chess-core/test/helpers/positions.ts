import { parseFen } from "../../src/fen";
import { createGame, type Game } from "../../src/game";
import { legalMoves } from "../../src/movegen";
import { makeMove } from "../../src/position";
import { mulberry32, type Rng } from "../../src/rng";
import { clonePosition, type Move, type Position, squareName } from "../../src/types";

export const mustParse = (fen: string): Position => {
  const result = parseFen(fen);
  if (!result.ok) throw new Error(`bad fixture ${fen}: ${result.error.message}`);
  return result.position;
};

export const destinations = (position: Position, from: string): string[] =>
  legalMoves(position)
    .filter((move) => squareName(move.from) === from)
    .map((move) => squareName(move.to))
    .sort();

export const pick = <T>(items: readonly T[], rng: Rng): T => {
  const item = items[Math.floor(rng() * items.length)];
  if (item === undefined) throw new Error("empty pick");
  return item;
};

export const randomPlayout = (seed: number, plies: number, start: Position): Position[] => {
  const rng = mulberry32(seed);
  const position = start;
  const seen: Position[] = [];
  for (let i = 0; i < plies; i++) {
    const moves = legalMoves(position);
    if (moves.length === 0) break;
    makeMove(position, pick(moves, rng));
    seen.push(clonePosition(position));
  }
  return seen;
};

export const moveName = (move: Move): string =>
  `${squareName(move.from)}${squareName(move.to)}${move.promotion ? String(move.promotion) : ""}`;

export const MATE_IN_ONE: readonly string[] = [
  "6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1",
  "r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
  "rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq g3 0 2",
  "6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1",
  "7k/Q7/5K2/8/8/8/8/8 w - - 0 1",
  "r5k1/8/8/8/8/8/5PPP/6K1 b - - 0 1",
  "k7/8/1K6/8/8/8/8/6Q1 w - - 0 1",
  "7k/R7/8/8/8/8/8/1R5K w - - 0 1",
  "3r2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1",
  "k7/8/K7/8/8/8/8/7R w - - 0 1",
];

export const MATE_IN_TWO: readonly string[] = [
  "5R2/4R3/8/8/6K1/8/6k1/8 w - - 0 1",
  "7R/7K/6Rb/8/8/8/8/3N3k w - - 0 1",
  "7r/7k/8/3R4/6n1/8/1QK5/R7 w - - 0 1",
  "2R5/P7/5K2/8/3Q4/p7/8/5k2 w - - 0 1",
  "k7/4P3/8/8/8/8/3R4/2K5 w - - 0 1",
];

export const PERFT_SUITE = {
  start: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
  kiwipete: "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
  position3: "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1",
  position4: "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1",
  position5: "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8",
  position6: "r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10",
} as const;

export const playScript = (fen: string | undefined, moves: readonly string[]): Game => {
  const game = createGame(fen);
  for (const san of moves) {
    const result = game.play(san);
    if (!result.ok) throw new Error(`${san}: ${result.error.message}`);
  }
  return game;
};

export const randomGame = (seed: number, maxPlies: number, fen?: string): Game => {
  const rng = mulberry32(seed);
  const game = createGame(fen);
  for (let ply = 0; ply < maxPlies; ply++) {
    const moves = game.legalMoves();
    if (moves.length === 0) break;
    if (!game.play(pick(moves, rng)).ok) break;
  }
  return game;
};
