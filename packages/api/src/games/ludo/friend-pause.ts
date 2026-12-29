import type { LudoMatchRow, LudoPlayerRow } from "./store";

export interface FriendPause {
  placed: number[];
  seen: Record<number, number>;
  away: number[];
  votes: number[];
  electorate: number;
  until: number | null;
  answerBy: number | null;
  acknowledged: number;
}

export function presence(row: LudoMatchRow) {
  row.friendPause ??= {
    placed: [],
    seen: {},
    away: [],
    votes: [],
    electorate: row.revision,
    until: null,
    answerBy: null,
    acknowledged: 0,
  };
  return row.friendPause;
}

export function friendControls(row: LudoMatchRow, players: readonly LudoPlayerRow[]) {
  const p = row.friendPause;
  return {
    revision: row.revision,
    electorate: p?.electorate ?? row.revision,
    away: p?.away ?? [],
    votes: p?.votes ?? [],
    until: p?.until ?? null,
    answer_by: p?.answerBy ?? null,
    ask_at: Math.max(Date.parse(row.updatedAt), p?.acknowledged ?? 0) + 90000,
    bots: players.filter((s) => s.isBot && !p?.placed.includes(s.seat)).map((s) => s.seat),
  };
}

export function staleSeats(row: LudoMatchRow, players: readonly LudoPlayerRow[], now: number) {
  if (!row.friendTableId || row.status !== "active") return [];
  const p = row.friendPause;
  return players
    .filter(
      (s) =>
        !s.isBot &&
        !p?.placed.includes(s.seat) &&
        !p?.away.includes(s.seat) &&
        (now - (p?.seen[s.seat] ?? Date.parse(row.createdAt)) >= 45000 ||
          (row.currentTurnSeat === s.seat && p?.answerBy != null && now >= p.answerBy)),
    )
    .map((s) => s.seat);
}

export function changeSeats(row: LudoMatchRow, away: number[], iso: string, sameVoters = false) {
  const p = presence(row);
  p.away = away;
  row.revision++;
  if (!sameVoters || !away.length) {
    p.votes = [];
    p.electorate = row.revision;
  }
  p.answerBy = null;
  p.until = away.length ? (p.until ?? Date.parse(iso) + 300000) : null;
  row.turnDeadlineAt = null;
  row.updatedAt = iso;
}

export function detectAbsence(row: LudoMatchRow, players: readonly LudoPlayerRow[], iso: string) {
  const stale = staleSeats(row, players, Date.parse(iso));
  if (!stale.length) return false;
  changeSeats(row, [...presence(row).away, ...stale], iso);
  return true;
}

export function returnSeat(row: LudoMatchRow, seat: number, iso: string) {
  const p = presence(row);
  p.seen[seat] = Date.parse(iso);
  if (!p.away.length && row.currentTurnSeat !== seat) {
    row.revision++;
    return;
  }
  changeSeats(
    row,
    p.away.filter((s) => s !== seat),
    iso,
  );
}
