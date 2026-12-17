import {
  type AdvanceInsights,
  type BotDifficultyInsights,
  type BotOutcomeRow,
  type EventCountRow,
  type GameInsights,
  type HeartbeatRow,
  INSIGHT_RANGE_MS,
  INSIGHT_RANGES,
  type InsightRange,
  KNOWN_INSIGHT_GAMES,
  type LiveRow,
  type MatchInsights,
  type MatchInsightsSource,
  type RelayHealth,
  type RelayInstanceHealth,
  type WaitRow,
  type WaitStats,
} from "./insights-types";

/// Admin multiplayer insights: turns the aggregate rows a `MatchInsightsSource` returns into the
/// per game and relay figures the admin page shows. All arithmetic lives here, so Postgres and
/// the in-memory test source cannot disagree about what a rate means.

export type { InsightRange, MatchInsights } from "./insights-types";
export { INSIGHT_RANGES } from "./insights-types";

const DEFAULT_RANGE: InsightRange = "24h";

/** The relay writes a heartbeat every 15 s; three missed beats make an instance stale. */
const HEARTBEAT_STALE_MS = 45_000;
/** A cron share above this, over at least `MIN_ADVANCES_FOR_WARNING` advances, flags the relay. */
const CRON_SHARE_WARNING = 0.2;
const MIN_ADVANCES_FOR_WARNING = 10;

/** Reads a `?range=` value; anything unknown falls back to 24 h. */
export function parseInsightRange(value: string | string[] | undefined | null): InsightRange {
  const first = Array.isArray(value) ? value[0] : value;
  return (INSIGHT_RANGES as readonly string[]).includes(first ?? "")
    ? (first as InsightRange)
    : DEFAULT_RANGE;
}

const ratio = (part: number, whole: number): number | null => (whole > 0 ? part / whole : null);

function sumCounts(
  rows: readonly EventCountRow[],
  event: string,
  filter: (row: EventCountRow) => boolean = () => true,
): number {
  let total = 0;
  for (const row of rows) if (row.event === event && filter(row)) total += row.count;
  return total;
}

function waitStats(rows: readonly WaitRow[], scope: WaitRow["scope"]): WaitStats {
  const row = rows.find((candidate) => candidate.scope === scope);
  return row
    ? { count: row.count, p50Ms: row.p50Ms, p90Ms: row.p90Ms }
    : { count: 0, p50Ms: null, p90Ms: null };
}

function difficultyRows(rows: readonly BotOutcomeRow[]): BotDifficultyInsights[] {
  const byDifficulty = new Map<string, BotDifficultyInsights>();
  for (const row of rows) {
    const entry = byDifficulty.get(row.difficulty) ?? {
      difficulty: row.difficulty,
      humanWins: 0,
      botWins: 0,
      unknown: 0,
      humanWinRate: null,
    };
    if (row.outcome === "human_won") entry.humanWins += row.count;
    else if (row.outcome === "bot_won") entry.botWins += row.count;
    else entry.unknown += row.count;
    byDifficulty.set(row.difficulty, entry);
  }
  return Array.from(byDifficulty.values())
    .map((entry) => ({
      ...entry,
      humanWinRate: ratio(entry.humanWins, entry.humanWins + entry.botWins),
    }))
    .sort((a, b) => a.difficulty.localeCompare(b.difficulty, "en", { numeric: true }));
}

function advanceInsights(rows: readonly EventCountRow[]): AdvanceInsights {
  const relay = sumCounts(rows, "relay_advance");
  const cron = sumCounts(rows, "cron_advance");
  return { relay, cron, cronShare: ratio(cron, relay + cron) };
}

function gameInsights(
  gameId: string,
  events: readonly EventCountRow[],
  waits: readonly WaitRow[],
  outcomes: readonly BotOutcomeRow[],
  live: LiveRow | undefined,
): GameInsights {
  const rows = events.filter((row) => row.gameId === gameId);
  const gameWaits = waits.filter((row) => row.gameId === gameId);
  const ended = (reason: string) => sumCounts(rows, "match_ended", (row) => row.reason === reason);

  const matched = sumCounts(rows, "matched");
  const matchedWithBots = sumCounts(rows, "matched", (row) => row.withBots);
  const started = sumCounts(rows, "match_started");
  const matchesWithBots = sumCounts(rows, "match_started", (row) => row.withBots);

  let durationSum = 0;
  let durationCount = 0;
  for (const row of rows) {
    if (row.event !== "match_ended" || row.reason !== "completed") continue;
    durationSum += row.valueSumMs;
    durationCount += row.valueCount;
  }

  const activeHumanOnly = live?.activeHumanOnly ?? 0;
  const activeWithBots = live?.activeWithBots ?? 0;
  return {
    gameId,
    live: {
      searchingTickets: live?.searchingTickets ?? 0,
      activeMatches: activeHumanOnly + activeWithBots,
      activeHumanOnly,
      activeWithBots,
      openRooms: live?.openRooms ?? 0,
      overdueDeadlines: live?.overdueDeadlines ?? 0,
    },
    matchmaking: {
      ticketsCreated: sumCounts(rows, "ticket_created"),
      matched,
      matchedWithHumans: matched - matchedWithBots,
      matchedWithBots,
      botFillRate: ratio(matchedWithBots, matched),
      cancelled: sumCounts(rows, "ticket_cancelled"),
      expired: sumCounts(rows, "ticket_expired"),
      waitAll: waitStats(gameWaits, "all"),
      waitHumans: waitStats(gameWaits, "human"),
      waitBots: waitStats(gameWaits, "bot"),
    },
    matches: {
      started,
      completed: ended("completed"),
      forfeits: ended("forfeit"),
      abandoned: ended("abandoned"),
      aborted: ended("aborted"),
      timeouts: ended("timeout"),
      turnTimeouts: sumCounts(rows, "turn_timeout"),
      afkTakeovers: sumCounts(rows, "afk_takeover"),
      averageDurationMs: durationCount > 0 ? durationSum / durationCount : null,
    },
    bots: {
      matchesWithBots,
      matchShare: ratio(matchesWithBots, started),
      byDifficulty: difficultyRows(outcomes.filter((row) => row.gameId === gameId)),
    },
    advances: advanceInsights(rows),
  };
}

