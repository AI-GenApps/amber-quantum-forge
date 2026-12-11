import type { Context, MiddlewareHandler } from "hono";
import { Hono } from "hono";
import { verifyApiToken } from "../../routes/auth-tokens";
import { DrizzleChessStore } from "./drizzle-store";
import { ChessError } from "./errors";
import { chessRealtimePublisher } from "./publish";
import type { ChessEventPublisher } from "./publisher";
import { ChessService } from "./service";
import {
  asObject,
  parseChatPhrase,
  parseHostColor,
  parseId,
  parseMoveInput,
  parseRated,
  parseTimeControl,
} from "./validation";

export interface ChessRouteDependencies {
  service: ChessService;
  /** Resolves the Bearer API JWT to a uid, or null. Defaults to `verifyApiToken`. */
  authenticate?: (authorization: string | undefined) => Promise<string | null>;
}

const defaultAuthenticate = async (authorization: string | undefined): Promise<string | null> => {
  const verification = await verifyApiToken(authorization);
  if (!verification.ok) return null;
  const subject = verification.payload.sub;
  return typeof subject === "string" && subject.length > 0 && subject.length <= 128
    ? subject
    : null;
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
    const uid = await authenticate(c.req.header("Authorization"));
    if (!uid) {
      throw new ChessError(
        401,
        "chess_authentication_required",
        "A valid API access token is required",
      );
    }
    c.set("uid" as never, uid as never);
    await next();
  };
  for (const path of [
    "/profile",
    "/rooms",
    "/rooms/*",
    "/quickmatch",
    "/quickmatch/*",
    "/matches/*",
  ]) {
    routes.use(path, requireAuth);
  }

  const uidOf = (c: Context): string => c.get("uid" as never) as string;

  routes.get("/profile", async (c) => c.json({ profile: await service.getProfile(uidOf(c)) }));
  routes.put("/profile", async (c) =>
    c.json({ profile: await service.setNickname(uidOf(c), await readBody(c)) }),
  );

  routes.post("/rooms", async (c) => {
    const body = await readBody(c);
    const room = await service.createRoom(uidOf(c), {
      ...parseTimeControl(body),
      rated: parseRated(body, false),
      hostColor: parseHostColor(body),
    });
    return c.json({ room }, 201);
  });
  routes.get("/rooms/:code", async (c) =>
    c.json({ room: await service.getRoom(c.req.param("code")) }),
  );
  routes.post("/rooms/:code/join", async (c) =>
    c.json(await service.joinRoom(uidOf(c), c.req.param("code"))),
  );
  routes.post("/rooms/:code/cancel", async (c) =>
    c.json({ room: await service.cancelRoom(uidOf(c), c.req.param("code")) }),
  );

  routes.post("/quickmatch", async (c) => {
    const body = await readBody(c);
    const ticket = await service.createTicket(uidOf(c), {
      ...parseTimeControl(body),
      rated: parseRated(body, true),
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
    c.json({ matches: await service.listActive(uidOf(c)) }),
  );
  routes.get("/matches/:id", async (c) =>
    c.json({ match: await service.getMatch(uidOf(c), parseId(c.req.param("id"), "match id")) }),
  );
  routes.get("/matches/:id/events", async (c) => {
    const afterSeq = Number(c.req.query("afterSeq") ?? "0");
    const limit = Number(c.req.query("limit") ?? "200");
    if (!Number.isInteger(afterSeq) || afterSeq < 0 || !Number.isInteger(limit) || limit < 1) {
      throw new ChessError(400, "chess_invalid_request", "afterSeq and limit must be integers");
    }
    const id = parseId(c.req.param("id"), "match id");
    const events = await service.getEvents(uidOf(c), id, afterSeq, limit);
    return c.json({ events });
  });

  routes.post("/matches/:id/move", async (c) => {
    const id = parseId(c.req.param("id"), "match id");
    const body = await readBody(c);
    if (body.matchId !== undefined && body.matchId !== id) {
      throw new ChessError(400, "chess_invalid_request", "matchId does not match the URL");
    }
    return c.json(await service.submitMove(uidOf(c), id, parseMoveInput(body)));
  });

  const action = (
    path: string,
    handler: (uid: string, id: string, body: Record<string, unknown>) => Promise<unknown>,
    key = "match",
  ) =>
    routes.post(`/matches/:id/${path}`, async (c) => {
      const id = parseId(c.req.param("id"), "match id");
      const body = path === "chat" ? await readBody(c) : {};
      return c.json({ [key]: await handler(uidOf(c), id, body) });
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
 * served a WebSocket. `setChessEventPublisher` overrides it (tests).
 */
let installedPublisher: ChessEventPublisher = chessRealtimePublisher;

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
