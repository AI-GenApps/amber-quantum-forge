import {
  type NonceStore,
  parsePublishRequest,
  RELAY_PUBLISH_PATH,
  readSignatureHeaders,
  verifyRequest,
} from "@repo/match-core";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { Logger } from "./log";
import type { RoomRegistry } from "./rooms";

/// `POST /v1/publish`: the API hands a frame to the relay after a command committed. The request is
/// HMAC signed (`timestamp.nonce.body`, 60 s skew, replay-checked), so only the API can publish.

/** Largest accepted publish body. A Ludo match view is a few kilobytes. */
export const MAX_PUBLISH_BYTES = 65_536;

export interface PublishRouteOptions {
  rooms: RoomRegistry;
  hmacSecret: string;
  nonces: NonceStore;
  log: Logger;
  now?: () => number;
}

export function createPublishRoute(options: PublishRouteOptions): Hono {
  const routes = new Hono();
  const now = options.now ?? Date.now;

  routes.post(
    RELAY_PUBLISH_PATH,
    bodyLimit({
      maxSize: MAX_PUBLISH_BYTES,
      onError: (c) => c.json({ error: "body_too_large" }, 413),
    }),
    async (c) => {
      const raw = await c.req.text();
      const verified = await verifyRequest(
        options.hmacSecret,
        readSignatureHeaders(c.req.raw.headers),
        raw,
        { nowMs: now(), nonces: options.nonces },
      );
      if (!verified.ok) {
        options.log.warn("publish_rejected", { reason: verified.reason });
        return c.json({ error: "invalid_signature", reason: verified.reason }, 401);
      }
      let body: unknown;
      try {
        body = JSON.parse(raw);
      } catch {
        return c.json({ error: "invalid_request" }, 400);
      }
      const request = parsePublishRequest(body);
      if (!request) return c.json({ error: "invalid_request" }, 400);
      const outcome = options.rooms.publish(request.gameId, request.matchId, request.payload);
      return c.json({ ok: true, seq: outcome.seq, delivered: outcome.delivered }, 200);
    },
  );
  return routes;
}
