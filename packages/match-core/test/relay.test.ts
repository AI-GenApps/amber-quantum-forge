import { describe, expect, it } from "vitest";
import {
  createNonceCache,
  parseAdvanceRequest,
  parseClientFrame,
  parseDeadlineNotify,
  parsePublishRequest,
  parseRoomKey,
  RELAY_NONCE_HEADER,
  RELAY_SIGNATURE_HEADER,
  RELAY_TIMESTAMP_HEADER,
  RELAY_TOKEN_TTL_SECONDS,
  readSignatureHeaders,
  roomKey,
  signatureHeaders,
  signRelayToken,
  signRequest,
  verifyRelayToken,
  verifyRequest,
} from "../src";

const SECRET = "test-secret-with-enough-length";
const NOW = 1_800_000_000_000;
const NONCE_1 = "1".repeat(32);
const NONCE_2 = "2".repeat(32);
const claims = { sub: "seat-opaque-1", gameId: "chess", matchId: "match-1", seat: 1 };

const b64url = (value: unknown): string =>
  btoa(JSON.stringify(value)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

describe("roomKey", () => {
  it("joins and parses", () => {
    expect(roomKey("chess", "m-1")).toBe("chess:m-1");
    expect(parseRoomKey("chess:m-1")).toEqual({ gameId: "chess", matchId: "m-1" });
    expect(parseRoomKey("chess:a:b")).toEqual({ gameId: "chess", matchId: "a:b" });
  });

  it("rejects bad parts", () => {
    expect(() => roomKey("ch:ess", "m")).toThrow(RangeError);
    expect(() => roomKey("", "m")).toThrow(RangeError);
    expect(() => roomKey("chess", "")).toThrow(RangeError);
    expect(parseRoomKey("nocolon")).toBeNull();
    expect(parseRoomKey(":m")).toBeNull();
    expect(parseRoomKey("chess:")).toBeNull();
  });
});

describe("frames", () => {
  it("parses valid client frames", () => {
    expect(parseClientFrame({ type: "ping" })).toEqual({ type: "ping" });
    expect(parseClientFrame({ type: "join", lastSeq: 0 })).toEqual({ type: "join", lastSeq: 0 });
  });

  it("rejects off-protocol client frames", () => {
    for (const bad of [
      null,
      "join",
      [],
      {},
      { type: "join" },
      { type: "join", lastSeq: -1 },
      { type: "join", lastSeq: 1.5 },
      { type: "join", lastSeq: "3" },
      { type: "event", seq: 1, payload: {} },
    ]) {
      expect(parseClientFrame(bad)).toBeNull();
    }
  });

  it("validates advance and publish bodies", () => {
    const advance = { gameId: "ludo", kind: "match", subjectId: "m1", version: 3 };
    expect(parseAdvanceRequest(advance)).toEqual(advance);
    expect(parseAdvanceRequest({ ...advance, kind: "other" })).toBeNull();
    expect(parseAdvanceRequest({ ...advance, version: -1 })).toBeNull();
    expect(parseAdvanceRequest({ ...advance, subjectId: "" })).toBeNull();
    expect(parseAdvanceRequest({ ...advance, gameId: "a:b" })).toBeNull();
    expect(parseAdvanceRequest({ ...advance, gameId: "" })).toBeNull();
    expect(parsePublishRequest({ gameId: "chess", matchId: "m", payload: { x: 1 } })).toEqual({
      gameId: "chess",
      matchId: "m",
      payload: { x: 1 },
    });
    expect(parsePublishRequest({ gameId: "chess", matchId: "m" })).toBeNull();
    expect(parsePublishRequest({ gameId: "a:b", matchId: "m", payload: 1 })).toBeNull();
  });
});

describe("relay token", () => {
  it("round-trips claims and reports timing", async () => {
    const token = await signRelayToken(SECRET, claims, { nowMs: NOW });
    const result = await verifyRelayToken(SECRET, token, { nowMs: NOW + 1_000 });
    expect(result).toEqual({
      ok: true,
      claims,
      issuedAtSeconds: NOW / 1000,
      expiresAtSeconds: NOW / 1000 + RELAY_TOKEN_TTL_SECONDS,
    });
  });

  it("supports spectators without a seat", async () => {
    const { seat: _seat, ...spectator } = claims;
    const token = await signRelayToken(SECRET, spectator, { nowMs: NOW });
    const result = await verifyRelayToken(SECRET, token, { nowMs: NOW });
    expect(result.ok && result.claims).toEqual(spectator);
  });

  it("expires after the ttl", async () => {
    const token = await signRelayToken(SECRET, claims, { nowMs: NOW, ttlSeconds: 60 });
    expect(await verifyRelayToken(SECRET, token, { nowMs: NOW + 59_000 })).toMatchObject({
      ok: true,
    });
    expect(await verifyRelayToken(SECRET, token, { nowMs: NOW + 60_000 })).toEqual({
      ok: false,
      reason: "expired",
    });
  });

  it("rejects a token issued in the future beyond the leeway", async () => {
    const token = await signRelayToken(SECRET, claims, { nowMs: NOW + 120_000 });
    expect(await verifyRelayToken(SECRET, token, { nowMs: NOW })).toEqual({
      ok: false,
      reason: "not_yet_valid",
    });
  });

  it("rejects the wrong secret", async () => {
    const token = await signRelayToken(SECRET, claims, { nowMs: NOW });
    expect(await verifyRelayToken("another-secret", token, { nowMs: NOW })).toEqual({
      ok: false,
      reason: "bad_signature",
    });
  });

  it("rejects a tampered payload", async () => {
    const token = await signRelayToken(SECRET, claims, { nowMs: NOW });
    const [header, , signature] = token.split(".") as [string, string, string];
    const forged = b64url({ ...claims, seat: 0, iat: NOW / 1000, exp: NOW / 1000 + 600 });
    expect(
      await verifyRelayToken(SECRET, `${header}.${forged}.${signature}`, { nowMs: NOW }),
    ).toEqual({ ok: false, reason: "bad_signature" });
  });

  it("rejects alg none and other algorithms", async () => {
    const body = b64url({ ...claims, iat: NOW / 1000, exp: NOW / 1000 + 600 });
    const none = `${b64url({ alg: "none", typ: "JWT" })}.${body}.`;
    expect(await verifyRelayToken(SECRET, none, { nowMs: NOW })).toMatchObject({ ok: false });
    const hs512 = `${b64url({ alg: "HS512", typ: "JWT" })}.${body}.AAAA`;
    expect(await verifyRelayToken(SECRET, hs512, { nowMs: NOW })).toEqual({
      ok: false,
      reason: "unsupported_algorithm",
    });
  });

  it("rejects malformed tokens", async () => {
    for (const bad of ["", "a.b", "a.b.c.d", "!!!.???.***", "x.y.z"]) {
      const result = await verifyRelayToken(SECRET, bad, { nowMs: NOW });
      expect(result.ok).toBe(false);
    }
  });

  it("pins the token to its match when asked", async () => {
    const token = await signRelayToken(SECRET, claims, { nowMs: NOW });
    expect(
      await verifyRelayToken(SECRET, token, {
        nowMs: NOW,
        expected: { gameId: "chess", matchId: "match-1" },
      }),
    ).toMatchObject({ ok: true });
    expect(
      await verifyRelayToken(SECRET, token, {
        nowMs: NOW,
        expected: { gameId: "chess", matchId: "other" },
      }),
    ).toEqual({ ok: false, reason: "wrong_match" });
    expect(
      await verifyRelayToken(SECRET, token, {
        nowMs: NOW,
        expected: { gameId: "ludo", matchId: "match-1" },
      }),
    ).toEqual({ ok: false, reason: "wrong_match" });
  });

  it("rejects signed tokens with bad claims", async () => {
    // Sign a structurally valid JWT whose claims are wrong, using the real signer's header.
    const good = await signRelayToken(SECRET, claims, { nowMs: NOW });
    const header = good.split(".")[0] as string;
    const body = b64url({ sub: "", gameId: "chess", matchId: "m", iat: 1, exp: 2 });
    const signingInput = `${header}.${body}`;
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(SECRET),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const sig = new Uint8Array(
      await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(signingInput)),
    );
    const signature = btoa(String.fromCharCode(...sig))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    expect(await verifyRelayToken(SECRET, `${signingInput}.${signature}`, { nowMs: NOW })).toEqual({
      ok: false,
      reason: "bad_claims",
    });
  });

  it("refuses an empty secret and a non-positive ttl", async () => {
    await expect(signRelayToken("", claims)).rejects.toThrow(RangeError);
    await expect(signRelayToken(SECRET, claims, { ttlSeconds: 0 })).rejects.toThrow(RangeError);
  });
});

