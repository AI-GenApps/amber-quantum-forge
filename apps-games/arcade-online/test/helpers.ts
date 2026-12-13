import {
  type ArcadeSaveRecord,
  arcadeApiPaths,
  type SaveResult,
  type SocialProvider,
  type VersionedSave,
} from "@web-games/arcade-contract";
import { createMemoryAdapter } from "@web-games/kit";
import { vi } from "vitest";
import type { FetchLike } from "../src/http";
import type { SyncAdapter } from "../src/sync-merge";

export const GAME = "tide-tiles";
export const BASE = "https://api.test";
export const paths = arcadeApiPaths(GAME);

export const jwt = (sub: string): string => {
  const body = btoa(JSON.stringify({ sub })).replace(/=+$/, "");
  return `h.${body}.s`;
};

export const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export interface Call {
  readonly method: string;
  readonly path: string;
  readonly body: unknown;
  readonly auth: string | null;
}

interface Player {
  save: ArcadeSaveRecord | null;
  providers: SocialProvider[];
  daily: Map<string, { score: number; moves: string }>;
  name: string;
}

/** An in-memory backend speaking the B2 contract, used as `fetch` in tests. */
export class FakeServer {
  offline = false;
  /** Answer 503 instead of working. */
  down = false;
  /** Refuse every Bearer token with 401 until cleared. */
  rejectTokens = false;
  readonly calls: Call[] = [];
  readonly players = new Map<string, Player>();
  /** Runs before a save write is judged: lets a test simulate another device writing first. */
  beforePut: (() => void) | null = null;
  /** Answer a 409 with just an error body (no cloud save attached). */
  bareConflict = false;

  player(uid: string): Player {
    let player = this.players.get(uid);
    if (player === undefined) {
      player = { save: null, providers: [], daily: new Map(), name: `Player ${uid}` };
      this.players.set(uid, player);
    }
    return player;
  }

