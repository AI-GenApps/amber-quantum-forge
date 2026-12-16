import { Hono } from "hono";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { EnvironmentGameTokenVerifier, signGameToken } from "../tokens";
import { InMemoryLudoEconomyStore } from "./economy-store";
import { InMemoryLudoStore } from "./memory-store";
import { createLudoRoutes } from "./routes";
import { seatPublicId } from "./seat-identity";
import {
  emptyLudoState,
  type LudoMatchRow,
  type LudoPlayerRow,
  type LudoState,
  type LudoStateScope,
  type LudoStore,
} from "./store";

const SECRET = "ludo-active-test-secret-with-at-least-32-characters";
const ISSUER = "https://issuer.test/games";
const AUDIENCE = "ludo-api-test";
const ENV_KEYS = ["GAME_TOKEN_SECRET_LUDO_DEBUG", "GAME_TOKEN_ISSUER", "GAME_TOKEN_AUDIENCE"];

let saved: Record<string, string | undefined> = {};
beforeEach(() => {
  saved = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
  process.env.GAME_TOKEN_SECRET_LUDO_DEBUG = SECRET;
  process.env.GAME_TOKEN_ISSUER = ISSUER;
  process.env.GAME_TOKEN_AUDIENCE = AUDIENCE;
});
afterEach(() => {
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

function match(
  matchId: string,
  status: string,
  overrides: Partial<LudoMatchRow> = {},
): LudoMatchRow {
  return {
    matchId,
    environment: "debug",
    mode: "classic",
    status,
    seatCount: 2,
    rulesVersion: "1",
    currentTurnSeat: 0,
    phase: "awaiting_roll",
    sixStreak: 0,
    turnDeadlineAt: "2026-12-10T18:00:30.000Z",
    revision: 1,
    matchOrigin: "room",
    createdAt: "2026-12-10T18:00:00.000Z",
    updatedAt: "2026-12-10T18:00:00.000Z",
    ...overrides,
  };
}

function player(
  matchId: string,
  seat: number,
  subject: string | null,
  overrides: Partial<LudoPlayerRow> = {},
): LudoPlayerRow {
  return {
    matchId,
    environment: "debug",
    seat,
    subject,
    isBot: false,
    botDifficulty: null,
    displayNameCache: subject ? `name-${subject}` : null,
    persona: subject ? { name: `name-${subject}`, avatarId: "red-face" } : null,
    connectedAt: null,
    missCount: 0,
    ...overrides,
  };
}

function seededState(): LudoState {
  const state = emptyLudoState();
  state.matches.push(
    match("m-active-my-turn", "active", { updatedAt: "2026-12-10T18:05:00.000Z" }),
    match("m-active-their-turn", "active", {
      currentTurnSeat: 0,
      mode: "quick",
      updatedAt: "2026-12-10T18:04:00.000Z",
    }),
    match("m-waiting", "waiting", { updatedAt: "2026-12-10T18:01:00.000Z" }),
    match("m-finished", "finished"),
    match("m-forfeited", "active"),
    match("m-not-mine", "active"),
  );
  state.players.push(
    player("m-active-my-turn", 0, "me"),
    player("m-active-my-turn", 1, "other"),
    player("m-active-their-turn", 0, "other"),
    player("m-active-their-turn", 1, "me"),
    player("m-waiting", 0, "me"),
    player("m-finished", 0, "me"),
    player("m-finished", 1, "other"),
    player("m-forfeited", 0, "me", { missCount: 3 }),
    player("m-forfeited", 1, "other"),
    player("m-not-mine", 0, "other"),
    player("m-not-mine", 1, "bot-1", { isBot: true }),
  );
  state.events.push({
    matchId: "m-active-my-turn",
    environment: "debug",
    sequence: 1,
    eventType: "dice_rolled",
    payload: { seat: 0 },
    createdAt: "2026-12-10T18:00:01.000Z",
  });
  return state;
}

/** Records every scope a route asked the store for. */
class RecordingStore implements LudoStore {
  readonly scopes: (LudoStateScope | undefined)[] = [];
  constructor(private readonly inner: InMemoryLudoStore) {}
  read<T>(
    environment: "debug" | "staging" | "production",
    operation: (state: LudoState) => Promise<T>,
    scope?: LudoStateScope,
  ): Promise<T> {
    this.scopes.push(scope);
    return this.inner.read(environment, operation, scope);
  }
  transact<T>(
    environment: "debug" | "staging" | "production",
    operation: (state: LudoState) => Promise<T>,
    scope?: LudoStateScope,
  ): Promise<T> {
    this.scopes.push(scope);
    return this.inner.transact(environment, operation, scope);
  }
  tryWithLock: LudoStore["tryWithLock"] = (environment, name, operation) =>
    this.inner.tryWithLock(environment, name, operation);
}

async function harness(subject = "me") {
  const store = new RecordingStore(new InMemoryLudoStore({ debug: seededState() }));
  const economyStore = new InMemoryLudoEconomyStore();
  await economyStore.createEscrow("debug", {
    matchId: "m-active-their-turn",
    tier: "mid",
    pot: 200,
    rake: 20,
    createdAt: "2026-12-10T18:00:00.000Z",
  });
  const app = new Hono();
  app.route(
    "/games/ludo",
    createLudoRoutes({
      signSessionToken: async () => "unused",
      verifyGameToken: new EnvironmentGameTokenVerifier(),
      store,
      economyStore,
    }),
  );
  const token = await signGameToken(
    { appId: "ludo", environment: "debug", secret: SECRET, issuer: ISSUER, audience: AUDIENCE },
    { subject, role: "player" },
    300,
  );
  return { app, store, token };
}

describe("GET /:environment/matches/active", () => {
  it("lists the caller's waiting/active matches with a live seat, newest first", async () => {
    const { app, token } = await harness();
    const response = await app.request("/games/ludo/debug/matches/active", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.matches.map((m: { match_id: string }) => m.match_id)).toEqual([
      "m-active-my-turn",
      "m-active-their-turn",
      "m-waiting",
    ]);
    expect(body.matches[0]).toEqual({
      match_id: "m-active-my-turn",
      mode: "classic",
      origin: "room",
      status: "active",
      seat_count: 2,
      your_seat: 0,
      seats: [
        {
          seat: 0,
          seat_id: seatPublicId("m-active-my-turn", 0),
          display_name: "name-me",
          avatar_id: "red-face",
          forfeited: false,
        },
        {
          seat: 1,
          seat_id: seatPublicId("m-active-my-turn", 1),
          display_name: "name-other",
          avatar_id: "red-face",
          forfeited: false,
        },
      ],
      coin_tier: null,
      your_turn: true,
      turn_deadline_at: "2026-12-10T18:00:30.000Z",
      updated_at: "2026-12-10T18:05:00.000Z",
    });
    expect(body.matches[1]).toMatchObject({
      mode: "quick",
      your_seat: 1,
      your_turn: false,
      coin_tier: "mid",
    });
    expect(body.matches[2]).toMatchObject({ status: "waiting", your_turn: false });
  });

  it("is not shadowed by GET /matches/:matchId and reads only the caller's seated rows", async () => {
    const { app, store, token } = await harness();
    await app.request("/games/ludo/debug/matches/active", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(store.scopes).toEqual([
      {
        matchIds: [],
        matchRowsOnly: true,
        matchTablesOnly: true,
        seatedIn: { subject: "me", statuses: ["waiting", "active"] },
      },
    ]);
  });

  it("returns an empty list for a caller with no live seat", async () => {
    const { app, token } = await harness("stranger");
    const response = await app.request("/games/ludo/debug/matches/active", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ matches: [] });
  });

  it("requires a game token", async () => {
    const { app } = await harness();
    const response = await app.request("/games/ludo/debug/matches/active");
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("ludo_authentication_required");
  });

  it("rejects an unknown environment", async () => {
    const { app, token } = await harness();
    const response = await app.request("/games/ludo/nope/matches/active", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(response.status).toBe(400);
  });
});

describe("seatedIn scope (in-memory store)", () => {
  it("loads only the seated matches' match and player rows, no events", async () => {
    const store = new InMemoryLudoStore({ debug: seededState() });
    const seen = await store.read("debug", async (state) => state, {
      matchIds: [],
      matchRowsOnly: true,
      matchTablesOnly: true,
      seatedIn: { subject: "me", statuses: ["active"] },
    });
    expect(seen.matches.map((m) => m.matchId).sort()).toEqual([
      "m-active-my-turn",
      "m-active-their-turn",
      "m-forfeited",
    ]);
    expect(new Set(seen.players.map((p) => p.matchId))).toEqual(
      new Set(["m-active-my-turn", "m-active-their-turn", "m-forfeited"]),
    );
    expect(seen.events).toEqual([]);
    expect(seen.commands).toEqual([]);
  });
});
