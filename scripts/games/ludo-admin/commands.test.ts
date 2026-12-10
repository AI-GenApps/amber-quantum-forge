import { describe, expect, test } from "bun:test";
import { parseCoinTier } from "./api";
import { run } from "./cli";
import { BASE, createTestEnv, matchState, seedPlayer } from "./test-helpers";

const room = {
  room_code: "ABC123",
  mode: "quick",
  seat_target: 4,
  status: "waiting",
  match_id: null,
  coin_tier: "low",
  expires_at: "2026-12-11T00:00:00.000Z",
};

describe("command building", () => {
  test("room create posts mode/seat_target/coin_tier with a valid idempotency key", async () => {
    const env = createTestEnv((call) =>
      call.url === `${BASE}/api/games/ludo/staging/rooms`
        ? { status: 201, json: { room, invite_link: "w3dev-ludo://room/ABC123" } }
        : undefined,
    );
    seedPlayer(env, "alice");
    env.ctx.store.update("alice", (player) => {
      player.gameTokens = {
        [`${BASE}#staging`]: { token: "game-token-alice", expiresAt: env.clock.now + 280_000 },
      };
    });
    await run(
      [
        "room",
        "create",
        "--as",
        "alice",
        "--seats",
        "4",
        "--mode",
        "quick",
        "--coin-tier",
        "500",
        "--env",
        "staging",
      ],
      env.ctx,
    );
    const call = env.calls[0];
    expect(call.method).toBe("POST");
    expect(call.headers.authorization).toBe("Bearer game-token-alice");
    expect(call.body).toMatchObject({ mode: "quick", seat_target: 4, coin_tier: "low" });
    expect((call.body as { idempotency_key: string }).idempotency_key).toMatch(
      /^[A-Za-z0-9._:-]{1,128}$/,
    );
    expect(env.lines.join("\n")).toContain("room ABC123 created");
    expect(env.lines.join("\n")).toContain("invite: w3dev-ludo://room/ABC123");
  });

  test("room join upper-cases the code and prints the match id", async () => {
    const env = createTestEnv((call) =>
      call.url === `${BASE}/api/games/ludo/debug/rooms/ABC123/join`
        ? {
            json: {
              room: { ...room, status: "matched" },
              match_state: matchState({ match_id: "m42" }),
            },
          }
        : undefined,
    );
    seedPlayer(env, "bob");
    await run(["room", "join", "abc123", "--as", "bob"], env.ctx);
    expect(env.lines.join("\n")).toContain("match m42");
  });

  test("queue creates a ticket, polls until matched and prints the match id", async () => {
    let polls = 0;
    const env = createTestEnv((call) => {
      if (call.method === "POST" && call.url.endsWith("/matchmaking/tickets")) {
        return {
          status: 201,
          json: { ticket: { ticket_id: "t1", status: "searching", matched_match_id: null } },
        };
      }
      if (call.url.endsWith("/matchmaking/tickets/t1")) {
        polls++;
        return {
          json: {
            ticket: {
              ticket_id: "t1",
              status: polls < 2 ? "searching" : "matched",
              matched_match_id: polls < 2 ? null : "m9",
            },
          },
        };
      }
      return undefined;
    });
    seedPlayer(env, "alice");
    await run(["queue", "--as", "alice", "--seats", "2", "--coin-tier", "2000"], env.ctx);
    expect(env.calls[0].body).toMatchObject({ mode: "classic", seat_target: 2, coin_tier: "mid" });
    expect(env.lines.join("\n")).toContain("matched: match m9");
  });

  test("match show prints the board for the observer", async () => {
    const env = createTestEnv((call) =>
      call.url === `${BASE}/api/games/ludo/debug/matches/m1`
        ? { json: { match_state: matchState() } }
        : undefined,
    );
    seedPlayer(env, "alice", "uid-a");
    await run(["match", "show", "m1", "--as", "alice"], env.ctx);
    const text = env.lines.join("\n");
    expect(text).toContain(
      "seat 0 red subject=uid-a captures=0  <- TURN  <- CLI-controlled".replace(
        "  <- TURN  <- CLI-controlled",
        "  <- CLI-controlled  <- TURN",
      ),
    );
  });

  test("match claim-timeout sends claim_timeout as the player", async () => {
    const env = createTestEnv((call) =>
      call.url.endsWith("/commands")
        ? {
            json: {
              match_state: matchState({ status: "finished", winner_order: [0] }),
              idempotent: false,
            },
          }
        : undefined,
    );
    seedPlayer(env, "alice", "uid-a");
    await run(["match", "claim-timeout", "m1", "--as", "alice"], env.ctx);
    expect(env.calls[0].url).toBe(`${BASE}/api/games/ludo/debug/matches/m1/commands`);
    expect(env.calls[0].headers.authorization).toBe("Bearer game-token-alice");
    expect(env.calls[0].body).toMatchObject({ type: "claim_timeout", match_id: "m1" });
    expect((env.calls[0].body as { idempotency_key: string }).idempotency_key).toMatch(
      /^[A-Za-z0-9._:-]{1,128}$/,
    );
    expect(env.lines.join("\n")).toContain(
      "claim-timeout sent for uid-a on match m1: status=finished",
    );
    await expect(run(["match", "claim-timeout", "m1"], env.ctx)).rejects.toThrow("--as");
    await expect(run(["match", "bogus", "m1"], env.ctx)).rejects.toThrow("Unknown match command");
    expect(env.calls).toHaveLength(1);
  });

  test("match surrender sends a surrender command as the player", async () => {
    const env = createTestEnv((call) =>
      call.url.endsWith("/commands")
        ? {
            json: {
              match_state: matchState({ status: "finished", winner_order: [1] }),
              idempotent: false,
            },
          }
        : undefined,
    );
    seedPlayer(env, "alice", "uid-a");
    await run(["match", "surrender", "m1", "--as", "alice"], env.ctx);
    expect(env.calls[0].url).toBe(`${BASE}/api/games/ludo/debug/matches/m1/commands`);
    expect(env.calls[0].headers.authorization).toBe("Bearer game-token-alice");
    expect(env.calls[0].body).toMatchObject({ type: "surrender", match_id: "m1" });
    expect(env.lines.join("\n")).toContain("surrender sent for uid-a on match m1: status=finished");
    await expect(run(["match", "surrender", "m1"], env.ctx)).rejects.toThrow("--as");
  });

  test("match show --admin reads through the admin route with the admin access token", async () => {
    const env = createTestEnv((call) =>
      call.url === `${BASE}/api/games/ludo/debug/admin/matches/m1`
        ? { json: { match_state: matchState() } }
        : undefined,
    );
    env.ctx.store.save({
      name: "cli-admin",
      subject: "uid-admin",
      firebaseRefreshToken: "r",
      apiAccessToken: {
        token: "admin-access",
        expiresAt: env.clock.now + 3_600_000,
        baseUrl: BASE,
      },
      isAdmin: true,
      createdAt: "2026-12-10T00:00:00.000Z",
    });
    await run(["match", "show", "m1", "--admin"], env.ctx);
    expect(env.calls).toHaveLength(1);
    expect(env.calls[0].method).toBe("GET");
    expect(env.calls[0].headers.authorization).toBe("Bearer admin-access");
    expect(env.lines.join("\n")).toContain("seat 0 red subject=uid-a");
  });

  test("match show as cli-admin or with no flag reads through the admin route", async () => {
    const env = createTestEnv((call) =>
      call.url === `${BASE}/api/games/ludo/debug/admin/matches/m1`
        ? { json: { match_state: matchState() } }
        : undefined,
    );
    env.ctx.store.save({
      name: "cli-admin",
      subject: "uid-admin",
      firebaseRefreshToken: "r",
      apiAccessToken: {
        token: "admin-access",
        expiresAt: env.clock.now + 3_600_000,
        baseUrl: BASE,
      },
      isAdmin: true,
      createdAt: "2026-12-10T00:00:00.000Z",
    });
    await run(["match", "show", "m1", "--as", "cli-admin"], env.ctx);
    await run(["match", "show", "m1"], env.ctx);
    expect(env.calls).toHaveLength(2);
    for (const call of env.calls) {
      expect(call.url).toBe(`${BASE}/api/games/ludo/debug/admin/matches/m1`);
      expect(call.headers.authorization).toBe("Bearer admin-access");
    }
  });

  test("match show --admin needs bootstrap first", async () => {
    const env = createTestEnv(() => undefined);
    await expect(run(["match", "show", "m1", "--admin"], env.ctx)).rejects.toThrow(
      "admin bootstrap",
    );
    await expect(run(["match", "show", "m1"], env.ctx)).rejects.toThrow("admin bootstrap");
  });

  test("match show as a player without a seat explains the 403 and points at --admin", async () => {
    const env = createTestEnv((call) =>
      call.url === `${BASE}/api/games/ludo/debug/matches/m1`
        ? {
            status: 403,
            json: { error: { code: "ludo_forbidden_role", message: "Not a seat in this match" } },
          }
        : undefined,
    );
    seedPlayer(env, "alice", "uid-a");
    await expect(run(["match", "show", "m1", "--as", "alice"], env.ctx)).rejects.toThrow(
      "match show m1 --admin",
    );
  });

  test("production is rejected and unknown commands are usage errors", async () => {
    const env = createTestEnv(() => undefined);
    await expect(run(["player", "list", "--env", "production"], env.ctx)).rejects.toThrow(
      "never targeted",
    );
    await expect(run(["bogus"], env.ctx)).rejects.toThrow("Unknown command");
  });

  test("coin tiers map stakes to server tier names", () => {
    expect(parseCoinTier("500")).toBe("low");
    expect(parseCoinTier("10000")).toBe("high");
    expect(parseCoinTier("mid")).toBe("mid");
    expect(() => parseCoinTier("7")).toThrow();
  });

  test("roll and move commands carry match_id, a fixed idempotency key and token_id", async () => {
    const env = createTestEnv((call) =>
      call.url.endsWith("/commands")
        ? { json: { match_state: matchState(), idempotent: false } }
        : undefined,
    );
    seedPlayer(env, "alice", "uid-a");
    const { LudoApi } = await import("./api");
    const { PlayerAuth } = await import("./auth");
    const api = new LudoApi(env.ctx, new PlayerAuth(env.ctx, "alice"));
    await api.command("m1", { type: "roll_dice" });
    await api.command("m1", { type: "move_token", tokenId: 2 });
    expect(env.calls[0].body).toMatchObject({ type: "roll_dice", match_id: "m1" });
    expect(env.calls[1].body).toMatchObject({ type: "move_token", match_id: "m1", token_id: 2 });
    expect(env.calls[0].url).toBe(`${BASE}/api/games/ludo/debug/matches/m1/commands`);
  });
});
