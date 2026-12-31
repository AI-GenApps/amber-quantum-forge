import { identity } from "./identity";
import { association } from "./mobile";

export { PlayerAccount } from "./account";

import { withOrigin } from "./native";
import { partyRoute } from "./party-route";

export { Party } from "./party";

import { type Env, fail, json, random } from "./http";
import { admit } from "./rollout";

export { Room } from "./room";
export default {
  async fetch(req: Request, env: Env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/.well-known/"))
      return association(url, env.APPLE_TEAM_ID, env.PLAY_SIGNING_SHA256);
    if (
      env.ASSETS &&
      req.method === "GET" &&
      !url.pathname.startsWith("/api/") &&
      !url.pathname.startsWith("/assets/")
    )
      return env.ASSETS.fetch(new URL("/", url));
    if (!url.pathname.startsWith("/api/duo/")) return fail("closed", 404);
    return withOrigin(req, async () => {
      if (url.pathname === "/api/duo/mobile" && req.method === "GET")
        return json({ minimumVersion: env.MIN_APP_VERSION || null });
      if (url.pathname.startsWith("/api/duo/account/")) return identity(req, env, url);
      if (url.pathname.startsWith("/api/duo/v2/")) return partyRoute(req, env, url);
      const match =
        /^\/api\/duo\/v1\/rooms(?:\/([a-f0-9]{64})(?:\/(join|ticket|ice|signal))?)?$/.exec(
          url.pathname,
        );
      if (!match) return fail("closed", 404);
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
      headers.delete("Cookie");
      headers.set("X-Room", id);
      const dispatch = () =>
        env.ROOMS.get(env.ROOMS.idFromName(id)).fetch(new Request(req, { headers }));
      return room ? dispatch() : admit(req, env.ROLLOUT, dispatch);
    });
  },
} satisfies ExportedHandler<Env>;
