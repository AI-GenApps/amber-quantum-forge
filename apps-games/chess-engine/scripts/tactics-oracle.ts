// Independent material oracle for the tactics fixtures. It shares nothing with the engine except
// FEN parsing: plain fixed-depth alpha-beta over chess-core's move generator, material only, a
// capture-only quiescence tail, no pruning, no reductions, no transposition table.
// Usage: bun scripts/tactics-oracle.ts [depth] [name filter]   (default depth 5; prints the best two root moves per entry)
import {
  isCheck,
  legalCaptures,
  legalMoves,
  type Move,
  makeMove,
  type Position,
  parseFen,
  squareName,
  unmakeMove,
  WHITE,
} from "@web-games/chess-core";
import { TACTICS_SUITE } from "../test/fixtures/tactics";

const VALUE = [0, 100, 320, 330, 500, 900, 0, 0];
const MATE = 100000;

const material = (p: Position): number => {
  let sum = 0;
  for (let sq = 0; sq < 64; sq++) {
    const piece = p.board[sq] ?? 0;
    if (!piece) continue;
    const value = VALUE[piece & 7] ?? 0;
    sum += piece >> 3 ? -value : value;
  }
  return p.turn === WHITE ? sum : -sum;
};

const quiet = (p: Position, alphaIn: number, beta: number, ply: number): number => {
  let alpha = Math.max(alphaIn, material(p));
  if (alpha >= beta || ply > 12) return alpha;
  for (const move of legalCaptures(p)) {
    const undo = makeMove(p, move);
    const score = -quiet(p, -beta, -alpha, ply + 1);
    unmakeMove(p, move, undo);
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return alpha;
};

const search = (p: Position, depth: number, alphaIn: number, beta: number, ply: number): number => {
  const moves = legalMoves(p);
  if (moves.length === 0) return isCheck(p) ? -MATE + ply : 0;
  if (depth === 0) return quiet(p, alphaIn, beta, ply);
  let alpha = alphaIn;
  for (const move of moves) {
    const undo = makeMove(p, move);
    const score = -search(p, depth - 1, -beta, -alpha, ply + 1);
    unmakeMove(p, move, undo);
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return alpha;
};

const name = (move: Move): string =>
  squareName(move.from) + squareName(move.to) + (move.promotion ? "?pnbrq"[move.promotion] : "");

const depth = Number(process.argv[2] ?? 5);
const only = process.argv[3];
for (const entry of TACTICS_SUITE) {
  if (only && !entry.name.includes(only)) continue;
  const parsed = parseFen(entry.fen);
  if (!parsed.ok) throw new Error(`${entry.name}: bad fen`);
  const p = parsed.position;
  const scored = legalMoves(p).map((move) => {
    const undo = makeMove(p, move);
    const score = -search(p, depth - 1, -MATE * 2, MATE * 2, 1);
    unmakeMove(p, move, undo);
    return { uci: name(move), score };
  });
  scored.sort((a, b) => b.score - a.score);
  const [best, second] = scored;
  const listed = entry.moves.includes(best?.uci ?? "");
  const gap = (best?.score ?? 0) - (second?.score ?? 0);
  console.log(
    `${listed ? "ok  " : "FAIL"} ${entry.name.padEnd(54)} best ${best?.uci} ${best?.score}  next ${second?.uci} ${second?.score}  gap ${gap}`,
  );
}
