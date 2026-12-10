import { describe, expect, test } from "bun:test";
import { LudoApi } from "./api";
import { PlayerAuth } from "./auth";
import { run } from "./cli";
import {
  findAppPids,
  phoneDeeplink,
  phoneTurn,
  readPubspecVersion,
  resolvePhoneSeat,
} from "./phone";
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

  test("deeplink launches the payload URL with devicectl and restarts the app", async () => {
    const env = createTestEnv(() => undefined);
    await phoneDeeplink(env.ctx, "abc123");
    expect(env.execCalls).toHaveLength(1);
    const call = env.execCalls[0];
    expect(call.command).toBe("xcrun");
    expect(call.args).toEqual([
      "devicectl",
      "device",
      "process",
      "launch",
      "--terminate-existing",
      "--payload-url",
      "w3dev-ludo://room/ABC123",
      "app.w3dev.ludo.debug",
      "--device",
      "00008101-001829683400801E",
    ]);
    expect(env.lines.join("\n")).toContain("w3dev-ludo://room/ABC123");
    await expect(phoneDeeplink(env.ctx, "nope")).rejects.toThrow("6-character");
  });

  test("deeplink fails loudly when devicectl exits non-zero (no blind success)", async () => {
    const env = createTestEnv(() => undefined, {
      exec: () => ({ code: 1, stdout: "", stderr: "device locked" }),
    });
    await expect(phoneDeeplink(env.ctx, "abc123")).rejects.toThrow("device locked");
    expect(env.lines.join("\n")).not.toContain("launched");
  });

  test("deeplink still accepts --session but does not pass it to devicectl", async () => {
    const env = createTestEnv(() => undefined);
    await run(["phone", "deeplink", "abc123", "--session", "G3"], env.ctx);
    expect(env.execCalls[0].args).not.toContain("--session");
    expect(env.execCalls[0].args).not.toContain("G3");
  });

  test("phone launch relaunches, with --terminate-existing only when asked", async () => {
    const env = createTestEnv(() => undefined);
    await run(["phone", "launch"], env.ctx);
    await run(["phone", "launch", "--terminate-existing"], env.ctx);
    expect(env.execCalls[0].args).toEqual([
      "devicectl",
      "device",
      "process",
      "launch",
      "app.w3dev.ludo.debug",
      "--device",
      "00008101-001829683400801E",
    ]);
    expect(env.execCalls[1].args).toContain("--terminate-existing");
    expect(env.execCalls[1].args).not.toContain("--payload-url");
  });

  test("findAppPids matches executables inside the app bundle only", () => {
    const json = JSON.stringify({
      result: {
        runningProcesses: [
          { executable: "file:///sbin/launchd", processIdentifier: 1 },
          {
            executable: "file:///private/var/containers/Bundle/Application/A/Runner.app/Runner",
            processIdentifier: 7646,
          },
          {
            executable: "file:///private/var/containers/Bundle/Application/B/Runner.app/Runner",
            processIdentifier: 99,
          },
        ],
      },
    });
    expect(
      findAppPids(json, "file:///private/var/containers/Bundle/Application/A/Runner.app/"),
    ).toEqual([7646]);
  });

  test("phone terminate resolves the app bundle, finds the pid and terminates it", async () => {
    const bundle = "file:///private/var/containers/Bundle/Application/A/Runner.app/";
    const env = createTestEnv(() => undefined, {
      exec: (_command, args) => {
        if (args.includes("apps")) {
          return {
            code: 0,
            stdout: JSON.stringify({ result: { apps: [{ url: bundle }] } }),
            stderr: "",
          };
        }
        if (args.includes("processes")) {
          return {
            code: 0,
            stdout: JSON.stringify({
              result: {
                runningProcesses: [{ executable: `${bundle}Runner`, processIdentifier: 7646 }],
              },
            }),
            stderr: "",
          };
        }
        return { code: 0, stdout: "", stderr: "" };
      },
    });
    await run(["phone", "terminate"], env.ctx);
    const last = env.execCalls[env.execCalls.length - 1];
    expect(last.args).toEqual([
      "devicectl",
      "device",
      "process",
      "terminate",
      "--pid",
      "7646",
      "--device",
      "00008101-001829683400801E",
    ]);
    expect(env.lines.join("\n")).toContain("pid 7646");
  });

  test("phone terminate reports a not-running app without terminating anything", async () => {
    const bundle = "file:///private/var/containers/Bundle/Application/A/Runner.app/";
    const env = createTestEnv(() => undefined, {
      exec: (_command, args) =>
        args.includes("apps")
          ? { code: 0, stdout: JSON.stringify({ result: { apps: [{ url: bundle }] } }), stderr: "" }
          : { code: 0, stdout: JSON.stringify({ result: { runningProcesses: [] } }), stderr: "" },
    });
    await run(["phone", "terminate"], env.ctx);
    expect(env.execCalls.some((call) => call.args.includes("terminate"))).toBe(false);
    expect(env.lines.join("\n")).toContain("not running");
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

  test("--settle-ms is read by phone turn and bounds the wait for the phone's action", async () => {
    const env = createTestEnv((call) =>
      call.url === `${BASE}/api/games/ludo/debug/matches/m1`
        ? { json: { match_state: matchState({ current_player_index: 1 }) } }
        : undefined,
    );
    seedPlayer(env, "alice", "uid-a");
    const started = env.clock.now;
    await expect(
      run(["phone", "turn", "m1", "--observer", "alice", "--settle-ms", "1000"], env.ctx),
    ).rejects.toThrow("Timed out after 1000ms");
    expect(env.clock.now - started).toBeLessThan(2500);
    await expect(
      run(["phone", "turn", "m1", "--observer", "alice", "--settle-ms", "0"], env.ctx),
    ).rejects.toThrow("--settle-ms");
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