describe("request signing", () => {
  const body = JSON.stringify({ gameId: "chess", matchId: "m1", payload: { move: "e4" } });

  it("verifies an untouched request", async () => {
    const signature = await signRequest(SECRET, body, { nowMs: NOW });
    expect(await verifyRequest(SECRET, signature, body, { nowMs: NOW + 5_000 })).toEqual({
      ok: true,
    });
  });

  it("rejects a tampered body, timestamp, nonce or signature", async () => {
    const sig = await signRequest(SECRET, body, { nowMs: NOW, nonce: NONCE_1 });
    const opts = { nowMs: NOW };
    expect(await verifyRequest(SECRET, sig, `${body} `, opts)).toEqual({
      ok: false,
      reason: "bad_signature",
    });
    expect(await verifyRequest(SECRET, { ...sig, timestamp: String(NOW + 1) }, body, opts)).toEqual(
      { ok: false, reason: "bad_signature" },
    );
    expect(await verifyRequest(SECRET, { ...sig, nonce: NONCE_2 }, body, opts)).toEqual({
      ok: false,
      reason: "bad_signature",
    });
    expect(await verifyRequest(SECRET, { ...sig, signature: "00".repeat(32) }, body, opts)).toEqual(
      { ok: false, reason: "bad_signature" },
    );
    expect(await verifyRequest(SECRET, { ...sig, signature: "zz" }, body, opts)).toEqual({
      ok: false,
      reason: "bad_signature",
    });
  });

  it("rejects the wrong secret", async () => {
    const sig = await signRequest(SECRET, body, { nowMs: NOW });
    expect(await verifyRequest("nope", sig, body, { nowMs: NOW })).toEqual({
      ok: false,
      reason: "bad_signature",
    });
  });

  it("enforces the 60 s skew window in both directions", async () => {
    const sig = await signRequest(SECRET, body, { nowMs: NOW });
    expect(await verifyRequest(SECRET, sig, body, { nowMs: NOW + 60_000 })).toEqual({ ok: true });
    expect(await verifyRequest(SECRET, sig, body, { nowMs: NOW + 60_001 })).toEqual({
      ok: false,
      reason: "skew",
    });
    expect(await verifyRequest(SECRET, sig, body, { nowMs: NOW - 60_001 })).toEqual({
      ok: false,
      reason: "skew",
    });
  });

  it("rejects a missing signature and a malformed timestamp", async () => {
    expect(await verifyRequest(SECRET, null, body)).toEqual({
      ok: false,
      reason: "missing_signature",
    });
    const sig = await signRequest(SECRET, body, { nowMs: NOW });
    expect(await verifyRequest(SECRET, { ...sig, timestamp: "abc" }, body, { nowMs: NOW })).toEqual(
      { ok: false, reason: "bad_timestamp" },
    );
  });

  it("rejects a replayed nonce but not after a failed verification", async () => {
    const nonces = createNonceCache();
    const sig = await signRequest(SECRET, body, { nowMs: NOW });
    const bad = { ...sig, signature: "00".repeat(32) };
    expect(await verifyRequest(SECRET, bad, body, { nowMs: NOW, nonces })).toMatchObject({
      ok: false,
    });
    expect(await verifyRequest(SECRET, sig, body, { nowMs: NOW, nonces })).toEqual({ ok: true });
    expect(await verifyRequest(SECRET, sig, body, { nowMs: NOW, nonces })).toEqual({
      ok: false,
      reason: "replay",
    });
  });

  it("generates a fresh nonce per request", async () => {
    const a = await signRequest(SECRET, body, { nowMs: NOW });
    const b = await signRequest(SECRET, body, { nowMs: NOW });
    expect(a.nonce).not.toBe(b.nonce);
    expect(a.nonce).toMatch(/^[0-9a-f]{32}$/);
  });

  it("round-trips through headers", async () => {
    const sig = await signRequest(SECRET, body, { nowMs: NOW });
    const headers = new Headers(signatureHeaders(sig));
    expect(headers.get(RELAY_TIMESTAMP_HEADER)).toBe(sig.timestamp);
    expect(headers.get(RELAY_NONCE_HEADER)).toBe(sig.nonce);
    expect(headers.get(RELAY_SIGNATURE_HEADER)).toBe(sig.signature);
    expect(readSignatureHeaders(headers)).toEqual(sig);
    expect(readSignatureHeaders(new Headers())).toBeNull();
  });
});