const numberOrNull = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
const stringOrNull = (value: unknown): string | null =>
  typeof value === "string" && value.length > 0 ? value : null;

function instanceHealth(row: HeartbeatRow, nowMs: number): RelayInstanceHealth {
  const payload =
    row.payload && typeof row.payload === "object" ? (row.payload as Record<string, unknown>) : {};
  const ageMs = Math.max(0, nowMs - row.updatedAt.getTime());
  return {
    instanceId: row.instanceId,
    isLeader: row.isLeader,
    ageMs,
    stale: ageMs > HEARTBEAT_STALE_MS,
    version: stringOrNull(payload.version),
    startedAt: stringOrNull(payload.startedAt),
    sockets: numberOrNull(payload.sockets),
    rooms: numberOrNull(payload.rooms),
    timersArmed: numberOrNull(payload.timersArmed),
    schedulerLagP50Ms: numberOrNull(payload.schedulerLagP50Ms),
    schedulerLagP95Ms: numberOrNull(payload.schedulerLagP95Ms),
    lastFireAt: stringOrNull(payload.lastFireAt),
    fires: numberOrNull(payload.fires),
    failures: numberOrNull(payload.failures),
  };
}

function relayHealth(
  heartbeats: readonly HeartbeatRow[],
  events: readonly EventCountRow[],
  nowMs: number,
): RelayHealth {
  const instances = heartbeats
    .map((row) => instanceHealth(row, nowMs))
    .sort((a, b) => Number(b.isLeader) - Number(a.isLeader) || a.ageMs - b.ageMs);
  const advances = advanceInsights(events);
  const warnings: string[] = [];

  const fresh = instances.filter((instance) => !instance.stale);
  if (instances.length > 0 && fresh.length === 0) {
    warnings.push("No relay instance has sent a heartbeat in the last 45 seconds.");
  } else if (fresh.length > 0 && !fresh.some((instance) => instance.isLeader)) {
    warnings.push("No live relay instance holds the scheduler lock, so no timer is firing.");
  }
  if (
    instances.length > 0 &&
    advances.cronShare !== null &&
    advances.cronShare >= CRON_SHARE_WARNING &&
    advances.relay + advances.cron >= MIN_ADVANCES_FOR_WARNING
  ) {
    warnings.push(
      `${Math.round(advances.cronShare * 100)}% of advances came from the cron fallback; the relay is missing deadlines.`,
    );
  }
  const status = instances.length === 0 ? "none" : warnings.length > 0 ? "degraded" : "healthy";
  return { status, warnings, instances, advances };
}

function gameIdsOf(
  events: readonly EventCountRow[],
  waits: readonly WaitRow[],
  outcomes: readonly BotOutcomeRow[],
  live: readonly LiveRow[],
): string[] {
  const seen = new Set<string>(KNOWN_INSIGHT_GAMES);
  for (const row of [...events, ...waits, ...outcomes, ...live]) seen.add(row.gameId);
  const known = KNOWN_INSIGHT_GAMES.filter((id) => seen.has(id));
  const rest = Array.from(seen)
    .filter((id) => !KNOWN_INSIGHT_GAMES.includes(id))
    .sort();
  return [...known, ...rest];
}

export interface MatchInsightsOptions {
  range: InsightRange;
  nowMs?: number;
}

/** Loads and composes every figure the admin multiplayer page shows. */
export async function getMatchInsights(
  source: MatchInsightsSource,
  options: MatchInsightsOptions,
): Promise<MatchInsights> {
  const nowMs = options.nowMs ?? Date.now();
  const until = new Date(nowMs);
  const since = new Date(nowMs - INSIGHT_RANGE_MS[options.range]);
  const [events, waits, outcomes, live, heartbeats] = await Promise.all([
    source.eventCounts(since, until),
    source.waitPercentiles(since, until),
    source.botOutcomes(since, until),
    source.live(until),
    source.heartbeats(),
  ]);
  return {
    range: options.range,
    generatedAt: until.toISOString(),
    since: since.toISOString(),
    games: gameIdsOf(events, waits, outcomes, live).map((gameId) =>
      gameInsights(
        gameId,
        events,
        waits,
        outcomes,
        live.find((row) => row.gameId === gameId),
      ),
    ),
    relay: relayHealth(heartbeats, events, nowMs),
  };
}
