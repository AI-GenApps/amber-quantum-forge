import {
  players,
  type Roster,
  type LobbyData as ServerLobby,
  type Summary,
} from "@repo/duo-protocol/party";

export type RoomPlayer = ServerLobby["players"][number];
export type LobbyData = Pick<ServerLobby, "players" | "headToHead" | "lastGame"> & {
  settings?: ServerLobby["settings"];
  lastPlayedAt?: number | null;
  recent: Pick<ServerLobby["recent"][number], "game" | "winnerId" | "source">[];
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
export function lobbySeats<T extends LobbyData>(data: T): T {
  const seats = data.settings?.seats;
  return seats
    ? { ...data, players: data.players.map((p) => ({ ...p, seat: seats[p.id] ?? p.seat })) }
    : data;
}
export function displayName(player: RoomPlayer) {
  return player.profile.name === "Player"
    ? (players[player.seat - 1]?.slice(2) ?? "Player")
    : player.profile.name;
}
export function roomTitle(data: LobbyData, you: string) {
  if (data.settings?.name) return data.settings.name;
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
