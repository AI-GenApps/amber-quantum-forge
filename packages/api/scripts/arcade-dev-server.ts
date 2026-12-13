/// Local development server for the arcade games' online features: the real arcade routes
/// (`/api/games/arcade/...`) on an in-memory store, with a stand-in for `POST /api/auth/exchange`.
/// Used by the Playwright E2E of the five merge games; no database, Redis or Firebase.
///
///   API_JWT_SECRET=dev-secret-that-is-at-least-32-characters bun packages/api/scripts/arcade-dev-server.ts
///
/// Environment: `ARCADE_API_PORT` (default 4110), `ARCADE_API_HOST` (127.0.0.1),
/// `ARCADE_API_EXPIRES_IN` (seconds the exchange tells clients their token lives, default 21600),
/// `ARCADE_API_NOW` (an ISO timestamp that freezes the server clock, so a daily board is stable).
/// Extras for tests: `GET /dev/health` reports counters, `POST /dev/reset` empties the store.
/// The exchange accepts only `e2e.<uid>` id tokens, never a real Firebase token, so it cannot be
/// mistaken for the production route.
import { randomBytes } from "node:crypto";
import { Hono } from "hono";
import { InMemoryArcadeStore } from "../src/games/arcade/memory-store";
import { createArcadeRoutes } from "../src/games/arcade/routes";
import type { ArcadeStore } from "../src/games/arcade/store";
import { signAccessToken } from "../src/lib/jwt";

const host = process.env.ARCADE_API_HOST ?? "127.0.0.1";
const port = Number(process.env.ARCADE_API_PORT ?? "4110");
const expiresIn = Number(process.env.ARCADE_API_EXPIRES_IN ?? "21600");
const frozenNow = process.env.ARCADE_API_NOW ? new Date(process.env.ARCADE_API_NOW) : null;
if (frozenNow && Number.isNaN(frozenNow.getTime())) throw new Error("ARCADE_API_NOW is not a date");

let store: ArcadeStore = new InMemoryArcadeStore();
// A thin indirection so `/dev/reset` can swap the store without rebuilding the routes.
const liveStore = new Proxy({} as ArcadeStore, {
  get: (_target, prop) => Reflect.get(store, prop, store).bind(store),
});

const refreshTokens = new Map<string, string>();
const stats = { exchanges: 0, refreshes: 0, resets: 0 };

const tokensFor = async (uid: string) => {
  const refreshToken = `rt.${randomBytes(16).toString("hex")}`;
  refreshTokens.set(refreshToken, uid);
  return {
    accessToken: await signAccessToken({
      sub: uid,
      uid,
      email: null,
      emailVerified: false,
      provider: "anonymous",
      admin: false,
    }),
    refreshToken,
    expiresIn,
    tokenType: "Bearer" as const,
  };
};

const app = new Hono();
app.use("/*", async (c, next) => {
  c.header("Access-Control-Allow-Origin", "*");
  c.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  c.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (c.req.method === "OPTIONS") return c.newResponse(null, 204);
  await next();
});
app.get("/dev/health", (c) => c.json({ ok: true, ...stats }));
app.post("/dev/reset", (c) => {
  store = new InMemoryArcadeStore();
  stats.resets += 1;
  return c.json({ ok: true });
});
app.post("/api/auth/exchange", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { idToken?: unknown };
  const match = typeof body.idToken === "string" ? /^e2e\.([\w-]{4,64})$/.exec(body.idToken) : null;
  if (!match?.[1]) return c.json({ error: "Invalid or expired Firebase ID token" }, 401);
  stats.exchanges += 1;
  const uid = match[1];
  return c.json({ ...(await tokensFor(uid)), user: { uid, email: null } });
});
app.post("/api/auth/refresh", async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { refreshToken?: unknown };
  const uid = typeof body.refreshToken === "string" ? refreshTokens.get(body.refreshToken) : null;
  if (!uid) return c.json({ error: "Invalid or expired refresh token" }, 401);
  refreshTokens.delete(body.refreshToken as string);
  stats.refreshes += 1;
  return c.json(await tokensFor(uid));
});
app.route(
  "/api/games/arcade",
  createArcadeRoutes({
    store: liveStore,
    now: () => (frozenNow ? new Date(frozenNow) : new Date()),
    // E2E accounts are throwaway; account deletion has no Firebase user or platform row to remove.
    removeIdentity: async () => undefined,
    dailySubmitsPerMinute: 1000,
  }),
);

// The api package has no Bun type definitions; this script is always run with `bun`.
type BunServer = { port: number; stop: (closeActiveConnections?: boolean) => void };
const bun = (
  globalThis as unknown as {
    Bun: {
      serve: (options: {
        hostname: string;
        port: number;
        fetch: (request: Request) => Response | Promise<Response>;
      }) => BunServer;
    };
  }
).Bun;
const server = bun.serve({ hostname: host, port, fetch: app.fetch });
console.log(`READY arcade dev server http://${host}:${server.port}`);

const shutdown = () => {
  void server.stop(true);
  process.exit(0);
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
