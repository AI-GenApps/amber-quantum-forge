/// Public surface of the admin multiplayer insights, imported by the web admin page as
/// `@repo/api/match-insights` (a subpath, so the page does not load the whole Hono app).
export { getMatchInsights, INSIGHT_RANGES, parseInsightRange } from "./insights";
export { DrizzleMatchInsightsSource } from "./insights-drizzle";
export { formatCount, formatDuration, formatGameName, formatPercent } from "./insights-format";
export type {
  GameInsights,
  InsightRange,
  MatchInsights,
  MatchInsightsSource,
  RelayHealth,
  RelayInstanceHealth,
} from "./insights-types";
