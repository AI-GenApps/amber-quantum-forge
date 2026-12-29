import type { Profile } from "@repo/duo-protocol";
import { type Choice, players, type Roster, type Summary } from "@repo/duo-protocol/party";

export type RoomPlayer = {
  id: string;
  seat: number;
  profile: Profile;
  totals: Pick<Summary["cards"][number], "wins" | "losses" | "draws" | "streak">;
};
export type LobbyData = {
  players: RoomPlayer[];
  headToHead: { playerIds: [string, string]; wins: [number, number]; draws: number } | null;
  lastGame: Choice | null;
  recent: {
    game: Choice;
    winnerId: string | null;
    source: "table" | "confirmed" | "unconfirmed" | "disputed";
  }[];
};

export function peerLobby(roster: Pick<Roster, "members">, summary: Summary): LobbyData {
  const members = roster.members.map(({ id, seat }): RoomPlayer => {
    const card = summary.cards.find((c) => c.seat === seat);
    const { wins, losses, draws, streak } = card ?? { wins: 0, losses: 0, draws: 0, streak: 0 };
    return {
      id,
      seat,
      profile: card?.profile ?? { name: "Player", avatar: "☀", color: "gold" },
      totals: { wins, losses, draws, streak },
    };
  });
  const [a, b] = members;
  const recent: LobbyData["recent"] = [];
  for (const result of summary.recent) {
    const winner = members.find((p) => p.seat === result.winner);
    if (result.winner !== null && !winner) continue;
    recent.push({ game: result.game, winnerId: winner?.id ?? null, source: "confirmed" });
  }
  return {
    players: members,
    headToHead:
      members.length === 2 && a && b
        ? {
            playerIds: [a.id, b.id],
            wins: [
              Math.min(a.totals.wins, b.totals.losses),
              Math.min(b.totals.wins, a.totals.losses),
            ],
            draws: Math.min(a.totals.draws, b.totals.draws),
          }
        : null,
    lastGame: recent[0]?.game ?? null,
    recent,
  };
}
export function displayName(player: RoomPlayer) {
  return player.profile.name === "Player"
    ? (players[player.seat - 1]?.slice(2) ?? "Player")
    : player.profile.name;
}
export function roomTitle(data: LobbyData, you: string) {
  const others = data.players.filter((p) => p.id !== you).map(displayName);
  if (!others.length) return "New room";
  return "You & " + others.join(", ");
}
export function ranked(data: LobbyData) {
  return [...data.players].sort((a, b) => b.totals.wins - a.totals.wins || a.seat - b.seat);
}
export function outcome(result: LobbyData["recent"][number], data: LobbyData, you: string) {
  if (result.source === "disputed") return "Disputed";
  if (result.source === "unconfirmed") return "Unconfirmed";
  if (!result.winnerId) return "Draw";
  if (result.winnerId === you) return "You won";
  const winner = data.players.find((p) => p.id === result.winnerId);
  return winner ? displayName(winner) + " won" : "Former player won";
}
export function roomStatus(
  data: LobbyData,
  r: Pick<Roster, "members" | "limit" | "ended">,
  retrying: boolean,
) {
  if (retrying) return "Reconnecting to the room…";
  if (r.ended) return "Match ended. A player left.";
  const away = r.members.find((m) => !m.online);
  const player = data.players.find((p) => p.id === away?.id);
  if (player) return displayName(player) + " is reconnecting…";
  if (data.players.length === r.limit) return "Room full";
  return "";
}
