import type { Context } from "hono";
import { Hono } from "hono";
import { registerConfiguredChessMatchAdapter } from "./match-registration";
import { configuredChessService } from "./routes";
import type { ChessService } from "./service";

/// `GET/POST /games/chess/cron/sweep-timeouts`, called every minute by Vercel
/// Cron (apps/web/vercel.json). Backstop only: timeouts are also applied lazily
/// on every match read and write. Vercel sends `Authorization: Bearer
/// <CRON_SECRET>`; the route fails closed (401) when the secret is unset or
/// does not match.

export interface ChessCronDependencies {
  service: ChessService;
  /** `process.env.CRON_SECRET`; a missing value fails every request closed. */
  cronSecret: string | undefined;
}

export function createChessCronRoutes(dependencies: ChessCronDependencies): Hono {
  const routes = new Hono();
  const sweep = async (c: Context) => {
    const secret = dependencies.cronSecret;
    if (!secret || c.req.header("Authorization") !== `Bearer ${secret}`) {
      return c.json({ error: "unauthorized" }, 401);
    }
    try {
      return c.json(await dependencies.service.sweep(), 200);
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "chess_cron_sweep_failed",
          message: (error instanceof Error ? error.message : String(error)).slice(0, 500),
        }),
      );
      return c.json({ error: "sweep_failed" }, 500);
    }
  };
  routes.get("/sweep-timeouts", sweep);
  routes.post("/sweep-timeouts", sweep);
  return routes;
}

export function createConfiguredChessCronRoutes(): Hono {
  // Chess deadlines are advanced by the match service (relay timer, deadline sweep); the legacy
  // sweep below stays as the fallback.
  registerConfiguredChessMatchAdapter();
  return createChessCronRoutes({
    service: configuredChessService(),
    cronSecret: process.env.CRON_SECRET,
  });
}
