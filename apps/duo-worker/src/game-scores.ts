import type { Choice, SavedCommand } from "@repo/duo-protocol/party";
import type { Saved } from "./saved-state";
export const pairKey = (ids: string[]) => (ids.length === 2 ? [...ids].sort().join("") : null);
export function gameScores(
  sql: SqlStorage,
  s: Saved,
  c: Extract<SavedCommand, { type: "gameScores" }>,
) {
  const players = s.members.map((m) => m.id);
  const scope = c.scope === "pair" ? pairKey(players) : "room";
  const games = new Map<
    Choice,
    { game: Choice; wins: number[]; draws: number; formerWins?: number[]; decisive: number }
  >();
  const rows = sql
    .exec<{ id: string; wins: number; draws: number; game: Choice }>(
      "SELECT game,id,wins,draws FROM totals WHERE scope=? AND game<>'*'",
      scope,
    )
    .toArray();
  for (const row of rows) {
    const score = games.get(row.game) ?? {
      game: row.game,
      wins: players.map(() => 0),
      draws: 0,
      decisive: 0,
    };
    const index = players.indexOf(row.id);
    if (index >= 0) score.wins[index] = row.wins;
    else {
      score.formerWins ??= [];
      score.formerWins.push(row.wins);
    }
    score.draws = Math.max(score.draws, row.draws);
    score.decisive += row.wins;
    games.set(row.game, score);
  }
  if (scope === "room")
    for (const row of sql
      .exec<{ game: Choice; draws: number }>(
        "SELECT game,COUNT(*) AS draws FROM results WHERE source IN ('confirmed','table') AND winner IS NULL GROUP BY game",
      )
      .toArray()) {
      const score = games.get(row.game);
      if (score) score.draws = row.draws;
    }
  return {
    type: "gameScores" as const,
    requestId: c.requestId,
    players,
    games: [...games.values()]
      .sort((a, b) => b.decisive + b.draws - (a.decisive + a.draws))
      .map(({ decisive, ...score }) => {
        score.formerWins?.sort((a, b) => b - a);
        return score;
      }),
  };
}
