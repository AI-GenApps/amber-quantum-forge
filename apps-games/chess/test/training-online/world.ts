import { scoreDaily } from "@web-games/chess-core";
import { createMemoryAdapter, type MemoryAdapter } from "@web-games/kit";
import { vi } from "vitest";
import { readOnlineConfig } from "../../src/online/config";
import { createTrainingApi, type TrainingApi } from "../../src/online/net/training-api";
import { createOnline, type OnlineServices } from "../../src/online/service";
import { provideTrainingApi } from "../../src/training/syncRuntime";

export const BASE = "https://api.test";

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const tokenFor = (uid: string): string =>
  `h.${btoa(JSON.stringify({ sub: uid })).replace(/=+$/, "")}.s`;

const uidOf = (headers: unknown): string | null => {
  const auth = (headers as Record<string, string> | undefined)?.Authorization;
  const part = auth?.replace("Bearer ", "").split(".")[1];
  if (part === undefined) return null;
  return (JSON.parse(atob(part)) as { sub: string }).sub;
};

export interface Stored {
  readonly uid: string;
  readonly nickname: string;
  readonly accuracy: number;
  readonly durationMs: number;
}

export interface Reply {
  readonly status: number;
  readonly body?: unknown;
}

/** A scripted stand-in for the API: sessions, the Daily submission and the leaderboard. */
export const createWorld = (uid = "u-me") => {
  const storage: MemoryAdapter = createMemoryAdapter();
  const boards = new Map<string, Stored[]>();
  const requests: string[] = [];
  const posts: Array<Record<string, unknown>> = [];
  const world = {
    storage,
    boards,
    requests,
    posts,
    /** Every request fails like a dead network. */
    offline: false,
    /** Answers for the next requests of a kind ("POST daily", "GET board"), in order. */
    script: new Map<string, Reply[]>(),
    exchanges: 0,
    nickname: "player1234",
  };

  const scripted = (kind: string): Reply | undefined => world.script.get(kind)?.shift();

  const ranked = (date: string): Stored[] =>
    [...(boards.get(date) ?? [])].sort(
      (a, b) => b.accuracy - a.accuracy || a.durationMs - b.durationMs,
    );

  const resultOf = (date: string, entry: Stored) => ({
    date,
    accuracy: entry.accuracy,
    durationMs: entry.durationMs,
    rank: ranked(date).indexOf(entry) + 1,
    createdAt: "2026-12-10T10:00:00.000Z",
  });

  const fetchFn = vi.fn(async (input: string, init?: RequestInit) => {
    const path = input.replace(BASE, "");
    const method = init?.method ?? "GET";
    requests.push(`${method} ${path}`);
    if (world.offline) throw new TypeError("offline");
    if (path === "/api/auth/exchange") {
      world.exchanges += 1;
      return json(200, { accessToken: tokenFor(uid), refreshToken: "rt-1", expiresIn: 3600 });
    }
    const caller = uidOf(init?.headers);
    if (method === "GET" && path === "/api/games/chess/profile") {
      return json(200, {
        profile: { uid, nickname: world.nickname, rating: 1200, games: 0, provisional: true },
        account: { kind: "guest" },
      });
    }
    if (method === "POST" && path === "/api/games/chess/training/daily") {
      const answer = scripted("POST daily");
      if (answer) return json(answer.status, answer.body ?? { error: { code: "scripted" } });
      const body = JSON.parse(String(init?.body)) as Record<string, string | number>;
      const date = String(body.date);
      const accuracy = scoreDaily(date, String(body.placement));
      const list = boards.get(date) ?? [];
      const own = list.find((entry) => entry.uid === caller);
      if (own) {
        return json(409, {
          error: { code: "already_submitted", message: "already scored" },
          result: resultOf(date, own),
        });
      }
      posts.push(body);
      const entry: Stored = {
        uid: caller ?? "?",
        nickname: world.nickname,
        accuracy: accuracy ?? 0,
        durationMs: Number(body.durationMs),
      };
      boards.set(date, [...list, entry]);
      return json(201, { result: resultOf(date, entry) });
    }
    const match = /\/training\/daily\/([\d-]+)\/leaderboard/.exec(path);
    if (method === "GET" && match) {
      const answer = scripted("GET board");
      if (answer) return json(answer.status, answer.body ?? { error: { code: "scripted" } });
      const date = match[1] ?? "";
      const limit = Number(/limit=(\d+)/.exec(path)?.[1] ?? 50);
      const rows = ranked(date);
      const own = rows.find((entry) => entry.uid === caller);
      return json(200, {
        date,
        generatorVersion: 1,
        entries: rows.slice(0, limit).map((entry, index) => ({
          rank: index + 1,
          nickname: entry.nickname,
          accuracy: entry.accuracy,
          durationMs: entry.durationMs,
          you: entry.uid === caller,
        })),
        you: own ? resultOf(date, own) : null,
      });
    }
    return json(404, { error: { code: "not_found" } });
  });

  const online: OnlineServices = createOnline({
    config: readOnlineConfig({ VITE_API_BASE_URL: BASE, VITE_ONLINE_FAKE_AUTH: "1" }),
    storage,
    fetch: fetchFn,
    socket: () => {
      throw new Error("no sockets in these tests");
    },
    now: () => 0,
    newId: () => "id-1",
    identity: { idToken: async () => "firebase-token" },
  });
  const api: TrainingApi = createTrainingApi({ base: BASE, fetch: fetchFn, auth: online.auth });
  provideTrainingApi(online, api);
  return Object.assign(world, {
    fetch: fetchFn,
    online,
    api,
    add: (date: string, rows: Stored[]) => {
      boards.set(date, [...(boards.get(date) ?? []), ...rows]);
    },
  });
};

export type World = ReturnType<typeof createWorld>;
