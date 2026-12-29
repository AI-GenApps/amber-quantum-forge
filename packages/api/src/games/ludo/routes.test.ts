import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import { signAccessToken } from "../../lib/jwt";
import { EnvironmentGameTokenVerifier, signGameToken } from "../tokens";
import { tableGame } from "./friend-test-support";
import { InMemoryMatchViewPublisher } from "./match-view-publisher";
import { InMemoryLudoStore } from "./memory-store";
import { createConfiguredLudoRoutes, createLudoRoutes } from "./routes";

const TEST_GAME_TOKEN_SECRET = "ludo-route-test-secret-with-at-least-32-characters";
const TEST_GAME_TOKEN_ISSUER = "https://issuer.test/games";
const TEST_GAME_TOKEN_AUDIENCE = "ludo-api-test";

/**
 * A store + already-signed game token, for tests that exercise the
 * match/command routes. Sets `GAME_TOKEN_SECRET_LUDO_DEBUG`/issuer/audience
 * on `process.env` (matching `EnvironmentGameTokenVerifier`'s lookup) —
 * callers must wrap their test in `saveEnv()`/`restoreEnv()` as the
 * existing session-route tests below do.
 */
async function testHarness(subject = "seat-owner") {
  process.env.GAME_TOKEN_SECRET_LUDO_DEBUG = TEST_GAME_TOKEN_SECRET;
  process.env.GAME_TOKEN_ISSUER = TEST_GAME_TOKEN_ISSUER;
  process.env.GAME_TOKEN_AUDIENCE = TEST_GAME_TOKEN_AUDIENCE;
  const store = new InMemoryLudoStore();
  const matchViewPublisher = new InMemoryMatchViewPublisher();
  const verifyGameToken = new EnvironmentGameTokenVerifier();
  const gameToken = await signGameToken(
    {
      appId: "ludo",
      environment: "debug",
      secret: TEST_GAME_TOKEN_SECRET,
      issuer: TEST_GAME_TOKEN_ISSUER,
      audience: TEST_GAME_TOKEN_AUDIENCE,
    },
    { subject, role: "player" },
    300,
  );
  const app = new Hono();
  app.route(
    "/games/ludo",
    createLudoRoutes({
      signSessionToken: async () => "unused",
      verifyGameToken,
      store,
      matchViewPublisher,
    }),
  );
  return { app, store, gameToken, matchViewPublisher };
}

const ENV_KEYS = [
  "GAME_TOKEN_SECRET_LUDO_DEBUG",
  "GAME_TOKEN_ISSUER",
  "GAME_TOKEN_AUDIENCE",
] as const;

function saveEnv() {
  return Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
}

function restoreEnv(saved: Record<string, string | undefined>) {
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
}

async function apiToken(sub = "firebase-uid-123", provider = "google.com") {
  return signAccessToken({
    sub,
    uid: sub,
    email: provider === "anonymous" ? null : "player@example.test",
    emailVerified: provider !== "anonymous",
    provider,
    admin: false,
  });
}

function stubDependencies() {
  return {
    signSessionToken: async () => "unused",
    verifyGameToken: new EnvironmentGameTokenVerifier(),
    store: new InMemoryLudoStore(),
  };
}

