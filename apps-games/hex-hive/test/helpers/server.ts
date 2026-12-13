import {
  type ArcadeSaveRecord,
  arcadeApiPaths,
  type SocialProvider,
} from "@web-games/arcade-contract";
import type { AccountLinker, FetchLike } from "@web-games/arcade-online";
import { core, decodeMoves } from "@web-games/hex-hive-core";

export const BASE = "https://api.test";
export const paths = arcadeApiPaths("hex-hive");

/** The `VITE_*` values of a configured build (a public, fake Firebase config). */
export const ONLINE_ENV = {
  VITE_API_BASE_URL: BASE,
  VITE_FIREBASE_API_KEY: "k",
  VITE_FIREBASE_AUTH_DOMAIN: "d",
  VITE_FIREBASE_PROJECT_ID: "p",
  VITE_FIREBASE_APP_ID: "a",
} as const;

const jwt = (sub: string): string => `h.${btoa(JSON.stringify({ sub })).replace(/=+$/, "")}.s`;
const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export interface Call {
  readonly method: string;
  readonly path: string;
  readonly body: unknown;
}

interface Player {
  save: ArcadeSaveRecord | null;
  providers: SocialProvider[];
  daily: Map<string, { score: number; moves: string }>;
}

/** An in-memory backend speaking the arcade contract; it replays daily moves with the real core. */
export class FakeServer {
  offline = false;
  readonly calls: Call[] = [];
  readonly players = new Map<string, Player>();

  player(uid: string): Player {
    let player = this.players.get(uid);
    if (player === undefined) {
      player = { save: null, providers: [], daily: new Map() };
      this.players.set(uid, player);
    }
    return player;
  }

  writeSave(uid: string, payload: unknown): ArcadeSaveRecord {
    const player = this.player(uid);
    const record: ArcadeSaveRecord = {
      revision: (player.save?.revision ?? 0) + 1,
      version: core.saveVersion,
      payload,
      updatedAt: "2026-12-13T00:00:00.000Z",
    };
    player.save = record;
    return record;
  }

  callsTo(method: string, path: string): Call[] {
    return this.calls.filter((call) => call.method === method && call.path.startsWith(path));
  }

  readonly fetch: FetchLike = async (url, init) => {
    const method = init?.method ?? "GET";
    const path = url.replace(BASE, "");
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const body = init?.body === undefined ? null : JSON.parse(String(init.body));
    this.calls.push({ method, path, body });
    if (this.offline) throw new TypeError("offline");
    if (path === "/api/auth/exchange") {
      const uid = String((body as { idToken: string }).idToken).replace(/^firebase:/, "");
      return json(200, { accessToken: jwt(uid), refreshToken: `r-${uid}`, expiresIn: 3600 });
    }
    const bearer = headers.Authorization?.replace(/^Bearer /, "");
    if (!bearer) return json(401, { error: { code: "unauthorized", message: "no" } });
    const uid = (JSON.parse(atob(bearer.split(".")[1] as string)) as { sub: string }).sub;
    const player = this.player(uid);

    if (method === "GET" && path === paths.profile) {
      return json(200, {
        profile: {
          gameId: "hex-hive",
          uid,
          displayName: `Player ${uid}`,
          linkedProviders: player.providers,
          createdAt: "2026-12-01T00:00:00.000Z",
        },
      });
    }
    if (method === "GET" && path === paths.save) return json(200, { save: player.save });
    if (method === "PUT" && path === paths.save) {
      const request = body as { baseRevision: number; payload: unknown };
      if (request.baseRevision !== (player.save?.revision ?? 0)) {
        return json(409, {
          error: { code: "revision_conflict", message: "stale" },
          status: "conflict",
          save: player.save,
        });
      }
      return json(200, { status: "ok", save: this.writeSave(uid, request.payload) });
    }
    if (method === "POST" && path === paths.dailySubmit) {
      const request = body as { date: string; moves: string };
      const decoded = decodeMoves(request.moves);
      const replay = decoded.ok
        ? core.replay(core.dailySeed(request.date), decoded.moves, core.dailyOptions)
        : null;
      if (replay === null || !replay.valid || !replay.finished) {
        return json(422, { error: { code: "invalid_replay", message: "not a finished game" } });
      }
      const earlier = player.daily.get(request.date);
      const improved = earlier === undefined || earlier.score < replay.score;
      if (improved) player.daily.set(request.date, { score: replay.score, moves: request.moves });
      return json(200, {
        accepted: true,
        date: request.date,
        score: replay.score,
        best: replay.best,
        movesCount: replay.movesCount,
        finished: true,
        improved,
        rank: 1,
      });
    }
    if (method === "GET" && path.startsWith(paths.leaderboard)) {
      const date = new URL(url).searchParams.get("date") ?? "2026-12-13";
      const entries = [...this.players.entries()]
        .flatMap(([id, p]) => {
          const result = p.daily.get(date);
          return result ? [{ id, score: result.score, moves: result.moves.length }] : [];
        })
        .sort((a, b) => b.score - a.score)
        .map((row, index) => ({
          rank: index + 1,
          displayName: `Player ${row.id}`,
          score: row.score,
          best: row.score,
          movesCount: row.moves,
          isMe: row.id === uid,
        }));
      return json(200, {
        gameId: "hex-hive",
        date,
        entries,
        total: entries.length,
        me: entries.find((entry) => entry.isMe) ?? null,
      });
    }
    if (method === "DELETE" && path === paths.account) {
      this.players.delete(uid);
      return json(200, { deleted: true });
    }
    return json(404, { error: { code: "bad_request", message: `no route ${method} ${path}` } });
  };
}

/** A scriptable Firebase: the guest uid is `uid`; linking adds a provider to the same user. */
export const fakeFirebase = (server: FakeServer, uid = "guest-1") => {
  const linked: SocialProvider[] = [];
  const linker: AccountLinker = {
    async link(provider) {
      linked.push(provider);
      const player = server.player(uid);
      if (!player.providers.includes(provider)) player.providers.push(provider);
      return { status: "linked" };
    },
    async signIn() {
      return { status: "cancelled" };
    },
    async signOut() {},
    async currentProviders() {
      return [...server.player(uid).providers];
    },
    async currentEmails() {
      return [];
    },
  };
  return { linked, linker, identity: { idToken: async () => `firebase:${uid}` } };
};
