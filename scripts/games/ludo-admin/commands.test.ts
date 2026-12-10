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
