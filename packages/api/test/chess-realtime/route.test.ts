import { describe, expect, it } from "vitest";
import { GET } from "../../../../apps/web/app/api/chess/ws/route";
import { signAccessToken } from "../../src/lib/jwt";

/// The Next.js route handler's HTTP-level behaviour. The actual upgrade needs
/// the Vercel runtime (`upgradeWebSocket` reads its request context), so the
/// accepted path is covered by the two-process integration test instead.

const upgradeHeaders = {
  connection: "Upgrade",
  upgrade: "websocket",
  "sec-websocket-version": "13",
  "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==",
};

const request = (query = "", headers: Record<string, string> = upgradeHeaders) =>
  new Request(`https://games.test/api/chess/ws${query}`, { headers });

describe("GET /api/chess/ws", () => {
  it("answers plain HTTP requests with 426", async () => {
    const response = await GET(request("", {}));
    expect(response.status).toBe(426);
    expect(await response.json()).toMatchObject({ error: { code: "chess_upgrade_required" } });
  });

  it("rejects unauthenticated and forged upgrades with 401 before upgrading", async () => {
    expect((await GET(request())).status).toBe(401);
    expect((await GET(request("?token=forged.jwt.token"))).status).toBe(401);
    const response = await GET(
      request("", { ...upgradeHeaders, "sec-websocket-protocol": "chess.v1, bearer.nope" }),
    );
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      error: { code: "chess_authentication_required" },
    });
  });

  it("reports 501 outside the Vercel runtime for an authenticated upgrade", async () => {
    const token = await signAccessToken({
      sub: "alice",
      uid: "alice",
      email: null,
      emailVerified: false,
      provider: "anonymous",
      admin: false,
    });
    const viaQuery = await GET(request(`?token=${token}`));
    expect(viaQuery.status).toBe(501);
    expect(await viaQuery.json()).toMatchObject({ error: { code: "chess_realtime_unavailable" } });
    const viaProtocol = await GET(
      request("", { ...upgradeHeaders, "sec-websocket-protocol": `chess.v1, bearer.${token}` }),
    );
    expect(viaProtocol.status).toBe(501);
  });
});