describe("request signing nonce format", () => {
  it("rejects malformed nonces when signing and verifying", async () => {
    await expect(signRequest(SECRET, "{}", { nowMs: NOW, nonce: "n1" })).rejects.toThrow(
      RangeError,
    );
    const sig = await signRequest(SECRET, "{}", { nowMs: NOW });
    expect(await verifyRequest(SECRET, { ...sig, nonce: "a.b" }, "{}", { nowMs: NOW })).toEqual({
      ok: false,
      reason: "bad_nonce",
    });
  });

  it("does not let a body prefix move into the nonce", async () => {
    // Without a nonce format, nonce "a" + body "b.c" signs the same bytes as nonce "a.b" + body "c".
    const nonce = "a".repeat(32);
    const sig = await signRequest(SECRET, "b.c", { nowMs: NOW, nonce });
    const shifted = { ...sig, nonce: `${nonce}.b` };
    expect(await verifyRequest(SECRET, shifted, "c", { nowMs: NOW })).toEqual({
      ok: false,
      reason: "bad_nonce",
    });
  });

  it("accepts an asynchronous nonce store", async () => {
    const seen = new Set<string>();
    const nonces = {
      claim: async (nonce: string) => {
        if (seen.has(nonce)) return false;
        seen.add(nonce);
        return true;
      },
    };
    const sig = await signRequest(SECRET, "{}", { nowMs: NOW });
    expect(await verifyRequest(SECRET, sig, "{}", { nowMs: NOW, nonces })).toEqual({ ok: true });
    expect(await verifyRequest(SECRET, sig, "{}", { nowMs: NOW, nonces })).toEqual({
      ok: false,
      reason: "replay",
    });
  });
});

