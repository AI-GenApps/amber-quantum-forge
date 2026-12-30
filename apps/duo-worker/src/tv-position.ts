import type { PhoneBoard } from "@repo/duo-protocol/tv";
import { LINES } from "@web-games/two-player-core/games/33-tic-tac-toe";
import { legalCells } from "@web-games/two-player-core/games/90-reversi";
import { lineThrough } from "@web-games/two-player-core/kits/grid";
import { firstSeatOf, leader, otherSeat, type Seat } from "@web-games/two-player-core/match";

function counts(cells: readonly unknown[]) {
  return { p1: cells.filter((c) => c === "p1").length, p2: cells.filter((c) => c === "p2").length };
}
function three(cells: readonly unknown[]) {
  for (const seat of ["p1", "p2"] as const)
    if (LINES.some((line) => line.every((i) => cells[i] === seat))) return seat;
  return cells.includes(null) ? null : "draw";
}
function alternating(cells: (Seat | null)[], first: Seat, turn: Seat, moves: number) {
  const n = counts(cells);
  return (
    n[first] === Math.ceil(moves / 2) &&
    n[otherSeat(first)] === Math.floor(moves / 2) &&
    turn === (moves % 2 ? otherSeat(first) : first)
  );
}
export function consistent(p: PhoneBoard, blueStarts: boolean) {
  const { round, move } = p.board;
  const first = firstSeatOf(blueStarts ? "p2" : "p1", round);
  switch (p.game) {
    case "tic-tac-toe": {
      const { board, turn, winner, line } = p.board.view;
      const n = board.cells.filter(Boolean).length;
      return (
        (round > 1 || n === move) &&
        alternating(board.cells, first, turn, n) &&
        winner === three(board.cells) &&
        (p.board.lastCell === undefined || board.cells[p.board.lastCell] === otherSeat(turn)) &&
        (line
          ? LINES.some((l) => l.join() === line.join()) &&
            line.every((i) => board.cells[i] === otherSeat(turn))
          : !winner || winner === "draw")
      );
    }
    case "four-in-a-row": {
      const { board, turn, winner, moves, last } = p.board.view;
      const seat = otherSeat(turn);
      const won = last && lineThrough(board, last, 4, (c) => c === seat);
      return (
        (round > 1 || moves === move) &&
        alternating(board.cells, first, turn, moves) &&
        winner === (won ? seat : moves === 42 ? "draw" : null)
      );
    }
    case "super-tic-tac-toe": {
      const { owners, cells, winner, turn, moves, forced } = p.board.view;
      const result = three(owners);
      return (
        moves === move &&
        alternating(cells, first, turn, moves) &&
        (forced === null || owners[forced] === null) &&
        owners.every((o, i) => {
          const small = three(cells.slice(i * 9, i * 9 + 9));
          return o === (small === "draw" ? "none" : small);
        }) &&
        winner === (result === "draw" ? leader(counts(owners)) : result)
      );
    }
    case "reversi": {
      const v = p.board.view;
      const n = counts(v.board.cells);
      return (
        v.moves === move &&
        n.p1 + n.p2 === move + 4 &&
        n.p1 === v.counts.p1 &&
        n.p2 === v.counts.p2 &&
        v.legal.join() === legalCells(v.board.cells, v.turn).join() &&
        (v.legal.length > 0 || !legalCells(v.board.cells, otherSeat(v.turn)).length) &&
        v.winner === (v.legal.length ? null : leader(n))
      );
    }
    case "dots-and-boxes": {
      const { lines, drawn, owners, score, winner } = p.board.view;
      const n = counts(owners);
      return (
        drawn === move &&
        lines.filter(Boolean).length === move &&
        n.p1 === score.p1 &&
        n.p2 === score.p2 &&
        winner === (drawn === 60 ? leader(n) : null)
      );
    }
    case "mancala": {
      const { pits, stores, winner } = p.board.view;
      const left = [...pits.p1, ...pits.p2].reduce((a, b) => a + b, 0);
      return left + stores.p1 + stores.p2 === 48 && winner === (left ? null : leader(stores));
    }
    case "bubble-nim": {
      const { pressed, left, turn, winner } = p.board.view;
      return pressed.filter(Boolean).length + left === 36 && winner === (left ? null : turn);
    }
  }
}
