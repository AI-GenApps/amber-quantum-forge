import {
  type ArcadeProfile,
  type ArcadeSaveRecord,
  type DeleteAccountResponse,
  type GetSaveResponse,
  isUtcDate,
  LEADERBOARD_PAGE_SIZE,
  type LeaderboardEntry,
  type LeaderboardResponse,
  MAX_SAVE_PAYLOAD_BYTES,
  type PutSaveResponse,
  parseDailySubmit,
  parsePutSave,
  type SocialProvider,
  utcDateOf,
} from "@web-games/arcade-contract";
import type { Context, MiddlewareHandler } from "hono";
import { Hono } from "hono";
import { verifyApiToken } from "../../routes/auth-tokens";
import { type ArcadeIdentityRemover, deleteArcadeAccount, removeArcadeIdentity } from "./account";
import { submitDailyResult } from "./daily";
import { DrizzleArcadeStore } from "./drizzle-store";
import { ArcadeError } from "./errors";
import { type ArcadeGameEntry, type ArcadeRegistry, defaultArcadeRegistry } from "./registry";
import type { ArcadeSaveRow, ArcadeStore, DailyEntryRow } from "./store";
import { asObject, fallbackDisplayName, parseDisplayName, RateLimiter } from "./validation";

/** The verified caller: the API token's uid and its Firebase sign-in provider claim. */
export interface ArcadeSession {
  uid: string;
  provider: string | null;
}

export interface ArcadeRouteDependencies {
  store: ArcadeStore;
  /** Defaults to the five real cores; tests inject a fake core. */
  registry?: ArcadeRegistry;
  /** Resolves the Bearer API JWT to the caller, or null. Defaults to `verifyApiToken`. */
  authenticate?: (authorization: string | undefined) => Promise<ArcadeSession | null>;
  /** Removes the platform rows and Firebase user of a deleted account. Defaults to chess's. */
  removeIdentity?: ArcadeIdentityRemover;
  now?: () => Date;
  /** Daily submissions per player and minute (each one replays a whole game). Default 12. */
  dailySubmitsPerMinute?: number;
}

const defaultAuthenticate = async (
  authorization: string | undefined,
): Promise<ArcadeSession | null> => {
  const verification = await verifyApiToken(authorization);
  if (!verification.ok) return null;
  const subject = verification.payload.sub;
  if (typeof subject !== "string" || subject.length === 0 || subject.length > 128) return null;
  const provider = verification.payload.provider;
  return { uid: subject, provider: typeof provider === "string" ? provider : null };
};

/** Raw request body cap: the save payload limit plus the envelope around it. */
const MAX_BODY_BYTES = MAX_SAVE_PAYLOAD_BYTES + 1024;

async function readJson(c: Context): Promise<unknown> {
  const declared = Number(c.req.header("Content-Length"));
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    throw new ArcadeError("payload_too_large", "Request body is too large");
  }
  const text = await c.req.text();
  if (Buffer.byteLength(text) > MAX_BODY_BYTES) {
    throw new ArcadeError("payload_too_large", "Request body is too large");
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new ArcadeError("bad_request", "Body must be JSON");
  }
}

const toSaveRecord = (row: ArcadeSaveRow): ArcadeSaveRecord => ({
  revision: row.revision,
  version: row.saveVersion,
  payload: row.payload,
  updatedAt: row.updatedAt.toISOString(),
});

const linkedProvidersOf = (provider: string | null): SocialProvider[] =>
  provider === "apple.com" ? ["apple"] : provider === "google.com" ? ["google"] : [];