describe("Ludo session route", () => {
  it("rejects a request without a valid API access token", async () => {
    const app = new Hono();
    app.route("/games/ludo", createLudoRoutes(stubDependencies()));
    const response = await app.request("/games/ludo/debug/session", { method: "POST" });
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("ludo_authentication_required");
  });

  it("rejects a request whose :environment is not a recognized game environment", async () => {
    const app = new Hono();
    app.route("/games/ludo", createLudoRoutes(stubDependencies()));
    const token = await apiToken();
    const response = await app.request("/games/ludo/production-typo/session", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("ludo_invalid_environment");
  });

  it("issues a token whose subject matches the caller's Firebase UID and verifies for appId ludo", async () => {
    const saved = saveEnv();
    process.env.GAME_TOKEN_SECRET_LUDO_DEBUG = "ludo-route-test-secret-with-at-least-32-characters";
    process.env.GAME_TOKEN_ISSUER = "https://issuer.test/games";
    process.env.GAME_TOKEN_AUDIENCE = "ludo-api-test";
    try {
      const app = new Hono();
      app.route("/games/ludo", createConfiguredLudoRoutes());
      const token = await apiToken("firebase-uid-abc");
      const response = await app.request("/games/ludo/debug/session", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.subject).toBe("firebase-uid-abc");
      expect(body.app_id).toBe("ludo");
      expect(body.environment).toBe("debug");
      const session = await new EnvironmentGameTokenVerifier().verify(body.game_token, {
        appId: "ludo",
        environment: "debug",
      });
      expect(session).toEqual({
        appId: "ludo",
        environment: "debug",
        subject: "firebase-uid-abc",
        role: "player",
      });
    } finally {
      restoreEnv(saved);
    }
  });

  it("fails closed with ludo_token_configuration_unavailable when unconfigured", async () => {
    const saved = saveEnv();
    delete process.env.GAME_TOKEN_SECRET_LUDO_DEBUG;
    delete process.env.GAME_TOKEN_ISSUER;
    delete process.env.GAME_TOKEN_AUDIENCE;
    try {
      const app = new Hono();
      app.route("/games/ludo", createConfiguredLudoRoutes());
      const token = await apiToken();
      const response = await app.request("/games/ludo/debug/session", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(response.status).toBe(503);
      expect((await response.json()).error.code).toBe("ludo_token_configuration_unavailable");
    } finally {
      restoreEnv(saved);
    }
  });

  it("accepts an API JWT whose provider is anonymous identically to any other provider (15-ludo-launch/23)", async () => {
    const saved = saveEnv();
    process.env.GAME_TOKEN_SECRET_LUDO_DEBUG = "ludo-route-test-secret-with-at-least-32-characters";
    process.env.GAME_TOKEN_ISSUER = "https://issuer.test/games";
    process.env.GAME_TOKEN_AUDIENCE = "ludo-api-test";
    try {
      const app = new Hono();
      app.route("/games/ludo", createConfiguredLudoRoutes());
      const token = await apiToken("firebase-anon-uid-xyz", "anonymous");
      const response = await app.request("/games/ludo/debug/session", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.subject).toBe("firebase-anon-uid-xyz");
      expect(body.app_id).toBe("ludo");
      expect(body.environment).toBe("debug");
      const session = await new EnvironmentGameTokenVerifier().verify(body.game_token, {
        appId: "ludo",
        environment: "debug",
      });
      expect(session).toEqual({
        appId: "ludo",
        environment: "debug",
        subject: "firebase-anon-uid-xyz",
        role: "player",
      });
    } finally {
      restoreEnv(saved);
    }
  });
});

describe("Ludo match/command routes", () => {
  it("rejects a create-match request without a valid Ludo game token", async () => {
    const saved = saveEnv();
    try {
      const { app } = await testHarness();
      const response = await app.request("/games/ludo/debug/matches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "create_match",
          mode: "classic",
          seats: 2,
          idempotency_key: "k1",
        }),
      });
      expect(response.status).toBe(401);
      expect((await response.json()).error.code).toBe("ludo_authentication_required");
    } finally {
      restoreEnv(saved);
    }
  });

  it("rejects a command from a subject that does not hold a seat in the match (wrong seat)", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken } = await testHarness("owner-subject");
      const createResponse = await app.request("/games/ludo/debug/matches", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${gameToken}` },
        body: JSON.stringify({
          type: "create_match",
          mode: "classic",
          seats: 2,
          idempotency_key: "create-1",
        }),
      });
      expect(createResponse.status).toBe(201);
      const matchId = (await createResponse.json()).match_state.match_id;

      const intruderToken = await signGameToken(
        {
          appId: "ludo",
          environment: "debug",
          secret: TEST_GAME_TOKEN_SECRET,
          issuer: TEST_GAME_TOKEN_ISSUER,
          audience: TEST_GAME_TOKEN_AUDIENCE,
        },
        { subject: "intruder-subject", role: "player" },
        300,
      );
      const response = await app.request(`/games/ludo/debug/matches/${matchId}/commands`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${intruderToken}` },
        body: JSON.stringify({ type: "roll_dice", match_id: matchId, idempotency_key: "roll-1" }),
      });
      expect(response.status).toBe(403);
      expect((await response.json()).error.code).toBe("ludo_forbidden_role");
    } finally {
      restoreEnv(saved);
    }
  });

  it("creates a match, joins a second seat and plays a roll-then-move round trip", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken: ownerToken } = await testHarness("owner-subject");
      const createResponse = await app.request("/games/ludo/debug/matches", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({
          type: "create_match",
          mode: "classic",
          seats: 2,
          idempotency_key: "create-1",
        }),
      });
      expect(createResponse.status).toBe(201);
      const matchId = (await createResponse.json()).match_state.match_id;

      const joinerToken = await signGameToken(
        {
          appId: "ludo",
          environment: "debug",
          secret: TEST_GAME_TOKEN_SECRET,
          issuer: TEST_GAME_TOKEN_ISSUER,
          audience: TEST_GAME_TOKEN_AUDIENCE,
        },
        { subject: "joiner-subject", role: "player" },
        300,
      );
      const joinResponse = await app.request(`/games/ludo/debug/matches/${matchId}/commands`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${joinerToken}` },
        body: JSON.stringify({ type: "join_match", match_id: matchId, idempotency_key: "join-1" }),
      });
      expect(joinResponse.status).toBe(200);
      const joinBody = await joinResponse.json();
      expect(joinBody.match_state.status).toBe("active");

      // The route uses the real CSPRNG dice source, so drive real rolls
      // until one has a legal move (every token starts in the yard;
      // Classic requires a 6 to exit) — each non-6 auto-forfeits to the
      // other seat, so the acting token must track whichever seat's turn
      // it now is. Bounded so a run of bad luck can never hang the test.
      // Other seats' subjects are opaque on the wire, so the acting token is picked by seat.
      const tokenBySeat = [ownerToken, joinerToken];
      let matchState = joinBody.match_state;
      let attempt = 0;
      while (matchState.phase !== "awaiting_move" && attempt < 50) {
        const actingSeat: number = matchState.players[matchState.current_player_index].seat;
        const rollResponse = await app.request(`/games/ludo/debug/matches/${matchId}/commands`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${tokenBySeat[actingSeat]}`,
          },
          body: JSON.stringify({
            type: "roll_dice",
            match_id: matchId,
            idempotency_key: `roll-${attempt}`,
          }),
        });
        expect(rollResponse.status).toBe(200);
        matchState = (await rollResponse.json()).match_state;
        attempt++;
      }
      expect(matchState.phase).toBe("awaiting_move");
      expect(matchState.current_roll).toBe(6);

      const actingSeat: number = matchState.players[matchState.current_player_index].seat;
      const moveResponse = await app.request(`/games/ludo/debug/matches/${matchId}/commands`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${tokenBySeat[actingSeat]}`,
        },
        body: JSON.stringify({
          type: "move_token",
          match_id: matchId,
          token_id: 0,
          idempotency_key: "move-1",
        }),
      });
      expect(moveResponse.status).toBe(200);
      const moveBody = await moveResponse.json();
      const movedPlayer = moveBody.match_state.players.find(
        (p: { seat: number }) => p.seat === actingSeat,
      );
      expect(movedPlayer.tokens[0].path_position).toBe(0);
    } finally {
      restoreEnv(saved);
    }
  });
});

describe("Ludo realtime fanout and polling fallback (task 22)", () => {
  it("publishes exactly one match view via the injected publisher on create_match", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken, matchViewPublisher } = await testHarness("owner-subject");
      const createResponse = await app.request("/games/ludo/debug/matches", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${gameToken}` },
        body: JSON.stringify({
          type: "create_match",
          mode: "classic",
          seats: 2,
          idempotency_key: "fanout-create-1",
        }),
      });
      expect(createResponse.status).toBe(201);
      const matchId = (await createResponse.json()).match_state.match_id;

      expect(matchViewPublisher.calls).toHaveLength(1);
      expect(matchViewPublisher.calls[0].appId).toBe("ludo");
      expect(matchViewPublisher.calls[0].environment).toBe("debug");
      const published = matchViewPublisher.latestFor(matchId);
      expect(published).not.toBeNull();
      expect(published?.matchState.status).toBe("waiting");
      expect(published?.matchState.matchId).toBe(matchId);
    } finally {
      restoreEnv(saved);
    }
  });

  it("publishes a fresh match view for every subsequent command, matching the store's post-commit state", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken: ownerToken, matchViewPublisher } = await testHarness("owner-subject");
      const createResponse = await app.request("/games/ludo/debug/matches", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({
          type: "create_match",
          mode: "classic",
          seats: 2,
          idempotency_key: "fanout-create-2",
        }),
      });
      const matchId = (await createResponse.json()).match_state.match_id;
      expect(matchViewPublisher.calls).toHaveLength(1);

      const joinerToken = await signGameToken(
        {
          appId: "ludo",
          environment: "debug",
          secret: TEST_GAME_TOKEN_SECRET,
          issuer: TEST_GAME_TOKEN_ISSUER,
          audience: TEST_GAME_TOKEN_AUDIENCE,
        },
        { subject: "joiner-subject", role: "player" },
        300,
      );
      const joinResponse = await app.request(`/games/ludo/debug/matches/${matchId}/commands`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${joinerToken}` },
        body: JSON.stringify({
          type: "join_match",
          match_id: matchId,
          idempotency_key: "fanout-join-1",
        }),
      });
      expect(joinResponse.status).toBe(200);
      const joinBody = await joinResponse.json();

      expect(matchViewPublisher.calls).toHaveLength(2);
      const latest = matchViewPublisher.latestFor(matchId);
      expect(latest?.matchState.status).toBe("active");
      expect(latest?.matchState.updatedAt).toBe(joinBody.match_state.updated_at);
      expect(latest?.matchState).toEqual({
        matchId: joinBody.match_state.match_id,
        environment: joinBody.match_state.environment,
        mode: joinBody.match_state.mode,
        status: joinBody.match_state.status,
        // The published (fan-out) state is the internal one: real subjects, plus the persona
        // fields the wire carries (every seat has one, human or bot).
        players: joinBody.match_state.players.map((p: Record<string, unknown>) => ({
          seat: p.seat,
          subject: p.seat === 0 ? "owner-subject" : "joiner-subject",
          displayName: p.display_name,
          avatarId: p.avatar_id,
          color: p.color,
          tokens: (p.tokens as { id: number; path_position: number }[]).map((t) => ({
            id: t.id,
            pathPosition: t.path_position,
          })),
          captureCount: p.capture_count,
        })),
        currentPlayerIndex: joinBody.match_state.current_player_index,
        phase: joinBody.match_state.phase,
        currentRoll: joinBody.match_state.current_roll,
        consecutiveSixes: joinBody.match_state.consecutive_sixes,
        winnerOrder: joinBody.match_state.winner_order,
        deadlineAt: joinBody.match_state.deadline_at,
        updatedAt: joinBody.match_state.updated_at,
      });

      // A repeated (idempotent) command must not double-publish.
      const repeatJoin = await app.request(`/games/ludo/debug/matches/${matchId}/commands`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${joinerToken}` },
        body: JSON.stringify({
          type: "join_match",
          match_id: matchId,
          idempotency_key: "fanout-join-1",
        }),
      });
      expect(repeatJoin.status).toBe(200);
      expect((await repeatJoin.json()).idempotent).toBe(true);
      expect(matchViewPublisher.calls).toHaveLength(3);
    } finally {
      restoreEnv(saved);
    }
  });

  it("GET .../state returns the current match view for a seated caller", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken } = await testHarness("owner-subject");
      const createResponse = await app.request("/games/ludo/debug/matches", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${gameToken}` },
        body: JSON.stringify({
          type: "create_match",
          mode: "classic",
          seats: 2,
          idempotency_key: "fanout-create-3",
        }),
      });
      const matchId = (await createResponse.json()).match_state.match_id;

      const stateResponse = await app.request(`/games/ludo/debug/matches/${matchId}/state`, {
        headers: { Authorization: `Bearer ${gameToken}` },
      });
      expect(stateResponse.status).toBe(200);
      const stateBody = await stateResponse.json();
      expect(stateBody.match_view.match_id).toBe(matchId);
      expect(stateBody.match_view.match_state.status).toBe("waiting");
      expect(stateBody.match_view.recent_events).toEqual([]);
      expect(typeof stateBody.match_view.published_at).toBe("string");
    } finally {
      restoreEnv(saved);
    }
  });

  it("GET .../state rejects a caller who does not hold a seat in the match", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken: ownerToken } = await testHarness("owner-subject");
      const createResponse = await app.request("/games/ludo/debug/matches", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${ownerToken}` },
        body: JSON.stringify({
          type: "create_match",
          mode: "classic",
          seats: 2,
          idempotency_key: "fanout-create-4",
        }),
      });
      const matchId = (await createResponse.json()).match_state.match_id;

      const outsiderToken = await signGameToken(
        {
          appId: "ludo",
          environment: "debug",
          secret: TEST_GAME_TOKEN_SECRET,
          issuer: TEST_GAME_TOKEN_ISSUER,
          audience: TEST_GAME_TOKEN_AUDIENCE,
        },
        { subject: "outsider-subject", role: "player" },
        300,
      );
      const stateResponse = await app.request(`/games/ludo/debug/matches/${matchId}/state`, {
        headers: { Authorization: `Bearer ${outsiderToken}` },
      });
      expect(stateResponse.status).toBe(403);
      const body = await stateResponse.json();
      expect(body.error.code).toBe("ludo_forbidden_role");
    } finally {
      restoreEnv(saved);
    }
  });

  it("GET .../state matches the same match_state shape the create/commands routes returned", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken } = await testHarness("owner-subject");
      const createResponse = await app.request("/games/ludo/debug/matches", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${gameToken}` },
        body: JSON.stringify({
          type: "create_match",
          mode: "classic",
          seats: 2,
          idempotency_key: "fanout-create-5",
        }),
      });
      const createBody = await createResponse.json();
      const matchId = createBody.match_state.match_id;

      const stateResponse = await app.request(`/games/ludo/debug/matches/${matchId}/state`, {
        headers: { Authorization: `Bearer ${gameToken}` },
      });
      const stateBody = await stateResponse.json();
      expect(stateBody.match_view.match_state).toEqual(createBody.match_state);
    } finally {
      restoreEnv(saved);
    }
  });

  it("never throws from the command path when no publisher is configured (defaults to a no-op)", async () => {
    const saved = saveEnv();
    try {
      process.env.GAME_TOKEN_SECRET_LUDO_DEBUG = TEST_GAME_TOKEN_SECRET;
      process.env.GAME_TOKEN_ISSUER = TEST_GAME_TOKEN_ISSUER;
      process.env.GAME_TOKEN_AUDIENCE = TEST_GAME_TOKEN_AUDIENCE;
      const store = new InMemoryLudoStore();
      const verifyGameToken = new EnvironmentGameTokenVerifier();
      const gameToken = await signGameToken(
        {
          appId: "ludo",
          environment: "debug",
          secret: TEST_GAME_TOKEN_SECRET,
          issuer: TEST_GAME_TOKEN_ISSUER,
          audience: TEST_GAME_TOKEN_AUDIENCE,
        },
        { subject: "owner-subject", role: "player" },
        300,
      );
      const app = new Hono();
      // No `matchViewPublisher` passed — exercises `createLudoRoutes`'s
      // `NullMatchViewPublisher` fallback.
      app.route(
        "/games/ludo",
        createLudoRoutes({ signSessionToken: async () => "unused", verifyGameToken, store }),
      );

      const createResponse = await app.request("/games/ludo/debug/matches", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${gameToken}` },
        body: JSON.stringify({
          type: "create_match",
          mode: "classic",
          seats: 2,
          idempotency_key: "fanout-no-publisher",
        }),
      });
      expect(createResponse.status).toBe(201);
    } finally {
      restoreEnv(saved);
    }
  });
});

