// Local API for the online E2E of the Solitaire app: the real HTTP routes of
// `packages/api/src/games/solitaire` on an in-memory store, with a stand-in for
// `POST /api/auth/exchange`. No database, Redis or Firebase is involved.
//
//   API_JWT_SECRET=dev-secret bun e2e/dev-server.mjs
//
// Environment: `SOLITAIRE_DEV_PORT` (default 4102), `SOLITAIRE_DEV_HOST` (127.0.0.1).
// Extras for tests: `GET /dev/health` reports counters, `POST /dev/reset` empties the store and
// `POST /dev/down?on=1|0` makes every `/api` request answer 503. The exchange accepts only
// `e2e.<uid>` id tokens, never a real Firebase token.
//
// This is a plain `.mjs` on purpose: it imports the API sources by relative path, which the
// app's own `tsc` run (strict, app-only settings) must not try to type-check.
import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { InMemorySolitaireStore } from "../../../packages/api/src/games/solitaire/memory-store";
import { createSolitaireRoutes } from "../../../packages/api/src/games/solitaire/routes";
import { SolitaireService } from "../../../packages/api/src/games/solitaire/service";
import { signAccessToken } from "../../../packages/api/src/lib/jwt";

const host = process.env.SOLITAIRE_DEV_HOST ?? "127.0.0.1";
const port = Number(process.env.SOLITAIRE_DEV_PORT ?? "4102");
const PREFIX = "/api/games/solitaire";

const build = () =>
  createSolitaireRoutes({
    service: new SolitaireService({ store: new InMemorySolitaireStore() }),
    removeIdentity: async () => undefined,
  });

let routes = build();
let down = false;
const refreshTokens = new Map();
const stats = { exchanges: 0, refreshes: 0, requests: 0 };

const tokensFor = async (uid) => {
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
    expiresIn: 21600,
    tokenType: "Bearer",
  };
};

const json = (status, body) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
  });

const readBody = async (req) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
};

const handle = async (req, url, text) => {
  const method = req.method ?? "GET";
  if (method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS",
        "access-control-allow-headers": "Content-Type, Authorization",
      },
    });
  }
  if (url.pathname === "/dev/health") return json(200, { ok: true, down, ...stats });
  if (url.pathname === "/dev/reset" && method === "POST") {
    routes = build();
    return json(200, { ok: true });
  }
  if (url.pathname === "/dev/down" && method === "POST") {
    down = url.searchParams.get("on") === "1";
    return json(200, { ok: true, down });
  }
  stats.requests += 1;
  if (down) return json(503, { error: "down" });
  const parsed = () => {
    try {
      return JSON.parse(text || "{}");
    } catch {
      return {};
    }
  };
  if (url.pathname === "/api/auth/exchange" && method === "POST") {
    const { idToken } = parsed();
    const match = typeof idToken === "string" ? /^e2e\.([\w-]{4,64})$/.exec(idToken) : null;
    if (!match?.[1]) return json(401, { error: "Invalid or expired Firebase ID token" });
    stats.exchanges += 1;
    return json(200, { ...(await tokensFor(match[1])), user: { uid: match[1], email: null } });
  }
  if (url.pathname === "/api/auth/refresh" && method === "POST") {
    const { refreshToken } = parsed();
    const uid = typeof refreshToken === "string" ? refreshTokens.get(refreshToken) : null;
    if (!uid) return json(401, { error: "Invalid or expired refresh token" });
    refreshTokens.delete(refreshToken);
    stats.refreshes += 1;
    return json(200, await tokensFor(uid));
  }
  if (url.pathname.startsWith(`${PREFIX}/`)) {
    const inner = new URL(url);
    inner.pathname = url.pathname.slice(PREFIX.length);
    const body = method === "GET" || method === "HEAD" ? undefined : text;
    const response = await routes.fetch(
      new Request(inner, { method, headers: new Headers(req.headers), body }),
    );
    const headers = new Headers(response.headers);
    headers.set("access-control-allow-origin", "*");
    return new Response(await response.arrayBuffer(), { status: response.status, headers });
  }
  return json(404, { error: "not found" });
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://${host}:${port}`);
    const response = await handle(req, url, await readBody(req));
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

server.listen(port, host, () => {
  console.log(`READY solitaire dev server http://${host}:${port}`);
});

const shutdown = () => process.exit(0);
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
