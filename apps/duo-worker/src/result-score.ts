import type { Choice, Result } from "@repo/duo-protocol/party";
import { pairKey as pair } from "./game-scores";
import { rotate } from "./lineup";
import { clearGame, played, type Saved } from "./saved-state";
export type Row = {
  ordinal: number;
  match_id: string;
  game: Choice;
  finished_at: number;
  players: string;
  winner: string | null;
  source: Result["source"];
  votes: string | null;
  until: number | null;
};
export function score(sql: SqlStorage, s: Saved, r: Row, now: number) {
  const players = JSON.parse(r.players) as string[];
  for (const scope of ["room", pair(players)]) {
    if (!scope) continue;
    for (const game of ["*", r.game])
      for (const id of players) {
        const won = Number(r.winner === id);
        const draw = Number(!r.winner);
        const late = !won && r.ordinal < s.nextOrdinal - 1;
        const streak = late
          ? sql
              .exec<{ n: number }>(
                `SELECT COUNT(*) n FROM results WHERE ordinal>? AND winner=? AND (?='room' OR pair_key=?) AND (?='*' OR game=?)`,
                r.ordinal,
                id,
                scope,
                scope,
                game,
                game,
              )
              .one().n
          : won;
        sql.exec(
          `INSERT INTO totals VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(scope,id,game) DO UPDATE SET
wins=wins+excluded.wins,losses=losses+excluded.losses,draws=draws+excluded.draws,
streak=CASE WHEN last_break>=? THEN streak WHEN excluded.wins=1 THEN streak+1 ELSE excluded.streak END,
last_break=MAX(last_break,excluded.last_break)`,
          scope,
          id,
          game,
          won,
          1 - draw - won,
          draw,
          streak,
          won ? 0 : r.ordinal,
          r.ordinal,
        );
      }
  }
  if (s.pair && s.members.length > 2 && s.phase === "result" && s.afterMatchId === r.match_id) {
    rotate(s, r.winner);
    clearGame(s);
  }
  played(s, now);
}
