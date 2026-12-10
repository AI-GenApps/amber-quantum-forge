import { describe, expect, test } from "bun:test";
import type { LudoApi, MatchCommand, WireMatchState } from "./api";
import { drive, parseUntil } from "./play";
import { createTestEnv, matchState, token } from "./test-helpers";

/** A scripted fake of the server: applies roll/move commands against a tiny state machine. */
function fakeApi(
  subject: string,
  script: { state: WireMatchState; sent: MatchCommand[] },
): LudoApi {
  return {
    subject,
    getMatch: async () => script.state,
    command: async (_matchId: string, command: MatchCommand) => {
      script.sent.push(command);
      const state = script.state;
      if (command.type === "roll_dice") {
        script.state = { ...state, phase: "awaiting_move", current_roll: 6 };
      } else {
        // The move finishes the match so the loop ends.
        script.state = {
          ...state,
          status: "finished",
          phase: "finished",
          current_roll: null,
          winner_order: [state.current_player_index],
        };
      }
      return script.state;
    },
  } as unknown as LudoApi;
}

describe("drive loop", () => {
  test("rolls then moves for the seat on turn, and stops when the match finishes", async () => {
    const env = createTestEnv(() => undefined);
    const script = { state: matchState(), sent: [] as MatchCommand[] };
    const api = fakeApi("uid-a", script);
    const actions: string[] = [];
    const result = await drive(env.ctx, "m1", [{ api, strategy: "first" }], {
      until: { kind: "end" },
      maxSeconds: 60,
      pollMs: 10,
      onAction: (line) => actions.push(line),
    });
    expect(script.sent).toEqual([{ type: "roll_dice" }, { type: "move_token", tokenId: 0 }]);
    expect(result.reason).toBe("finished");
    expect(actions[0]).toContain("rolled 6");
    expect(actions[1]).toContain("moved token 0");
  });

  test("idle never sends a command and times out", async () => {
    const env = createTestEnv(() => undefined);
    const script = { state: matchState(), sent: [] as MatchCommand[] };
    const result = await drive(
      env.ctx,
      "m1",
      [{ api: fakeApi("uid-a", script), strategy: "idle" }],
      {
        until: { kind: "end" },
        maxSeconds: 5,
        pollMs: 1000,
      },
    );
    expect(script.sent).toEqual([]);
    expect(result.reason).toBe("timeout");
  });

  test("another seat's turn is only observed, never acted on", async () => {
    const env = createTestEnv(() => undefined);
    const script = { state: matchState({ current_player_index: 1 }), sent: [] as MatchCommand[] };
    const result = await drive(
      env.ctx,
      "m1",
      [{ api: fakeApi("uid-a", script), strategy: "first" }],
      {
        until: { kind: "end" },
        maxSeconds: 3,
        pollMs: 1000,
      },
    );
    expect(script.sent).toEqual([]);
    expect(result.reason).toBe("timeout");
  });

  test("turns:1 stops after one roll+move even though the match continues", async () => {
    const env = createTestEnv(() => undefined);
    const script = { state: matchState(), sent: [] as MatchCommand[] };
    const api = {
      subject: "uid-a",
      getMatch: async () => script.state,
      command: async (_id: string, command: MatchCommand) => {
        script.sent.push(command);
        script.state =
          command.type === "roll_dice"
            ? {
                ...script.state,
                phase: "awaiting_move",
                current_roll: 6,
                players: [
                  {
                    ...script.state.players[0],
                    tokens: [token(0, -1), token(1, -1), token(2, -1), token(3, -1)],
                  },
                  script.state.players[1],
                ],
              }
            : {
                ...script.state,
                phase: "awaiting_roll",
                current_roll: null,
                current_player_index: 1,
              };
        return script.state;
      },
    } as unknown as LudoApi;
    const result = await drive(env.ctx, "m1", [{ api, strategy: "first" }], {
      until: parseUntil("turns:1"),
      maxSeconds: 60,
      pollMs: 10,
    });
    expect(result.reason).toBe("turn-limit");
    expect(result.rolls).toBe(1);
    expect(script.sent).toHaveLength(2);
  });

  test("--until parsing", () => {
    expect(parseUntil(undefined)).toEqual({ kind: "end" });
    expect(parseUntil("turns:3")).toEqual({ kind: "turns", turns: 3 });
    expect(() => parseUntil("turns:0")).toThrow();
    expect(() => parseUntil("soon")).toThrow();
  });
});
