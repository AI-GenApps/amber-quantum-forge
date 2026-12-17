import {
  DrizzleMatchInsightsSource,
  getMatchInsights,
  type InsightRange,
  type MatchInsights,
} from "@repo/api/match-insights";
import { assertAdmin } from "../../../lib/admin-session";

/** Loads the page's figures. Plain server module (not a server action): only the page calls it. */
export async function loadMultiplayerInsights(range: InsightRange): Promise<MatchInsights> {
  await assertAdmin();
  return getMatchInsights(new DrizzleMatchInsightsSource(), { range });
}
