/// Vercel Cron sweeper routes (task 19): `GET/POST
/// /games/ludo/cron/sweep-timeouts`, mounted the same way the rest of
/// `packages/api` reaches `apps/web/app/api/[...route]/route.ts` (see
/// `packages/api/src/index.ts`). Backstop only — the lazy per-request check
/// in `service.ts` is the primary enforcement mechanism, since Vercel Cron's
/// tightest schedule (`* * * * *`, every minute — see `apps/web/vercel.json`)
/// means a match nobody is polling can sit past its deadline for up to ~60s
/// before this sweeper catches it.
///
/// Auth: Vercel Cron invocations carry `Authorization: Bearer
/// <CRON_SECRET>` (the documented mechanism as of this writing — see
/// https://vercel.com/docs/cron-jobs/manage-cron-jobs#securing-cron-jobs).
/// The route fails closed (401) whenever `CRON_SECRET` is unset or the
/// header does not match it, so a misconfigured deployment can never be
/// swept by an unauthenticated caller.
import type { Context } from "hono";
import { Hono } from "hono";
import { GAME_ENVIRONMENTS } from "../contracts";
import { resolveMatchViewCleaner, resolveMatchViewPublisher } from "./dependencies";
import type { LudoEconomyStore } from "./economy-store";
import { InMemoryLudoEconomyStore } from "./economy-store";
import {
  type MatchViewCleaner,
  type MatchViewCleanupResult,
  NullMatchViewCleaner,
} from "./firestore-match-view-cleanup";
import { registerConfiguredLudoMatchAdapter } from "./match-registration";
import type { MatchViewPublisher } from "./match-view-publisher";
import { NullMatchViewPublisher } from "./match-view-publisher";
import { type SweepMatchmakingResult, sweepMatchmaking } from "./matchmaking-service";
import { ludoRequestTiming } from "./request-timing";
import { sweepExpiredRooms } from "./room-service";
import { configuredLudoEconomyStore, configuredLudoStore } from "./routes";
import { sweepTimeouts } from "./service";
import type { LudoStore } from "./store";

export interface LudoCronRouteDependencies {
  store: LudoStore;
  /** `process.env.CRON_SECRET`; a missing value fails every request closed. */
  cronSecret: string | undefined;
  /** Task 22's realtime fanout; falls back to a no-op publisher when omitted. */
  matchViewPublisher?: MatchViewPublisher;
  /** Task 26c: required so a swept-timeout coin-stake match's escrow gets
   * refunded instead of left `held` forever. Falls back to a fresh
   * in-memory store (matching every other Ludo route dependency default)
   * when omitted. */
  economyStore?: LudoEconomyStore;
  /** Removes the Firestore mirrors (match document + access documents) of matches that finished
   * or were abandoned more than a grace period ago. Falls back to a no-op. */
  matchViewCleaner?: MatchViewCleaner;
}

function isAuthorized(c: Context, cronSecret: string | undefined): boolean {
  if (!cronSecret) return false;
  const header = c.req.header("Authorization");
  return header === `Bearer ${cronSecret}`;
}

export function createLudoCronRoutes(dependencies: LudoCronRouteDependencies): Hono {
  const routes = new Hono();
  routes.use("*", ludoRequestTiming());
  const matchViewPublisher = dependencies.matchViewPublisher ?? new NullMatchViewPublisher();
  const economyStore = dependencies.economyStore ?? new InMemoryLudoEconomyStore();
  const matchViewCleaner = dependencies.matchViewCleaner ?? new NullMatchViewCleaner();

  const sweep = async (c: Context) => {
    if (!isAuthorized(c, dependencies.cronSecret)) {
      return c.json({ error: "unauthorized" }, 401);
    }
    const swept: Record<string, number> = {};
    const matchmaking: Record<string, SweepMatchmakingResult> = {};
    const rooms: Record<string, { expired: number }> = {};
    const matchViews: Record<string, MatchViewCleanupResult> = {};
    const failures: Array<{ environment: string; stage: string }> = [];
    // Each (environment, stage) runs in isolation (ludo-e2e LOG2): one
    // stage's exception is logged and reported, never allowed to skip the
    // remaining stages or environments of this invocation.
    const runStage = async <T>(
      environment: string,
      stage: string,
      operation: () => Promise<T>,
    ): Promise<T | null> => {
      try {
        return await operation();
      } catch (error) {
        failures.push({ environment, stage });
        console.error(
          JSON.stringify({
            event: "ludo_cron_stage_failed",
            environment,
            stage,
            name: error instanceof Error ? error.name : typeof error,
            message: (error instanceof Error ? error.message : String(error)).slice(0, 500),
          }),
        );
        return null;
      }
    };
    for (const environment of GAME_ENVIRONMENTS) {
      swept[environment] =
        (await runStage(environment, "sweep_timeouts", () =>
          sweepTimeouts(dependencies.store, environment, undefined, {
            matchViewPublisher,
            economyStore,
          }),
        )) ?? 0;
      // Task 20: the same Cron cadence also scans matchmaking tickets,
      // bounded the same way as the timeout sweep above. `economyStore` is
      // required here too (ludo-e2e LOG2): a coin-tier ticket group forms
      // its match through `createMatch`, which debits the entry fee and
      // creates the escrow row.
      matchmaking[environment] = (await runStage(environment, "sweep_matchmaking", () =>
        sweepMatchmaking(dependencies.store, environment, undefined, {
          matchViewPublisher,
          economyStore,
        }),
      )) ?? { matched: 0, botFilled: 0, failed: 0 };
      // Task 21: and expired, never-filled private rooms, also bounded per
      // invocation the same way (no fanout: a swept room's underlying match,
      // if any, is untouched — only never-filled rooms are removed).
      rooms[environment] = (await runStage(environment, "sweep_expired_rooms", () =>
        sweepExpiredRooms(dependencies.store, environment),
      )) ?? { expired: 0 };
      // Epic 33 follow-up: terminal matches' Firestore mirrors and access documents, removed once
      // their grace period is over. A match that failed is logged by the cleaner and counted as a
      // stage failure here, so the response shows it; its marker stays and the next run retries.
      const cleanup = (await runStage(environment, "cleanup_match_views", () =>
        matchViewCleaner.sweepTerminal(environment),
      )) ?? { deleted: 0, failed: 0 };
      matchViews[environment] = cleanup;
      if (cleanup.failed > 0) failures.push({ environment, stage: "cleanup_match_views" });
    }
    return c.json({ swept, matchmaking, rooms, matchViews, failures }, 200);
  };

  routes.get("/sweep-timeouts", sweep);
  routes.post("/sweep-timeouts", sweep);

  return routes;
}

export function createConfiguredLudoCronRoutes(): Hono {
  // Ludo deadlines are advanced by the match service (relay timer, deadline sweep); the
  // legacy sweep below stays as the fallback and covers matches that have no deadline row.
  registerConfiguredLudoMatchAdapter();
  return createLudoCronRoutes({
    store: configuredLudoStore(),
    cronSecret: process.env.CRON_SECRET,
    matchViewPublisher: resolveMatchViewPublisher(),
    economyStore: configuredLudoEconomyStore(),
    matchViewCleaner: resolveMatchViewCleaner(),
  });
}
