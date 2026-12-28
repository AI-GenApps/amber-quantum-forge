import { endpoint } from "@repo/duo-protocol/metrics";
import { collect, deliver } from "./metrics";
import { partyRoute } from "./party-route";

export { Party } from "./party";

import { type Env, fail, random } from "./http";
import { admit } from "./rollout";

export { Room } from "./room";
export default {
  queue: deliver,
  async fetch(req: Request, env: Env) {
    const url = new URL(req.url);
    if (url.pathname === endpoint) return collect(req, env);
    if (url.pathname.startsWith("/api/duo/v2/")) return partyRoute(req, env, url);
    const match =
      /^\/api\/duo\/v1\/rooms(?:\/([a-f0-9]{64})(?:\/(join|ticket|ice|signal))?)?$/.exec(
        url.pathname,
      );
    if (!match) return fail("closed", 404);
    if (req.headers.get("Origin") !== url.origin) return fail("forbidden", 403);
    const [, room, action] = match;
    const method = action === "signal" ? "GET" : room && !action ? "DELETE" : "POST";
    if (req.method !== method) return fail("invalid", 405);
    if (
      method === "POST" &&
      (!req.headers.get("content-type")?.startsWith("application/json") ||
        Number(req.headers.get("Content-Length") ?? Infinity) > 1024)
    )
      return fail("invalid", 413);
    const key = req.headers.get("CF-Connecting-IP") ?? "local";
    if (!(await env.BUDGET.limit({ key })).success) return fail("limited", 429);
    const id = room ?? random();
    const headers = new Headers(req.headers);
    headers.set("X-Room", id);
    const dispatch = () =>
      env.ROOMS.get(env.ROOMS.idFromName(id)).fetch(new Request(req, { headers }));
    return room ? dispatch() : admit(req, env.ROLLOUT, dispatch);
  },
} satisfies ExportedHandler<Env>;