export function createArcadeRoutes(dependencies: ArcadeRouteDependencies): Hono {
  const { store } = dependencies;
  const registry = dependencies.registry ?? defaultArcadeRegistry;
  const authenticate = dependencies.authenticate ?? defaultAuthenticate;
  const removeIdentity = dependencies.removeIdentity ?? removeArcadeIdentity;
  const now = dependencies.now ?? (() => new Date());
  const dailyLimiter = new RateLimiter(dependencies.dailySubmitsPerMinute ?? 12, 60_000);
  const routes = new Hono();

  routes.onError((error, c) => {
    if (error instanceof ArcadeError) return c.json(error.body(), error.status);
    console.error("arcade route error", error);
    const unexpected = new ArcadeError(
      "server_error",
      "Online features are temporarily unavailable",
    );
    return c.json(unexpected.body(), 503);
  });

  const requireAuth: MiddlewareHandler = async (c, next) => {
    const session = await authenticate(c.req.header("Authorization"));
    if (!session) throw new ArcadeError("unauthorized", "A valid API access token is required");
    c.set("session" as never, session as never);
    await next();
  };
  routes.use("*", requireAuth);

  const sessionOf = (c: Context): ArcadeSession => c.get("session" as never) as ArcadeSession;
  const gameOf = (c: Context): ArcadeGameEntry => {
    const entry = registry.get(c.req.param("gameId") ?? "");
    if (!entry) throw new ArcadeError("unknown_game", "Unknown game");
    return entry;
  };

  const profileOf = async (c: Context, entry: ArcadeGameEntry, name?: string | null) => {
    const { uid, provider } = sessionOf(c);
    const player =
      name === undefined
        ? await store.ensurePlayer(uid, entry.gameId, now())
        : await store.setDisplayName(uid, entry.gameId, name, now());
    const profile: ArcadeProfile = {
      gameId: entry.gameId,
      uid,
      displayName: player.displayName,
      linkedProviders: linkedProvidersOf(provider),
      createdAt: player.createdAt.toISOString(),
    };
    return { profile };
  };

  routes.get("/:gameId/profile", async (c) => c.json(await profileOf(c, gameOf(c))));
  routes.put("/:gameId/profile", async (c) => {
    const entry = gameOf(c);
    const body = asObject(await readJson(c));
    return c.json(await profileOf(c, entry, parseDisplayName(body)));
  });

  routes.get("/:gameId/save", async (c) => {
    const entry = gameOf(c);
    const row = await store.getSave(sessionOf(c).uid, entry.gameId);
    const body: GetSaveResponse = { save: row ? toSaveRecord(row) : null };
    return c.json(body);
  });

  routes.put("/:gameId/save", async (c) => {
    const entry = gameOf(c);
    const parsed = parsePutSave(await readJson(c));
    if (!parsed.ok) {
      throw new ArcadeError(
        parsed.error === "payload too large" ? "payload_too_large" : "bad_request",
        parsed.error,
      );
    }
    const { baseRevision, payload } = parsed.value;
    if (Buffer.byteLength(JSON.stringify(payload)) > MAX_SAVE_PAYLOAD_BYTES) {
      throw new ArcadeError("payload_too_large", "payload too large");
    }
    const checked = entry.core.validateSave(payload);
    if (!checked.ok) throw new ArcadeError("bad_request", `Save rejected: ${checked.error}`);
    const outcome = await store.putSave(
      sessionOf(c).uid,
      entry.gameId,
      baseRevision,
      { saveVersion: checked.value.version, payload: checked.value },
      now(),
    );
    if (outcome.status === "ok") {
      const body: PutSaveResponse = { status: "ok", save: toSaveRecord(outcome.save) };
      return c.json(body);
    }
    // Another device wrote first (or the cloud copy was deleted): hand back the current copy.
    const server: ArcadeSaveRecord = outcome.save
      ? toSaveRecord(outcome.save)
      : {
          revision: 0,
          version: entry.core.saveVersion,
          payload: entry.core.emptySave(),
          updatedAt: new Date(0).toISOString(),
        };
    const body: PutSaveResponse = { status: "conflict", save: server };
    return c.json(body, 409);
  });

  routes.post("/:gameId/daily", async (c) => {
    const entry = gameOf(c);
    const { uid } = sessionOf(c);
    const parsed = parseDailySubmit(await readJson(c));
    if (!parsed.ok) throw new ArcadeError("bad_request", parsed.error);
    if (!dailyLimiter.take(`${uid}:${entry.gameId}`, now().getTime())) {
      throw new ArcadeError("rate_limited", "Too many submissions, try again in a minute");
    }
    return c.json(
      await submitDailyResult({ store, entry, uid, request: parsed.value, now: now() }),
    );
  });

  routes.get("/:gameId/daily/leaderboard", async (c) => {
    const entry = gameOf(c);
    const { uid } = sessionOf(c);
    const date = c.req.query("date") ?? utcDateOf(now().getTime());
    if (!isUtcDate(date)) throw new ArcadeError("bad_request", "date must be YYYY-MM-DD");
    const page = await store.leaderboard(entry.gameId, date, LEADERBOARD_PAGE_SIZE);
    const toEntry = (row: DailyEntryRow, rank: number): LeaderboardEntry => ({
      rank,
      displayName: row.displayName ?? fallbackDisplayName(row.uid),
      score: row.score,
      best: row.best,
      movesCount: row.movesCount,
      isMe: row.uid === uid,
    });
    const entries = page.entries.map((row, index) => toEntry(row, index + 1));
    let me = entries.find((entry) => entry.isMe) ?? null;
    if (!me) {
      const rank = await store.rankOf(uid, entry.gameId, date);
      const mine = rank === null ? null : await store.getDaily(uid, entry.gameId, date);
      if (rank !== null && mine) {
        const player = await store.ensurePlayer(uid, entry.gameId, now());
        me = toEntry({ ...mine, displayName: player.displayName }, rank);
      }
    }
    const body: LeaderboardResponse = {
      gameId: entry.gameId,
      date,
      entries,
      total: page.total,
      me,
    };
    return c.json(body);
  });

  // Idempotent: repeating the call, or calling it for a player without data, answers 200.
  const deleteAccount = async (c: Context, gameId?: string) => {
    try {
      await deleteArcadeAccount({ store, removeIdentity, uid: sessionOf(c).uid, gameId });
    } catch (error) {
      console.error("arcade account deletion failed", error);
      throw new ArcadeError(
        "server_error",
        "Your data may not be fully deleted yet; try again",
        503,
      );
    }
    const body: DeleteAccountResponse = { deleted: true };
    return c.json(body);
  };
  routes.delete("/account", (c) => deleteAccount(c));
  routes.delete("/:gameId/account", (c) => deleteAccount(c, gameOf(c).gameId));

  return routes;
}

let configured: ArcadeStore | undefined;

/** The production wiring: Drizzle store, the real cores, the JWT authenticator. */
export function createConfiguredArcadeRoutes(): Hono {
  configured ??= new DrizzleArcadeStore();
  return createArcadeRoutes({ store: configured });
}
