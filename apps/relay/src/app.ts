import type { NonceStore } from "@repo/match-core";
import { Hono } from "hono";
import { createHealthRoutes, type ReadinessProbe } from "./health";
import type { Logger } from "./log";
import { createPublishRoute } from "./publish";
import type { RoomRegistry } from "./rooms";

/// The HTTP surface of the relay: health and publish. The WebSocket upgrade is handled in
/// `server.ts` before a request reaches this app.

export interface RelayAppOptions {
  rooms: RoomRegistry;
  hmacSecret: string;
  nonces: NonceStore;
  probe: ReadinessProbe;
  version: string;
  log: Logger;
  now?: () => number;
}

export function createRelayApp(options: RelayAppOptions): Hono {
  const app = new Hono();
  app.route("/", createHealthRoutes(options.probe, options.version));
  app.route(
    "/",
    createPublishRoute({
      rooms: options.rooms,
      hmacSecret: options.hmacSecret,
      nonces: options.nonces,
      log: options.log,
      ...(options.now ? { now: options.now } : {}),
    }),
  );
  app.notFound((c) => c.json({ error: "not_found" }, 404));
  app.onError((error, c) => {
    options.log.error("request_failed", { name: error.name, message: error.message.slice(0, 300) });
    return c.json({ error: "internal_error" }, 500);
  });
  return app;
}
