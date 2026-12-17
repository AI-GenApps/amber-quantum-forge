import {
  and,
  chessMatches,
  chessMatchmakingTickets,
  chessRooms,
  count,
  db,
  eq,
  exists,
  gt,
  isNotNull,
  isNull,
  lt,
  ludoMatches,
  ludoMatchmakingTickets,
  ludoPlayers,
  ludoRooms,
  matchDeadlines,
  matchRooms,
  matchSeats,
  matchSessions,
  matchTickets,
  not,
  relayHeartbeats,
  type SQL,
  sql,
} from "@repo/db";
import { LUDO_BOT_SUBJECT_PREFIX } from "../ludo/bot-mover";
import {
  type BotOutcome,
  type BotOutcomeRow,
  type EventCountRow,
  type HeartbeatRow,
  type LiveRow,
  type MatchInsightsSource,
  OVERDUE_DEADLINE_MS,
  type WaitRow,
} from "./insights-types";

/// Postgres source of the admin multiplayer insights. Telemetry is aggregated in SQL (a seven day
/// window can hold many rows), the live figures are small counts over each game's own tables.
///
/// Timestamps are bound as ISO strings cast to `timestamp`: the columns are `timestamp without
/// time zone` holding UTC, and a cast from an ISO string ignores the trailing `Z`.

type Rows = Array<Record<string, unknown>>;

const num = (value: unknown): number => Number(value ?? 0);
const numOrNull = (value: unknown): number | null =>
  value === null || value === undefined ? null : Number(value);

/**
 * `base`: the window's telemetry with a `with_bots` flag. An event is "with bots" when its
 * `botSeats` meta is above zero, or its match has a `bot_filled` event in the window (a ticket
 * `matched` event does not know its match had a bot; the bot fill of the same match does).
 */
function baseCte(since: Date, until: Date): SQL {
  const from = since.toISOString();
  const to = until.toISOString();
  return sql`
    WITH bot_matches AS (
      SELECT DISTINCT game_id, match_id FROM match_telemetry
      WHERE event = 'bot_filled' AND match_id IS NOT NULL
        AND created_at >= ${from}::timestamp AND created_at <= ${to}::timestamp
    ),
    base AS (
      SELECT t.game_id, t.event, t.reason, t.match_id, t.value_ms, t.meta,
        (
          (CASE WHEN t.meta->>'botSeats' ~ '^[0-9]+$' THEN (t.meta->>'botSeats')::int ELSE 0 END) > 0
          OR b.match_id IS NOT NULL
        ) AS with_bots
      FROM match_telemetry t
      LEFT JOIN bot_matches b ON b.game_id = t.game_id AND b.match_id = t.match_id
      WHERE t.created_at >= ${from}::timestamp AND t.created_at <= ${to}::timestamp
    )`;
}

const outcomeOf = (value: unknown): BotOutcome =>
  value === "human_won" || value === "bot_won" ? value : "unknown";

async function scalar(query: PromiseLike<Array<{ n: number | string }>>): Promise<number> {
  const [row] = await query;
  return num(row?.n);
}

export class DrizzleMatchInsightsSource implements MatchInsightsSource {
  constructor(private readonly database: typeof db = db) {}

  async eventCounts(since: Date, until: Date): Promise<EventCountRow[]> {
    const rows = (await this.database.execute(sql`
      ${baseCte(since, until)}
      SELECT game_id, event, reason, with_bots,
        count(*) AS n,
        count(DISTINCT match_id) AS matches,
        COALESCE(sum(value_ms), 0) AS value_sum,
        count(value_ms) AS value_count
      FROM base
      GROUP BY game_id, event, reason, with_bots
    `)) as unknown as Rows;
    return rows.map((row) => ({
      gameId: String(row.game_id),
      event: String(row.event),
      reason: row.reason === null ? null : String(row.reason),
      withBots: row.with_bots === true,
      count: num(row.n),
      distinctMatches: num(row.matches),
      valueSumMs: num(row.value_sum),
      valueCount: num(row.value_count),
    }));
  }

