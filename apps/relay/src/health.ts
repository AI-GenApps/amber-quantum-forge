import { Hono } from "hono";

/// `/healthz` is liveness (the process answers). `/readyz` is readiness: the database answers.
/// A standby instance is ready; it reports `leader: false`.

export interface ReadinessProbe {
  /** Resolves when the database answers, rejects otherwise. */
  pingDatabase(): Promise<void>;
  isLeader(): boolean;
}

export function createHealthRoutes(probe: ReadinessProbe, version: string): Hono {
  const routes = new Hono();
  routes.get("/healthz", (c) => c.json({ ok: true, version }));
  routes.get("/readyz", async (c) => {
    try {
      await probe.pingDatabase();
    } catch {
      return c.json({ ok: false, database: false, leader: probe.isLeader(), version }, 503);
    }
    return c.json({ ok: true, database: true, leader: probe.isLeader(), version }, 200);
  });
  return routes;
}
