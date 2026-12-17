import { Hono } from "hono";
import { verifyApiToken } from "../../routes/auth-tokens";
import { defaultAdvanceRegistry } from "./advance-registry";
import { createAdvanceRoute } from "./advance-route";
import { readMatchConfig } from "./config";
import { createMatchCronRoutes } from "./cron-routes";
import { DrizzleDeadlineStore } from "./drizzle-scheduler";
import { DrizzleMatchTelemetry } from "./drizzle-telemetry";
import { DrizzleMatchMaintenance } from "./maintenance";
import { DrizzleNonceStore } from "./nonce-store";
import { createRelayTokenRoute } from "./relay-token-route";
import type { MatchCaller, MatchRouteDependencies } from "./route-context";

/**
 * Match service routes, mounted at `/games` (before the per-game mounts, so `internal` and
 * `match` are reserved path segments):
 *
 * - `POST /games/internal/advance` (relay, HMAC signed)
 * - `POST /games/:gameId/matches/:matchId/relay-token` (player, API token)
 * - `GET|POST /games/match/cron/sweep-deadlines` and `/games/match/cron/prune` (Vercel Cron)
 */
export function createMatchRoutes(dependencies: MatchRouteDependencies): Hono {
  const routes = new Hono();
  routes.route("/", createAdvanceRoute(dependencies));
  routes.route("/match/cron", createMatchCronRoutes(dependencies));
  routes.route("/", createRelayTokenRoute(dependencies));
  return routes;
}

async function authenticateApiToken(
  authorization: string | undefined,
): Promise<MatchCaller | null> {
  const verification = await verifyApiToken(authorization);
  if (!verification.ok) return null;
  const subject = verification.payload.sub;
  if (typeof subject !== "string" || subject.length === 0 || subject.length > 128) return null;
  return { subject };
}

export function createConfiguredMatchRoutes(): Hono {
  return createMatchRoutes({
    registry: defaultAdvanceRegistry,
    deadlines: new DrizzleDeadlineStore(),
    telemetry: new DrizzleMatchTelemetry(),
    maintenance: new DrizzleMatchMaintenance(),
    nonces: new DrizzleNonceStore(),
    config: readMatchConfig(),
    authenticate: authenticateApiToken,
  });
}
