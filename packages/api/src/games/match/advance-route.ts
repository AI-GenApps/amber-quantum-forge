import {
  API_ADVANCE_PATH,
  type DeadlineKey,
  parseAdvanceRequest,
  readSignatureHeaders,
  type SubjectKind,
  verifyRequest,
} from "@repo/match-core";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { createWindowLimiter } from "./rate-limit";
import type { MatchRouteDependencies } from "./route-context";

/// `POST /api/games/internal/advance`: the relay timer fires it when a deadline falls due. The
/// request is HMAC signed (timestamp, nonce, body); the nonce is claimed in a store shared by all
/// API instances, so a captured request cannot be replayed on another instance. The game's
/// advance handler is idempotent, and a timer for a version older than the stored one is dropped.

const MAX_BODY_BYTES = 4_096;

export function createAdvanceRoute(dependencies: MatchRouteDependencies): Hono {
  const routes = new Hono();
  const nowMs = dependencies.nowMs ?? Date.now;
  const limiter = createWindowLimiter(dependencies.advanceRateLimitPerMinute ?? 1_200, 60_000);

  routes.post(
    API_ADVANCE_PATH.replace("/api/games", ""),
    bodyLimit({
      maxSize: MAX_BODY_BYTES,
      onError: (c) => c.json({ error: "body_too_large" }, 413),
    }),
    async (c) => {
      const now = nowMs();
      const secret = dependencies.config.hmacSecret;
      if (!secret) return c.json({ error: "advance_unavailable" }, 503);

      const raw = await c.req.text();
      const verified = await verifyRequest(secret, readSignatureHeaders(c.req.raw.headers), raw, {
        nowMs: now,
        nonces: dependencies.nonces,
      });
      if (!verified.ok) return c.json({ error: "invalid_signature", reason: verified.reason }, 401);
      // Only signed requests spend the budget, so unauthenticated garbage cannot starve the relay.
      if (!limiter.take(now)) {
        c.header("Retry-After", String(limiter.retryAfterSeconds(now)));
        return c.json({ error: "rate_limited" }, 429);
      }

      let body: unknown;
      try {
        body = JSON.parse(raw);
      } catch {
        return c.json({ error: "invalid_request" }, 400);
      }
      const request = parseAdvanceRequest(body);
      if (!request) return c.json({ error: "invalid_request" }, 400);
      const handler = dependencies.registry.get(request.gameId);
      if (!handler) return c.json({ error: "unknown_game" }, 404);

      const key: DeadlineKey = {
        gameId: request.gameId,
        kind: request.kind,
        id: request.subjectId,
      };
      const current = await dependencies.deadlines.find(key);
      if (current && current.version > request.version) {
        return c.json({ ok: true, status: "stale", next: current }, 200);
      }
      let subjectKind: SubjectKind = "human";
      try {
        const outcome = await handler.advance(
          { ...key, version: request.version },
          new Date(now).toISOString(),
        );
        subjectKind = outcome.subjectKind ?? "human";
        if (outcome.next !== undefined) {
          await dependencies.deadlines.apply(key, outcome.next, request.version);
        }
      } catch (error) {
        console.error(
          JSON.stringify({
            event: "match_advance_failed",
            gameId: request.gameId,
            kind: request.kind,
            name: error instanceof Error ? error.name : typeof error,
            message: (error instanceof Error ? error.message : String(error)).slice(0, 500),
          }),
        );
        return c.json({ error: "advance_failed" }, 500);
      }
      await dependencies.telemetry.record(null, {
        event: "relay_advance",
        gameId: request.gameId,
        ...(key.kind === "match" ? { matchId: key.id } : {}),
        ...(key.kind === "ticket" ? { ticketId: key.id } : {}),
        subjectKind,
        ...(current ? { valueMs: Math.max(0, now - Date.parse(current.dueAt)) } : {}),
        meta: { kind: key.kind },
      });
      return c.json(
        { ok: true, status: "advanced", next: await dependencies.deadlines.find(key) },
        200,
      );
    },
  );
  return routes;
}
