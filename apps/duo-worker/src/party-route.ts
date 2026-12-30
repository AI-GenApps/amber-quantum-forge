import { manifest, root } from "@repo/duo-protocol/party";
import { type Env, fail, random } from "./http";
import { newCode } from "./tv";
export async function partyRoute(req: Request, env: Env, url: URL) {
  const route = new RegExp(`^${root}(?:/([a-f0-9]{64})/(signal|ice|summary|tv))?$`).exec(
    url.pathname,
  );
  const create = url.pathname === root + "/tv";
  if (
    (!route && !create) ||
    !env.PARTIES ||
    env.PARTY_GAME !== manifest.game ||
    !env.PARTY_MAX ||
    env.PARTY_MAX < 2 ||
    env.PARTY_MAX > 5
  )
    return fail("closed", 404);
  if (
    create || route?.[2] === "signal"
      ? req.method !== "GET" || req.headers.get("Upgrade") !== "websocket"
      : req.method !== "POST" ||
        Number(req.headers.get("Content-Length") ?? Infinity) > 1024 ||
        !req.headers.get("Content-Type")?.startsWith("application/json")
  )
    return fail("invalid");
  const operation = create
    ? "tv:create"
    : route?.[2] === "tv"
      ? "tv:control"
      : route?.[2] === "summary"
        ? "party:summary"
        : route?.[1]
          ? "party"
          : "party:create";
  const key = `${operation}:${req.headers.get("CF-Connecting-IP") ?? "local"}`;
  if (!(await env.BUDGET.limit({ key })).success) return fail("limited", 429);
  const room = create ? "tv:" + newCode() : (route?.[1] ?? random());
  const headers = new Headers(req.headers);
  headers.delete("Cookie");
  headers.set("X-Room", room);
  headers.delete("X-Pair");
  if (create) headers.set("X-Pair", room.slice(3));
  return env.PARTIES.get(env.PARTIES.idFromName(room)).fetch(new Request(req, { headers }));
}