  async waitPercentiles(since: Date, until: Date): Promise<WaitRow[]> {
    const rows = (await this.database.execute(sql`
      ${baseCte(since, until)}
      SELECT game_id, scope, count(*) AS n,
        percentile_cont(0.5) WITHIN GROUP (ORDER BY value_ms) AS p50,
        percentile_cont(0.9) WITHIN GROUP (ORDER BY value_ms) AS p90
      FROM (
        SELECT game_id, value_ms, 'all' AS scope
        FROM base WHERE event = 'matched' AND value_ms IS NOT NULL
        UNION ALL
        SELECT game_id, value_ms, CASE WHEN with_bots THEN 'bot' ELSE 'human' END AS scope
        FROM base WHERE event = 'matched' AND value_ms IS NOT NULL
      ) waits
      GROUP BY game_id, scope
    `)) as unknown as Rows;
    return rows.map((row) => ({
      gameId: String(row.game_id),
      scope: row.scope === "bot" || row.scope === "human" ? row.scope : "all",
      count: num(row.n),
      p50Ms: numOrNull(row.p50),
      p90Ms: numOrNull(row.p90),
    }));
  }

  async botOutcomes(since: Date, until: Date): Promise<BotOutcomeRow[]> {
    const rows = (await this.database.execute(sql`
      ${baseCte(since, until)}
      SELECT game_id,
        COALESCE(meta->>'botDifficulty', 'unknown') AS difficulty,
        CASE meta->>'humanWon'
          WHEN 'true' THEN 'human_won' WHEN 'false' THEN 'bot_won' ELSE 'unknown'
        END AS outcome,
        count(*) AS n
      FROM base
      WHERE event = 'match_ended' AND with_bots
      GROUP BY game_id, 2, 3
    `)) as unknown as Rows;
    return rows.map((row) => ({
      gameId: String(row.game_id),
      difficulty: String(row.difficulty),
      outcome: outcomeOf(row.outcome),
      count: num(row.n),
    }));
  }

  async live(now: Date): Promise<LiveRow[]> {
    const [ludo, chess, generic, overdue] = await Promise.all([
      this.ludoLive(now),
      this.chessLive(now),
      this.genericLive(now),
      this.overdueDeadlines(now),
    ]);
    const byGame = new Map<string, LiveRow>();
    for (const row of [ludo, chess, ...generic]) byGame.set(row.gameId, row);
    overdue.forEach((overdueDeadlines, gameId) => {
      const row = byGame.get(gameId) ?? emptyLive(gameId);
      byGame.set(gameId, { ...row, overdueDeadlines });
    });
    return Array.from(byGame.values());
  }

  private async ludoLive(now: Date): Promise<LiveRow> {
    // A bot opponent is a server-created bot (`bot:` subject). A human seat the server took over
    // after repeated missed turns (AFK) also has `isBot` set but keeps the human's own subject;
    // such a match started between humans and stays "humans only" here, as `isServerBotSubject`
    // draws the same line for the wallet.
    const seatedBot = this.database
      .select({ one: sql`1` })
      .from(ludoPlayers)
      .where(
        and(
          eq(ludoPlayers.appId, ludoMatches.appId),
          eq(ludoPlayers.environment, ludoMatches.environment),
          eq(ludoPlayers.matchId, ludoMatches.matchId),
          eq(ludoPlayers.isBot, true),
          sql`${ludoPlayers.subject} LIKE ${`${LUDO_BOT_SUBJECT_PREFIX}%`}`,
        ),
      );
    const active = (withBots: boolean) =>
      scalar(
        this.database
          .select({ n: count() })
          .from(ludoMatches)
          .where(
            and(
              eq(ludoMatches.status, "active"),
              withBots ? exists(seatedBot) : not(exists(seatedBot)),
            ),
          ),
      );
    const [searchingTickets, activeHumanOnly, activeWithBots, openRooms] = await Promise.all([
      scalar(
        this.database
          .select({ n: count() })
          .from(ludoMatchmakingTickets)
          .where(eq(ludoMatchmakingTickets.status, "searching")),
      ),
      active(false),
      active(true),
      scalar(
        this.database
          .select({ n: count() })
          .from(ludoRooms)
          .where(and(isNull(ludoRooms.matchId), gt(ludoRooms.expiresAt, now))),
      ),
    ]);
    return {
      gameId: "ludo",
      searchingTickets,
      activeHumanOnly,
      activeWithBots,
      openRooms,
      overdueDeadlines: 0,
    };
  }

