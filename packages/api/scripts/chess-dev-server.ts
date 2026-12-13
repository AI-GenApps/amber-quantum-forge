/// Local development server for online chess: the real HTTP routes and the real realtime
/// (WebSocket) stack on an in-memory store, with a stand-in for `POST /api/auth/exchange`.
/// Used by the Playwright E2E of `apps-games/chess` (`e2e/`); no database, Redis or Firebase.
/// `createChessRoutes` carries every chess route, the Daily memory-challenge ones included
/// (`POST /api/games/chess/training/daily`, `GET .../training/daily/:date/leaderboard`).
///
///   API_JWT_SECRET=dev-secret bun packages/api/scripts/chess-dev-server.ts
///
/// Environment: `CHESS_DEV_PORT` (default 4101), `CHESS_DEV_HOST` (127.0.0.1),
/// `CHESS_DEV_EXPIRES_IN` (seconds the exchange tells clients their token lives, default 21600).
/// Extras for tests: `POST /dev/drop-sockets` terminates every WebSocket (a network drop),
/// `GET /dev/health` reports counters. The exchange accepts only `e2e.<uid>` id tokens, never
/// a real Firebase token, so it cannot be mistaken for the production route.
import { randomBytes } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import { Hono } from "hono";
import { WebSocketServer } from "ws";
import { InMemoryChessStore } from "../src/games/chess/memory-store";
import { ChessRealtime, InProcessBus, WS_SUBPROTOCOL } from "../src/games/chess/realtime";
import { createChessRoutes } from "../src/games/chess/routes";
import { ChessService } from "../src/games/chess/service";
import { signAccessToken } from "../src/lib/jwt";

const host = process.env.CHESS_DEV_HOST ?? "127.0.0.1";
const port = Number(process.env.CHESS_DEV_PORT ?? "4101");
const expiresIn = Number(process.env.CHESS_DEV_EXPIRES_IN ?? "21600");

let service: ChessService;
const realtime = new ChessRealtime({
  getService: () => service,
  bus: new InProcessBus("dev"),
});
service = new ChessService({
  store: new InMemoryChessStore(),
  publisher: realtime.publisher,
  inviteBaseUrl: process.env.CHESS_INVITE_BASE_URL ?? null,
});

const refreshTokens = new Map<string, string>();
const stats = { exchanges: 0, refreshes: 0, dropped: 0 };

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
app.route("/api/games/chess", createChessRoutes({ service }));

const wss = new WebSocketServer({
  noServer: true,
  maxPayload: 256 * 1024,
  handleProtocols: (protocols) => (protocols.has(WS_SUBPROTOCOL) ? WS_SUBPROTOCOL : false),
});

async function toRequest(req: IncomingMessage): Promise<Request> {
  const url = `http://${req.headers.host ?? `${host}:${port}`}${req.url ?? "/"}`;
  const method = req.method ?? "GET";
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (typeof value === "string") headers.set(name, value);
  }
  if (method === "GET" || method === "HEAD") return new Request(url, { method, headers });
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return new Request(url, { method, headers, body: Buffer.concat(chunks) });
}

const server = createServer(async (req, res) => {
  try {
    if (req.url === "/dev/health") {
      res.setHeader("content-type", "application/json");
      res.setHeader("access-control-allow-origin", "*");
      res.end(JSON.stringify({ ok: true, sockets: wss.clients.size, ...stats }));
      return;
    }
    if (req.url === "/dev/drop-sockets" && req.method === "POST") {
      for (const client of wss.clients) client.terminate();
      stats.dropped += 1;
      res.setHeader("access-control-allow-origin", "*");
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    const response = await app.fetch(await toRequest(req));
    res.statusCode = response.status;
    response.headers.forEach((value, name) => {
      res.setHeader(name, value);
    });
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    res.statusCode = 500;
    res.end(String(error));
  }
});

server.on("upgrade", async (req, socket, head) => {
  const auth = await realtime.authenticate(await toRequest(req));
  if (!auth.ok) {
    socket.write(
      `HTTP/1.1 ${auth.status} ${auth.code}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
    );
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => void realtime.accept(ws, auth.uid));
});

server.listen(port, host, () => {
  console.log(`READY chess dev server http://${host}:${port}`);
});

const shutdown = () => void realtime.close().finally(() => process.exit(0));
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
