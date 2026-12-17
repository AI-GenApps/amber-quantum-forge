import {
  DrizzleMatchInsightsSource,
  getMatchInsights,
  type InsightRange,
  type MatchInsights,
  type MatchInsightsSource,
} from "@repo/api/match-insights";
import { assertAdmin } from "../../../lib/admin-session";

/**
 * Loads the page's figures. Plain server module (not a server action): only the page calls it.
 * `source` is injected by tests; the page always reads from Postgres.
 */
export async function loadMultiplayerInsights(
  range: InsightRange,
  source: MatchInsightsSource = new DrizzleMatchInsightsSource(),
): Promise<MatchInsights> {
  await assertAdmin();
  return getMatchInsights(source, { range });
}
