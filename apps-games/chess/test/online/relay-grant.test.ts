import { describe, expect, it, vi } from "vitest";
import type { ChessApi } from "../../src/online/net/api";
import { ApiError } from "../../src/online/net/http";
import {
  createRelayGrants,
  REFRESH_MARGIN_MS,
  RELAY_TOKEN_TTL_MS,
} from "../../src/online/net/relay-grant";

const answer = (n: number) => ({
  token: `tok-${n}`,
  url: "wss://relay.test/v1/ws",
  protocol: "match.v1",
  expiresAt: "2026-12-17T12:10:00.000Z",
});

const setup = (impl?: ChessApi["relayToken"]) => {
  let nowMs = 1_000;
  let n = 0;
  const relayToken = vi.fn(impl ?? (async () => answer(++n)));
  const grants = createRelayGrants({ api: { relayToken }, matchId: "m1", now: () => nowMs });
  return {
    grants,
    relayToken,
    advance: (ms: number) => {
      nowMs += ms;
    },
  };
};

describe("relay grants", () => {
  it("reuses a token while it has more than the refresh margin left", async () => {
    const t = setup();
    expect(await t.grants.get(false)).toEqual({ token: "tok-1", url: "wss://relay.test/v1/ws" });
    t.advance(RELAY_TOKEN_TTL_MS - REFRESH_MARGIN_MS - 1);
    expect((await t.grants.get(false))?.token).toBe("tok-1");
    expect(t.relayToken).toHaveBeenCalledTimes(1);
    expect(t.relayToken).toHaveBeenCalledWith("m1");
  });

  it("asks for a new token before the old one expires", async () => {
    const t = setup();
    await t.grants.get(false);
    t.advance(RELAY_TOKEN_TTL_MS - REFRESH_MARGIN_MS);
    expect((await t.grants.get(false))?.token).toBe("tok-2");
    expect(t.relayToken).toHaveBeenCalledTimes(2);
  });

  it("asks for a new token when told the last one was turned away", async () => {
    const t = setup();
    await t.grants.get(false);
    expect((await t.grants.get(true))?.token).toBe("tok-2");
  });

  it("answers null while the relay is off or the player has no seat", async () => {
    for (const status of [503, 404]) {
      const t = setup(async () => {
        throw new ApiError(status, "x", "x");
      });
      expect(await t.grants.get(false)).toBeNull();
    }
  });

  it("answers null for an address that is not a socket", async () => {
    const t = setup(async () => ({ ...answer(1), url: "https://relay.test" }));
    expect(await t.grants.get(false)).toBeNull();
  });

  it("throws on a failure worth retrying", async () => {
    const t = setup(async () => {
      throw new ApiError(0, "network_error", "down");
    });
    await expect(t.grants.get(false)).rejects.toBeInstanceOf(ApiError);
  });
});
