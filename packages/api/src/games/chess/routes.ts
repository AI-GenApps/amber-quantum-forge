import type { Context, MiddlewareHandler } from "hono";
import { Hono } from "hono";
import { verifyApiToken } from "../../routes/auth-tokens";
import { accountKindFor, type ChessIdentityRemover, removeChessIdentity } from "./account";
import type { ChessAccountWire, ChessMatchWire } from "./contracts";
import { DrizzleChessStore } from "./drizzle-store";
import { ChessError } from "./errors";
import { publicEvent, publicMatch } from "./public-event";
import type { ChessEventPublisher } from "./publisher";
import { chessEventPublisher } from "./relay-publisher";
import { ChessService } from "./service";
import { parseDailySubmission, parseLeaderboardLimit, parseTrainingDate } from "./training";
import {
  asObject,
  parseChatPhrase,
  parseHostColor,
  parseId,
  parseIdempotencyKey,
  parseMoveInput,
  parseRated,
  parseTimeControl,
} from "./validation";

/** The verified caller: the API token's uid and its Firebase sign-in provider claim. */
interface ChessSession {
  uid: string;
  provider: string | null;
}

export interface ChessRouteDependencies {
  service: ChessService;
  /** Resolves the Bearer API JWT to the caller, or null. Defaults to `verifyApiToken`. */
  authenticate?: (authorization: string | undefined) => Promise<ChessSession | null>;
  /** Removes the platform rows and Firebase user of a deleted account. Defaults to the real one. */
  removeIdentity?: ChessIdentityRemover;
}

const defaultAuthenticate = async (
  authorization: string | undefined,
): Promise<ChessSession | null> => {
  const verification = await verifyApiToken(authorization);
  if (!verification.ok) return null;
  const subject = verification.payload.sub;
  if (typeof subject !== "string" || subject.length === 0 || subject.length > 128) return null;
  const provider = verification.payload.provider;
  return { uid: subject, provider: typeof provider === "string" ? provider : null };
};

async function readBody(c: Context): Promise<Record<string, unknown>> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    raw = {};
  }
  return asObject(raw);
}

