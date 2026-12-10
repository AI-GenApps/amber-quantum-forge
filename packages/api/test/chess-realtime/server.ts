/// One chess realtime server process for the Redis integration test: the real
/// ChessService (Drizzle on the test Postgres), the real HTTP routes, and the
/// same `authenticate` + `accept` the Next.js route uses. Only the upgrade
/// shim differs (`ws` directly instead of `@vercel/functions`, which needs the
/// Vercel runtime). Prints `READY <json>` once listening.
import { createServer, type IncomingMessage } from "node:http";
import { Hono } from "hono";
import { WebSocketServer } from "ws";
import { createConfiguredChessRoutes } from "../../src/games/chess";
import { getChessRealtime, isChessRealtimeStarted } from "../../src/games/chess/realtime";

const databaseUrl = process.env.DATABASE_URL ?? "";
if (!/^postgres(ql)?:\/\/[^@]*@?(127\.0\.0\.1|localhost)[:/]/.test(databaseUrl)) {
  console.error("refusing to start: DATABASE_URL must point at a local database");
  process.exit(2);
}

// CHESS_LAZY_PUBLISHER=1 models the Next.js catch-all bundle: nothing touches the realtime
// module at startup, and the first publish (an HTTP
// move, a room join, a cron timeout) is what creates the Redis connections, through the
// default publisher `routes.ts` installs itself (nothing here installs one). The default
// mode models the WebSocket route, which creates the realtime eagerly.
const lazy = process.env.CHESS_LAZY_PUBLISHER === "1";
const eager = lazy ? undefined : getChessRealtime();
const realtime = () => eager ?? getChessRealtime();
const api = new Hono().route("/api/games/chess", createConfiguredChessRoutes());
const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });

async function toRequest(req: IncomingMessage): Promise<Request> {
  const url = `http://${req.headers.host ?? "127.0.0.1"}${req.url ?? "/"}`;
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
  if (req.url === "/health") {
    res.setHeader("content-type", "application/json");
    res.end(
      JSON.stringify({
        ok: true,
        realtimeStarted: isChessRealtimeStarted(),
        ...(isChessRealtimeStarted()
          ? { fanout: realtime().fanout, sockets: realtime().hub.socketCount }
          : {}),
      }),
    );
    return;
  }
  try {
    const response = await api.fetch(await toRequest(req));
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
  const request = await toRequest(req);
  const auth = await realtime().authenticate(request);
  if (!auth.ok) {
    socket.write(
      `HTTP/1.1 ${auth.status} ${auth.code}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
    );
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => void realtime().accept(ws, auth.uid));
});

server.listen(0, "127.0.0.1", () => {
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  const fanout = eager ? eager.fanout : "unstarted";
  console.log(`READY ${JSON.stringify({ port, fanout, pid: process.pid })}`);
});

const shutdown = () => {
  const closing = isChessRealtimeStarted() ? realtime().close() : Promise.resolve();
  void closing.finally(() => process.exit(0));
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
