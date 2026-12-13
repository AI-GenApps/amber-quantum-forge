import {
  type ArcadeSaveRecord,
  arcadeApiPaths,
  type LeaderboardEntry,
  type SocialProvider,
} from "@web-games/arcade-contract";
import type { AccountLinker } from "@web-games/arcade-online";
import { core } from "@web-games/merge-trails-core";
import { vi } from "vitest";

export const BASE = "https://api.test";
export const paths = arcadeApiPaths(core.gameId);

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const jwt = (sub: string): string => `h.${btoa(JSON.stringify({ sub })).replace(/=+$/, "")}.s`;

export interface Call {
  readonly method: string;
  readonly path: string;
  readonly body: Record<string, unknown> | null;
}

/** A small in-memory backend that speaks the arcade contract (one player, uid "guest-1"). */
export class MiniServer {
  offline = false;
  save: ArcadeSaveRecord | null = null;
  readonly calls: Call[] = [];
  readonly daily = new Map<string, { score: number; moves: string }>();
  readonly board: LeaderboardEntry[] = [];

  callsTo(method: string, path: string): Call[] {
    return this.calls.filter((call) => call.method === method && call.path.startsWith(path));
  }

  readonly fetch = vi.fn(async (url: string, init?: RequestInit): Promise<Response> => {
    const method = init?.method ?? "GET";
    const path = url.replace(BASE, "");
    const body = init?.body === undefined ? null : JSON.parse(String(init.body));
    this.calls.push({ method, path, body });
    if (this.offline) throw new TypeError("offline");
    if (path === "/api/auth/exchange") {
      return json(200, { accessToken: jwt("guest-1"), refreshToken: "r-guest-1", expiresIn: 3600 });
    }
    if (path === paths.profile) {
      return json(200, {
        profile: {
          gameId: core.gameId,
          uid: "guest-1",
          displayName: "Guest",
          linkedProviders: [],
          createdAt: "2026-12-01T00:00:00.000Z",
        },
      });
    }
    if (method === "GET" && path === paths.save) return json(200, { save: this.save });
    if (method === "PUT" && path === paths.save) {
      const request = body as { payload: unknown; version: number };
      this.save = {
        revision: (this.save?.revision ?? 0) + 1,
        version: request.version,
        payload: request.payload,
        updatedAt: "2026-12-13T00:00:00.000Z",
      };
      return json(200, { status: "ok", save: this.save });
    }
    if (method === "POST" && path === paths.dailySubmit) {
      const request = body as { date: string; moves: string };
      const decoded = core.decodeMoves(request.moves);
      const result = core.replay(
        core.dailySeed(request.date),
        decoded.ok ? decoded.moves : [],
        core.dailyOptions,
      );
      this.daily.set(request.date, { score: result.score, moves: request.moves });
      return json(200, {
        accepted: result.valid,
        date: request.date,
        score: result.score,
        best: result.score,
        movesCount: result.movesCount,
        finished: result.finished,
        improved: true,
        rank: 1,
      });
    }
    if (method === "GET" && path.startsWith(paths.leaderboard)) {
      return json(200, {
        gameId: core.gameId,
        date: "2026-12-13",
        entries: this.board,
        total: this.board.length,
        me: null,
      });
    }
    return json(404, { error: { code: "bad_request", message: `no route ${method} ${path}` } });
  });
}

/** Sign-in always works; once a provider is linked it is listed on the signed-in user. */
export const fakeLinker = (): AccountLinker => {
  const linked: SocialProvider[] = [];
  const add = (provider: SocialProvider): void => {
    if (!linked.includes(provider)) linked.push(provider);
  };
  return {
    link: async (provider) => {
      add(provider);
      return { status: "linked" };
    },
    signIn: async (provider) => {
      add(provider);
      return { status: "signedIn" };
    },
    signOut: async () => void linked.splice(0),
    currentProviders: async () => [...linked],
    currentEmails: async () => [],
  };
};

export const identity = { idToken: async () => "firebase:guest-1" };
export const CONFIG = { apiBase: BASE, firebase: null, fakeAuth: true } as const;