describe("nonce cache", () => {
  it("expires entries after the ttl and caps its size", () => {
    const cache = createNonceCache(1_000, 2);
    expect(cache.claim("a", 0)).toBe(true);
    expect(cache.claim("a", 500)).toBe(false);
    expect(cache.claim("a", 1_000)).toBe(true);
    expect(cache.claim("b", 1_000)).toBe(true);
    expect(cache.claim("c", 1_000)).toBe(true); // evicts the oldest ("a")
    expect(cache.claim("a", 1_000)).toBe(true);
  });
});

describe("parseDeadlineNotify", () => {
  it("splits a plain payload into game, kind and subject", () => {
    expect(parseDeadlineNotify("chess:match:abc-123")).toEqual({
      gameId: "chess",
      kind: "match",
      subjectId: "abc-123",
    });
  });

  it("keeps a subject id that itself contains colons (Ludo: <environment>:<id>)", () => {
    expect(
      parseDeadlineNotify("ludo:ticket:production:5b1f2c3d-aaaa-5bbb-abbb-0123456789ab"),
    ).toEqual({
      gameId: "ludo",
      kind: "ticket",
      subjectId: "production:5b1f2c3d-aaaa-5bbb-abbb-0123456789ab",
    });
    expect(parseDeadlineNotify("ludo:room:debug:ABCD:2")?.subjectId).toBe("debug:ABCD:2");
  });

  it.each([
    "",
    "ludo",
    "ludo:match",
    "ludo:match:",
    ":match:abc",
    "ludo:other:abc",
  ])("rejects %j", (payload) => {
    expect(parseDeadlineNotify(payload)).toBeNull();
  });
});
