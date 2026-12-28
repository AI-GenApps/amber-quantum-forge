import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { WireMatchState } from "./api";
import type { Ctx, ExecResult } from "./context";
import { PlayerStore, type StoredPlayer } from "./store";

interface Call {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: unknown;
  rawBody?: string;
}

interface MockReply {
  status?: number;
  json?: unknown;
}

export type Handler = (call: Call) => MockReply | undefined;

export interface TestEnv {
  ctx: Ctx;
  calls: Call[];
  lines: string[];
  execCalls: { command: string; args: string[]; env?: Record<string, string | undefined> }[];
  clock: { now: number };
}

export const BASE = "https://backend.test";

export function createTestEnv(
  handler: Handler,
  options: { exec?: (command: string, args: string[]) => ExecResult } = {},
): TestEnv {
  const calls: Call[] = [];
  const lines: string[] = [];
  const execCalls: TestEnv["execCalls"] = [];
  const clock = { now: 1_800_000_000_000 };
  const store = new PlayerStore(join(mkdtempSync(join(tmpdir(), "ludo-admin-")), "players.json"));
  const ctx: Ctx = {
    fetch: async (input, init) => {
      const headers = Object.fromEntries(
        Object.entries((init?.headers as Record<string, string> | undefined) ?? {}),
      );
      const raw = typeof init?.body === "string" ? init.body : undefined;
      let body: unknown;
      try {
        body = raw ? JSON.parse(raw) : undefined;
      } catch {
        body = undefined;
      }
      const call: Call = {
        method: init?.method ?? "GET",
        url: String(input),
        headers,
        body,
        rawBody: raw,
      };
      calls.push(call);
      const reply = handler(call);
      if (!reply) {
        return new Response(
          JSON.stringify({ error: { code: "mock_unhandled", message: call.url } }),
          {
            status: 500,
          },
        );
      }
      return new Response(JSON.stringify(reply.json ?? {}), { status: reply.status ?? 200 });
    },
    now: () => clock.now,
    sleep: async (ms) => {
      clock.now += ms;
    },
    rng: () => 0.5,
    out: (line) => lines.push(line),
    apiKey: () => "TEST-API-KEY-SECRET",
    store,
    baseUrl: BASE,
    env: "debug",
    exec: async (command, args, execOptions) => {
      execCalls.push({ command, args, env: execOptions?.env });
      return options.exec?.(command, args) ?? { code: 0, stdout: "", stderr: "" };
    },
  };
  return { ctx, calls, lines, execCalls, clock };
}

/** A player whose game token is already cached, so calls skip the auth ladder. */
export function seedPlayer(env: TestEnv, name: string, subject = `uid-${name}`): StoredPlayer {
  const player: StoredPlayer = {
    name,
    subject,
    firebaseRefreshToken: "firebase-refresh",
    gameTokens: {
      [`${BASE}#debug`]: { token: `game-token-${name}`, expiresAt: env.clock.now + 280_000 },
    },
    createdAt: new Date(env.clock.now).toISOString(),
  };
  env.ctx.store.save(player);
  return player;
}

export function token(id: number, pathPosition: number) {
  return { id, path_position: pathPosition };
}

export function matchState(overrides: Partial<WireMatchState> = {}): WireMatchState {
  return {
    match_id: "m1",
    environment: "debug",
    mode: "classic",
    status: "active",
    players: [
      {
        seat: 0,
        subject: "uid-a",
        seat_id: "seat-0",
        display_name: null,
        avatar_id: null,
        color: "red",
        tokens: [token(0, -1), token(1, -1), token(2, -1), token(3, -1)],
        capture_count: 0,
      },
      {
        seat: 1,
        subject: "uid-b",
        seat_id: "seat-1",
        display_name: null,
        avatar_id: null,
        color: "green",
        tokens: [token(0, -1), token(1, -1), token(2, -1), token(3, -1)],
        capture_count: 0,
      },
    ],
    current_player_index: 0,
    phase: "awaiting_roll",
    current_roll: null,
    consecutive_sixes: 0,
    winner_order: [],
    deadline_at: null,
    updated_at: "2026-12-10T00:00:00.000Z",
    your_seat: null,
    ...overrides,
  };
}
