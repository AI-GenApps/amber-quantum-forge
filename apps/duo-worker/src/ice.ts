import { type Env, fail, json } from "./http";

type Credentials = Pick<Env, "ICE" | "TURN_KEY_ID" | "TURN_KEY_API_TOKEN">;
function valid(server: unknown) {
  if (
    !server ||
    typeof server !== "object" ||
    !("urls" in server) ||
    !Array.isArray(server.urls) ||
    !server.urls.length
  )
    return false;
  return server.urls.every(
    (url: unknown) =>
      typeof url === "string" &&
      (/^stun:stun\.cloudflare\.com:\d+$/.test(url) ||
        (/^turns?:turn\.cloudflare\.com:\d+(\?transport=(udp|tcp))?$/.test(url) &&
          "username" in server &&
          typeof server.username === "string" &&
          "credential" in server &&
          typeof server.credential === "string")),
  );
}
export async function ice(
  env: Credentials,
  request: (url: string, init: RequestInit) => Promise<Response> = fetch,
) {
  if (env.ICE === "stun")
    return json({ iceServers: [{ urls: ["stun:stun.cloudflare.com:3478"] }] });
  if (env.ICE === "local") return json({ iceServers: [] });
  if (env.ICE !== "turn" || !env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN)
    return fail("unavailable", 503);
  try {
    const res = await request(
      "https://rtc.live.cloudflare.com/v1/turn/keys/" +
        encodeURIComponent(env.TURN_KEY_ID) +
        "/credentials/generate-ice-servers",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + env.TURN_KEY_API_TOKEN,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ttl: 7800 }),
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!res.ok) return fail("unavailable", 503);
    const { iceServers } = (await res.json()) as { iceServers: unknown };
    if (!Array.isArray(iceServers) || !iceServers.length || !iceServers.every(valid))
      return fail("unavailable", 503);
    return json({
      iceServers: iceServers.map(({ urls, username, credential }) => ({
        urls,
        username,
        credential,
      })),
    });
  } catch {
    return fail("unavailable", 503);
  }
}
