import { describe, expect, it } from "vitest";
import { DrizzleMatchInsightsSource } from "./insights-drizzle";

/// No-database guard for how the Ludo live counts classify a seat: the real answers are checked
/// against Postgres in `insights-postgres.test.ts` (skipped without MATCH_TEST_DATABASE_URL), but
/// that suite is not run everywhere, so this one inspects the condition the source builds.

process.env.DATABASE_URL ??= "postgresql://insights.invalid/insights";

describe("DrizzleMatchInsightsSource Ludo live counts", () => {
  it("counts a seat as a bot opponent only when it is server-owned (`bot:` subject), not an AFK takeover", async () => {
    const { db } = await import("@repo/db");
    const dialect = (
      db as unknown as {
        dialect: { sqlToQuery(query: unknown): { sql: string; params: unknown[] } };
      }
    ).dialect;
    const conditions: unknown[] = [];
    // A stand-in for the query builder: records every `where(...)` and answers a count of zero.
    const builder = {
      from: () => builder,
      where: (condition: unknown) => {
        conditions.push(condition);
        return Promise.resolve([{ n: 0 }]);
      },
    };
    const database = { select: () => builder } as unknown as typeof db;

    // `ludoLive` is private; the public `live()` also runs the chess and generic queries.
    const source = new DrizzleMatchInsightsSource(database) as unknown as {
      ludoLive(now: Date): Promise<{ gameId: string }>;
    };
    const row = await source.ludoLive(new Date());
    expect(row).toMatchObject({ gameId: "ludo", activeHumanOnly: 0, activeWithBots: 0 });

    const botSeat = conditions
      .map((condition) => dialect.sqlToQuery(condition))
      .find((query) => query.sql.includes('"ludo_players"."is_bot"'));
    expect(botSeat?.sql).toContain('"ludo_players"."subject" LIKE');
    expect(botSeat?.params).toContain("bot:%");
  });
});
