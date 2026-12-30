import { publicBoard, tvFrame } from "@repo/duo-protocol/tv";
import { duel, lineup, publicScore } from "./lineup";
import type { Results } from "./results";
import type { Saved } from "./saved-state";
import { project, type Round } from "./table";

export function screen(t?: Round) {
  if (!t || (t.game !== "chess" && t.game !== "checkers")) return;
  return publicBoard.parse(project(t, t.seats[0]!).view);
}
export function frame(s: Saved, db: Results, now: number) {
  const data = db.standings(s, true);
  const members = data.players.map(({ seat, profile, totals, id }) => {
    const { online, ready } = s.members.find((m) => m.id === id)!;
    return { seat, name: profile.name, wins: totals.wins, online, ready };
  });
  const seat = (id: string) => s.members.find((m) => m.id === id)!.seat;
  const name = (id: string) =>
    data.players.find((m) => m.id === id)?.profile.name ?? "Former player";
  const game = s.phase === "result" ? null : (s.selected ?? null);
  const line =
    game && !duel(game) ? { players: s.members.map((m) => m.id), waiting: [] } : lineup(s);
  const t = s.active ? s.table : undefined;
  const last = data.recent.find((r) => r.status === "saved");
  const remaining =
    last && last.matchId === s.finished?.matchId && !s.active && !game
      ? Math.max(0, last.finishedAt + 20000 - now)
      : 0;
  return tvFrame.parse({
    title: s.style?.name || members.map((m) => m.name).join(" & "),
    members,
    players: line.players.map(seat),
    waiting: line.waiting.map(seat),
    game,
    live: !!s.active,
    paused: s.phase === "paused",
    turn: t?.turn ?? null,
    scores:
      t?.game === "poker"
        ? line.players.map((id) => t.state.players[t.seats.indexOf(seat(id))]!.chips)
        : publicScore(t),
    board: screen(t),
    last: last
      ? {
          game: last.game,
          winner: last.winnerId ? name(last.winnerId) : null,
          players: last.playerIds.map((id) => data.players.find((p) => p.id === id)?.seat ?? null),
          remaining,
          board: remaining && last.matchId === s.finished?.matchId ? s.finished.board : undefined,
        }
      : undefined,
  });
}
