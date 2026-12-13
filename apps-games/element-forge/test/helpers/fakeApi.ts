import { arcadeApiPaths } from "@web-games/arcade-contract";
import type {
  AccountLinker,
  FetchLike,
  GuestIdentity,
  SocialProvider,
} from "@web-games/arcade-online";

export const BASE = "https://api.test";
export const GAME = "element-forge";
export const paths = arcadeApiPaths(GAME);

/** Online config with a complete (fake) Firebase web config: the sign-in UI is offered. */
export const ONLINE_ENV = {
  VITE_API_BASE_URL: BASE,
  VITE_FIREBASE_API_KEY: "key",
  VITE_FIREBASE_AUTH_DOMAIN: "example.test",
  VITE_FIREBASE_PROJECT_ID: "project",
  VITE_FIREBASE_APP_ID: "app",
} as const;

const jwt = (sub: string): string => `h.${btoa(JSON.stringify({ sub })).replace(/=+$/, "")}.s`;

const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export interface Call {
  readonly method: string;
  readonly path: string;
  readonly body: unknown;
}

interface SaveRecord {
  revision: number;
  version: number;
  payload: unknown;
  updatedAt: string;
}

/** An in-memory backend that speaks the arcade API contract, used as `fetch` in tests. */
export class FakeApi {
  offline = false;
  readonly calls: Call[] = [];
  save: SaveRecord | null = null;
  readonly submitted: { date: string; moves: string }[] = [];
  providers: SocialProvider[] = [];
  deleted = 0;
  board: unknown[] = [];

  callsTo(method: string, path: string): Call[] {
    return this.calls.filter((call) => call.method === method && call.path.startsWith(path));
  }

  writeSave(payload: unknown, version = 2): void {
    this.save = {
      revision: (this.save?.revision ?? 0) + 1,
      version,
      payload,
      updatedAt: "2026-12-13T00:00:00.000Z",
    };
  }

  readonly fetch: FetchLike = async (url, init) => {
    const method = init?.method ?? "GET";
    const path = url.replace(BASE, "").split("?")[0] ?? "";
    const body = init?.body === undefined ? null : JSON.parse(String(init.body));
    this.calls.push({ method, path, body });
    if (this.offline) throw new TypeError("offline");
    if (path === "/api/auth/exchange") {
      return json(200, { accessToken: jwt("guest-1"), refreshToken: "r-guest-1", expiresIn: 3600 });
    }
    if (path === paths.profile) {
      return json(200, {
        profile: {
          gameId: GAME,
          uid: "guest-1",
          displayName: null,
          linkedProviders: this.providers,
          createdAt: "2026-12-01T00:00:00.000Z",
        },
      });
    }
    if (method === "GET" && path === paths.save) return json(200, { save: this.save });
    if (method === "PUT" && path === paths.save) {
      const request = body as { baseRevision: number; version: number; payload: unknown };
      if (request.baseRevision !== (this.save?.revision ?? 0)) {
        return json(409, { status: "conflict", save: this.save });
      }
      this.writeSave(request.payload, request.version);
      return json(200, { status: "ok", save: this.save });
    }
    if (method === "POST" && path === paths.dailySubmit) {
      const request = body as { date: string; moves: string };
      this.submitted.push(request);
      return json(200, {
        accepted: true,
        date: request.date,
        score: 100,
        best: 100,
        movesCount: request.moves.length,
        finished: true,
        improved: true,
        rank: 1,
      });
    }
    if (method === "GET" && path === paths.leaderboard) {
      return json(200, {
        gameId: GAME,
        date: "2026-12-13",
        entries: this.board,
        total: this.board.length,
        me: null,
      });
    }
    if (method === "DELETE" && path === paths.account) {
      this.deleted += 1;
      return json(200, { deleted: true });
    }
    return json(404, { error: { code: "bad_request", message: `no route ${method} ${path}` } });
  };

  /** A Firebase stand-in: a guest whose Apple or Google login can be linked. */
  readonly identity: GuestIdentity = { idToken: async () => "firebase:guest-1" };

  readonly linker: AccountLinker = {
    link: async (provider) => {
      if (!this.providers.includes(provider)) this.providers.push(provider);
      return { status: "linked" };
    },
    signIn: async () => ({ status: "cancelled" }),
    signOut: async () => undefined,
    currentProviders: async () => [...this.providers],
    currentEmails: async () => [],
  };
}
