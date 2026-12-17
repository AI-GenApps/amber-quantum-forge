import type { MatchTelemetryEvent } from "@repo/match-core";
import type {
  BotOutcome,
  BotOutcomeRow,
  EventCountRow,
  HeartbeatRow,
  LiveRow,
  MatchInsightsSource,
  WaitRow,
} from "./insights-types";

/// In-memory `MatchInsightsSource` for tests. It applies the same rules as the SQL in
/// `insights-drizzle.ts`: an event is "with bots" when its `botSeats` meta is above zero or its
/// match had a `bot_filled` event in the window; percentiles interpolate like `percentile_cont`.

interface Stamped {
  event: MatchTelemetryEvent;
  at: number;
}

/** `percentile_cont(p)` over the values: linear interpolation between the closest ranks. */
export function percentileCont(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = p * (sorted.length - 1);
  const low = Math.floor(rank);
  const high = Math.ceil(rank);
  return sorted[low] + (sorted[high] - sorted[low]) * (rank - low);
}

function botSeatsOf(event: MatchTelemetryEvent): number {
  const value = event.meta?.botSeats;
  return typeof value === "number" && value > 0 ? value : 0;
}

export class MemoryInsightsSource implements MatchInsightsSource {
  private readonly stamped: Stamped[] = [];
  private liveRows: LiveRow[] = [];
  private heartbeatRows: HeartbeatRow[] = [];

  addEvent(event: MatchTelemetryEvent, at: number): this {
    this.stamped.push({ event, at });
    return this;
  }

  setLive(rows: LiveRow[]): this {
    this.liveRows = rows;
    return this;
  }

  setHeartbeats(rows: HeartbeatRow[]): this {
    this.heartbeatRows = rows;
    return this;
  }

  private inWindow(since: Date, until: Date): MatchTelemetryEvent[] {
    return this.stamped
      .filter(({ at }) => at >= since.getTime() && at <= until.getTime())
      .map(({ event }) => event);
  }

  private withBots(
    window: readonly MatchTelemetryEvent[],
  ): (event: MatchTelemetryEvent) => boolean {
    const botMatches = new Set(
      window
        .filter((event) => event.event === "bot_filled" && event.matchId)
        .map((event) => `${event.gameId}\u0000${event.matchId}`),
    );
    return (event) =>
      botSeatsOf(event) > 0 ||
      (event.matchId !== undefined && botMatches.has(`${event.gameId}\u0000${event.matchId}`));
  }

  async eventCounts(since: Date, until: Date): Promise<EventCountRow[]> {
    const window = this.inWindow(since, until);
    const withBots = this.withBots(window);
    const groups = new Map<string, EventCountRow & { matches: Set<string> }>();
    for (const event of window) {
      const reason = event.event === "match_ended" ? event.reason : null;
      const bots = withBots(event);
      const key = [event.gameId, event.event, reason ?? "", bots].join("\u0000");
      const group = groups.get(key) ?? {
        gameId: event.gameId,
        event: event.event,
        reason,
        withBots: bots,
        count: 0,
        distinctMatches: 0,
        valueSumMs: 0,
        valueCount: 0,
        matches: new Set<string>(),
      };
      group.count += 1;
      if (event.matchId) group.matches.add(event.matchId);
      if (event.valueMs !== undefined) {
        group.valueSumMs += Math.round(event.valueMs);
        group.valueCount += 1;
      }
      groups.set(key, group);
    }
    return [...groups.values()].map(({ matches, ...row }) => ({
      ...row,
      distinctMatches: matches.size,
    }));
  }

  async waitPercentiles(since: Date, until: Date): Promise<WaitRow[]> {
    const window = this.inWindow(since, until);
    const withBots = this.withBots(window);
    const byGame = new Map<string, { all: number[]; human: number[]; bot: number[] }>();
    for (const event of window) {
      if (event.event !== "matched" || event.valueMs === undefined) continue;
      const lists = byGame.get(event.gameId) ?? { all: [], human: [], bot: [] };
      const value = Math.round(event.valueMs);
      lists.all.push(value);
      (withBots(event) ? lists.bot : lists.human).push(value);
      byGame.set(event.gameId, lists);
    }
    const rows: WaitRow[] = [];
    for (const [gameId, lists] of byGame) {
      for (const scope of ["all", "human", "bot"] as const) {
        const values = lists[scope];
        if (values.length === 0) continue;
        rows.push({
          gameId,
          scope,
          count: values.length,
          p50Ms: percentileCont(values, 0.5),
          p90Ms: percentileCont(values, 0.9),
        });
      }
    }
    return rows;
  }

  async botOutcomes(since: Date, until: Date): Promise<BotOutcomeRow[]> {
    const window = this.inWindow(since, until);
    const withBots = this.withBots(window);
    const counts = new Map<string, BotOutcomeRow>();
    for (const event of window) {
      if (event.event !== "match_ended" || !withBots(event)) continue;
      const difficulty =
        typeof event.meta?.botDifficulty === "string" ? event.meta.botDifficulty : "unknown";
      const won = event.meta?.humanWon;
      const outcome: BotOutcome =
        won === true ? "human_won" : won === false ? "bot_won" : "unknown";
      const key = `${event.gameId}\u0000${difficulty}\u0000${outcome}`;
      const row = counts.get(key) ?? { gameId: event.gameId, difficulty, outcome, count: 0 };
      row.count += 1;
      counts.set(key, row);
    }
    return [...counts.values()];
  }

  async live(): Promise<LiveRow[]> {
    return this.liveRows;
  }

  async heartbeats(): Promise<HeartbeatRow[]> {
    return this.heartbeatRows;
  }
}