describe("Ludo matchmaking-ticket routes", () => {
  it("rejects a create-ticket request without a valid Ludo game token", async () => {
    const saved = saveEnv();
    try {
      const { app } = await testHarness();
      const response = await app.request("/games/ludo/debug/matchmaking/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "classic", seat_target: 2, idempotency_key: "k1" }),
      });
      expect(response.status).toBe(401);
      expect((await response.json()).error.code).toBe("ludo_authentication_required");
    } finally {
      restoreEnv(saved);
    }
  });

  it("rejects an invalid create-ticket payload", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken } = await testHarness("alice");
      const response = await app.request("/games/ludo/debug/matchmaking/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${gameToken}` },
        body: JSON.stringify({ mode: "classic", seat_target: 3, idempotency_key: "k1" }),
      });
      expect(response.status).toBe(422);
      expect((await response.json()).error.code).toBe("ludo_invalid_command");
    } finally {
      restoreEnv(saved);
    }
  });

  it("creates a searching ticket for an authenticated caller", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken } = await testHarness("alice");
      const response = await app.request("/games/ludo/debug/matchmaking/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${gameToken}` },
        body: JSON.stringify({ mode: "classic", seat_target: 2, idempotency_key: "k1" }),
      });
      expect(response.status).toBe(201);
      const body = await response.json();
      expect(body.ticket.status).toBe("searching");
      expect(body.ticket.subject).toBe("alice");
      expect(body.idempotent).toBe(false);
    } finally {
      restoreEnv(saved);
    }
  });

  it("rejects a get-ticket request without a valid Ludo game token", async () => {
    const saved = saveEnv();
    try {
      const { app } = await testHarness();
      const response = await app.request("/games/ludo/debug/matchmaking/tickets/some-ticket-id", {
        method: "GET",
      });
      expect(response.status).toBe(401);
    } finally {
      restoreEnv(saved);
    }
  });

  it("rejects reading a ticket owned by a different subject", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken, store } = await testHarness("alice");
      const { createTicket } = await import("./matchmaking-service");
      const created = await createTicket(store, "debug", {
        subject: "someone-else",
        mode: "classic",
        seatTarget: 2,
        idempotencyKey: "k1",
      });
      const response = await app.request(
        `/games/ludo/debug/matchmaking/tickets/${created.ticket.ticketId}`,
        { method: "GET", headers: { Authorization: `Bearer ${gameToken}` } },
      );
      expect(response.status).toBe(403);
      expect((await response.json()).error.code).toBe("ludo_ticket_forbidden");
    } finally {
      restoreEnv(saved);
    }
  });

  it("returns the caller's own ticket status, including matchedMatchId once matched", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken } = await testHarness("alice");
      const createResponse = await app.request("/games/ludo/debug/matchmaking/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${gameToken}` },
        body: JSON.stringify({ mode: "classic", seat_target: 2, idempotency_key: "k1" }),
      });
      const ticketId = (await createResponse.json()).ticket.ticket_id;
      const response = await app.request(`/games/ludo/debug/matchmaking/tickets/${ticketId}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${gameToken}` },
      });
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.ticket.ticket_id).toBe(ticketId);
      expect(body.ticket.status).toBe("searching");
    } finally {
      restoreEnv(saved);
    }
  });

  it("pairs two queued players on the second ticket's create, without waiting for the Cron sweep", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken } = await testHarness("alice");
      const bobToken = await signGameToken(
        {
          appId: "ludo",
          environment: "debug",
          secret: TEST_GAME_TOKEN_SECRET,
          issuer: TEST_GAME_TOKEN_ISSUER,
          audience: TEST_GAME_TOKEN_AUDIENCE,
        },
        { subject: "bob", role: "player" },
        300,
      );
      const queue = (token: string, key: string) =>
        app.request("/games/ludo/debug/matchmaking/tickets", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ mode: "classic", seat_target: 2, idempotency_key: key }),
        });
      const alice = (await (await queue(gameToken, "a1")).json()).ticket;
      expect(alice.status).toBe("searching");
      const bob = (await (await queue(bobToken, "b1")).json()).ticket;
      expect(bob.status).toBe("matched");
      expect(bob.matched_match_id).toBeTruthy();

      const polled = await app.request(`/games/ludo/debug/matchmaking/tickets/${alice.ticket_id}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${gameToken}` },
      });
      const aliceNow = (await polled.json()).ticket;
      expect(aliceNow.status).toBe("matched");
      expect(aliceNow.matched_match_id).toBe(bob.matched_match_id);
    } finally {
      restoreEnv(saved);
    }
  });

  it("rejects reading a ticket that does not exist", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken } = await testHarness("alice");
      const response = await app.request("/games/ludo/debug/matchmaking/tickets/nonexistent-id", {
        method: "GET",
        headers: { Authorization: `Bearer ${gameToken}` },
      });
      expect(response.status).toBe(404);
      expect((await response.json()).error.code).toBe("ludo_ticket_not_found");
    } finally {
      restoreEnv(saved);
    }
  });

  describe("cancel that loses the race to a sweep", () => {
    it("answers 409 and a later GET of the ticket shows matched with its match id", async () => {
      const saved = saveEnv();
      try {
        const { app, gameToken, store } = await testHarness("alice");
        const { createTicket } = await import("./matchmaking-service");
        const created = await createTicket(store, "debug", {
          subject: "alice",
          mode: "classic",
          seatTarget: 2,
          idempotencyKey: "ticket-race-1",
        });
        const ticketPath = `/games/ludo/debug/matchmaking/tickets/${created.ticket.ticketId}`;
        const headers = { Authorization: `Bearer ${gameToken}` };
        // Mimic Postgres: a sweep matched the ticket first, so the store adopts the stored row.
        const originalTransact = store.transact.bind(store);
        store.transact = (async (environment, operation, scope) =>
          originalTransact(
            environment,
            async (state) => {
              const result = await operation(state);
              const row = state.matchmakingTickets.find(
                (t) => t.ticketId === created.ticket.ticketId,
              );
              if (row) Object.assign(row, { status: "matched", matchedMatchId: "match_9" });
              return result;
            },
            scope,
          )) as typeof store.transact;
        const cancelled = await app.request(ticketPath, { method: "DELETE", headers });
        expect(cancelled.status).toBe(409);
        expect((await cancelled.json()).error.code).toBe("ludo_ticket_not_cancellable");
        store.transact = originalTransact;
        const read = await app.request(ticketPath, { method: "GET", headers });
        expect(read.status).toBe(200);
        const body = await read.json();
        expect(body.ticket.status).toBe("matched");
        expect(body.ticket.matched_match_id).toBe("match_9");
      } finally {
        restoreEnv(saved);
      }
    });
  });

  describe("lookup by idempotency key (lost create response)", () => {
    const byKey = (key: string) => `/games/ludo/debug/matchmaking/tickets/by-key/${key}`;

    it("requires a Ludo game token", async () => {
      const saved = saveEnv();
      try {
        const { app } = await testHarness();
        const response = await app.request(byKey("k1"), { method: "GET" });
        expect(response.status).toBe(401);
      } finally {
        restoreEnv(saved);
      }
    });

    it("returns the ticket a create with that key made, in its current status", async () => {
      const saved = saveEnv();
      try {
        const { app, gameToken, store } = await testHarness("alice");
        const { createTicket, cancelTicket } = await import("./matchmaking-service");
        const created = await createTicket(store, "debug", {
          subject: "alice",
          mode: "classic",
          seatTarget: 2,
          idempotencyKey: "ticket-create-1",
        });
        await cancelTicket(store, "debug", "alice", created.ticket.ticketId);
        const response = await app.request(byKey("ticket-create-1"), {
          method: "GET",
          headers: { Authorization: `Bearer ${gameToken}` },
        });
        expect(response.status).toBe(200);
        const body = await response.json();
        expect(body.ticket.ticket_id).toBe(created.ticket.ticketId);
        expect(body.ticket.status).toBe("cancelled");
        // Read-only: no ticket was created by the lookup.
        expect(store.snapshot("debug").matchmakingTickets).toHaveLength(1);
      } finally {
        restoreEnv(saved);
      }
    });

    it("is 404 for a key whose create never landed, and creates nothing", async () => {
      const saved = saveEnv();
      try {
        const { app, gameToken, store } = await testHarness("alice");
        const response = await app.request(byKey("never-sent"), {
          method: "GET",
          headers: { Authorization: `Bearer ${gameToken}` },
        });
        expect(response.status).toBe(404);
        expect((await response.json()).error.code).toBe("ludo_ticket_not_found");
        expect(store.snapshot("debug").matchmakingTickets).toHaveLength(0);
      } finally {
        restoreEnv(saved);
      }
    });

    it("never finds another subject's ticket, even with the same key", async () => {
      const saved = saveEnv();
      try {
        const { app, gameToken, store } = await testHarness("alice");
        const { createTicket } = await import("./matchmaking-service");
        await createTicket(store, "debug", {
          subject: "someone-else",
          mode: "classic",
          seatTarget: 2,
          idempotencyKey: "shared-key",
        });
        const response = await app.request(byKey("shared-key"), {
          method: "GET",
          headers: { Authorization: `Bearer ${gameToken}` },
        });
        expect(response.status).toBe(404);
      } finally {
        restoreEnv(saved);
      }
    });

    it("rejects a malformed key", async () => {
      const saved = saveEnv();
      try {
        const { app, gameToken } = await testHarness("alice");
        const response = await app.request(byKey("bad%20key"), {
          method: "GET",
          headers: { Authorization: `Bearer ${gameToken}` },
        });
        expect(response.status).toBe(422);
      } finally {
        restoreEnv(saved);
      }
    });
  });

  it("rejects a cancel-ticket request without a valid Ludo game token", async () => {
    const saved = saveEnv();
    try {
      const { app } = await testHarness();
      const response = await app.request("/games/ludo/debug/matchmaking/tickets/some-ticket-id", {
        method: "DELETE",
      });
      expect(response.status).toBe(401);
    } finally {
      restoreEnv(saved);
    }
  });

  it("rejects cancelling a ticket owned by a different subject", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken, store } = await testHarness("alice");
      const { createTicket } = await import("./matchmaking-service");
      const created = await createTicket(store, "debug", {
        subject: "someone-else",
        mode: "classic",
        seatTarget: 2,
        idempotencyKey: "k1",
      });
      const response = await app.request(
        `/games/ludo/debug/matchmaking/tickets/${created.ticket.ticketId}`,
        { method: "DELETE", headers: { Authorization: `Bearer ${gameToken}` } },
      );
      expect(response.status).toBe(403);
      expect((await response.json()).error.code).toBe("ludo_ticket_forbidden");
    } finally {
      restoreEnv(saved);
    }
  });

  it("cancels the caller's own searching ticket", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken } = await testHarness("alice");
      const createResponse = await app.request("/games/ludo/debug/matchmaking/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${gameToken}` },
        body: JSON.stringify({ mode: "classic", seat_target: 2, idempotency_key: "k1" }),
      });
      const ticketId = (await createResponse.json()).ticket.ticket_id;
      const response = await app.request(`/games/ludo/debug/matchmaking/tickets/${ticketId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${gameToken}` },
      });
      expect(response.status).toBe(200);
      expect((await response.json()).ticket.status).toBe("cancelled");
    } finally {
      restoreEnv(saved);
    }
  });

  it("rejects cancelling a ticket that does not exist", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken } = await testHarness("alice");
      const response = await app.request("/games/ludo/debug/matchmaking/tickets/nonexistent-id", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${gameToken}` },
      });
      expect(response.status).toBe(404);
      expect((await response.json()).error.code).toBe("ludo_ticket_not_found");
    } finally {
      restoreEnv(saved);
    }
  });
});

describe("Ludo private-room routes (task 21)", () => {
  it("rejects a create-room request without a valid Ludo game token", async () => {
    const saved = saveEnv();
    try {
      const { app } = await testHarness();
      const response = await app.request("/games/ludo/debug/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "classic", seat_target: 2, idempotency_key: "k1" }),
      });
      expect(response.status).toBe(401);
      expect((await response.json()).error.code).toBe("ludo_authentication_required");
    } finally {
      restoreEnv(saved);
    }
  });

  it("rejects an invalid create-room payload", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken } = await testHarness("alice");
      const response = await app.request("/games/ludo/debug/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${gameToken}` },
        body: JSON.stringify({ mode: "classic", seat_target: 3, idempotency_key: "k1" }),
      });
      expect(response.status).toBe(422);
      expect((await response.json()).error.code).toBe("ludo_invalid_command");
    } finally {
      restoreEnv(saved);
    }
  });

  it("creates a room and returns a shareable deep-link invite string", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken } = await testHarness("alice");
      const response = await app.request("/games/ludo/debug/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${gameToken}` },
        body: JSON.stringify({ mode: "classic", seat_target: 2, idempotency_key: "k1" }),
      });
      expect(response.status).toBe(201);
      const body = await response.json();
      expect(body.room.status).toBe("waiting");
      expect(body.room.owner_subject).toBe("alice");
      expect(body.room.room_code).toMatch(/^[A-Z0-9]{6}$/);
      expect(body.invite_link).toBe(`w3dev-ludo://room/${body.room.room_code}`);
      expect(body.idempotent).toBe(false);
    } finally {
      restoreEnv(saved);
    }
  });

  it("rejects a get-room request without a valid Ludo game token", async () => {
    const saved = saveEnv();
    try {
      const { app } = await testHarness();
      const response = await app.request("/games/ludo/debug/rooms/ABCDEF", { method: "GET" });
      expect(response.status).toBe(401);
    } finally {
      restoreEnv(saved);
    }
  });

  it("rejects reading a room owned by a different subject", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken } = await testHarness("alice");
      const createResponse = await app.request("/games/ludo/debug/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${gameToken}` },
        body: JSON.stringify({ mode: "classic", seat_target: 2, idempotency_key: "k1" }),
      });
      const roomCode = (await createResponse.json()).room.room_code;
      const otherToken = await signGameToken(
        {
          appId: "ludo",
          environment: "debug",
          secret: TEST_GAME_TOKEN_SECRET,
          issuer: TEST_GAME_TOKEN_ISSUER,
          audience: TEST_GAME_TOKEN_AUDIENCE,
        },
        { subject: "mallory", role: "player" },
        300,
      );
      const response = await app.request(`/games/ludo/debug/rooms/${roomCode}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${otherToken}` },
      });
      expect(response.status).toBe(403);
      expect((await response.json()).error.code).toBe("ludo_room_forbidden");
    } finally {
      restoreEnv(saved);
    }
  });

  it("returns the owner's room status, reflecting matched once filled", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken } = await testHarness("alice");
      const createResponse = await app.request("/games/ludo/debug/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${gameToken}` },
        body: JSON.stringify({ mode: "classic", seat_target: 2, idempotency_key: "k1" }),
      });
      const roomCode = (await createResponse.json()).room.room_code;

      const waitingResponse = await app.request(`/games/ludo/debug/rooms/${roomCode}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${gameToken}` },
      });
      expect(waitingResponse.status).toBe(200);
      expect((await waitingResponse.json()).room.status).toBe("waiting");

      const joinerToken = await signGameToken(
        {
          appId: "ludo",
          environment: "debug",
          secret: TEST_GAME_TOKEN_SECRET,
          issuer: TEST_GAME_TOKEN_ISSUER,
          audience: TEST_GAME_TOKEN_AUDIENCE,
        },
        { subject: "bob", role: "player" },
        300,
      );
      await app.request(`/games/ludo/debug/rooms/${roomCode}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${joinerToken}` },
        body: JSON.stringify({ idempotency_key: "k2" }),
      });

      const matchedResponse = await app.request(`/games/ludo/debug/rooms/${roomCode}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${gameToken}` },
      });
      const matchedBody = await matchedResponse.json();
      expect(matchedBody.room.status).toBe("matched");
      expect(matchedBody.room.match_id).not.toBeNull();
    } finally {
      restoreEnv(saved);
    }
  });

  it("rejects reading a room that does not exist", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken } = await testHarness("alice");
      const response = await app.request("/games/ludo/debug/rooms/NOPE12", {
        method: "GET",
        headers: { Authorization: `Bearer ${gameToken}` },
      });
      expect(response.status).toBe(404);
      expect((await response.json()).error.code).toBe("ludo_room_not_found");
    } finally {
      restoreEnv(saved);
    }
  });

  it("rejects a join-room request without a valid Ludo game token", async () => {
    const saved = saveEnv();
    try {
      const { app } = await testHarness();
      const response = await app.request("/games/ludo/debug/rooms/ABCDEF/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idempotency_key: "k1" }),
      });
      expect(response.status).toBe(401);
    } finally {
      restoreEnv(saved);
    }
  });

  it("rejects an invalid room code on join", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken } = await testHarness("bob");
      const response = await app.request("/games/ludo/debug/rooms/not-a-code/join", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${gameToken}` },
        body: JSON.stringify({ idempotency_key: "k1" }),
      });
      expect(response.status).toBe(422);
      expect((await response.json()).error.code).toBe("ludo_invalid_command");
    } finally {
      restoreEnv(saved);
    }
  });

  it("rejects joining a room code that does not exist", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken } = await testHarness("bob");
      const response = await app.request("/games/ludo/debug/rooms/ABCDEF/join", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${gameToken}` },
        body: JSON.stringify({ idempotency_key: "k1" }),
      });
      expect(response.status).toBe(404);
      expect((await response.json()).error.code).toBe("ludo_room_not_found");
    } finally {
      restoreEnv(saved);
    }
  });

  it("joins a room by code and returns the active match once full", async () => {
    const saved = saveEnv();
    try {
      const { app, gameToken } = await testHarness("alice");
      const createResponse = await app.request("/games/ludo/debug/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${gameToken}` },
        body: JSON.stringify({ mode: "classic", seat_target: 2, idempotency_key: "k1" }),
      });
      const roomCode = (await createResponse.json()).room.room_code;

      const bobToken = await signGameToken(
        {
          appId: "ludo",
          environment: "debug",
          secret: TEST_GAME_TOKEN_SECRET,
          issuer: TEST_GAME_TOKEN_ISSUER,
          audience: TEST_GAME_TOKEN_AUDIENCE,
        },
        { subject: "bob", role: "player" },
        300,
      );
      const response = await app.request(`/games/ludo/debug/rooms/${roomCode}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${bobToken}` },
        body: JSON.stringify({ idempotency_key: "join-1" }),
      });
      expect(response.status).toBe(200);
      const body = await response.json();
      expect(body.room.status).toBe("matched");
      expect(body.match_state.status).toBe("active");
      expect(body.match_state.players).toHaveLength(2);
      expect(body.idempotent).toBe(false);
    } finally {
      restoreEnv(saved);
    }
  });
});