  private async chessLive(now: Date): Promise<LiveRow> {
    const [searchingTickets, activeHumanOnly, activeWithBots, openRooms] = await Promise.all([
      scalar(
        this.database
          .select({ n: count() })
          .from(chessMatchmakingTickets)
          .where(eq(chessMatchmakingTickets.status, "waiting")),
      ),
      scalar(
        this.database
          .select({ n: count() })
          .from(chessMatches)
          .where(and(eq(chessMatches.status, "active"), isNull(chessMatches.botColor))),
      ),
      scalar(
        this.database
          .select({ n: count() })
          .from(chessMatches)
          .where(and(eq(chessMatches.status, "active"), isNotNull(chessMatches.botColor))),
      ),
      scalar(
        this.database
          .select({ n: count() })
          .from(chessRooms)
          .where(and(eq(chessRooms.status, "open"), gt(chessRooms.expiresAt, now))),
      ),
    ]);
    return {
      gameId: "chess",
      searchingTickets,
      activeHumanOnly,
      activeWithBots,
      openRooms,
      overdueDeadlines: 0,
    };
  }

  /** Games that use the generic `match_*` tables (the reference game today, future games next). */
  private async genericLive(now: Date): Promise<LiveRow[]> {
    const seatedBot = this.database
      .select({ one: sql`1` })
      .from(matchSeats)
      .where(
        and(
          eq(matchSeats.gameId, matchSessions.gameId),
          eq(matchSeats.matchId, matchSessions.matchId),
          eq(matchSeats.isBot, true),
        ),
      );
    const [tickets, humanOnly, withBots, rooms] = await Promise.all([
      this.database
        .select({ gameId: matchTickets.gameId, n: count() })
        .from(matchTickets)
        .where(eq(matchTickets.status, "searching"))
        .groupBy(matchTickets.gameId),
      this.database
        .select({ gameId: matchSessions.gameId, n: count() })
        .from(matchSessions)
        .where(and(eq(matchSessions.status, "active"), not(exists(seatedBot))))
        .groupBy(matchSessions.gameId),
      this.database
        .select({ gameId: matchSessions.gameId, n: count() })
        .from(matchSessions)
        .where(and(eq(matchSessions.status, "active"), exists(seatedBot)))
        .groupBy(matchSessions.gameId),
      this.database
        .select({ gameId: matchRooms.gameId, n: count() })
        .from(matchRooms)
        .where(and(eq(matchRooms.status, "open"), gt(matchRooms.expiresAt, now)))
        .groupBy(matchRooms.gameId),
    ]);
    const byGame = new Map<string, LiveRow>();
    const row = (gameId: string): LiveRow => {
      const existing = byGame.get(gameId) ?? emptyLive(gameId);
      byGame.set(gameId, existing);
      return existing;
    };
    for (const r of tickets) row(r.gameId).searchingTickets = num(r.n);
    for (const r of humanOnly) row(r.gameId).activeHumanOnly = num(r.n);
    for (const r of withBots) row(r.gameId).activeWithBots = num(r.n);
    for (const r of rooms) row(r.gameId).openRooms = num(r.n);
    return Array.from(byGame.values());
  }

  private async overdueDeadlines(now: Date): Promise<Map<string, number>> {
    const cutoff = new Date(now.getTime() - OVERDUE_DEADLINE_MS);
    const rows = await this.database
      .select({ gameId: matchDeadlines.gameId, n: count() })
      .from(matchDeadlines)
      .where(lt(matchDeadlines.dueAt, cutoff))
      .groupBy(matchDeadlines.gameId);
    return new Map(rows.map((row) => [row.gameId, num(row.n)]));
  }

  async heartbeats(): Promise<HeartbeatRow[]> {
    const rows = await this.database.select().from(relayHeartbeats);
    return rows.map((row) => ({
      instanceId: row.instanceId,
      isLeader: row.isLeader,
      updatedAt: row.updatedAt,
      payload: row.payload,
    }));
  }
}

const emptyLive = (gameId: string): LiveRow => ({
  gameId,
  searchingTickets: 0,
  activeHumanOnly: 0,
  activeWithBots: 0,
  openRooms: 0,
  overdueDeadlines: 0,
});
