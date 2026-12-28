import { fail } from "./http";

const native = new Set(["capacitor://thumbfoolery.localhost", "https://thumbfoolery.localhost"]);
export async function withOrigin(req: Request, dispatch: () => Promise<Response>) {
  const origin = req.headers.get("Origin");
  if (origin === new URL(req.url).origin) return dispatch();
  if (!origin || !native.has(origin)) return fail("forbidden", 403);
  const headers = new Headers({ "Access-Control-Allow-Origin": origin, Vary: "Origin" });
  if (req.method === "OPTIONS") {
    const method = req.headers.get("Access-Control-Request-Method");
    const names = req.headers.get("Access-Control-Request-Headers")?.toLowerCase().split(",") ?? [];
    if (
      (method !== "POST" && method !== "DELETE") ||
      names.some((n) => !["authorization", "content-type"].includes(n.trim()))
    )
      return fail("forbidden", 403);
    headers.set("Access-Control-Allow-Methods", "POST, DELETE");
    headers.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
    return new Response(null, { status: 204, headers });
  }
  const res = await dispatch();
  if (res.webSocket) return res;
  const copy = new Response(res.body, res);
  copy.headers.set("Access-Control-Allow-Origin", origin);
  copy.headers.append("Vary", "Origin");
  return copy;
}