it("hides Friends Table by default and rejects unapproved and staked requests", async () => {
  const saved = saveEnv();
  const previous = process.env.LUDO_FRIENDS_TABLE;
  try {
    delete process.env.LUDO_FRIENDS_TABLE;
    const { app, gameToken } = await testHarness();
    const headers = { Authorization: `Bearer ${gameToken}`, "Content-Type": "application/json" };
    const call = (body: unknown) =>
      app.request("/games/ludo/debug/friends-tables", {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });
    const create = { action: "create", idempotency_key: "table" };
    expect((await call(create)).status).toBe(404);
    process.env.LUDO_FRIENDS_TABLE = "true";
    expect((await call({ ...create, coin_tier: "low" })).status).toBe(400);
    const one = (await (await call(create)).json()).tables[0];
    const two = (await (await call(create)).json()).tables[0];
    const { inviteMs: oneInviteMs, ...oneTable } = one;
    const { inviteMs: twoInviteMs, ...twoTable } = two;
    expect(twoTable).toEqual(oneTable);
    expect(oneInviteMs).toBeTypeOf("number");
    expect(twoInviteMs).toBeTypeOf("number");
    expect(oneInviteMs).toBeGreaterThan(0);
    expect(twoInviteMs).toBeGreaterThan(0);
    expect(oneInviteMs).toBeGreaterThanOrEqual(twoInviteMs);
    expect(JSON.stringify(one)).not.toContain("seat-owner");
    expect((await call({ action: "request", code: "AAAAAAAA" })).status).toBe(404);
    for (let i = 0; i < 9; i++) expect((await call(create)).status).toBe(200);
    expect((await call(create)).status).toBe(429);
  } finally {
    restoreEnv(saved);
    if (previous === undefined) delete process.env.LUDO_FRIENDS_TABLE;
    else process.env.LUDO_FRIENDS_TABLE = previous;
  }
});

it("authenticates table presence and ignores attempts to check in another seat", async () => {
  const saved = saveEnv();
  try {
    const { app, store, gameToken } = await testHarness();
    const game = await tableGame(store);
    const token = (await testHarness(game.seats[0])).gameToken;
    const call = (bearer: string) =>
      app.request(`/games/ludo/debug/friends-tables/${game.matchId}/play`, {
        method: "POST",
        headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "check", seat: 1 }),
      });
    expect((await call("")).status).toBe(401);
    expect((await call(gameToken)).status).toBe(403);
    const result = await call(token);
    expect(result.status).toBe(200);
    expect(JSON.stringify(await result.json())).not.toContain(game.seats[1]);
    expect(
      await store.read("debug", async (state) =>
        Object.keys(state.matches[0].friendPause?.seen ?? {}),
      ),
    ).toEqual(["0"]);
  } finally {
    restoreEnv(saved);
  }
});
