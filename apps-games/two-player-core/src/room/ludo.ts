type Last = {
  seat: number;
  die: number;
  piece: number | null;
  from: number;
  captured: number[];
  triple: boolean;
};
export function newLudo(seats: number[]) {
  if (seats.length < 2 || seats.length > 4) throw Error("Ludo needs two to four players");
  return {
    game: "ludo" as const,
    seats,
    order: [...seats],
    turn: seats[0] as number | null,
    winner: null as number | null,
    attempt: 0,
    pending: false,
    last: null as Last | null,
    rows: seats.map((seat, i) => ({
      seat,
      corner: seats.length === 2 ? 2 * i : i,
      pieces: [-1, -1, -1, -1],
    })),
  };
}
type Ludo = ReturnType<typeof newLudo>;
export function ludoMoves(c: Ludo) {
  const row = c.rows.find((p) => p.seat === c.turn);
  const roll = c.last;
  if (!row || !roll || !c.pending || roll.triple) return [];
  return row.pieces.flatMap((p, i) => ((p < 0 ? roll.die === 6 : p + roll.die <= 57) ? [i] : []));
}
export function rollLudo(c: Ludo, die: number) {
  if (!c.turn || c.pending || !Number.isInteger(die) || die < 1 || die > 6) return false;
  c.pending = true;
  c.attempt = die === 6 ? c.attempt + 1 : 0;
  c.last = { seat: c.turn, die, piece: null, from: -1, captured: [], triple: c.attempt === 3 };
  return true;
}
function cell(corner: number, p: number) {
  return p >= 0 && p < 51 ? (corner * 13 + p) % 52 : -1;
}
export function resolveLudo(c: Ludo, piece?: number) {
  const roll = c.last;
  if (!roll || !c.pending || !c.turn) return false;
  const moves = ludoMoves(c);
  if (piece === undefined) {
    if (moves.length > 1) return false;
    piece = moves[0];
  } else if (moves.length < 2 || !moves.includes(piece)) return false;
  c.pending = false;
  if (piece !== undefined) {
    const row = c.rows.find((p) => p.seat === c.turn)!;
    roll.piece = piece;
    roll.from = row.pieces[piece]!;
    const to = roll.from < 0 ? 0 : roll.from + roll.die;
    row.pieces[piece] = to;
    const target = cell(row.corner, to);
    if (target >= 0 && target % 13 !== 0 && target % 13 !== 8) {
      for (const rival of c.rows) {
        if (rival === row) continue;
        rival.pieces = rival.pieces.map((p) => {
          if (cell(rival.corner, p) !== target) return p;
          roll.captured.push(rival.seat);
          return -1;
        });
      }
    }
    if (row.pieces.every((p) => p === 57)) {
      c.winner = c.turn;
      c.order = [c.turn];
      c.turn = null;
    } else if (roll.die !== 6 && to !== 57 && !roll.captured.length) pass(c);
  } else pass(c);
  return true;
}
function pass(c: Ludo) {
  c.attempt = 0;
  c.turn = c.seats[(c.seats.indexOf(c.turn!) + 1) % c.seats.length]!;
}
