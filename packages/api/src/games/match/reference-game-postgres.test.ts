import { and, db, eq, matchTelemetry } from "@repo/db";
import type { RelayPublishFrame } from "@repo/match-core";
import { describe } from "vitest";
import { DrizzleDeadlineStore, DrizzleMatchScheduler } from "./drizzle-scheduler";
import { DrizzleMatchTelemetry } from "./drizzle-telemetry";
import { DrizzleGenericMatchStore } from "./generic-store";
import { ReferenceGame } from "./reference-game";
import { type ReferenceEnv, registerReferenceScenarios } from "./reference-game-scenarios";

/**
 * Runs the reference game through the real Drizzle adapters on an isolated PostgreSQL database
 * that already has migration 0018 applied. Skipped unless MATCH_TEST_DATABASE_URL is set (never
 * point it at a shared or remote database).
 */
const url = process.env.MATCH_TEST_DATABASE_URL;
if (url) process.env.DATABASE_URL = url;
const suite = describe.skipIf(!url);

const runSuffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
let runs = 0;

function postgresEnv(): ReferenceEnv {
  runs += 1;
  // A unique game id per test keeps tickets, sessions and deadlines of other tests out of the way.
  const gameId = `ref-${runSuffix}-${runs}`;
  let now = Date.parse("2026-12-16T12:00:00.000Z");
  const telemetry = new DrizzleMatchTelemetry();
  const frames: RelayPublishFrame[] = [];
  const game = new ReferenceGame({
    gameId,
    store: new DrizzleGenericMatchStore(),
    scheduler: new DrizzleMatchScheduler(),
    telemetry,
    transport: { publish: async (frame) => void frames.push(frame) },
    nowMs: () => now,
  });
  return {
    game,
    gameId,
    deadlines: new DrizzleDeadlineStore(),
    telemetry,
    async telemetryFor(filter) {
      const rows = await db
        .select()
        .from(matchTelemetry)
        .where(
          and(
            eq(matchTelemetry.gameId, gameId),
            filter.matchId ? eq(matchTelemetry.matchId, filter.matchId) : undefined,
            filter.ticketId ? eq(matchTelemetry.ticketId, filter.ticketId) : undefined,
          ),
        )
        .orderBy(matchTelemetry.id);
      return rows.map((row) => ({
        event: row.event,
        subjectKind: row.subjectKind,
        reason: row.reason,
      }));
    },
    frames,
    now: () => now,
    setNow(ms) {
      now = ms;
    },
    subject: (label) => `uid-${label}-${gameId}`,
    concurrent: true,
  };
}

suite("reference game on the generic match path (PostgreSQL)", () => {
  registerReferenceScenarios(postgresEnv);
});
