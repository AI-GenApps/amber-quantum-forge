import { streams } from "@repo/duo-protocol/stream";
import { tvFrame } from "@repo/duo-protocol/tv";
import { duel, lineup, playing, publicScore } from "./lineup";
import type { Results } from "./results";
import type { Saved } from "./saved-state";
import { contestView, type Round } from "./table";
import { publicPoker, raceBoard } from "./tv-games";
import { currentPhone, finalPhone } from "./tv-phone";

import { screen } from "./tv-table";

export { screen };
export function frame(s: Saved, db: Results, now: number) {
  const data = db.standings(s, true);
  // A name nobody chose goes as "#" and the seat shown, which no player can type.
  const shown = (id: string, name: string) =>
    name === "Player" ? "#" + s.members.find((m) => m.id === id)!.displaySeat : name;
  const members = data.players.map(({ seat, profile, totals, id }) => {
    const { online, ready } = s.members.find((m) => m.id === id)!;
    return { seat, name: shown(id, profile.name), wins: totals.wins, online, ready };
  });
  const seat = (id: string) => s.members.find((m) => m.id === id)!.seat;
  const name = (id: string) => {
    const player = data.players.find((m) => m.id === id);
    return player ? shown(id, player.profile.name) : null;
  };
  const game = s.phase === "result" && !s.participants ? null : (s.selected ?? null);
  const line =
    game && !duel(game)
      ? {
          players: playing(s).map((m) => m.id),
          waiting: s.members.filter((m) => !playing(s).includes(m)).map((m) => m.id),
        }
      : lineup(s);
  const t = s.active ? s.table : undefined;
  const last = data.recent.find((r) => r.status === "saved");
  const remaining =
    last && last.matchId === s.finished?.matchId && !s.active && (!game || s.phase === "result")
      ? Math.max(0, last.finishedAt + 20000 - now)
      : 0;
  const pending = s.phase === "result" && s.finished?.matchId !== last?.matchId;
  const race = pending ? s.finished?.race : raceBoard(s);
  const phone = pending ? s.finished?.phone : currentPhone(s);
  return tvFrame.parse({
    stream: streams(s.active?.game)
      ? s.active?.matchId
      : remaining && streams(last?.game) && s.finished?.picture
        ? last?.matchId
        : undefined,
    title: s.style?.name ?? "",
    members,
    players: line.players.map(seat),
    waiting: line.waiting.map(seat),
    game: phone?.game ?? game,
    live: !!s.active || !!(pending && phone),
    paused: s.phase === "paused",
    turn: phone
      ? phone.board.view.winner
        ? null
        : phone.board.seats[phone.board.view.turn === "p1" ? 0 : 1]
      : (race?.turn ?? t?.turn ?? null),
    phone,
    lastCell: pending ? s.finished?.lastCell : s.active?.lastCell,
    race,
    contest: t && "contest" in t ? { seq: t.seq, view: contestView(t) } : undefined,
    poker: publicPoker(t),
    scores:
      t?.game === "poker"
        ? line.players.map((id) => t.state.players[t.seats.indexOf(seat(id))]!.chips)
        : publicScore(t),
    board: screen(t),
    last: last
      ? {
          game: last.game,
          winner: last.winnerId ? name(last.winnerId) : null,
          formerWinner: last.winnerId && name(last.winnerId) === null ? true : undefined,
          players: last.playerIds.map((id) => data.players.find((p) => p.id === id)?.seat ?? null),
          remaining,
          contest:
            remaining && s.table && "contest" in s.table
              ? { seq: s.table.seq, view: contestView(s.table) }
              : undefined,
          poker: remaining ? s.finished?.poker : undefined,
          phone: remaining ? finalPhone(s, last.winnerId) : undefined,
          lastCell: remaining ? s.finished?.lastCell : undefined,
          race: remaining && s.finished?.race?.winner ? s.finished.race : undefined,
          board: remaining && last.matchId === s.finished?.matchId ? s.finished.board : undefined,
        }
      : undefined,
  });
}