export function createChessRoutes(dependencies: ChessRouteDependencies): Hono {
  const { service } = dependencies;
  const authenticate = dependencies.authenticate ?? defaultAuthenticate;
  const removeIdentity = dependencies.removeIdentity ?? removeChessIdentity;
  const routes = new Hono();

  routes.onError((error, c) => {
    if (error instanceof ChessError) return c.json(error.response(), error.status);
    console.error("chess route error", error);
    const unexpected = new ChessError(503, "chess_unavailable", "Chess is temporarily unavailable");
    return c.json(unexpected.response(), unexpected.status);
  });

  // Auth is scoped to the game's own paths: the cron sweep is mounted under the
  // same prefix and authenticates with CRON_SECRET instead.
  const requireAuth: MiddlewareHandler = async (c, next) => {
    const session = await authenticate(c.req.header("Authorization"));
    if (!session) {
      throw new ChessError(
        401,
        "chess_authentication_required",
        "A valid API access token is required",
      );
    }
    c.set("uid" as never, session.uid as never);
    c.set("provider" as never, session.provider as never);
    await next();
  };
  for (const path of [
    "/profile",
    "/account",
    "/rooms",
    "/rooms/*",
    "/quickmatch",
    "/quickmatch/*",
    "/matches/*",
    "/training/daily",
  ]) {
    routes.use(path, requireAuth);
  }

  const uidOf = (c: Context): string => c.get("uid" as never) as string;

  const accountOf = (c: Context): ChessAccountWire => ({
    kind: accountKindFor(uidOf(c), c.get("provider" as never) as string | null),
  });

  routes.get("/profile", async (c) => {
    const account = accountOf(c);
    return c.json({ profile: await service.getProfile(uidOf(c), account.kind), account });
  });
  routes.put("/profile", async (c) => {
    const account = accountOf(c);
    const profile = await service.setNickname(uidOf(c), await readBody(c), account.kind);
    return c.json({ profile, account });
  });

  // Idempotent: the chess data is anonymised and the platform rows plus the Firebase user
  // are removed; repeating the call, or calling it for a player without chess data, is a no-op.
  routes.delete("/account", async (c) => {
    const uid = uidOf(c);
    await service.deleteAccount(uid);
    try {
      await removeIdentity(uid);
    } catch (error) {
      console.error("chess account deletion: identity removal failed", error);
      throw new ChessError(
        503,
        "chess_account_deletion_incomplete",
        "Your chess data was deleted but the sign-in account could not be removed yet; try again",
      );
    }
    return c.json({ deleted: true });
  });

  // Memory training. The submission needs a sign-in; the leaderboard is public and adds the
  // caller's own result when a valid token is sent (an invalid one is a 401 so clients refresh).
  routes.post("/training/daily", async (c) => {
    const result = await service.submitDailyTraining(
      uidOf(c),
      accountOf(c).kind,
      parseDailySubmission(await readBody(c)),
    );
    return c.json({ result }, 201);
  });
  routes.get("/training/daily/:date/leaderboard", async (c) => {
    const date = parseTrainingDate(c.req.param("date"));
    const limit = parseLeaderboardLimit(c.req.query("limit"));
    const header = c.req.header("Authorization");
    const session = header ? await authenticate(header) : null;
    if (header && !session) {
      throw new ChessError(
        401,
        "chess_authentication_required",
        "A valid API access token is required",
      );
    }
    return c.json(await service.dailyTrainingLeaderboard(session?.uid ?? null, date, limit));
  });

  routes.post("/rooms", async (c) => {
    const body = await readBody(c);
    const room = await service.createRoom(uidOf(c), {
      ...parseTimeControl(body),
      rated: parseRated(body, false),
      hostColor: parseHostColor(body),
      idempotencyKey: parseIdempotencyKey(c.req.header("Idempotency-Key"), body),
    });
    return c.json({ room }, 201);
  });
  routes.get("/rooms/:code", async (c) =>
    c.json({ room: await service.getRoom(c.req.param("code")) }),
  );
  routes.post("/rooms/:code/join", async (c) => {
    const joined = await service.joinRoom(uidOf(c), c.req.param("code"));
    return c.json({ ...joined, match: publicMatch(joined.match) });
  });
  routes.post("/rooms/:code/cancel", async (c) =>
    c.json({ room: await service.cancelRoom(uidOf(c), c.req.param("code")) }),
  );

  routes.post("/quickmatch", async (c) => {
    const body = await readBody(c);
    const ticket = await service.createTicket(uidOf(c), {
      ...parseTimeControl(body),
      rated: parseRated(body, true),
      idempotencyKey: parseIdempotencyKey(c.req.header("Idempotency-Key"), body),
    });
    return c.json({ ticket }, 201);
  });
  routes.get("/quickmatch/:id", async (c) =>
    c.json({ ticket: await service.getTicket(uidOf(c), parseId(c.req.param("id"), "ticket id")) }),
  );
  routes.delete("/quickmatch/:id", async (c) =>
    c.json({
      ticket: await service.cancelTicket(uidOf(c), parseId(c.req.param("id"), "ticket id")),
    }),
  );

  routes.get("/matches/active", async (c) =>
    c.json({ matches: (await service.listActive(uidOf(c))).map(publicMatch) }),
  );
  routes.get("/matches/:id", async (c) => {
    const match = await service.getMatch(uidOf(c), parseId(c.req.param("id"), "match id"));
    return c.json({ match: publicMatch(match) });
  });
  routes.get("/matches/:id/events", async (c) => {
    const afterSeq = Number(c.req.query("afterSeq") ?? "0");
    const limit = Number(c.req.query("limit") ?? "200");
    if (!Number.isInteger(afterSeq) || afterSeq < 0 || !Number.isInteger(limit) || limit < 1) {
      throw new ChessError(400, "chess_invalid_request", "afterSeq and limit must be integers");
    }
    const id = parseId(c.req.param("id"), "match id");
    const events = await service.getEvents(uidOf(c), id, afterSeq, limit);
    return c.json({ events: events.map(publicEvent) });
  });

  routes.post("/matches/:id/move", async (c) => {
    const id = parseId(c.req.param("id"), "match id");
    const body = await readBody(c);
    if (body.matchId !== undefined && body.matchId !== id) {
      throw new ChessError(400, "chess_invalid_request", "matchId does not match the URL");
    }
    const outcome = await service.submitMove(uidOf(c), id, parseMoveInput(body));
    return c.json({ ...outcome, match: publicMatch(outcome.match) });
  });

  const action = (
    path: string,
    handler: (uid: string, id: string, body: Record<string, unknown>) => Promise<ChessMatchWire>,
  ) =>
    routes.post(`/matches/:id/${path}`, async (c) => {
      const id = parseId(c.req.param("id"), "match id");
      const body = path === "chat" ? await readBody(c) : {};
      return c.json({ match: publicMatch(await handler(uidOf(c), id, body)) });
    });

  action("resign", (uid, id) => service.resign(uid, id));
  action("abort", (uid, id) => service.abort(uid, id));
  action("claim-timeout", (uid, id) => service.claimTimeout(uid, id));
  action("draw/offer", (uid, id) => service.offerDraw(uid, id));
  action("draw/accept", (uid, id) => service.respondDraw(uid, id, true));
  action("draw/decline", (uid, id) => service.respondDraw(uid, id, false));
  action("rematch/offer", (uid, id) => service.offerRematch(uid, id));
  action("rematch/accept", (uid, id) => service.acceptRematch(uid, id));
  action("chat", (uid, id, body) => service.sendChat(uid, id, parseChatPhrase(body)));

  return routes;
}

/**
 * The publisher the configured service delegates to. It defaults to the realtime
 * fan-out (`chessRealtimePublisher`, which creates the process-wide realtime lazily on the
 * first publish), so HTTP-originated events (room joins, matchmaking pairings, cron
 * timeouts, HTTP-fallback moves) reach sockets on every instance even in a bundle that never
 * served a WebSocket. With the relay configured (`MATCH_RELAY_URL`) the same events also go to the
 * relay (`relay-publisher.ts`). `setChessEventPublisher` overrides it (tests).
 */
let installedPublisher: ChessEventPublisher = chessEventPublisher;

export function setChessEventPublisher(publisher: ChessEventPublisher): void {
  installedPublisher = publisher;
}

let configured: ChessService | undefined;

/** The production wiring: Drizzle store, the installed publisher, env-driven invite URL. */
export function configuredChessService(): ChessService {
  if (!configured) {
    configured = new ChessService({
      store: new DrizzleChessStore(),
      publisher: { publish: (matchId, events) => installedPublisher.publish(matchId, events) },
      inviteBaseUrl: process.env.CHESS_INVITE_BASE_URL ?? null,
    });
  }
  return configured;
}

export function createConfiguredChessRoutes(): Hono {
  return createChessRoutes({ service: configuredChessService() });
}
