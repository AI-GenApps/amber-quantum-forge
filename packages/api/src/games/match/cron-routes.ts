import type { Context } from "hono";
import { Hono } from "hono";
import { TELEMETRY_RETENTION_DAYS } from "./maintenance";
import { type MatchRouteDependencies, secretsEqual } from "./route-context";
import { sweepDeadlines } from "./sweep";

/// Vercel Cron entry points. Vercel sends `Authorization: Bearer <CRON_SECRET>`; a missing secret
/// or header fails closed (401), like the Ludo and Chess sweeps.

const DAY_MS = 24 * 60 * 60 * 1000;

export function createMatchCronRoutes(dependencies: MatchRouteDependencies): Hono {
  const routes = new Hono();
  const nowMs = dependencies.nowMs ?? Date.now;

  const authorized = (c: Context): boolean => {
    const secret = dependencies.config.cronSecret;
    const header = c.req.header("Authorization");
    return Boolean(secret && header && secretsEqual(header, `Bearer ${secret}`));
  };

  const sweep = async (c: Context) => {
    if (!authorized(c)) return c.json({ error: "unauthorized" }, 401);
    try {
      const result = await sweepDeadlines({
        registry: dependencies.registry,
        deadlines: dependencies.deadlines,
        telemetry: dependencies.telemetry,
        nowMs,
      });
      return c.json(result, 200);
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "match_sweep_failed",
          message: (error instanceof Error ? error.message : String(error)).slice(0, 500),
        }),
      );
      return c.json({ error: "sweep_failed" }, 500);
    }
  };

  const prune = async (c: Context) => {
    if (!authorized(c)) return c.json({ error: "unauthorized" }, 401);
    const now = nowMs();
    try {
      const telemetry = await dependencies.maintenance.pruneTelemetry(
        new Date(now - TELEMETRY_RETENTION_DAYS * DAY_MS),
      );
      const nonces = await dependencies.maintenance.pruneNonces(new Date(now));
      return c.json({ prunedTelemetry: telemetry, prunedNonces: nonces }, 200);
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "match_prune_failed",
          message: (error instanceof Error ? error.message : String(error)).slice(0, 500),
        }),
      );
      return c.json({ error: "prune_failed" }, 500);
    }
  };

  routes.get("/sweep-deadlines", sweep);
  routes.post("/sweep-deadlines", sweep);
  routes.get("/prune", prune);
  routes.post("/prune", prune);
  return routes;
}