  /** Another device writes the cloud save. */
  writeSave(uid: string, payload: unknown, version = 1): ArcadeSaveRecord {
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

  readonly fetch: FetchLike = async (url, init) => {
    const method = init?.method ?? "GET";
    const path = url.replace(BASE, "");
    const headers = (init?.headers ?? {}) as Record<string, string>;
    const body = init?.body === undefined ? null : JSON.parse(String(init.body));
    this.calls.push({ method, path, body, auth: headers.Authorization ?? null });
    if (this.offline) throw new TypeError("offline");
    if (this.down) return json(503, { error: { code: "server_error", message: "down" } });

    if (path === "/api/auth/exchange") {
      const idToken = String((body as { idToken: string }).idToken);
      const uid = idToken.replace(/^firebase:/, "");
      return json(200, { accessToken: jwt(uid), refreshToken: `r-${uid}`, expiresIn: 3600 });
    }
    if (path === "/api/auth/refresh") {
      const refresh = String((body as { refreshToken: string }).refreshToken);
      if (!refresh.startsWith("r-")) return json(401, { error: "bad refresh" });
      const uid = refresh.slice(2);
      return json(200, { accessToken: jwt(uid), refreshToken: refresh, expiresIn: 3600 });
    }

    const bearer = headers.Authorization?.replace(/^Bearer /, "");
    const uid = bearer
      ? (JSON.parse(atob(bearer.split(".")[1] as string)) as { sub: string }).sub
      : null;
    if (uid === null || this.rejectTokens) {
      return json(401, { error: { code: "unauthorized", message: "no" } });
    }
    const player = this.player(uid);

    if ((method === "GET" || method === "PUT") && path === paths.profile) {
      if (method === "PUT") {
        player.name = (body as { displayName: string | null }).displayName ?? `Player ${uid}`;
      }
      // Like the real server: the profile is wrapped as `{ profile }`.
      return json(200, {
        profile: {
          gameId: GAME,
          uid,
          displayName: player.name,
          linkedProviders: player.providers,
          createdAt: "2026-12-01T00:00:00.000Z",
        },
      });
    }
    if (method === "GET" && path === paths.save) return json(200, { save: player.save });
    if (method === "PUT" && path === paths.save) {
      this.beforePut?.();
      const request = body as { baseRevision: number; version: number; payload: unknown };
      const current = player.save?.revision ?? 0;
      if (request.baseRevision !== current) {
        return json(
          409,
          this.bareConflict
            ? { error: { code: "revision_conflict", message: "stale" } }
            : {
                error: { code: "revision_conflict", message: "stale" },
                status: "conflict",
                save: player.save,
              },
        );
      }
      const save = this.writeSave(uid, request.payload, request.version);
      return json(200, { status: "ok", save });
    }
    if (method === "POST" && path === paths.dailySubmit) {
      const request = body as { date: string; moves: string };
      if (request.moves === "BAD") {
        return json(422, { error: { code: "invalid_replay", message: "illegal move" } });
      }
      const score = request.moves.length * 10;
      const earlier = player.daily.get(request.date);
      const improved = earlier === undefined || earlier.score < score;
      if (improved) player.daily.set(request.date, { score, moves: request.moves });
      const best = Math.max(score, earlier?.score ?? 0);
      return json(200, {
        accepted: true,
        date: request.date,
        score,
        best,
        movesCount: request.moves.length,
        finished: true,
        improved,
        rank: 1,
      });
    }
    if (method === "GET" && path.startsWith(paths.leaderboard)) {
      const date = new URL(url).searchParams.get("date") ?? "2026-12-13";
      const rows = [...this.players.entries()]
        .flatMap(([id, p]) => {
          const result = p.daily.get(date);
          return result
            ? [{ id, name: p.name, score: result.score, moves: result.moves.length }]
            : [];
        })
        .sort((a, b) => b.score - a.score);
      const entries = rows.map((row, index) => ({
        rank: index + 1,
        displayName: row.name,
        score: row.score,
        best: row.score,
        movesCount: row.moves,
        isMe: row.id === uid,
      }));
      return json(200, {
        gameId: GAME,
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

/** A save that is just a counter of progress; `validateSave` accepts `{version:1, games:number}`. */
export interface TestSave extends VersionedSave {
  readonly games: number;
  readonly note?: string;
}

export const validateTestSave = (input: unknown): SaveResult<TestSave> => {
  const value = input as Partial<TestSave> | null;
  return value !== null &&
    typeof value === "object" &&
    value.version === 1 &&
    typeof value.games === "number"
    ? { ok: true, value: value as TestSave }
    : { ok: false, error: "bad save" };
};

/** A game's local save plumbing, backed by a mutable variable. */
export const localGame = (initial: TestSave = { version: 1, games: 0 }) => {
  const box = { save: initial, stores: 0 };
  const adapter: SyncAdapter<TestSave> = {
    saveVersion: 1,
    load: async () => box.save,
    store: async (save) => {
      box.save = save;
      box.stores += 1;
    },
    validate: validateTestSave,
    progressOf: (save) => save.games,
    summarize: (save) => `${save.games} games`,
  };
  return { box, adapter };
};

export const setup = () => {
  const server = new FakeServer();
  const storage = createMemoryAdapter();
  const clock = { now: 1_000_000 };
  const fetchSpy = vi.fn(server.fetch);
  return { server, storage, clock, fetchSpy, now: () => clock.now };
};

import type { AccountLinker, LinkOutcome, SignInOutcome } from "../src/account-types";
import type { OnlineConfig } from "../src/config";
import { type ArcadeOnline, createArcadeOnline } from "../src/online";

export const CONFIGURED: OnlineConfig = {
  apiBase: BASE,
  firebase: { apiKey: "k", authDomain: "d", projectId: "p", appId: "a" },
  fakeAuth: false,
};

/**
 * A scriptable Firebase identity: the "Firebase user" is `current`, linking adds a provider to the
 * same uid on the fake server, signing in as a saved profile moves `current` to that profile.
 */
export const fakeFirebase = (server: FakeServer, guestUid = "guest-1") => {
  const state = {
    current: guestUid,
    linkResult: null as LinkOutcome | { status: "throw"; error: unknown } | null,
    signInResult: null as SignInOutcome | null,
    signedOut: 0,
    linkCalls: [] as SocialProvider[],
    savedUid: "saved-1",
    emails: [] as Array<{ provider: SocialProvider; email: string }>,
  };
  const linker: AccountLinker = {
    async link(provider) {
      state.linkCalls.push(provider);
      const forced = state.linkResult;
      if (forced !== null) {
        state.linkResult = null;
        if (forced.status === "throw") throw forced.error;
        return forced;
      }
      const player = server.player(state.current);
      if (!player.providers.includes(provider)) player.providers.push(provider);
      return { status: "linked" };
    },
    async signIn(provider) {
      if (state.signInResult !== null) return state.signInResult;
      state.current = state.savedUid;
      const player = server.player(state.current);
      if (!player.providers.includes(provider)) player.providers.push(provider);
      return { status: "signedIn" };
    },
    async signOut() {
      state.signedOut += 1;
      state.current = guestUid;
    },
    async currentProviders() {
      return [...server.player(state.current).providers];
    },
    async currentEmails() {
      return state.emails;
    },
  };
  return { state, linker, identity: { idToken: async () => `firebase:${state.current}` } };
};

export const makeOnline = (
  options: { local?: TestSave; config?: OnlineConfig; withLinker?: boolean } = {},
) => {
  const base = setup();
  const firebase = fakeFirebase(base.server);
  const game = localGame(options.local);
  const wiped = { count: 0 };
  const online: ArcadeOnline = createArcadeOnline({
    gameId: GAME,
    config: options.config ?? CONFIGURED,
    storage: base.storage,
    fetch: base.fetchSpy,
    now: base.now,
    save: game.adapter,
    onWipeLocal: () => {
      wiped.count += 1;
      game.box.save = { version: 1, games: 0 };
    },
    identity: firebase.identity,
    linker: options.withLinker === false ? undefined : firebase.linker,
  });
  return { ...base, ...game, firebase, online, wiped };
};
