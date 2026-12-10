import { describe, expect, it } from "vitest";
import { signAccessToken } from "../../../lib/jwt";
import { authenticateChessSocket, extractSocketToken } from "./auth";
import { InProcessBus } from "./bus";
import { createInstance, newStore, startMatch } from "./test-support";

const token = (uid: string) =>
  signAccessToken({
    sub: uid,
    uid,
    email: null,
    emailVerified: false,
    provider: "anonymous",
    admin: false,
  });

describe("socket authentication", () => {
  it("reads the token from the query, the sub-protocol or the Authorization header", () => {
    expect(extractSocketToken(new Request("https://x.test/api/chess/ws?token=abc"))).toBe("abc");
    expect(
      extractSocketToken(
        new Request("https://x.test/api/chess/ws", {
          headers: { "sec-websocket-protocol": "chess.v1, bearer.def" },
        }),
      ),
    ).toBe("def");
    expect(
      extractSocketToken(
        new Request("https://x.test/api/chess/ws", { headers: { authorization: "Bearer ghi" } }),
      ),
    ).toBe("ghi");
    expect(extractSocketToken(new Request("https://x.test/api/chess/ws"))).toBeNull();
  });

  it("rejects missing and forged tokens with 401", async () => {
    const instance = createInstance({ store: newStore(), bus: new InProcessBus("a") });
    const get = () => instance.service;
    const none = await authenticateChessSocket(new Request("https://x.test/api/chess/ws"), () =>
      get(),
    );
    expect(none).toMatchObject({ ok: false, status: 401 });
    const forged = await authenticateChessSocket(
      new Request("https://x.test/api/chess/ws?token=not.a.jwt"),
      () => get(),
    );
    expect(forged).toMatchObject({ ok: false, status: 401 });
  });

  it("accepts a valid token and refuses non-participants when matchId is given", async () => {
    const instance = createInstance({ store: newStore(), bus: new InProcessBus("a") });
    const matchId = await startMatch(instance.service, "alice", "bob");
    const url = (t: string, extra = "") => `https://x.test/api/chess/ws?token=${t}${extra}`;
    const ok = await authenticateChessSocket(
      new Request(url(await token("alice"), `&matchId=${matchId}`)),
      () => instance.service,
    );
    expect(ok).toEqual({ ok: true, uid: "alice" });
    const stranger = await authenticateChessSocket(
      new Request(url(await token("mallory"), `&matchId=${matchId}`)),
      () => instance.service,
    );
    expect(stranger).toMatchObject({ ok: false, status: 403, code: "chess_not_a_player" });
    const missing = await authenticateChessSocket(
      new Request(url(await token("alice"), "&matchId=nope-nope")),
      () => instance.service,
    );
    expect(missing).toMatchObject({ ok: false, status: 404 });
  });
});
