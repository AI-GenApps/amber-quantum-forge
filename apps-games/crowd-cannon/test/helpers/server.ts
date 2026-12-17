import {
  type ArcadeSaveRecord,
  arcadeApiPaths,
  type LeaderboardEntry,
  type SocialProvider,
} from "@web-games/arcade-contract";
import type { AccountLinker } from "@web-games/arcade-online";
import { core } from "@web-games/crowd-cannon-core";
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

/**
 * A small in-memory backend that speaks the arcade contract for one player (uid "guest-1"): token
 * exchange, profile, cloud save with revisions and 409 conflicts, the daily submit (it replays the
 * moves with the real core, like the real server) and the leaderboard, and account deletion.
 */
export class MiniServer {
  offline = false;
  save: ArcadeSaveRecord | null = null;
  /** Providers the profile reports as linked. */
  linked: SocialProvider[] = [];
  deleted = false;
  readonly calls: Call[] = [];
  readonly daily = new Map<string, { score: number; moves: string }>();
  /** Other players on the board (the caller's own daily result is added when it is submitted). */
  readonly others: LeaderboardEntry[] = [];
  /** Rejects the next save write with a 409 that carries this record. */
  conflictOnNextPut: ArcadeSaveRecord | null = null;

  callsTo(method: string, path: string): Call[] {
    return this.calls.filter((call) => call.method === method && call.path.startsWith(path));
  }

  private boardFor(date: string): { entries: LeaderboardEntry[]; me: LeaderboardEntry | null } {
    const mine = this.daily.get(date);
    const all = [
      ...this.others.map((entry) => ({ ...entry, isMe: false })),
      ...(mine
        ? [
            {
              rank: 0,
              displayName: "Me",
              score: mine.score,
              best: mine.score,
              movesCount: 0,
              isMe: true,
            },
          ]
        : []),
    ].sort((a, b) => b.score - a.score);
    const ranked = all.map((entry, index) => ({ ...entry, rank: index + 1 }));
    return { entries: ranked.slice(0, 10), me: ranked.find((entry) => entry.isMe) ?? null };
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
          linkedProviders: this.linked,
          createdAt: "2026-12-01T00:00:00.000Z",
        },
      });
    }
    if (method === "DELETE" && path === paths.account) {
      this.deleted = true;
      this.save = null;
      this.daily.clear();
      return json(200, { deleted: true });
    }
    if (method === "GET" && path === paths.save) return json(200, { save: this.save });
    if (method === "PUT" && path === paths.save) {
      if (this.conflictOnNextPut) {
        const record = this.conflictOnNextPut;
        this.conflictOnNextPut = null;
        this.save = record;
        return json(409, { status: "conflict", save: record });
      }
      const request = body as { payload: unknown; version: number };
      this.save = {
        revision: (this.save?.revision ?? 0) + 1,
        version: request.version,
        payload: request.payload,
        updatedAt: "2026-12-16T00:00:00.000Z",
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
      if (!result.valid || !result.finished || result.score < 1) {
        return json(422, { error: { code: "invalid_replay", message: "not a won run" } });
      }
      this.daily.set(request.date, { score: result.score, moves: request.moves });
      return json(200, {
        accepted: true,
        date: request.date,
        score: result.score,
        best: result.score,
        movesCount: result.movesCount,
        finished: result.finished,
        improved: true,
        rank: this.boardFor(request.date).me?.rank ?? 1,
      });
    }
    if (method === "GET" && path.startsWith(paths.leaderboard)) {
      const date = new URL(url).searchParams.get("date") ?? "2026-12-16";
      const { entries, me } = this.boardFor(date);
      return json(200, { gameId: core.gameId, date, entries, total: entries.length, me });
    }
    return json(404, { error: { code: "bad_request", message: `no route ${method} ${path}` } });
  });
}

export interface FakeLinker extends AccountLinker {
  readonly calls: string[];
}

/** Sign-in always works unless told otherwise; once a provider is linked it is listed. */
export const fakeLinker = (
  server?: MiniServer,
  behaviour: {
    link?: AccountLinker["link"];
    signIn?: AccountLinker["signIn"];
  } = {},
): FakeLinker => {
  const calls: string[] = [];
  const add = (provider: SocialProvider): void => {
    if (server && !server.linked.includes(provider)) server.linked.push(provider);
  };
  return {
    calls,
    link:
      behaviour.link ??
      (async (provider) => {
        calls.push(`link:${provider}`);
        add(provider);
        return { status: "linked" };
      }),
    signIn:
      behaviour.signIn ??
      (async (provider) => {
        calls.push(`signIn:${provider}`);
        add(provider);
        return { status: "signedIn" };
      }),
    signOut: async () => {
      calls.push("signOut");
      if (server) server.linked = [];
    },
    currentProviders: async () => [...(server?.linked ?? [])],
    currentEmails: async () => [],
  };
};

export const identity = { idToken: async () => "firebase:guest-1" };
export const CONFIG = { apiBase: BASE, firebase: null, fakeAuth: true } as const;
