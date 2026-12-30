import type { Rng } from "@web-games/kit";

const range = (n: number, start = 0) => Array.from({ length: n }, (_, i) => i + start);
const decade = (i: number) => range(i === 0 ? 9 : i === 8 ? 11 : 10, i * 10 || 1);

function ticket(rng: Rng) {
  const grid = range(27).fill(0);
  const columns = rng.shuffle(range(9));
  const lines = range(3).map((row) => {
    const required = columns.slice(row * 3, row * 3 + 3);
    return [...required, ...rng.shuffle(columns.filter((i) => !required.includes(i))).slice(0, 2)];
  });
  for (const col of columns) {
    const rows = range(3).filter((i) => lines[i]!.includes(col));
    const values = rng
      .shuffle(decade(col))
      .slice(0, rows.length)
      .sort((a, b) => a - b);
    rows.forEach((row, i) => {
      grid[row * 9 + col] = values[i]!;
    });
  }
  return grid;
}

export function newHousie(seats: number[], rng: Rng) {
  return {
    game: "housie" as const,
    seats,
    turn: null,
    winner: null as number | null,
    attempt: 0,
    order: [...seats],
    rows: seats.map((seat) => ({ seat, points: 0, hits: 0 })),
    prizes: Array<number | null>(5).fill(null),
    calls: [] as number[],
    tickets: seats.map(() => ticket(rng)),
    deck: rng.shuffle(range(90, 1)),
    ended: false,
  };
}
type State = ReturnType<typeof newHousie>;
export function housieView(c: State, seat?: number) {
  const { game, seats, turn, winner, attempt, order, rows, prizes, calls, ended } = c;
  return {
    game,
    seats,
    turn,
    winner,
    attempt,
    order,
    rows,
    prizes,
    calls,
    ended,
    ticket: seat ? (c.tickets[seats.indexOf(seat)] ?? null) : null,
  };
}
export function eligible(ticket: number[], calls: number[], prize: number) {
  const hits = (xs: number[]) => xs.filter((n) => calls.includes(n)).length;
  if (prize === 0) return hits(ticket) >= 5;
  if (prize === 4) return hits(ticket) === 15;
  return hits(ticket.slice((prize - 1) * 9, prize * 9)) === 5;
}
function finish(c: State) {
  c.ended = true;
  const high = Math.max(...c.rows.map((r) => r.points));
  c.order = c.rows.filter((r) => r.points === high).map((r) => r.seat);
  const house = c.prizes[4];
  if (house && c.order.includes(house)) c.order = [house];
  c.winner = c.order.length === 1 ? c.order[0]! : null;
}
export function callNumber(c: State) {
  if (c.ended) return;
  const number = c.deck.pop();
  if (!number) return finish(c);
  c.calls.push(number);
  c.rows.forEach((row, i) => {
    if (c.tickets[i]!.includes(number)) row.hits++;
  });
}
export function claim(c: State, seat: number, prize: number) {
  const i = c.seats.indexOf(seat);
  if (c.ended || i < 0 || c.prizes[prize] !== null || !eligible(c.tickets[i]!, c.calls, prize))
    return false;
  c.prizes[prize] = seat;
  c.rows[i]!.points += prize === 4 ? 3 : 1;
  if (prize === 4) finish(c);
  return true;
}
export function validHousie(c: State) {
  const balls = [...c.deck, ...c.calls];
  if (
    balls.length !== 90 ||
    new Set(balls).size !== 90 ||
    !balls.every((n) => Number.isInteger(n) && n >= 1 && n <= 90) ||
    c.tickets.length !== c.seats.length
  )
    return false;
  if (c.prizes[4] ? !c.ended : c.ended && c.deck.length > 0) return false;
  if (
    !c.prizes.every(
      (seat, i) =>
        seat === null ||
        (c.seats.includes(seat) && eligible(c.tickets[c.seats.indexOf(seat)]!, c.calls, i)),
    )
  )
    return false;
  if (c.ended) {
    const copy = { ...c };
    finish(copy);
    if (copy.winner !== c.winner || copy.order.join() !== c.order.join()) return false;
  }
  return c.rows.every(({ seat, points, hits }, i) => {
    const t = c.tickets[i]!;
    return (
      points ===
        c.prizes.reduce<number>((n, p, j) => n + (p === seat ? (j === 4 ? 3 : 1) : 0), 0) &&
      hits === t.filter((n) => c.calls.includes(n)).length &&
      t.length === 27 &&
      range(3).every((r) => t.slice(9 * r, 9 * r + 9).filter(Boolean).length === 5) &&
      range(9).every((col) => {
        const values = range(3)
          .map((r) => t[9 * r + col]!)
          .filter((n) => n !== 0);
        return (
          values.length > 0 &&
          values.every((n, j) => decade(col).includes(n) && (!j || values[j - 1]! < n))
        );
      })
    );
  });
}
