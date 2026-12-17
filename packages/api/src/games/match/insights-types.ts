/// Shapes shared by the admin multiplayer insights: what a data source returns (aggregate rows
/// computed by Postgres or by the in-memory test source) and what the admin page renders.

export const INSIGHT_RANGES = ["1h", "24h", "7d"] as const;
export type InsightRange = (typeof INSIGHT_RANGES)[number];

export const INSIGHT_RANGE_MS: Record<InsightRange, number> = {
  "1h": 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
};

/** Games the page always lists, even before their first telemetry row. */
export const KNOWN_INSIGHT_GAMES: readonly string[] = ["ludo", "chess"];

/** One telemetry event name of one game, with the rows grouped by end reason and bot presence. */
export interface EventCountRow {
  gameId: string;
  event: string;
  /** `match_ended` only: why the match ended. */
  reason: string | null;
  /** The event belongs to a match that had a bot seat (a `botSeats` count above zero, or a bot fill). */
  withBots: boolean;
  count: number;
  /** Distinct match ids among the rows (a bot fill of a four seat match emits several events). */
  distinctMatches: number;
  /** Sum and count of `value_ms` over the rows that carry one (averages, durations). */
  valueSumMs: number;
  valueCount: number;
}

/** Wait-to-match percentiles of `matched` events: all of them, or only human or bot-filled ones. */
export interface WaitRow {
  gameId: string;
  scope: "all" | "human" | "bot";
  count: number;
  p50Ms: number | null;
  p90Ms: number | null;
}

export type BotOutcome = "human_won" | "bot_won" | "unknown";

/** `match_ended` events of matches that had a bot seat, by bot difficulty and result. */
export interface BotOutcomeRow {
  gameId: string;
  difficulty: string;
  outcome: BotOutcome;
  count: number;
}

/** Live state of one game, read from its own tables. */
export interface LiveRow {
  gameId: string;
  searchingTickets: number;
  activeHumanOnly: number;
  activeWithBots: number;
  openRooms: number;
  /** Deadlines due more than `OVERDUE_DEADLINE_MS` ago that nobody advanced. */
  overdueDeadlines: number;
}

export interface HeartbeatRow {
  instanceId: string;
  isLeader: boolean;
  updatedAt: Date;
  /** The relay's JSON payload; read defensively. */
  payload: unknown;
}

/** Everything the insights need from storage. Postgres in production, memory in tests. */
export interface MatchInsightsSource {
  eventCounts(since: Date, until: Date): Promise<EventCountRow[]>;
  waitPercentiles(since: Date, until: Date): Promise<WaitRow[]>;
  botOutcomes(since: Date, until: Date): Promise<BotOutcomeRow[]>;
  live(now: Date): Promise<LiveRow[]>;
  heartbeats(): Promise<HeartbeatRow[]>;
}

/** A deadline this far past due counts as overdue (the cron sweep claims it after five seconds). */
export const OVERDUE_DEADLINE_MS = 5_000;

export interface WaitStats {
  count: number;
  p50Ms: number | null;
  p90Ms: number | null;
}

export interface GameLiveInsights {
  searchingTickets: number;
  activeMatches: number;
  activeHumanOnly: number;
  activeWithBots: number;
  openRooms: number;
  overdueDeadlines: number;
}

export interface GameMatchmakingInsights {
  ticketsCreated: number;
  matched: number;
  matchedWithHumans: number;
  /** Tickets matched into a match that a bot filled. */
  matchedWithBots: number;
  /** `matchedWithBots / matched`, or null when nothing matched. */
  botFillRate: number | null;
  cancelled: number;
  expired: number;
  waitAll: WaitStats;
  waitHumans: WaitStats;
  waitBots: WaitStats;
}

export interface GameMatchInsights {
  started: number;
  completed: number;
  forfeits: number;
  abandoned: number;
  aborted: number;
  /** Matches that ended on the clock. */
  timeouts: number;
  turnTimeouts: number;
  afkTakeovers: number;
  /** Mean length of completed matches, or null when none completed. */
  averageDurationMs: number | null;
}

export interface BotDifficultyInsights {
  difficulty: string;
  humanWins: number;
  botWins: number;
  unknown: number;
  /** `humanWins / (humanWins + botWins)`, or null when no result is known. */
  humanWinRate: number | null;
}

export interface GameBotInsights {
  matchesWithBots: number;
  /** Share of started matches that had a bot seat, or null when none started. */
  matchShare: number | null;
  byDifficulty: BotDifficultyInsights[];
}

export interface AdvanceInsights {
  relay: number;
  cron: number;
  /** `cron / (relay + cron)`, or null when nothing advanced. */
  cronShare: number | null;
}

export interface GameInsights {
  gameId: string;
  live: GameLiveInsights;
  matchmaking: GameMatchmakingInsights;
  matches: GameMatchInsights;
  bots: GameBotInsights;
  advances: AdvanceInsights;
}

export interface RelayInstanceHealth {
  instanceId: string;
  isLeader: boolean;
  ageMs: number;
  /** No heartbeat for three intervals. */
  stale: boolean;
  version: string | null;
  startedAt: string | null;
  sockets: number | null;
  rooms: number | null;
  timersArmed: number | null;
  schedulerLagP50Ms: number | null;
  schedulerLagP95Ms: number | null;
  lastFireAt: string | null;
  fires: number | null;
  failures: number | null;
}

export type RelayStatus = "none" | "healthy" | "degraded";

export interface RelayHealth {
  status: RelayStatus;
  /** Why the status is not healthy, in plain words (empty when healthy). */
  warnings: string[];
  instances: RelayInstanceHealth[];
  advances: AdvanceInsights;
}

export interface MatchInsights {
  range: InsightRange;
  generatedAt: string;
  since: string;
  games: GameInsights[];
  relay: RelayHealth;
}
