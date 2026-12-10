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
});
