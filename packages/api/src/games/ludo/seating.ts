import { seatPersonaFor } from "./seat-identity";
import type { LudoMatchRow, LudoPlayerRow } from "./store";

export function humanSeat(
  row: LudoMatchRow,
  players: LudoPlayerRow[],
  subject: string,
  profileName: string | null | undefined,
  now: string,
): LudoPlayerRow {
  const seat = players.length;
  const persona = seatPersonaFor(
    row.matchId,
    seat,
    players,
    row.matchOrigin === "room" ? profileName : null,
  );
  return {
    matchId: row.matchId,
    environment: row.environment,
    seat,
    subject,
    isBot: false,
    botDifficulty: null,
    displayNameCache: persona.name,
    persona,
    connectedAt: now,
    missCount: 0,
  };
}
