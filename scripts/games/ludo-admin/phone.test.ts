import { describe, expect, test } from "bun:test";
import { LudoApi } from "./api";
import { PlayerAuth } from "./auth";
import { run } from "./cli";
import { phoneDeeplink, phoneTurn, readPubspecVersion, resolvePhoneSeat } from "./phone";
import { BASE, createTestEnv, matchState, seedPlayer, token } from "./test-helpers";

describe("phone helpers", () => {
  test("pubspec version drops the build number", () => {
    expect(readPubspecVersion("name: ludo\nversion: 0.1.0+7\n")).toBe("0.1.0");
  });

  test("phone seat is the only non-observer seat, or must be explicit", () => {
    expect(resolvePhoneSeat(matchState(), "uid-a")).toBe(1);
    const four = matchState({
      players: [0, 1, 2, 3].map((seat) => ({
        seat,
        subject: `uid-${seat}`,
        color: (["red", "green", "yellow", "blue"] as const)[seat],
        tokens: [token(0, -1)],
        capture_count: 0,
      })),
    });
    expect(() => resolvePhoneSeat(four, "uid-0")).toThrow("--seat");
    expect(resolvePhoneSeat(four, "uid-0", 2)).toBe(2);
  });

  test("deeplink opens the room URL on the iPhone with the runner env", async () => {
    const env = createTestEnv(() => undefined);
    await phoneDeeplink(env.ctx, "abc123");
    expect(env.execCalls).toHaveLength(1);
    const call = env.execCalls[0];
    expect(call.command).toBe("agent-device");
    expect(call.args).toEqual([
      "open",
      "app.w3dev.ludo.debug",
      "w3dev-ludo://room/ABC123",
      "--platform",
      "ios",
      "--device",
      "W3Dev’s iPhone 12",
    ]);
    expect(call.env?.AGENT_DEVICE_IOS_TEAM_ID).toBe("54GU9HH6YU");
    expect(call.env?.AGENT_DEVICE_IOS_BUNDLE_ID).toBe("app.w3dev.agentdevice.runner");
    await expect(phoneDeeplink(env.ctx, "nope")).rejects.toThrow("6-character");
  });

  test("deeplink appends --session when given", async () => {
    const env = createTestEnv(() => undefined);
    await phoneDeeplink(env.ctx, "abc123", "G3");
    expect(env.execCalls[0].args.slice(-2)).toEqual(["--session", "G3"]);
  });

  test("phone turn --session reaches every agent-device press", async () => {
    const rolled = matchState({
      current_player_index: 1,
      phase: "awaiting_move",
      current_roll: 6,
      updated_at: "2026-12-10T00:00:01.000Z",
    });
    const moved = matchState({ current_player_index: 0, updated_at: "2026-12-10T00:00:02.000Z" });
    const states = [matchState({ current_player_index: 1 }), rolled, moved];
    let index = 0;
    const env = createTestEnv((call) =>
      call.url === `${BASE}/api/games/ludo/debug/matches/m1`
        ? { json: { match_state: states[Math.min(index, states.length - 1)] } }
        : undefined,
    );
    seedPlayer(env, "alice", "uid-a");
    const original = env.ctx.exec;
    env.ctx.exec = async (command, args, options) => {
      const result = await original(command, args, options);
      index++;
      return result;
    };
    await run(["phone", "turn", "m1", "--observer", "alice", "--session", "G9"], env.ctx);
    expect(env.execCalls).toHaveLength(2);
    for (const call of env.execCalls) expect(call.args.slice(-2)).toEqual(["--session", "G9"]);
  });

  test("without --session no --session argument is added", async () => {
    const env = createTestEnv(() => undefined);
    await run(["phone", "deeplink", "abc123"], env.ctx);
    expect(env.execCalls[0].args).not.toContain("--session");
    await run(["phone", "deeplink", "abc123", "--session", "S1"], env.ctx);
    expect(env.execCalls[1].args.slice(-2)).toEqual(["--session", "S1"]);
  });
});

