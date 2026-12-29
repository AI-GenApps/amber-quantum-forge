import { createHash } from "node:crypto";
import type { Context, Hono } from "hono";
import { isGameEnvironment } from "../validation";
import type { LudoEnvironment, LudoSession } from "./contracts";
import { asLudoError, LudoError } from "./errors";
import { friendAction } from "./friend-actions";
import { friendsTable, type TableInput } from "./friends-table-service";
import { getMatchView } from "./match-reads";
import type { LudoRouteDependencies } from "./routes-types";
import { matchViewToWire } from "./wire";

export function tablesEnabled() {
  return process.env.LUDO_FRIENDS_TABLE === "true";
}
type Authenticate = (
  c: Context,
  deps: LudoRouteDependencies,
  env: LudoEnvironment,
) => Promise<{ ok: true; session: LudoSession } | { ok: false; response: Response }>;
function invalid(): never {
  throw new LudoError(400, "ludo_invalid_command", "Invalid Friends Table command.");
}
function parse(value: unknown, subject: string): TableInput {
  if (!value || typeof value !== "object") return invalid();
  const body = value as Record<string, unknown>;
  const { action, id, code, key, name, revision, round, matchId, idempotency_key: token } = body;
  if (typeof action !== "string" || "coin_tier" in body || "coinTier" in body) return invalid();
  const profile = typeof name === "string" ? name : undefined;
  if (action === "list") return { action };
  if (action === "create") {
    if (typeof token !== "string" || !token.length || token.length > 160) return invalid();
    const hash = createHash("sha256")
      .update(JSON.stringify([subject, token]))
      .digest("hex");
    return {
      action,
      name: profile,
      id: [
        hash.slice(0, 8),
        hash.slice(8, 12),
        hash.slice(12, 16),
        hash.slice(16, 20),
        hash.slice(20, 32),
      ].join("-"),
    };
  }
  if (action === "request") {
    if (typeof code !== "string" || !/^[A-Z0-9]{8}$/.test(code)) return invalid();
    return { action, code, name: profile };
  }
  if (
    typeof id !== "string" ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id)
  )
    return invalid();
  if (action === "read") return { action, id };
  if (typeof revision !== "number" || typeof round !== "number") return invalid();
  return {
    action,
    id,
    revision,
    round,
    key: typeof key === "string" ? key : undefined,
    matchId: typeof matchId === "string" ? matchId : null,
  };
}
export function registerFriendsTables(
  routes: Hono,
  deps: LudoRouteDependencies,
  authenticate: Authenticate,
) {
  routes.post("/:environment/friends-tables/:matchId/play", async (c) => {
    const env = c.req.param("environment");
    if (!isGameEnvironment(env)) return c.notFound();
    const auth = await authenticate(c, deps, env);
    if (!auth.ok) return auth.response;
    try {
      const input = await c.req.json<unknown>().catch(() => null);
      if (!input || typeof input !== "object") return invalid();
      const { action, revision, seat } = input as Record<string, unknown>;
      if (
        typeof action !== "string" ||
        !["check", "ask", "answer", "bot", "wait", "end"].includes(action)
      )
        return invalid();
      const subject = auth.session.subject,
        matchId = c.req.param("matchId");
      await friendAction(
        deps.store,
        env,
        subject,
        matchId,
        {
          action,
          revision: typeof revision === "number" ? revision : undefined,
          seat: typeof seat === "number" ? seat : undefined,
        },
        deps,
      );
      const { matchView } = await getMatchView(deps.store, env, subject, matchId, deps);
      return c.json({ match_view: matchViewToWire(matchView, subject) });
    } catch (cause) {
      const error = asLudoError(cause);
      return c.json(error.response(), error.status);
    }
  });
  routes.post("/:environment/friends-tables", async (c) => {
    const env = c.req.param("environment");
    if (!isGameEnvironment(env)) return c.notFound();
    const auth = await authenticate(c, deps, env);
    if (!auth.ok) return auth.response;
    try {
      const subject = auth.session.subject;
      const input = parse(await c.req.json<unknown>().catch(() => null), subject);
      if (!tablesEnabled() && input.action !== "read") return c.notFound();
      if (input.action === "request" || input.action === "create") {
        if (!(await deps.store.takeTableAttempt?.(env, subject)))
          throw new LudoError(
            429,
            "ludo_invalid_command",
            "Too many attempts. Try again in a minute.",
          );
      }
      return c.json(await friendsTable(deps.store, env, subject, input, deps));
    } catch (cause) {
      const error = asLudoError(cause);
      return c.json(error.response(), error.status);
    }
  });
}
