import {
  isValidGameId,
  RELAY_SUBPROTOCOL,
  RELAY_TOKEN_TTL_SECONDS,
  signRelayToken,
} from "@repo/match-core";
import { Hono } from "hono";
import { isRelayEnabled } from "./config";
import type { MatchRouteDependencies } from "./route-context";

/// `POST /api/games/:gameId/matches/:matchId/relay-token`: normal API auth, then the game's own
/// seat check. The token's `sub` is the opaque per-match id the adapter returns, never a uid.

const MAX_MATCH_ID_LENGTH = 128;

export function createRelayTokenRoute(dependencies: MatchRouteDependencies): Hono {
  const routes = new Hono();
  const nowMs = dependencies.nowMs ?? Date.now;

  routes.post("/:gameId/matches/:matchId/relay-token", async (c) => {
    const { config } = dependencies;
    if (!isRelayEnabled(config) || !config.tokenSecret || !config.publicWsUrl) {
      return c.json({ error: "relay_disabled" }, 503);
    }
    const caller = await dependencies.authenticate(c.req.header("Authorization"));
    if (!caller) return c.json({ error: "authentication_required" }, 401);

    const gameId = c.req.param("gameId");
    const matchId = c.req.param("matchId");
    if (!isValidGameId(gameId) || matchId.length === 0 || matchId.length > MAX_MATCH_ID_LENGTH) {
      return c.json({ error: "match_not_found" }, 404);
    }
    const adapter = dependencies.registry.get(gameId);
    if (!adapter?.authorizeRelay) return c.json({ error: "match_not_found" }, 404);
    const access = await adapter.authorizeRelay(caller.subject, matchId);
    if (!access) return c.json({ error: "match_not_found" }, 404);

    const issuedAtMs = nowMs();
    const token = await signRelayToken(
      config.tokenSecret,
      {
        sub: access.sub,
        gameId,
        matchId,
        ...(access.seat === undefined ? {} : { seat: access.seat }),
      },
      { nowMs: issuedAtMs },
    );
    return c.json(
      {
        token,
        url: config.publicWsUrl,
        protocol: RELAY_SUBPROTOCOL,
        expiresAt: new Date(issuedAtMs + RELAY_TOKEN_TTL_SECONDS * 1000).toISOString(),
      },
      200,
    );
  });
  return routes;
}