describe("phone turn", () => {
  function observerEnv(states: ReturnType<typeof matchState>[]) {
    let index = 0;
    const env = createTestEnv((call) => {
      if (call.url === `${BASE}/api/games/ludo/debug/matches/m1`) {
        const state = states[Math.min(index, states.length - 1)];
        // advance only after an agent-device press happened (the "phone" acted)
        return { json: { match_state: state } };
      }
      return undefined;
    });
    seedPlayer(env, "alice", "uid-a");
    const advance = () => {
      index++;
    };
    return { env, advance, api: new LudoApi(env.ctx, new PlayerAuth(env.ctx, "alice")) };
  }

  test("refuses when it is not the phone's turn", async () => {
    const { env, api } = observerEnv([matchState({ current_player_index: 0 })]);
    const result = await phoneTurn(env.ctx, { observer: api, matchId: "m1", strategy: "first" });
    expect(result).toEqual({ kind: "not-phone-turn", currentSeat: 0, phoneSeat: 1 });
    expect(env.execCalls).toHaveLength(0);
  });

  test("presses roll, waits for the roll to land, then presses the legal token", async () => {
    const rolled = matchState({
      current_player_index: 1,
      phase: "awaiting_move",
      current_roll: 6,
      updated_at: "2026-12-10T00:00:01.000Z",
    });
    const moved = matchState({
      current_player_index: 0,
      updated_at: "2026-12-10T00:00:02.000Z",
    });
    const start = matchState({ current_player_index: 1 });
    const { env, api, advance } = observerEnv([start, rolled, moved]);
    const original = env.ctx.exec;
    env.ctx.exec = async (command, args, options) => {
      const result = await original(command, args, options);
      advance();
      return result;
    };
    const result = await phoneTurn(env.ctx, { observer: api, matchId: "m1", strategy: "first" });
    expect(result.kind).toBe("acted");
    expect(env.execCalls.map((call) => call.args[1])).toEqual([
      'id="ludo-roll-dice"',
      'id="ludo-token-green-0"',
    ]);
    if (result.kind === "acted")
      expect(result.summary).toBe("rolled 6, moved token 0 (legal: 0,1,2,3)");
  });

  test("default settle window is 20 s: a 7 s late roll still counts as landed", async () => {
    const rolled = matchState({
      current_player_index: 1,
      phase: "awaiting_move",
      current_roll: 6,
      updated_at: "2026-12-10T00:00:01.000Z",
    });
    const moved = matchState({ current_player_index: 0, updated_at: "2026-12-10T00:00:02.000Z" });
    const start = matchState({ current_player_index: 1 });
    const { env, api } = observerEnv([start, rolled, moved]);
    // Reads return `start` until 7 s after the first press, then `rolled`, then `moved`.
    let pressedAt = 0;
    let presses = 0;
    const original = env.ctx.exec;
    env.ctx.exec = async (command, args, options) => {
      presses++;
      pressedAt = env.clock.now;
      return original(command, args, options);
    };
    const baseFetch = env.ctx.fetch;
    env.ctx.fetch = async (input, init) => {
      if (String(input) === `${BASE}/api/games/ludo/debug/matches/m1`) {
        const state =
          presses === 0
            ? start
            : presses === 1
              ? env.clock.now - pressedAt >= 7000
                ? rolled
                : start
              : moved;
        return new Response(JSON.stringify({ match_state: state }), { status: 200 });
      }
      return baseFetch(input, init);
    };
    const result = await phoneTurn(env.ctx, { observer: api, matchId: "m1", strategy: "first" });
    expect(result.kind).toBe("acted");
    expect(env.execCalls).toHaveLength(2);
  });

  test("a settle timeout returns 'unconfirmed' with a fresh re-read instead of throwing", async () => {
    const start = matchState({ current_player_index: 1 });
    const { env, api } = observerEnv([start]);
    const result = await phoneTurn(env.ctx, {
      observer: api,
      matchId: "m1",
      strategy: "first",
      settleMs: 1000,
    });
    expect(result.kind).toBe("unconfirmed");
    if (result.kind === "unconfirmed") {
      expect(result.summary).toContain("roll unconfirmed after 1000ms");
      expect(result.state.match_id).toBe("m1");
    }
    expect(env.execCalls).toHaveLength(1);
  });

  test("a failed press is retried once, then surfaces the error", async () => {
    const start = matchState({ current_player_index: 1 });
    const { env, api } = observerEnv([start]);
    let attempts = 0;
    const original = env.ctx.exec;
    env.ctx.exec = async (command, args, options) => {
      attempts++;
      await original(command, args, options);
      return { code: 1, stdout: "", stderr: "Failed to press" };
    };
    await expect(
      phoneTurn(env.ctx, { observer: api, matchId: "m1", strategy: "first" }),
    ).rejects.toThrow("agent-device press failed");
    expect(attempts).toBe(2);

    // First attempt fails, second succeeds -> the turn proceeds to the settle wait.
    attempts = 0;
    env.ctx.exec = async (command, args, options) => {
      attempts++;
      const result = await original(command, args, options);
      return attempts === 1 ? { code: 1, stdout: "", stderr: "flaky" } : result;
    };
    const result = await phoneTurn(env.ctx, {
      observer: api,
      matchId: "m1",
      strategy: "first",
      settleMs: 500,
    });
    expect(attempts).toBe(2);
    expect(result.kind).toBe("unconfirmed");
  });

  test("phone play logs 'phone action unconfirmed' and keeps looping, then gives up after 5", async () => {
    const start = matchState({ current_player_index: 1 });
    const { env } = observerEnv([start]);
    seedPlayer(env, "bob", "uid-a");
    const savedExit = process.exitCode;
    await run(
      ["phone", "play", "m1", "--observer", "bob", "--settle-ms", "500", "--max-seconds", "600"],
      env.ctx,
    );
    const text = env.lines.join("\n");
    expect(text).toContain("phone action unconfirmed (1/5)");
    expect(text).toContain("phone action unconfirmed (5/5)");
    expect(text).toContain("giving up");
    expect(env.execCalls).toHaveLength(5);
    expect(process.exitCode).toBe(1);
    process.exitCode = savedExit ?? 0;
  });

  test("phone play recovers when a late action lands after an unconfirmed turn", async () => {
    const start = matchState({ current_player_index: 1 });
    const over = matchState({
      status: "finished",
      winner_order: [1],
      updated_at: "2026-12-10T00:00:09.000Z",
    });
    // The first turn times out (state never changes), then the next loop iteration sees the late result.
    const reads = [start, start, start, over];
    let index = 0;
    const env = createTestEnv((call) =>
      call.url === `${BASE}/api/games/ludo/debug/matches/m1`
        ? { json: { match_state: reads[Math.min(index++, reads.length - 1)] } }
        : undefined,
    );
    seedPlayer(env, "alice", "uid-a");
    const savedExit = process.exitCode;
    await run(["phone", "play", "m1", "--observer", "alice", "--settle-ms", "100"], env.ctx);
    const text = env.lines.join("\n");
    expect(text).toContain("phone action unconfirmed (1/5)");
    expect(text).toContain("match finished");
    process.exitCode = savedExit ?? 0;
  });
});
