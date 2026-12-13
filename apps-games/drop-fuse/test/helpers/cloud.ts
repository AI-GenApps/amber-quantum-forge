import type { ArcadeSaveRecord, SocialProvider } from "@web-games/arcade-contract";
import { arcadeApiPaths } from "@web-games/arcade-contract";
import type {
  AccountLinker,
  FetchLike,
  GuestIdentity,
  LinkOutcome,
} from "@web-games/arcade-online";
import { decodeMoves, GAME_ID, replay } from "@web-games/drop-fuse-core";

export const BASE = "https://api.test";
export const paths = arcadeApiPaths(GAME_ID);

/** The public config values a configured build has (fake ones; no real project). */
export const CONFIGURED_ENV = {
  VITE_API_BASE_URL: BASE,
  VITE_FIREBASE_API_KEY: "key",
  VITE_FIREBASE_AUTH_DOMAIN: "domain",
  VITE_FIREBASE_PROJECT_ID: "project",
  VITE_FIREBASE_APP_ID: "app",
} as const;

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const jwt = (sub: string): string => `h.${btoa(JSON.stringify({ sub })).replace(/=+$/, "")}.s`;

interface Player {
  save: ArcadeSaveRecord | null;
  providers: SocialProvider[];
  daily: Map<string, { score: number; moves: string }>;
}

export interface Call {
  readonly method: string;
  readonly path: string;
  readonly body: unknown;
}

/** An in-memory arcade backend. Daily results are replayed with the real core, like the server does. */
export class FakeCloud {
  offline = false;
  readonly calls: Call[] = [];
  readonly players = new Map<string, Player>();
  current = "guest-1";

  player(uid: string): Player {
    let player = this.players.get(uid);
    if (player === undefined) {
      player = { save: null, providers: [], daily: new Map() };
      this.players.set(uid, player);
    }
    return player;
  }

  writeSave(uid: string, payload: unknown, version = 2): ArcadeSaveRecord {
    const player = this.player(uid);
    const record: ArcadeSaveRecord = {
      revision: (player.save?.revision ?? 0) + 1,
      version,
      payload,
      updatedAt: "2026-12-13T00:00:00.000Z",
    };
    player.save = record;
    return record;
  }

  callsTo(method: string, path: string): Call[] {
    return this.calls.filter((call) => call.method === method && call.path.startsWith(path));
  }

  readonly identity: GuestIdentity = { idToken: async () => `firebase:${this.current}` };

  readonly linker: AccountLinker = {
    link: async (provider): Promise<LinkOutcome> => {
      const player = this.player(this.current);
      if (!player.providers.includes(provider)) player.providers.push(provider);
      return { status: "linked" };
    },
    signIn: async () => ({ status: "cancelled" }),
    signOut: async () => {
      this.current = "guest-1";
    },
    currentProviders: async () => [...this.player(this.current).providers],
    currentEmails: async () => [],
  };

  readonly fetch: FetchLike = async (url, init) => {
    const method = init?.method ?? "GET";
    const path = url.replace(BASE, "");
    const body = init?.body === undefined ? null : JSON.parse(String(init.body));
    this.calls.push({ method, path, body });
    if (this.offline) throw new TypeError("offline");
    if (path === "/api/auth/exchange") {
      const uid = String((body as { idToken: string }).idToken).replace(/^firebase:/, "");
      return json(200, { accessToken: jwt(uid), refreshToken: `r-${uid}`, expiresIn: 3600 });
    }
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const bearer = headers.Authorization?.replace(/^Bearer /, "");
    if (!bearer) return json(401, { error: { code: "unauthorized", message: "no" } });
    const uid = (JSON.parse(atob(bearer.split(".")[1] as string)) as { sub: string }).sub;
    const player = this.player(uid);

    if (method === "GET" && path === paths.profile) {
      return json(200, {
        profile: {
          gameId: GAME_ID,
          uid,
          displayName: `Player ${uid}`,
          linkedProviders: player.providers,
          createdAt: "2026-12-01T00:00:00.000Z",
        },
      });
    }
    if (method === "GET" && path === paths.save) return json(200, { save: player.save });
    if (method === "PUT" && path === paths.save) {
      const request = body as { baseRevision: number; version: number; payload: unknown };
      if (request.baseRevision !== (player.save?.revision ?? 0)) {
        return json(409, {
          error: { code: "revision_conflict", message: "stale" },
          status: "conflict",
          save: player.save,
        });
      }
      return json(200, {
        status: "ok",
        save: this.writeSave(uid, request.payload, request.version),
      });
    }
    if (method === "POST" && path === paths.dailySubmit) {
      const request = body as { date: string; moves: string };
      const decoded = decodeMoves(request.moves);
      const seedDate = request.date;
      if (!decoded.ok) return json(422, { error: { code: "invalid_replay", message: "bad" } });
      // The real server derives the seed from the date; the test passes it through `seedOf`.
      const result = replay(this.seedOf(seedDate), decoded.moves);
      if (!result.valid || !result.finished) {
        return json(422, { error: { code: "invalid_replay", message: "not finished" } });
      }
      player.daily.set(request.date, { score: result.score, moves: request.moves });
      return json(200, {
        accepted: true,
        date: request.date,
        score: result.score,
        best: result.best,
        movesCount: decoded.moves.length,
        finished: true,
        improved: true,
        rank: 1,
      });
    }
    if (method === "GET" && path.startsWith(paths.leaderboard)) {
      const date = new URL(url).searchParams.get("date") ?? "";
      const entries = [...this.players.entries()].flatMap(([id, p], index) => {
        const result = p.daily.get(date);
        return result
          ? [
              {
                rank: index + 1,
                displayName: `Player ${id}`,
                score: result.score,
                best: 0,
                movesCount: 0,
                isMe: id === uid,
              },
            ]
          : [];
      });
      return json(200, {
        gameId: GAME_ID,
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

  seedOf: (date: string) => number = () => 0;
}
