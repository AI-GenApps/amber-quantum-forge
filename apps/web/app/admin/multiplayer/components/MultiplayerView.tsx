import type { InsightRange, MatchInsights } from "@repo/api/match-insights";
import { GameSection } from "./GameSection";
import { RangeSelector } from "./RangeSelector";
import { RelayHealthSection } from "./RelayHealthSection";

/** The whole page body for one set of figures: header, range selector, a section per game, relay. */
export function MultiplayerView({
  range,
  insights,
}: {
  range: InsightRange;
  insights: MatchInsights;
}) {
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Multiplayer</h1>
          <p className="text-sm text-muted-foreground">
            Matchmaking, matches, bots and relay health for every online game. Updated{" "}
            {insights.generatedAt}; figures cover the last {range}. Ludo figures include every
            environment (production, test and development traffic together).
          </p>
        </div>
        <RangeSelector range={range} />
      </div>
      {insights.games.map((game) => (
        <GameSection key={game.gameId} game={game} />
      ))}
      <RelayHealthSection relay={insights.relay} />
    </div>
  );
}
