import { parseInsightRange } from "@repo/api/match-insights";
import { redirect } from "next/navigation";
import { getAdminSession } from "../../../lib/admin-session";
import { GameSection } from "./components/GameSection";
import { RangeSelector } from "./components/RangeSelector";
import { RelayHealthSection } from "./components/RelayHealthSection";
import { loadMultiplayerInsights } from "./data";

export const dynamic = "force-dynamic";

export default async function MultiplayerPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string | string[] }>;
}) {
  // proxy.ts already sends visitors without an admin session to the sign-in page; checking again
  // here keeps this page closed even if the matcher ever changes.
  if (!(await getAdminSession())) redirect("/admin/sign-in?next=/admin/multiplayer");

  const range = parseInsightRange((await searchParams).range);
  const insights = await loadMultiplayerInsights(range);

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
